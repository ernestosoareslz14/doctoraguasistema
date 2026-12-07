/**
 * Utilitários para Validação e Gestão de Clientes e Purificadores
 * Doctor Água 360 · São Luís–MA
 */

import { FilterStatus } from '../types';

// ==========================================
// 1. VALIDAÇÃO REAL DE CPF E CNPJ (DÍGITOS VERIFICADORES)
// ==========================================

export function cleanDocument(doc: string): string {
  return doc.replace(/\D/g, '');
}

export function validateCPF(cpfRaw: string): boolean {
  const cpf = cleanDocument(cpfRaw);
  if (cpf.length !== 11) return false;
  // Bloquear sequências de dígitos iguais
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cpf.charAt(i)) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cpf.charAt(9))) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cpf.charAt(i)) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cpf.charAt(10))) return false;

  return true;
}

export function validateCNPJ(cnpjRaw: string): boolean {
  const cnpj = cleanDocument(cnpjRaw);
  if (cnpj.length !== 14) return false;
  // Bloquear sequências de dígitos iguais
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  let size = cnpj.length - 2;
  let numbers = cnpj.substring(0, size);
  const digits = cnpj.substring(size);
  let sum = 0;
  let pos = size - 7;

  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers.charAt(size - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  let result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (result !== parseInt(digits.charAt(0))) return false;

  size = size + 1;
  numbers = cnpj.substring(0, size);
  sum = 0;
  pos = size - 7;
  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers.charAt(size - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (result !== parseInt(digits.charAt(1))) return false;

  return true;
}

export function validateDocument(doc: string, type: 'PESSOA_FISICA' | 'PESSOA_JURIDICA'): { valid: boolean; error?: string } {
  const clean = cleanDocument(doc);
  if (type === 'PESSOA_FISICA') {
    if (!clean) return { valid: false, error: 'Informe o CPF' };
    if (clean.length !== 11) return { valid: false, error: 'CPF deve conter 11 dígitos' };
    const ok = validateCPF(clean);
    return { valid: ok, error: ok ? undefined : 'Dígitos verificadores do CPF inválidos' };
  } else {
    if (!clean) return { valid: false, error: 'Informe o CNPJ' };
    if (clean.length !== 14) return { valid: false, error: 'CNPJ deve conter 14 dígitos' };
    const ok = validateCNPJ(clean);
    return { valid: ok, error: ok ? undefined : 'Dígitos verificadores do CNPJ inválidos' };
  }
}

export function formatDocument(val: string, type?: 'PESSOA_FISICA' | 'PESSOA_JURIDICA'): string {
  const clean = cleanDocument(val);
  if (type === 'PESSOA_JURIDICA' || clean.length > 11) {
    // Máscara CNPJ: 00.000.000/0000-00
    return clean
      .substring(0, 14)
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  } else {
    // Máscara CPF: 000.000.000-00
    return clean
      .substring(0, 11)
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
}

export function formatPhone(val: string): string {
  const clean = val.replace(/\D/g, '');
  if (clean.length <= 10) {
    return clean.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').trim();
  }
  return clean.substring(0, 11).replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').trim();
}

export function formatCEP(val: string): string {
  const clean = val.replace(/\D/g, '').substring(0, 8);
  return clean.replace(/(\d{5})(\d{0,3})/, '$1-$2').trim();
}

export function formatDaysRemaining(days: number): string {
  if (days < 0) {
    const abs = Math.abs(days);
    return `Vencido há ${abs} ${abs === 1 ? 'dia' : 'dias'}`;
  }
  if (days === 0) {
    return 'Vence hoje!';
  }
  return `Vence em ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

// ==========================================
// 2. CÁLCULO AUTOMÁTICO DE PRÓXIMA TROCA E STATUS
// ==========================================

export function calculateNextReplacementDate(lastDateStr: string, cycleMonths: number): string {
  try {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(lastDateStr.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const nextDate = new Date(Date.UTC(year, month + cycleMonths, day));
      return nextDate.toISOString().split('T')[0];
    }
    const lastDate = new Date(lastDateStr);
    if (isNaN(lastDate.getTime())) {
      const today = new Date();
      today.setUTCMonth(today.getUTCMonth() + cycleMonths);
      return today.toISOString().split('T')[0];
    }
    const nextDate = new Date(lastDate);
    nextDate.setUTCMonth(nextDate.getUTCMonth() + cycleMonths);
    return nextDate.toISOString().split('T')[0];
  } catch {
    const today = new Date();
    today.setUTCMonth(today.getUTCMonth() + cycleMonths);
    return today.toISOString().split('T')[0];
  }
}

export interface FilterStatusDetails {
  status: FilterStatus;
  daysRemaining: number;
  label: string;
  badgeColor: string;
}

export function determineFilterStatus(nextDateStr: string): FilterStatusDetails {
  try {
    const nextDate = new Date(nextDateStr);
    const today = new Date();
    // Zerar horas para comparar apenas dias
    today.setHours(0, 0, 0, 0);
    nextDate.setHours(0, 0, 0, 0);

    const diffTime = nextDate.getTime() - today.getTime();
    const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (daysRemaining < 0) {
      return { 
        status: 'VENCIDO', 
        daysRemaining, 
        label: 'Vencido', 
        badgeColor: 'bg-rose-100 text-rose-800 border border-rose-300' 
      };
    }
    if (daysRemaining <= 7) {
      return { 
        status: 'ALERTA_7_DIAS', 
        daysRemaining, 
        label: 'Troca em até 7 dias', 
        badgeColor: 'bg-rose-50 text-rose-700 border border-rose-200' 
      };
    }
    if (daysRemaining <= 15) {
      return { 
        status: 'ALERTA_15_DIAS', 
        daysRemaining, 
        label: 'Troca em até 15 dias', 
        badgeColor: 'bg-amber-100 text-amber-800 border border-amber-300' 
      };
    }
    if (daysRemaining <= 30) {
      return { 
        status: 'ALERTA_30_DIAS', 
        daysRemaining, 
        label: 'Troca em até 30 dias', 
        badgeColor: 'bg-yellow-100 text-yellow-800 border border-yellow-300' 
      };
    }
    return { 
      status: 'EM_DIA', 
      daysRemaining, 
      label: 'Em Dia', 
      badgeColor: 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
    };
  } catch {
    return { 
      status: 'EM_DIA', 
      daysRemaining: 180, 
      label: 'Em Dia', 
      badgeColor: 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
    };
  }
}

// ==========================================
// 3. CATÁLOGO DE MODELOS E REFIS COMPATÍVEIS
// ==========================================

export interface PurifierModelCatalogItem {
  brand: string;
  model: string;
  defaultCycleMonths: number;
  voltageOptions: ('220V' | '110V' | 'Bivolt')[];
  compatibleRefills: string[];
}

export const PURIFIER_CATALOG: PurifierModelCatalogItem[] = [
  {
    brand: 'IBBL',
    model: 'FR600 Exclusive',
    defaultCycleMonths: 6,
    voltageOptions: ['220V', '110V'],
    compatibleRefills: [
      'Refil Girou Trocou C+3 IBBL (Original)',
      'Refil C+5 Bacteriostático Alta Vazão IBBL',
      'Refil CZ+7 Ação Bacteriológica Máxima IBBL'
    ]
  },
  {
    brand: 'IBBL',
    model: 'Innovare / Vivax',
    defaultCycleMonths: 6,
    voltageOptions: ['220V', '110V'],
    compatibleRefills: [
      'Refil Girou Trocou Avanti IBBL',
      'Refil Girou Trocou C+3 IBBL (Original)'
    ]
  },
  {
    brand: 'Everest Soft',
    model: 'Soft Star Refrigerado',
    defaultCycleMonths: 9,
    voltageOptions: ['220V', '110V'],
    compatibleRefills: [
      'Refil Original 2 em 1 Soft Everest',
      'Elemento Filtrante Refil Soft Everest 2X Dupla Filtragem'
    ]
  },
  {
    brand: 'Everest Soft',
    model: 'Soft Slim / Fit / Plus',
    defaultCycleMonths: 9,
    voltageOptions: ['220V', '110V'],
    compatibleRefills: [
      'Refil Original 2 em 1 Soft Everest',
      'Elemento Filtrante Refil Soft Everest 2X Dupla Filtragem'
    ]
  },
  {
    brand: 'Europa',
    model: 'Da Vinci HF',
    defaultCycleMonths: 12,
    voltageOptions: ['220V', '110V'],
    compatibleRefills: [
      'Módulo Filtrante Euro-C+ Europa',
      'Refil HF Fibra Oca Europa 0,1 mícron'
    ]
  },
  {
    brand: 'Consul',
    model: 'CPB34AS Refrigerado',
    defaultCycleMonths: 6,
    voltageOptions: ['220V', 'Bivolt'],
    compatibleRefills: [
      'Refil Consul Bem Estar C+3 Original',
      'Refil Compatível Consul Facilite Prata Ativada'
    ]
  },
  {
    brand: 'Lorenzetti',
    model: 'Gioviale / Naturalis',
    defaultCycleMonths: 12,
    voltageOptions: ['Bivolt'],
    compatibleRefills: [
      'Refil Lorenzetti Carvão Ativado com Prata',
      'Refil Loren Acqua 9.3/4 Alta Eficiência'
    ]
  }
];

export const SAO_LUIS_DISTRICTS = [
  'Jardim Renascença',
  'Ponta d\'Areia',
  'Calhau',
  'São Marcos',
  'Cohama',
  'Turu',
  'Araçagy',
  'Olho d\'Água',
  'Angelim',
  'Cohatrac',
  'Vinhais',
  'Centro',
  'Monte Castelo',
  'Anil',
  'Planalto Anil',
  'Bequimão',
  'Parque Shalon',
  'Maracanã',
  'Tibirinha',
  'São Cristóvão',
  'Cidade Operária',
  'Distrito Industrial'
];
