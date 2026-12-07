import React from 'react';
import { 
  Database, 
  Terminal, 
  Layers, 
  AlertCircle,
  Code2,
  Clock,
  CheckCircle2,
  Smartphone,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SYSTEM_MODULES } from '../../data/modules';

interface InDevelopmentViewProps {
  moduleId: string;
}

export const InDevelopmentView: React.FC<InDevelopmentViewProps> = ({ moduleId }) => {
  const { setCurrentModule, setTechnicianMode } = useApp();
  const currentMod = SYSTEM_MODULES.find(m => m.id === moduleId);

  // Detalhamento técnico por módulo (sem botões fictícios ou operações simuladas)
  const getTechnicalSpec = (id: string) => {
    switch (id) {
      case 'ordens_servico':
        return {
          title: 'Ordens de Serviço & Manutenção de Purificadores',
          phase: 'Etapa 4 do Projeto',
          prismaModels: ['WorkOrder', 'WorkOrderItem', 'WorkOrderPhoto', 'Purifier', 'Customer', 'Technician'],
          apiEndpoints: ['POST /api/work-orders', 'GET /api/work-orders', 'PUT /api/work-orders/:id/status', 'POST /api/work-orders/:id/close'],
          externalDeps: ['Cálculo de TDS de entrada/saída', 'Assinatura digital do cliente em canvas', 'Substituição integral do Field Control'],
          antigravityStatus: 'Modelos relacionais e migrations prontos no PostgreSQL 16. O módulo será conectado às telas na próxima etapa após o fechamento do núcleo de Clientes e Equipamentos.',
        };
      case 'agenda_rotas':
        return {
          title: 'Agenda, Rotas & Gestão de Frota (São Luís–MA)',
          phase: 'Etapa 4 do Projeto',
          prismaModels: ['WorkOrder', 'Technician', 'RouteStop', 'Vehicle'],
          apiEndpoints: ['GET /api/routes/today', 'POST /api/routes/optimize', 'GET /api/routes/district-clusters'],
          externalDeps: ['Leaflet / OpenStreetMap para São Luís', 'Roteirização por proximidade (Renascença, Calhau, Cohama, Turu)'],
          antigravityStatus: 'Estrutura de geolocalização e endereços dos clientes pronta para clusterização de visitas.',
        };
      case 'tecnicos':
        return {
          title: 'Técnicos, Jornadas & Rastreamento GPS',
          phase: 'Etapa 4 do Projeto',
          prismaModels: ['Technician', 'TechnicianWorkShift', 'TechnicianStock', 'AuditLog'],
          apiEndpoints: ['GET /api/technicians', 'POST /api/technicians/checkin', 'GET /api/technicians/stock'],
          externalDeps: ['Registro de jornada de trabalho', 'Estoque de refis individual em cada moto da frota'],
          antigravityStatus: 'Entidades modeladas no Prisma ORM. Perfis RBAC para técnicos já configurados.',
        };
      case 'app_tecnico':
        return {
          title: 'Aplicativo dos Técnicos (PWA Mobile-First)',
          phase: 'Etapa 4 do Projeto',
          prismaModels: ['WorkOrder', 'TechnicianStock', 'CustomerAddress'],
          apiEndpoints: ['GET /api/tech-mobile/my-orders', 'POST /api/tech-mobile/diagnostics', 'POST /api/tech-mobile/signature'],
          externalDeps: ['Interface adaptada para celulares em campo', 'Modo offline com sincronização'],
          antigravityStatus: 'O protótipo de interface mobile está preparado no componente TechnicianMobileView.',
          canTestMobilePreview: true,
        };
      case 'estoque':
        return {
          title: 'Estoque de Peças, Insumos & Elementos Filtrantes',
          phase: 'Etapa 5 do Projeto',
          prismaModels: ['StockItem', 'StockMovement', 'TechnicianStock', 'Supplier'],
          apiEndpoints: ['GET /api/stock', 'POST /api/stock/movement', 'GET /api/stock/alerts-min-level'],
          externalDeps: ['Substituição do QuantoSobra', 'Diferenciação de estoque central e estoque das motos'],
          antigravityStatus: 'Tabelas criadas com campos para custo, venda em centavos e alertas de estoque mínimo.',
        };
      case 'financeiro':
        return {
          title: 'Financeiro, Faturamento & ERP',
          phase: 'Etapa 5 do Projeto',
          prismaModels: ['FinancialRecord', 'Invoice', 'PaymentMethod', 'ContractSubscription'],
          apiEndpoints: ['GET /api/financial/receivables', 'POST /api/financial/generate-pix', 'POST /api/financial/reconciliation'],
          externalDeps: ['Conciliação bancária de PIX e boletos bancários', 'Controle de receitas recorrentes de locação'],
          antigravityStatus: 'Valores monetários modelados em centavos (inteiros) no PostgreSQL 16 para evitar erros de ponto flutuante.',
        };
      case 'vendas':
        return {
          title: 'Vendas, Orçamentos & Balcão PDV',
          phase: 'Etapa 5 do Projeto',
          prismaModels: ['StockItem', 'WorkOrderItem', 'FinancialRecord', 'Customer'],
          apiEndpoints: ['POST /api/pos/sale', 'POST /api/pos/budget', 'GET /api/pos/daily-summary'],
          externalDeps: ['Emissão de comprovante e integração de baixa de estoque instantânea'],
          antigravityStatus: 'Frente de caixa para atendimento na loja física da Doctor Água em São Luís.',
        };
      case 'crm':
        return {
          title: 'Funil Comercial & Pós-Venda',
          phase: 'Etapa 5 do Projeto',
          prismaModels: ['Customer', 'CRMLead', 'CRMFunnelStage', 'CRMFollowUp'],
          apiEndpoints: ['GET /api/crm/leads', 'POST /api/crm/lead', 'PUT /api/crm/lead/:id/stage'],
          externalDeps: ['Rastreamento de origem de clientes (Indicação, Tráfego Pago, WhatsApp)', 'Pós-venda e satisfação'],
          antigravityStatus: 'Estrutura relacional de leads e funil mapeada no Prisma Schema.',
        };
      case 'ia_whatsapp':
        return {
          title: 'DoctorBot IA & WhatsApp Business Cloud API',
          phase: 'Etapa 6 do Projeto',
          prismaModels: ['WhatsAppLog', 'FilterReplacement', 'Customer'],
          apiEndpoints: ['POST /api/whatsapp/webhook', 'POST /api/ai/predictive-refill-trigger'],
          externalDeps: ['Meta WhatsApp Cloud API (WABA)', 'Inteligência Artificial para conversas naturais e agendamento automático'],
          antigravityStatus: 'Modelado para avisos automáticos conforme a periodicidade dos purificadores (6, 9 e 12 meses).',
        };
      case 'portal_cliente':
        return {
          title: 'Portal do Cliente (Web App Dedicado)',
          phase: 'Etapa 6 do Projeto',
          prismaModels: ['Customer', 'Purifier', 'FilterReplacement', 'WorkOrder'],
          apiEndpoints: ['POST /api/client-auth/login', 'GET /api/client/my-purifiers', 'POST /api/client/request-refill'],
          externalDeps: ['Acesso simplificado por CPF ou código do cliente', 'Acompanhamento do estado dos refis instalados'],
          antigravityStatus: 'Área externa para autoatendimento e transparência da qualidade da água filtrada.',
        };
      case 'relatorios':
        return {
          title: 'Relatórios Executivos & BI de Retenção',
          phase: 'Etapa 6 do Projeto',
          prismaModels: ['WorkOrder', 'FilterReplacement', 'Customer', 'Technician'],
          apiEndpoints: ['GET /api/reports/kpis', 'GET /api/reports/district-performance', 'GET /api/reports/retention-rate'],
          externalDeps: ['Consultas analíticas consolidadas no PostgreSQL 16'],
          antigravityStatus: 'Métricas de rentabilidade por bairro de São Luís e churn de purificadores.',
        };
      default:
        return {
          title: currentMod?.name || 'Módulo do Sistema',
          phase: 'Próxima Etapa',
          prismaModels: ['PostgreSQL 16 Engine'],
          apiEndpoints: ['/api/*'],
          externalDeps: ['Ambiente local Antigravity IDE'],
          antigravityStatus: 'Entidade mapeada na arquitetura relacional Doctor Água 360.',
        };
    }
  };

  const spec = getTechnicalSpec(moduleId);

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-4">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Identificação de Status */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-600 animate-pulse" />
              <span className="text-xs font-mono font-bold text-cyan-700 uppercase tracking-wider">
                Módulo em Breve • {spec.phase}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {spec.title}
            </h1>
            <p className="text-xs text-slate-500">
              {currentMod?.description || 'Funcionalidade mapeada na arquitetura oficial da Doctor Água 360.'}
            </p>
          </div>

          <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-600 shrink-0 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-600" />
            <span>Programado no Roadmap</span>
          </div>
        </div>

        {/* Aviso de Não-Simulação (Conforme Diretrizes do Projeto) */}
        <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-xl space-y-2 text-xs text-slate-700 leading-relaxed">
          <div className="font-semibold text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-cyan-600 shrink-0" />
            <span>Transparência de Desenvolvimento</span>
          </div>
          <p>
            Em conformidade com as diretrizes do projeto, este módulo não apresenta funcionalidades fictícias ou botões que simulem operações inexistentes. A base de dados relacional já foi completamente estruturada no PostgreSQL 16 (<code className="font-mono bg-white px-1.5 py-0.5 rounded border text-cyan-800">/api/prisma/schema.prisma</code>) e está preparada para ativação nas próximas etapas no Antigravity IDE.
          </p>
        </div>

        {/* Especificação Técnica Planejada */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-cyan-600" />
              <span>Modelos Relacionais (Prisma ORM):</span>
            </div>
            <ul className="space-y-1 font-mono text-[11px] text-slate-600">
              {spec.prismaModels.map(m => (
                <li key={m} className="flex items-center gap-1.5">
                  <span className="text-cyan-500">▪</span>
                  <span>model {m}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-cyan-600" />
              <span>Rotas da API Fastify Planejadas:</span>
            </div>
            <ul className="space-y-1 font-mono text-[11px] text-slate-600">
              {spec.apiEndpoints.map(e => (
                <li key={e} className="flex items-center gap-1.5">
                  <span className="text-emerald-500 font-bold">→</span>
                  <span>{e}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Dependências Externas Necessárias */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-cyan-600" />
            <span>Integrações & Especificações da Etapa:</span>
          </div>
          <ul className="space-y-1 text-slate-600 pl-5 list-disc">
            {spec.externalDeps.map(dep => (
              <li key={dep}>{dep}</li>
            ))}
          </ul>
        </div>

        {/* Rodapé de Ação */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setCurrentModule('antigravity_export')}
            className="px-4 py-2 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-xl transition-colors flex items-center gap-2 border border-cyan-200"
          >
            <Code2 className="w-4 h-4" />
            <span>Inspecionar Schema PostgreSQL 16</span>
          </button>

          <button
            onClick={() => setCurrentModule('dashboard')}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200"
          >
            Voltar ao Dashboard Inicial
          </button>
        </div>
      </div>
    </div>
  );
};
