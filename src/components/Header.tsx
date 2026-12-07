import React, { useState } from 'react';
import { 
  Menu, 
  Search, 
  Plus, 
  Bell, 
  MapPin, 
  HelpCircle, 
  ChevronDown, 
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  ExternalLink,
  ShieldCheck,
  LogOut,
  RefreshCw,
  UserCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Role } from '../types';

interface HeaderProps {
  onToggleSidebar: () => void;
}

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
    setCurrentModule,
    currentUser,
    logout,
    renewSession,
    quickLoginAs,
    showToast
  } = useApp();

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const overdueFilters = filterReplacements.filter(f => f.status === 'VENCIDO');

  // Permissões de Leitura por Módulo
  const canViewCustomers = hasPermission('clientes', 'canView');
  const canViewOrders = hasPermission('ordens_servico', 'canView');
  const canViewEquipments = hasPermission('equipamentos', 'canView');
  const canViewStock = hasPermission('estoque', 'canView');

  // Resultados de Pesquisa Global Respeitando Rigorosamente o RBAC (Nenhum dado financeiro ou bloqueado vaza!)
  const query = searchQuery.trim().toLowerCase();
  const searchResults = React.useMemo(() => {
    if (query.length < 2) return null;

    const matchedCustomers = canViewCustomers ? customers.filter(c => 
      c.name.toLowerCase().includes(query) ||
      c.document.includes(query) ||
      c.phone.includes(query) ||
      c.district.toLowerCase().includes(query)
    ).slice(0, 3) : [];

    const matchedOrders = canViewOrders ? workOrders.filter(o => 
      o.code.toLowerCase().includes(query) ||
      o.customerName.toLowerCase().includes(query) ||
      o.district.toLowerCase().includes(query)
    ).slice(0, 3) : [];

    const matchedPurifiers = canViewEquipments ? purifiers.filter(p => 
      p.model.toLowerCase().includes(query) ||
      p.brand.toLowerCase().includes(query) ||
      p.serialNumber.toLowerCase().includes(query) ||
      p.customerName.toLowerCase().includes(query)
    ).slice(0, 3) : [];

    const matchedStock = canViewStock ? stock.filter(s => 
      !s.isDeleted && (
        s.name.toLowerCase().includes(query) ||
        s.sku.toLowerCase().includes(query)
      )
    ).slice(0, 3) : [];

    const totalMatches = matchedCustomers.length + matchedOrders.length + matchedPurifiers.length + matchedStock.length;

    return {
      customers: matchedCustomers,
      orders: matchedOrders,
      purifiers: matchedPurifiers,
      stock: matchedStock,
      totalMatches
    };
  }, [query, canViewCustomers, canViewOrders, canViewEquipments, canViewStock, customers, workOrders, purifiers, stock]);

  return (
    <header className="h-18 px-4 sm:px-6 bg-white border-b border-slate-200/80 sticky top-0 z-30 flex items-center justify-between gap-4 shadow-xs">
      {/* Zona 1: Toggle Mobile + Busca Ampla Estilo Referência com Proteção RBAC */}
      <div className="flex items-center gap-3 flex-1 max-w-xl relative">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          aria-label="Abrir menu lateral"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Input de Busca Amplo e Arredondado conforme referência */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cliente, OS, equipamento, refil..."
            className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50/90 border border-slate-200/90 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button 
              onClick={() => {
                setSearchQuery('');
                setIsSearchFocused(false);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              ✕
            </button>
          )}

          {/* Dropdown de Resultados da Busca com Bloqueio de Módulos Não Autorizados */}
          {isSearchFocused && searchResults && (
            <div 
              onMouseDown={(e) => e.preventDefault()} 
              className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 text-xs space-y-3 max-h-96 overflow-y-auto animate-in fade-in slide-in-from-top-1"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-900">Resultados da Pesquisa</span>
                <span className="text-[10px] text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded font-mono">
                  Perfil: {currentUser?.role}
                </span>
              </div>

              {searchResults.totalMatches === 0 ? (
                <div className="py-4 text-center text-slate-400 text-xs">
                  Nenhum registro encontrado nos seus módulos autorizados.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Clientes */}
                  {searchResults.customers.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 px-1">Clientes</span>
                      {searchResults.customers.map(c => (
                        <div
                          key={c.id}
                          onClick={() => {
                            setCurrentModule('clientes');
                            setIsSearchFocused(false);
                          }}
                          className="p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{c.name}</div>
                            <div className="text-[11px] text-slate-500">{c.district} · {c.phone}</div>
                          </div>
                          <span className="text-[10px] font-mono text-cyan-700">{c.code || 'Cliente'}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Ordens de Serviço */}
                  {searchResults.orders.length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <span className="text-[10px] uppercase font-bold text-slate-400 px-1">Ordens de Serviço</span>
                      {searchResults.orders.map(o => (
                        <div
                          key={o.id}
                          onClick={() => {
                            setCurrentModule('ordens_servico');
                            setIsSearchFocused(false);
                          }}
                          className="p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{o.code} — {o.customerName}</div>
                            <div className="text-[11px] text-slate-500">{o.district} · {o.type.replace(/_/g, ' ')}</div>
                          </div>
                          <span className="text-[10px] font-bold text-cyan-800 bg-cyan-50 px-1.5 py-0.5 rounded">
                            {o.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Equipamentos */}
                  {searchResults.purifiers.length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <span className="text-[10px] uppercase font-bold text-slate-400 px-1">Purificadores</span>
                      {searchResults.purifiers.map(p => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setCurrentModule('equipamentos');
                            setIsSearchFocused(false);
                          }}
                          className="p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{p.brand} {p.model}</div>
                            <div className="text-[11px] text-slate-500">Série: {p.serialNumber} · Cliente: {p.customerName}</div>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-600">{p.filterStatus}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Estoque */}
                  {searchResults.stock.length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <span className="text-[10px] uppercase font-bold text-slate-400 px-1">Estoque & Peças</span>
                      {searchResults.stock.map(s => (
                        <div
                          key={s.id}
                          onClick={() => {
                            setCurrentModule('estoque');
                            setIsSearchFocused(false);
                          }}
                          className="p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{s.name}</div>
                            <div className="text-[11px] text-slate-500">SKU: {s.sku}</div>
                          </div>
                          <span className="font-mono font-bold text-slate-800">{s.currentStock} un</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Zona 2: Localização São Luís + Ações e Perfil */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Badge da Cidade (Conforme Referência Visual) */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-slate-100/90 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200/80 text-xs font-semibold cursor-pointer">
          <MapPin className="w-3.5 h-3.5 text-cyan-600" />
          <span>São Luís – MA</span>
          <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
        </div>

        {/* Botão de Atalho WhatsApp DoctorBot */}
        <button
          onClick={() => setCurrentModule('ia_whatsapp')}
          className="p-2 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors relative"
          title="DoctorBot IA & WhatsApp"
        >
          <MessageSquare className="w-4 h-4 text-emerald-600" />
          <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5" />
        </button>

        {/* Notificações de Trocas e OS */}
        <div className="relative">
          <button
            onClick={() => setIsNotifOpen(!isNotifOpen)}
            className="p-2 text-slate-600 hover:text-cyan-700 hover:bg-slate-100 rounded-xl transition-colors relative"
            title="Notificações Operacionais"
          >
            <Bell className="w-4 h-4" />
            {overdueFilters.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-1.5" />
            )}
          </button>

          {/* Dropdown de Notificações */}
          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 space-y-3 z-50 text-xs animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="font-bold text-slate-900">Notificações Operacionais</span>
                <span className="text-[10px] text-cyan-600 font-medium">Doctor Água SLZ</span>
              </div>

              {overdueFilters.length > 0 ? (
                <div 
                  onClick={() => {
                    setCurrentModule('trocas_filtros');
                    setIsNotifOpen(false);
                  }}
                  className="p-2.5 bg-rose-50 border border-rose-100 rounded-xl cursor-pointer hover:bg-rose-100/60 transition-colors space-y-1"
                >
                  <div className="font-semibold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>{overdueFilters.length} Refis Vencidos em São Luís</span>
                  </div>
                  <p className="text-[11px] text-rose-700">
                    Clientes no Renascença e Calhau precisam de substituição urgente.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Todos os refis estão no prazo regular!</span>
                </div>
              )}

              <button
                onClick={() => {
                  setCurrentModule('ordens_servico');
                  setIsNotifOpen(false);
                }}
                className="w-full text-center text-cyan-700 font-semibold text-[11px] hover:underline pt-1"
              >
                Ver todas as Ordens de Serviço
              </button>
            </div>
          )}
        </div>

        {/* Ajuda / Documentação */}
        <button
          onClick={() => setCurrentModule('antigravity_export')}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
          title="Documentação e Schema PostgreSQL 16"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Perfil do Usuário Dinâmico com Badge de Cargo */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2.5 p-1.5 sm:px-3 sm:py-1.5 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-all text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              {currentUser ? currentUser.name.charAt(0) : 'DA'}
            </div>
            <div className="hidden sm:block">
              <div className="text-xs font-bold text-slate-800 leading-tight">
                {currentUser?.name || 'Doctor Água'}
              </div>
              <div className="text-[10px] text-cyan-700 font-semibold uppercase tracking-wider">
                {currentUser?.role.replace('_', ' ') || 'Administrador'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {/* Dropdown do Usuário e Sessão */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 space-y-2 z-50 text-xs animate-in fade-in slide-in-from-top-2">
              <div className="px-2 py-1.5 border-b border-slate-100">
                <div className="font-bold text-slate-900">{currentUser?.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{currentUser?.email}</div>
                <div className="text-[10px] text-cyan-700 font-semibold mt-1 inline-flex items-center gap-1 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Perfil: {currentUser?.role}</span>
                </div>
              </div>

              {/* Ações Rápidas de Navegação */}
              <div className="space-y-0.5 pt-1">
                {hasPermission('administracao', 'canView') && (
                  <button
                    onClick={() => {
                      setCurrentModule('administracao');
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 flex items-center justify-between"
                  >
                    <span className="font-medium">Gestão de Usuários & RBAC</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-600" />
                  </button>
                )}

                <button
                  onClick={() => {
                    renewSession();
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 flex items-center justify-between"
                >
                  <span>Renovar Sessão JWT (+8h)</span>
                  <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <button
                  onClick={() => {
                    setTechnicianMode(!technicianMode);
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 flex items-center justify-between"
                >
                  <span>{technicianMode ? 'Sair do Modo Técnico' : 'Simular Celular Técnico'}</span>
                  <Smartphone className="w-3.5 h-3.5 text-cyan-600" />
                </button>
              </div>

              {/* Seletor Rápido de Perfis (Demonstração dos 7 Perfis) */}
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
                  Trocar Perfil de Demonstração
                </div>
                <div className="grid grid-cols-2 gap-1 px-1">
                  {(['ADMIN', 'GERENTE', 'ATENDENTE_VENDEDOR', 'FINANCEIRO', 'ESTOQUISTA', 'TECNICO', 'CLIENTE'] as Role[]).map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        quickLoginAs(r);
                        setIsProfileMenuOpen(false);
                      }}
                      className={`text-[10px] px-2 py-1 rounded text-left truncate transition-colors ${
                        currentUser?.role === r 
                          ? 'bg-cyan-600 text-white font-bold' 
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {r === 'ATENDENTE_VENDEDOR' ? 'Vendedor' : r.charAt(0) + r.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Botão Sair */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  onClick={() => {
                    logout();
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-50 text-rose-700 font-bold flex items-center justify-between"
                >
                  <span>Sair do Sistema</span>
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
