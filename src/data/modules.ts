import { ModuleDefinition } from '../types';

export const SYSTEM_MODULES: ModuleDefinition[] = [
  // 1. Operação & Campo
  {
    id: 'dashboard',
    name: 'Dashboard Executivo',
    description: 'Central de inteligência operacional e comercial da Doctor Água.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'trocas_filtros',
    name: 'Trocas de Refis',
    description: 'Gestão preditiva de ciclos (6, 9 e 12 meses), vencimentos e retenção.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'ordens_servico',
    name: 'Ordens de Serviço',
    description: 'Gestão operacional de chamados, laudos técnicos (TDS), baixa de estoque e assinatura.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'agenda_rotas',
    name: 'Agenda, Rotas & Frota',
    description: 'Roteirização por bairros de São Luís, mapa georreferenciado e controle de veículos.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'tecnicos',
    name: 'Técnicos & Jornadas',
    description: 'Gestão da equipe de campo, localização, controle de jornada e produtividade.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'app_tecnico',
    name: 'App dos Técnicos',
    description: 'Interface mobile para técnicos em campo executarem OS, check-in e laudo técnico.',
    category: 'Operação',
    implemented: true,
  },

  // 2. Base & Parque
  {
    id: 'clientes',
    name: 'Clientes & CRM',
    description: 'Cadastro centralizado de pessoas físicas e jurídicas com múltiplos endereços.',
    category: 'Base & Parque',
    implemented: true,
  },
  {
    id: 'equipamentos',
    name: 'Purificadores',
    description: 'Parque instalado vinculado por endereço, refis compatíveis e histórico.',
    category: 'Base & Parque',
    implemented: true,
  },
  {
    id: 'estoque',
    name: 'Estoque & Peças',
    description: 'Controle físico de elementos filtrantes, conexões e peças de reposição.',
    category: 'Base & Parque',
    implemented: true,
  },

  // 3. Comercial & Financeiro
  {
    id: 'pdv',
    name: 'PDV / Caixa',
    description: 'Frente de caixa rápida, abertura/fechamento, sangria, suprimento, pagamento misto e cupom 80mm/PDF.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'vendas',
    name: 'Vendas & Orçamentos',
    description: 'Frente de caixa (PDV), orçamentos e venda direta de purificadores e acessórios.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'financeiro',
    name: 'Financeiro & ERP',
    description: 'Contas a pagar/receber, conciliação bancária, boletos e faturamento.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'crm',
    name: 'Funil Comercial',
    description: 'Gestão de oportunidades, locações e renovação de planos pós-venda.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },

  // 4. Relacionamento & BI
  {
    id: 'ia_whatsapp',
    name: 'DoctorBot IA',
    description: 'Atendimento automatizado via WhatsApp Cloud para avisos preditivos de refil.',
    category: 'Relacionamento & BI',
    implemented: true,
  },
  {
    id: 'assistente_gerencial',
    name: 'Assistente Gerencial',
    description: 'IA executiva com consultas seguras parametrizadas e controle de franquia (Admin e Gerente).',
    category: 'Relacionamento & BI',
    implemented: true,
  },
  {
    id: 'portal_cliente',
    name: 'Portal do Cliente',
    description: 'Área do cliente para acompanhar status do purificador e solicitar manutenção.',
    category: 'Relacionamento & BI',
    implemented: true,
  },
  {
    id: 'relatorios',
    name: 'Relatórios & BI',
    description: 'Métricas de desempenho, retenção de clientes e rentabilidade por bairro.',
    category: 'Relacionamento & BI',
    implemented: true,
  },

  // 5. Administração & Sistema
  {
    id: 'administracao',
    name: 'Usuários & Permissões',
    description: 'Controle de acesso por perfis (RBAC), usuários e trilha de auditoria.',
    category: 'Administração',
    implemented: true,
  },
  {
    id: 'antigravity_export',
    name: 'Infraestrutura & Banco',
    description: 'Schema relacional PostgreSQL 16, migrations Prisma e exportação técnica.',
    category: 'Administração',
    implemented: true,
  },
  // 6. Ampliação Comercial (Atendente/Vendedor)
  {
    id: 'metas_comissoes',
    name: 'Minhas Metas e Comissões',
    description: 'Metas diárias, semanais e mensais, cálculo de comissões e histórico de desempenho.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'central_atendimento',
    name: 'Central de Atendimento',
    description: 'Atendimentos multicanal (WhatsApp, CRM e IA) com transferência e histórico.',
    category: 'Relacionamento & BI',
    implemented: true,
  },
  {
    id: 'orcamentos_propostas',
    name: 'Orçamentos e Propostas',
    description: 'Propostas multi-itens com controle de descontos, PDF e conversão em Venda ou OS.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'renovacao_recompra',
    name: 'Renovação e Recompra',
    description: 'Oportunidades de troca de refis, contato comercial e vendas recorrentes.',
    category: 'Comercial & Financeiro',
    implemented: true,
  },
  {
    id: 'agendamentos_comerciais',
    name: 'Agendamentos Comerciais',
    description: 'Agenda técnica integrada sem conflitos de horários por técnico.',
    category: 'Operação',
    implemented: true,
  },
  {
    id: 'carteira_clientes',
    name: 'Carteira de Clientes',
    description: 'Clientes vinculados, histórico de compras/serviços e lembretes de acompanhamento.',
    category: 'Base & Parque',
    implemented: true,
  },
  {
    id: 'relatorios_desempenho',
    name: 'Relatórios de Desempenho',
    description: 'Vendas, metas, conversão de orçamentos, atendimentos e exportação em PDF.',
    category: 'Relacionamento & BI',
    implemented: true,
  },
];
