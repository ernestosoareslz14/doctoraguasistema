import * as XLSX from 'xlsx';
import {
  Customer,
  FilterReplacementItem,
  FinancialTransaction,
  Purifier,
  StockItem,
  WorkOrder,
} from '../types';
import {
  calculateNextReplacementDate,
  determineFilterStatus,
} from '../utils/customerEquipmentUtils';

export type ImportEntityType =
  | 'CLIENTES'
  | 'ENDERECOS'
  | 'EQUIPAMENTOS'
  | 'ESTOQUE'
  | 'ORDENS_SERVICO'
  | 'FINANCEIRO';

export type DuplicateHandlingMode = 'ONLY_NEW' | 'UPDATE_EXISTING';

export interface ImportFieldSpec {
  key: string;
  label: string;
  required?: boolean;
  synonyms: string[];
}

export const IMPORT_ENTITY_SPECS: Record<
  ImportEntityType,
  {
    label: string;
    legacyHint: string;
    fields: ImportFieldSpec[];
    sampleRow: Record<string, string | number>;
  }
> = {
  CLIENTES: {
    label: 'Clientes (PF / PJ)',
    legacyHint: 'Field Control / QuantoSobra',
    fields: [
      { key: 'name', label: 'Nome / Razão Social', required: true, synonyms: ['nome', 'cliente', 'razao_social', 'name'] },
      { key: 'document', label: 'CPF / CNPJ', required: true, synonyms: ['cpf', 'cnpj', 'cpf_cnpj', 'documento', 'document'] },
      { key: 'phone', label: 'Telefone / WhatsApp', required: true, synonyms: ['telefone', 'whatsapp', 'celular', 'fone', 'phone'] },
      { key: 'email', label: 'E-mail', synonyms: ['email', 'e-mail'] },
      { key: 'district', label: 'Bairro', required: true, synonyms: ['bairro', 'district'] },
      { key: 'street', label: 'Logradouro / Rua', synonyms: ['rua', 'endereco', 'logradouro', 'street'] },
      { key: 'number', label: 'Número', synonyms: ['numero', 'num', 'number'] },
      { key: 'city', label: 'Cidade', synonyms: ['cidade', 'city'] },
      { key: 'state', label: 'UF', synonyms: ['uf', 'estado', 'state'] },
    ],
    sampleRow: {
      nome: 'Clínica Saúde Renascença',
      cpf_cnpj: '11.222.333/0001-81',
      telefone: '(98) 98811-2233',
      email: 'contato@sauderenascenca.com.br',
      bairro: 'Jardim Renascença',
      rua: 'Av. Colares Moreira',
      numero: '450',
      cidade: 'São Luís',
      uf: 'MA',
    },
  },
  ENDERECOS: {
    label: 'Endereços Adicionais',
    legacyHint: 'Field Control',
    fields: [
      { key: 'customerDocument', label: 'CPF / CNPJ do Cliente', required: true, synonyms: ['cpf_cnpj', 'documento', 'cpf', 'cnpj'] },
      { key: 'type', label: 'Tipo (INSTALACAO/COBRANCA)', synonyms: ['tipo', 'type'] },
      { key: 'street', label: 'Logradouro', required: true, synonyms: ['rua', 'logradouro', 'endereco', 'street'] },
      { key: 'number', label: 'Número', required: true, synonyms: ['numero', 'number'] },
      { key: 'district', label: 'Bairro', required: true, synonyms: ['bairro', 'district'] },
      { key: 'city', label: 'Cidade', synonyms: ['cidade', 'city'] },
      { key: 'state', label: 'UF', synonyms: ['uf', 'estado', 'state'] },
      { key: 'zipCode', label: 'CEP', synonyms: ['cep', 'zipcode'] },
    ],
    sampleRow: {
      cpf_cnpj: '11.222.333/0001-81',
      tipo: 'INSTALACAO',
      logradouro: 'Av. dos Holandeses',
      numero: '1200',
      bairro: 'Calhau',
      cidade: 'São Luís',
      uf: 'MA',
      cep: '65071-380',
    },
  },
  EQUIPAMENTOS: {
    label: 'Equipamentos / Purificadores Instalados',
    legacyHint: 'Field Control',
    fields: [
      { key: 'customerDocument', label: 'CPF / CNPJ do Cliente', required: true, synonyms: ['cpf_cnpj', 'documento_cliente', 'cpf', 'cnpj'] },
      { key: 'brand', label: 'Marca', required: true, synonyms: ['marca', 'fabricante', 'brand'] },
      { key: 'model', label: 'Modelo', required: true, synonyms: ['modelo', 'equipamento', 'model'] },
      { key: 'serialNumber', label: 'Número de Série', required: true, synonyms: ['serie', 'serial', 'numero_serie', 'serialnumber'] },
      { key: 'refillModel', label: 'Refil Compatível', required: true, synonyms: ['refil', 'modelo_refil', 'refill'] },
      { key: 'cycleMonths', label: 'Periodicidade (Meses)', required: true, synonyms: ['ciclo', 'periodicidade', 'meses', 'cyclemonths'] },
      { key: 'lastReplacementDate', label: 'Data Última Troca', required: true, synonyms: ['ultima_troca', 'data_ultima_troca', 'lastreplacementdate'] },
      { key: 'installationDate', label: 'Data Instalação', synonyms: ['instalacao', 'data_instalacao', 'installationdate'] },
      { key: 'locationInProperty', label: 'Local no Imóvel', synonyms: ['local', 'ambiente', 'locationinproperty'] },
    ],
    sampleRow: {
      cpf_cnpj: '11.222.333/0001-81',
      marca: 'IBBL',
      model: 'FR600 Speciale',
      numero_serie: 'IBBL-FC-8801',
      refil: 'Refil Girou Trocou C+3',
      periodicidade: 6,
      ultima_troca: '01/08/2026',
      data_instalacao: '15/01/2025',
      local: 'Recepção Principal',
    },
  },
  ESTOQUE: {
    label: 'Produtos e Estoque',
    legacyHint: 'QuantoSobra',
    fields: [
      { key: 'sku', label: 'Código SKU', required: true, synonyms: ['sku', 'codigo', 'codigo_produto'] },
      { key: 'name', label: 'Nome do Produto', required: true, synonyms: ['nome', 'descricao', 'produto', 'name'] },
      { key: 'category', label: 'Categoria (REFIL/PURIFICADOR/...)', required: true, synonyms: ['categoria', 'category'] },
      { key: 'currentStock', label: 'Saldo Atual', required: true, synonyms: ['quantidade', 'saldo', 'quantidade_estoque', 'estoque'] },
      { key: 'minStockAlert', label: 'Estoque Mínimo', required: true, synonyms: ['minimo', 'estoque_minimo', 'minstockalert'] },
      { key: 'costPrice', label: 'Preço de Custo (R$)', required: true, synonyms: ['custo', 'preco_custo', 'costprice'] },
      { key: 'salePrice', label: 'Preço de Venda (R$)', required: true, synonyms: ['venda', 'preco_venda', 'saleprice'] },
      { key: 'compatibleModels', label: 'Modelos Compatíveis', synonyms: ['compativeis', 'modelos_compativeis'] },
    ],
    sampleRow: {
      codigo_produto: 'REF-EVEREST-SOFT',
      descricao: 'Refil Original Everest Soft 2 em 1',
      categoria: 'REFIL',
      quantidade_estoque: 25,
      estoque_minimo: 8,
      preco_custo: '72,00',
      preco_venda: '165,00',
      modelos_compativeis: 'Soft Star, Soft Plus, Soft Fit',
    },
  },
  ORDENS_SERVICO: {
    label: 'Histórico de Ordens de Serviço',
    legacyHint: 'Field Control',
    fields: [
      { key: 'code', label: 'Código da OS', required: true, synonyms: ['codigo', 'numero_os', 'os', 'code'] },
      { key: 'customerDocument', label: 'CPF / CNPJ do Cliente', required: true, synonyms: ['cpf_cnpj', 'documento', 'cpf', 'cnpj'] },
      { key: 'serviceType', label: 'Tipo (TROCA_REFIL/MANUTENCAO_CORRETIVA)', required: true, synonyms: ['tipo', 'tipo_servico', 'servicetype'] },
      { key: 'status', label: 'Status (CONCLUIDA/AGENDADA)', required: true, synonyms: ['status', 'situacao'] },
      { key: 'scheduledDate', label: 'Data Agendada', required: true, synonyms: ['data', 'data_agendada', 'scheduleddate'] },
      { key: 'technicianName', label: 'Técnico Responsável', synonyms: ['tecnico', 'tecnico_responsavel'] },
      { key: 'description', label: 'Descrição', required: true, synonyms: ['descricao', 'observacao', 'description'] },
      { key: 'totalAmount', label: 'Valor Total (R$)', required: true, synonyms: ['valor', 'total', 'totalamount'] },
    ],
    sampleRow: {
      numero_os: 'FC-2026-0041',
      cpf_cnpj: '11.222.333/0001-81',
      tipo_servico: 'TROCA_REFIL',
      status: 'CONCLUIDA',
      data_agendada: '10/11/2026',
      tecnico_responsavel: 'Carlos Eduardo Mendes',
      descricao: 'Troca semestral de refil importada do Field Control',
      valor: '145,00',
    },
  },
  FINANCEIRO: {
    label: 'Contas a Pagar / Receber',
    legacyHint: 'QuantoSobra',
    fields: [
      { key: 'documentNumber', label: 'Nº Documento / Título', required: true, synonyms: ['documento', 'numero_doc', 'titulo', 'documentnumber'] },
      { key: 'description', label: 'Descrição', required: true, synonyms: ['descricao', 'historico', 'description'] },
      { key: 'type', label: 'Tipo (RECEITA / DESPESA)', required: true, synonyms: ['tipo', 'natureza', 'type'] },
      { key: 'amount', label: 'Valor (R$)', required: true, synonyms: ['valor', 'amount'] },
      { key: 'dueDate', label: 'Vencimento', required: true, synonyms: ['vencimento', 'data_vencimento', 'duedate'] },
      { key: 'status', label: 'Status (PAGO / PENDENTE)', required: true, synonyms: ['status', 'situacao'] },
      { key: 'customerDocument', label: 'CPF / CNPJ Cliente (opcional)', synonyms: ['cpf_cnpj', 'documento_cliente'] },
      { key: 'paymentMethod', label: 'Forma Pagamento (PIX/BOLETO/DINHEIRO)', synonyms: ['pagamento', 'forma_pagamento'] },
    ],
    sampleRow: {
      numero_doc: 'QS-2026-991',
      descricao: 'Fatura Mensal Locação Purificador',
      tipo: 'RECEITA',
      valor: '189,90',
      vencimento: '15/12/2026',
      status: 'PENDENTE',
      cpf_cnpj: '11.222.333/0001-81',
      forma_pagamento: 'BOLETO',
    },
  },
};

