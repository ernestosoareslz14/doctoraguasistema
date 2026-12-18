import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  ClipboardList, 
  X, 
  MapPin, 
  Wrench, 
  Droplet, 
  Calendar, 
  Clock, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  PackageCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkOrderType, WorkOrderPriority, WorkOrderStatus, WorkOrderMaterialItem } from '../../types';
import { WORK_ORDER_TYPE_LABELS, getDefaultChecklistForType } from '../../utils/workOrderUtils';

const newOrderFormSchema = z.object({
  customerId: z.string().min(1, 'Selecione um cliente cadastrado'),
  addressId: z.string().optional(),
  purifierId: z.string().optional(),
  type: z.enum([
    'INSTALACAO_PURIFICADOR',
    'TROCA_REFIL',
    'MANUTENCAO_PREVENTIVA',
    'MANUTENCAO_CORRETIVA',
    'VISITA_TECNICA',
    'RETIRADA_EQUIPAMENTO',
    'INSTALACAO_NOVA',
    'HIGIENIZACAO_PREVENTIVA',
    'REPARO_VAZAMENTO',
    'TESTE_QUALIDADE_AGUA'
  ]),
  priority: z.enum(['BAIXA', 'NORMAL', 'ALTA', 'URGENTE']),
  status: z.enum(['ABERTA', 'AGENDADA']),
  scheduledDate: z.string().min(1, 'Informe a data do atendimento'),
  scheduledTimeWindow: z.string().min(1, 'Informe o turno ou faixa horária'),
  assignedTechId: z.string().min(1, 'Selecione o técnico de campo'),
  description: z.string().min(5, 'Descreva a necessidade do serviço (mínimo 5 caracteres)'),
  laborCost: z.number().min(0, 'Valor de mão de obra inválido'),
});

type NewOrderFormData = z.infer<typeof newOrderFormSchema>;

