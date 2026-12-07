/**
 * Utilitários para Gestão de Ordens de Serviço (OS)
 * Doctor Água 360 · São Luís–MA
 */

import { WorkOrderStatus, WorkOrderType, WorkOrderChecklistItem } from '../types';

export interface WorkOrderTypeMeta {
  label: string;
  short: string;
  badge: string;
  badgeColor: string;
}

export const WORK_ORDER_TYPE_LABELS: Record<WorkOrderType, WorkOrderTypeMeta> = {
  INSTALACAO_PURIFICADOR: {
    label: 'Instalação de Purificador',
    short: 'Instalação',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  INSTALACAO_NOVA: {
    label: 'Instalação Nova',
    short: 'Instalação',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  TROCA_REFIL: {
    label: 'Troca de Filtros / Refis',
    short: 'Troca de Refil',
    badge: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    badgeColor: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  MANUTENCAO_PREVENTIVA: {
    label: 'Manutenção Preventiva & Sanitização',
    short: 'Preventiva',
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  HIGIENIZACAO_PREVENTIVA: {
    label: 'Higienização Preventiva & Ozonização',
    short: 'Higienização',
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  MANUTENCAO_CORRETIVA: {
    label: 'Manutenção Corretiva (Reparo)',
    short: 'Corretiva',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  VISITA_TECNICA: {
    label: 'Visita Técnica / Diagnóstico de Vazão',
    short: 'Visita Técnica',
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  RETIRADA_EQUIPAMENTO: {
    label: 'Retirada de Equipamento / Desinstalação',
    short: 'Retirada',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  REPARO_VAZAMENTO: {
    label: 'Reparo de Vazamento Hidráulico',
    short: 'Vazamento',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  TESTE_QUALIDADE_AGUA: {
    label: 'Teste de Qualidade de Água (Laudo TDS)',
    short: 'Laudo TDS',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
};

export interface WorkOrderStatusMeta {
  label: string;
  badge: string;
  badgeStyle: string;
  dotColor: string;
}

export const WORK_ORDER_STATUS_LABELS: Record<WorkOrderStatus, WorkOrderStatusMeta> = {
  ABERTA: {
    label: 'Aberta',
    badge: 'bg-slate-100 text-slate-800 border-slate-300',
    badgeStyle: 'bg-slate-100 text-slate-800 border-slate-300',
    dotColor: 'bg-slate-400',
  },
  AGENDADA: {
    label: 'Agendada',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    badgeStyle: 'bg-amber-100 text-amber-800 border-amber-300',
    dotColor: 'bg-amber-500',
  },
  EM_DESLOCAMENTO: {
    label: 'Em Deslocamento',
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
    badgeStyle: 'bg-sky-100 text-sky-800 border-sky-300',
    dotColor: 'bg-sky-500',
  },
  EM_EXECUCAO: {
    label: 'Em Execução',
    badge: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    badgeStyle: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    dotColor: 'bg-cyan-500',
  },
  EM_ATENDIMENTO: {
    label: 'Em Atendimento',
    badge: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    badgeStyle: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    dotColor: 'bg-cyan-500',
  },
  PAUSADA: {
    label: 'Pausada',
    badge: 'bg-orange-100 text-orange-800 border-orange-300',
    badgeStyle: 'bg-orange-100 text-orange-800 border-orange-300',
    dotColor: 'bg-orange-500',
  },
  CONCLUIDA: {
    label: 'Concluída',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    badgeStyle: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    dotColor: 'bg-emerald-500',
  },
  CANCELADA: {
    label: 'Cancelada',
    badge: 'bg-rose-100 text-rose-800 border-rose-300',
    badgeStyle: 'bg-rose-100 text-rose-800 border-rose-300',
    dotColor: 'bg-rose-500',
  },
};

export function getDefaultChecklistForType(type: WorkOrderType): WorkOrderChecklistItem[] {
  switch (type) {
    case 'TROCA_REFIL':
      return [
        { id: 'chk-1', label: 'Fechamento do registro hidráulico e despressurização do sistema', title: 'Fechamento do registro hidráulico e despressurização do sistema', checked: false, required: true },
        { id: 'chk-2', label: 'Retirada e descarte ambiental do refil saturado', title: 'Retirada e descarte ambiental do refil saturado', checked: false, required: true },
        { id: 'chk-3', label: 'Higienização interna do compartimento com solução atóxica bactericida', title: 'Higienização interna do compartimento com solução atóxica bactericida', checked: false, required: true },
        { id: 'chk-4', label: 'Instalação do novo refil homologado com encaixe vedado', title: 'Instalação do novo refil homologado com encaixe vedado', checked: false, required: true },
        { id: 'chk-5', label: 'Purga inicial de 5 litros de água para eliminação de pó de carvão ativo', title: 'Purga inicial de 5 litros de água para eliminação de pó de carvão ativo', checked: false, required: true },
        { id: 'chk-6', label: 'Teste de estanqueidade contra vazamentos sob pressão máxima', title: 'Teste de estanqueidade contra vazamentos sob pressão máxima', checked: false, required: true },
        { id: 'chk-7', label: 'Medição e registro do laudo de pureza TDS (Sólidos Totais Dissolvidos)', title: 'Medição e registro do laudo de pureza TDS (Sólidos Totais Dissolvidos)', checked: false, required: true },
        { id: 'chk-8', label: 'Colagem do selo de garantia Doctor Água com a data da próxima troca', title: 'Colagem do selo de garantia Doctor Água com a data da próxima troca', checked: false, required: true },
      ];
    case 'INSTALACAO_PURIFICADOR':
    case 'INSTALACAO_NOVA':
      return [
        { id: 'chk-inst-1', label: 'Inspeção do ponto de água e verificação da bitola de 1/2" ou 3/4"', title: 'Inspeção do ponto de água e verificação da bitola de 1/2" ou 3/4"', checked: false, required: true },
        { id: 'chk-inst-2', label: 'Medição da pressão manométrica da rede (instalar redutor se > 4 bar)', title: 'Medição da pressão manométrica da rede (instalar redutor se > 4 bar)', checked: false, required: true },
        { id: 'chk-inst-3', label: 'Fixação de suporte e nivelamento com gabarito no local', title: 'Fixação de suporte e nivelamento com gabarito no local', checked: false, required: true },
        { id: 'chk-inst-4', label: 'Conexão de mangueira atóxica branca e registro de esfera metálico', title: 'Conexão de mangueira atóxica branca e registro de esfera metálico', checked: false, required: true },
        { id: 'chk-inst-5', label: 'Verificação da tomada elétrica aterrada (220V São Luís)', title: 'Verificação da tomada elétrica aterrada (220V São Luís)', checked: false, required: true },
        { id: 'chk-inst-6', label: 'Purga do refil inicial e teste de temperatura de resfriamento', title: 'Purga do refil inicial e teste de temperatura de resfriamento', checked: false, required: true },
        { id: 'chk-inst-7', label: 'Instruções de uso e manutenção entregues ao cliente', title: 'Instruções de uso e manutenção entregues ao cliente', checked: false, required: true },
      ];
    case 'MANUTENCAO_PREVENTIVA':
    case 'HIGIENIZACAO_PREVENTIVA':
      return [
        { id: 'chk-prev-1', label: 'Desmontagem e limpeza química com ozônio/solução sanificante', title: 'Desmontagem e limpeza química com ozônio/solução sanificante', checked: false, required: true },
        { id: 'chk-prev-2', label: 'Limpeza e desobstrução das serpentinas de refrigeração', title: 'Limpeza e desobstrução das serpentinas de refrigeração', checked: false, required: true },
        { id: 'chk-prev-3', label: 'Substituição de mangueiras ressecadas e anéis o-ring de vedação', title: 'Substituição de mangueiras ressecadas e anéis o-ring de vedação', checked: false, required: true },
        { id: 'chk-prev-4', label: 'Verificação de termostato e tempo de corte de água gelada', title: 'Verificação de termostato e tempo de corte de água gelada', checked: false, required: true },
        { id: 'chk-prev-5', label: 'Teste TDS comparativo de pureza da água', title: 'Teste TDS comparativo de pureza da água', checked: false, required: true },
      ];
    case 'MANUTENCAO_CORRETIVA':
    case 'REPARO_VAZAMENTO':
      return [
        { id: 'chk-corr-1', label: 'Identificação visual e manométrica da origem da falha ou vazamento', title: 'Identificação visual e manométrica da origem da falha ou vazamento', checked: false, required: true },
        { id: 'chk-corr-2', label: 'Substituição de conexões, mangueiras ou válvulas defeituosas', title: 'Substituição de conexões, mangueiras ou válvulas defeituosas', checked: false, required: true },
        { id: 'chk-corr-3', label: 'Teste de fluxo contínuo e pressurização prolongada', title: 'Teste de fluxo contínuo e pressurização prolongada', checked: false, required: true },
        { id: 'chk-corr-4', label: 'Conferência do sistema elétrico de refrigeração', title: 'Conferência do sistema elétrico de refrigeração', checked: false, required: true },
      ];
    case 'RETIRADA_EQUIPAMENTO':
      return [
        { id: 'chk-ret-1', label: 'Drenagem completa da água do reservatório interno', title: 'Drenagem completa da água do reservatório interno', checked: false, required: true },
        { id: 'chk-ret-2', label: 'Desconexão segura do ponto hidráulico com tampão de proteção', title: 'Desconexão segura do ponto hidráulico com tampão de proteção', checked: false, required: true },
        { id: 'chk-ret-3', label: 'Acondicionamento do purificador e cabos para transporte seguro', title: 'Acondicionamento do purificador e cabos para transporte seguro', checked: false, required: true },
      ];
    default:
      return [
        { id: 'chk-gen-1', label: 'Inspeção geral e diagnóstico técnico no imóvel', title: 'Inspeção geral e diagnóstico técnico no imóvel', checked: false, required: true },
        { id: 'chk-gen-2', label: 'Coleta de parâmetros de pressão e TDS', title: 'Coleta de parâmetros de pressão e TDS', checked: false, required: true },
        { id: 'chk-gen-3', label: 'Orientação ao cliente sobre a qualidade da água', title: 'Orientação ao cliente sobre a qualidade da água', checked: false, required: true },
      ];
  }
}

export interface TdsReductionResult {
  reductionPercent: number;
  rating: string;
}

export function calculateTdsReductionPercent(inputPpm?: number, outputPpm?: number): TdsReductionResult {
  if (!inputPpm || !outputPpm || inputPpm <= 0) {
    return { reductionPercent: 0, rating: 'Aguardando Medição' };
  }
  const reduction = Math.max(0, Math.round((((inputPpm - outputPpm) / inputPpm) * 100) * 10) / 10);
  
  let rating = 'Excelente';
  if (reduction >= 85) {
    rating = 'Excelente (Padrão Puríssimo)';
  } else if (reduction >= 70) {
    rating = 'Bom (Água Adequada)';
  } else if (reduction >= 50) {
    rating = 'Moderado (Recomenda-se Troca de Refil)';
  } else {
    rating = 'Crítico (Refil Saturado)';
  }

  return {
    reductionPercent: reduction,
    rating,
  };
}
