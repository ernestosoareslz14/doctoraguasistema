# DOCTOR ÁGUA 360 — MODELAGEM DE DADOS POSTGRESQL 16 COM PRISMA ORM

Documento técnico oficial de arquitetura de banco de dados para a plataforma **Doctor Água 360**, desenvolvida pela **ACTUS 360°** para a **Doctor Água** (São Luís–MA).

---

## 1. Visão Geral e Princípios Arquiteturais

A modelagem foi concebida para substituir de forma unificada os sistemas legados **Field Control** (gestão de campo, ordens de serviço e rotas) e **QuantoSobra** (gestão financeira, estoque e PDV), integrando nativamente os 16 módulos operacionais e executivos da empresa.

### Princípios Obrigatórios Enforçados:
1. **Valores Monetários em Centavos (`*Cents: Int`):** Nenhum valor monetário é armazenado com ponto flutuante ou `Decimal` no nível de aplicação para evitar erros de arredondamento. Exemplos: `19500` = R$ 195,00; `4832000` = R$ 48.320,00.
2. **Exclusão Lógica Padronizada (Soft Delete):** As tabelas mestras contam com `isDeleted: Boolean @default(false)` e `deletedAt: DateTime?`, preservando a integridade referencial histórica de clientes, equipamentos e ordens.
3. **Múltiplos Endereços e Contatos por Cliente:** Um cliente pode possuir matriz/filiais, endereço de instalação (onde fica o purificador) e de cobrança, além de múltiplos responsáveis (financeiro, técnico, WhatsApp).
4. **Purificadores e Refis Compatíveis (N:N):** Relação entre `PurifierModel` e `RefillModel` mediada por `PurifierCompatibleRefill`, permitindo múltiplos refis homologados para um mesmo equipamento.
5. **Estoque de Dois Níveis:** Separação estrita entre o estoque central (`LOJA_MATRIZ`) e os estoques volantes nas motos e vans dos técnicos (`VEICULO_TECNICO`) via `StockLocation` e saldos consolidados por `StockBalance`.
6. **Autenticação RBAC e Auditoria:** 7 perfis obrigatórios com controle granular de permissões por módulo (`canView`, `canCreate`, `canEdit`, `canDelete`, `canApprove`) e log imutável de alterações (`AuditLog`).

---

## 2. Diagrama de Relacionamentos Entidade-Relacionamento (Mermaid ERD)

```mermaid
erDiagram
    User ||--o{ RefreshToken : possui
    User ||--o{ UserPermission : personaliza
    User ||--o| Technician : vinculado_a
    User ||--o| Customer : vinculado_a
    User ||--o{ WorkOrder : cria
    User ||--o{ AuditLog : dispara

    Permission ||--o{ RolePermission : define_em
    Permission ||--o{ UserPermission : sobrepoe

    Customer ||--o{ CustomerAddress : possui
    Customer ||--o{ CustomerContact : possui
    Customer ||--o{ Purifier : possui
    Customer ||--o{ WorkOrder : solicita
    Customer ||--o{ FinancialTransaction : fatura
    Customer ||--o{ Sale : compra
    Customer ||--o{ CustomerTicket : abre
    Customer ||--o{ WhatsAppConversation : conversa

    PurifierModel ||--o{ PurifierCompatibleRefill : suporta
    RefillModel ||--o{ PurifierCompatibleRefill : compativel_com
    PurifierModel ||--o{ Purifier : instancia

    Purifier ||--o{ FilterReplacement : historico_trocas
    Purifier ||--o{ WorkOrder : recebe_manutencao
    CustomerAddress ||--o{ Purifier : localizado_em
    CustomerAddress ||--o{ WorkOrder : local_atendimento

    Technician ||--o{ WorkOrder : executa
    Technician ||--o| StockLocation : possui_estoque_movel
    Technician ||--o{ TechnicianShift : bate_ponto
    Technician ||--o{ TechnicianLocationLog : transmite_gps
    FleetVehicle ||--o{ Technician : atribuido_a

    WorkOrder ||--o{ WorkOrderMaterial : consome
    WorkOrder ||--o{ WorkOrderChecklist : contem
    WorkOrder ||--o| FilterReplacement : vinculada_a
    WorkOrder ||--o| FinancialTransaction : gera_cobranca

    StockLocation ||--o{ StockBalance : armazena
    StockItem ||--o{ StockBalance : quantificado_em
    StockItem ||--o{ WorkOrderMaterial : fornecido_em
    StockItem ||--o{ SaleItem : vendido_em
    StockItem ||--o{ StockMovement : rastreado_por
    RefillModel ||--o{ StockItem : catalogado_como

    FinancialAccount ||--o{ FinancialTransaction : debita_credita
    Sale ||--o{ SaleItem : contem
    Sale ||--o| FinancialTransaction : integra_com
    Quote ||--o| Sale : converte_em
```

---

## 3. Os 7 Perfis Obrigatórios e Matriz de Acesso (RBAC)

