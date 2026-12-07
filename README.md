# Doctor Água 360 — Sistema de Gestão Empresarial Integrado

> **Desenvolvido por:** ACTUS 360° para a **Doctor Água** (São Luís–MA)  
> **Objetivo:** Substituição definitiva do *Field Control* e *QuantoSobra* por uma plataforma unificada, moderna, segura e com banco relacional **PostgreSQL 16**.

---

## 1. Tecnologias & Arquitetura

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS.
- **Backend & API:** Node.js, TypeScript, Fastify e Express middleware.
- **Banco de Dados:** **PostgreSQL 16** com **Prisma ORM v6**.
- **Autenticação:** JWT com Access Token e Refresh Token, política de bloqueio após 5 tentativas falhas, proteção com hash seguro e RBAC (Role-Based Access Control).
- **Formulários & Validação:** React Hook Form, Zod e algoritmos estritos de dígitos verificadores (Módulo 11 para CPF e CNPJ).
- **Mapas & Georreferenciamento:** Leaflet e OpenStreetMap cobrindo os bairros de São Luís–MA (Renascença, Calhau, Ponta d'Areia, Cohama, Turu, etc.).

---

## 2. Mapa dos 16 Módulos do Projeto

| # | Módulo | Status | Descrição |
|---|---|---|---|
| 01 | **Dashboard Executivo** | ✅ **Ativo** | Indicadores reais da base: clientes, purificadores, refis vencidos e linha do tempo de trocas. |
| 02 | **Clientes e CRM** | ✅ **Ativo** | Cadastro PF e PJ com validação de CPF/CNPJ, múltiplos endereços, contatos e consentimento LGPD. |
| 03 | **Purificadores & Equipamentos** | ✅ **Ativo** | Parque instalado vinculado por endereço, catálogo homologado, refis compatíveis e cálculo automático de troca. |
| 04 | **Gestão de Trocas de Refis** | ✅ **Ativo** | Régua de validade (6, 9 e 12 meses), identificação de vencidos e previsão para 7, 15 e 30 dias. |
| 05 | **Usuários, Permissões & Auditoria** | ✅ **Ativo** | 7 perfis RBAC individuais, permissões granulares, JWT e trilha completa de auditoria administrativa. |
| 06 | **Ordens de Serviço** | ⏳ *Em breve* | Despacho de campo, laudo de pureza da água (TDS), estanqueidade e encerramento técnico (Etapa 4). |
| 07 | **Agenda, Rotas & Frota** | ⏳ *Em breve* | Roteirização por proximidade na Ilha de São Luís e controle de veículos (Etapa 4). |
| 08 | **Técnicos, Jornadas & GPS** | ⏳ *Em breve* | Gestão de equipe de campo, localização e produtividade diária (Etapa 4). |
| 09 | **Aplicativo dos Técnicos** | ⏳ *Em breve* | Interface mobile-first para técnicos registrarem OS com laudo e assinatura digital (Etapa 4). |
| 10 | **Estoque & Insumos** | ⏳ *Em breve* | Controle físico de refis e conexões; diferenciação de estoque central e estoque das motos (Etapa 5). |
| 11 | **Financeiro & ERP** | ⏳ *Em breve* | Faturamento em centavos, conciliação PIX, boletos e mensalidades corporativas (Etapa 5). |
| 12 | **Vendas, Orçamentos & PDV** | ⏳ *Em breve* | Frente de caixa para atendimento na loja física da matriz em São Luís (Etapa 5). |
| 13 | **Funil Comercial & Pós-Venda** | ⏳ *Em breve* | Gestão de leads, propostas comerciais e pós-venda (Etapa 5). |
| 14 | **Atendimento por IA (DoctorBot)** | ⏳ *Em breve* | Automação preditiva de avisos de troca de refil via WhatsApp Cloud API e IA (Etapa 6). |
| 15 | **Portal do Cliente** | ⏳ *Em breve* | Autoatendimento para clientes consultarem laudos e solicitarem manutenções (Etapa 6). |
| 16 | **Relatórios & BI Executivo** | ⏳ *Em breve* | Métricas consolidadas de rentabilidade, TMA e retenção por bairro de São Luís (Etapa 6). |
| -- | **Antigravity IDE & DB** | ✅ **Ativo** | Visualizador de schema, migrações e exportação de pacote monorepo. |

*Nota de Fidelidade Técnica: Os módulos não implementados aparecem identificados como "Em breve" e exibem suas especificações técnicas e modelos relacionais, sem botões ou operações simuladas.*

---

## 3. Perfis de Usuário & Segurança (RBAC)

A plataforma possui controle estrito para 7 personas operacionais:
1. **Administrador (`ADMIN`):** Acesso irrestrito a todos os módulos, auditoria e permissões.
2. **Gerente (`GERENTE`):** Gestão operacional, aprovação de OS e supervisão de equipe.
3. **Atendente / Vendedor (`ATENDENTE_VENDEDOR`):** Atendimento balcão, cadastro de clientes e equipamentos.
4. **Financeiro (`FINANCEIRO`):** Gestão de contas a pagar/receber e conciliação.
5. **Estoquista (`ESTOQUISTA`):** Gestão de entradas, saídas e abastecimento das motos.
6. **Técnico (`TECNICO`):** Restrito exclusivamente aos seus próprios atendimentos em campo.
7. **Cliente (`CLIENTE`):** Restrito exclusivamente aos seus próprios purificadores e laudos.

---

## 4. Como Executar no Antigravity IDE

### Passo 1: Extrair o Arquivo do Projeto
O pacote completo está disponível no arquivo `doctor-agua-360.zip` na raiz do repositório ou pelo download direto na aba **Antigravity IDE & DB** do painel.

```bash
unzip doctor-agua-360.zip -d doctor-agua-360
cd doctor-agua-360
```

### Passo 2: Iniciar o Banco de Dados PostgreSQL 16
Crie ou execute o container Docker oficial do PostgreSQL 16:

```bash
docker run --name doctoragua-postgres \
  -e POSTGRES_USER=doctoragua \
  -e POSTGRES_PASSWORD=doctoragua_secure_password_2026 \
  -e POSTGRES_DB=doctoragua360_db \
  -p 5432:5432 \
  -d postgres:16-alpine
```

### Passo 3: Configurar as Variáveis de Ambiente (`.env`)
```env
DATABASE_URL="postgresql://doctoragua:doctoragua_secure_password_2026@localhost:5432/doctoragua360_db?schema=public"
JWT_SECRET="doctor_agua_super_jwt_secret_2026_actus360"
PORT=3000
API_PORT=3333
```

### Passo 4: Instalar Dependências e Aplicar Migrações Prisma
```bash
npm install
npx prisma generate
npx prisma migrate dev --name init_doctor_agua_360
npm run db:seed
```

### Passo 5: Iniciar o Servidor de Desenvolvimento
```bash
npm run dev
```
Acesse a aplicação no navegador em `http://localhost:3000`.

---

## 5. Credenciais de Teste Pré-Configuradas

| Perfil | E-mail | Senha Padrão |
|---|---|---|
| **Administrador** | `admin@doctoragua.com.br` | `DoctorAgua2026!` |
| **Gerente** | `gerente@doctoragua.com.br` | `DoctorAgua2026!` |
| **Atendente / Vendedor** | `atendimento@doctoragua.com.br` | `DoctorAgua2026!` |
| **Financeiro** | `financeiro@doctoragua.com.br` | `DoctorAgua2026!` |
| **Estoquista** | `estoque@doctoragua.com.br` | `DoctorAgua2026!` |
| **Técnico de Campo** | `carlos.mendes@doctoragua.com.br` | `DoctorAgua2026!` |
| **Cliente** | `compras@saomarcos.com.br` | `DoctorAgua2026!` |

---

## 6. Identidade Visual

Desenvolvida com a identidade visual em tons de **azul-marinho profundo** (`#0a1728`), **azul oceânico**, **turquesa luminoso** (`#06b6d4`), **branco** e elementos sutis que remetem à água purificada, garantindo sobriedade corporativa, alto contraste e conforto visual.
