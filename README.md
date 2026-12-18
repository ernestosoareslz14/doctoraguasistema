# Doctor Água 360 — Sistema de Gestão Empresarial Integrado

> **Cliente:** **Doctor Água** (São Luís–MA)  
> **Stack:** React 19 + Vite + TypeScript + Tailwind CSS | Node.js + Fastify + TypeScript | PostgreSQL 16 (Supabase) + Prisma ORM v6  
> **Status:** **Etapa 2 Homologada** · Base pronta para evolução contínua da **Etapa 3** (Vendas, Financeiro, IA, CRM Comercial, Relatórios e Portal do Cliente).

---

## 1. Tecnologias & Arquitetura

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, Recharts, Lucide Icons, jsPDF (`src/utils/technicalReportPdf.ts`, `src/utils/commercialPdf.ts`).
- **Backend & API:** Node.js, TypeScript, Fastify (`api/src/server.ts`), tarefas agendadas (`api/src/jobs/predictiveScheduler.ts`).
- **Banco de Dados:** **PostgreSQL 16** (Supabase) com **Prisma ORM** (`api/prisma/schema.prisma` e migrations em `api/prisma/migrations/`).
- **Segurança & RBAC:** 7 perfis padronizados com controle de acesso no frontend e backend (`src/data/rbacDefaults.ts`), exclusão lógica (`isDeleted`) e trilha de auditoria (`AuditLog`).
- **Mapas & Mobilidade:** Leaflet + OpenStreetMap (São Luís–MA), aplicativo de campo com jornada LGPD (GPS ativo exclusivamente em jornada), evidências (fotos, checklist, assinatura, laudo TDS/pressão) e fila offline idempotente (`src/services/offlineSyncService.ts`).

---

## 2. Módulos Integrados e Homologados

| # | Módulo | Status | Principais Recursos |
|---|---|---|---|
| 01 | **Dashboard Executivo & Preditivo** | ✅ **Homologado** | Indicadores reais da base, gráficos Recharts e manutenção preditiva. |
| 02 | **Clientes e CRM** | ✅ **Homologado** | Cadastro PF/PJ com validação CPF/CNPJ, múltiplos endereços, contatos, consentimento LGPD e funil CRM. |
| 03 | **Purificadores & Equipamentos** | ✅ **Homologado** | Parque instalado por endereço, catálogo de modelos, refis compatíveis e histórico de trocas. |
| 04 | **Gestão & Automação de Trocas de Refis** | ✅ **Homologado** | Periodicidade (6, 9, 12 meses), calendário, campanhas LGPD, geração de OS sem duplicidade e recálculo pós-conclusão. |
| 05 | **Ordens de Serviço & Laudo PDF** | ✅ **Homologado** | Ciclo completo da OS, medição TDS/pressão, prevenção de duplicidade e geração/impressão de Laudo Técnico em PDF A4. |
| 06 | **Agenda, Rotas & Frota** | ✅ **Homologado** | Agendamento técnico, prevenção de conflitos de horário, rotas e gestão de motocicletas/manutenções. |
| 07 | **Técnicos, Jornadas & GPS** | ✅ **Homologado** | Início/pausa/fim de jornada com consentimento obrigatório e encerramento imediato da coleta de GPS fora da jornada. |
| 08 | **Aplicativo dos Técnicos (Mobile)** | ✅ **Homologado** | Execução em campo, check-in/check-out, fotos, checklist, assinatura digital e fila offline para conexão instável. |
| 09 | **Estoque da Loja, Técnicos & Preditivo** | ✅ **Homologado** | Locais independentes (Loja Matriz + Técnicos), entradas, saídas, transferências, reservas de OS, baixa automática sem duplicidade, inventário com justificativa e previsão de reposição. |
| 10 | **Usuários, Permissões (RBAC) & Auditoria** | ✅ **Homologado** | 7 perfis padronizados, proteção de rotas/ações e histórico completo de auditoria. |
| 11–16 | **Etapa 3 (Vendas/PDV, Comercial, Financeiro, IA, Relatórios, Portal do Cliente)** | 🚀 **Integrado / Base Etapa 3** | Painel comercial do vendedor, 7 submódulos comerciais, metas, financeiro em centavos, DoctorBot IA, relatórios BI e portal do cliente preparados para expansão da Etapa 3. |