export const IMPORT_TEMPLATES_STORAGE_KEY = 'da360_import_mapping_templates';

export interface ImportMappingTemplate {
  id: string;
  name: string;
  entityType: ImportEntityType;
  mapping: Record<string, string>; // systemFieldKey -> fileColumnName
  savedAt: string;
}

export function isValidCpfOrCnpj(raw: string): boolean {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11) {
    if (/^(\d)\1{10}$/.test(digits)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
    let d1 = (sum * 10) % 11;
    if (d1 === 10) d1 = 0;
    if (d1 !== Number(digits[9])) return false;

    sum = 0;
    for (let i = 0; i < 10; i++) sum += Number(digits[i]) * (11 - i);
    let d2 = (sum * 10) % 11;
    if (d2 === 10) d2 = 0;
    return d2 === Number(digits[10]);
  }
  if (digits.length === 14) {
    if (/^(\d)\1{13}$/.test(digits)) return false;
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(digits[i]) * w1[i];
    let r = sum % 11;
    const d1 = r < 2 ? 0 : 11 - r;
    if (d1 !== Number(digits[12])) return false;

    sum = 0;
    for (let i = 0; i < 13; i++) sum += Number(digits[i]) * w2[i];
    r = sum % 11;
    const d2 = r < 2 ? 0 : 11 - r;
    return d2 === Number(digits[13]);
  }
  return false;
}

