import { AiChannelType, AiQuotaConfig, AiUsageRecord } from '../types';

export const AI_USAGE_RECORDS_STORAGE_KEY = 'da360_ai_usage_records';
export const AI_QUOTA_CONFIG_STORAGE_KEY = 'da360_ai_quota_config';

export const DEFAULT_AI_QUOTA_CONFIG: AiQuotaConfig = {
  monthlyTokenLimit: 500_000,
  monthlyInteractionLimit: 2000,
  overflowBehavior: 'CONTINUAR_E_REGISTRAR',
};

export interface AiMonthlySummary {
  monthKey: string;
  totalTokens: number;
  doctorBotTokens: number;
  assistantTokens: number;
  totalInteractions: number;
  doctorBotInteractions: number;
  assistantInteractions: number;
  tokenUsagePercent: number;
  interactionUsagePercent: number;
  maxUsagePercent: number;
  alertLevel: 'NORMAL' | 'ALERTA_80' | 'ESTOURADA_100';
  isOverQuota: boolean;
  overageTokens: number;
  overageInteractions: number;
  isBlocked: boolean;
}

export function getMonthKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export function summarizeMonthlyAiUsage(
  records: AiUsageRecord[],
  config: AiQuotaConfig,
  referenceDate: Date = new Date()
): AiMonthlySummary {
  const monthKey = getMonthKey(referenceDate);
  const monthRecords = records.filter((r) => (r.createdAt || '').startsWith(monthKey));

  let doctorBotTokens = 0;
  let assistantTokens = 0;
  let doctorBotInteractions = 0;
  let assistantInteractions = 0;

  for (const r of monthRecords) {
    if (r.channel === 'DOCTORBOT') {
      doctorBotTokens += r.tokensUsed || 0;
      doctorBotInteractions += r.interactionsCount || 1;
    } else {
      assistantTokens += r.tokensUsed || 0;
      assistantInteractions += r.interactionsCount || 1;
    }
  }

  const totalTokens = doctorBotTokens + assistantTokens;
  const totalInteractions = doctorBotInteractions + assistantInteractions;

  const tokenUsagePercent =
    config.monthlyTokenLimit > 0
      ? Number(((totalTokens / config.monthlyTokenLimit) * 100).toFixed(1))
      : 0;
  const interactionUsagePercent =
    config.monthlyInteractionLimit > 0
      ? Number(((totalInteractions / config.monthlyInteractionLimit) * 100).toFixed(1))
      : 0;

  const maxUsagePercent = Math.max(tokenUsagePercent, interactionUsagePercent);
  const isOverQuota =
    (config.monthlyTokenLimit > 0 && totalTokens >= config.monthlyTokenLimit) ||
    (config.monthlyInteractionLimit > 0 && totalInteractions >= config.monthlyInteractionLimit);

  let alertLevel: AiMonthlySummary['alertLevel'] = 'NORMAL';
  if (isOverQuota || maxUsagePercent >= 100) {
    alertLevel = 'ESTOURADA_100';
  } else if (maxUsagePercent >= 80) {
    alertLevel = 'ALERTA_80';
  }

  return {
    monthKey,
    totalTokens,
    doctorBotTokens,
    assistantTokens,
    totalInteractions,
    doctorBotInteractions,
    assistantInteractions,
    tokenUsagePercent,
    interactionUsagePercent,
    maxUsagePercent,
    alertLevel,
    isOverQuota,
    overageTokens: Math.max(0, totalTokens - config.monthlyTokenLimit),
    overageInteractions: Math.max(0, totalInteractions - config.monthlyInteractionLimit),
    isBlocked: isOverQuota && config.overflowBehavior === 'LIMITAR_BLOQUEAR',
  };
}

export function tryRegisterAiUsage(params: {
  records: AiUsageRecord[];
  config: AiQuotaConfig;
  channel: AiChannelType;
  tokensUsed: number;
  interactionsCount?: number;
  userId?: string;
  userName?: string;
  referenceDate?: Date;
}): {
  allowed: boolean;
  message?: string;
  records: AiUsageRecord[];
  summary: AiMonthlySummary;
} {
  const {
    records,
    config,
    channel,
    tokensUsed,
    interactionsCount = 1,
    userId,
    userName,
    referenceDate = new Date(),
  } = params;

  const currentSummary = summarizeMonthlyAiUsage(records, config, referenceDate);
  if (currentSummary.isBlocked) {
    return {
      allowed: false,
      message: `Franquia mensal de IA atingida (${currentSummary.maxUsagePercent}%). O administrador configurou bloqueio automático ao atingir 100%.`,
      records,
      summary: currentSummary,
    };
  }

  const nextRecord: AiUsageRecord = {
    id: `aiu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    channel,
    tokensUsed: Math.max(0, Math.round(tokensUsed)),
    interactionsCount,
    userId,
    userName,
    createdAt: referenceDate.toISOString(),
  };

  const nextRecords = [nextRecord, ...records];
  const nextSummary = summarizeMonthlyAiUsage(nextRecords, config, referenceDate);

  return {
    allowed: true,
    records: nextRecords,
    summary: nextSummary,
  };
}

export interface AiMonthlyHistoryPoint {
  monthKey: string;
  label: string;
  doctorBotTokens: number;
  assistantTokens: number;
  totalTokens: number;
  doctorBotInteractions: number;
  assistantInteractions: number;
  totalInteractions: number;
}

export function buildLast6MonthsAiHistory(
  records: AiUsageRecord[],
  referenceDate: Date = new Date()
): AiMonthlyHistoryPoint[] {
  const result: AiMonthlyHistoryPoint[] = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCFullYear()).slice(-2)}`;

    const monthRecs = records.filter((r) => (r.createdAt || '').startsWith(key));
    let doctorBotTokens = 0;
    let assistantTokens = 0;
    let doctorBotInteractions = 0;
    let assistantInteractions = 0;

    for (const r of monthRecs) {
      if (r.channel === 'DOCTORBOT') {
        doctorBotTokens += r.tokensUsed || 0;
        doctorBotInteractions += r.interactionsCount || 1;
      } else {
        assistantTokens += r.tokensUsed || 0;
        assistantInteractions += r.interactionsCount || 1;
      }
    }

    result.push({
      monthKey: key,
      label,
      doctorBotTokens,
      assistantTokens,
      totalTokens: doctorBotTokens + assistantTokens,
      doctorBotInteractions,
      assistantInteractions,
      totalInteractions: doctorBotInteractions + assistantInteractions,
    });
  }

  return result;
}