---

## 3. Perfis de Acesso Padronizados (RBAC)

1. **Administrador (Acesso Total)** (`ADMIN`)
2. **Gerente (Gestão e Aprovações)** (`GERENTE`)
3. **Atendente/Vendedor (Clientes, Vendas e OS)** (`ATENDENTE_VENDEDOR`)
4. **Financeiro (Contas e Faturamento)** (`FINANCEIRO`)
5. **Estoquista (Estoque Central e Técnico)** (`ESTOQUISTA`)
6. **Técnico (Ordens de Serviço e Manutenções)** (`TECNICO`)
7. **Cliente (Portal do Cliente)** (`CLIENTE`)

---

## 4. Documentação Técnica (`/docs`)

- [Modelo de Dados PostgreSQL e Diagrama ER](docs/MODELO_DADOS_POSTGRESQL.md)
- [Relatório de Homologação da Etapa 2](docs/RELATORIO_HOMOLOGACAO_ETAPA_2.md)
- [API de Manutenção Preditiva](docs/API_MANUTENCAO_PREDITIVA.md)
- [API de Estoque Preditivo](docs/API_ESTOQUE_PREDITIVO.md)
- [API de Metas Comerciais](docs/API_METAS_COMERCIAIS.md)
- [Arquitetura do Sistema](docs/ARQUITETURA_SISTEMA.md)

---

## 5. Como Executar e Validar Localmente

### 1. Instalar dependências e configurar `.env`
Copie `.env.example` para `.env` (e `api/.env.example` para `api/.env`) e preencha `DATABASE_URL`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

```bash
npm install
```

### 2. Aplicar Migrations e Seed Idempotente (PostgreSQL / Supabase)
```bash
npx prisma validate --schema=api/prisma/schema.prisma
npx prisma migrate deploy --schema=api/prisma/schema.prisma
npx tsx api/prisma/seed.ts
```

### 3. Executar Testes Automatizados e Build
```bash
npx tsx --test tests/*.test.ts
npm run build
```

### 4. Iniciar Frontend e API
```bash
npm run dev
```
Acesse `http://localhost:5173` (ou porta exibida pelo Vite).

---

## 6. Contas Demonstrativas do Seed (`api/prisma/seed.ts`)

| Perfil | E-mail | Observação |
|---|---|---|
| **Administrador (Acesso Total)** | `admin@doctoragua.com.br` | Ernesto Silva |
| **Gerente (Gestão e Aprovações)** | `gerente@doctoragua.com.br` | Juliana Vasconcelos |
| **Atendente/Vendedor (Clientes, Vendas e OS)** | `atendente@doctoragua.com.br` | Beatriz Almeida |
| **Financeiro (Contas e Faturamento)** | `financeiro@doctoragua.com.br` | Rodrigo Medeiros |
| **Estoquista (Estoque Central e Técnico)** | `estoque@doctoragua.com.br` | Lucas Barbosa |
| **Técnico (Ordens de Serviço e Manutenções)** | `tecnico@doctoragua.com.br` | Carlos Eduardo Mendes |
| **Cliente (Portal do Cliente)** | `cliente@doctoragua.com.br` | Camila Ribeiro |

*Nota: Dados marcados como teste/demonstração no seed referem-se exclusivamente a registros demonstrativos iniciais de São Luís–MA; nunca substituir dados reais em produção por dados simulados.*

---

## 7. Identidade Visual

Identidade oficial Doctor Água com azul institucional (`#006282` e `#003B4F`), tipografia `Plus Jakarta Sans`, badges semânticos e responsividade para desktop, tablet e dispositivos móveis.
