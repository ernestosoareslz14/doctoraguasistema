import React, { useState } from 'react';
import { 
  Users, 
  Droplets, 
  RotateCw, 
  AlertTriangle, 
  Clock, 
  Calendar, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  Plus, 
  ShieldCheck, 
  Building2, 
  User, 
  History, 
  TrendingUp, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  BarChart3,
  Lock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { determineFilterStatus, formatDaysRemaining } from '../../utils/customerEquipmentUtils';

export const DashboardView: React.FC = () => {
  const { 
    customers, 
    purifiers, 
    auditLogs,
    currentUser,
    hasPermission,
    setCurrentModule,
    setIsNewCustomerModalOpen,
    setIsNewEquipmentModalOpen,
    setEquipmentToEdit
  } = useApp();

  const [period, setPeriod] = useState<'hoje' | 'semana' | 'mes' | 'ano'>('mes');

  // Permissões de Criação e Visualização RBAC
  const canCreateCustomer = hasPermission('clientes', 'canCreate');
  const canCreateEquipment = hasPermission('equipamentos', 'canCreate');
  const canViewFinancial = hasPermission('financeiro', 'canView');
  const canViewReports = hasPermission('relatorios', 'canView');
  const canViewOrders = hasPermission('ordens_servico', 'canView');
  const canViewSales = hasPermission('vendas', 'canView');

  // Cálculos Reais a partir da Base de Dados
  const totalCustomers = customers.length;
  const totalPurifiers = purifiers.length;

  const vencidos = purifiers.filter(p => p.filterStatus === 'VENCIDO');
  const alerta7 = purifiers.filter(p => p.filterStatus === 'ALERTA_7_DIAS');
  const alerta15 = purifiers.filter(p => p.filterStatus === 'ALERTA_15_DIAS');
  const alerta30 = purifiers.filter(p => p.filterStatus === 'ALERTA_30_DIAS');
  const emDia = purifiers.filter(p => p.filterStatus === 'EM_DIA');

  // Distribuição real por marcas de purificadores
  const brandDistribution = purifiers.reduce<Record<string, number>>((acc, p) => {
    acc[p.brand] = (acc[p.brand] || 0) + 1;
    return acc;
  }, {});

  // Distribuição real por bairros de São Luís
  const districtDistribution = customers.reduce<Record<string, number>>((acc, c) => {
    acc[c.district] = (acc[c.district] || 0) + 1;
    return acc;
  }, {});

  // Atividades Recentes de Cadastros (Clientes e Equipamentos)
  const recentActivities = [
    ...customers.map(c => ({
      id: `act-cust-${c.id}`,
      type: 'CLIENTE',
      title: `Novo Cliente: ${c.name}`,
      subtitle: `${c.type === 'PESSOA_JURIDICA' ? 'Pessoa Jurídica' : 'Pessoa Física'} • Bairro ${c.district}`,
      date: c.createdAt || 'Recentemente',
      badge: c.type === 'PESSOA_JURIDICA' ? 'PJ' : 'PF',
      badgeColor: c.type === 'PESSOA_JURIDICA' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800',
    })),
    ...purifiers.map(p => ({
      id: `act-pur-${p.id}`,
      type: 'PURIFICADOR',
      title: `Equipamento: ${p.brand} ${p.model}`,
      subtitle: `Série ${p.serialNumber} • Cliente: ${p.customerName}`,
      date: p.installationDate || 'Recentemente',
      badge: p.filterStatus === 'VENCIDO' ? 'VENCIDO' : 'INSTALADO',
      badgeColor: p.filterStatus === 'VENCIDO' ? 'bg-rose-100 text-rose-800' : 'bg-cyan-100 text-cyan-800',
    }))
  ].slice(0, 6);

  return (
    <div className="space-y-5">
      {/* 1. Header de Boas-vindas com Identidade Visual Aquática */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-600 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-cyan-600/20">
            <Droplets className="w-6 h-6 fill-white/20" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
              <span>Olá, {currentUser?.name?.split(' ')[0] || 'Ernesto'}!</span>
              <span className="text-xl">👋</span>
            </h1>
            <p className="text-xs text-slate-500">
              Painel operacional da Doctor Água 360 · Perfil <strong>{currentUser?.role}</strong>
            </p>
          </div>
        </div>

        {/* Ações Rápidas no Topo (Protegidas por Permissão canCreate) */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {canCreateEquipment && (
            <button
              onClick={() => {
                setEquipmentToEdit(null);
                setIsNewEquipmentModalOpen(true);
              }}
              className="flex-1 sm:flex-none px-3.5 py-2 text-xs font-semibold text-cyan-800 bg-cyan-50 hover:bg-cyan-100 rounded-xl border border-cyan-200 shadow-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Droplets className="w-3.5 h-3.5 text-cyan-600" />
              <span>+ Equipamento</span>
            </button>
          )}

          {canCreateCustomer && (
            <button
              onClick={() => setIsNewCustomerModalOpen(true)}
              className="flex-1 sm:flex-none px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-xl shadow-md shadow-cyan-600/20 transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Novo Cliente</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Faixa de Indicadores Operacionais Reais (Banco de Dados) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Total de Clientes Cadastrados */}
        <div 
          onClick={() => setCurrentModule('clientes')}
          className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs hover:border-cyan-400 transition-all cursor-pointer group flex flex-col justify-between space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Clientes Cadastrados</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              {totalCustomers}
            </div>
            <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
              <span>{customers.filter(c => c.type === 'PESSOA_JURIDICA').length} PJ</span>
              <span>•</span>
              <span>{customers.filter(c => c.type === 'PESSOA_FISICA').length} PF</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total de Equipamentos Instalados */}
        <div 
          onClick={() => setCurrentModule('equipamentos')}
          className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs hover:border-cyan-400 transition-all cursor-pointer group flex flex-col justify-between space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Equipamentos Ativos</span>
            <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Droplets className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              {totalPurifiers}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Parque instalado em São Luís
            </div>
          </div>
        </div>

        {/* Card 3: Refis Vencidos */}
        <div 
          onClick={() => setCurrentModule('trocas_filtros')}
          className={`p-4 rounded-2xl border shadow-xs transition-all cursor-pointer group flex flex-col justify-between space-y-2 ${
            vencidos.length > 0 
              ? 'bg-rose-50/50 border-rose-200 hover:border-rose-400' 
              : 'bg-white border-slate-200/90 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-rose-700">Refis Vencidos</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-rose-700 font-mono tracking-tight">
              {vencidos.length}
            </div>
            <div className="text-[10px] text-rose-600 mt-0.5 font-medium">
              {vencidos.length > 0 ? 'Exige troca imediata' : 'Nenhum vencido'}
            </div>
          </div>
        </div>

        {/* Card 4: Trocas Previstas em 7 Dias */}
        <div 
          onClick={() => setCurrentModule('trocas_filtros')}
          className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs hover:border-amber-400 transition-all cursor-pointer group flex flex-col justify-between space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700">Vencem em 7 Dias</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-amber-700 font-mono tracking-tight">
              {alerta7.length}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Próximos agendamentos
            </div>
          </div>
        </div>

        {/* Card 5: Trocas em 15 a 30 Dias */}
        <div 
          onClick={() => setCurrentModule('trocas_filtros')}
          className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs hover:border-cyan-400 transition-all cursor-pointer group flex flex-col justify-between space-y-2 col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">Vencem em 15–30 Dias</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <RotateCw className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              {alerta15.length + alerta30.length}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {alerta15.length} em 15d • {alerta30.length} em 30d
            </div>
          </div>
        </div>
      </div>

      {/* 3. Painel de Reposição de Refis — Linha do Tempo Real */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Linha do Tempo — Reposição de Elementos Filtrantes</h2>
              <p className="text-[11px] text-slate-500">Controle automático de ciclos (6, 9 e 12 meses) conforme catálogo homologado</p>
            </div>
          </div>

          <button
            onClick={() => setCurrentModule('trocas_filtros')}
            className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 flex items-center gap-1"
          >
            <span>Ver Régua Completa</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Indicadores em 4 Blocos da Linha do Tempo */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 space-y-1">
            <span className="text-[10px] uppercase font-bold text-rose-700 tracking-wider">Vencidos</span>
            <div className="text-xl font-black text-rose-800 font-mono">{vencidos.length} equipamentos</div>
            <p className="text-[10px] text-rose-600">Substituição pendente</p>
          </div>

          <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1">
            <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">Até 7 dias</span>
            <div className="text-xl font-black text-amber-800 font-mono">{alerta7.length} equipamentos</div>
            <p className="text-[10px] text-amber-600">Contato prioritário</p>
          </div>

          <div className="p-3.5 rounded-xl border border-cyan-200 bg-cyan-50/40 space-y-1">
            <span className="text-[10px] uppercase font-bold text-cyan-700 tracking-wider">Até 15 dias</span>
            <div className="text-xl font-black text-cyan-800 font-mono">{alerta15.length} equipamentos</div>
            <p className="text-[10px] text-cyan-600">Aviso programado</p>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-600 tracking-wider">Até 30 dias</span>
            <div className="text-xl font-black text-slate-800 font-mono">{alerta30.length} equipamentos</div>
            <p className="text-[10px] text-slate-500">Monitoramento regular</p>
          </div>
        </div>
      </div>

      {/* 4. Duas Colunas: Atividade Recente de Cadastros vs. Distribuição do Parque */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Coluna Esquerda (7 colunas): Atividade Recente de Cadastros */}
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-600" />
              <h2 className="text-sm font-bold text-slate-900">Atividade Recente de Cadastros</h2>
            </div>
            <span className="text-[10px] font-mono text-slate-400">Banco de Dados Ativo</span>
          </div>

          <div className="space-y-2.5">
            {recentActivities.map(act => (
              <div 
                key={act.id} 
                className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    act.type === 'CLIENTE' ? 'bg-blue-50 text-blue-700' : 'bg-cyan-50 text-cyan-700'
                  }`}>
                    {act.type === 'CLIENTE' ? <User className="w-4 h-4" /> : <Droplets className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{act.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{act.subtitle}</p>
                  </div>
                </div>

                <div className="text-right shrink-0 pl-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${act.badgeColor}`}>
                    {act.badge}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between text-xs">
            <button
              onClick={() => setCurrentModule('clientes')}
              className="text-cyan-700 font-semibold hover:underline flex items-center gap-1"
            >
              <span>Ver todos os clientes ({customers.length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setCurrentModule('equipamentos')}
              className="text-cyan-700 font-semibold hover:underline flex items-center gap-1"
            >
              <span>Ver todos os purificadores ({purifiers.length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Coluna Direita (5 colunas): Distribuição por Marca e Bairros */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-600" />
              <h2 className="text-sm font-bold text-slate-900">Parque por Marca & Localização</h2>
            </div>
            <span className="text-[10px] font-mono text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded">São Luís</span>
          </div>

          {/* Marcas de Purificadores */}
          <div className="space-y-2">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Distribuição por Fabricante
            </span>
            <div className="space-y-1.5">
              {Object.entries(brandDistribution).map(([brand, count]) => {
                const percent = Math.round((count / (totalPurifiers || 1)) * 100);
                return (
                  <div key={brand} className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{brand}</span>
                      <span className="text-slate-500 font-mono">{count} un ({percent}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-cyan-500 rounded-full" 
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Principais Bairros Atendidos */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Bairros com Maior Concentração
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(districtDistribution).slice(0, 5).map(([district, count]) => (
                <span 
                  key={district}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-medium flex items-center gap-1.5"
                >
                  <MapPin className="w-3 h-3 text-cyan-600" />
                  <span>{district}</span>
                  <strong className="text-slate-900 font-mono">({count})</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Seção de Conformidade com o Roadmap: Módulos de Vendas, OS e Financeiro */}
      <div className="p-5 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-slate-50 via-white to-slate-50 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-400" />
            <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
              Status das Funcionalidades Futuras (Roadmap de Implantação)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
            Transparência Técnica · Sem Dados Fictícios
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Conforme as diretrizes do projeto, <strong>indicadores de vendas, ordens de serviço e financeiro</strong> serão ativados nas respectivas etapas de implementação (Etapa 4: Ordens de Serviço & Rotas; Etapa 5: Vendas, Estoque & Financeiro). Nenhuma métrica artificial é exibida para assegurar total integridade com a base de dados real do PostgreSQL 16.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {canViewOrders && (
            <div 
              onClick={() => setCurrentModule('ordens_servico')}
              className="p-3 bg-white border border-slate-200 rounded-xl cursor-pointer hover:border-cyan-300 transition-colors"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Etapa 4</span>
              <span className="font-bold text-slate-800 text-xs block mt-0.5">Ordens de Serviço & Rotas</span>
              <span className="text-[10px] text-cyan-600 hover:underline">Acessar ordens de serviço →</span>
            </div>
          )}

          {canViewFinancial && (
            <div 
              onClick={() => setCurrentModule('financeiro')}
              className="p-3 bg-white border border-slate-200 rounded-xl cursor-pointer hover:border-cyan-300 transition-colors"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Etapa 5</span>
              <span className="font-bold text-slate-800 text-xs block mt-0.5">Financeiro, Boletos & ERP</span>
              <span className="text-[10px] text-cyan-600 hover:underline">Acessar financeiro →</span>
            </div>
          )}

          {canViewSales && (
            <div 
              onClick={() => setCurrentModule('vendas')}
              className="p-3 bg-white border border-slate-200 rounded-xl cursor-pointer hover:border-cyan-300 transition-colors"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Etapa 5</span>
              <span className="font-bold text-slate-800 text-xs block mt-0.5">Vendas & Balcão PDV</span>
              <span className="text-[10px] text-cyan-600 hover:underline">Acessar vendas →</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
