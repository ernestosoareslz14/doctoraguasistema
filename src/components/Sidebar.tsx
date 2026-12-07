import React from 'react';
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
  FolderGit2,
  X,
  Smartphone,
  UserCheck,
  TrendingUp,
  Clock,
  Sparkles
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModuleId } from '../types';
import { SYSTEM_MODULES } from '../data/modules';
import BrandLogo from './BrandLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { 
    currentModule, 
    setCurrentModule, 
    technicianMode, 
    setTechnicianMode,
    purifiers,
    customers,
    hasPermission,
    currentUser
  } = useApp();

  // Calcular pendências reais
  const overdueCount = purifiers.filter(p => p.filterStatus === 'VENCIDO').length;

  const handleSelect = (id: ModuleId) => {
    setCurrentModule(id);
    if (id !== 'app_tecnico') {
      setTechnicianMode(false);
    } else {
      setTechnicianMode(true);
    }
    if (window.innerWidth < 1024) onClose();
  };

  // Helper to render icon for each module
  const getModuleIcon = (id: ModuleId) => {
    switch (id) {
      case 'dashboard':
        return <LayoutDashboard className="w-4 h-4 shrink-0" />;
      case 'clientes':
        return <Users className="w-4 h-4 shrink-0" />;
      case 'equipamentos':
        return <Droplets className="w-4 h-4 shrink-0" />;
      case 'trocas_filtros':
        return <RotateCw className="w-4 h-4 shrink-0" />;
      case 'ordens_servico':
        return <ClipboardList className="w-4 h-4 shrink-0" />;
      case 'agenda_rotas':
        return <MapPin className="w-4 h-4 shrink-0" />;
      case 'tecnicos':
        return <Wrench className="w-4 h-4 shrink-0" />;
      case 'app_tecnico':
        return <Smartphone className="w-4 h-4 shrink-0" />;
      case 'estoque':
        return <Boxes className="w-4 h-4 shrink-0" />;
      case 'financeiro':
        return <CreditCard className="w-4 h-4 shrink-0" />;
      case 'vendas':
        return <ShoppingBag className="w-4 h-4 shrink-0" />;
      case 'crm':
        return <TrendingUp className="w-4 h-4 shrink-0" />;
      case 'ia_whatsapp':
        return <Bot className="w-4 h-4 shrink-0" />;
      case 'portal_cliente':
        return <UserCheck className="w-4 h-4 shrink-0" />;
      case 'relatorios':
        return <BarChart3 className="w-4 h-4 shrink-0" />;
      case 'administracao':
        return <ShieldCheck className="w-4 h-4 shrink-0" />;
      case 'antigravity_export':
        return <FolderGit2 className="w-4 h-4 shrink-0" />;
      default:
        return <Droplets className="w-4 h-4 shrink-0" />;
    }
  };

  // Agrupamentos dos 16 Módulos do Sistema
  const operacaoModules: ModuleId[] = [
    'dashboard',
    'clientes',
    'equipamentos',
    'trocas_filtros',
    'ordens_servico',
    'agenda_rotas',
    'tecnicos',
    'app_tecnico',
  ];

  const gestaoModules: ModuleId[] = [
    'estoque',
    'vendas',
    'financeiro',
    'crm',
  ];

  const inovacaoModules: ModuleId[] = [
    'ia_whatsapp',
    'portal_cliente',
    'relatorios',
    'administracao',
    'antigravity_export',
  ];

  // Filtro Estrito por Perfil e Permissão RBAC (canView)
  const visibleOperacao = operacaoModules.filter(id => hasPermission(id, 'canView'));
  const visibleGestao = gestaoModules.filter(id => hasPermission(id, 'canView'));
  const visibleInovacao = inovacaoModules.filter(id => {
    if (id === 'antigravity_export') {
      return currentUser?.role === 'ADMIN' && hasPermission(id, 'canView');
    }
    return hasPermission(id, 'canView');
  });

  const renderNavButton = (id: ModuleId) => {
    // REGRA DE SEGURANÇA E VISIBILIDADE RBAC: Se não tiver permissão canView, oculta completamente!
    if (!hasPermission(id, 'canView')) return null;
    if (id === 'antigravity_export' && currentUser?.role !== 'ADMIN') return null;

    const mod = SYSTEM_MODULES.find(m => m.id === id);
    if (!mod) return null;

    const isActive = currentModule === id && !technicianMode;
    const isImplemented = mod.implemented;

    return (
      <button
        key={id}
        onClick={() => handleSelect(id)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all group ${
          isActive
            ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-bold shadow-md shadow-cyan-500/20'
            : isImplemented
              ? 'text-slate-300 hover:text-white hover:bg-white/5'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-80'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={isActive ? 'text-white' : isImplemented ? 'text-cyan-400 group-hover:text-cyan-300' : 'text-slate-500'}>
            {getModuleIcon(id)}
          </span>
          <span className="truncate">{mod.name}</span>
        </div>

        {/* Badges */}
        <div className="shrink-0 flex items-center gap-1.5">
          {id === 'trocas_filtros' && overdueCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-rose-500/80 text-white text-[9px] font-bold font-mono">
              {overdueCount}
            </span>
          )}

          {!isImplemented ? (
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px] font-semibold tracking-wider">
              Em breve
            </span>
          ) : mod.badgeText && id !== 'trocas_filtros' ? (
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
              isActive ? 'bg-white/20 text-white' : 'bg-cyan-950 text-cyan-400 border border-cyan-800/40'
            }`}>
              {mod.badgeText}
            </span>
          ) : null}
        </div>
      </button>
    );
  };

  return (
    <>
      {/* Overlay Mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/70 z-40 lg:hidden backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed top-0 bottom-0 left-0 z-40 w-64 bg-[#0a1728] text-slate-200 border-r border-[#12233c] flex flex-col justify-between transition-transform duration-200 ease-in-out shadow-2xl
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Topo: Logo Doctor Água 360 + Onda Estilizada */}
        <div className="shrink-0">
          <div className="pt-5 pb-4 px-5">
            <div className="flex items-center justify-between">
              {/* Logomarca oficial (versão branca para fundo escuro) */}
              <BrandLogo background="dark" className="h-12 w-auto" />

              {/* Botão Fechar Mobile */}
              <button 
                onClick={onClose} 
                className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
                aria-label="Fechar navegação"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Onda Sutil sob a Logo */}
          <div className="w-full h-2.5 relative overflow-hidden opacity-30 px-3">
            <svg 
              className="w-full h-full" 
              viewBox="0 0 240 10" 
              preserveAspectRatio="none" 
              fill="none" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path 
                d="M0 5 C 60 10, 120 0, 180 7 C 210 10, 230 3, 240 5" 
                stroke="#06b6d4" 
                strokeWidth="2" 
              />
            </svg>
          </div>
        </div>

        {/* Menu de Navegação Executivo dos 16 Módulos (Filtrado por RBAC) */}
        <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-4 text-xs">
          {/* GRUPO 1: OPERAÇÃO PRINCIPAL */}
          {visibleOperacao.length > 0 && (
            <div className="space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pb-1">
                OPERAÇÃO PRINCIPAL
              </div>
              {visibleOperacao.map(renderNavButton)}
            </div>
          )}

          {/* GRUPO 2: GESTÃO DO NEGÓCIO */}
          {visibleGestao.length > 0 && (
            <div className="space-y-0.5 pt-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pb-1">
                GESTÃO & VENDAS
              </div>
              {visibleGestao.map(renderNavButton)}
            </div>
          )}

          {/* GRUPO 3: INOVAÇÃO E SISTEMA */}
          {visibleInovacao.length > 0 && (
            <div className="space-y-0.5 pt-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pb-1">
                INOVAÇÃO & SISTEMA
              </div>
              {visibleInovacao.map(renderNavButton)}
            </div>
          )}
        </div>

        {/* Rodapé: Resumo Operacional e Alternador de Visão */}
        <div className="shrink-0 relative overflow-hidden bg-gradient-to-t from-[#040e1a] via-[#071629] to-transparent pt-3 pb-3 px-4 border-t border-[#12233c]">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
            <span>São Luís–MA</span>
            <span className="text-cyan-400 font-mono font-semibold">PostgreSQL 16</span>
          </div>

          {/* Status Rápido */}
          <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-900/60 p-2 rounded-xl border border-slate-800">
            <div>
              <span className="text-slate-500 block">Clientes</span>
              <span className="font-bold text-white text-xs">{customers.length} ativos</span>
            </div>
            <div>
              <span className="text-slate-500 block">Purificadores</span>
              <span className="font-bold text-cyan-400 text-xs">{purifiers.length} instalados</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