| Perfil | Escopo de Acesso | Restrições Específicas |
| :--- | :--- | :--- |
| **1. Administrador (`ADMIN`)** | Acesso irrestrito a todos os 16 módulos | Pode gerenciar usuários, conceder permissões e restaurar dados. |
| **2. Gerente (`GERENTE`)** | Gestão de operações, aprovação de OS e compras | Sem permissão de exclusão definitiva de registros contábeis. |
| **3. Atendente/Vendedor (`ATENDENTE_VENDEDOR`)** | Clientes, CRM, Vendas/PDV, WhatsApp, Abertura de OS | Sem acesso a relatórios de margem líquida e usuários. |
| **4. Financeiro (`FINANCEIRO`)** | Contas a pagar/receber, conciliação bancária, faturas | Sem acesso à edição de ordens de serviço técnicas. |
| **5. Estoquista (`ESTOQUISTA`)** | Estoque central, estoque por técnico, transferências e devoluções | Acesso completo ao módulo Estoque & Peças e leitura de OS/técnicos. |
| **6. Técnico (`TECNICO`)** | App Mobile dos Técnicos, Rotas e Checklist TDS | **Restrito estritamente às suas próprias ordens de serviço.** |
| **7. Cliente (`CLIENTE`)** | Portal do Cliente exclusivo | **Restrito estritamente aos seus próprios equipamentos e faturas.** |

---

## 4. Dicionário Resumido de Tabelas e Entidades

### Módulo de Acesso e Segurança
- `users`: Armazena credenciais criptografadas (Argon2/bcrypt), dados de contato, bloqueio de tentativas excessivas (`lockoutUntil`), link opcional com técnico ou cliente.
- `refresh_tokens`: Controle seguro de sessões com expiração e mecanismo de revogação imediata.
- `permissions`: Cadastro dos módulos e recursos do Doctor Água 360.
- `role_permissions` & `user_permissions`: Permissões booleanas (`canView`, `canCreate`, `canEdit`, `canDelete`, `canApprove`).
- `audit_logs`: Trilha imutável contendo autor, papel, ação, entidade, ID, snapshot JSON dos dados anteriores/novos e IP.

### Módulo de Clientes e CRM
- `customers`: Dados centrais do cliente PF/PJ com CPF/CNPJ único, limite de crédito em centavos e flag VIP.
- `customer_addresses`: Múltiplos endereços (Instalação, Cobrança, Comercial) com latitude/longitude e bairro de São Luís.
- `customer_contacts`: Contatos diretos vinculados ao cliente (Síndico, Gestor Financeiro, WhatsApp).
- `crm_leads` & `crm_funnel_stages`: Pipeline comercial de atração e conversão de novos clientes de purificadores.

### Módulo de Purificadores e Filtros
- `purifier_models`: Fabricante (Everest, IBBL, Europa, Consul), modelo, ciclo padrão e especificações.
- `refill_models`: Elementos filtrantes com tecnologia de retenção, litragem e periodicidade em meses.
- `purifier_compatible_refills`: Tabela associativa N:N com indicação de refis recomendados.
- `purifiers`: Equipamento físico instalado no endereço do cliente com cálculo preditivo da próxima troca de refil.
- `filter_replacements`: Histórico e agendamento das substituições preventivas com disparo de alertas via WhatsApp.

### Módulo Operacional (OS, Técnicos e Frota)
- `work_orders`: Código único (ex: `OS-2026-0849`), diagnóstico de pressão, medição TDS (ppm de entrada e saída pura), fotos, assinatura e valores em centavos.
- `work_order_materials`: Peças de reposição e refis baixados do estoque na execução da OS.
- `technicians`: Dados cadastrais, CNH, status em tempo real (`DISPONIVEL`, `EM_ROTA`, etc.) e coordenadas GPS.
- `stock_locations`: Diferenciação clara entre `LOJA_MATRIZ` e `VEICULO_TECNICO`.
- `stock_balances`: Saldo e reserva em cada local físico.

### Módulo Financeiro e Vendas
- `financial_transactions`: Receitas e despesas em centavos (`amountCents`), método de pagamento e link com OS ou Venda.
- `sales` & `sale_items`: Vendas de balcão e pedidos com total em centavos e baixa automática no estoque.
- `subscription_contracts`: Locação mensal de purificadores com recorrência e faturamento automatizado.

---

## 5. Como Executar as Migrations e o Seed

### 1. Aplicar a Migration Inicial
```bash
npx prisma migrate dev --name init_doctor_agua_360
```
Ou executar o script SQL diretamente no PostgreSQL 16:
```bash
psql -U postgres -d doctor_agua_360 -f api/prisma/migrations/20261111000000_init_doctor_agua_360/migration.sql
```

### 2. Rodar o Seed Demonstrativo de São Luís
```bash
npx tsx api/prisma/seed.ts
```
O script popula todos os 7 perfis de usuário, equipamentos, refis compatíveis e ordens com valores em centavos e coordenadas georreferenciadas na Ilha de São Luís.
