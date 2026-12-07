# API REST — Manutenção Preditiva Inteligente (Doctor Água)

Base URL padrão: `http://localhost:3333`  
Stack Backend: **Node.js + Fastify + TypeScript + PostgreSQL 16 + Prisma ORM**

---

## 1. Endpoints Disponíveis

### `GET /api/health`
Verifica disponibilidade do serviço.

### `GET /api/predictive-maintenance`
Lista as recomendações preditivas calculadas a partir dos equipamentos cadastrados, periodicidade recomendada dos fabricantes (`PurifierModel.defaultCycleMonths`), histórico de trocas (`FilterReplacement`) e ordens de serviço (`WorkOrder`).

**Query Params opcionais:**
- `customerId` — filtra por cliente específico
- `purifierId` — filtra por equipamento específico
- `district` — filtra por bairro (case-insensitive)
- `priority` — `CRITICA` | `ALTA` | `MEDIA` | `BAIXA`
- `periodDays` — retorna equipamentos com vencimento em até `N` dias (ex.: `30`)

**Exemplo de resposta (`200 OK`):**
```json
{
  "total": 1,
  "items": [
    {
      "purifierId": "uuid",
      "customerId": "uuid",
      "customerName": "Carlos Henrique",
      "district": "Renascença",
      "brand": "IBBL",
      "model": "FR600 Exclusive",
      "recommendedRefill": "Refil Girou Trocou C+3 IBBL",
      "recommendedCycleMonths": 6,
      "lastReplacementDate": "2026-01-01T00:00:00.000Z",
      "nextReplacementDate": "2026-07-01T00:00:00.000Z",
      "daysRemaining": -25,
      "status": "VENCIDO",
      "priority": "CRITICA",
      "priorityScore": 95,
      "isFrequentDelayer": true,
      "lateHistoryCount": 2,
      "hasOpenWorkOrder": false,
      "openWorkOrderCode": null,
      "disclaimer": "Estimativa baseada no ciclo recomendado pelo fabricante e no histórico de trocas. Não representa medição física do elemento filtrante."
    }
  ]
}
```

### `GET /api/predictive-maintenance/summary`
Retorna indicadores agregados para o Dashboard Executivo (`totalAnalyzed`, `critical`, `high`, `medium`, `low`, `frequentDelayers`, `openWorkOrders`).

### `POST /api/predictive-maintenance/recalculate`
Executa manualmente o recálculo de todas as datas previstas e status de filtro no PostgreSQL 16, respeitando o ciclo de cada fabricante.

**Resposta (`200 OK`):**
```json
{
  "analyzed": 12,
  "updated": 3,
  "executedAt": "2026-12-07T14:00:00.000Z"
}
```

### `POST /api/predictive-maintenance/:purifierId/work-order`
Gera uma Ordem de Serviço preventiva (`TROCA_REFIL`) para o equipamento informado, com **prevenção automática de duplicidade**.

- **`201 Created`**: OS gerada com sucesso.
- **`409 Conflict`**: já existe uma OS ativa (`ABERTA`, `AGENDADA`, `EM_DESLOCAMENTO`, `EM_EXECUCAO`, `PAUSADA`) para o equipamento; retorna `duplicatePrevented: true` e os dados da OS existente.

---

## 2. Processamento Agendado (Scheduler)
Implementado em `api/src/jobs/predictiveScheduler.ts`.
Executa periodicamente `recalculateAll()` (padrão: a cada 6 horas, configurável pela variável de ambiente `PREDICTIVE_INTERVAL_MS`).

---

## 3. Regras Obrigatórias Garantidas
1. Utiliza apenas dados reais cadastrados (equipamentos, clientes, histórico e OS).
2. Respeita a periodicidade recomendada pelos fabricantes (`IBBL: 6m`, `Everest Soft: 9m`, `Europa: 12m`, `Consul: 6m`, `Lorenzetti: 12m`).
3. Não apresenta estimativas temporais como medição física da condição do filtro.
4. Bloqueia duplicidade de Ordens de Serviço ativas para o mesmo equipamento.
5. Preserva integralmente os registros históricos de manutenção.
6. Permite revisão humana das recomendações na interface (`PENDENTE_REVISAO`, `APROVADA`, `ADIADA`, `DESCARTADA`).
