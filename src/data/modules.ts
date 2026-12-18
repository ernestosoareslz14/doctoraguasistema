import { ModuleDefinition } from '../types';

export const SYSTEM_MODULES: ModuleDefinition[] = [
  // 1. Operação & Campo
  {
    id: 'dashboard',
    name: 'Visão Geral',
    description: 'Painel executivo com indicadores operacionais, financeiros e comerciais.',
    category: 'Visão Geral',
    implemented: true,
  },
  {
    id: 'trocas_filtros',
    name: 'Trocas de Refis',
    description: 'Gestão preditiva de ciclos (6, 9 e 12 meses), vencimentos e retenção.',
    category: 'Operações',
    implemented: true,
  },
  {
    id: 'ordens_servico',
    name: 'Ordens de Serviço',
    description: 'Gestão operacional de chamados, laudos técnicos (TDS), baixa de estoque e assinatura.',
    category: 'Operações',
    implemented: true,
  },
  {
    id: 'agenda_rotas',
    name: 'Agenda e Rotas',
    description: 'Roteirização por bairros de São Luís, mapa georreferenciado e controle de veículos.',
    category: 'Operações',
    implemented: true,
  },
  {
    id: 'tecnicos',
    name: 'Técnicos',
    description: 'Gestão da equipe de campo, localização, controle de jornada e produtividade.',
    category: 'Operações',
    implemented: true,
  },
  {
    id: 'app_tecnico',
    name: 'App dos Técnicos',
    description: 'Interface mobile para técnicos em campo executarem OS, check-in e laudo técnico.',
    category: 'Operações',
    implemented: true,
  },

  // 2. Cadastros & Estoque
  {
    id: 'clientes',
    name: 'Clientes',
    description: 'Cadastro centralizado de pessoas físicas e jurídicas com múltiplos endereços.',
    category: 'Clientes',
    implemented: true,
  },
  {
    id: 'equipamentos',
    name: 'Equipamentos',
    description: 'Parque instalado vinculado por endereço, refis compatíveis e histórico.',
    category: 'Equipamentos',
    implemented: true,
  },
  {
    id: 'estoque',
    name: 'Estoque',
    description: 'Controle físico de elementos filtrantes, conexões e peças de reposição.',
    category: 'Estoque',
    implemented: true,
  },

  // 3. Comercial & Financeiro
  {
    id: 'pdv',
    name: 'PDV / Caixa',
    description: 'Frente de caixa rápida, abertura/fechamento, sangria, suprimento, pagamento misto e cupom 80mm/PDF.',
    category: 'Comercial',
    implemented: true,
  },
  {
    id: 'vendas',
    name: 'Vendas',
    description: 'Vendas diretas de purificadores, refis e acessórios.',
    category: 'Comercial',
    implemented: true,
  },
  {
    id: 'financeiro',
    name: 'Financeiro',
    description: 'Contas a pagar/receber, fluxo de caixa, centros de custo e faturamento.',
    category: 'Financeiro',
    implemented: true,
  },
  {
    id: 'crm',
    name: 'Funil de Vendas',
    description: 'Gestão de oportunidades, locações e renovação de planos pós-venda.',
    category: 'Comercial',
    implemented: true,
  },

  // 4. Relacionamento & Relatórios
  {
    id: 'ia_whatsapp',
    name: 'Atendimento WhatsApp',
    description: 'Atendimento automatizado via WhatsApp para avisos preventivos de refil.',
    category: 'Comercial',
    implemented: true,
  },
  {
    id: 'assistente_gerencial',
    name: 'Assistente Gerencial',
    description: 'Consultas gerenciais inteligentes com dados operacionais e financeiros.',
    category: 'Relatórios',
    implemented: true,
  },
  {
    id: 'portal_cliente',
    name: 'Portal do Cliente',
    description: 'Área do cliente para acompanhar status do purificador e solicitar manutenção.',
    category: 'Comercial',
    implemented: true,
  },
  {
    id: 'relatorios',
    name: 'Relatórios',
    description: 'Métricas de desempenho, retenção de clientes e rentabilidade por bairro.',
    category: 'Relatórios',
    implemented: true,
  },

  // 5. Configurações
  {
    id: 'administracao',
    name: 'Configurações',
    description: 'Usuários, permissões de acesso, auditoria, backup, importação de dados e LGPD.',
    category: 'Configurações',
    implemented: true,
  },
  {
    id: 'antigravity_export',
    name: 'Sistema e Dados',
    description: 'Estrutura de dados, integrações e exportação técnica.',
    category: 'Configurações',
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