export function normalizeImportDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : s;
  }

  const brMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    const iso = `${yyyy}-${mm}-${dd}`;
    const d = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return null;
    if (d.getUTCMonth() + 1 !== Number(mm) || d.getUTCDate() !== Number(dd)) return null;
    return iso;
  }

  return null;
}

export function normalizeImportCurrency(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Number(raw.toFixed(2)) : null;
  const cleaned = String(raw)
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return null;

  // Suporta 1.234,56 ou 1234.56
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : null;
}

export function parseSpreadsheetData(input: ArrayBuffer | Uint8Array | string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string', raw: true })
      : XLSX.read(input, { type: 'array', raw: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) return { headers: [], rows: [] };

  const headers = Object.keys(rawRows[0]);
  const rows = rawRows.map((r) => {
    const out: Record<string, string> = {};
    for (const h of headers) {
      out[h] = String(r[h] ?? '').trim();
    }
    return out;
  });
  return { headers, rows };
}

export function suggestInitialMapping(
  entityType: ImportEntityType,
  fileHeaders: string[]
): Record<string, string> {
  const spec = IMPORT_ENTITY_SPECS[entityType];
  const mapping: Record<string, string> = {};
  const normalizedHeaders = fileHeaders.map((h) => ({
    raw: h,
    norm: h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '_'),
  }));

  for (const field of spec.fields) {
    const match = normalizedHeaders.find(
      (h) =>
        h.norm === field.key.toLowerCase() ||
        field.synonyms.some((syn) => h.norm === syn || h.norm.includes(syn))
    );
    if (match) mapping[field.key] = match.raw;
  }
  return mapping;
}

