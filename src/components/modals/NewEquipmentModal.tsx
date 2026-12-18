import React, { useState, useEffect } from 'react';
import { 
  Droplets, X, Calendar, MapPin, Building2, 
  Clock, ShieldCheck, AlertCircle, Sparkles, Tag, Check
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { 
  PURIFIER_CATALOG, 
  calculateNextReplacementDate, 
  determineFilterStatus,
  formatDaysRemaining 
} from '../../utils/customerEquipmentUtils';

export const NewEquipmentModal: React.FC = () => {
  const { 
    isNewEquipmentModalOpen, 
    setIsNewEquipmentModalOpen, 
    equipmentToEdit, 
    setEquipmentToEdit, 
    preselectedCustomerId,
    setPreselectedCustomerId,
    customers, 
    addPurifier, 
    updatePurifier 
  } = useApp();

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [brand, setBrand] = useState('Everest Soft');
  const [model, setModel] = useState('Soft Star Refrigerado');
  const [serialNumber, setSerialNumber] = useState('');
  const [installationDate, setInstallationDate] = useState(new Date().toISOString().split('T')[0]);
  const [locationInProperty, setLocationInProperty] = useState('Cozinha Principal');
  const [voltage, setVoltage] = useState<'110V' | '220V' | 'Bivolt' | 'BIVOLT'>('220V');
  const [cycleMonths, setCycleMonths] = useState<number>(6);
  const [lastReplacementDate, setLastReplacementDate] = useState(new Date().toISOString().split('T')[0]);
  const [refillModel, setRefillModel] = useState('Refil 2 em 1 Original Everest');
  const [customCompatibleRefills, setCustomCompatibleRefills] = useState<string[]>([]);
  const [newRefillInput, setNewRefillInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected customer object and their addresses
  const selectedCustomer = customers.find(c => c.id === selectedCustomerId) || customers[0];

  // Sync state on open or edit
  useEffect(() => {
    if (equipmentToEdit) {
      setSelectedCustomerId(equipmentToEdit.customerId);
      setSelectedAddressId(equipmentToEdit.addressId || '');
      setBrand(equipmentToEdit.brand);
      setModel(equipmentToEdit.model);
      setSerialNumber(equipmentToEdit.serialNumber);
      setInstallationDate(equipmentToEdit.installationDate);
      setLocationInProperty(equipmentToEdit.locationInProperty || 'Cozinha Principal');
      setVoltage(equipmentToEdit.voltage || '220V');
      setCycleMonths(equipmentToEdit.cycleMonths || 6);
      setLastReplacementDate(equipmentToEdit.lastReplacementDate);
      setRefillModel(equipmentToEdit.refillModel);
      setCustomCompatibleRefills(equipmentToEdit.compatibleRefills || []);
    } else {
      const targetCustomerId = preselectedCustomerId || (customers.length > 0 ? customers[0].id : '');
      if (targetCustomerId) {
        setSelectedCustomerId(targetCustomerId);
        const targetCust = customers.find(c => c.id === targetCustomerId);
        const firstAddr = targetCust?.addresses?.[0]?.id || '';
        setSelectedAddressId(firstAddr);
      }
      if (!isNewEquipmentModalOpen && preselectedCustomerId) {
        setPreselectedCustomerId(null);
      }
      setSerialNumber(`SN-${Math.floor(100000 + Math.random() * 900000)}`);
      // Default to Everest Soft catalog
      const cat = PURIFIER_CATALOG[0];
      if (cat) {
        setBrand(cat.brand);
        setModel(cat.model);
        setCycleMonths(cat.defaultCycleMonths);
        setCustomCompatibleRefills(cat.compatibleRefills);
        setRefillModel(cat.compatibleRefills[0]);
      }
    }
  }, [equipmentToEdit, isNewEquipmentModalOpen, customers, preselectedCustomerId]);

  // When customer changes, update address options
  useEffect(() => {
    if (selectedCustomer && selectedCustomer.addresses && selectedCustomer.addresses.length > 0) {
      if (!selectedCustomer.addresses.some(a => a.id === selectedAddressId)) {
        setSelectedAddressId(selectedCustomer.addresses[0].id);
      }
    } else {
      setSelectedAddressId('');
    }
  }, [selectedCustomerId, selectedCustomer]);

  if (!isNewEquipmentModalOpen) return null;

  // Real-time automatic calculation of next replacement date and status
  const nextDatePreview = calculateNextReplacementDate(lastReplacementDate, cycleMonths);
  const statusInfoPreview = determineFilterStatus(nextDatePreview);

  const handleBrandChange = (newBrand: string) => {
    setBrand(newBrand);
    const catalogMatch = PURIFIER_CATALOG.find(c => c.brand === newBrand);
    if (catalogMatch) {
      setModel(catalogMatch.model);
      setCycleMonths(catalogMatch.defaultCycleMonths);
      setCustomCompatibleRefills(catalogMatch.compatibleRefills);
      setRefillModel(catalogMatch.compatibleRefills[0]);
    }
  };

  const handleModelChange = (newModel: string) => {
    setModel(newModel);
    const catalogMatch = PURIFIER_CATALOG.find(c => c.model === newModel);
    if (catalogMatch) {
      setBrand(catalogMatch.brand);
      setCycleMonths(catalogMatch.defaultCycleMonths);
      setCustomCompatibleRefills(catalogMatch.compatibleRefills);
      setRefillModel(catalogMatch.compatibleRefills[0]);
    }
  };

  const handleAddCustomRefill = () => {
    if (newRefillInput.trim() && !customCompatibleRefills.includes(newRefillInput.trim())) {
      setCustomCompatibleRefills(prev => [...prev, newRefillInput.trim()]);
      setRefillModel(newRefillInput.trim());
      setNewRefillInput('');
    }
  };

  const handleClose = () => {
    setEquipmentToEdit(null);
    setIsNewEquipmentModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedCustomerId) {
      setErrorMsg('Selecione um cliente para vincular o purificador.');
      return;
    }

    if (!serialNumber.trim()) {
      setErrorMsg('Informe o número de série do purificador.');
      return;
    }

    const chosenAddress = selectedCustomer?.addresses?.find(a => a.id === selectedAddressId);

    const payload = {
      customerId: selectedCustomerId,
      customerName: selectedCustomer ? selectedCustomer.name : 'Cliente Doctor Água',
      addressId: selectedAddressId || undefined,
      addressDistrict: chosenAddress?.district || selectedCustomer?.district || 'São Luís',
      addressStreet: chosenAddress ? `${chosenAddress.street}, ${chosenAddress.number}` : selectedCustomer?.street,
      brand,
      model,
      serialNumber: serialNumber.trim(),
      installationDate,
      locationInProperty,
      voltage,
      cycleMonths,
      lastReplacementDate,
      refillModel,
      compatibleRefills: customCompatibleRefills.length > 0 ? customCompatibleRefills : [refillModel],
    };

    if (equipmentToEdit) {
      updatePurifier(equipmentToEdit.id, payload);
    } else {
      addPurifier(payload);
    }

    handleClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-xl w-full shadow-lg border border-[#DDE3EA] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-cyan-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-cyan-600/20">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                {equipmentToEdit ? 'Editar Purificador' : 'Cadastrar Purificador / Equipamento'}
              </h3>
              <p className="text-xs text-slate-500">
                Vínculo ao cliente, controle de refis compatíveis e cálculo automático de troca
              </p>
            </div>
          </div>
          <button 
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Seção 1: Cliente e Endereço de Instalação */}
          <div className="p-3.5 rounded-lg border border-[#DDE3EA] bg-slate-50/50 space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
              <Building2 className="w-4 h-4 text-[#006282]" />
              <span>Cliente & Local de Instalação</span>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Cliente Vinculado *</label>
              <select
                value={selectedCustomerId}
                onChange={e => setSelectedCustomerId(e.target.value)}
                className="w-full p-2.5 bg-white border border-[#DDE3EA] rounded-lg text-xs font-medium text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                required
              >
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.document} ({c.type === 'PESSOA_JURIDICA' ? 'PJ' : 'PF'})
                  </option>
                ))}
              </select>
            </div>

            {/* Endereço específico do cliente */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Endereço de Instalação do Cliente *
              </label>
              {selectedCustomer && selectedCustomer.addresses && selectedCustomer.addresses.length > 0 ? (
                <select
                  value={selectedAddressId}
                  onChange={e => setSelectedAddressId(e.target.value)}
                  className="w-full p-2.5 bg-white border border-[#DDE3EA] rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                  required
                >
                  {selectedCustomer.addresses.map(addr => (
                    <option key={addr.id} value={addr.id}>
                      [{addr.type}] {addr.street}, {addr.number} {addr.complement ? `- ${addr.complement}` : ''} — Bairro {addr.district}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="p-2.5 bg-white border border-[#DDE3EA] rounded-lg text-slate-600 text-xs">
                  {selectedCustomer?.street ? `${selectedCustomer.street}, ${selectedCustomer.number} — ${selectedCustomer.district}` : 'Endereço padrão de São Luís'}
                </div>
              )}
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Cômodo / Ponto no Imóvel</label>
              <input
                type="text"
                value={locationInProperty}
                onChange={e => setLocationInProperty(e.target.value)}
                placeholder="Ex: Recepção 1º Andar, Copa Corporativa, Cozinha Gourmet"
                className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Seção 2: Dados do Equipamento & Catálogo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Marca *</label>
              <select
                value={brand}
                onChange={e => handleBrandChange(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-900"
              >
                <option value="Everest Soft">Everest Soft</option>
                <option value="IBBL">IBBL</option>
                <option value="Europa">Europa</option>
                <option value="Consul">Consul</option>
                <option value="Lorenzetti">Lorenzetti</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Modelo *</label>
              <input
                type="text"
                value={model}
                onChange={e => handleModelChange(e.target.value)}
                placeholder="Ex: Soft Star Refrigerado"
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-900"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Número de Série *</label>
              <input
                type="text"
                value={serialNumber}
                onChange={e => setSerialNumber(e.target.value)}
                placeholder="EVR-STAR-10293"
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs text-slate-900"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Tensão Elétrica</label>
              <select
                value={voltage}
                onChange={e => setVoltage(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-900"
              >
                <option value="220V">220V (Padrão São Luís)</option>
                <option value="110V">110V</option>
                <option value="BIVOLT">Bivolt Automático</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Data de Instalação</label>
              <input
                type="date"
                value={installationDate}
                onChange={e => setInstallationDate(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Seção 3: Refis Compatíveis & Modelo Atual */}
          <div className="p-3.5 rounded-lg border border-[#DDE3EA] bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#006282]" />
                Refil Atualmente Instalado *
              </label>
              <span className="text-[10px] text-slate-400">Catálogo de Refis Homologados</span>
            </div>

            <div className="space-y-1.5">
              {customCompatibleRefills.map(ref => (
                <label 
                  key={ref} 
                  className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all ${
                    refillModel === ref 
                      ? 'bg-[#E6F4F8] border-cyan-400 text-cyan-900 font-semibold shadow-xs' 
                      : 'bg-white border-[#DDE3EA] text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="refillModelSelect"
                      checked={refillModel === ref}
                      onChange={() => setRefillModel(ref)}
                      className="text-[#006282] focus:ring-[#006282]"
                    />
                    <span>{ref}</span>
                  </div>
                  {refillModel === ref && <Check className="w-4 h-4 text-[#006282]" />}
                </label>
              ))}
            </div>

            {/* Adicionar refil compatível customizado */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newRefillInput}
                onChange={e => setNewRefillInput(e.target.value)}
                placeholder="+ Cadastrar outro refil compatível..."
                className="flex-1 p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomRefill}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 rounded-lg font-semibold text-slate-700 text-xs transition-colors"
              >
                Adicionar
              </button>
            </div>
          </div>

          {/* Seção 4: Regra de Troca & Cálculo Automático */}
          <div className="p-4 rounded-lg border border-[#B3DCE8] bg-gradient-to-br from-cyan-50/50 to-teal-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#006282]" />
                <h4 className="font-bold text-slate-900 text-xs">Controle Automático da Próxima Troca</h4>
              </div>
              <span className="text-[10px] font-semibold text-[#006282] bg-cyan-100/70 px-2 py-0.5 rounded-full">
                Cálculo em Tempo Real
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Data da Última Troca / Instalação *</label>
                <input
                  type="date"
                  value={lastReplacementDate}
                  onChange={e => setLastReplacementDate(e.target.value)}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Periodicidade Configurável *</label>
                <select
                  value={cycleMonths}
                  onChange={e => setCycleMonths(Number(e.target.value))}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value={6}>6 Meses (Padrão Comercial / Alta Demanda)</option>
                  <option value={9}>9 Meses (Everest Soft / Uso Moderado)</option>
                  <option value={12}>12 Meses (Residencial Baixo Consumo)</option>
                </select>
              </div>
            </div>

            {/* Live Calculation Preview Banner */}
            <div className="p-3 rounded-lg bg-white border border-[#DDE3EA] shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Próxima Substituição Prevista</p>
                <p className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-4 h-4 text-[#006282]" />
                  {new Date(nextDatePreview).toLocaleDateString('pt-BR')}
                </p>
              </div>

              <div className="text-right">
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${statusInfoPreview.badgeColor}`}>
                  {statusInfoPreview.label}
                </span>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {formatDaysRemaining(statusInfoPreview.daysRemaining)}
                </p>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#DDE3EA]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg transition-all shadow-md shadow-cyan-600/20 flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {equipmentToEdit ? 'Salvar Alterações' : 'Salvar Equipamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
