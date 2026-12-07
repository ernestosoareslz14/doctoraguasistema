import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ROLE_PERMISSIONS,
  RBAC_ROLE_LABELS,
  RBAC_ROLE_OPTIONS,
} from '../src/data/rbacDefaults.ts';

test('Padroniza exatamente os 7 perfis RBAC com as nomenclaturas oficiais', () => {
  assert.equal(RBAC_ROLE_OPTIONS.length, 7);
  assert.equal(RBAC_ROLE_LABELS.ADMIN, 'Administrador (Acesso Total)');
  assert.equal(RBAC_ROLE_LABELS.GERENTE, 'Gerente (Gestão e Aprovações)');
  assert.equal(RBAC_ROLE_LABELS.ATENDENTE_VENDEDOR, 'Atendente/Vendedor (Clientes, Vendas e OS)');
  assert.equal(RBAC_ROLE_LABELS.FINANCEIRO, 'Financeiro (Contas e Faturamento)');
  assert.equal(RBAC_ROLE_LABELS.ESTOQUISTA, 'Estoquista (Estoque Central e Técnico)');
  assert.equal(RBAC_ROLE_LABELS.TECNICO, 'Técnico (Ordens de Serviço e Manutenções)');
  assert.equal(RBAC_ROLE_LABELS.CLIENTE, 'Cliente (Portal do Cliente)');
});

test('Garante acesso do Estoquista ao estoque central/técnico e isolamento dos demais perfis', () => {
  const est = DEFAULT_ROLE_PERMISSIONS.ESTOQUISTA;
  assert.equal(est.estoque.canView, true);
  assert.equal(est.estoque.canCreate, true);
  assert.equal(est.estoque.canEdit, true);
  assert.equal(est.estoque.canDelete, true);
  assert.equal(est.estoque.canApprove, true);
  assert.equal(est.tecnicos.canView, true);
  assert.equal(est.financeiro.canView, false);
  assert.equal(est.administracao.canView, false);

  const cli = DEFAULT_ROLE_PERMISSIONS.CLIENTE;
  assert.equal(cli.portal_cliente.canView, true);
  assert.equal(cli.dashboard.canView, false);
  assert.equal(cli.estoque.canView, false);

  const tec = DEFAULT_ROLE_PERMISSIONS.TECNICO;
  assert.equal(tec.app_tecnico.canView, true);
  assert.equal(tec.ordens_servico.canView, true);
  assert.equal(tec.financeiro.canView, false);
});