export interface ValidatedImportRow {
  rowNumber: number;
  rawRow: Record<string, string>;
  mappedData: Record<string, unknown>;
  action: 'NEW' | 'UPDATE' | 'IGNORED' | 'ERROR';
  errors: string[];
}

export interface ImportValidationReport {
  rows: ValidatedImportRow[];
  newCount: number;
  updateCount: number;
  ignoredCount: number;
  errorCount: number;
}

export function validateImportRows(params: {
  entityType: ImportEntityType;
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  duplicateMode: DuplicateHandlingMode;
  existingData: {
    customers: Customer[];
    purifiers: Purifier[];
    stock: StockItem[];
    workOrders: WorkOrder[];
    financialTransactions: FinancialTransaction[];
  };
}): ImportValidationReport {
  const { entityType, rows, mapping, duplicateMode, existingData } = params;
  const spec = IMPORT_ENTITY_SPECS[entityType];

  const seenDocsInBatch = new Set<string>();
  const seenPhonesInBatch = new Set<string>();
  const seenKeysInBatch = new Set<string>();

  const existingCustDocs = new Set(existingData.customers.map((c) => c.document.replace(/\D/g, '')));
  const existingCustPhones = new Set(existingData.customers.map((c) => c.phone.replace(/\D/g, '')));
  const existingPurifierSerials = new Set(existingData.purifiers.map((p) => p.serialNumber.toUpperCase()));
  const existingStockSkus = new Set(existingData.stock.map((s) => s.sku.toUpperCase()));
  const existingOrderCodes = new Set(existingData.workOrders.map((w) => w.code.toUpperCase()));
  const existingFinDocs = new Set(
    existingData.financialTransactions.map((f) => (f.documentNumber || f.id).toUpperCase())
  );

  const validated: ValidatedImportRow[] = [];

  rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // linha 1 é cabeçalho
    const mapped: Record<string, unknown> = {};
    const errors: string[] = [];

    for (const field of spec.fields) {
      const col = mapping[field.key];
      const val = col ? (rawRow[col] ?? '').trim() : '';
      mapped[field.key] = val;
      if (field.required && !val) {
        errors.push(`Campo obrigatório vazio: ${field.label}`);
      }
    }

    let isDuplicateExisting = false;

    if (entityType === 'CLIENTES') {
      const docRaw = String(mapped.document || '');
      const docDigits = docRaw.replace(/\D/g, '');
      const phoneDigits = String(mapped.phone || '').replace(/\D/g, '');

      if (docRaw && !isValidCpfOrCnpj(docRaw)) {
        errors.push(`CPF/CNPJ inválido: ${docRaw}`);
      }
      if (docDigits) {
        if (seenDocsInBatch.has(docDigits)) {
          errors.push(`CPF/CNPJ duplicado na planilha: ${docRaw}`);
        } else {
          seenDocsInBatch.add(docDigits);
        }
      }
      if (phoneDigits) {
        if (seenPhonesInBatch.has(phoneDigits)) {
          errors.push(`Telefone duplicado na planilha: ${mapped.phone}`);
        } else {
          seenPhonesInBatch.add(phoneDigits);
        }
      }
      if (existingCustDocs.has(docDigits) || (phoneDigits && existingCustPhones.has(phoneDigits))) {
        isDuplicateExisting = true;
      }
    } else if (entityType === 'ENDERECOS') {
      const docRaw = String(mapped.customerDocument || '');
      if (docRaw && !isValidCpfOrCnpj(docRaw)) {
        errors.push(`CPF/CNPJ inválido: ${docRaw}`);
      } else if (docRaw && !existingCustDocs.has(docRaw.replace(/\D/g, ''))) {
        errors.push(`Cliente com CPF/CNPJ ${docRaw} não encontrado na base.`);
      }
    } else if (entityType === 'EQUIPAMENTOS') {
      const docRaw = String(mapped.customerDocument || '');
      if (docRaw && !isValidCpfOrCnpj(docRaw)) {
        errors.push(`CPF/CNPJ inválido: ${docRaw}`);
      } else if (docRaw && !existingCustDocs.has(docRaw.replace(/\D/g, ''))) {
        errors.push(`Cliente ${docRaw} não encontrado para vincular o purificador.`);
      }

      const lastDate = normalizeImportDate(mapped.lastReplacementDate);
      if (!lastDate) {
        errors.push(`Data da última troca inválida: '${mapped.lastReplacementDate}' (use DD/MM/AAAA ou AAAA-MM-DD)`);
      } else {
        mapped.lastReplacementDate = lastDate;
      }

      if (mapped.installationDate) {
        const instDate = normalizeImportDate(mapped.installationDate);
        if (!instDate) {
          errors.push(`Data de instalação inválida: '${mapped.installationDate}'`);
        } else {
          mapped.installationDate = instDate;
        }
      }

      const cycle = Number(mapped.cycleMonths);
      if (!Number.isFinite(cycle) || cycle <= 0) {
        errors.push(`Periodicidade inválida: '${mapped.cycleMonths}'`);
      } else {
        mapped.cycleMonths = cycle;
      }

      const serial = String(mapped.serialNumber || '').toUpperCase();
      if (serial) {
        if (seenKeysInBatch.has(serial)) errors.push(`Número de série duplicado no arquivo: ${serial}`);
        seenKeysInBatch.add(serial);
        if (existingPurifierSerials.has(serial)) isDuplicateExisting = true;
      }
    } else if (entityType === 'ESTOQUE') {
      const cost = normalizeImportCurrency(mapped.costPrice);
      const sale = normalizeImportCurrency(mapped.salePrice);
      const qty = Number(mapped.currentStock);
      const minQty = Number(mapped.minStockAlert);
      if (cost === null || cost < 0) errors.push(`Preço de custo inválido: '${mapped.costPrice}'`);
      else mapped.costPrice = cost;
      if (sale === null || sale < 0) errors.push(`Preço de venda inválido: '${mapped.salePrice}'`);
      else mapped.salePrice = sale;
      if (!Number.isFinite(qty) || qty < 0) errors.push(`Saldo inválido: '${mapped.currentStock}'`);
      else mapped.currentStock = qty;
      if (!Number.isFinite(minQty) || minQty < 0) errors.push(`Estoque mínimo inválido: '${mapped.minStockAlert}'`);
      else mapped.minStockAlert = minQty;

      const sku = String(mapped.sku || '').toUpperCase();
      if (sku) {
        if (seenKeysInBatch.has(sku)) errors.push(`SKU duplicado no arquivo: ${sku}`);
        seenKeysInBatch.add(sku);
        if (existingStockSkus.has(sku)) isDuplicateExisting = true;
      }
    } else if (entityType === 'ORDENS_SERVICO') {
      const sched = normalizeImportDate(mapped.scheduledDate);
      if (!sched) errors.push(`Data agendada inválida: '${mapped.scheduledDate}'`);
      else mapped.scheduledDate = sched;
      const total = normalizeImportCurrency(mapped.totalAmount);
      if (total === null || total < 0) errors.push(`Valor inválido: '${mapped.totalAmount}'`);
      else mapped.totalAmount = total;
      const code = String(mapped.code || '').toUpperCase();
      if (code) {
        if (seenKeysInBatch.has(code)) errors.push(`Código OS duplicado no arquivo: ${code}`);
        seenKeysInBatch.add(code);
        if (existingOrderCodes.has(code)) isDuplicateExisting = true;
      }
    } else if (entityType === 'FINANCEIRO') {
      const due = normalizeImportDate(mapped.dueDate);
      if (!due) errors.push(`Data de vencimento inválida: '${mapped.dueDate}'`);
      else mapped.dueDate = due;
      const amt = normalizeImportCurrency(mapped.amount);
      if (amt === null || amt <= 0) errors.push(`Valor inválido: '${mapped.amount}'`);
      else mapped.amount = amt;
      const docNum = String(mapped.documentNumber || '').toUpperCase();
      if (docNum) {
        if (seenKeysInBatch.has(docNum)) errors.push(`Nº Documento duplicado no arquivo: ${docNum}`);
        seenKeysInBatch.add(docNum);
        if (existingFinDocs.has(docNum)) isDuplicateExisting = true;
      }
    }

    let action: ValidatedImportRow['action'] = 'NEW';
    if (errors.length > 0) {
      action = 'ERROR';
    } else if (isDuplicateExisting) {
      action = duplicateMode === 'UPDATE_EXISTING' ? 'UPDATE' : 'IGNORED';
    }

    validated.push({ rowNumber, rawRow, mappedData: mapped, action, errors });
  });

  return {
    rows: validated,
    newCount: validated.filter((r) => r.action === 'NEW').length,
    updateCount: validated.filter((r) => r.action === 'UPDATE').length,
    ignoredCount: validated.filter((r) => r.action === 'IGNORED').length,
    errorCount: validated.filter((r) => r.action === 'ERROR').length,
  };
}

