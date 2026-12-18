#!/usr/bin/env bash
set -euo pipefail

# Backup diário PostgreSQL — Doctor Água 360
# Retenção padrão: 7 diários + 4 semanais (domingo)
# Destino configurável: LOCAL (BACKUP_TARGET_DIR) ou S3 (BACKUP_DESTINATION_TYPE=S3 + BACKUP_S3_BUCKET)

BACKUP_TARGET_DIR="${BACKUP_TARGET_DIR:-./backups/postgres}"
BACKUP_DESTINATION_TYPE="${BACKUP_DESTINATION_TYPE:-LOCAL}"
BACKUP_S3_BUCKET="${BACKUP_S3_BUCKET:-}"
DAILY_RETENTION="${BACKUP_DAILY_RETENTION:-7}"
WEEKLY_RETENTION="${BACKUP_WEEKLY_RETENTION:-4}"
API_CALLBACK_URL="${API_CALLBACK_URL:-http://localhost:3333/api/admin/backups/registrar}"

mkdir -p "$BACKUP_TARGET_DIR/daily" "$BACKUP_TARGET_DIR/weekly"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DAY_OF_WEEK="$(date +%u)" # 7 = domingo
FILENAME="doctor_agua_360_${TIMESTAMP}.sql.gz"
TARGET_FILE="$BACKUP_TARGET_DIR/daily/$FILENAME"
LOG_FILE="$BACKUP_TARGET_DIR/backup-history.log"

log_msg() {
  echo "[$(date -Iseconds)] $1" | tee -a "$LOG_FILE"
}

if [[ -z "${DATABASE_URL:-}" ]]; then
  log_msg "FALHA: DATABASE_URL não configurada."
  exit 1
fi

log_msg "Iniciando pg_dump compactado para $TARGET_FILE..."
if pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip > "$TARGET_FILE"; then
  FILE_SIZE=$(wc -c < "$TARGET_FILE" | tr -d ' ')
  log_msg "SUCESSO: Backup gerado ($FILENAME, ${FILE_SIZE} bytes)."

  # Cópia semanal aos domingos
  if [[ "$DAY_OF_WEEK" == "7" ]]; then
    cp "$TARGET_FILE" "$BACKUP_TARGET_DIR/weekly/$FILENAME"
  fi

  # Envio opcional para storage S3-compatível
  DEST_PATH="$TARGET_FILE"
  if [[ "$BACKUP_DESTINATION_TYPE" == "S3" && -n "$BACKUP_S3_BUCKET" ]]; then
    aws s3 cp "$TARGET_FILE" "s3://${BACKUP_S3_BUCKET}/doctor-agua/daily/${FILENAME}"
    DEST_PATH="s3://${BACKUP_S3_BUCKET}/doctor-agua/daily/${FILENAME}"
  fi

  # Retenção: mantém os últimos N diários e M semanais
  ls -1t "$BACKUP_TARGET_DIR/daily/"*.sql.gz 2>/dev/null | tail -n +"$((DAILY_RETENTION + 1))" | xargs -r rm -f
  ls -1t "$BACKUP_TARGET_DIR/weekly/"*.sql.gz 2>/dev/null | tail -n +"$((WEEKLY_RETENTION + 1))" | xargs -r rm -f

  curl -fsS -X POST "$API_CALLBACK_URL" \
    -H "Content-Type: application/json" \
    -d "{\"status\":\"SUCESSO\",\"destinationType\":\"${BACKUP_DESTINATION_TYPE}\",\"destinationPath\":\"${DEST_PATH}\",\"fileName\":\"${FILENAME}\",\"fileSizeBytes\":${FILE_SIZE},\"retentionRule\":\"${DAILY_RETENTION} diários + ${WEEKLY_RETENTION} semanais\",\"triggeredBy\":\"CRON_DIARIO\"}" >/dev/null || true
else
  log_msg "FALHA ao executar pg_dump."
  curl -fsS -X POST "$API_CALLBACK_URL" \
    -H "Content-Type: application/json" \
    -d "{\"status\":\"FALHA\",\"destinationType\":\"${BACKUP_DESTINATION_TYPE}\",\"destinationPath\":\"${TARGET_FILE}\",\"fileName\":\"${FILENAME}\",\"errorMessage\":\"Falha na execucao do pg_dump\",\"triggeredBy\":\"CRON_DIARIO\"}" >/dev/null || true
  exit 1
fi
