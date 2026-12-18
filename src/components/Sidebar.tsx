import React, { useState } from 'react';
import {
  LayoutDashboard,
  RotateCw,
  ClipboardList,
  MapPin,
  Users,
  Wrench,
  Boxes,
  BarChart3,
  Bot,
  ShieldCheck,
  ShoppingBag,
  CreditCard,
  Droplets,
  X,
  Smartphone,
  UserCheck,
  TrendingUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Settings,
  Target,
  Headphones,
  FileText,
  RefreshCw,
  CalendarClock,
  Briefcase,
  LineChart,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModuleId } from '../types';
import { SYSTEM_MODULES } from '../data/modules';
import { RBAC_ROLE_LABELS } from '../data/rbacDefaults';
import BrandLogo from './BrandLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface SidebarGroup {
  id: string;
  label: string;
  modules: ModuleId[];
}

const SELLER_SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'painel_comercial',
    label: 'Painel Comercial',
    modules: ['dashboard', 'metas_comissoes', 'relatorios_desempenho'],
  },
  {
    id: 'clientes_atendimento',
    label: 'Clientes e Atendimento',
    modules: ['clientes', 'central_atendimento', 'carteira_clientes'],
  },
  {
    id: 'vendas_servicos',
    label: 'Vendas e Serviços',
    modules: [
      'pdv',
      'vendas',
      'orcamentos_propostas',
      'renovacao_recompra',
      'agendamentos_comerciais',
      'ordens_servico',
      'equipamentos',
      'trocas_filtros',
    ],
  },
];

const SELLER_LABEL_OVERRIDES: Partial<Record<ModuleId, string>> = {
  dashboard: 'Meu Dashboard Comercial',
  clientes: 'Clientes e CRM',
  equipamentos: 'Purificadores e Equipamentos',
  trocas_filtros: 'Gestão de Trocas de Refis',
  vendas: 'Vendas e Orçamentos',
};

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'visao_geral',
    label: 'Visão Geral',
    modules: ['dashboard'],
  },
  {
    id: 'operacoes',
    label: 'Operações',
    modules: [
      'ordens_servico',
      'agenda_rotas',
      'agendamentos_comerciais',
      'trocas_filtros',
      'tecnicos',
      'app_tecnico',
    ],
  },
  {
    id: 'cadastros_estoque',
    label: 'Clientes, Equipamentos & Estoque',
    modules: ['clientes', 'carteira_clientes', 'equipamentos', 'estoque'],
  },
  {
    id: 'comercial',
    label: 'Comercial',
    modules: [
      'pdv',
      'vendas',
      'orcamentos_propostas',
      'crm',
      'metas_comissoes',
      'renovacao_recompra',
      'central_atendimento',
      'ia_whatsapp',
      'portal_cliente',
    ],
  },
  {
    id: 'financeiro_grp',
    label: 'Financeiro',
    modules: ['financeiro'],
  },
  {
    id: 'relatorios_grp',
    label: 'Relatórios',
    modules: ['relatorios', 'relatorios_desempenho', 'assistente_gerencial'],
  },
];

