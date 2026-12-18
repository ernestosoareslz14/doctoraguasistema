import React, { useState } from 'react';
import { X, Plus, Package, MapPin, DollarSign, Tag, CheckCircle2 } from 'lucide-react';
import { StockItem } from '../../types';
import { useApp } from '../../context/AppContext';

interface NewStockItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddStockItem: (item: Partial<StockItem>) => void;
}

export const NewStockItemModal: React.FC<NewStockItemModalProps> = ({
  isOpen,
  onClose,
  onAddStockItem,
}) => {
  const { showToast } = useApp();
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<StockItem['category']>('REFIL');
  const [currentStock, setCurrentStock] = useState<number>(20);
  const [minStockAlert, setMinStockAlert] = useState<number>(10);
  const [costPrice, setCostPrice] = useState<number>(65.0);
  const [salePrice, setSalePrice] = useState<number>(150.0);
  const [locationBin, setLocationBin] = useState('Prateleira A4 - Insumos São Luís');
  const [compatibleModels, setCompatibleModels] = useState('FR600, Immaginare, Atlantis');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) {
      showToast('Preencha SKU e Nome do produto.', 'alert');
      return;
    }

    const modelsArray = compatibleModels
      .split(',')
      .map(m => m.trim())
      .filter(Boolean);

    onAddStockItem({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      category,
      currentStock: Number(currentStock),
      minStockAlert: Number(minStockAlert),
      costPrice: Number(costPrice),
      salePrice: Number(salePrice),
      locationBin: locationBin.trim(),
      compatibleModels: modelsArray.length > 0 ? modelsArray : ['Padrão Universal'],
      status: 'ATIVO',
      isDeleted: false,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-lg rounded-lg border border-[#DDE3EA] shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#DDE3EA] bg-slate-50 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#006282] text-white flex items-center justify-center shadow-xs">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-800 bg-cyan-100 px-2 py-0.5 rounded-full">
                Estoque Matriz São Luís
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                Cadastrar Novo Produto
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                SKU / Código do Produto *
              </label>
              <input 
                type="text" 
                required
                placeholder="Ex: REF-EUROPA-HF"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Categoria *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StockItem['category'])}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
              >
                <option value="REFIL">Refil / Filtro</option>
                <option value="PURIFICADOR">Purificador Completo</option>
                <option value="CONEXAO_MANGUEIRA">Mangueira / Conexão</option>
                <option value="PECA_REPOSICAO">Peça de Reposição</option>
                <option value="INSUMO">Insumo / Sanitizante</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Nome do Item / Descrição Comercial *
            </label>
            <input 
              type="text" 
              required
              placeholder="Ex: Refil Original Europa HF Master Prata"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Saldo Inicial em Estoque
              </label>
              <input 
                type="number" 
                min={0}
                value={currentStock}
                onChange={(e) => setCurrentStock(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Estoque Mínimo de Alerta
              </label>
              <input 
                type="number" 
                min={1}
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Preço de Custo (R$)
              </label>
              <input 
                type="number" 
                step="0.01"
                min={0}
                value={costPrice}
                onChange={(e) => setCostPrice(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Preço de Venda (R$)
              </label>
              <input 
                type="number" 
                step="0.01"
                min={0}
                value={salePrice}
                onChange={(e) => setSalePrice(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Localização Física no Depósito Matriz
            </label>
            <input 
              type="text" 
              placeholder="Ex: Prateleira B2 - Refis Europa"
              value={locationBin}
              onChange={(e) => setLocationBin(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Modelos Compatíveis (separados por vírgula)
            </label>
            <input 
              type="text" 
              placeholder="Ex: DaVinci Ice, Master, Summer"
              value={compatibleModels}
              onChange={(e) => setCompatibleModels(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="p-4 bg-slate-50 border-t border-[#DDE3EA] flex items-center justify-end gap-3 -mx-5 -mb-5 mt-5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Salvar Produto</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