export const NewWorkOrderModal: React.FC = () => {
  const { 
    isNewOrderModalOpen, 
    setIsNewOrderModalOpen, 
    preselectedCustomerId,
    setPreselectedCustomerId,
    preselectedPurifierId,
    setPreselectedPurifierId,
    customers, 
    purifiers,
    technicians, 
    stock,
    addWorkOrder 
  } = useApp();

  const [selectedCustId, setSelectedCustId] = useState<string>('');
  const [selectedPurifierId, setSelectedPurifierId] = useState<string>('');
  const [selectedMaterials, setSelectedMaterials] = useState<{
    stockItemId: string;
    name: string;
    partCode?: string;
    quantity: number;
    unitPrice: number;
  }[]>([]);

  const [materialToAdd, setMaterialToAdd] = useState<string>('');
  const [materialQty, setMaterialQty] = useState<number>(1);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<NewOrderFormData>({
    resolver: zodResolver(newOrderFormSchema),
    defaultValues: {
      customerId: '',
      type: 'TROCA_REFIL',
      priority: 'NORMAL',
      status: 'AGENDADA',
      scheduledDate: new Date().toISOString().split('T')[0],
      scheduledTimeWindow: '09:00 - 11:30',
      assignedTechId: '',
      description: 'Substituição preventiva do elemento filtrante conforme ciclo recomendado.',
      laborCost: 150.00,
    }
  });

  const watchCustomerId = watch('customerId');
  const watchType = watch('type');
  const watchLaborCost = watch('laborCost') || 0;

  // Sincronizar cliente inicial quando modal abre
  useEffect(() => {
    if (isNewOrderModalOpen && customers.length > 0) {
      const initialCustId = preselectedCustomerId || customers[0].id;
      setSelectedCustId(initialCustId);
      setValue('customerId', initialCustId);
      if (technicians.length > 0) {
        setValue('assignedTechId', technicians[0].id);
      }
    } else if (!isNewOrderModalOpen && (preselectedCustomerId || preselectedPurifierId)) {
      setPreselectedCustomerId(null);
      setPreselectedPurifierId(null);
    }
  }, [isNewOrderModalOpen, customers, technicians, preselectedCustomerId, preselectedPurifierId, setValue]);

  // Atualizar lista de purificadores e endereços quando muda o cliente
  const currentCustomer = customers.find(c => c.id === (watchCustomerId || selectedCustId));
  const clientPurifiers = purifiers.filter(p => p.customerId === currentCustomer?.id);
  const clientAddresses = currentCustomer?.addresses && currentCustomer.addresses.length > 0
    ? currentCustomer.addresses
    : [{
        id: `addr-${currentCustomer?.id || 'default'}`,
        customerId: currentCustomer?.id || '',
        type: 'INSTALACAO' as const,
        street: currentCustomer?.street || 'Avenida dos Holandeses',
        number: currentCustomer?.number || 'S/N',
        district: currentCustomer?.district || 'Jardim Renascença',
        city: 'São Luís',
        state: 'MA',
        zipCode: currentCustomer?.zipCode || '65075-000',
        isPrimary: true
      }];

  useEffect(() => {
    if (clientPurifiers.length > 0) {
      const preferred = preselectedPurifierId && clientPurifiers.some(p => p.id === preselectedPurifierId)
        ? preselectedPurifierId
        : clientPurifiers[0].id;
      setSelectedPurifierId(preferred);
      setValue('purifierId', preferred);
    } else {
      setSelectedPurifierId('');
      setValue('purifierId', '');
    }

    if (clientAddresses.length > 0) {
      setValue('addressId', clientAddresses[0].id);
    }
  }, [currentCustomer?.id, preselectedPurifierId, setValue]);

  const handleAddMaterial = () => {
    if (!materialToAdd) return;
    const stockItem = stock.find(s => s.id === materialToAdd);
    if (!stockItem) return;

    // Verificar se já foi adicionado
    const existingIndex = selectedMaterials.findIndex(m => m.stockItemId === stockItem.id);
    if (existingIndex >= 0) {
      const updated = [...selectedMaterials];
      updated[existingIndex].quantity += materialQty;
      setSelectedMaterials(updated);
    } else {
      setSelectedMaterials(prev => [
        ...prev,
        {
          stockItemId: stockItem.id,
          name: stockItem.name,
          partCode: stockItem.sku,
          quantity: materialQty,
          unitPrice: stockItem.salePrice,
        }
      ]);
    }

    setMaterialToAdd('');
    setMaterialQty(1);
  };

  const handleRemoveMaterial = (index: number) => {
    setSelectedMaterials(prev => prev.filter((_, i) => i !== index));
  };

  const materialsTotal = selectedMaterials.reduce((acc, curr) => acc + (curr.quantity * curr.unitPrice), 0);
  const totalEstimatedAmount = (Number(watchLaborCost) || 0) + materialsTotal;

  if (!isNewOrderModalOpen) return null;

  const onSubmit = (data: NewOrderFormData) => {
    const cust = customers.find(c => c.id === data.customerId);
    const tech = technicians.find(t => t.id === data.assignedTechId);
    const pur = purifiers.find(p => p.id === data.purifierId);
    const addr = clientAddresses.find(a => a.id === data.addressId) || clientAddresses[0];

    const materialsUsedFormatted: WorkOrderMaterialItem[] = selectedMaterials.map((m, idx) => ({
      id: `mat-init-${Date.now()}-${idx}`,
      stockItemId: m.stockItemId,
      name: m.name,
      partCode: m.partCode,
      quantity: m.quantity,
      unitPrice: m.unitPrice,
      unitPriceCents: Math.round(m.unitPrice * 100),
      deductedFromStock: false,
    }));

    addWorkOrder({
      customerId: data.customerId,
      customerName: cust?.name || 'Cliente São Luís',
      customerPhone: cust?.phone || '(98) 99999-0000',
      district: addr?.district || cust?.district || 'São Luís',
      address: `${addr?.street || cust?.street || 'Av. Principal'}, ${addr?.number || cust?.number || 'S/N'}${addr?.complement ? ` - ${addr.complement}` : ''}`,
      addressId: data.addressId,
      purifierId: data.purifierId,
      purifierInfo: pur ? `${pur.brand} ${pur.model} (${pur.serialNumber})` : undefined,
      type: data.type,
      priority: data.priority as WorkOrderPriority,
      status: data.status as WorkOrderStatus,
      scheduledDate: data.scheduledDate,
      scheduledTimeWindow: data.scheduledTimeWindow,
      assignedTechId: data.assignedTechId,
      assignedTechName: tech?.name || 'Técnico Doctor Água',
      description: data.description,
      totalAmount: totalEstimatedAmount,
      materialsUsed: materialsUsedFormatted,
      checklist: getDefaultChecklistForType(data.type),
    });

    reset();
    setSelectedMaterials([]);
    setIsNewOrderModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-2xl w-full p-5 sm:p-6 shadow-lg border border-[#DDE3EA] space-y-4 my-8 max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-teal-500 text-white flex items-center justify-center shadow-md shadow-cyan-500/20">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Nova Ordem de Serviço (OS)</h3>
              <p className="text-xs text-slate-500">
                Abertura, agendamento de campo e vinculação técnica em São Luís–MA
              </p>
            </div>
          </div>
          <button 
            onClick={() => setIsNewOrderModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body with Scroll */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs overflow-y-auto pr-1 flex-1">
          {/* Seção 1: Cliente e Endereço */}
          <div className="bg-slate-50/80 p-3.5 rounded-lg border border-[#DDE3EA]/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#006282]" />
                1. Cliente e Local do Atendimento
              </span>
              {currentCustomer && (
                <span className="text-[11px] text-slate-500">
                  {currentCustomer.document} · Tel: {currentCustomer.phone}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Cliente *</label>
                <select
                  {...register('customerId')}
                  onChange={(e) => {
                    setValue('customerId', e.target.value);
                    setSelectedCustId(e.target.value);
                  }}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
                >
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.district})
                    </option>
                  ))}
                </select>
                {errors.customerId && <span className="text-rose-600 text-[10px] mt-0.5 block">{errors.customerId.message}</span>}
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Endereço de Atendimento *</label>
                <select
                  {...register('addressId')}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800"
                >
                  {clientAddresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.street}, {addr.number} ({addr.district}) {addr.isPrimary ? '— Principal' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Seção 2: Equipamento / Purificador */}
          <div className="bg-slate-50/80 p-3.5 rounded-lg border border-[#DDE3EA]/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <Droplet className="w-3.5 h-3.5 text-[#006282]" />
                2. Purificador / Equipamento Instalado
              </span>
              <span className="text-[11px] text-[#006282] font-medium">
                {clientPurifiers.length} cadastrado(s)
              </span>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Selecione o Purificador Vinculado</label>
              {clientPurifiers.length > 0 ? (
                <select
                  {...register('purifierId')}
                  onChange={(e) => {
                    setValue('purifierId', e.target.value);
                    setSelectedPurifierId(e.target.value);
                  }}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
                >
                  {clientPurifiers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.brand} {p.model} · S/N: {p.serialNumber} · Refil atual: {p.refillModel} (Status: {p.filterStatus})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>
                    Nenhum purificador cadastrado para este cliente. A OS será aberta sem vínculo de equipamento prévio ou para nova instalação.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Seção 3: Tipo de Serviço, Prioridade e Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Tipo de Serviço *</label>
              <select
                {...register('type')}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
              >
                <option value="INSTALACAO_PURIFICADOR">Instalação de Purificador</option>
                <option value="TROCA_REFIL">Troca de Filtros / Refis</option>
                <option value="MANUTENCAO_PREVENTIVA">Manutenção Preventiva</option>
                <option value="MANUTENCAO_CORRETIVA">Manutenção Corretiva</option>
                <option value="VISITA_TECNICA">Visita Técnica de Diagnóstico</option>
                <option value="RETIRADA_EQUIPAMENTO">Retirada de Equipamento</option>
                <option value="HIGIENIZACAO_PREVENTIVA">Higienização e Assepsia</option>
                <option value="REPARO_VAZAMENTO">Reparo de Vazamento</option>
                <option value="TESTE_QUALIDADE_AGUA">Teste de Qualidade da Água</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Prioridade *</label>
              <select
                {...register('priority')}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
              >
                <option value="BAIXA">Baixa</option>
                <option value="NORMAL">Normal</option>
                <option value="ALTA">Alta (Urgência Residencial)</option>
                <option value="URGENTE">Urgente (Hospital / Condomínio)</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Status Inicial *</label>
              <select
                {...register('status')}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
              >
                <option value="AGENDADA">Agendada (Em fila de rota)</option>
                <option value="ABERTA">Aberta (Pendente de triagem)</option>
              </select>
            </div>
          </div>

          {/* Seção 4: Agendamento e Técnico */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#006282]" />
                Data Prevista *
              </label>
              <input
                type="text"
                {...register('scheduledDate')}
                placeholder="Ex: Hoje ou 2026-03-12"
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800"
              />
              {errors.scheduledDate && <span className="text-rose-600 text-[10px]">{errors.scheduledDate.message}</span>}
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#006282]" />
                Turno / Faixa Horária *
              </label>
              <select
                {...register('scheduledTimeWindow')}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
              >
                <option value="08:30 - 10:30">Manhã 1 (08:30 - 10:30)</option>
                <option value="10:30 - 12:30">Manhã 2 (10:30 - 12:30)</option>
                <option value="14:00 - 16:00">Tarde 1 (14:00 - 16:00)</option>
                <option value="16:00 - 18:00">Tarde 2 (16:00 - 18:00)</option>
                <option value="Plantão Integral">Plantão Integral Emergencial</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1 flex items-center gap-1">
                <Wrench className="w-3 h-3 text-[#006282]" />
                Técnico Responsável *
              </label>
              <select
                {...register('assignedTechId')}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-medium"
              >
                {technicians.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.currentDistrict})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Seção 5: Materiais e Peças do Estoque */}
          <div className="bg-slate-50/80 p-3.5 rounded-lg border border-[#DDE3EA]/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5 text-[#006282]" />
                3. Peças e Insumos Previstos (Estoque Doctor Água)
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                Subtotal Peças: R$ {materialsTotal.toFixed(2)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={materialToAdd}
                onChange={(e) => setMaterialToAdd(e.target.value)}
                className="flex-1 p-2 bg-white border border-[#DDE3EA] rounded-lg text-slate-800 text-xs"
              >
                <option value="">Selecione refil, mangueira ou conexão do estoque...</option>
                {stock.filter(item => !item.isDeleted).map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name} — R$ {item.salePrice.toFixed(2)} (Saldo: {item.currentStock})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={materialQty}
                  onChange={(e) => setMaterialQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 p-2 bg-white border border-[#DDE3EA] rounded-lg text-center font-mono text-xs"
                  title="Quantidade"
                />
                <button
                  type="button"
                  onClick={handleAddMaterial}
                  disabled={!materialToAdd}
                  className="px-3 py-2 bg-[#006282] hover:bg-[#004E68] disabled:opacity-50 text-white font-semibold rounded-lg flex items-center gap-1 text-xs shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            </div>

            {/* Lista de Materiais Selecionados */}
            {selectedMaterials.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {selectedMaterials.map((m, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between p-2 bg-white rounded-lg border border-[#DDE3EA] text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-cyan-100 text-cyan-800 font-bold text-[10px] flex items-center justify-center">
                        {m.quantity}x
                      </span>
                      <div>
                        <span className="font-semibold text-slate-800">{m.name}</span>
                        {m.partCode && <span className="text-slate-400 text-[10px] ml-1">({m.partCode})</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-700 font-medium">
                        R$ {(m.quantity * m.unitPrice).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveMaterial(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Seção 6: Valores e Instruções */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Mão de Obra / Visita (R$) *</label>
              <input
                type="number"
                step="0.01"
                {...register('laborCost', { valueAsNumber: true })}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800 font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2 p-3 bg-[#E6F4F8]/60 rounded-lg border border-[#B3DCE8]/80 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-cyan-900 font-medium block">Valor Total Estimado da OS</span>
                <span className="text-xs text-slate-500">Mão de obra + Peças do estoque</span>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-lg text-cyan-800">
                  R$ {totalEstimatedAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Seção 7: Descrição e Checklist preview */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Instruções Técnicas e Descrição da Solicitação *
            </label>
            <textarea
              rows={2}
              {...register('description')}
              placeholder="Descreva detalhes de acesso, sintomas reportados pelo cliente ou testes necessários..."
              className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282] text-slate-800"
            />
            {errors.description && <span className="text-rose-600 text-[10px]">{errors.description.message}</span>}
          </div>

          {/* Aviso sobre Checklist Automático */}
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-[11px] text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Um checklist técnico padronizado com laudo TDS de entrada e saída será anexado automaticamente de acordo com o tipo: <strong>{WORK_ORDER_TYPE_LABELS[watchType]?.label || watchType}</strong>.
            </span>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={() => setIsNewOrderModalOpen(false)}
              className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg transition-all shadow-md shadow-cyan-600/20 flex items-center gap-2"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Gerar e Despachar OS</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
