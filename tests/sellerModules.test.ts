import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/data/rbacDefaults.ts';
import {
  generateQuotePdfDoc,
  generateSellerPerformanceReportPdfDoc,
} from '../src/utils/commercialPdf.ts';
import { CommercialQuote } from '../src/types/index.ts';

test('Perfil ATENDENTE_VENDEDOR acessa os 7 novos módulos e permanece bloqueado em módulos restritos', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS.ATENDENTE_VENDEDOR;
  const newModules = [
    'metas_comissoes',
    'central_atendimento',
    'orcamentos_propostas',
    'renovacao_recompra',
    'agendamentos_comerciais',
    'carteira_clientes',
    'relatorios_desempenho',
  ];

  for (const mod of newModules) {
    assert.equal(perms[mod].canView, true, `Esperava canView=true em ${mod}`);
  }

  // Bloqueios obrigatórios de segurança RBAC
  assert.equal(perms.administracao.canView, false);
  assert.equal(perms.financeiro.canView, false);
  assert.equal(perms.estoque.canView, false);
  assert.equal(perms.antigravity_export.canView, false);
});

test('Gera PDF válido (%PDF-) para Proposta Comercial e Relatório de Desempenho', () => {
  const quote: CommercialQuote = {
    id: 'q-1',
    code: 'ORC-2026-101',
    customerName: 'Restaurante Maranhense',
    customerPhone: '(98) 98888-1234',
    purifierModel: 'Soft Star Refrigerado + Instalação',
    totalValue: 1890,
    discountPercent: 5,
    status: 'ENVIADO',
    validUntil: '2026-12-22',
    createdAt: '2026-12-07T12:00:00.000Z',
  };

  const quoteDoc = generateQuotePdfDoc(quote);
  const qBytes = new Uint8Array(quoteDoc.output('arraybuffer'));
  assert.equal(String.fromCharCode(...qBytes.slice(0, 5)), '%PDF-');

  const perfDoc = generateSellerPerformanceReportPdfDoc({
    sellerName: 'Beatriz Almeida',
    periodLabel: 'Mensal (2026-12)',
    dailyTarget: 1500,
    soldToday: 900,
    monthlyTarget: 30000,
    soldThisMonth: 12000,
    completedSalesCount: 14,
    averageTicket: 857.14,
    conversionRate: 45,
    ticketsCount: 18,
  });
  const pBytes = new Uint8Array(perfDoc.output('arraybuffer'));
  assert.equal(String.fromCharCode(...pBytes.slice(0, 5)), '%PDF-');
});
