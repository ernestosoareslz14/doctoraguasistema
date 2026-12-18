import {
  AuditLogEntry,
  BackupLogEntry,
  Customer,
  FilterReplacementItem,
  FinancialTransaction,
  Purifier,
  SaleRecord,
  WorkOrder,
} from '../types';

export const GPS_LGPD_TERM_VERSION = 'LGPD-GPS-2026.1';

export function formatFortalezaTimestamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
  return `${parts} (America/Fortaleza)`;
}

export type FieldDiffMap = Record<string, { old: unknown; new: unknown }>;

export function computeObjectDiff(
  oldJson?: string | null,
  newJson?: string | null
): FieldDiffMap {
  let oldObj: Record<string, unknown> = {};
  let newObj: Record<string, unknown> = {};

  try {
    if (oldJson) oldObj = JSON.parse(oldJson);
  } catch {
    oldObj = { raw: oldJson };
  }
  try {
    if (newJson) newObj = JSON.parse(newJson);
  } catch {
    newObj = { raw: newJson };
  }

  const keys = new Set([...Object.keys(oldObj || {}), ...Object.keys(newObj || {})]);
  const diff: FieldDiffMap = {};

  for (const key of keys) {
    const oldVal = oldObj?.[key];
    const newVal = newObj?.[key];
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      diff[key] = { old: oldVal ?? null, new: newVal ?? null };
    }
  }
  return diff;
}

export function filterAuditLogs(
  logs: AuditLogEntry[],
  filters: {
    actorQuery?: string;
    startDate?: string;
    endDate?: string;
    entity?: string;
    action?: string;
  }
): AuditLogEntry[] {
  return logs.filter((log) => {
    if (filters.entity && filters.entity !== 'TODAS' && log.entity !== filters.entity) {
      return false;
    }
    if (filters.action && filters.action !== 'TODAS' && log.action !== filters.action) {
      return false;
    }
    if (filters.actorQuery && filters.actorQuery.trim()) {
      const q = filters.actorQuery.toLowerCase();
      const matchActor = log.actorName.toLowerCase().includes(q);
      const matchId = log.entityId.toLowerCase().includes(q);
      if (!matchActor && !matchId) return false;
    }
    const day = (log.createdAt || '').slice(0, 10);
    if (filters.startDate && day < filters.startDate) return false;
    if (filters.endDate && day > filters.endDate) return false;
    return true;
  });
}

export function isBackupOverdue24h(
  backups: BackupLogEntry[],
  referenceDate: Date = new Date()
): {
  overdue: boolean;
  hoursSinceLastSuccess: number | null;
  lastSuccess?: BackupLogEntry;
} {
  const successful = backups
    .filter((b) => b.status === 'SUCESSO')
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  if (successful.length === 0) {
    return { overdue: true, hoursSinceLastSuccess: null };
  }

  const last = successful[0];
  const diffHours =
    (referenceDate.getTime() - new Date(last.startedAt).getTime()) / (1000 * 60 * 60);

  return {
    overdue: diffHours > 24,
    hoursSinceLastSuccess: Number(diffHours.toFixed(1)),
    lastSuccess: last,
  };
}

export function hasCustomerChannelConsent(
  customer: Pick<
    Customer,
    'consentWhatsapp' | 'consentEmail' | 'consentSms' | 'consentCommunication' | 'isAnonymized'
  >,
  channel: 'WHATSAPP' | 'EMAIL' | 'SMS'
): boolean {
  if (customer.isAnonymized) return false;
  if (channel === 'WHATSAPP') {
    return customer.consentWhatsapp !== undefined
      ? Boolean(customer.consentWhatsapp)
      : Boolean(customer.consentCommunication);
  }
  if (channel === 'EMAIL') return Boolean(customer.consentEmail);
  if (channel === 'SMS') return Boolean(customer.consentSms);
  return false;
}

export function buildCustomerLgpdExportPackage(params: {
  customer: Customer;
  purifiers: Purifier[];
  filterReplacements: FilterReplacementItem[];
  workOrders: WorkOrder[];
  sales: SaleRecord[];
  financialTransactions: FinancialTransaction[];
}) {
  const { customer, purifiers, filterReplacements, workOrders, sales, financialTransactions } = params;
  const custPurifiers = purifiers.filter((p) => p.customerId === customer.id);
  const custReplacements = filterReplacements.filter((f) => f.customerId === customer.id);
  const custOrders = workOrders.filter((w) => w.customerId === customer.id);
  const custSales = sales.filter((s) => s.customerId === customer.id);
  const custFinancial = financialTransactions.filter((t) => t.customerId === customer.id);

  return {
    exportedAt: formatFortalezaTimestamp(),
    lgpdBasis: 'Art. 18 da Lei nº 13.709/2018 (Portabilidade e Acesso aos Dados)',
    customer,
    purifiers: custPurifiers,
    filterReplacements: custReplacements,
    workOrders: custOrders,
    sales: custSales,
    financialTransactions: custFinancial,
  };
}

