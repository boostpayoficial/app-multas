import React, { useState } from 'react';
import { Mail, Lock, ArrowRight, ArrowLeft, ShieldCheck, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../utils/api.js';

export default function LoginScreen({ onAuthenticated }) {
  const [step, setStep] = useState('email'); // 'email' | 'password' | 'setup'
  const [email, setEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheckEmail = async (e) => {
    e.preventDefault();
    setError('');
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Digite um e-mail válido.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/check-email', {
        method: 'POST',
        body: { email: cleaned },
      });
      setEmail(res.email);
      setUserName(res.name || '');
      setPassword('');
      setConfirmPassword('');
      setStep(res.has_password ? 'password' : 'setup');
    } catch (err) {
      setError(err.message || 'Não foi possível verificar o e-mail.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('Digite sua senha.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      onAuthenticated(res.user);
    } catch (err) {
      if (err.data?.needs_password_setup) {
        setStep('setup');
        setError('Primeiro acesso detectado. Defina sua senha abaixo.');
      } else {
        setError(err.message || 'Senha incorreta.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSetupPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas não coincidem. Confira os dois campos.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/setup-password', {
        method: 'POST',
        body: { email, password, confirmPassword },
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message || 'Erro ao definir senha.');
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    setStep('email');
    setPassword('');
    setConfirmPassword('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-brand-navy flex flex-col justify-between px-5 py-8 pt-top-safe bottom-nav-safe relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-emerald/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-blue-500/15 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        {/* Header / Brand */}
        <div className="flex flex-col items-center text-center mb-7 animate-fade-in">
          <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-2xl ring-2 ring-white/15 mb-4">
            <img src="/logo.webp" alt="DefesaCerta" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">DefesaCerta</h1>
          <p className="text-sm text-slate-300 mt-1">Gerador de Defesa Prévia &amp; Recurso à JARI</p>
        </div>

        {/* Auth Card */}
        <div className="bg-white rounded-3xl p-6 shadow-2xl animate-slide-up">
          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-5">
            <div className="h-1.5 flex-1 rounded-full bg-brand-emerald" />
            <div
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step === 'email' ? 'bg-slate-200' : 'bg-brand-emerald'
              }`}
            />
          </div>

          {step === 'email' && (
            <form onSubmit={handleCheckEmail} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-brand-ink">Acessar sua conta</h2>
                <p className="text-xs text-brand-muted mt-0.5">
                  Etapa 1 de 2 — informe o e-mail utilizado na compra.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">E-mail</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10 outline-none text-sm transition"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-brand-navy hover:bg-brand-navyLight text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-brand-navy/20 active:scale-[0.99] transition disabled:opacity-60"
              >
                {loading ? 'Verificando...' : 'Continuar'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-navy transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trocar e-mail
              </button>

              <div>
                <h2 className="text-lg font-bold text-brand-ink">
                  Olá{userName ? `, ${userName.split(' ')[0]}` : ''}!
                </h2>
                <p className="text-xs text-brand-muted mt-0.5 truncate">
                  Etapa 2 de 2 — digite a senha para <strong className="text-brand-ink">{email}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full pl-10 pr-11 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10 outline-none text-sm transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    aria-label="Mostrar senha"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition disabled:opacity-60"
              >
                {loading ? 'Entrando...' : 'Entrar no app'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {step === 'setup' && (
            <form onSubmit={handleSetupPassword} className="space-y-4">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-navy transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trocar e-mail
              </button>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-brand-emerald shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-emerald-900">Primeiro acesso identificado!</h2>
                  <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                    Crie uma senha pessoal para proteger seus recursos em <strong>{email}</strong>.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nova senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full pl-10 pr-11 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10 outline-none text-sm transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    aria-label="Mostrar senha"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirmar nova senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a mesma senha"
                    className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10 outline-none text-sm transition"
                  />
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">As senhas ainda não coincidem.</p>
                )}
                {confirmPassword && password.length >= 6 && password === confirmPassword && (
                  <p className="text-[11px] text-brand-emeraldDark mt-1 font-medium">Senhas conferem!</p>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition disabled:opacity-60"
              >
                {loading ? 'Salvando senha...' : 'Criar senha e entrar'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Security disclaimer (no signup!) */}
      <div className="relative z-10 text-center mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-brand-emerald" />
        Acesso exclusivo para assinantes • Dados isolados por conta
      </div>
    </div>
  );
}
