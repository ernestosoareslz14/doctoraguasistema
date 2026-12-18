import React, { useState } from 'react';
import { X, CheckCircle2, Fuel, DollarSign, Calendar, Gauge } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface NewFuelingModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMotoId?: string;
}

export const NewFuelingModal: React.FC<NewFuelingModalProps> = ({
  isOpen,
  onClose,
  defaultMotoId
}) => {
  const { motorcycles, technicians, addFuelLog } = useApp();

  const [selectedMotoId, setSelectedMotoId] = useState(defaultMotoId || (motorcycles[0]?.id || ''));
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [odometerKm, setOdometerKm] = useState<number>(14820);
  const [liters, setLiters] = useState<number>(12.0);
  const [pricePerLiter, setPricePerLiter] = useState<number>(5.89);
  const [gasStation, setGasStation] = useState('Posto Shell Renascença (Av. Colares Moreira)');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (defaultMotoId) {
      setSelectedMotoId(defaultMotoId);
      const moto = motorcycles.find(m => m.id === defaultMotoId);
      if (moto) {
        setOdometerKm(moto.currentKm + 150);
      }
    } else if (motorcycles.length > 0) {
      setSelectedMotoId(motorcycles[0].id);
      setOdometerKm(motorcycles[0].currentKm + 150);
    }
  }, [defaultMotoId, isOpen, motorcycles]);

  if (!isOpen) return null;

  const currentMoto = motorcycles.find(m => m.id === selectedMotoId);
  const totalAmount = (liters * pricePerLiter) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMotoId || !currentMoto) {
      alert('Selecione uma motocicleta da frota.');
      return;
    }

    addFuelLog({
      motorcycleId: currentMoto.id,
      motorcyclePlate: currentMoto.plate,
      technicianId: currentMoto.assignedTechnicianId,
      technicianName: currentMoto.assignedTechnicianName,
      date,
      odometerKm: Number(odometerKm),
      liters: Number(liters),
      pricePerLiter: Number(pricePerLiter),
      totalAmount: Number(totalAmount),
      gasStation,
      receiptNumber,
      notes,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-lg w-full shadow-lg border border-[#DDE3EA] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-[#0e2238] text-white p-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                Registrar Abastecimento de Frota
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Controle de consumo, quilometragem e despesas de combustível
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
                if (m) setOdometerKm(m.currentKm + 100);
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

            {/* Odômetro KM */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-[#006282]" />
                <span>Odômetro no Momento (KM) *</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={odometerKm}
                onChange={e => setOdometerKm(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-slate-900 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {/* Litros */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                Litros Abastecidos *
              </label>
              <input
                type="number"
                required
                step="0.01"
                min={1}
                max={30}
                value={liters}
                onChange={e => setLiters(Number(e.target.value))}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>

            {/* Preço por Litro */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                Preço por Litro (R$) *
              </label>
              <input
                type="number"
                required
                step="0.01"
                min={3}
                max={12}
                value={pricePerLiter}
                onChange={e => setPricePerLiter(Number(e.target.value))}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>

            {/* Total Calculado */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                Total da Nota
              </label>
              <div className="w-full p-2 bg-emerald-50 border border-emerald-200 rounded-lg font-mono text-xs font-bold text-emerald-800">
                R$ {totalAmount.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Posto de Combustível */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Posto de Abastecimento em São Luís
            </label>
            <select
              value={gasStation}
              onChange={e => setGasStation(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-slate-900 font-medium"
            >
              <option value="Posto Shell Renascença (Av. Colares Moreira)">Posto Shell Renascença (Av. Colares Moreira)</option>
              <option value="Posto Ipiranga Calhau (Av. dos Holandeses)">Posto Ipiranga Calhau (Av. dos Holandeses)</option>
              <option value="Posto Petrobras Cohama (Av. Daniel de La Touche)">Posto Petrobras Cohama (Av. Daniel de La Touche)</option>
              <option value="Posto BR São Francisco (Av. Castelo Branco)">Posto BR São Francisco (Av. Castelo Branco)</option>
              <option value="Posto Ale Cohafuma (Av. Jerônimo de Albuquerque)">Posto Ale Cohafuma (Av. Jerônimo de Albuquerque)</option>
            </select>
          </div>

          {/* Número do Cupom Fiscal */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Número do Cupom / NFC-e (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: NFCe-84912"
              value={receiptNumber}
              onChange={e => setReceiptNumber(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs text-slate-800"
            />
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
              className="px-4 py-2 font-bold text-white bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 rounded-lg text-xs shadow-xs transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Registrar Abastecimento</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
