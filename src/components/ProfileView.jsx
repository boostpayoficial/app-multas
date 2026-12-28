import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Send,
  Shield,
  Sparkles,
  LogOut,
  ChevronRight,
  CheckCircle2,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { SUBSCRIPTION_STATUS_META, formatDateTimeBR } from '../utils/formatters.js';
import {
  isPushSupported,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  testWebPush,
} from '../utils/pushClient.js';

export default function ProfileView({
  user,
  pushEnabled,
  onPushChange,
  onOpenAdmin,
  onStartTour,
  onLogout,
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const subMeta = SUBSCRIPTION_STATUS_META[user.subscription_status] || SUBSCRIPTION_STATUS_META.active;
  const supported = isPushSupported();

  const handleTogglePush = async () => {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      if (pushEnabled) {
        await unsubscribeFromWebPush();
        onPushChange(false);
        setMsg({ type: 'success', text: 'Notificações desativadas neste aparelho.' });
      } else {
        await subscribeToWebPush();
        onPushChange(true);
        setMsg({ type: 'success', text: 'Web Push ativado! Você receberá alertas 3×/dia mesmo com o app fechado.' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Falha ao atualizar notificações.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTestPush = async () => {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      await testWebPush();
      setMsg({ type: 'success', text: 'Notificação de teste enviada! Verifique sua barra de status.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Ative as notificações primeiro.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="bg-brand-navy text-white px-5 pt-top-safe pb-6 rounded-b-3xl shadow-soft">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-brand-emerald/20 border border-brand-emerald/40 flex items-center justify-center text-xl font-extrabold text-brand-emerald shrink-0">
            {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold truncate">{user.name || 'Assinante'}</h1>
            <p className="text-xs text-slate-300 truncate">{user.email}</p>
            {user.role === 'admin' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brand-emerald mt-1">
                <Shield className="w-3 h-3" />
                Administrador
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-4 space-y-4">
        {/* Subscription card */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-brand-muted font-medium">Seu plano atual</p>
              <h2 className="text-base font-extrabold text-brand-ink">{user.plan_name || 'Plano Pro'}</h2>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${subMeta.bg} ${subMeta.text} ${subMeta.border}`}>
              {subMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 bg-slate-50 rounded-2xl p-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold">Período</span>
              <span className="font-bold text-brand-ink">{user.subscription_period_label}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Vencimento
              </span>
              <span className="font-bold text-brand-ink">
                {user.subscription_period === 'lifetime'
                  ? 'Sem vencimento'
                  : formatDateTimeBR(user.subscription_end)}
              </span>
            </div>
          </div>
        </div>

        {/* Web Push Real (VAPID) */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                pushEnabled ? 'bg-emerald-50 text-brand-emeraldDark' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {pushEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-extrabold text-brand-ink">Notificações Push (VAPID)</h3>
              <p className="text-[11px] text-brand-muted leading-relaxed mt-0.5">
                Receba alertas 3× ao dia (09h, 14h e 19h) sobre prazos de multas e renovação mesmo com o app fechado.
              </p>
            </div>
          </div>

          {!supported && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Este navegador/dispositivo não expõe suporte a Web Push. Instale o app na tela inicial (iOS 16.4+ / Android Chrome).
            </div>
          )}

          {msg.text && (
            <div
              className={`text-xs rounded-xl px-3 py-2 flex items-start gap-2 border ${
                msg.type === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {msg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePush}
              disabled={busy || !supported}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                pushEnabled
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'bg-brand-emerald text-white hover:bg-brand-emeraldDark'
              }`}
            >
              {pushEnabled ? 'Desativar alertas' : 'Ativar alertas no celular'}
            </button>

            {pushEnabled && (
              <button
                type="button"
                onClick={handleTestPush}
                disabled={busy}
                className="px-3.5 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Testar
              </button>
            )}
          </div>
        </div>

        {/* Actions list */}
        <div className="bg-white rounded-3xl overflow-hidden shadow-card border border-slate-100 divide-y divide-slate-100">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-navy text-white flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-brand-ink">Painel do Administrador</p>
                  <p className="text-[11px] text-brand-muted">Gerenciar usuários, planos, webhooks e push</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          )}

          <button
            type="button"
            onClick={onStartTour}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-brand-emeraldDark flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-brand-ink">Rever tutorial interativo</p>
                <p className="text-[11px] text-brand-muted">Passo a passo guiado pelos menus do app</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-rose-50/50 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <LogOut className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-rose-700">Sair da conta</p>
                <p className="text-[11px] text-rose-500">Encerra a sessão e limpa os dados da tela</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-400" />
          </button>
        </div>

        <p className="text-center text-[11px] text-slate-400">
          DefesaCerta • Dados 100% isolados por sessão segura no servidor
        </p>
      </div>
    </div>
  );
}
