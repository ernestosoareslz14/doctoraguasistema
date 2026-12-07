# API REST — Estoque Preditivo e Reposição Inteligente

Base URL padrão: `http://localhost:3333`  
Endpoint principal: **`/api/inteligencia/estoque`**  
Stack: **Node.js + Fastify + TypeScript + PostgreSQL 16 + Prisma ORM**

---

## 1. Endpoints

### `GET /api/inteligencia/estoque`
Retorna a análise preditiva de consumo (30, 60 e 90 dias), demanda prevista por trocas futuras de refis, saldos por localização (`LOJA_MATRIZ` vs `VEICULO_TECNICO`), reservas em OS abertas, risco de esgotamento e sugestão de reposição com custo estimado.

**Query Params opcionais:**
- `risk` — `CRITICO` | `ALTO` | `MODERADO` | `ADEQUADO`
- `category` — categoria do item (`REFIL`, `PURIFICADOR`, etc.)

### `PATCH /api/inteligencia/estoque/:stockItemId/config`
Configura estoque mínimo de segurança (`minStockAlert`), prazo médio de reposição (`leadTimeDays`) e fornecedor (`supplierName`).

### `GET /api/inteligencia/estoque/solicitacoes-compra`
Lista as solicitações/sugestões de compra registradas.

### `POST /api/inteligencia/estoque/solicitacoes-compra`
Gera uma solicitação de compra no status `AGUARDANDO_APROVACAO` (nunca efetiva ou aprova compras automaticamente).

**Body:**
```json
{
  "stockItemId": "uuid-do-item",
  "requestedQty": 50,
  "requestedBy": "Ernesto Silva"
}
```

### `PATCH /api/inteligencia/estoque/solicitacoes-compra/:requestId/revisar`
Aprova (`APROVADA`) ou rejeita (`REJEITADA`) uma solicitação de compra pela administração.

---

## 2. Regras Obrigatórias Garantidas
- Não gera nem aprova compras automaticamente sem aprovação administrativa.
- Não altera saldos físicos existentes durante os cálculos preditivos.
- Não contabiliza transferências entre loja e técnicos como consumo nem soma unidades em duplicidade.
- Sinaliza `insufficientHistory: true` quando há menos de 2 registros de consumo nos últimos 90 dias.
- Inclui `disclaimer` explícito em todos os itens e resumos.
