import React, { useState } from 'react';
import { 
  Droplets, MapPin, Calendar, CheckCircle2, AlertTriangle, 
  Plus, ShieldCheck, Zap, Search, Clock, Tag, History, 
  Edit3, Trash2, Check, ArrowRight, Building2, User, RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSessionState } from '../../hooks/useSessionState';
import { Purifier, FilterStatus } from '../../types';
import { 
  determineFilterStatus, 
  formatDaysRemaining, 
  SAO_LUIS_DISTRICTS 
} from '../../utils/customerEquipmentUtils';

export const EquipmentsView: React.FC = () => {
  const { 
    purifiers, 
    deletePurifier, 
    setIsNewEquipmentModalOpen, 
    setEquipmentToEdit, 
    setIsNewOrderModalOpen,
    setPreselectedCustomerId,
    setPreselectedPurifierId,
    recordRefillReplacement,
    showToast,
    hasPermission
  } = useApp();

  const canCreateEquipment = hasPermission('equipamentos', 'canCreate');
  const canEditEquipment = hasPermission('equipamentos', 'canEdit');
  const canDeleteEquipment = hasPermission('equipamentos', 'canDelete');
  const canManageRefills = hasPermission('trocas_filtros', 'canEdit') || hasPermission('trocas_filtros', 'canCreate');
  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');

  const [searchTerm, setSearchTerm] = useSessionState<string>('da360_equip_search', '');
  const [selectedStatus, setSelectedStatus] = useSessionState<string>('da360_equip_status', 'TODOS');
  const [selectedBrand, setSelectedBrand] = useSessionState<string>('da360_equip_brand', 'TODOS');

  // History modal state
  const [historyModalPurifier, setHistoryModalPurifier] = useState<Purifier | null>(null);

  // Quick refill modal state
  const [quickRefillPurifier, setQuickRefillPurifier] = useState<Purifier | null>(null);
  const [refillDate, setRefillDate] = useState(new Date().toISOString().split('T')[0]);
  const [refillModel, setRefillModel] = useState('');
  const [technicianName, setTechnicianName] = useState('Carlos Eduardo Mendes');
  const [observations, setObservations] = useState('');

  // Status counters
  const totalCount = purifiers.length;
  const emDiaCount = purifiers.filter(p => p.filterStatus === 'EM_DIA').length;
  const alerta30Count = purifiers.filter(p => p.filterStatus === 'ALERTA_30_DIAS').length;
  const alerta15Count = purifiers.filter(p => p.filterStatus === 'ALERTA_15_DIAS').length;
  const alerta7Count = purifiers.filter(p => p.filterStatus === 'ALERTA_7_DIAS').length;
  const vencidosCount = purifiers.filter(p => p.filterStatus === 'VENCIDO').length;

  // Filtered equipments
  const filtered = purifiers.filter(p => {
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch = !term ||
      p.model.toLowerCase().includes(term) ||
      p.brand.toLowerCase().includes(term) ||
      p.serialNumber.toLowerCase().includes(term) ||
      p.customerName.toLowerCase().includes(term) ||
      (p.addressDistrict && p.addressDistrict.toLowerCase().includes(term));

    const matchesStatus = selectedStatus === 'TODOS' || p.filterStatus === selectedStatus;
    const matchesBrand = selectedBrand === 'TODOS' || p.brand.toLowerCase() === selectedBrand.toLowerCase();

    return matchesSearch && matchesStatus && matchesBrand;
  });

  const handleOpenNewModal = () => {
    setEquipmentToEdit(null);
    setIsNewEquipmentModalOpen(true);
  };

  const handleOpenEditModal = (purifier: Purifier) => {
    setEquipmentToEdit(purifier);
    setIsNewEquipmentModalOpen(true);
  };

  const handleDeleteConfirm = (purifier: Purifier) => {
    if (window.confirm(`Tem certeza que deseja remover o purificador ${purifier.brand} ${purifier.model} (Série: ${purifier.serialNumber})?`)) {
      deletePurifier(purifier.id);
    }
  };

  const handleOpenQuickRefill = (purifier: Purifier) => {
    setQuickRefillPurifier(purifier);
    setRefillModel(purifier.refillModel);
    setRefillDate(new Date().toISOString().split('T')[0]);
    setObservations('');
  };

  const handleConfirmQuickRefill = () => {
    if (!quickRefillPurifier) return;
    recordRefillReplacement(quickRefillPurifier.id, {
      refillModel: refillModel || quickRefillPurifier.refillModel,
      date: refillDate,
      technicianName,
      observations: observations || 'Substituição de refil periódica realizada com sucesso.',
    });
    setQuickRefillPurifier(null);
  };

  return (
    <div className="space-y-4">
      {/* Banner Superior */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#006282] font-semibold uppercase tracking-wider">
            <Droplets className="w-4 h-4 text-[#006282]" />
            Parque Instalado Doctor Água · São Luís–MA
          </div>
          <h1 className="da-title-main mt-1">
            Equipamentos e Purificadores Ativos
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Rastreamento individual por número de série, tensão 220V, endereço de instalação, refis compatíveis e cálculo automático de troca.
          </p>
        </div>

        {canCreateEquipment && (
          <button
            onClick={handleOpenNewModal}
            className="px-4 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg shadow-xs transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>+ Cadastrar Equipamento</span>
          </button>
        )}
      </div>

      {/* Indicadores de Status em Tempo Real */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          onClick={() => setSelectedStatus('TODOS')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'TODOS'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block">Total</span>
          <span className="text-xl font-black mt-0.5 block">{totalCount}</span>
          <span className="text-[10px] opacity-75">Equipamentos</span>
        </button>

        <button
          onClick={() => setSelectedStatus('EM_DIA')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'EM_DIA'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-emerald-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block text-emerald-600">Em Dia</span>
          <span className="text-xl font-black mt-0.5 block text-emerald-700">{emDiaCount}</span>
          <span className="text-[10px] text-slate-500">Filtragem OK</span>
        </button>

        <button
          onClick={() => setSelectedStatus('ALERTA_30_DIAS')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'ALERTA_30_DIAS'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-amber-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block text-amber-600">30 Dias</span>
          <span className="text-xl font-black mt-0.5 block text-amber-700">{alerta30Count}</span>
          <span className="text-[10px] text-slate-500">Próximos</span>
        </button>

        <button
          onClick={() => setSelectedStatus('ALERTA_15_DIAS')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'ALERTA_15_DIAS'
              ? 'bg-orange-600 text-white border-orange-600 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-orange-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block text-orange-600">15 Dias</span>
          <span className="text-xl font-black mt-0.5 block text-orange-700">{alerta15Count}</span>
          <span className="text-[10px] text-slate-500">Atenção</span>
        </button>

        <button
          onClick={() => setSelectedStatus('ALERTA_7_DIAS')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'ALERTA_7_DIAS'
              ? 'bg-rose-600 text-white border-rose-600 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-rose-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block text-rose-600">7 Dias</span>
          <span className="text-xl font-black mt-0.5 block text-rose-700">{alerta7Count}</span>
          <span className="text-[10px] text-slate-500">Urgência</span>
        </button>

        <button
          onClick={() => setSelectedStatus('VENCIDO')}
          className={`p-3.5 rounded-lg border text-left transition-all ${
            selectedStatus === 'VENCIDO'
              ? 'bg-rose-700 text-white border-rose-700 shadow-md'
              : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-rose-300'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block text-rose-700">Vencidos</span>
          <span className="text-xl font-black mt-0.5 block text-rose-700">{vencidosCount}</span>
          <span className="text-[10px] text-slate-500">Substituição Imediata</span>
        </button>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por número de série, marca, modelo, cliente ou bairro..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] transition-colors"
          />
        </div>

        <div>
          <select
            value={selectedBrand}
            onChange={e => setSelectedBrand(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
          >
            <option value="TODOS">Todas as Marcas (Everest, IBBL, Europa...)</option>
            <option value="Everest Soft">Everest Soft</option>
            <option value="IBBL">IBBL</option>
            <option value="Europa">Europa</option>
            <option value="Consul">Consul</option>
            <option value="Lorenzetti">Lorenzetti</option>
          </select>
        </div>
      </div>

      {/* Grid de Cards de Purificadores */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map(p => {
          const statusInfo = determineFilterStatus(p.nextReplacementDate);

          return (
            <div 
              key={p.id} 
              className="bg-white rounded-lg border border-[#DDE3EA] hover:border-[#006282] hover:shadow-lg transition-all p-5 flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header do Card */}
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <span className="da-tabular text-[10px] font-bold text-[#006282] uppercase tracking-wider">
                      {p.brand}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm group-hover:text-[#006282] transition-colors">
                      {p.model}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="da-tabular text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {p.serialNumber}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {p.voltage || '220V'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${statusInfo.badgeColor}`}>
                      {statusInfo.label}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatDaysRemaining(statusInfo.daysRemaining)}
                    </p>
                  </div>
                </div>

                {/* Cliente e Endereço de Instalação */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-100 space-y-1.5 text-xs">
                  <div className="text-slate-800 font-semibold flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#006282] shrink-0" />
                    <span className="truncate">{p.customerName}</span>
                  </div>

                  <div className="text-slate-600 text-[11px] flex items-center gap-1.5 pl-5">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {p.addressStreet || 'Endereço Principal'} — {p.addressDistrict || 'São Luís'}
                    </span>
                  </div>

                  {p.locationInProperty && (
                    <div className="text-slate-500 text-[10px] pl-5 italic">
                      Local: {p.locationInProperty}
                    </div>
                  )}
                </div>

                {/* Informações do Elemento Filtrante */}
                <div className="p-3 bg-[#E6F4F8]/40 rounded-lg border border-cyan-100 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-cyan-900 font-semibold">
                    <span className="truncate">Refil: {p.refillModel}</span>
                    <span className="text-[10px] font-normal text-[#006282] shrink-0">
                      Ciclo: {p.cycleMonths} meses
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-cyan-100/60">
                    <span>Última troca: <strong>{new Date(p.lastReplacementDate).toLocaleDateString('pt-BR')}</strong></span>
                    <span className="font-bold text-slate-900">
                      Próxima: {new Date(p.nextReplacementDate).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>

                {/* Refis compatíveis cadastrados */}
                {p.compatibleRefills && p.compatibleRefills.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                      Refis Homologados Compatíveis
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {p.compatibleRefills.map(ref => (
                        <span 
                          key={ref} 
                          className={`px-2 py-0.5 rounded text-[10px] ${
                            ref === p.refillModel 
                              ? 'bg-cyan-100 text-cyan-800 font-bold border border-[#B3DCE8]' 
                              : 'bg-slate-100 text-slate-600 border border-[#DDE3EA]'
                          }`}
                        >
                          {ref}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Botões de Ação do Card */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setHistoryModalPurifier(p)}
                    className="p-1.5 text-slate-500 hover:text-[#006282] rounded-lg hover:bg-[#E6F4F8] transition-colors"
                    title="Ver Histórico de Substituições"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  {canEditEquipment && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(p)}
                      className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
                      title="Editar Purificador"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}

                  {canDeleteEquipment && (
                    <button
                      type="button"
                      onClick={() => handleDeleteConfirm(p)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      title="Excluir Purificador"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {canManageRefills && (
                    <button
                      type="button"
                      onClick={() => handleOpenQuickRefill(p)}
                      className="px-2.5 py-1 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Troca Realizada</span>
                    </button>
                  )}

                  {canCreateOrder && (
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedCustomerId(p.customerId);
                        setPreselectedPurifierId(p.id);
                        setIsNewOrderModalOpen(true);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-[#006282] hover:bg-[#E6F4F8] rounded-lg transition-colors border border-[#B3DCE8]"
                    >
                      Abrir OS
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL DE HISTÓRICO DE TROCAS DO EQUIPAMENTO */}
      {historyModalPurifier && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-lg border border-[#DDE3EA] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Histórico de Trocas de Refis</h3>
                  <p className="text-[11px] text-slate-500 da-tabular">
                    {historyModalPurifier.brand} {historyModalPurifier.model} • SN: {historyModalPurifier.serialNumber}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setHistoryModalPurifier(null)} 
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Cliente Vinculado</span>
              <p className="font-semibold text-slate-800">{historyModalPurifier.customerName}</p>
              <p className="text-slate-500 text-[11px]">
                {historyModalPurifier.addressStreet} — {historyModalPurifier.addressDistrict}
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Registros de Substituição
              </h4>

              {(!historyModalPurifier.replacementHistory || historyModalPurifier.replacementHistory.length === 0) ? (
                <div className="p-6 text-center text-slate-400 text-xs bg-slate-50 rounded-lg">
                  Nenhum registro anterior catalogado. Apenas instalação inicial.
                </div>
              ) : (
                <div className="space-y-2">
                  {historyModalPurifier.replacementHistory.map(rec => (
                    <div key={rec.id} className="p-3 bg-white border border-[#DDE3EA] rounded-lg space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                          {new Date(rec.date).toLocaleDateString('pt-BR')}
                        </span>
                        {rec.workOrderCode && (
                          <span className="da-tabular text-[10px] text-[#006282] bg-[#E6F4F8] px-2 py-0.5 rounded font-bold">
                            {rec.workOrderCode}
                          </span>
                        )}
                      </div>

                      <div className="text-slate-700 font-medium">
                        Refil: <span className="text-cyan-800">{rec.refillModel}</span>
                      </div>

                      {rec.technicianName && (
                        <div className="text-[11px] text-slate-500">
                          Técnico: <strong>{rec.technicianName}</strong>
                        </div>
                      )}

                      {rec.observations && (
                        <div className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
                          "{rec.observations}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryModalPurifier(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK REFILL DIALOG */}
      {quickRefillPurifier && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-lg border border-[#DDE3EA] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Registrar Troca de Refil</h3>
                  <p className="text-[11px] text-slate-500">{quickRefillPurifier.brand} {quickRefillPurifier.model}</p>
                </div>
              </div>
              <button onClick={() => setQuickRefillPurifier(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Data da Troca Realizada</label>
                <input
                  type="date"
                  value={refillDate}
                  onChange={e => setRefillDate(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Modelo do Refil Instalado</label>
                <input
                  type="text"
                  value={refillModel}
                  onChange={e => setRefillModel(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Técnico Responsável</label>
                <select
                  value={technicianName}
                  onChange={e => setTechnicianName(e.target.value)}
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
                  value={observations}
                  onChange={e => setObservations(e.target.value)}
                  rows={2}
                  placeholder="Ex: Refil substituído com sucesso, teste de estanqueidade sem vazamentos."
                  className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="p-3 bg-[#E6F4F8]/60 rounded-lg border border-cyan-100 text-[11px] text-cyan-800">
              Ao confirmar, o sistema recalcula automaticamente a próxima substituição para daqui a <strong>{quickRefillPurifier.cycleMonths} meses</strong> e reclassifica o status para "EM DIA".
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuickRefillPurifier(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmQuickRefill}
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
