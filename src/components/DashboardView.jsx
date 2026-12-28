import React from 'react';
import {
  Plus,
  AlertTriangle,
  Signpost,
  Clock,
  UserCheck,
  Gauge,
  FileText,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import templates from '../data/legalTemplates.json';
import {
  formatDateBR,
  formatDateTimeBR,
  daysUntil,
  getAppealTypeMeta,
  STATUS_META,
  SUBSCRIPTION_STATUS_META,
} from '../utils/formatters.js';

const ICON_MAP = {
  AlertTriangle,
  Signpost,
  Clock,
  UserCheck,
  Gauge,
  FileText,
};

export default function DashboardView({
  user,
  stats,
  appeals,
  pushEnabled,
  onStartNew,
  onOpenAppeal,
  onGoToAppeals,
  onGoToProfile,
}) {
  const subMeta = SUBSCRIPTION_STATUS_META[user.subscription_status] || SUBSCRIPTION_STATUS_META.active;
  const recentAppeals = appeals.slice(0, 3);
  const firstName = (user.name || user.email.split('@')[0]).split(' ')[0];

  const pointsLimit = stats.has_ppd_alert ? 0 : 20;
  const pointsPct = stats.has_ppd_alert
    ? stats.total_points > 0 ? 100 : 0
    : Math.min(100, Math.round((stats.total_points / 20) * 100));

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Hero Navy Header */}
      <div
        data-tour="home-hero"
        className="bg-brand-navy text-white rounded-b-[2rem] px-5 pt-top-safe pb-6 shadow-soft relative overflow-hidden"
      >
        <div className="absolute -top-16 -right-12 w-48 h-48 rounded-full bg-brand-emerald/15 blur-2xl pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl overflow-hidden ring-2 ring-white/15 shrink-0">
                <img src="/logo.webp" alt="DefesaCerta" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-300 font-medium">Bem-vindo(a) de volta,</p>
                <h1 className="text-lg font-extrabold truncate">{firstName}</h1>
              </div>
            </div>

            <button
              type="button"
              onClick={onGoToProfile}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${subMeta.bg} ${subMeta.text} ${subMeta.border}`}
            >
              {user.subscription_period === 'lifetime' ? 'Vitalício' : user.subscription_period_label}
            </button>
          </div>

          {/* Subscription warning if expired */}
          {user.subscription_status !== 'active' && (
            <div className="mt-4 bg-rose-500/20 border border-rose-400/40 rounded-2xl p-3 flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-50">
                <p className="font-bold">Sua assinatura está {subMeta.label.toLowerCase()}.</p>
                <p className="text-rose-100/90 mt-0.5">
                  Renove para continuar criando e baixando novos recursos em PDF.
                </p>
              </div>
            </div>
          )}

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => onStartNew('defesa_previa', 'erro_dados')}
            className="mt-5 w-full py-3.5 px-4 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-bold text-sm flex items-center justify-between shadow-lg shadow-emerald-950/30 active:scale-[0.99] transition"
          >
            <span className="flex items-center gap-2">
              <Plus className="w-5 h-5 stroke-[2.5]" />
              Gerar novo recurso em PDF
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Compact stats row */}
          <div className="grid grid-cols-3 gap-2.5 mt-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3">
              <p className="text-[11px] text-slate-300">Recursos</p>
              <p className="text-xl font-extrabold mt-0.5">{stats.total}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3">
              <p className="text-[11px] text-slate-300">Prazos 10d</p>
              <p className={`text-xl font-extrabold mt-0.5 ${stats.urgent_deadlines > 0 ? 'text-amber-300' : 'text-white'}`}>
                {stats.urgent_deadlines}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3">
              <p className="text-[11px] text-slate-300">Deferidos</p>
              <p className="text-xl font-extrabold mt-0.5 text-brand-emerald">{stats.deferido}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 space-y-4">
        {/* Push prompt banner if not enabled */}
        {!pushEnabled && (
          <button
            type="button"
            onClick={onGoToProfile}
            className="w-full text-left bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-center gap-3 active:scale-[0.99] transition"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-amber-950">Ative os alertas de prazo</p>
              <p className="text-[11px] text-amber-800 leading-snug">
                Receba avisos 3×/dia mesmo com o celular bloqueado.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
          </button>
        )}

        {/* CNH / PPD Risk Meter */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              {stats.has_ppd_alert ? (
                <ShieldAlert className="w-4 h-4 text-rose-500" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-brand-emerald" />
              )}
              <h2 className="text-xs font-bold text-brand-ink">
                {stats.has_ppd_alert ? 'Alerta de PPD (Provisória)' : 'Pontuação em disputa (CNH)'}
              </h2>
            </div>
            <span className="text-xs font-extrabold text-brand-navy">
              {stats.total_points} {stats.total_points === 1 ? 'pt' : 'pts'}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pointsPct >= 80 ? 'bg-rose-500' : pointsPct >= 50 ? 'bg-amber-500' : 'bg-brand-emerald'
              }`}
              style={{ width: `${pointsPct}%` }}
            />
          </div>
          <p className="text-[11px] text-brand-muted mt-2">
            {stats.has_ppd_alert
              ? 'Na PPD, infração grave, gravíssima ou reincidente média pode impedir a CNH definitiva. Conteste ou indique o condutor dentro do prazo!'
              : `Referência mínima de suspensão: ${pointsLimit} pts (2+ gravíssimas). Recursos deferidos anulam os pontos.`}
          </p>
        </div>

        {/* Guided Categories */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-sm font-extrabold text-brand-ink">Qual é o motivo da multa?</h2>
            <span className="text-[11px] font-medium text-brand-muted">Modelos CTB</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {templates.categories.map((cat) => {
              const Icon = ICON_MAP[cat.icon] || FileText;
              const isIndication = cat.id === 'indicacao_condutor';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onStartNew(isIndication ? 'indicacao_condutor' : 'defesa_previa', cat.id)}
                  className="bg-white rounded-2xl p-3.5 text-left border border-slate-100 shadow-card hover:border-brand-emerald/50 active:scale-[0.98] transition flex flex-col justify-between min-h-[118px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-8 h-8 rounded-xl bg-brand-navy/5 text-brand-navy flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <p className="text-xs font-bold text-brand-ink leading-tight">{cat.title}</p>
                    <p className="text-[10px] font-semibold text-brand-emeraldDark mt-1">{cat.badge}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Appeals */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-sm font-extrabold text-brand-ink">Recursos recentes</h2>
            {appeals.length > 0 && (
              <button
                type="button"
                onClick={onGoToAppeals}
                className="text-xs font-bold text-brand-emeraldDark"
              >
                Ver todos
              </button>
            )}
          </div>

          {recentAppeals.length === 0 ? (
            <div className="bg-white rounded-3xl p-6 text-center border border-dashed border-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-brand-ink">Nenhum recurso criado ainda</p>
              <p className="text-xs text-brand-muted mt-1">
                Escolha um motivo acima para gerar sua primeira peça em PDF pronta para protocolar.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentAppeals.map((item) => {
                const status = STATUS_META[item.status] || STATUS_META.rascunho;
                const typeMeta = getAppealTypeMeta(item.appeal_type);
                const dLeft = daysUntil(item.deadline_date);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenAppeal(item)}
                    className="w-full bg-white rounded-2xl p-3.5 border border-slate-100 shadow-card flex items-center gap-3 text-left active:scale-[0.99] transition"
                  >
                    <div className="w-10 h-10 rounded-xl bg-brand-navy/5 text-brand-navy flex items-center justify-center shrink-0 font-bold text-xs">
                      {item.plate ? item.plate.slice(0, 3) : 'AIT'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-brand-ink truncate">
                          {typeMeta.shortLabel} {item.ait_number ? `• ${item.ait_number}` : ''}
                        </p>
                      </div>
                      <p className="text-[11px] text-brand-muted truncate mt-0.5">
                        {item.orgao_autuador || 'Órgão não informado'} •{' '}
                        {item.deadline_date ? `Prazo ${formatDateBR(item.deadline_date)}` : formatDateTimeBR(item.updated_at)}
                      </p>
                      {dLeft !== null && dLeft >= 0 && dLeft <= 10 && ['rascunho', 'pronto'].includes(item.status) && (
                        <p className="text-[10px] font-bold text-rose-600 mt-0.5">
                          Urgente: vence em {dLeft === 0 ? 'hoje' : `${dLeft} dia(s)`}!
                        </p>
                      )}
                    </div>
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold shrink-0 ${status.bg} ${status.text}`}>
                      {status.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
