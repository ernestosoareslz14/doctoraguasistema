import React, { useState } from 'react';
import { 
  Users, Plus, MapPin, Phone, Mail, Droplets, Calendar, 
  Building2, User, ChevronRight, Filter, CheckCircle2, 
  Search, ShieldCheck, Tag, ExternalLink, Edit, Trash2, 
  Clock, AlertTriangle, ArrowRight, FileText, Check, Sparkles, MessageCircle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSessionState } from '../../hooks/useSessionState';
import { Customer, Purifier } from '../../types';
import { 
  determineFilterStatus, 
  formatDaysRemaining,
  SAO_LUIS_DISTRICTS 
} from '../../utils/customerEquipmentUtils';

export const CustomersView: React.FC = () => {
  const { 
    customers, 
    purifiers, 
    deleteCustomer,
    setIsNewCustomerModalOpen, 
    setIsNewEquipmentModalOpen,
    setEquipmentToEdit,
    setPreselectedCustomerId,
    setIsNewOrderModalOpen,
    recordRefillReplacement,
    showToast,
    hasPermission
  } = useApp();

  const canCreateCustomer = hasPermission('clientes', 'canCreate');
  const canDeleteCustomer = hasPermission('clientes', 'canDelete');
  const canCreateEquipment = hasPermission('equipamentos', 'canCreate');
  const canEditEquipment = hasPermission('equipamentos', 'canEdit');
  const canManageRefills = hasPermission('trocas_filtros', 'canEdit') || hasPermission('trocas_filtros', 'canCreate');

  const [localSearch, setLocalSearch] = useSessionState<string>('da360_customers_search', '');
  const [selectedType, setSelectedType] = useSessionState<'TODOS' | 'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('da360_customers_type', 'TODOS');
  const [selectedDistrict, setSelectedDistrict] = useSessionState<string>('da360_customers_district', 'TODOS');
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [detailTab, setDetailTab] = useState<'enderecos' | 'purificadores' | 'contatos' | 'historico'>('purificadores');
  
  // Quick Refill Replacement Modal for a purifier
  const [replacementModalPurifier, setReplacementModalPurifier] = useState<Purifier | null>(null);
  const [quickRefillDate, setQuickRefillDate] = useState(new Date().toISOString().split('T')[0]);
  const [quickRefillModel, setQuickRefillModel] = useState('');
  const [quickRefillTech, setQuickRefillTech] = useState('Carlos Eduardo Mendes');
  const [quickRefillObs, setQuickRefillObs] = useState('');

  // Filtering
  const filteredCustomers = customers.filter(c => {
    const term = localSearch.toLowerCase().trim();
    const matchesSearch = !term || 
      c.name.toLowerCase().includes(term) ||
      c.document.includes(term) ||
      c.phone.includes(term) ||
      (c.tradeName && c.tradeName.toLowerCase().includes(term)) ||
      c.district.toLowerCase().includes(term) ||
      c.addresses?.some(a => a.district.toLowerCase().includes(term) || a.street.toLowerCase().includes(term));

    const matchesType = selectedType === 'TODOS' || c.type === selectedType;
    const matchesDistrict = selectedDistrict === 'TODOS' || 
      c.district === selectedDistrict || 
      c.addresses?.some(a => a.district === selectedDistrict);

    return matchesSearch && matchesType && matchesDistrict;
  });

  const getCustomerPurifiers = (customerId: string) => {
    return purifiers.filter(p => p.customerId === customerId);
  };

  const handleOpenAddPurifierForCustomer = (cust: Customer, _addressId?: string) => {
    setEquipmentToEdit(null);
    setPreselectedCustomerId(cust.id);
    setIsNewEquipmentModalOpen(true);
  };

  const handleOpenEditPurifier = (purifier: Purifier) => {
    setEquipmentToEdit(purifier);
    setIsNewEquipmentModalOpen(true);
  };

  const handleConfirmQuickReplacement = () => {
    if (!replacementModalPurifier) return;
    recordRefillReplacement(replacementModalPurifier.id, {
      refillModel: quickRefillModel || replacementModalPurifier.refillModel,
      date: quickRefillDate,
      technicianName: quickRefillTech,
      observations: quickRefillObs || 'Troca preventiva de refil realizada.',
    });
    setReplacementModalPurifier(null);
    showToast('Troca de refil registrada e próxima substituição recalculada!', 'success');
  };

  const handleDeleteCustomerConfirm = (cust: Customer) => {
    if (window.confirm(`Tem certeza que deseja excluir o cadastro de "${cust.name}"? Todos os purificadores vinculados também serão removidos.`)) {
      deleteCustomer(cust.id);
      if (detailCustomer?.id === cust.id) {
        setDetailCustomer(null);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#006282] font-semibold uppercase tracking-wider">
            <Users className="w-4 h-4 text-[#006282]" />
            Central de Clientes & Purificadores Instalados · São Luís–MA
          </div>
          <h1 className="da-title-main mt-1">
            Clientes, Contratos & Parque Instalado
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Cadastro completo de clientes (PF e PJ com validação de CPF/CNPJ), múltiplos endereços e histórico de trocas de refis.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {canCreateEquipment && (
            <button
              onClick={() => {
                setEquipmentToEdit(null);
                setIsNewEquipmentModalOpen(true);
              }}
              className="px-3.5 py-2 text-xs font-semibold text-cyan-800 bg-[#E6F4F8] hover:bg-cyan-100 rounded-lg border border-[#B3DCE8] shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Droplets className="w-3.5 h-3.5 text-[#006282]" />
              <span>+ Novo Purificador</span>
            </button>
          )}

          {canCreateCustomer && (
            <button
              onClick={() => setIsNewCustomerModalOpen(true)}
              className="px-4 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Cadastrar Cliente</span>
            </button>
          )}
        </div>
      </div>

      {/* Barra de Filtros e Busca Multi-Parâmetro */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={localSearch}
              onChange={e => setLocalSearch(e.target.value)}
              placeholder="Buscar por nome, CPF/CNPJ, telefone ou bairro em São Luís..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] transition-colors"
            />
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={selectedType}
              onChange={e => setSelectedType(e.target.value as any)}
              className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            >
              <option value="TODOS">Todos os Tipos (PF & PJ)</option>
              <option value="PESSOA_FISICA">Pessoa Física (Residencial)</option>
              <option value="PESSOA_JURIDICA">Pessoa Jurídica (Empresas)</option>
            </select>
          </div>

          {/* District Filter */}
          <div>
            <select
              value={selectedDistrict}
              onChange={e => setSelectedDistrict(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            >
              <option value="TODOS">Todos os Bairros de São Luís</option>
              {SAO_LUIS_DISTRICTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
          <span>
            Mostrando <strong className="text-slate-800">{filteredCustomers.length}</strong> de {customers.length} clientes cadastrados
          </span>
          <span className="text-[11px] text-slate-400">
            Validação ativa de dígitos verificadores (CPF/CNPJ) e múltiplos endereços
          </span>
        </div>
      </div>

      {/* Grid de Cards de Clientes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map(cust => {
          const custPurifiers = getCustomerPurifiers(cust.id);
          const hasVencidos = custPurifiers.some(p => p.filterStatus === 'VENCIDO');
          const hasAlertas = custPurifiers.some(p => p.filterStatus.startsWith('ALERTA_'));

          return (
            <div 
              key={cust.id} 
              className="bg-white rounded-lg border border-[#DDE3EA] hover:border-[#006282] hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header do Card */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      cust.type === 'PESSOA_JURIDICA' 
                        ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}>
                      {cust.type === 'PESSOA_JURIDICA' ? <Building2 className="w-5 h-5" /> : <User className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm group-hover:text-[#006282] transition-colors line-clamp-1">
                        {cust.name}
                      </h3>
                      {cust.tradeName && (
                        <p className="text-[11px] font-medium text-[#006282] line-clamp-1">
                          {cust.tradeName}
                        </p>
                      )}
                      <p className="da-tabular text-[11px] text-slate-500 mt-0.5">
                        {cust.document}
                      </p>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    cust.type === 'PESSOA_JURIDICA' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {cust.type === 'PESSOA_JURIDICA' ? 'PJ' : 'PF'}
                  </span>
                </div>

                {/* Localização e Contato */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-100 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-[#006282] shrink-0" />
                    <span className="truncate">
                      <strong>{cust.district}</strong> — {cust.street}, {cust.number}
                    </span>
                  </div>

                  {cust.addresses && cust.addresses.length > 1 && (
                    <div className="text-[10px] text-[#006282] font-semibold pl-5">
                      + {cust.addresses.length - 1} outro(s) endereço(s) cadastrado(s)
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-slate-700 pt-0.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="da-tabular">{cust.phone}</span>
                  </div>
                </div>

                {/* Status dos Purificadores */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-1.5">
                    <Droplets className="w-4 h-4 text-[#006282]" />
                    <span className="font-semibold text-slate-800">
                      {custPurifiers.length} Purificador(es)
                    </span>
                  </div>

                  {custPurifiers.length === 0 ? (
                    <span className="text-[10px] text-slate-400">Sem equipamentos</span>
                  ) : hasVencidos ? (
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                      Filtro Vencido!
                    </span>
                  ) : hasAlertas ? (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      Troca Próxima
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Em Dia ✓
                    </span>
                  )}
                </div>
              </div>

              {/* Botões de Ação do Card */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                {canDeleteCustomer ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomerConfirm(cust)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                    title="Excluir cliente"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  {canCreateEquipment && (
                    <button
                      type="button"
                      onClick={() => {
                        setEquipmentToEdit(null);
                        setIsNewEquipmentModalOpen(true);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-[#006282] hover:bg-[#E6F4F8] rounded-lg transition-colors border border-[#B3DCE8]"
                    >
                      + Purificador
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDetailCustomer(cust)}
                    className="px-3 py-1 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                  >
                    <span>Ficha Completa</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL DETALHADO DO CLIENTE (FICHA COMPLETA COM MULTI-ENDEREÇO E EQUIPAMENTOS) */}
      {detailCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full shadow-lg border border-[#DDE3EA] overflow-hidden flex flex-col max-h-[92vh]">
            {/* Header da Ficha */}
            <div className="p-6 bg-gradient-to-r from-slate-900 to-[#0e2238] text-white flex items-start justify-between">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center font-bold text-xl shrink-0 shadow-lg ${
                  detailCustomer.type === 'PESSOA_JURIDICA' ? 'bg-[#006282] text-white' : 'bg-teal-500 text-white'
                }`}>
                  {detailCustomer.type === 'PESSOA_JURIDICA' ? <Building2 className="w-6 h-6" /> : <User className="w-6 h-6" />}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="da-tabular text-xs text-cyan-300 font-semibold">{detailCustomer.code || detailCustomer.id}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white">
                      {detailCustomer.type === 'PESSOA_JURIDICA' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                    </span>
                    {detailCustomer.consentCommunication && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                        LGPD OK ✓
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold tracking-tight mt-1">{detailCustomer.name}</h2>
                  {detailCustomer.tradeName && (
                    <p className="text-xs text-cyan-200 font-medium">{detailCustomer.tradeName}</p>
                  )}
                  <p className="da-tabular text-xs text-slate-300 mt-0.5">
                    Documento: <strong>{detailCustomer.document}</strong> • WhatsApp: <strong>{detailCustomer.phone}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setDetailCustomer(null)}
                className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Navegação Interna da Ficha */}
            <div className="flex border-b border-[#DDE3EA] bg-slate-50 text-xs font-semibold px-6 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDetailTab('purificadores')}
                className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
                  detailTab === 'purificadores'
                    ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                Purificadores Instalados ({getCustomerPurifiers(detailCustomer.id).length})
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('enderecos')}
                className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
                  detailTab === 'enderecos'
                    ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                Endereços Registrados ({detailCustomer.addresses?.length || 1})
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('contatos')}
                className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
                  detailTab === 'contatos'
                    ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                Contatos ({detailCustomer.contacts?.length || 1})
              </button>
            </div>

            {/* Conteúdo das Abas da Ficha */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {/* ABA 1: PURIFICADORES INSTALADOS */}
              {detailTab === 'purificadores' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Purificadores Vinculados ao Cliente
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Cada purificador possui controle individual de refis, histórico e cálculo automático de troca.
                      </p>
                    </div>

                    {canCreateEquipment && (
                      <button
                        type="button"
                        onClick={() => handleOpenAddPurifierForCustomer(detailCustomer)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#006282] hover:bg-[#004E68] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Vincular Outro Purificador
                      </button>
                    )}
                  </div>

                  {getCustomerPurifiers(detailCustomer.id).length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 rounded-lg border border-dashed border-[#DDE3EA] space-y-3">
                      <Droplets className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-slate-600 font-medium text-xs">Nenhum purificador cadastrado ainda para este cliente.</p>
                      {canCreateEquipment && (
                        <button
                          onClick={() => handleOpenAddPurifierForCustomer(detailCustomer)}
                          className="px-4 py-2 bg-[#006282] text-white font-bold text-xs rounded-lg shadow-xs"
                        >
                          + Cadastrar Primeiro Purificador
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {getCustomerPurifiers(detailCustomer.id).map(pur => {
                        const statusInfo = determineFilterStatus(pur.nextReplacementDate);

                        return (
                          <div 
                            key={pur.id} 
                            className="p-4 rounded-lg border border-[#DDE3EA] bg-white hover:border-[#006282] transition-all shadow-xs space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                              <div>
                                <span className="da-tabular text-[10px] text-[#006282] font-bold uppercase">{pur.brand}</span>
                                <h4 className="font-bold text-slate-900 text-sm">{pur.model}</h4>
                                <p className="da-tabular text-[11px] text-slate-500">
                                  Nº Série: <strong>{pur.serialNumber}</strong> • Tensão: <strong>{pur.voltage}</strong> • Local: <strong>{pur.locationInProperty || 'Principal'}</strong>
                                </p>
                              </div>

                              <div className="text-right">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${statusInfo.badgeColor}`}>
                                  {statusInfo.label}
                                </span>
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  {formatDaysRemaining(statusInfo.daysRemaining)}
                                </p>
                              </div>
                            </div>

                            {/* Detalhes de Endereço & Refil */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-slate-50/70 rounded-lg text-xs">
                              <div>
                                <span className="text-slate-400 block text-[10px] uppercase font-bold">Endereço de Instalação</span>
                                <p className="font-medium text-slate-800 mt-0.5">
                                  {pur.addressStreet || detailCustomer.street}, {detailCustomer.number} — {pur.addressDistrict || detailCustomer.district}
                                </p>
                              </div>

                              <div>
                                <span className="text-slate-400 block text-[10px] uppercase font-bold">Refil Homologado & Ciclo</span>
                                <p className="font-semibold text-cyan-800 mt-0.5">
                                  {pur.refillModel} <span className="font-normal text-slate-500">({pur.cycleMonths} meses)</span>
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  Última troca: <strong>{new Date(pur.lastReplacementDate).toLocaleDateString('pt-BR')}</strong> • Próxima: <strong className="text-slate-900">{new Date(pur.nextReplacementDate).toLocaleDateString('pt-BR')}</strong>
                                </p>
                              </div>
                            </div>

                            {/* Refis compatíveis listados */}
                            {pur.compatibleRefills && pur.compatibleRefills.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span className="text-slate-400 font-semibold">Refis Compatíveis:</span>
                                {pur.compatibleRefills.map(ref => (
                                  <span key={ref} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-[#DDE3EA]">
                                    {ref}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Ações Rápidas do Purificador */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <span className="text-[10px] text-slate-400 da-tabular">
                                Histórico: {pur.replacementHistory?.length || 0} troca(s) registrada(s)
                              </span>

                              <div className="flex items-center gap-2">
                                {canManageRefills && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplacementModalPurifier(pur);
                                      setQuickRefillModel(pur.refillModel);
                                    }}
                                    className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs flex items-center gap-1"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Registrar Troca de Refil
                                  </button>
                                )}

                                {canEditEquipment && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditPurifier(pur)}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-[#DDE3EA]"
                                  >
                                    Editar
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ABA 2: MÚLTIPLOS ENDEREÇOS */}
              {detailTab === 'enderecos' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Endereços Cadastrados em São Luís
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        O cliente pode ter múltiplos locais: Matriz, Filial, Residência, etc.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {(detailCustomer.addresses || [
                      {
                        id: 'addr-default',
                        customerId: detailCustomer.id,
                        type: 'INSTALACAO',
                        street: detailCustomer.street,
                        number: detailCustomer.number,
                        complement: detailCustomer.complement,
                        district: detailCustomer.district,
                        city: detailCustomer.city,
                        state: detailCustomer.state,
                        zipCode: detailCustomer.zipCode,
                        referencePoint: detailCustomer.referencePoint,
                        isPrimary: true,
                      }
                    ]).map((addr, idx) => {
                      const purifiersAtThisAddress = purifiers.filter(p => p.customerId === detailCustomer.id && (p.addressId === addr.id || !p.addressId));

                      return (
                        <div key={addr.id} className="p-4 rounded-lg border border-[#DDE3EA] bg-white space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-cyan-100 text-cyan-800 font-bold text-xs flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <span className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                                {addr.type}
                              </span>
                              {addr.isPrimary && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  Endereço Principal
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleOpenAddPurifierForCustomer(detailCustomer, addr.id)}
                              className="text-xs font-bold text-[#006282] hover:text-cyan-800 flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Instalar Purificador Aqui
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-slate-400 block text-[10px] font-bold uppercase">Logradouro & Bairro</span>
                              <p className="font-semibold text-slate-800 mt-0.5">
                                {addr.street}, {addr.number} {addr.complement ? `· ${addr.complement}` : ''}
                              </p>
                              <p className="text-[#006282] font-medium">
                                Bairro: {addr.district} — São Luís/MA • CEP {addr.zipCode || '65000-000'}
                              </p>
                            </div>

                            {addr.referencePoint && (
                              <div>
                                <span className="text-slate-400 block text-[10px] font-bold uppercase">Ponto de Referência</span>
                                <p className="text-slate-700 mt-0.5 italic">{addr.referencePoint}</p>
                              </div>
                            )}
                          </div>

                          {/* Purificadores neste endereço */}
                          <div className="pt-2 border-t border-slate-100">
                            <div className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                              <Droplets className="w-3.5 h-3.5 text-[#006282]" />
                              Purificadores instalados neste local: {purifiersAtThisAddress.length}
                            </div>
                            {purifiersAtThisAddress.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-1.5">
                                {purifiersAtThisAddress.map(p => (
                                  <span key={p.id} className="px-2.5 py-1 rounded-lg bg-[#E6F4F8] border border-[#B3DCE8] text-cyan-900 text-[11px] font-medium flex items-center gap-1">
                                    <span>{p.brand} {p.model}</span>
                                    <span className="text-[10px] da-tabular text-slate-500">({p.serialNumber})</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ABA 3: CONTATOS VINCULADOS */}
              {detailTab === 'contatos' && (
                <div className="space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm">
                    Pessoas de Contato & Responsáveis
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(detailCustomer.contacts || [
                      {
                        id: 'cont-default',
                        customerId: detailCustomer.id,
                        type: 'WHATSAPP',
                        name: detailCustomer.name,
                        phone: detailCustomer.phone,
                        email: detailCustomer.email,
                        role: 'Titular do Contrato',
                        isPrimary: true,
                      }
                    ]).map(cont => (
                      <div key={cont.id} className="p-4 rounded-lg border border-[#DDE3EA] bg-white space-y-2">
                        <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#006282]">
                            {cont.type}
                          </span>
                          {cont.isPrimary && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Contato Principal
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="font-bold text-slate-900 text-xs">{cont.name}</p>
                          {cont.role && <p className="text-[11px] text-slate-500">{cont.role}</p>}
                        </div>

                        <div className="pt-1 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="da-tabular text-emerald-700 font-bold">{cont.phone}</span>
                            <a
                              href={`https://wa.me/55${cont.phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold flex items-center gap-1 transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" />
                              WhatsApp
                            </a>
                          </div>
                          {cont.email && <p className="text-slate-500 text-[11px]">{cont.email}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer da Ficha */}
            <div className="p-4 border-t border-[#DDE3EA] bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setDetailCustomer(null);
                  setIsNewOrderModalOpen(true);
                }}
                className="px-4 py-2 bg-[#006282] hover:bg-[#004E68] text-white font-bold text-xs rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Abrir OS para este Cliente
              </button>

              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg border border-[#DDE3EA] transition-colors"
              >
                Fechar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK REFILL REPLACEMENT MODAL */}
      {replacementModalPurifier && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-lg border border-[#DDE3EA] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Registrar Troca de Refil</h3>
                  <p className="text-[11px] text-slate-500">{replacementModalPurifier.brand} {replacementModalPurifier.model}</p>
                </div>
              </div>
              <button onClick={() => setReplacementModalPurifier(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Data da Troca Realizada</label>
                <input
                  type="date"
                  value={quickRefillDate}
                  onChange={e => setQuickRefillDate(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Modelo do Refil Instalado</label>
                <input
                  type="text"
                  value={quickRefillModel}
                  onChange={e => setQuickRefillModel(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Técnico Responsável</label>
                <select
                  value={quickRefillTech}
                  onChange={e => setQuickRefillTech(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                >
                  <option value="Carlos Eduardo Mendes">Carlos Eduardo Mendes</option>
                  <option value="Rafael Silva Barros">Rafael Silva Barros</option>
                  <option value="João Victor Maranhão">João Victor Maranhão</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Observações do Laudo Técnico</label>
                <textarea
                  value={quickRefillObs}
                  onChange={e => setQuickRefillObs(e.target.value)}
                  rows={2}
                  placeholder="Ex: Refil substituído com sucesso, teste de estanqueidade sem vazamentos."
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="p-3 bg-[#E6F4F8]/60 rounded-lg border border-cyan-100 text-[11px] text-cyan-800">
              Ao confirmar, o sistema recalcula automaticamente a próxima substituição para daqui a <strong>{replacementModalPurifier.cycleMonths} meses</strong> e reclassifica o status para "EM DIA".
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReplacementModalPurifier(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmQuickReplacement}
                className="px-4 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs"
              >
                Confirmar Substituição
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
