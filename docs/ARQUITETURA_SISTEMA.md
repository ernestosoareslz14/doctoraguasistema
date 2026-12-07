# DOCTOR ÁGUA 360 — Documentação de Arquitetura e Engenharia
**Desenvolvido pela ACTUS 360° para Doctor Água (São Luís–MA)**
*Substituição definitiva de Field Control e QuantoSobra*

---

## 1. Visão Geral e Propósito

A **Doctor Água** é líder regional em São Luís–MA no fornecimento, locação, instalação e assistência técnica autorizada e especializada de purificadores de água residenciais e corporativos (marcas como IBBL, Europa, Soft Everest, Consul, Lorenzetti e outras).

O **Doctor Água 360** é o ERP operacional unificado desenvolvido para eliminar a dependência e redundância de duas plataformas legadas:
1. **Field Control**: usado anteriormente para gestão de OS e despacho de técnicos em campo.
2. **QuantoSobra**: usado anteriormente para controle de estoque de refis, clientes e faturamento simples.

---

## 2. Pilha Tecnológica Obrigatória (Decisão Arquitetural)

| Camada | Tecnologia | Justificativa |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite | Desempenho SPA instantâneo, tipagem estrita de ponta a ponta. |
| **Estilização** | Tailwind CSS v4 | Design System corporativo em tons de azul profundo, turquesa e branco. |
| **Backend API** | Node.js + Fastify / Express + TS | Alta vazão para sincronização de rotas e telemetria de campo. |
| **Banco de Dados** | PostgreSQL 16 com Prisma ORM | Confiabilidade ACID, suporte nativo a geolocalização e histórico de refis. |
| **Formulários** | React Hook Form + Zod | Validação em tempo de execução de OS, clientes e laudos de água. |
| **Cache & Estado** | TanStack Query v5 | Gerenciamento de dados de rede, paginação e mutações assíncronas. |
| **Mapeamento** | Leaflet + OpenStreetMap | Visualização geográfica dos bairros de São Luís (Calhau, Renascença, etc.). |
| **Telemetria / BI** | Recharts | Métricas de substituição de refis, ciclo de vida e faturamento. |

> **Atenção:** É proibida a substituição do PostgreSQL por Firebase ou outro NoSQL sem autorização explícita da diretoria técnica.

---

## 3. Estrutura do Monorepo para Antigravity IDE

```text
doctor-agua-360/
├── /web/                     # Aplicação SPA Frontend (React + Vite + Tailwind)
│   ├── /src/
│   │   ├── /components/     # Componentes visuais, modais e layouts
│   │   ├── /views/          # As 16 visões do sistema (10 operacionais + 6 roadmap)
│   │   ├── /data/           # Camada de mock para preview local e dados de São Luís
│   │   ├── /types/          # Tipos TypeScript espelhando os modelos Prisma
│   │   └── /hooks/          # Hooks do TanStack Query e geolocalização
│   └── package.json
├── /api/                     # API Backend (Node.js + Fastify/Express + TypeScript)
│   ├── /src/
│   │   ├── /routes/         # Endpoints REST (customers, orders, stock, filters)
│   │   ├── /services/       # Regras de negócio e cálculo de vencimento de refil
│   │   └── /integrations/   # WhatsApp Cloud API e IA DoctorBot
│   ├── /prisma/
│   │   ├── schema.prisma    # Esquema relacional PostgreSQL 16
│   │   └── migrations/      # Histórico de migrações DDL
│   └── package.json
└── /docs/                    # Manuais de engenharia, exportação e migração
    ├── ARQUITETURA_SISTEMA.md
    ├── MIGRACAO_FIELDCONTROL_QUANTOSOBRA.md
    └── GUIA_EXPORTACAO_ANTIGRAVITY.md
```

---

## 4. Regra de Ouro do Negócio: O Ciclo de Troca do Refil

O faturamento recorrente da Doctor Água depende da pontualidade da troca de elemento filtrante:
- **Prazo nominal:** 6 meses (ou 3.000 a 4.000 litros) para modelos residenciais/comerciais padrão.
- **Régua de Notificação:**
  - **-30 dias:** Primeiro alerta amigável disparado pelo WhatsApp DoctorBot.
  - **-7 dias:** Lembrete de saúde da água e link de autoagendamento ou confirmação com atendente.
  - **0 dia (Vencido):** Alerta crítico de retenção de sedimentos e cloro.
  - **+15 dias de atraso:** Priorização na fila do atendente para contato telefônico direto.