const DEFAULT_EXPANDED_GROUPS: Record<string, boolean> = {
  visao_geral: true,
  operacoes: true,
  cadastros_estoque: true,
  comercial: true,
  financeiro_grp: true,
  relatorios_grp: true,
  painel_comercial: true,
  clientes_atendimento: true,
  vendas_servicos: true,
};

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}) => {
  const {
    currentModule,
    setCurrentModule,
    technicianMode,
    setTechnicianMode,
    purifiers,
    workOrders,
    stock,
    hasPermission,
    currentUser,
  } = useApp();

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('da360_sidebar_groups');
      if (saved) {
        return { ...DEFAULT_EXPANDED_GROUPS, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_EXPANDED_GROUPS;
  });

  const isSellerProfile =
    currentUser?.role === 'ATENDENTE_VENDEDOR' || currentUser?.role === 'ATENDENTE';
  const activeGroups = isSellerProfile ? SELLER_SIDEBAR_GROUPS : SIDEBAR_GROUPS;

  const overdueCount = purifiers.filter((p) => p.filterStatus === 'VENCIDO').length;
  const openOrdersCount = workOrders.filter(
    (o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA'
  ).length;
  const criticalStockCount = stock.filter(
    (s) => !s.isDeleted && s.currentStock <= s.minStockAlert
  ).length;

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem('da360_sidebar_groups', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSelect = (id: ModuleId) => {
    setCurrentModule(id);
    setTechnicianMode(id === 'app_tecnico');
    if (window.innerWidth < 1024) onClose();
  };

  const getModuleIcon = (id: ModuleId) => {
    const cls = 'w-[18px] h-[18px] shrink-0';
    switch (id) {
      case 'dashboard':
        return <LayoutDashboard className={cls} />;
      case 'clientes':
        return <Users className={cls} />;
      case 'equipamentos':
        return <Droplets className={cls} />;
      case 'trocas_filtros':
        return <RotateCw className={cls} />;
      case 'ordens_servico':
        return <ClipboardList className={cls} />;
      case 'agenda_rotas':
        return <MapPin className={cls} />;
      case 'tecnicos':
        return <Wrench className={cls} />;
      case 'app_tecnico':
        return <Smartphone className={cls} />;
      case 'estoque':
        return <Boxes className={cls} />;
      case 'financeiro':
        return <CreditCard className={cls} />;
      case 'pdv':
        return <CreditCard className={cls} />;
      case 'vendas':
        return <ShoppingBag className={cls} />;
      case 'crm':
        return <TrendingUp className={cls} />;
      case 'ia_whatsapp':
        return <Bot className={cls} />;
      case 'assistente_gerencial':
        return <Sparkles className={cls} />;
      case 'portal_cliente':
        return <UserCheck className={cls} />;
      case 'relatorios':
        return <BarChart3 className={cls} />;
      case 'administracao':
        return <ShieldCheck className={cls} />;
      case 'metas_comissoes':
        return <Target className={cls} />;
      case 'central_atendimento':
        return <Headphones className={cls} />;
      case 'orcamentos_propostas':
        return <FileText className={cls} />;
      case 'renovacao_recompra':
        return <RefreshCw className={cls} />;
      case 'agendamentos_comerciais':
        return <CalendarClock className={cls} />;
      case 'carteira_clientes':
        return <Briefcase className={cls} />;
      case 'relatorios_desempenho':
        return <LineChart className={cls} />;
      default:
        return <Droplets className={cls} />;
    }
  };

  const renderNavItem = (id: ModuleId) => {
    if (!hasPermission(id, 'canView')) return null;
    const mod = SYSTEM_MODULES.find((m) => m.id === id);
    if (!mod) return null;

    const isActive = currentModule === id && !technicianMode;
    const itemLabel = (isSellerProfile && SELLER_LABEL_OVERRIDES[id]) || mod.name;
    const pendingBadge =
      id === 'trocas_filtros' && overdueCount > 0
        ? { count: overdueCount, tone: 'danger' as const }
        : id === 'ordens_servico' && openOrdersCount > 0
        ? { count: openOrdersCount, tone: 'ocean' as const }
        : id === 'estoque' && criticalStockCount > 0
        ? { count: criticalStockCount, tone: 'warning' as const }
        : null;

    return (
      <button
        key={id}
        type="button"
        onClick={() => handleSelect(id)}
        title={collapsed ? itemLabel : undefined}
        className={`relative w-full flex items-center ${
          collapsed ? 'justify-center px-2' : 'justify-between px-2.5'
        } py-1.5 rounded-md text-[13px] leading-5 transition-colors duration-150 cursor-pointer group ${
          isActive
            ? 'bg-white/[0.11] text-white font-semibold'
            : 'text-slate-300/90 hover:text-white hover:bg-white/[0.06] font-medium'
        }`}
      >
        {/* Indicador lateral discreto no item ativo */}
        {isActive && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#38BDF8]" />
        )}

        <div className={`flex items-center ${collapsed ? '' : 'gap-2.5 min-w-0'}`}>
          <span
            className={`transition-colors ${
              isActive
                ? 'text-[#38BDF8]'
                : 'text-slate-400 group-hover:text-slate-200'
            }`}
          >
            {getModuleIcon(id)}
          </span>
          {!collapsed && (
            <span className="leading-snug text-left truncate">
              {itemLabel}
            </span>
          )}
        </div>

        {!collapsed && pendingBadge && (
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold da-tabular shrink-0 ${
              pendingBadge.tone === 'danger'
                ? 'bg-rose-500/20 text-rose-200 border border-rose-500/30'
                : pendingBadge.tone === 'warning'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                : 'bg-sky-500/20 text-sky-200 border border-sky-500/30'
            }`}
          >
            {pendingBadge.count}
          </span>
        )}

        {collapsed && (
          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-2.5 px-2.5 py-1.5 rounded-md bg-[#0F172A] text-white text-[12px] font-medium whitespace-nowrap shadow-lg border border-slate-700 z-50 flex items-center gap-2">
            <span>{itemLabel}</span>
            {pendingBadge && (
              <span className="px-1.5 py-0.2 rounded bg-white/15 text-[10px] font-semibold da-tabular">
                {pendingBadge.count}
              </span>
            )}
          </span>
        )}
      </button>
    );
  };

  const canViewAdmin = hasPermission('administracao', 'canView');

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#0F172A]/60 z-40 lg:hidden backdrop-blur-[2px] transition-opacity duration-200"
          onClick={onClose}
        />
      )}

      <aside
        aria-label="Navegação principal"
        className={`fixed top-0 bottom-0 left-0 z-40 bg-[#003B4F] text-slate-100 border-r border-[#004E68] flex flex-col transition-all duration-200 ease-in-out ${
          collapsed ? 'lg:w-[64px] w-[248px]' : 'w-[248px]'
        } ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Topo: Logomarca + botão recolher/fechar */}
        <div className="h-14 px-3.5 border-b border-[#004E68]/80 flex items-center justify-between shrink-0">
          {collapsed ? (
            <button
              type="button"
              onClick={() => handleSelect('dashboard')}
              className="mx-auto w-9 h-9 rounded-lg bg-[#006282] border border-white/20 flex items-center justify-center text-white hover:bg-[#004E68] transition-colors cursor-pointer"
              title="Doctor Água"
            >
              <Droplets className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelect('dashboard')}
              className="flex items-center gap-2.5 focus:outline-none cursor-pointer"
            >
              <BrandLogo background="dark" className="h-9 w-auto" />
            </button>
          )}

          {/* Botão Fechar Mobile */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Botão Recolher/Expandir Desktop */}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
              aria-label="Recolher menu lateral"
              title="Recolher menu"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Botão Expandir quando recolhido */}
        {collapsed && (
          <div className="hidden lg:flex justify-center py-2 border-b border-[#004E68]/70 shrink-0">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
              aria-label="Expandir menu lateral"
              title="Expandir menu"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navegação com rolagem independente */}
        <nav className="flex-1 overflow-y-auto sidebar-scroll px-2.5 py-3 space-y-4">
          {activeGroups.map((group) => {
            const visibleItems = group.modules.filter((id) => hasPermission(id, 'canView'));
            if (visibleItems.length === 0) return null;

            const isGroupExpanded = expandedGroups[group.id] ?? true;

            return (
              <div key={group.id} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isGroupExpanded}
                    className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isGroupExpanded ? '' : '-rotate-90'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="h-px bg-slate-800/80 mx-2 my-2" />
                )}

                {(collapsed || isGroupExpanded) && (
                  <div className="space-y-0.5">
                    {visibleItems.map((id) => renderNavItem(id))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Rodapé fixo: Administração/Configurações e Usuário */}
        <div className="shrink-0 border-t border-[#004E68]/80 p-3 space-y-2 bg-[#002D3D]">
          {canViewAdmin && (
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelect('administracao')}
                title={collapsed ? 'Configurações' : undefined}
                className={`relative group w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                } py-1.5 rounded-md text-[13px] transition-colors cursor-pointer ${
                  currentModule === 'administracao' && !technicianMode
                    ? 'bg-white/[0.11] text-white font-semibold'
                    : 'text-slate-300/90 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
              >
                {currentModule === 'administracao' && !technicianMode && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#38BDF8]" />
                )}
                <Settings
                  className={`w-[18px] h-[18px] shrink-0 ${
                    currentModule === 'administracao' ? 'text-[#38BDF8]' : 'text-slate-400'
                  }`}
                />
                {!collapsed && <span>Configurações</span>}
                {collapsed && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-2.5 px-2.5 py-1.5 rounded-md bg-[#0F172A] text-white text-[12px] font-medium whitespace-nowrap shadow-lg border border-slate-700 z-50">
                    Configurações
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Card do usuário */}
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2.5 py-2'
            } rounded-lg bg-white/[0.06] border border-white/10`}
          >
            <div className="w-8 h-8 rounded-full bg-[#006282] text-white font-semibold text-xs flex items-center justify-center shrink-0">
              {currentUser?.name?.charAt(0) || 'D'}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-white truncate leading-tight">
                  {currentUser?.name || 'Usuário'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {currentUser?.role
                    ? RBAC_ROLE_LABELS[currentUser.role]?.split(' (')[0] || currentUser.role
                    : 'Perfil'}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
