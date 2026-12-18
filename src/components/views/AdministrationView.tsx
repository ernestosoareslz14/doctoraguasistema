import React, { useState } from 'react';
import { 
  Users, 
  ShieldCheck, 
  History, 
  KeyRound, 
  Plus, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  RotateCcw, 
  Edit2, 
  Trash2, 
  Lock, 
  Unlock, 
  RefreshCw, 
  ChevronRight, 
  Info,
  Clock,
  Sparkles,
  Sliders,
  Check,
  X,
  Database,
  Target
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User, Role, ModulePermission } from '../../types';
import { CommercialGoalsAdminPanel } from './CommercialGoalsAdminPanel';
import { RBAC_ROLE_LABELS, RBAC_ROLE_OPTIONS } from '../../data/rbacDefaults';
import {
  buildCustomerLgpdExcelCsv,
  computeObjectDiff,
  filterAuditLogs,
} from '../../services/auditLgpdBackupService';
import { DataImportPanel } from './DataImportPanel';
import { buildLast6MonthsAiHistory } from '../../services/aiQuotaService';

export const AdministrationView: React.FC = () => {
  const { 
    users, 
    addUser, 
    updateUser, 
    toggleUserStatus, 
    resetUserPassword, 
    deleteUser,
    currentUser,
    rolePermissions,
    updateRolePermission,
    auditLogs,
    customers,
    backupLogs,
    backupOverdueInfo,
    registerBackupExecutionAction,
    anonymizeCustomerLgpdAction,
    exportCustomerLgpdPackageAction,
    aiUsageRecords,
    aiQuotaConfig,
    aiMonthlySummary,
    updateAiQuotaConfigAction,
    sessionToken,
    sessionExpiresAt,
    renewSession,
    setCurrentModule,
    showToast
  } = useApp();

  const isAdminUser = currentUser?.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'usuarios' | 'permissoes' | 'metas' | 'auditoria' | 'seguranca' | 'importacao'>('usuarios');
  
  // Filtros de Usuários
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modais de Usuário
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  // Formulário Novo Usuário
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<Role>('ATENDENTE_VENDEDOR');

  // Matriz de Permissões: Perfil selecionado
  const [selectedRoleForMatrix, setSelectedRoleForMatrix] = useState<Role>('GERENTE');

  // Trilha de Auditoria: Filtros (Usuário, Período, Entidade, Ação)
  const [auditFilterAction, setAuditFilterAction] = useState<string>('TODAS');
  const [auditFilterEntity, setAuditFilterEntity] = useState<string>('TODAS');
  const [auditFilterActor, setAuditFilterActor] = useState<string>('');
  const [auditStartDate, setAuditStartDate] = useState<string>('');
  const [auditEndDate, setAuditEndDate] = useState<string>('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // LGPD Cliente selecionado
  const [lgpdCustomerId, setLgpdCustomerId] = useState<string>('');

  // Filtragem de Usuários
  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || user.role === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || 
                          (statusFilter === 'ACTIVE' && user.active) || 
                          (statusFilter === 'INACTIVE' && !user.active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) {
      showToast('Preencha os campos obrigatórios.', 'alert');
      return;
    }

    addUser({
      name: newUserName,
      email: newUserEmail,
      phone: newUserPhone || '(98) 98800-0000',
      role: newUserRole,
      active: true,
    });

    setNewUserName('');
    setNewUserEmail('');
    setNewUserPhone('');
    setIsAddUserModalOpen(false);
  };

  const handleSaveEditUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToEdit) return;

    updateUser(userToEdit.id, {
      name: userToEdit.name,
      email: userToEdit.email,
      phone: userToEdit.phone,
      role: userToEdit.role,
    });

    setIsEditUserModalOpen(false);
    setUserToEdit(null);
  };

  const moduleDisplayList: { id: string; label: string; desc: string }[] = [
    { id: 'dashboard', label: 'Dashboard Executivo', desc: 'KPIs, faturamento e resumos operacionais' },
    { id: 'clientes', label: 'Clientes & CRM', desc: 'Cadastros PF/PJ, múltiplos endereços e contatos' },
    { id: 'equipamentos', label: 'Equipamentos & Modelos', desc: 'Purificadores instalados e compatibilidades' },
    { id: 'trocas_filtros', label: 'Trocas de Filtros', desc: 'Controle preditivo semestral e alertas' },
    { id: 'ordens_servico', label: 'Ordens de Serviço', desc: 'Abertura, laudos TDS e finalização de campo' },
    { id: 'tecnicos', label: 'Técnicos & Frota', desc: 'Escala, motos e acompanhamento de equipe' },
    { id: 'agenda_rotas', label: 'Agenda & Rotas', desc: 'Despacho georreferenciado em São Luís' },
    { id: 'estoque', label: 'Estoque & Peças', desc: 'Depósito Matriz e estoque nas motos/vans' },
    { id: 'pdv', label: 'PDV / Caixa', desc: 'Frente de caixa rápida, cupom 80mm e movimento de turno' },
    { id: 'pdv_abrir_caixa', label: 'PDV · Abrir Caixa', desc: 'Autorização para abertura de turno de caixa' },
    { id: 'pdv_fechar_caixa', label: 'PDV · Fechar Caixa', desc: 'Autorização para conferência e fechamento de caixa' },
    { id: 'pdv_desconto', label: 'PDV · Descontos', desc: 'Aplicar desconto (Aprovar = liberar acima do limite)' },
    { id: 'pdv_cancelar_venda', label: 'PDV · Cancelar Venda', desc: 'Cancelar venda com estorno de estoque e financeiro' },
    { id: 'vendas', label: 'Vendas & PDV', desc: 'Balcão, frente de caixa e orçamentos' },
    { id: 'financeiro', label: 'Financeiro & ERP', desc: 'Contas a pagar/receber, DRE e boletos/PIX' },
    { id: 'ia_whatsapp', label: 'DoctorBot IA & WhatsApp', desc: 'Disparos preditivos e autoatendimento' },
    { id: 'assistente_gerencial', label: 'Assistente Gerencial IA', desc: 'Consultas gerenciais seguras com function calling (Admin e Gerente)' },
    { id: 'portal_cliente', label: 'Portal do Cliente', desc: 'Acesso exclusivo do cliente a seus dados' },
    { id: 'relatorios', label: 'Relatórios & BI', desc: 'Indicadores analíticos e métricas executivas' },
    { id: 'administracao', label: 'Administração & Segurança', desc: 'Controle de usuários, permissões e auditoria' },
    { id: 'admin_auditoria', label: 'Auditoria Imutável', desc: 'Visualizar trilha de auditoria e diffs (exclusivo Administrador)' },
    { id: 'admin_backup', label: 'Backup Diário PostgreSQL', desc: 'Monitoramento de backups e alerta 24h (exclusivo Administrador)' },
    { id: 'admin_lgpd', label: 'LGPD Titulares', desc: 'Exportação e anonimização de clientes (exclusivo Administrador)' },
    { id: 'admin_importacao', label: 'Importação de Dados', desc: 'Migração CSV/Excel Field Control e QuantoSobra (exclusivo Admin)' },
  ];

  const roleLabels: Record<Role, string> = RBAC_ROLE_LABELS;

  const roleColors: Record<Role, string> = {
    ADMIN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    GERENTE: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    ATENDENTE_VENDEDOR: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    FINANCEIRO: 'bg-amber-50 text-amber-700 border-amber-200',
    ESTOQUISTA: 'bg-purple-50 text-purple-700 border-purple-200',
    TECNICO: 'bg-sky-50 text-sky-700 border-sky-200',
    CLIENTE: 'bg-rose-50 text-rose-700 border-rose-200',
    GESTOR: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    ATENDENTE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Visão */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#006282]">
            Segurança, Acessos & Auditoria
          </div>
          <h1 className="da-title-main">
            Usuários, Permissões & Configurações
          </h1>
          <p className="text-sm text-[#64748B]">
            Controle de acesso individual, sessões JWT, matriz de permissões por módulo e trilha de auditoria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {currentUser?.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setCurrentModule('antigravity_export')}
              className="h-9 px-3.5 bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] font-semibold text-[13px] rounded-[10px] transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Database className="w-4 h-4 text-[#006282]" />
              <span>Infraestrutura & DB</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsAddUserModalOpen(true)}
            className="h-9 px-4 bg-[#006282] hover:bg-[#004E68] text-white font-semibold text-sm rounded-[10px] transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Usuário</span>
          </button>
        </div>
      </div>

      {/* Tabs de Navegação */}
      <div className="flex border-b border-[#E2E8F0] gap-2 bg-white px-4 rounded-xl shadow-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('usuarios')}
          className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'usuarios'
              ? 'border-cyan-600 text-cyan-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Usuários do Sistema ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('permissoes')}
          className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'permissoes'
              ? 'border-cyan-600 text-cyan-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Matriz de Perfis e Permissões</span>
        </button>

        <button
          onClick={() => setActiveTab('metas')}
          className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'metas'
              ? 'border-[#006282] text-[#006282]'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Metas Comerciais</span>
        </button>

        <button
          onClick={() => setActiveTab('auditoria')}
          className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'auditoria'
              ? 'border-cyan-600 text-cyan-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Trilha de Auditoria ({auditLogs.length})</span>
        </button>

        {isAdminUser && (
          <button
            onClick={() => setActiveTab('importacao')}
            className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'importacao'
                ? 'border-[#006282] text-[#006282]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Importação de Dados</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('seguranca')}
          className={`py-3.5 px-4 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'seguranca'
              ? 'border-cyan-600 text-cyan-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Sessão & Políticas</span>
        </button>
      </div>

      {/* ABA 1: USUÁRIOS DO SISTEMA */}
      {activeTab === 'usuarios' && (
        <div className="space-y-4">
          {/* Métricas Rápidas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xs">
              <span className="text-[11px] text-slate-500 font-medium">Total de Contas</span>
              <div className="text-xl font-bold text-slate-900 mt-0.5">{users.length}</div>
            </div>
            <div className="p-3.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xs">
              <span className="text-[11px] text-emerald-600 font-medium">Contas Ativas</span>
              <div className="text-xl font-bold text-emerald-700 mt-0.5">{users.filter(u => u.active).length}</div>
            </div>
            <div className="p-3.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xs">
              <span className="text-[11px] text-rose-600 font-medium">Contas Desativadas</span>
              <div className="text-xl font-bold text-rose-700 mt-0.5">{users.filter(u => !u.active).length}</div>
            </div>
            <div className="p-3.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xs">
              <span className="text-[11px] text-cyan-600 font-medium">Perfis no Sistema</span>
              <div className="text-xl font-bold text-cyan-700 mt-0.5">7 Perfis</div>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome ou e-mail..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              {/* Filtro Perfil */}
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 focus:outline-none"
              >
                <option value="ALL">Todos os Perfis</option>
                {RBAC_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.role} value={opt.role}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Filtro Status */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 focus:outline-none"
              >
                <option value="ALL">Todos os Status</option>
                <option value="ACTIVE">Apenas Ativos</option>
                <option value="INACTIVE">Apenas Desativados</option>
              </select>
            </div>
          </div>

          {/* Tabela de Usuários */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4">Usuário</th>
                    <th className="py-3 px-4">Perfil / Cargo</th>
                    <th className="py-3 px-4">Telefone (WhatsApp)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Último Login</th>
                    <th className="py-3 px-4 text-right">Ações de Segurança</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => {
                    const isSelf = currentUser?.id === user.id;
                    return (
                      <tr key={user.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                              {user.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{user.name}</span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.2 bg-cyan-100 text-cyan-800 text-[9px] font-bold rounded">
                                    Você
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 da-tabular">{user.email}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${roleColors[user.role] || 'bg-slate-50 text-slate-600'}`}>
                            {roleLabels[user.role] || user.role}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 da-tabular text-[11px] text-slate-700">
                          {user.phone}
                        </td>

                        <td className="py-3.5 px-4">
                          {user.active ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-rose-700 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-full bg-rose-500" />
                              Desativado
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-[11px] text-slate-500">
                          {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Nunca acessou'}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Toggle Ativar/Desativar */}
                            <button
                              type="button"
                              onClick={() => toggleUserStatus(user.id)}
                              disabled={isSelf}
                              title={user.active ? 'Desativar Conta' : 'Ativar Conta'}
                              className={`p-1.5 rounded-lg border transition-all ${
                                user.active 
                                  ? 'text-amber-600 hover:bg-amber-50 border-amber-200' 
                                  : 'text-emerald-600 hover:bg-emerald-50 border-emerald-200'
                              } disabled:opacity-30 disabled:cursor-not-allowed`}
                            >
                              {user.active ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                            </button>

                            {/* Redefinir Senha */}
                            <button
                              type="button"
                              onClick={() => resetUserPassword(user.id)}
                              title="Redefinir senha para padrão (DoctorAgua2026!)"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>

                            {/* Editar */}
                            <button
                              type="button"
                              onClick={() => {
                                setUserToEdit(user);
                                setIsEditUserModalOpen(true);
                              }}
                              title="Editar Dados do Usuário"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-cyan-50 hover:text-cyan-700 transition-all"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Excluir (Não permite excluir a si mesmo) */}
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Confirma a exclusão lógica do usuário "${user.name}"?`)) {
                                  deleteUser(user.id);
                                }
                              }}
                              disabled={isSelf}
                              title="Exclusão Lógica"
                              className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: MATRIZ DE PERFIS E PERMISSÕES (RBAC) */}
      {activeTab === 'permissoes' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Matriz Granular de Acesso por Módulo (RBAC)
                </h2>
                <p className="text-xs text-slate-500">
                  Defina permissões de Visualizar, Criar, Editar, Excluir e Aprovar para cada um dos 7 perfis.
                </p>
              </div>

              {/* Seletor de Perfil Ativo na Matriz */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Perfil:</span>
                <select
                  value={selectedRoleForMatrix}
                  onChange={(e) => setSelectedRoleForMatrix(e.target.value as Role)}
                  className="text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  {RBAC_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.role} value={opt.role}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Aviso especial para Admin, Técnico e Cliente */}
            {selectedRoleForMatrix === 'ADMIN' && (
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>O perfil <strong>Administrador</strong> possui acesso total e irrestrito permanente ao sistema por definição de segurança.</span>
              </div>
            )}

            {selectedRoleForMatrix === 'TECNICO' && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-center gap-2">
                <Info className="w-4 h-4 text-sky-600 shrink-0" />
                <span>O perfil <strong>Técnico</strong> opera no app de campo e acessa estritamente as ordens atribuídas a ele, sem visibilidade financeira ou cadastral geral.</span>
              </div>
            )}

            {selectedRoleForMatrix === 'CLIENTE' && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center gap-2">
                <Info className="w-4 h-4 text-rose-600 shrink-0" />
                <span>O perfil <strong>Cliente</strong> possui acesso isolado ao Portal do Cliente para consultar purificadores, faturas e solicitar trocas de refis.</span>
              </div>
            )}

            {/* Tabela de Matriz */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Módulo do Sistema</th>
                    <th className="py-3 px-4 text-center">Visualizar</th>
                    <th className="py-3 px-4 text-center">Criar</th>
                    <th className="py-3 px-4 text-center">Editar</th>
                    <th className="py-3 px-4 text-center">Excluir</th>
                    <th className="py-3 px-4 text-center">Aprovar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {moduleDisplayList.map((m) => {
                    const currentPerms = rolePermissions[selectedRoleForMatrix]?.[m.id] || {
                      canView: false,
                      canCreate: false,
                      canEdit: false,
                      canDelete: false,
                      canApprove: false,
                    };

                    const handleToggle = (action: keyof ModulePermission) => {
                      if (selectedRoleForMatrix === 'ADMIN') return; // Admin não altera
                      updateRolePermission(selectedRoleForMatrix, m.id, {
                        [action]: !currentPerms[action]
                      });
                    };

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{m.label}</div>
                          <div className="text-[10px] text-slate-400">{m.desc}</div>
                        </td>

                        {(['canView', 'canCreate', 'canEdit', 'canDelete', 'canApprove'] as (keyof ModulePermission)[]).map((action) => {
                          const isChecked = currentPerms[action];
                          return (
                            <td key={action} className="py-3 px-4 text-center">
                              <button
                                type="button"
                                disabled={selectedRoleForMatrix === 'ADMIN'}
                                onClick={() => handleToggle(action)}
                                className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-all ${
                                  isChecked 
                                    ? 'bg-cyan-600 text-white shadow-xs' 
                                    : 'bg-slate-100 text-slate-300 hover:bg-slate-200'
                                } disabled:opacity-80 disabled:cursor-default`}
                              >
                                {isChecked ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <X className="w-3 h-3 text-slate-400" />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>As permissões são persistidas e aplicadas imediatamente às rotas da aplicação.</span>
              <button
                onClick={() => showToast('Permissões confirmadas e ativas no sistema.', 'success')}
                className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800 transition-colors"
              >
                Salvar Matriz do Perfil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: TRILHA DE AUDITORIA (EXCLUSIVO ADMINISTRADOR) */}
      {activeTab === 'auditoria' && (
        !isAdminUser ? (
          <div className="bg-white rounded-xl border border-rose-200 p-8 text-center text-xs space-y-2">
            <ShieldCheck className="w-8 h-8 text-rose-600 mx-auto" />
            <div className="font-bold text-slate-900">Acesso Restrito ao Administrador</div>
            <p className="text-slate-600">Somente o perfil Administrador pode consultar a trilha imutável de auditoria.</p>
          </div>
        ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Trilha Imutável de Auditoria (America/Fortaleza)</h2>
                <p className="text-xs text-slate-500">Registros protegidos contra edição ou exclusão, com autor, IP, entidade, ação e diff campo a campo.</p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Somente Leitura · Imutável
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
              <input
                type="text"
                placeholder="Filtrar por usuário ou ID..."
                value={auditFilterActor}
                onChange={(e) => setAuditFilterActor(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
              />
              <input
                type="date"
                value={auditStartDate}
                onChange={(e) => setAuditStartDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
                title="Data inicial"
              />
              <input
                type="date"
                value={auditEndDate}
                onChange={(e) => setAuditEndDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
                title="Data final"
              />
              <select
                value={auditFilterEntity}
                onChange={(e) => setAuditFilterEntity(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
              >
                <option value="TODAS">Todas as Entidades</option>
                <option value="Customer">Clientes</option>
                <option value="Purifier">Equipamentos</option>
                <option value="WorkOrder">Ordens de Serviço</option>
                <option value="StockItem">Estoque</option>
                <option value="Sale">Vendas</option>
                <option value="FinancialTransaction">Financeiro</option>
                <option value="User">Usuários</option>
                <option value="RolePermission">Permissões</option>
              </select>
              <select
                value={auditFilterAction}
                onChange={(e) => setAuditFilterAction(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
              >
                <option value="TODAS">Todas as Ações</option>
                <option value="CREATE">Criações</option>
                <option value="UPDATE">Edições</option>
                <option value="DELETE">Exclusões</option>
                <option value="APPROVE">Aprovações</option>
                <option value="PERMISSION_CHANGE">Permissões</option>
                <option value="LGPD_ANONYMIZE">Anonimização LGPD</option>
                <option value="LOGIN">Logins</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Data / Hora (Fortaleza)</th>
                    <th className="py-3 px-4">Autor</th>
                    <th className="py-3 px-4">Ação</th>
                    <th className="py-3 px-4">Entidade / ID</th>
                    <th className="py-3 px-4">Endereço IP</th>
                    <th className="py-3 px-4 text-right">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filterAuditLogs(auditLogs, {
                    actorQuery: auditFilterActor,
                    startDate: auditStartDate,
                    endDate: auditEndDate,
                    entity: auditFilterEntity,
                    action: auditFilterAction,
                  }).map((log) => {
                      const isExpanded = expandedLogId === log.id;
                      const diffMap = log.diffJson
                        ? (() => { try { return JSON.parse(log.diffJson); } catch { return {}; } })()
                        : computeObjectDiff(log.oldValuesJson, log.newValuesJson);
                      return (
                        <React.Fragment key={log.id}>
                          <tr className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap da-tabular">
                              {log.timestampFortaleza || new Date(log.createdAt).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{log.actorName}</div>
                              <span className="text-[10px] text-slate-400 da-tabular">{log.actorRole}</span>
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-3 px-4 da-tabular text-[11px] text-cyan-800">
                              {log.entity} ({log.entityId})
                            </td>
                            <td className="py-3 px-4 da-tabular text-[11px] text-slate-500">
                              {log.ipAddress || '127.0.0.1'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                                className="text-cyan-700 hover:text-cyan-900 font-semibold text-[11px] underline"
                              >
                                {isExpanded ? 'Ocultar Diff' : 'Ver Diff'}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-slate-900 text-slate-200 text-[11px]">
                              <td colSpan={6} className="p-4 space-y-3">
                                <div className="font-bold text-cyan-400">Alterações Detectadas (Diff Campo a Campo):</div>
                                {Object.keys(diffMap).length > 0 && (
                                  <div className="bg-slate-950 rounded-lg border border-slate-800 divide-y divide-slate-800">
                                    {Object.entries(diffMap).map(([field, vals]: [string, any]) => (
                                      <div key={field} className="p-2 flex flex-wrap items-center gap-2 text-[11px] da-tabular">
                                        <span className="font-bold text-cyan-300">{field}:</span>
                                        <span className="text-rose-300 line-through">{JSON.stringify(vals?.old)}</span>
                                        <span className="text-slate-500">→</span>
                                        <span className="text-emerald-300">{JSON.stringify(vals?.new)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {log.oldValuesJson && (
                                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                                      <div className="text-[10px] uppercase text-rose-400 font-bold mb-1">Snapshot Anterior:</div>
                                      <pre className="da-tabular text-[10px] overflow-x-auto text-slate-300">
                                        {log.oldValuesJson}
                                      </pre>
                                    </div>
                                  )}
                                  {log.newValuesJson && (
                                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                                      <div className="text-[10px] uppercase text-emerald-400 font-bold mb-1">Snapshot Novo:</div>
                                      <pre className="da-tabular text-[10px] overflow-x-auto text-slate-300">
                                        {log.newValuesJson}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        )
      )}

      {/* ABA 4: SESSÃO E POLÍTICAS DE SEGURANÇA */}
      {activeTab === 'seguranca' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card Sessão JWT Ativa */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-cyan-700 font-bold text-sm">
              <KeyRound className="w-4 h-4" />
              <span>Sessão JWT e Tokens Atuais</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Usuário Logado:</span>
                <span className="font-bold text-slate-900">{currentUser?.name} ({currentUser?.role})</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Access Token JWT:</span>
                <span className="da-tabular text-[11px] text-cyan-800 bg-white px-2 py-0.5 rounded border border-slate-200 truncate max-w-[200px]">
                  {sessionToken || 'Não emitido'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Expiração da Sessão:</span>
                <span className="da-tabular text-slate-700">
                  {sessionExpiresAt ? new Date(sessionExpiresAt).toLocaleTimeString('pt-BR') : '8 horas'}
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={renewSession}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renovar Sessão (+8 Horas)</span>
              </button>
            </div>
          </div>

          {/* Políticas Ativas no PostgreSQL 16 */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>Políticas de Segurança em Vigor</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl space-y-1">
                <div className="font-bold text-emerald-900">Proteção contra Brute-Force (Lockout)</div>
                <p className="text-emerald-700 text-[11px]">
                  Após 5 tentativas falhas de login consecutivas, a conta do usuário é bloqueada temporariamente por 30 segundos, registrando alerta na trilha de auditoria.
                </p>
              </div>

              <div className="p-3 bg-cyan-50/60 border border-cyan-100 rounded-xl space-y-1">
                <div className="font-bold text-cyan-900">Exclusão Lógica (Soft Delete)</div>
                <p className="text-cyan-700 text-[11px]">
                  Cadastros mestres utilizam <code className="bg-white px-1 py-0.5 rounded border text-cyan-900">isDeleted</code> e <code className="bg-white px-1 py-0.5 rounded border text-cyan-900">deletedAt</code> para nunca quebrar integridade referencial histórica de atendimentos em São Luís.
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="font-bold text-slate-900">Integridade de Moeda em Centavos</div>
                <p className="text-slate-600 text-[11px]">
                  100% dos valores no schema do banco são números inteiros representando centavos (ex: R$ 195,00 = 19500), eliminando perdas contábeis.
                </p>
              </div>
            </div>
          </div>

          {/* BACKUP DIÁRIO POSTGRESQL (EXCLUSIVO ADMINISTRADOR) */}
          {isAdminUser && (
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#006282]">Backup Diário PostgreSQL (pg_dump)</div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${backupOverdueInfo.overdue ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {backupOverdueInfo.overdue ? 'ALERTA: > 24h sem backup' : 'Em dia (< 24h)'}
                </span>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  Último backup bem-sucedido:{' '}
                  <strong>
                    {backupOverdueInfo.lastSuccess
                      ? new Date(backupOverdueInfo.lastSuccess.startedAt).toLocaleString('pt-BR')
                      : 'Nenhum registro'}
                  </strong>
                </div>
                <div>Retenção: <strong>7 diários + 4 semanais</strong> · Guia: <code className="bg-slate-100 px-1 rounded">docs/restauracao-backup.md</code> (RTO até 24h úteis)</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => registerBackupExecutionAction({ status: 'SUCESSO', destinationType: 'LOCAL' })}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#006282] text-white rounded-lg hover:bg-[#004d66]"
                >
                  Registrar Backup Local (OK)
                </button>
                <button
                  type="button"
                  onClick={() => registerBackupExecutionAction({ status: 'FALHA', destinationType: 'S3', errorMessage: 'Simulação de falha de rede S3' })}
                  className="px-3 py-1.5 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-100"
                >
                  Simular Falha
                </button>
              </div>
              {backupLogs.length > 0 && (
                <div className="divide-y divide-slate-100 text-[11px] border-t border-slate-100 pt-2 max-h-36 overflow-y-auto">
                  {backupLogs.slice(0, 5).map((b) => (
                    <div key={b.id} className="py-1.5 flex justify-between da-tabular">
                      <span>{b.fileName} ({b.destinationType})</span>
                      <strong className={b.status === 'SUCESSO' ? 'text-emerald-700' : 'text-rose-600'}>{b.status}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LGPD — EXPORTAÇÃO E ANONIMIZAÇÃO DE TITULARES (EXCLUSIVO ADMINISTRADOR) */}
          {isAdminUser && (
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="font-bold text-sm text-slate-900">LGPD · Portabilidade & Anonimização de Clientes</div>
              <p className="text-xs text-slate-500">
                Exporte todos os dados do titular (JSON/Excel) ou execute anonimização irreversível preservando os lançamentos financeiros obrigatórios.
              </p>
              <select
                value={lgpdCustomerId}
                onChange={(e) => setLgpdCustomerId(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl text-xs bg-white"
              >
                <option value="">Selecione um cliente...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.document}) {c.isAnonymized ? '— [ANONIMIZADO]' : ''}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!lgpdCustomerId}
                  onClick={() => {
                    const pkg = exportCustomerLgpdPackageAction(lgpdCustomerId);
                    if (!pkg) return;
                    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `lgpd-cliente-${lgpdCustomerId}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 disabled:opacity-50"
                >
                  Exportar Dados (JSON)
                </button>
                <button
                  type="button"
                  disabled={!lgpdCustomerId}
                  onClick={() => {
                    const pkg = exportCustomerLgpdPackageAction(lgpdCustomerId);
                    if (!pkg) return;
                    const csv = buildCustomerLgpdExcelCsv(pkg);
                    const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `lgpd-cliente-${lgpdCustomerId}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
                >
                  Exportar Dados (Excel)
                </button>
                <button
                  type="button"
                  disabled={!lgpdCustomerId}
                  onClick={() => anonymizeCustomerLgpdAction(lgpdCustomerId)}
                  className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50"
                >
                  Anonimizar Cliente (LGPD)
                </button>
              </div>
            </div>
          )}

          {/* CONTROLE DE CONSUMO DE IA — FRANQUIA MENSAL (EXCLUSIVO ADMINISTRADOR) */}
          {isAdminUser && (() => {
            const history6m = buildLast6MonthsAiHistory(aiUsageRecords);
            return (
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[#006282]">Controle de Consumo de IA (Franquia Mensal)</div>
                    <p className="text-xs text-slate-500">Consumo separado por DoctorBot e Assistente Gerencial, alertas em 80% / 100% e histórico de 6 meses.</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    aiMonthlySummary.alertLevel === 'ESTOURADA_100'
                      ? 'bg-rose-100 text-rose-800'
                      : aiMonthlySummary.alertLevel === 'ALERTA_80'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {aiMonthlySummary.alertLevel === 'ESTOURADA_100'
                      ? `ALERTA 100% (${aiMonthlySummary.maxUsagePercent}%)`
                      : aiMonthlySummary.alertLevel === 'ALERTA_80'
                      ? `ALERTA 80% (${aiMonthlySummary.maxUsagePercent}%)`
                      : `Normal (${aiMonthlySummary.maxUsagePercent}%)`}
                  </span>
                </div>

                {/* Configurador */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Franquia Mensal (Tokens)</label>
                    <input
                      type="number"
                      min="1000"
                      step="1000"
                      value={aiQuotaConfig.monthlyTokenLimit}
                      onChange={(e) => updateAiQuotaConfigAction({ monthlyTokenLimit: Number(e.target.value) || 500000 })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white da-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Franquia Mensal (Interações)</label>
                    <input
                      type="number"
                      min="50"
                      step="50"
                      value={aiQuotaConfig.monthlyInteractionLimit}
                      onChange={(e) => updateAiQuotaConfigAction({ monthlyInteractionLimit: Number(e.target.value) || 2000 })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white da-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Ao Atingir 100%</label>
                    <select
                      value={aiQuotaConfig.overflowBehavior}
                      onChange={(e) => updateAiQuotaConfigAction({ overflowBehavior: e.target.value as 'CONTINUAR_E_REGISTRAR' | 'LIMITAR_BLOQUEAR' })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="CONTINUAR_E_REGISTRAR">Continuar e registrar excedente</option>
                      <option value="LIMITAR_BLOQUEAR">Limitar (bloquear novas interações)</option>
                    </select>
                  </div>
                </div>

                {/* Consumo do Mês */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs da-tabular">
                  <div className="p-3 rounded-xl border border-slate-200">
                    <div className="text-slate-500">DoctorBot (Mês)</div>
                    <div className="text-base font-bold text-slate-900">{aiMonthlySummary.doctorBotTokens.toLocaleString('pt-BR')} tokens</div>
                    <div className="text-[11px] text-slate-500">{aiMonthlySummary.doctorBotInteractions} interações</div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200">
                    <div className="text-slate-500">Assistente Gerencial (Mês)</div>
                    <div className="text-base font-bold text-[#006282]">{aiMonthlySummary.assistantTokens.toLocaleString('pt-BR')} tokens</div>
                    <div className="text-[11px] text-slate-500">{aiMonthlySummary.assistantInteractions} interações</div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200">
                    <div className="text-slate-500">Uso Total & Excedente</div>
                    <div className="text-base font-bold text-slate-900">{aiMonthlySummary.maxUsagePercent}% da franquia</div>
                    <div className="text-[11px] text-rose-600">
                      {aiMonthlySummary.overageTokens > 0 ? `Excedente: ${aiMonthlySummary.overageTokens.toLocaleString('pt-BR')} tokens` : 'Dentro da franquia'}
                    </div>
                  </div>
                </div>

                {/* Histórico Últimos 6 Meses */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-[11px] border-collapse da-tabular">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                        <th className="py-2 px-3">Mês</th>
                        <th className="py-2 px-3 text-right">DoctorBot (Tokens / Int.)</th>
                        <th className="py-2 px-3 text-right">Assistente (Tokens / Int.)</th>
                        <th className="py-2 px-3 text-right">Total Tokens</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history6m.map((h) => (
                        <tr key={h.monthKey}>
                          <td className="py-2 px-3 font-semibold">{h.label}</td>
                          <td className="py-2 px-3 text-right">{h.doctorBotTokens.toLocaleString('pt-BR')} / {h.doctorBotInteractions}</td>
                          <td className="py-2 px-3 text-right">{h.assistantTokens.toLocaleString('pt-BR')} / {h.assistantInteractions}</td>
                          <td className="py-2 px-3 text-right font-bold">{h.totalTokens.toLocaleString('pt-BR')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ABA: METAS COMERCIAIS */}
      {activeTab === 'metas' && <CommercialGoalsAdminPanel />}

      {/* ABA: IMPORTAÇÃO DE DADOS (ADMIN) */}
      {activeTab === 'importacao' && <DataImportPanel />}

      {/* MODAL: NOVO USUÁRIO */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Cadastrar Novo Usuário</h3>
              <button 
                onClick={() => setIsAddUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="ex: Mariana Carvalho"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">E-mail Corporativo</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="ex: mariana@doctoragua.com.br"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Telefone / WhatsApp</label>
                <input
                  type="text"
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                  placeholder="(98) 99999-0000"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Perfil de Acesso (RBAC)</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as Role)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none bg-slate-50 font-medium"
                >
                  {RBAC_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.role} value={opt.role}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl shadow-xs"
                >
                  Criar Conta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR USUÁRIO */}
      {isEditUserModalOpen && userToEdit && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Editar Usuário: {userToEdit.name}</h3>
              <button 
                onClick={() => setIsEditUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nome</label>
                <input
                  type="text"
                  required
                  value={userToEdit.name}
                  onChange={(e) => setUserToEdit({ ...userToEdit, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">E-mail</label>
                <input
                  type="email"
                  required
                  value={userToEdit.email}
                  onChange={(e) => setUserToEdit({ ...userToEdit, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Telefone</label>
                <input
                  type="text"
                  value={userToEdit.phone}
                  onChange={(e) => setUserToEdit({ ...userToEdit, phone: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Perfil</label>
                <select
                  value={userToEdit.role}
                  onChange={(e) => setUserToEdit({ ...userToEdit, role: e.target.value as Role })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none bg-slate-50 font-medium"
                >
                  {RBAC_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.role} value={opt.role}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditUserModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl shadow-xs"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