export function buildErrorSpreadsheetCsv(report: ImportValidationReport): string {
  const errorRows = report.rows.filter((r) => r.action === 'ERROR');
  if (errorRows.length === 0) return '';
  const origCols = Object.keys(errorRows[0].rawRow);
  const headers = ['Linha', ...origCols, 'Motivo_Erro'];
  const lines = errorRows.map((r) => [
    String(r.rowNumber),
    ...origCols.map((c) => r.rawRow[c] || ''),
    r.errors.join(' | '),
  ]);
  return '\uFEFF' + [headers, ...lines].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
}

export function buildImportTemplateWorkbook(entityType: ImportEntityType): Uint8Array {
  const spec = IMPORT_ENTITY_SPECS[entityType];
  const ws = XLSX.utils.json_to_sheet([spec.sampleRow]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, entityType);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}

export function executeTransactionalBatchImport(params: {
  entityType: ImportEntityType;
  validation: ImportValidationReport;
  customers: Customer[];
  purifiers: Purifier[];
  filterReplacements: FilterReplacementItem[];
  stock: StockItem[];
  workOrders: WorkOrder[];
  financialTransactions: FinancialTransaction[];
}): {
  success: boolean;
  summary: { imported: number; updated: number; ignored: number; errors: number };
  nextCustomers: Customer[];
  nextPurifiers: Purifier[];
  nextFilterReplacements: FilterReplacementItem[];
  nextStock: StockItem[];
  nextWorkOrders: WorkOrder[];
  nextFinancialTransactions: FinancialTransaction[];
} {
  const {
    entityType,
    validation,
    customers,
    purifiers,
    filterReplacements,
    stock,
    workOrders,
    financialTransactions,
  } = params;

  const nextCustomers = [...customers];
  const nextPurifiers = [...purifiers];
  const nextFilterReplacements = [...filterReplacements];
  const nextStock = [...stock];
  const nextWorkOrders = [...workOrders];
  const nextFinancialTransactions = [...financialTransactions];

  let imported = 0;
  let updated = 0;
  let ignored = 0;
  let errors = 0;

  // Transação em lote: processa apenas linhas válidas (NEW ou UPDATE)
  for (const row of validation.rows) {
    if (row.action === 'ERROR') {
      errors++;
      continue;
    }
    if (row.action === 'IGNORED') {
      ignored++;
      continue;
    }

    const d = row.mappedData;
    const nowIso = new Date().toISOString();

    if (entityType === 'CLIENTES') {
      const docDigits = String(d.document || '').replace(/\D/g, '');
      const idx = nextCustomers.findIndex((c) => c.document.replace(/\D/g, '') === docDigits);
      if (row.action === 'UPDATE' && idx !== -1) {
        nextCustomers[idx] = {
          ...nextCustomers[idx],
          name: String(d.name),
          phone: String(d.phone),
          email: String(d.email || nextCustomers[idx].email || ''),
          district: String(d.district),
          street: String(d.street || nextCustomers[idx].street),
          number: String(d.number || nextCustomers[idx].number),
        };
        updated++;
      } else {
        const newCust: Customer = {
          id: `cli-imp-${Date.now()}-${row.rowNumber}`,
          type: docDigits.length === 14 ? 'PESSOA_JURIDICA' : 'PESSOA_FISICA',
          name: String(d.name),
          document: String(d.document),
          phone: String(d.phone),
          email: d.email ? String(d.email) : undefined,
          zipCode: String(d.zipCode || '65000-000'),
          street: String(d.street || 'Não informado'),
          number: String(d.number || 'S/N'),
          district: String(d.district),
          city: String(d.city || 'São Luís'),
          state: String(d.state || 'MA'),
          latitude: -2.5297,
          longitude: -44.3028,
          status: 'ATIVO',
          activePurifiersCount: 0,
          createdAt: nowIso,
        };
        nextCustomers.unshift(newCust);
        imported++;
      }
    } else if (entityType === 'ENDERECOS') {
      const docDigits = String(d.customerDocument || '').replace(/\D/g, '');
      const idx = nextCustomers.findIndex((c) => c.document.replace(/\D/g, '') === docDigits);
      if (idx !== -1) {
        const addr = {
          id: `addr-imp-${Date.now()}-${row.rowNumber}`,
          type: (String(d.type || 'INSTALACAO').toUpperCase() === 'COBRANCA' ? 'COBRANCA' : 'INSTALACAO') as 'INSTALACAO' | 'COBRANCA',
          street: String(d.street),
          number: String(d.number),
          complement: d.complement ? String(d.complement) : undefined,
          district: String(d.district),
          city: String(d.city || 'São Luís'),
          state: String(d.state || 'MA'),
          zipCode: String(d.zipCode || '65000-000'),
          isDefault: false,
        };
        nextCustomers[idx] = {
          ...nextCustomers[idx],
          addresses: [...(nextCustomers[idx].addresses || []), addr],
        };
        updated++;
      }
    } else if (entityType === 'EQUIPAMENTOS') {
      const docDigits = String(d.customerDocument || '').replace(/\D/g, '');
      const cust = nextCustomers.find((c) => c.document.replace(/\D/g, '') === docDigits);
      const lastDate = String(d.lastReplacementDate);
      const cycleMonths = Number(d.cycleMonths || 6);
      // Regra obrigatória: recalcular automaticamente a próxima troca de refil
      const nextDue = calculateNextReplacementDate(lastDate, cycleMonths);
      const statusInfo = determineFilterStatus(nextDue);
      const serial = String(d.serialNumber);
      const idx = nextPurifiers.findIndex((p) => p.serialNumber.toUpperCase() === serial.toUpperCase());

      if (row.action === 'UPDATE' && idx !== -1) {
        nextPurifiers[idx] = {
          ...nextPurifiers[idx],
          brand: String(d.brand),
          model: String(d.model),
          refillModel: String(d.refillModel),
          cycleMonths,
          lastReplacementDate: lastDate,
          nextReplacementDate: nextDue,
          filterStatus: statusInfo.status,
        };
        updated++;
      } else {
        const purId = `pur-imp-${Date.now()}-${row.rowNumber}`;
        const newPur: Purifier = {
          id: purId,
          customerId: cust?.id || 'cli-imp',
          customerName: cust?.name || 'Cliente Importado',
          addressDistrict: cust?.district || 'São Luís',
          addressStreet: cust?.street || '',
          brand: String(d.brand),
          model: String(d.model),
          serialNumber: serial,
          installationDate: String(d.installationDate || lastDate),
          locationInProperty: String(d.locationInProperty || 'Principal'),
          voltage: '220V',
          cycleMonths,
          lastReplacementDate: lastDate,
          nextReplacementDate: nextDue,
          filterStatus: statusInfo.status,
          refillModel: String(d.refillModel),
          replacementHistory: [],
        };
        nextPurifiers.unshift(newPur);
        nextFilterReplacements.unshift({
          id: `fr-imp-${Date.now()}-${row.rowNumber}`,
          purifierId: purId,
          customerId: newPur.customerId,
          customerName: newPur.customerName,
          district: newPur.addressDistrict || 'São Luís',
          purifierModel: `${newPur.brand} ${newPur.model}`,
          refillModel: newPur.refillModel,
          lastChangedDate: lastDate,
          scheduledDate: nextDue,
          status: statusInfo.status,
          daysRemaining: statusInfo.daysRemaining,
          whatsappNotified: false,
        });
        imported++;
      }
    } else if (entityType === 'ESTOQUE') {
      const sku = String(d.sku).toUpperCase();
      const idx = nextStock.findIndex((s) => s.sku.toUpperCase() === sku);
      const cat = String(d.category || 'REFIL').toUpperCase() as StockItem['category'];
      const compat = String(d.compatibleModels || 'Universal').split(',').map((x) => x.trim()).filter(Boolean);

      if (row.action === 'UPDATE' && idx !== -1) {
        nextStock[idx] = {
          ...nextStock[idx],
          name: String(d.name),
          currentStock: Number(d.currentStock),
          minStockAlert: Number(d.minStockAlert),
          costPrice: Number(d.costPrice),
          salePrice: Number(d.salePrice),
        };
        updated++;
      } else {
        nextStock.unshift({
          id: `stk-imp-${Date.now()}-${row.rowNumber}`,
          sku,
          name: String(d.name),
          category: cat,
          currentStock: Number(d.currentStock),
          minStockAlert: Number(d.minStockAlert),
          costPrice: Number(d.costPrice),
          salePrice: Number(d.salePrice),
          locationBin: String(d.locationBin || 'Matriz São Luís'),
          compatibleModels: compat.length > 0 ? compat : ['Universal'],
          status: 'ATIVO',
          isDeleted: false,
        });
        imported++;
      }
    } else if (entityType === 'ORDENS_SERVICO') {
      const docDigits = String(d.customerDocument || '').replace(/\D/g, '');
      const cust = nextCustomers.find((c) => c.document.replace(/\D/g, '') === docDigits);
      const code = String(d.code);
      const idx = nextWorkOrders.findIndex((w) => w.code.toUpperCase() === code.toUpperCase());
      const status = String(d.status || 'CONCLUIDA').toUpperCase() as WorkOrder['status'];

      if (row.action === 'UPDATE' && idx !== -1) {
        nextWorkOrders[idx] = {
          ...nextWorkOrders[idx],
          status,
          description: String(d.description),
          totalAmount: Number(d.totalAmount),
        };
        updated++;
      } else {
        nextWorkOrders.unshift({
          id: `os-imp-${Date.now()}-${row.rowNumber}`,
          code,
          customerId: cust?.id || 'cli-imp',
          customerName: cust?.name || 'Cliente Importado',
          customerPhone: cust?.phone || '',
          district: cust?.district || 'São Luís',
          address: cust?.street || 'São Luís/MA',
          type: String(d.serviceType || 'TROCA_REFIL') as WorkOrder['type'],
          status,
          priority: 'NORMAL',
          scheduledDate: String(d.scheduledDate),
          scheduledTimeWindow: '08:00 - 18:00',
          completedAt: status === 'CONCLUIDA' ? `${d.scheduledDate}T12:00:00.000Z` : undefined,
          assignedTechName: d.technicianName ? String(d.technicianName) : undefined,
          description: String(d.description),
          totalAmount: Number(d.totalAmount),
          createdAt: nowIso,
        });
        imported++;
      }
    } else if (entityType === 'FINANCEIRO') {
      const docDigits = String(d.customerDocument || '').replace(/\D/g, '');
      const cust = nextCustomers.find((c) => c.document.replace(/\D/g, '') === docDigits);
      const docNum = String(d.documentNumber);
      const idx = nextFinancialTransactions.findIndex((f) => (f.documentNumber || f.id).toUpperCase() === docNum.toUpperCase());

      if (row.action === 'UPDATE' && idx !== -1) {
        nextFinancialTransactions[idx] = {
          ...nextFinancialTransactions[idx],
          description: String(d.description),
          amount: Number(d.amount),
          dueDate: String(d.dueDate),
          status: String(d.status || 'PENDENTE').toUpperCase() as FinancialTransaction['status'],
        };
        updated++;
      } else {
        nextFinancialTransactions.unshift({
          id: `fin-imp-${Date.now()}-${row.rowNumber}`,
          documentNumber: docNum,
          description: String(d.description),
          type: String(d.type || 'RECEITA').toUpperCase() as FinancialTransaction['type'],
          amount: Number(d.amount),
          dueDate: String(d.dueDate),
          status: String(d.status || 'PENDENTE').toUpperCase() as FinancialTransaction['status'],
          category: 'OUTROS',
          paymentMethod: (String(d.paymentMethod || 'BOLETO').toUpperCase() as FinancialTransaction['paymentMethod']),
          customerId: cust?.id,
          customerName: cust?.name,
          createdAt: nowIso,
        });
        imported++;
      }
    }
  }

  return {
    success: true,
    summary: { imported, updated, ignored, errors },
    nextCustomers,
    nextPurifiers,
    nextFilterReplacements,
    nextStock,
    nextWorkOrders,
    nextFinancialTransactions,
  };
}
