import React, { useState } from 'react';
import { 
  FolderGit2, 
  Database, 
  Terminal, 
  Copy, 
  Check, 
  FileText, 
  Download, 
  Server, 
  Cpu, 
  CheckCircle2,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AntigravityExportView: React.FC = () => {
  const { showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'SCHEMA' | 'ANTIGRAVITY' | 'MIGRACAO' | 'SEED'>('SCHEMA');
  const [copied, setCopied] = useState(false);

  const prismaSchemaCode = `// Prisma Schema para Doctor Água 360 (São Luís–MA)
// Banco de Dados: PostgreSQL 16 · Prisma ORM v6
// Desenvolvido por ACTUS 360° · 16 Módulos & 7 Perfis RBAC
// Valores Monetários: Armazenados em centavos (Int com sufixo Cents)

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum UserRole {
  ADMIN
  GERENTE
  ATENDENTE_VENDEDOR
  FINANCEIRO
  ESTOQUISTA
  TECNICO
  CLIENTE
}

model User {
  id                  String             @id @default(uuid())
  name                String
  email               String             @unique
  passwordHash        String
  phone               String
  role                UserRole           @default(ATENDENTE_VENDEDOR)
  active              Boolean            @default(true)
  failedLoginAttempts Int                @default(0)
  lockoutUntil        DateTime?
  refreshTokens       RefreshToken[]
  userPermissions     UserPermission[]
  auditLogs           AuditLog[]
  isDeleted           Boolean            @default(false)
  deletedAt           DateTime?
}

model Customer {
  id               String                 @id @default(uuid())
  code             String                 @unique
  type             CustomerType           @default(PESSOA_FISICA)
  name             String
  document         String                 @unique // CPF/CNPJ
  phone            String                 // WhatsApp
  creditLimitCents Int                    @default(0) // Armazenado em centavos
  addresses        CustomerAddress[]      // Múltiplos endereços
  contacts         CustomerContact[]      // Múltiplos contatos
  purifiers        Purifier[]             // Múltiplos purificadores
  workOrders       WorkOrder[]
  transactions     FinancialTransaction[]
  isDeleted        Boolean                @default(false)
}

model PurifierModel {
  id                 String                     @id @default(uuid())
  brand              String                     // Everest Soft, IBBL, Europa, Consul
  modelName          String
  defaultCycleMonths Int                        @default(6)
  compatibleRefills  PurifierCompatibleRefill[] // Relação N:N
  purifiers          Purifier[]
}

model RefillModel {
  id                  String                     @id @default(uuid())
  sku                 String                     @unique
  name                String
  filtrationTech      String
  compatiblePurifiers PurifierCompatibleRefill[]
}

model WorkOrder {
  id                 String              @id @default(uuid())
  code               String              @unique // Ex: "OS-2026-0849"
  customerId         String
  assignedTechId     String?
  waterPressureBar   Float?
  tdsPpmInput        Float?              // Sólidos Totais Dissolvidos entrada
  tdsPpmOutput       Float?              // Sólidos Totais Dissolvidos saída
  laborCostCents     Int                 @default(0) // em centavos
  materialsCostCents Int                 @default(0) // em centavos
  totalCents         Int                 @default(0) // em centavos
  materialsUsed      WorkOrderMaterial[]
  checklists         WorkOrderChecklist[]
}

model StockLocation {
  id           String            @id @default(uuid())
  code         String            @unique // "LOC-MATRIZ-SLZ", "LOC-MOTO-CARLOS"
  type         StockLocationType // LOJA_MATRIZ vs VEICULO_TECNICO
  balances     StockBalance[]
}

model AuditLog {
  id            String    @id @default(uuid())
  userId        String?
  actorName     String
  actorRole     String
  action        String    // CREATE, UPDATE, DELETE, LOGIN, PERMISSION_CHANGE
  entity        String
  entityId      String
  oldValuesJson String?
  newValuesJson String?
  ipAddress     String?
  createdAt     DateTime  @default(now())
}`;

  const dockerComposeCode = `version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    container_name: doctoragua_pg16
    restart: always
    environment:
      POSTGRES_USER: doctoragua
      POSTGRES_PASSWORD: doctoragua_secure_password_2026
      POSTGRES_DB: doctoragua360_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:`;

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    showToast('Código copiado para a área de transferência!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-700 font-semibold uppercase tracking-wider">
            <FolderGit2 className="w-3.5 h-3.5 text-cyan-600" />
            Engenharia de Software · ACTUS 360°
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Arquitetura Técnica & Exportação Antigravity IDE
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Estrutura unificada monorepo com PostgreSQL 16 e Prisma ORM, pronta para continuidade do desenvolvimento e transição dos dados legados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/doctor-agua-360.zip"
            download="doctor-agua-360.zip"
            className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-md shadow-cyan-600/20 transition-all flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>Baixar Projeto Completo (ZIP)</span>
          </a>

          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-mono font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            PostgreSQL 16
          </span>
        </div>
      </div>

      {/* Regra de Preservação do Banco */}
      <div className="p-4 bg-cyan-950 text-cyan-100 rounded-xl border border-cyan-900 space-y-1.5 text-xs">
        <div className="font-bold text-white flex items-center gap-2 text-sm">
          <Database className="w-4 h-4 text-cyan-400" />
          <span>Diretriz de Banco de Dados: PostgreSQL 16 com Prisma ORM</span>
        </div>
        <p className="text-cyan-200/90 leading-relaxed">
          Conforme exigência estrita do projeto, o Doctor Água 360 foi desenhado sobre <strong>PostgreSQL 16</strong> relacional com transações ACID, índice geográfico nos bairros de São Luís e integridade referencial para laudos de qualidade de água. Não foi utilizado Firebase.
        </p>
      </div>

      {/* Navegação de Abas da Arquitetura */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveTab('SCHEMA')}
          className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'SCHEMA'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>Prisma Schema (/api/prisma)</span>
        </button>

        <button
          onClick={() => setActiveTab('ANTIGRAVITY')}
          className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'ANTIGRAVITY'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Guia Antigravity IDE</span>
        </button>

        <button
          onClick={() => setActiveTab('MIGRACAO')}
          className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'MIGRACAO'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Field Control & QuantoSobra</span>
        </button>
      </div>

      {/* Conteúdo da Aba */}
      {activeTab === 'SCHEMA' && (
        <div className="bg-slate-900 text-slate-100 rounded-xl p-5 shadow-xs border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-mono text-xs text-cyan-400">
              Arquivo: /api/prisma/schema.prisma (PostgreSQL 16)
            </div>
            <button
              onClick={() => copyCode(prismaSchemaCode)}
              className="px-3 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md transition-colors flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado!' : 'Copiar Schema'}</span>
            </button>
          </div>
          <pre className="font-mono text-xs text-slate-300 overflow-x-auto p-4 bg-slate-950 rounded-lg leading-relaxed border border-slate-800">
            {prismaSchemaCode}
          </pre>
        </div>
      )}

      {activeTab === 'ANTIGRAVITY' && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-5 text-xs text-slate-700 leading-relaxed">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyan-600" />
            Passo a Passo de Continuidade no Antigravity IDE
          </h3>

          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="font-bold text-slate-900">1. Subir Container Docker do PostgreSQL 16</span>
              <pre className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-lg overflow-x-auto">
                {dockerComposeCode}
              </pre>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="font-bold text-slate-900">2. Variáveis de Ambiente no Antigravity (.env)</span>
              <pre className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-lg overflow-x-auto">
DATABASE_URL="postgresql://doctoragua:doctoragua_secure_password_2026@localhost:5432/doctoragua360_db?schema=public"
PORT=3000
API_PORT=3333
              </pre>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="font-bold text-slate-900">3. Gerar e Aplicar Migrações Prisma</span>
              <pre className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-lg overflow-x-auto">
npx prisma migrate dev --name init_doctor_agua_schema
npx prisma generate
              </pre>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'MIGRACAO' && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-5 text-xs text-slate-700 leading-relaxed">
          <h3 className="font-bold text-slate-900 text-sm">
            Estratégia de Desativação e Migração dos Softwares Legados
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <span className="font-bold text-slate-900 block text-xs">Substituição do Field Control</span>
              <p className="text-slate-600 text-[11px]">
                O Doctor Água 360 unifica a abertura de OS, agenda de técnicos com geolocalização em São Luís e checklist técnico com medição de TDS e pressão da água na mesma base onde estão os clientes.
              </p>
              <div className="font-mono text-[10px] text-cyan-800">
                Tabela de Destino: WorkOrder + Technician + WorkOrderItem
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <span className="font-bold text-slate-900 block text-xs">Substituição do QuantoSobra</span>
              <p className="text-slate-600 text-[11px]">
                O estoque de refis (IBBL C+3, Everest Soft, Europa) agora é integrado ao ciclo semestral de vida útil do filtro, permitindo que uma OS concluída dê baixa imediata no almoxarifado da matriz.
              </p>
              <div className="font-mono text-[10px] text-cyan-800">
                Tabela de Destino: StockItem + StockMovement + FinancialRecord
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
