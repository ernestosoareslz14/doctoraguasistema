import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileText,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CommercialQuote } from '../../types';
import { downloadQuotePdf } from '../../utils/commercialPdf';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  Tabs,
} from '../ui';

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

export const QuotesProposalsView: React.FC = () => {
  const {
    quotes,
    addQuote,
    updateQuoteStatus,
    convertQuoteToOrder,
    convertQuoteToSale,
    customers,
    stock,
    commissionRule,
    currentUser,
    showToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | CommercialQuote['status']>('ALL');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<
    { id: string; name: string; kind: 'PRODUTO' | 'SERVICO'; quantity: number; unitPrice: number; stockItemId?: string }[]
  >([]);
  const [selectedStockId, setSelectedStockId] = useState('');
  const [serviceName, setServiceName] = useState('Instalação / Higienização Técnica');
  const [servicePrice, setServicePrice] = useState('150');

  const isManagerOrAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'GERENTE';
  const maxAllowedDiscount = isManagerOrAdmin ? 100 : commissionRule.maxSellerDiscountPercent;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchSearch =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.purifierModel.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [quotes, statusFilter, search]);

  const subtotal = draftItems.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
  const finalTotal = Math.max(0, subtotal * (1 - (discountPercent || 0) / 100));

  const addProductItem = () => {
    const item = stock.find((s) => !s.isDeleted && s.id === (selectedStockId || stock[0]?.id));
    if (!item) return;
    setDraftItems((prev) => [
      ...prev,
      {
        id: `qi-${Date.now()}-${Math.random()}`,
        name: item.name,
        kind: 'PRODUTO',
        quantity: 1,
        unitPrice: item.salePrice,
        stockItemId: item.id,
      },
    ]);
  };

  const addServiceItem = () => {
    const price = parseFloat(servicePrice) || 0;
    if (!serviceName.trim() || price <= 0) return;
    setDraftItems((prev) => [
      ...prev,
      {
        id: `qi-${Date.now()}-${Math.random()}`,
        name: serviceName.trim(),
        kind: 'SERVICO',
        quantity: 1,
        unitPrice: price,
      },
    ]);
  };

  const handleSaveProposal = (e: React.FormEvent, initialStatus: CommercialQuote['status']) => {
    e.preventDefault();
    if (discountPercent > maxAllowedDiscount) {
      showToast(
        `Desconto acima do limite autorizado (${maxAllowedDiscount}%). Reduza o desconto ou solicite aprovação gerencial.`,
        'alert'
      );
      return;
    }
    if (draftItems.length === 0) {
      showToast('Adicione pelo menos um produto ou serviço à proposta.', 'alert');
      return;
    }
    const cust = customers.find((c) => c.id === (customerId || customers[0]?.id));
    if (!cust) return;

    addQuote({
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      customerEmail: cust.email,
      district: cust.district,
      purifierModel: draftItems.map((i) => i.name).join(' + '),
      type: 'VENDA_DIRETA',
      totalValue: Number(finalTotal.toFixed(2)),
      totalAmount: Number(finalTotal.toFixed(2)),
      discountPercent,
      items: draftItems.map((i) => ({
        ...i,
        totalPrice: i.quantity * i.unitPrice,
      })),
      sellerId: currentUser?.id,
      sellerName: currentUser?.name,
      status: initialStatus,
      validUntil,
      notes,
    });

    setDraftItems([]);
    setDiscountPercent(0);
    setNotes('');
    setIsModalOpen(false);
  };

  const handleShare = (q: CommercialQuote) => {
    const text = `Proposta ${q.code} - Doctor Água\nCliente: ${q.customerName}\nValor: ${formatCurrency(
      q.totalValue || q.totalAmount || 0
    )}\nValidade: ${q.validUntil}`;
    navigator.clipboard?.writeText(text);
    showToast(`Resumo da proposta ${q.code} copiado para compartilhamento!`, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vendas e Serviços · Propostas Comerciais"
        title="Orçamentos e Propostas"
        description="Crie propostas multi-itens (purificadores, refis, peças e serviços), gere PDFs e converta propostas aprovadas em Venda ou OS sem duplicidade."
        actions={
          <Button variant="ocean" icon={<Plus className="w-4 h-4" />} onClick={() => setIsModalOpen(true)}>
            Nova Proposta
          </Button>
        }
      />

      <Card padding="sm" className="space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <Tabs<'ALL' | CommercialQuote['status']>
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { id: 'ALL', label: 'Todas', count: quotes.length },
              { id: 'RASCUNHO', label: 'Rascunho', count: quotes.filter((q) => q.status === 'RASCUNHO').length },
              { id: 'ENVIADO', label: 'Enviado', count: quotes.filter((q) => q.status === 'ENVIADO').length },
              { id: 'EM_NEGOCIACAO', label: 'Em negociação', count: quotes.filter((q) => q.status === 'EM_NEGOCIACAO').length },
              { id: 'APROVADO', label: 'Aprovado', count: quotes.filter((q) => q.status === 'APROVADO').length },
              { id: 'RECUSADO', label: 'Recusado', count: quotes.filter((q) => q.status === 'RECUSADO' || q.status === 'REJEITADO').length },
              { id: 'EXPIRADO', label: 'Expirado', count: quotes.filter((q) => q.status === 'EXPIRADO').length },
            ]}
          />
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buscar código ou cliente..."
            className="w-full xl:w-64"
          />
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[12px] font-semibold uppercase text-[#64748B]">
                <th className="py-3 px-4">Proposta / Validade</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Itens / Escopo</th>
                <th className="py-3 px-4">Valor</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ações & Conversão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    Nenhuma proposta encontrada.
                  </td>
                </tr>
              ) : (
                filtered.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 da-tabular">
                      <div className="font-semibold text-[#0F172A]">{q.code}</div>
                      <div className="text-[12px] text-[#64748B]">Válido até {q.validUntil}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F172A]">{q.customerName}</div>
                      <div className="text-[12px] text-[#64748B]">{q.customerPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-[#334155]">{q.purifierModel}</td>
                    <td className="py-3.5 px-4 da-tabular font-semibold text-[#0F172A]">
                      {formatCurrency(q.totalValue || q.totalAmount || 0)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Select
                        aria-label={`Alterar status da proposta ${q.code}`}
                        value={q.status}
                        onChange={(e) =>
                          updateQuoteStatus(q.id, e.target.value as CommercialQuote['status'])
                        }
                        className="h-8 text-xs w-36"
                      >
                        <option value="RASCUNHO">Rascunho</option>
                        <option value="ENVIADO">Enviado</option>
                        <option value="EM_NEGOCIACAO">Em negociação</option>
                        <option value="APROVADO">Aprovado</option>
                        <option value="RECUSADO">Recusado</option>
                        <option value="EXPIRADO">Expirado</option>
                      </Select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<FileDown className="w-3.5 h-3.5 text-[#006282]" />}
                          onClick={() => downloadQuotePdf(q)}
                          title="Gerar PDF da Proposta"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Share2 className="w-3.5 h-3.5" />}
                          onClick={() => handleShare(q)}
                          title="Compartilhar resumo"
                        />
                        {q.convertedToCode ? (
                          <Badge variant="success">
                            <CheckCircle2 className="w-3 h-3" />
                            {q.convertedToType}: {q.convertedToCode}
                          </Badge>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<ShoppingBag className="w-3.5 h-3.5 text-[#059669]" />}
                              onClick={() => convertQuoteToSale(q.id)}
                            >
                              Gerar Venda
                            </Button>
                            <Button
                              size="sm"
                              variant="ocean"
                              icon={<Wrench className="w-3.5 h-3.5" />}
                              onClick={() => convertQuoteToOrder(q.id)}
                            >
                              Gerar OS
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Nova Proposta Multi-Itens */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Nova Proposta Comercial"
        subtitle={`Limite de desconto autorizado: até ${maxAllowedDiscount}%`}
        icon={<FileText className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => handleSaveProposal(e, 'ENVIADO')} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Cliente"
              value={customerId || customers[0]?.id || ''}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Input
              label="Validade da Proposta"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </div>

          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="text-xs font-semibold text-[#0F172A]">Adicionar Produtos do Estoque</div>
            <div className="flex gap-2">
              <select
                value={selectedStockId || stock[0]?.id || ''}
                onChange={(e) => setSelectedStockId(e.target.value)}
                className="flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs"
              >
                {stock
                  .filter((s) => !s.isDeleted)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {formatCurrency(s.salePrice)}
                    </option>
                  ))}
              </select>
              <Button size="sm" variant="secondary" onClick={addProductItem}>
                + Produto
              </Button>
            </div>

            <div className="text-xs font-semibold text-[#0F172A] pt-1">Adicionar Serviço Técnico</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs"
              />
              <input
                type="number"
                value={servicePrice}
                onChange={(e) => setServicePrice(e.target.value)}
                className="w-28 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs"
              />
              <Button size="sm" variant="secondary" onClick={addServiceItem}>
                + Serviço
              </Button>
            </div>
          </div>

          {draftItems.length > 0 && (
            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg px-3">
              {draftItems.map((it) => (
                <div key={it.id} className="py-2 flex items-center justify-between text-xs">
                  <span>
                    <strong>{it.quantity}x</strong> {it.name} ({it.kind})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="da-tabular font-semibold">
                      {formatCurrency(it.quantity * it.unitPrice)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftItems((p) => p.filter((x) => x.id !== it.id))}
                      className="text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <Input
              label={`Desconto (%) — Máx ${maxAllowedDiscount}%`}
              type="number"
              min={0}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
            />
            <div className="p-2.5 rounded-lg bg-[#E6F4F8] text-right">
              <div className="text-[11px] text-[#006282] font-semibold">Total da Proposta</div>
              <div className="text-lg font-bold da-tabular text-[#003B4F]">
                {formatCurrency(finalTotal)}
              </div>
            </div>
          </div>

          <Input
            label="Condições Comerciais / Observações"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Pagamento via PIX ou 3x sem juros"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={(e) => handleSaveProposal(e, 'RASCUNHO')}>
              Salvar Rascunho
            </Button>
            <Button type="submit" variant="ocean">
              Enviar Proposta
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
