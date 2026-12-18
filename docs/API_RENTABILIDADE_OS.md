# API e Fórmulas — Rentabilidade Inteligente por Ordem de Serviço

## 1. Endpoint REST
`GET /api/financeiro/rentabilidade`

### Autorização (RBAC)
Restrito aos perfis financeiros autorizados: `ADMIN`, `GERENTE` e `FINANCEIRO` (header `x-user-role`; perfis não autorizados recebem `HTTP 403`).

### Query Parameters
- `startDate` (opcional, `YYYY-MM-DD`)
- `endDate` (opcional, `YYYY-MM-DD`)
- `technicianId` (opcional)
- `district` (opcional)
- `serviceType` (opcional)
- `laborHourlyRate` (opcional, padrão `45.00`)
- `defaultDurationMinutes` (opcional, padrão `60`)
- `fuelCostPerKm` (opcional, padrão `0.85`)
- `defaultDistanceKm` (opcional, padrão `12`)

---

## 2. Fórmulas de Cálculo Documentadas

1. **Escopo de OS:** Apenas ordens com `status = CONCLUIDA`.
2. **Faturamento vs. Recebimento (Separação Obrigatória):**
   - `billedRevenue` (Faturado): soma das receitas vinculadas à OS (`FinancialTransaction` com `workOrderId = order.id` e `type = RECEITA`, excluindo `CANCELADO`). Caso não exista lançamento financeiro vinculado, usa `order.totalAmount` como referência (`revenueSource = OS_SEM_LANCAMENTO`).
   - `receivedRevenue` (Recebido em Caixa): soma exclusivamente dos lançamentos vinculados com `status = PAGO`.
   - `pendingRevenue` (A Receber): $\max(0, \text{billedRevenue} - \text{receivedRevenue})$.
   - *Os lançamentos financeiros originais nunca são alterados.*
3. **Custo Realizado de Materiais:**
   $$\text{materialsCost} = \sum (\text{quantity} \times \text{costPrice})$$
   Se algum material estiver sem custo cadastrado (`costPrice <= 0`), `hasUnknownCosts = true` e a margem não é classificada como definitiva.
4. **Custo Estimado de Mão de Obra:**
   - Se a OS possuir `startedAt` e `completedAt` válidos (entre 10 e 480 min): usa duração real (`laborBasis = DURACAO_REAL`).
   - Caso contrário: usa `defaultServiceDurationMinutes` (`laborBasis = PARAMETRO_PADRAO`).
   $$\text{laborCost} = \left(\frac{\text{durationMin}}{60}\right) \times \text{laborHourlyRate}$$
5. **Rateio de Deslocamento e Combustível:**
   - Quando existirem abastecimentos (`fuelLogs`) do técnico no período:
     $$\text{travelCost} = \frac{\sum \text{fuelLogs}_{\text{técnico, período}}}{\text{Qtd OS Concluídas}_{\text{técnico, período}}}$$
   - Caso contrário:
     $$\text{travelCost} = \text{fuelCostPerKm} \times \text{defaultDistanceKm}$$
6. **Custo Operacional e Margens (Realizada vs. Estimada):**
   - $\text{totalOperationalCost} = \text{materialsCost} + \text{laborCost} + \text{travelCost}$
   - **Margem Realizada (Caixa):** $\text{realizedCashMargin} = \text{receivedRevenue} - \text{materialsCost}$
   - **Margem de Contribuição Estimada:** $\text{estimatedContributionMargin} = \text{billedRevenue} - \text{totalOperationalCost}$
   - **Margem Percentual (%):** $\left(\frac{\text{estimatedContributionMargin}}{\text{billedRevenue}}\right) \times 100$
   - **Classificação:** `ESTIMADA_CUSTOS_DESCONHECIDOS` | `ESTIMADA_PARAMETROS` | `CONSOLIDADA`.
