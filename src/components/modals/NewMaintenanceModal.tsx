import React, { useState } from 'react';
import { X, CheckCircle2, Wrench, Calendar, Gauge, DollarSign, Building } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MaintenanceType } from '../../types';

interface NewMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMotoId?: string;
}

export const NewMaintenanceModal: React.FC<NewMaintenanceModalProps> = ({
  isOpen,
  onClose,
  defaultMotoId
}) => {
  const { motorcycles, addMaintenanceLog } = useApp();

  const [selectedMotoId, setSelectedMotoId] = useState(defaultMotoId || (motorcycles[0]?.id || ''));
  const [type, setType] = useState<MaintenanceType>('TROCA_OLEO');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [odometerKm, setOdometerKm] = useState<number>(14820);
  const [description, setDescription] = useState('Troca de óleo semissintético 10W-30 + anel do bujão e lubrificação da corrente');
  const [cost, setCost] = useState<number>(65.00);
  const [workshop, setWorkshop] = useState('Oficina Moto Peças Renascença');
  const [isCompleted, setIsCompleted] = useState<boolean>(true);
  const [nextScheduledKm, setNextScheduledKm] = useState<number>(15820);

  React.useEffect(() => {
    if (defaultMotoId) {
      setSelectedMotoId(defaultMotoId);
      const m = motorcycles.find(moto => moto.id === defaultMotoId);
      if (m) {
        setOdometerKm(m.currentKm);
        setNextScheduledKm(m.currentKm + 1000);
      }
    } else if (motorcycles.length > 0) {
      setSelectedMotoId(motorcycles[0].id);
      setOdometerKm(motorcycles[0].currentKm);
      setNextScheduledKm(motorcycles[0].currentKm + 1000);
    }
  }, [defaultMotoId, isOpen, motorcycles]);

  if (!isOpen) return null;

  const currentMoto = motorcycles.find(m => m.id === selectedMotoId);

  const handleTypeChange = (newType: MaintenanceType) => {
    setType(newType);
    if (newType === 'TROCA_OLEO') {
      setDescription('Troca de óleo semissintético Mobil Super Moto 10W-30 + arruela de vedação e checagem de nível');
      setCost(55.00);
      setNextScheduledKm(odometerKm + 1000);
    } else if (newType === 'PREVENTIVA') {
      setDescription('Ajuste de folga da corrente de transmissão, regulagem de freios, lubrificação de cabos e reaperto do baú');
      setCost(90.00);
      setNextScheduledKm(odometerKm + 4000);
    } else if (newType === 'CORRETIVA') {
      setDescription('Substituição de peça por desgaste: pastilha de freio dianteira Cobreq + fluido de freio DOT 4');
      setCost(140.00);
    } else if (newType === 'PNEU') {
      setDescription('Substituição de pneu traseiro Pirelli City Dragon 90/90-18 e câmara de ar reforçada');
      setCost(280.00);
      setNextScheduledKm(odometerKm + 25000);
    } else if (newType === 'REVISAO_GERAL') {
      setDescription('Revisão geral periódica da montadora: suspensão, vela, limpeza TBI, caixa de direção e elétrica');
      setCost(320.00);
      setNextScheduledKm(odometerKm + 6000);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMotoId || !currentMoto) {
      alert('Selecione uma motocicleta da frota.');
      return;
    }

    addMaintenanceLog({
      motorcycleId: currentMoto.id,
      motorcyclePlate: currentMoto.plate,
      type,
      date,
      odometerKm: Number(odometerKm),
      description,
      cost: Number(cost),
      workshop,
      isCompleted,
      nextScheduledKm: nextScheduledKm ? Number(nextScheduledKm) : undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-lg w-full shadow-lg border border-[#DDE3EA] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-[#0e2238] text-white p-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#006282]/30 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                Registrar Manutenção ou Troca de Óleo
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Controle preventivo e corretivo da frota de motocicletas em São Luís
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {/* Motocicleta */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Motocicleta da Frota *
            </label>
            <select
              required
              value={selectedMotoId}
              onChange={e => {
                const id = e.target.value;
                setSelectedMotoId(id);
                const m = motorcycles.find(moto => moto.id === id);
                if (m) {
                  setOdometerKm(m.currentKm);
                  setNextScheduledKm(m.currentKm + 1000);
                }
              }}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-semibold text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            >
              {motorcycles.map(m => (
                <option key={m.id} value={m.id}>
                  {m.plate} — {m.model} ({m.assignedTechnicianName || 'Reserva'}) · {m.currentKm} km
                </option>
              ))}
            </select>
          </div>

          {/* Tipo de Manutenção */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Tipo de Serviço Realizado *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'TROCA_OLEO', label: 'Troca de Óleo' },
                { id: 'PREVENTIVA', label: 'Preventiva / Relação' },
                { id: 'CORRETIVA', label: 'Corretiva / Reparo' },
                { id: 'PNEU', label: 'Pneu & Freios' },
                { id: 'REVISAO_GERAL', label: 'Revisão Geral' },
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTypeChange(t.id as MaintenanceType)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    type === t.id
                      ? 'bg-[#E6F4F8] border-[#006282] text-cyan-800 shadow-xs'
                      : 'bg-white border-[#DDE3EA] text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Data */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#006282]" />
                <span>Data</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-slate-900 font-medium"
              />
            </div>

            {/* KM no momento */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-[#006282]" />
                <span>Odômetro na Manutenção (KM)</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={odometerKm}
                onChange={e => {
                  const val = Number(e.target.value);
                  setOdometerKm(val);
                  if (type === 'TROCA_OLEO') setNextScheduledKm(val + 1000);
                }}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-slate-900 font-bold"
              />
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Descrição das Peças e Serviços *
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Custo Total */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                <span>Custo Total (R$) *</span>
              </label>
              <input
                type="number"
                required
                step="0.01"
                min={0}
                value={cost}
                onChange={e => setCost(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-bold text-slate-900"
              />
            </div>

            {/* Próxima Revisão Programada KM */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Próxima Revisão (KM)
              </label>
              <input
                type="number"
                min={0}
                value={nextScheduledKm}
                onChange={e => setNextScheduledKm(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>
          </div>

          {/* Oficina Credenciada */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 flex items-center gap-1">
              <Building className="w-3.5 h-3.5 text-[#006282]" />
              <span>Oficina ou Concessionária em São Luís</span>
            </label>
            <select
              value={workshop}
              onChange={e => setWorkshop(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-slate-900 font-medium"
            >
              <option value="Oficina Moto Peças Renascença">Oficina Moto Peças Renascença</option>
              <option value="Concessionária Honda Alvorada São Luís">Concessionária Honda Alvorada São Luís</option>
              <option value="Yamaha MotoStar Cohama">Yamaha MotoStar Cohama</option>
              <option value="Centro Automotivo & Motos Calhau">Centro Automotivo & Motos Calhau</option>
              <option value="Oficina Central São Luís">Oficina Central São Luís</option>
            </select>
          </div>

          {/* Status Conclusão */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isCompletedCheck"
              checked={isCompleted}
              onChange={e => setIsCompleted(e.target.checked)}
              className="w-4 h-4 text-[#006282] rounded-md border-slate-300 focus:ring-[#006282]"
            />
            <label htmlFor="isCompletedCheck" className="font-semibold text-slate-800 cursor-pointer">
              Serviço concluído e veículo liberado para operação em campo
            </label>
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition-colors"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="px-4 py-2 font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg text-xs shadow-xs transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Registrar Manutenção</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
