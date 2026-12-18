import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { LoginView } from './components/views/LoginView';
import { DashboardView } from './components/views/DashboardView';
import { FilterReplacementsView } from './components/views/FilterReplacementsView';
import { WorkOrdersView } from './components/views/WorkOrdersView';
import { CustomersView } from './components/views/CustomersView';
import { MapView } from './components/views/MapView';
import { StockView } from './components/views/StockView';
import { TechniciansView } from './components/views/TechniciansView';
import { EquipmentsView } from './components/views/EquipmentsView';
import { TechnicianMobileView } from './components/views/TechnicianMobileView';
import { CommercialHubView } from './components/views/CommercialHubView';
import { PdvCashView } from './components/views/PdvCashView';
import { ManagerialAssistantView } from './components/views/ManagerialAssistantView';
import { WhatsAppBotView } from './components/views/WhatsAppBotView';
import { FinancialView } from './components/views/FinancialView';
import { AdministrationView } from './components/views/AdministrationView';
import { ClientPortalView } from './components/views/ClientPortalView';
import { CRMView } from './components/views/CRMView';
import { ReportsView } from './components/views/ReportsView';
import { InDevelopmentView } from './components/views/InDevelopmentView';
import { AntigravityExportView } from './components/views/AntigravityExportView';
import { SellerGoalsCommissionsView } from './components/views/SellerGoalsCommissionsView';
import { ServiceCenterView } from './components/views/ServiceCenterView';
import { QuotesProposalsView } from './components/views/QuotesProposalsView';
import { RenewalRepurchaseView } from './components/views/RenewalRepurchaseView';
import { CommercialSchedulesView } from './components/views/CommercialSchedulesView';
import { CustomerPortfolioView } from './components/views/CustomerPortfolioView';
import { SellerPerformanceReportsView } from './components/views/SellerPerformanceReportsView';
import { NewWorkOrderModal } from './components/modals/NewWorkOrderModal';
import { NewCustomerModal } from './components/modals/NewCustomerModal';
import { NewEquipmentModal } from './components/modals/NewEquipmentModal';
import { CheckCircle2, AlertTriangle, Info, ShieldAlert, ArrowLeft, RefreshCw } from 'lucide-react';

const queryClient = new QueryClient();

