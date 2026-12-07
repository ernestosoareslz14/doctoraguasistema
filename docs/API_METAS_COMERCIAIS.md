# API REST — Painel Comercial do Vendedor & Metas Comerciais

Base URL padrão: `http://localhost:3333`  
Fuso horário oficial de apuração: **`America/Fortaleza`**

---

## 1. Endpoints do Vendedor / Comercial

Headers esperados para validação de autorização no backend:
- `x-user-id`: ID do usuário autenticado
- `x-user-role`: Perfil (`ADMIN`, `GERENTE`, `ATENDENTE_VENDEDOR`, `FINANCEIRO`, etc.)
- `x-can-manage-goals`: `'true'` quando gerente possuir autorização explícita

### `GET /api/comercial/minhas-metas`
Retorna as metas diárias e mensais ativas (e histórico) do vendedor autenticado.
- Retorna `403` se um vendedor tentar consultar `sellerId` de outro vendedor ou se perfil for `TECNICO`/`CLIENTE`.

### `GET /api/comercial/meu-desempenho`
Calcula em `America/Fortaleza`:
- `dailyTargetCents`, `soldTodayCents`, `dailyCompletionPercent`, `dailyRemainingCents`
- `monthlyTargetCents`, `soldMonthCents`, `monthlyCompletionPercent`, `monthlyRemainingCents`
- `completedSalesCount`, `averageTicketCents`
- Desconsidera vendas `CANCELADO` e previne contagem duplicada.

### `GET /api/comercial/minhas-vendas`
Retorna exclusivamente as vendas válidas atribuídas ao vendedor autenticado (ou filtradas por vendedor na visão gerencial/admin).

---

## 2. Endpoints Administrativos de Metas

### `POST /api/admin/metas-comerciais`
Cria nova meta individual por vendedor (`sellerId`, `sellerName`, `periodMonth`, `dailyTargetCents`, `monthlyTargetCents`, `effectiveFrom`).
- Arquiva automaticamente metas ativas anteriores do mesmo vendedor/mês como `HISTORICO`.
- Retorna `403` se o usuário não for `ADMIN` ou `GERENTE` autorizado.

### `PATCH /api/admin/metas-comerciais/:id`
Atualiza valores, vigência ou status de uma meta existente.
- Retorna `403` se o usuário não for `ADMIN` ou `GERENTE` autorizado.
