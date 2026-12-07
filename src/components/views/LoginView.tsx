import React, { useState, useEffect } from 'react';
import { 
  Droplets, 
  Lock, 
  Mail, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  Sparkles,
  KeyRound,
  UserCheck,
  RefreshCw,
  Clock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Role } from '../../types';
import BrandLogo from '../BrandLogo';

export const LoginView: React.FC = () => {
  const { login, quickLoginAs, users } = useApp();
  const [email, setEmail] = useState('admin@doctoragua.com.br');
  const [password, setPassword] = useState('DoctorAgua2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockoutCountdown, setLockoutCountdown] = useState<number | null>(null);

  // Monitorar se o usuário digitado está em lockout
  useEffect(() => {
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (user?.lockoutUntil) {
      const remaining = Math.ceil((new Date(user.lockoutUntil).getTime() - Date.now()) / 1000);
      if (remaining > 0) {
        setLockoutCountdown(remaining);
        const interval = setInterval(() => {
          setLockoutCountdown(prev => {
            if (prev && prev > 1) return prev - 1;
            clearInterval(interval);
            return null;
          });
        }, 1000);
        return () => clearInterval(interval);
      } else {
        setLockoutCountdown(null);
      }
    } else {
      setLockoutCountdown(null);
    }
  }, [email, users]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    const result = await login(email, password);
    setIsLoading(false);

    if (!result.success && result.error) {
      setErrorMessage(result.error);
    }
  };

  const roleProfiles: { role: Role; label: string; name: string; email: string; desc: string; color: string }[] = [
    { role: 'ADMIN', label: '1. Administrador', name: 'Dr. Ernesto Silva', email: 'admin@doctoragua.com.br', desc: 'Acesso irrestrito a todos os módulos, configurações e auditoria', color: 'from-blue-600 to-indigo-700' },
    { role: 'GERENTE', label: '2. Gerente', name: 'Juliana Vasconcelos', email: 'gerente@doctoragua.com.br', desc: 'Gestão de operações, aprovações, relatórios e auditoria', color: 'from-cyan-600 to-blue-700' },
    { role: 'ATENDENTE_VENDEDOR', label: '3. Atendente/Vendedor', name: 'Beatriz Almeida', email: 'atendente@doctoragua.com.br', desc: 'Clientes, CRM, Orçamentos, Vendas/PDV e abertura de OS', color: 'from-emerald-600 to-teal-700' },
    { role: 'FINANCEIRO', label: '4. Financeiro', name: 'Rodrigo Medeiros', email: 'financeiro@doctoragua.com.br', desc: 'Contas a pagar/receber, conciliação, notas fiscais e DRE', color: 'from-amber-600 to-orange-700' },
    { role: 'ESTOQUISTA', label: '5. Estoquista', name: 'Lucas Barbosa', email: 'estoque@doctoragua.com.br', desc: 'Entrada/saída, estoque matriz e conferência de vans/técnicos', color: 'from-purple-600 to-indigo-700' },
    { role: 'TECNICO', label: '6. Técnico', name: 'Carlos Eduardo Mendes', email: 'tecnico@doctoragua.com.br', desc: 'Modo mobile restrito apenas aos próprios atendimentos e rotas', color: 'from-sky-600 to-cyan-700' },
    { role: 'CLIENTE', label: '7. Cliente', name: 'Dra. Camila Ribeiro', email: 'cliente@doctoragua.com.br', desc: 'Portal do cliente: purificadores, trocas de refil e faturas', color: 'from-rose-600 to-pink-700' },
  ];

  return (
    <div className="min-h-screen bg-[#071322] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 selection:bg-cyan-500 selection:text-white relative overflow-hidden">
      {/* Luzes de fundo e efeitos sutis de água */}
      <div className="absolute top-0 -left-40 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -right-40 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Onda decorativa de fundo */}
      <div className="absolute bottom-0 left-0 right-0 h-32 opacity-20 pointer-events-none">
        <svg className="w-full h-full" viewBox="0 0 1440 160" preserveAspectRatio="none" fill="none">
          <path d="M0,64L80,80C160,96,320,128,480,128C640,128,800,96,960,85.3C1120,75,1280,85,1360,90.7L1440,96L1440,160L1360,160C1280,160,1120,160,960,160C800,160,640,160,480,160C320,160,160,160,80,160L0,160Z" fill="#06b6d4" />
        </svg>
      </div>

      <div className="max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        
        {/* Painel Esquerdo: Identidade e Seletor Rápido de Perfis (Demonstração) */}
        <div className="lg:col-span-5 space-y-6 text-white">
          <div className="flex flex-col items-start gap-2">
            {/* Logomarca oficial (versão branca para fundo escuro) */}
            <BrandLogo background="dark" className="h-16 w-auto" />
            <p className="text-xs text-slate-400">São Luís–MA · Plataforma de Gestão Integrada</p>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
              Acesso Seguro com Controle Individual de Usuários
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Autenticação com JWT, proteção de credenciais, controle granular de permissões e isolamento estrito de dados por perfil.
            </p>
          </div>

          {/* Destaque das 7 Personas / Perfis Obrigatórios */}
          <div className="bg-[#0c1d33]/90 border border-slate-700/60 rounded-2xl p-4 shadow-xl backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>7 Perfis Obrigatórios para Teste Rápido</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">1-Clique</span>
            </div>

            <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1">
              {roleProfiles.map((p) => (
                <button
                  key={p.role}
                  type="button"
                  onClick={() => {
                    setEmail(p.email);
                    setPassword('DoctorAgua2026!');
                    quickLoginAs(p.role);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/50 transition-all group flex items-center justify-between"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 transition-colors">
                        {p.label}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">({p.name})</span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">{p.desc}</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>PostgreSQL 16 RBAC</span>
            </div>
            <div className="flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
              <span>JWT & Refresh Token</span>
            </div>
            <div className="flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Bloqueio por Brute-Force</span>
            </div>
          </div>
        </div>

        {/* Painel Direito: Formulário de Login */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 p-7 sm:p-9 space-y-6">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Entrar na Plataforma
              </h2>
              <p className="text-xs text-slate-500">
                Informe seu e-mail corporativo e senha de acesso individual.
              </p>
            </div>

            {/* Alerta de Erro */}
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold">Erro de Acesso</div>
                  <div>{errorMessage}</div>
                </div>
              </div>
            )}

            {/* Aviso de Lockout Ativo */}
            {lockoutCountdown !== null && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2.5 text-xs text-amber-900">
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <span className="font-bold">Bloqueio Temporário Ativo:</span> aguarde{' '}
                  <span className="font-mono font-bold text-amber-700">{lockoutCountdown}s</span> para tentar novamente.
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* E-mail */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  E-mail do Usuário
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ex: admin@doctoragua.com.br"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 text-slate-900 transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              {/* Senha */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Senha de Acesso
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPassword('DoctorAgua2026!');
                    }}
                    className="text-[11px] text-cyan-700 hover:text-cyan-800 hover:underline"
                  >
                    Usar senha padrão
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 text-slate-900 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Opções */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500/20"
                  />
                  <span>Manter conectado (Lembrar-me)</span>
                </label>
                <span className="text-[11px] text-slate-400">Padrão: DoctorAgua2026!</span>
              </div>

              {/* Botão de Envio */}
              <button
                type="submit"
                disabled={isLoading || lockoutCountdown !== null}
                className="w-full py-3 px-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Autenticando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar no Sistema</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Doctor Água 360 · Versão 2.4.0</span>
              <span className="text-cyan-700 font-semibold">ACTUS 360°</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