const MainContent: React.FC = () => {
  const { 
    currentModule, 
    setCurrentModule,
    technicianMode, 
    toastNotification,
    currentUser,
    isAuthenticated,
    hasPermission,
    quickLoginAs
  } = useApp();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('da360_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('da360_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Redirecionamento automático gracioso se o usuário estiver em um módulo não autorizado para o seu perfil
  React.useEffect(() => {
    if (currentUser && !hasPermission(currentModule, 'canView') && currentModule !== 'antigravity_export') {
      if (currentUser.role === 'CLIENTE') {
        setCurrentModule('portal_cliente');
      } else if (currentUser.role === 'TECNICO') {
        setCurrentModule('ordens_servico');
      } else {
        setCurrentModule('dashboard');
      }
    }
  }, [currentUser?.role, currentModule, hasPermission, setCurrentModule]);

  // 1. Tela de Login se não estiver autenticado
  if (!isAuthenticated || !currentUser) {
    return (
      <>
        {toastNotification && (
          <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 bg-[#0F172A] text-white rounded-md shadow-lg border border-slate-700 text-[12px] animate-in fade-in slide-in-from-bottom-3 duration-200 max-w-md">
            {toastNotification.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {toastNotification.type === 'alert' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
            {toastNotification.type === 'info' && <Info className="w-4 h-4 text-[#0891B2] shrink-0" />}
            <span className="text-slate-100">{toastNotification.message}</span>
          </div>
        )}
        <LoginView />
      </>
    );
  }

  // 2. Renderização da Visão com Controle de Permissão
  const renderActiveView = () => {
    if (technicianMode) {
      return <TechnicianMobileView />;
    }

    // Validação de Permissão (RBAC)
    const canView = hasPermission(currentModule, 'canView');
    if (!canView && currentModule !== 'antigravity_export') {
      return (
        <div className="max-w-lg mx-auto py-10 px-4">
          <div className="bg-white rounded-lg border border-[#FECACA] p-6 shadow-sm text-center space-y-3">
            <div className="w-11 h-11 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Acesso Não Autorizado
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                O seu perfil atual (<strong>{currentUser.role}</strong>) não possui permissão para visualizar o módulo <strong>{currentModule}</strong>.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-[11px]">
              Para alterar permissões deste módulo, solicite acesso a um <strong>Administrador</strong> ou <strong>Gerente</strong> no painel de administração.
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setCurrentModule(currentUser.role === 'CLIENTE' ? 'portal_cliente' : 'dashboard')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao Meu Painel</span>
              </button>

              <button
                onClick={() => quickLoginAs('ADMIN')}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Alternar para Administrador (Teste)</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    switch (currentModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'clientes':
        return <CustomersView />;
      case 'equipamentos':
        return <EquipmentsView />;
      case 'trocas_filtros':
        return <FilterReplacementsView />;
      case 'administracao':
        return <AdministrationView />;
      case 'ordens_servico':
        return <WorkOrdersView />;
      case 'agenda_rotas':
        return <MapView />;
      case 'tecnicos':
        return <TechniciansView />;
      case 'app_tecnico':
        return <TechnicianMobileView />;
      case 'antigravity_export':
        return <AntigravityExportView />;
      case 'estoque':
        return <StockView />;
      case 'pdv':
        return <PdvCashView />;
      case 'vendas':
        return <CommercialHubView />;
      case 'financeiro':
        return <FinancialView />;
      case 'crm':
        return <CRMView />;
      case 'ia_whatsapp':
        return <WhatsAppBotView />;
      case 'assistente_gerencial':
        return <ManagerialAssistantView />;
      case 'portal_cliente':
        return <ClientPortalView />;
      case 'relatorios':
        return <ReportsView />;
      case 'metas_comissoes':
        return <SellerGoalsCommissionsView />;
      case 'central_atendimento':
        return <ServiceCenterView />;
      case 'orcamentos_propostas':
        return <QuotesProposalsView />;
      case 'renovacao_recompra':
        return <RenewalRepurchaseView />;
      case 'agendamentos_comerciais':
        return <CommercialSchedulesView />;
      case 'carteira_clientes':
        return <CustomerPortfolioView />;
      case 'relatorios_desempenho':
        return <SellerPerformanceReportsView />;
      default:
        return <InDevelopmentView moduleId={currentModule} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col font-sans text-[#0F172A] selection:bg-[#006282] selection:text-white">
      {/* Toast Notification Container */}
      {toastNotification && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 bg-[#0F172A] text-white rounded-md shadow-lg border border-slate-700 text-[12px] animate-in fade-in slide-in-from-bottom-3 duration-200 max-w-md">
          {toastNotification.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toastNotification.type === 'alert' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
          {toastNotification.type === 'info' && <Info className="w-4 h-4 text-[#0891B2] shrink-0" />}
          <span className="text-slate-100 font-medium">{toastNotification.message}</span>
        </div>
      )}

      {/* Sidebar Lateral */}
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)}
        collapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
      />

      {/* Área Central / Conteúdo Principal */}
      <div className={`${isSidebarCollapsed ? 'lg:pl-[64px]' : 'lg:pl-[248px]'} flex-1 flex flex-col min-w-0 transition-all duration-200`}>
        <Header onToggleSidebar={() => setIsSidebarOpen(true)} />

        <main className="flex-1 p-3 sm:p-4 lg:px-5 lg:py-4 max-w-[1640px] w-full mx-auto">
          {renderActiveView()}
        </main>
      </div>

      {/* Modais Globais */}
      <NewWorkOrderModal />
      <NewCustomerModal />
      <NewEquipmentModal />
    </div>
  );
};

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <MainContent />
      </AppProvider>
    </QueryClientProvider>
  );
}
