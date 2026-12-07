# GUIA DE MIGRAÇÃO: FIELD CONTROL E QUANTOSOBRA → DOCTOR ÁGUA 360
**ACTUS 360° | São Luís–MA**

Este guia descreve o processo de extração, transformação e carga (ETL) das bases legadas para o PostgreSQL 16 do Doctor Água 360.

---

## 1. Mapeamento de Entidades

### A. Field Control (Ordens de Serviço e Técnicos)
| Campo Field Control | Entidade Doctor Água 360 (Prisma) | Observações |
|---|---|---|
| `order_id` / `numero_os` | `WorkOrder.code` | Preservar formato original com prefixo `FC-` para histórico |
| `cliente_id` / `nome` | `Customer.id` / `name` | Unificação por CPF/CNPJ |
| `tecnico_responsavel` | `Technician.name` | Vinculação com tabela `Technician` |
| `status_os` | `WorkOrder.status` | Mapear: Aberta → ABERTA, Em Rota → EM_DESLOCAMENTO, etc. |
| `checklist_preenchido` | `WorkOrder.tdsPpmInput`, `tdsPpmOutput`, `leakCheckPassed` | Normalizar dados do laudo técnico |
| `data_agendada` | `WorkOrder.scheduledDate` | Formato UTC ISO-8601 |

### B. QuantoSobra (Estoque, Refis e Faturamento)
| Campo QuantoSobra | Entidade Doctor Água 360 (Prisma) | Observações |
|---|---|---|
| `codigo_produto` | `StockItem.sku` | Ex: `REF-IBBL-C3`, `PUR-FR600` |
| `descricao` | `StockItem.name` | Padronizar marcas (IBBL, Everest, etc.) |
| `quantidade_estoque` | `StockItem.currentStock` | Posição física na matriz em São Luís |
| `estoque_minimo` | `StockItem.minStockAlert` | Alerta automático de reposição |
| `preco_venda` | `StockItem.salePrice` | Decimal(10,2) |
| `contas_receber` | `FinancialRecord` | Vínculo com a OS e cliente |

---

## 2. Script de Importação SQL / Prisma Seed

No diretório `/api`, utilize o script de seed gerado para popular a base PostgreSQL:
```bash
npx prisma db push
npm run seed:migration
```
