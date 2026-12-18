# Procedimento Oficial de Backup e Restauração — Doctor Água 360

**Meta Contratual de Recuperação (RTO):** até **24 horas úteis** após incidente crítico.  
**Política de Retenção Padrão:** **7 backups diários** + **4 backups semanais** compactados (`pg_dump` + `gzip`/`zip`).

---

## 1. Automação do Backup Diário

Os scripts estão disponíveis em:
- Linux / Cron: [`scripts/backup-postgres.sh`](../scripts/backup-postgres.sh)
- Windows / Agendador de Tarefas: [`scripts/backup-postgres.ps1`](../scripts/backup-postgres.ps1)

### Exemplo de Cron Diário (02:00 - Horário de Brasília/Fortaleza)
```cron
0 2 * * * DATABASE_URL="postgresql://..." BACKUP_TARGET_DIR="/var/backups/doctoragua" /opt/doctoragua/scripts/backup-postgres.sh
```

### Variáveis Configuráveis
- `DATABASE_URL`: String de conexão do PostgreSQL 16 (Supabase ou servidor local).
- `BACKUP_DESTINATION_TYPE`: `LOCAL` ou `S3`.
- `BACKUP_TARGET_DIR`: Pasta local de destino (ex.: `/var/backups/doctoragua`).
- `BACKUP_S3_BUCKET`: Bucket S3-compatível quando `BACKUP_DESTINATION_TYPE=S3`.
- `BACKUP_DAILY_RETENTION`: Padrão `7`.
- `BACKUP_WEEKLY_RETENTION`: Padrão `4`.

---

## 2. Passo a Passo de Restauração (Recuperação em até 24h úteis)

### Passo 1 — Identificar o último backup íntegro
1. Acesse **Configurações & RBAC → Backup & Proteção** (perfil Administrador) ou consulte `backup-history.log` no diretório de backups.
2. Caso o arquivo esteja em storage S3-compatível, baixe-o localmente:
   ```bash
   aws s3 cp s3://SEU_BUCKET/doctor-agua/daily/doctor_agua_360_YYYYMMDD_HHMMSS.sql.gz .
   ```

### Passo 2 — Descompactar o dump
- **Linux:**
  ```bash
  gunzip -k doctor_agua_360_YYYYMMDD_HHMMSS.sql.gz
  ```
- **Windows (PowerShell):**
  ```powershell
  Expand-Archive -Path .\doctor_agua_360_YYYYMMDD_HHMMSS.sql.zip -DestinationPath .\restore_tmp
  ```

### Passo 3 — Restaurar em banco limpo ou de homologação antes de virar produção
```bash
psql "$TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f doctor_agua_360_YYYYMMDD_HHMMSS.sql
```

### Passo 4 — Validar integridade pós-restauração
1. Verificar contagem das tabelas críticas (`users`, `customers`, `purifiers`, `work_orders`, `sales`, `financial_transactions`, `audit_logs`):
   ```bash
   npx prisma migrate status --schema=api/prisma/schema.prisma
   ```
2. Conferir login administrativo e últimos lançamentos financeiros / OS no sistema.
3. Registrar o evento de restauração na trilha administrativa.
