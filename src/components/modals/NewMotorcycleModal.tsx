import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle, ShieldCheck, Car } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Motorcycle } from '../../types';

interface NewMotorcycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  motoToEdit?: Motorcycle | null;
}

export const NewMotorcycleModal: React.FC<NewMotorcycleModalProps> = ({
  isOpen,
  onClose,
  motoToEdit
}) => {
  const { technicians, addMotorcycle, updateMotorcycle } = useApp();

  const [plate, setPlate] = useState('');
  const [model, setModel] = useState('Honda CG 160 Cargo ESD');
  const [year, setYear] = useState<number>(2024);
  const [assignedTechId, setAssignedTechId] = useState<string>('');
  const [currentKm, setCurrentKm] = useState<number>(14000);
  const [nextOilKm, setNextOilKm] = useState<number>(15000);
  const [nextRevisionKm, setNextRevisionKm] = useState<number>(16000);
  const [consumption, setConsumption] = useState<number>(39.5);
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (motoToEdit) {
      setPlate(motoToEdit.plate);
      setModel(motoToEdit.model);
      setYear(motoToEdit.year);
      setAssignedTechId(motoToEdit.assignedTechnicianId || '');
      setCurrentKm(motoToEdit.currentKm);
      setNextOilKm(motoToEdit.nextOilChangeKm);
      setNextRevisionKm(motoToEdit.nextRevisionKm);
      setConsumption(motoToEdit.consumptionAvgKmL);
      setNotes(motoToEdit.notes || '');
    } else {
      setPlate('');
      setModel('Honda CG 160 Cargo ESD');
      setYear(2024);
      setAssignedTechId('');
      setCurrentKm(12000);
      setNextOilKm(13000);
      setNextRevisionKm(16000);
      setConsumption(39.5);
      setNotes('Equipada com baú técnico térmico para transporte de refis e kits de teste TDS.');
    }
  }, [motoToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!plate.trim()) {
      alert('Informe a placa da motocicleta.');
      return;
    }

    const tech = technicians.find(t => t.id === assignedTechId);

    if (motoToEdit) {
      updateMotorcycle(motoToEdit.id, {
        plate: plate.toUpperCase(),
        model,
        year: Number(year),
        assignedTechnicianId: assignedTechId || undefined,
        assignedTechnicianName: tech?.name,
        currentKm: Number(currentKm),
        nextOilChangeKm: Number(nextOilKm),
        nextRevisionKm: Number(nextRevisionKm),
        consumptionAvgKmL: Number(consumption),
        notes,
      });
    } else {
      addMotorcycle({
        plate: plate.toUpperCase(),
        model,
        year: Number(year),
        assignedTechnicianId: assignedTechId || undefined,
        assignedTechnicianName: tech?.name,
        currentKm: Number(currentKm),
        lastOilChangeKm: Number(currentKm) - 1000 > 0 ? Number(currentKm) - 1000 : 0,
        nextOilChangeKm: Number(nextOilKm),
        nextRevisionKm: Number(nextRevisionKm),
        consumptionAvgKmL: Number(consumption),
        status: 'DISPONIVEL',
        notes,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-lg w-full shadow-lg border border-[#DDE3EA] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-[#0e2238] text-white p-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#006282]/30 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                {motoToEdit ? 'Editar Motocicleta da Frota' : 'Cadastrar Motocicleta da Frota'}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Controle de frota técnica para atendimentos externos em São Luís–MA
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
          <div className="grid grid-cols-2 gap-3">
            {/* Placa */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Placa (Mercosul / Padrão) *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: ROA-4H20"
                value={plate}
                onChange={e => setPlate(e.target.value.toUpperCase())}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono font-bold text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
              />
            </div>

            {/* Ano */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Ano de Fabricação
              </label>
              <input
                type="number"
                min={2018}
                max={2026}
                value={year}
                onChange={e => setYear(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-semibold text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
              />
            </div>
          </div>

          {/* Modelo */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Marca e Modelo da Motocicleta *
            </label>
            <select
              value={model}
              onChange={e => setModel(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-semibold text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            >
              <option value="Honda CG 160 Cargo ESD">Honda CG 160 Cargo ESD (Com suporte de baú)</option>
              <option value="Honda CG 160 Start Flex">Honda CG 160 Start Flex</option>
              <option value="Honda NXR 160 Bros ESD">Honda NXR 160 Bros ESD (Trail / Suspensão alta)</option>
              <option value="Yamaha Factor 150 ED UBS">Yamaha Factor 150 ED UBS</option>
              <option value="Yamaha Fazer 150 UBS">Yamaha Fazer 150 UBS</option>
            </select>
          </div>

          {/* Técnico Vinculado */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Técnico Responsável Designado
            </label>
            <select
              value={assignedTechId}
              onChange={e => setAssignedTechId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-semibold text-slate-900 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            >
              <option value="">Nenhum (Reserva Técnica na Base)</option>
              {technicians.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.currentDistrict})
                </option>
              ))}
            </select>
          </div>

          {/* Quilometragem e Revisões */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                KM Atual *
              </label>
              <input
                type="number"
                required
                min={0}
                value={currentKm}
                onChange={e => {
                  const val = Number(e.target.value);
                  setCurrentKm(val);
                  if (!motoToEdit) {
                    setNextOilKm(val + 1000);
                  }
                }}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                Próx. Óleo (KM) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={nextOilKm}
                onChange={e => setNextOilKm(Number(e.target.value))}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-[11px]">
                Consumo (km/L)
              </label>
              <input
                type="number"
                step="0.1"
                value={consumption}
                onChange={e => setConsumption(Number(e.target.value))}
                className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs font-semibold text-slate-900"
              />
            </div>
          </div>

          {/* Observações */}
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">
              Observações / Acessórios
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Ex: Baú reforçado 80L com chave, suporte de celular com carregador USB"
              className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-800"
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
              className="px-4 py-2 font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg text-xs shadow-xs transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{motoToEdit ? 'Atualizar Moto' : 'Salvar Moto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
