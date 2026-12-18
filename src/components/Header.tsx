import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Search,
  Plus,
  Bell,
  MapPin,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Users,
  Droplets,
  ClipboardList,
  Bot,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SYSTEM_MODULES } from '../data/modules';
import { RBAC_ROLE_LABELS } from '../data/rbacDefaults';
import { Role } from '../types';

interface HeaderProps {
  onToggleSidebar: () => void;
}

const REGIONS = [
  'São Luís – MA (Matriz)',
  'Renascença & Calhau',
  'Cohama & Turu',
  'São José de Ribamar',
];

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const {
    searchQuery,
    setSearchQuery,
    filterReplacements,
    customers,
    workOrders,
    purifiers,
    stock,
    hasPermission,
    technicianMode,
    setTechnicianMode,
    currentModule,
    setCurrentModule,
    canGoBack,
    goBackModule,
    currentUser,
    logout,
    renewSession,
    quickLoginAs,
    setIsNewOrderModalOpen,
    setIsNewCustomerModalOpen,
    setIsNewEquipmentModalOpen,
    setEquipmentToEdit,
    showToast,
  } = useApp();

  const [selectedRegion, setSelectedRegion] = useState(REGIONS[0]);
  const [openMenu, setOpenMenu] = useState<
    null | 'region' | 'quick' | 'messages' | 'notif' | 'help' | 'profile'
  >(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  // Atalho Ctrl+K / Cmd+K para busca global e Escape para fechar menus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
      }
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setIsSearchFocused(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setIsSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const activeModuleMeta = SYSTEM_MODULES.find((m) => m.id === currentModule);
  const overdueFilters = filterReplacements.filter((f) => f.status === 'VENCIDO');
  const openOrdersCount = workOrders.filter(
    (o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA'
  ).length;

  // Permissões RBAC
  const canViewCustomers = hasPermission('clientes', 'canView');
  const canViewOrders = hasPermission('ordens_servico', 'canView');
  const canViewEquipments = hasPermission('equipamentos', 'canView');
  const canViewStock = hasPermission('estoque', 'canView');

  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');
  const canCreateCustomer = hasPermission('clientes', 'canCreate');
  const canCreateEquipment = hasPermission('equipamentos', 'canCreate');
  const hasQuickActions = canCreateOrder || canCreateCustomer || canCreateEquipment;

  const query = searchQuery.trim().toLowerCase();
  const searchResults = React.useMemo(() => {
    if (query.length < 2) return null;

    const matchedCustomers = canViewCustomers
      ? customers
          .filter(
            (c) =>
              c.name.toLowerCase().includes(query) ||
              c.document.includes(query) ||
              c.phone.includes(query) ||
              c.district.toLowerCase().includes(query)
          )
          .slice(0, 3)
      : [];

    const matchedOrders = canViewOrders
      ? workOrders
          .filter(
            (o) =>
              o.code.toLowerCase().includes(query) ||
              o.customerName.toLowerCase().includes(query) ||
              o.district.toLowerCase().includes(query)
          )
          .slice(0, 3)
      : [];

    const matchedPurifiers = canViewEquipments
      ? purifiers
          .filter(
            (p) =>
              p.model.toLowerCase().includes(query) ||
              p.brand.toLowerCase().includes(query) ||
              p.serialNumber.toLowerCase().includes(query) ||
              p.customerName.toLowerCase().includes(query)
          )
          .slice(0, 3)
      : [];

    const matchedStock = canViewStock
      ? stock
          .filter(
            (s) =>
              !s.isDeleted &&
              (s.name.toLowerCase().includes(query) || s.sku.toLowerCase().includes(query))
          )
          .slice(0, 3)
      : [];

    return {
      customers: matchedCustomers,
      orders: matchedOrders,
      purifiers: matchedPurifiers,
      stock: matchedStock,
      totalMatches:
        matchedCustomers.length +
        matchedOrders.length +
        matchedPurifiers.length +
        matchedStock.length,
    };
  }, [
    query,
    canViewCustomers,
    canViewOrders,
    canViewEquipments,
    canViewStock,
    customers,
    workOrders,
    purifiers,
    stock,
  ]);

  const toggleMenu = (
    name: 'region' | 'quick' | 'messages' | 'notif' | 'help' | 'profile'
  ) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  return (
    <header
      ref={headerRef}
      className="h-13 px-3.5 sm:px-5 bg-white border-b border-[#DDE3EA] sticky top-0 z-30 flex items-center justify-between gap-2.5"
    >
      {/* Esquerda: Menu Mobile + Identificação da Página + Busca Global */}
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
          aria-label="Abrir menu lateral"
        >
          <Menu className="w-5 h-5" />
        </button>

        {canGoBack && (
          <button
            type="button"
            onClick={goBackModule}
            className="h-7.5 px-2 rounded-md border border-[#DDE3EA] bg-[#F8FAFC] hover:bg-[#E6F4F8] hover:border-[#B3DCE8] text-[12px] font-medium text-[#0F172A] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            title="Voltar para a tela anterior"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#006282]" />
            <span className="hidden sm:inline">Voltar</span>
          </button>
        )}

        {/* Identificação da Página Atual */}
        <nav aria-label="Página atual" className="hidden md:flex items-center gap-1.5 text-[12px] shrink-0 mr-1">
          <span className="text-[#64748B] font-medium">
            {technicianMode ? 'Operações' : activeModuleMeta?.category || 'Visão Geral'}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span className="font-semibold text-[#0F172A]">
            {technicianMode ? 'App do Técnico' : activeModuleMeta?.name || 'Visão Geral'}
          </span>
        </nav>

        {/* Busca Inteligente Global */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cliente, OS, equipamento, estoque..."
            className="w-full h-8 pl-8 pr-14 text-[12px] bg-[#F4F6F8] border border-[#DDE3EA] rounded-md focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] transition-colors text-[#0F172A] placeholder:text-[#94A3B8]"
          />

          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setIsSearchFocused(false);
              }}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] bg-white border border-[#E2E8F0] rounded absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
              Ctrl K
            </kbd>
          )}

          {/* Dropdown de Resultados RBAC */}
          {isSearchFocused && searchResults && (
            <div
              onMouseDown={(e) => e.preventDefault()}
              className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-[#E2E8F0] p-3 z-50 text-[13px] space-y-3 max-h-96 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <span className="font-semibold text-[#0F172A]">Busca Global</span>
                <span className="text-[11px] text-[#006282] bg-[#E6F4F8] px-2 py-0.5 rounded-md font-medium">
                  {searchResults.totalMatches} resultado(s)
                </span>
              </div>

              {searchResults.totalMatches === 0 ? (
                <div className="py-5 text-center text-[#64748B] text-[13px]">
                  Nenhum registro encontrado nos seus módulos autorizados.
                </div>
              ) : (
                <div className="space-y-3">
                  {searchResults.customers.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] uppercase font-semibold tracking-wider text-[#64748B] px-1.5">
                        Clientes
                      </span>
                      {searchResults.customers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCurrentModule('clientes');
                            setIsSearchFocused(false);
                          }}
                          className="w-full p-2 rounded-lg hover:bg-[#F8FAFC] text-left flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="font-semibold text-[#0F172A]">{c.name}</div>
                            <div className="text-[12px] text-[#64748B]">
                              {c.district} · {c.phone}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[#006282]">
                            {c.code || 'Cliente'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.orders.length > 0 && (
                    <div className="space-y-1 border-t border-[#E2E8F0] pt-2">
                      <span className="text-[11px] uppercase font-semibold tracking-wider text-[#64748B] px-1.5">
                        Ordens de Serviço
                      </span>
                      {searchResults.orders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            setCurrentModule('ordens_servico');
                            setIsSearchFocused(false);
                          }}
                          className="w-full p-2 rounded-lg hover:bg-[#F8FAFC] text-left flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="font-semibold text-[#0F172A]">
                              {o.code} — {o.customerName}
                            </div>
                            <div className="text-[12px] text-[#64748B]">
                              {o.district} · {o.type.replace(/_/g, ' ')}
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-[#006282] bg-[#E6F4F8] px-2 py-0.5 rounded-md">
                            {o.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.purifiers.length > 0 && (
                    <div className="space-y-1 border-t border-[#E2E8F0] pt-2">
                      <span className="text-[11px] uppercase font-semibold tracking-wider text-[#64748B] px-1.5">
                        Purificadores
                      </span>
                      {searchResults.purifiers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setCurrentModule('equipamentos');
                            setIsSearchFocused(false);
                          }}
                          className="w-full p-2 rounded-lg hover:bg-[#F8FAFC] text-left flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="font-semibold text-[#0F172A]">
                              {p.brand} {p.model}
                            </div>
                            <div className="text-[12px] text-[#64748B]">
                              Série {p.serialNumber} · {p.customerName}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[#64748B]">
                            {p.filterStatus}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.stock.length > 0 && (
                    <div className="space-y-1 border-t border-[#E2E8F0] pt-2">
                      <span className="text-[11px] uppercase font-semibold tracking-wider text-[#64748B] px-1.5">
                        Estoque & Peças
                      </span>
                      {searchResults.stock.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setCurrentModule('estoque');
                            setIsSearchFocused(false);
                          }}
                          className="w-full p-2 rounded-lg hover:bg-[#F8FAFC] text-left flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="font-semibold text-[#0F172A]">{s.name}</div>
                            <div className="text-[12px] text-[#64748B]">SKU: {s.sku}</div>
                          </div>
                          <span className="font-semibold text-[#0F172A] da-tabular">
                            {s.currentStock} un
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Direita: Região + Ações Rápidas + Mensagens + Notificações + Ajuda + Perfil */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Seletor de Unidade / Região */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => toggleMenu('region')}
            className="h-8 px-2.5 rounded-md border border-[#DDE3EA] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[12px] font-medium text-[#0F172A] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Selecionar unidade ou região"
          >
            <MapPin className="w-3.5 h-3.5 text-[#006282]" />
            <span className="max-w-[140px] truncate">{selectedRegion}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {openMenu === 'region' && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-[#E2E8F0] shadow-lg p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Unidade / Região Operacional
              </div>
              {REGIONS.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    setSelectedRegion(reg);
                    setOpenMenu(null);
                    showToast(`Região ativa: ${reg}`, 'info');
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between cursor-pointer ${
                    selectedRegion === reg
                      ? 'bg-[#E6F4F8] text-[#006282] font-semibold'
                      : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span>{reg}</span>
                  {selectedRegion === reg && <CheckCircle2 className="w-3.5 h-3.5 text-[#006282]" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Atalhos para Ações Rápidas */}
        {hasQuickActions && (
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('quick')}
              className="h-8 px-2.5 rounded-md bg-[#006282] hover:bg-[#004E68] text-white text-[12px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              title="Criação rápida"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Novo</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80 hidden sm:inline" />
            </button>

            {openMenu === 'quick' && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#E2E8F0] shadow-lg p-1.5 z-50">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Ações Rápidas
                </div>
                {canCreateOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewOrderModalOpen(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-2.5 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#006282]" />
                    <span>Nova Ordem de Serviço</span>
                  </button>
                )}
                {canCreateCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewCustomerModalOpen(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#006282]" />
                    <span>Novo Cliente</span>
                  </button>
                )}
                {canCreateEquipment && (
                  <button
                    type="button"
                    onClick={() => {
                      setEquipmentToEdit(null);
                      setIsNewEquipmentModalOpen(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Droplets className="w-4 h-4 text-[#06B6D4]" />
                    <span>Novo Purificador</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Central de Mensagens (DoctorBot / WhatsApp) */}
        {hasPermission('ia_whatsapp', 'canView') && (
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('messages')}
              className="w-9 h-9 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center relative transition-colors cursor-pointer"
              title="Central de Mensagens"
              aria-label="Central de Mensagens"
            >
              <MessageSquare className="w-[18px] h-[18px]" />
              <span className="w-2 h-2 rounded-full bg-[#059669] absolute top-2 right-2" />
            </button>

            {openMenu === 'messages' && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-[#E2E8F0] shadow-xl p-4 space-y-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                  <span className="text-[13px] font-semibold text-[#0F172A] flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#006282]" />
                    Central de Mensagens
                  </span>
                  <span className="text-[11px] font-medium text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                    DoctorBot Online
                  </span>
                </div>
                <p className="text-[12px] text-[#64748B] leading-relaxed">
                  {overdueFilters.length > 0
                    ? `${overdueFilters.length} clientes com troca de refil pendente aguardam disparo ou confirmação via WhatsApp.`
                    : 'Todos os lembretes preventivos estão em dia.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentModule('ia_whatsapp');
                    setOpenMenu(null);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Abrir Central DoctorBot IA
                </button>
              </div>
            )}
          </div>
        )}

        {/* Central de Notificações */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('notif')}
            className="w-9 h-9 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center relative transition-colors cursor-pointer"
            title="Central de Notificações"
            aria-label="Central de Notificações"
          >
            <Bell className="w-[18px] h-[18px]" />
            {(overdueFilters.length > 0 || openOrdersCount > 0) && (
              <span className="w-2 h-2 rounded-full bg-[#DC2626] absolute top-2 right-2" />
            )}
          </button>

          {openMenu === 'notif' && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-[#E2E8F0] p-4 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <span className="text-[13px] font-semibold text-[#0F172A]">
                  Notificações Operacionais
                </span>
                <span className="text-[11px] text-[#006282] font-medium">Tempo real</span>
              </div>

              {overdueFilters.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentModule('trocas_filtros');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2]/60 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="text-[13px] font-semibold text-[#991B1B] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <span>{overdueFilters.length} Refis Vencidos</span>
                  </div>
                  <p className="text-[12px] text-[#B91C1C]">
                    Clique para abrir a fila preditiva de substituições.
                  </p>
                </button>
              ) : (
                <div className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-lg flex items-center gap-2 text-[13px]">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Nenhum refil vencido no momento.</span>
                </div>
              )}

              {canViewOrders && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentModule('ordens_servico');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg hover:bg-[#F1F5F9] transition-colors flex items-center justify-between text-[13px] cursor-pointer"
                >
                  <span className="font-medium text-[#0F172A]">Ordens de Serviço abertas</span>
                  <span className="font-semibold text-[#006282] da-tabular">{openOrdersCount}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Central de Ajuda */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('help')}
            className="w-9 h-9 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center transition-colors cursor-pointer"
            title="Central de Ajuda"
            aria-label="Central de Ajuda"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>

          {openMenu === 'help' && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-[#E2E8F0] shadow-xl p-4 space-y-3 z-50 text-[13px]">
              <div className="font-semibold text-[#0F172A] pb-2 border-b border-[#E2E8F0]">
                Central de Ajuda
              </div>
              <div className="space-y-2 text-[12px] text-[#64748B]">
                <div className="flex items-center justify-between">
                  <span>Busca global rápida</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] font-medium">
                    Ctrl + K
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span>Fechar painéis / janelas</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] font-medium">
                    Esc
                  </kbd>
                </div>
              </div>
              <p className="text-[12px] text-[#64748B] pt-1 border-t border-[#E2E8F0]">
                Suporte operacional Doctor Água 360 · Unidade São Luís–MA.
              </p>
            </div>
          )}
        </div>

        {/* Divisor vertical */}
        <div className="h-6 w-px bg-[#E2E8F0] mx-1 hidden sm:block" />

        {/* Avatar e Menu do Usuário */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('profile')}
            className="flex items-center gap-2 p-1 sm:px-2 sm:py-1 rounded-md hover:bg-[#F1F5F9] transition-colors text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-md bg-[#003B4F] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
              {currentUser ? currentUser.name.charAt(0) : 'DA'}
            </div>
            <div className="hidden lg:block">
              <div className="text-[13px] font-semibold text-[#0F172A] leading-tight">
                {currentUser?.name?.split(' ').slice(0, 2).join(' ') || 'Doctor Água'}
              </div>
              <div className="text-[11px] text-[#64748B] leading-tight">
                {currentUser?.role ? (RBAC_ROLE_LABELS[currentUser.role]?.split(' (')[0] || currentUser.role) : 'Administrador'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] hidden sm:block" />
          </button>

          {openMenu === 'profile' && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-[#E2E8F0] p-3 space-y-2.5 z-50 text-[13px]">
              <div className="px-2 py-1.5 border-b border-[#E2E8F0]">
                <div className="font-semibold text-[#0F172A]">{currentUser?.name}</div>
                <div className="text-[12px] text-[#64748B] truncate">{currentUser?.email}</div>
                <div className="text-[11px] text-[#006282] font-semibold mt-1.5 inline-flex items-center gap-1 bg-[#E6F4F8] px-2 py-0.5 rounded-md border border-[#B3DCE8]">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{currentUser?.role}</span>
                </div>
              </div>

              <div className="space-y-0.5">
                {hasPermission('administracao', 'canView') && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentModule('administracao');
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F8FAFC] text-[#0F172A] flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-medium">Usuários & Permissões</span>
                    <ShieldCheck className="w-4 h-4 text-[#006282]" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    renewSession();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F8FAFC] text-[#0F172A] flex items-center justify-between cursor-pointer"
                >
                  <span>Renovar Sessão (+8h)</span>
                  <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTechnicianMode(!technicianMode);
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F8FAFC] text-[#0F172A] flex items-center justify-between cursor-pointer"
                >
                  <span>{technicianMode ? 'Sair do Modo Técnico' : 'Modo App Técnico'}</span>
                  <Smartphone className="w-3.5 h-3.5 text-[#006282]" />
                </button>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] px-2 pb-1.5">
                  Trocar Perfil (Demo)
                </div>
                <div className="grid grid-cols-2 gap-1 px-1">
                  {(
                    [
                      'ADMIN',
                      'GERENTE',
                      'ATENDENTE_VENDEDOR',
                      'FINANCEIRO',
                      'ESTOQUISTA',
                      'TECNICO',
                      'CLIENTE',
                    ] as Role[]
                  ).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        quickLoginAs(r);
                        setOpenMenu(null);
                      }}
                      className={`text-[11px] px-2 py-1 rounded-md text-left truncate transition-colors cursor-pointer ${
                        currentUser?.role === r
                          ? 'bg-[#0F172A] text-white font-semibold'
                          : 'bg-[#F8FAFC] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`}
                    >
                      {r === 'ATENDENTE_VENDEDOR'
                        ? 'Vendedor'
                        : r.charAt(0) + r.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#FEF2F2] text-[#DC2626] font-semibold flex items-center justify-between cursor-pointer"
                >
                  <span>Sair do Sistema</span>
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
