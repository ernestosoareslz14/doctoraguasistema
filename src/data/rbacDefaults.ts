import { ModulePermission, Role } from '../types';

export interface RbacRoleDefinition {
  role: Role;
  label: string;
  shortLabel: string;
  description: string;
}

export const RBAC_ROLE_OPTIONS: RbacRoleDefinition[] = [
  {
    role: 'ADMIN',
    label: 'Administrador (Acesso Total)',
    shortLabel: 'Administrador',
    description: 'Acesso irrestrito a todos os módulos, metas, configurações e auditoria',
  },
  {
    role: 'GERENTE',
    label: 'Gerente (Gestão e Aprovações)',
    shortLabel: 'Gerente',
    description: 'Gestão de operações, aprovações de compras, relatórios e auditoria',
  },
  {
    role: 'ATENDENTE_VENDEDOR',
    label: 'Atendente/Vendedor (Clientes, Vendas e OS)',
    shortLabel: 'Atendente/Vendedor',
    description: 'Clientes, CRM, Orçamentos, Vendas/PDV e abertura de Ordens de Serviço',
  },
  {
    role: 'FINANCEIRO',
    label: 'Financeiro (Contas e Faturamento)',
    shortLabel: 'Financeiro',
    description: 'Contas a pagar e receber, conciliação bancária, faturamento e DRE',
  },
  {
    role: 'ESTOQUISTA',
    label: 'Estoquista (Estoque Central e Técnico)',
    shortLabel: 'Estoquista',
    description: 'Estoque central, estoque por técnico, transferências, devoluções e movimentações',
  },
  {
    role: 'TECNICO',
    label: 'Técnico (Ordens de Serviço e Manutenções)',
    shortLabel: 'Técnico',
    description: 'Ordens de Serviço atribuídas, check-in/out e laudos técnicos em campo',
  },
  {
    role: 'CLIENTE',
    label: 'Cliente (Portal do Cliente)',
    shortLabel: 'Cliente',
    description: 'Portal do cliente: purificadores, trocas de refil e acompanhamento de OS',
  },
];

export const RBAC_ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador (Acesso Total)',
  GERENTE: 'Gerente (Gestão e Aprovações)',
  ATENDENTE_VENDEDOR: 'Atendente/Vendedor (Clientes, Vendas e OS)',
  FINANCEIRO: 'Financeiro (Contas e Faturamento)',
  ESTOQUISTA: 'Estoquista (Estoque Central e Técnico)',
  TECNICO: 'Técnico (Ordens de Serviço e Manutenções)',
  CLIENTE: 'Cliente (Portal do Cliente)',
  GESTOR: 'Gerente (Gestão e Aprovações)',
  ATENDENTE: 'Atendente/Vendedor (Clientes, Vendas e OS)',
};

const fullAccess: ModulePermission = {
  canView: true,
  canCreate: true,
  canEdit: true,
  canDelete: true,
  canApprove: true,
};

const readOnly: ModulePermission = {
  canView: true,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canApprove: false,
};

const noAccess: ModulePermission = {
  canView: false,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canApprove: false,
};

const ALL_MODULES = [
  'dashboard',
  'clientes',
  'equipamentos',
  'trocas_filtros',
  'ordens_servico',
  'agenda_rotas',
  'tecnicos',
  'app_tecnico',
  'estoque',
  'financeiro',
  'vendas',
  'crm',
  'ia_whatsapp',
  'portal_cliente',
  'relatorios',
  'administracao',
  'antigravity_export',
  'metas_comissoes',
  'central_atendimento',
  'orcamentos_propostas',
  'renovacao_recompra',
  'agendamentos_comerciais',
  'carteira_clientes',
  'relatorios_desempenho',
  'pdv',
  'pdv_abrir_caixa',
  'pdv_fechar_caixa',
  'pdv_desconto',
  'pdv_cancelar_venda',
  'assistente_gerencial',
  'admin_auditoria',
  'admin_backup',
  'admin_lgpd',
  'admin_importacao',
];

function buildRoleMap(overrides: Record<string, ModulePermission>, fallback: ModulePermission = noAccess) {
  const map: Record<string, ModulePermission> = {};
  for (const mod of ALL_MODULES) {
    map[mod] = overrides[mod] || fallback;
  }
  return map;
}

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Record<string, ModulePermission>> = {
  ADMIN: buildRoleMap({}, fullAccess),
  GERENTE: buildRoleMap(
    {
      antigravity_export: noAccess,
      administracao: { ...fullAccess, canDelete: false },
      admin_auditoria: noAccess,
      admin_backup: noAccess,
      admin_lgpd: noAccess,
      admin_importacao: noAccess,
    },
    fullAccess
  ),
  ATENDENTE_VENDEDOR: buildRoleMap({
    dashboard: readOnly,
    clientes: { ...fullAccess, canDelete: false },
    equipamentos: { ...fullAccess, canDelete: false },
    trocas_filtros: { ...readOnly, canCreate: true, canEdit: true },
    ordens_servico: { ...fullAccess, canDelete: false, canApprove: false },
    agenda_rotas: readOnly,
    vendas: { ...fullAccess, canDelete: false },
    crm: { ...fullAccess, canDelete: false },
    ia_whatsapp: { ...readOnly, canCreate: true },
    metas_comissoes: readOnly,
    central_atendimento: { ...fullAccess, canDelete: false },
    orcamentos_propostas: { ...fullAccess, canDelete: false },
    renovacao_recompra: { ...fullAccess, canDelete: false },
    agendamentos_comerciais: { ...fullAccess, canDelete: false },
    carteira_clientes: { ...fullAccess, canDelete: false },
    relatorios_desempenho: readOnly,
    pdv: { ...fullAccess, canDelete: false, canApprove: false },
    pdv_abrir_caixa: { ...readOnly, canCreate: true },
    pdv_fechar_caixa: { ...readOnly, canCreate: true },
    pdv_desconto: { ...readOnly, canCreate: true, canApprove: false },
    pdv_cancelar_venda: noAccess,
  }),
  FINANCEIRO: buildRoleMap({
    dashboard: readOnly,
    clientes: readOnly,
    financeiro: fullAccess,
    vendas: readOnly,
    relatorios: readOnly,
    pdv: readOnly,
    pdv_abrir_caixa: { ...readOnly, canCreate: true },
    pdv_fechar_caixa: { ...fullAccess, canDelete: false },
    pdv_desconto: noAccess,
    pdv_cancelar_venda: { ...fullAccess, canDelete: true },
  }),
  ESTOQUISTA: buildRoleMap({
    dashboard: readOnly,
    estoque: { ...fullAccess, canDelete: true },
    ordens_servico: readOnly,
    equipamentos: readOnly,
    tecnicos: readOnly,
  }),
  TECNICO: buildRoleMap({
    ordens_servico: { ...readOnly, canEdit: true },
    agenda_rotas: readOnly,
    app_tecnico: { ...readOnly, canEdit: true },
    equipamentos: readOnly,
    trocas_filtros: readOnly,
  }),
  CLIENTE: buildRoleMap({
    portal_cliente: { ...readOnly, canCreate: true },
  }),
  GESTOR: buildRoleMap({ antigravity_export: noAccess }, fullAccess),
  ATENDENTE: buildRoleMap({
    dashboard: readOnly,
    clientes: { ...fullAccess, canDelete: false },
    ordens_servico: { ...fullAccess, canDelete: false },
    trocas_filtros: readOnly,
  }),
};