export function buildCustomerLgpdExcelCsv(pkg: ReturnType<typeof buildCustomerLgpdExportPackage>): string {
  const rows: string[][] = [
    ['Secao', 'Campo / Codigo', 'Valor / Resumo'],
    ['Cliente', 'Nome', pkg.customer.name],
    ['Cliente', 'Documento', pkg.customer.document],
    ['Cliente', 'Telefone', pkg.customer.phone],
    ['Cliente', 'E-mail', pkg.customer.email || ''],
    ['Cliente', 'Endereco', `${pkg.customer.street}, ${pkg.customer.number} - ${pkg.customer.district}`],
    ['LGPD', 'Consentimento WhatsApp', pkg.customer.consentWhatsapp ? 'Sim' : 'Nao'],
    ['LGPD', 'Consentimento Email', pkg.customer.consentEmail ? 'Sim' : 'Nao'],
    ['LGPD', 'Consentimento SMS', pkg.customer.consentSms ? 'Sim' : 'Nao'],
    ['LGPD', 'Data / Origem Consentimento', `${pkg.customer.consentDate || '-'} (${pkg.customer.consentOrigin || '-'})`],
    ...pkg.purifiers.map((p) => ['Equipamento', p.serialNumber, `${p.brand} ${p.model} (${p.refillModel})`]),
    ...pkg.workOrders.map((w) => ['Ordem de Servico', w.code, `${w.status} - R$ ${w.totalAmount.toFixed(2)}`]),
    ...pkg.sales.map((s) => ['Venda', s.code, `${s.status} - R$ ${s.totalAmount.toFixed(2)}`]),
    ...pkg.financialTransactions.map((f) => ['Financeiro', f.documentNumber || f.id, `${f.type} ${f.status} - R$ ${f.amount.toFixed(2)}`]),
  ];
  return '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
}

export function anonymizeCustomerRecord(customer: Customer): {
  anonymizedCustomer: Customer;
  oldSnapshot: Partial<Customer>;
  newSnapshot: Partial<Customer>;
} {
  const token = customer.id.slice(-8).toUpperCase();
  const nowIso = new Date().toISOString();

  const oldSnapshot: Partial<Customer> = {
    name: customer.name,
    document: customer.document,
    email: customer.email,
    phone: customer.phone,
    street: customer.street,
    consentWhatsapp: customer.consentWhatsapp,
    consentEmail: customer.consentEmail,
    consentSms: customer.consentSms,
  };

  const anonymizedCustomer: Customer = {
    ...customer,
    name: `TITULAR ANONIMIZADO #${token}`,
    tradeName: undefined,
    document: `ANON-${token}`,
    email: `anon-${token.toLowerCase()}@anonimizado.lgpd`,
    phone: '(00) 00000-0000',
    phoneSecondary: undefined,
    zipCode: '00000-000',
    street: 'Endereço anonimizado (LGPD)',
    number: 'S/N',
    complement: undefined,
    notes: 'Dados pessoais anonimizados mediante solicitação do titular. Registros fiscais/financeiros mantidos por obrigação legal.',
    consentCommunication: false,
    consentWhatsapp: false,
    consentEmail: false,
    consentSms: false,
    isAnonymized: true,
    anonymizedAt: nowIso,
    contacts: [],
    addresses: (customer.addresses || []).map((a) => ({
      ...a,
      street: 'Endereço anonimizado (LGPD)',
      number: 'S/N',
      complement: undefined,
      zipCode: '00000-000',
    })),
  };

  const newSnapshot: Partial<Customer> = {
    name: anonymizedCustomer.name,
    document: anonymizedCustomer.document,
    email: anonymizedCustomer.email,
    phone: anonymizedCustomer.phone,
    isAnonymized: true,
    anonymizedAt: nowIso,
  };

  return { anonymizedCustomer, oldSnapshot, newSnapshot };
}
