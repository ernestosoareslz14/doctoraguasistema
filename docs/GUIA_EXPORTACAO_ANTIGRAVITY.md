# GUIA DE CONTINUIDADE E EXPORTAÇÃO NO ANTIGRAVITY IDE
**Doctor Água 360 — ACTUS 360°**

Este documento orienta o desenvolvedor e o arquiteto sobre como clonar e continuar o desenvolvimento no **Antigravity IDE** ou qualquer ambiente local Docker/Node.js.

---

## 1. Pré-Requisitos no Antigravity IDE

- Node.js 20+ ou 22 LTS
- Docker e Docker Compose (para subir o PostgreSQL 16)
- Git e npm ou pnpm

---

## 2. Passo a Passo de Inicialização

### Passo 1: Subir o Banco PostgreSQL 16
Crie ou execute o arquivo `docker-compose.yml`:
```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    container_name: doctoragua_pg16
    restart: always
    environment:
      POSTGRES_USER: doctoragua
      POSTGRES_PASSWORD: doctoragua_secret_password
      POSTGRES_DB: doctoragua360_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

Execute:
```bash
docker compose up -d
```

### Passo 2: Configurar variáveis de ambiente (`.env`)
```env
DATABASE_URL="postgresql://doctoragua:doctoragua_secret_password@localhost:5432/doctoragua360_db?schema=public"
PORT=3000
API_PORT=3333
JWT_SECRET="doctor_agua_360_super_secret_jwt"
```

### Passo 3: Executar Migrações do Prisma ORM
```bash
cd api
npx prisma migrate dev --name init_doctor_agua_schema
npx prisma generate
```

### Passo 4: Iniciar o Frontend Vite
```bash
npm install
npm run dev
```

---

## 3. Conformidade Arquitetural
- O frontend consome tipos e estruturas idênticos aos modelos definidos em `/api/prisma/schema.prisma`.
- No modo preview no Google AI Studio, a camada `/src/data/mockDatabase.ts` espelha os dados reais de São Luís–MA (Renascença, Calhau, Cohama, etc.) com persistência local em `localStorage` para permitir interatividade completa sem dependência externa imediata.
- Todos os 16 módulos estão mapeados nas rotas do sistema.
