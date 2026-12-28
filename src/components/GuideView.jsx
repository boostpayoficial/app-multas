import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, AlertTriangle, Smartphone, Mail, Building2, ShieldAlert } from 'lucide-react';
import { daysBetween } from '../utils/formatters.js';

export default function GuideView() {
  const [infractionDate, setInfractionDate] = useState('');
  const [expeditionDate, setExpeditionDate] = useState('');
  const [simPoints, setSimPoints] = useState(12);
  const [seriousCount, setSeriousCount] = useState(0);

  const diffDays = daysBetween(infractionDate, expeditionDate);
  const isNullByDelay = diffDays !== null && diffDays > 30;

  // Regra CTB (Lei 14.071/2020): 40 pts (0 gravíssima), 30 pts (1 gravíssima), 20 pts (2+ gravíssimas)
  const limitByCTB = seriousCount >= 2 ? 20 : seriousCount === 1 ? 30 : 40;
  const remaining = Math.max(0, limitByCTB - simPoints);

  return (
    <div className="animate-fade-in">
      <div className="bg-brand-navy text-white px-5 pt-top-safe pb-5 rounded-b-3xl shadow-soft">
        <h1 className="text-lg font-extrabold">Guia &amp; Calculadoras</h1>
        <p className="text-xs text-slate-300 mt-0.5">
          Confira prazos legais do CTB e onde protocolar seu PDF.
        </p>
      </div>

      <div className="px-4 py-4 space-y-4">
        {/* Calculadora 30 dias */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-brand-emerald/15 text-brand-emeraldDark flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-brand-ink">Calculadora dos 30 Dias</h2>
              <p className="text-[11px] text-brand-muted">Art. 281, parágrafo único, II do CTB</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Data da infração</label>
              <input
                type="date"
                value={infractionDate}
                onChange={(e) => setInfractionDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Data de expedição</label>
              <input
                type="date"
                value={expeditionDate}
                onChange={(e) => setExpeditionDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
              />
            </div>
          </div>

          {diffDays !== null && (
            <div
              className={`rounded-2xl p-3 flex items-start gap-2.5 border ${
                isNullByDelay
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {isNullByDelay ? (
                <CheckCircle2 className="w-5 h-5 text-brand-emerald shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              )}
              <div className="text-xs leading-relaxed">
                {isNullByDelay ? (
                  <>
                    <strong>Nulidade detectada! ({diffDays} dias)</strong> A notificação foi expedida após o limite legal de 30 dias. Use a tese <em>"Atraso na Expedição"</em>!
                  </>
                ) : (
                  <>
                    <strong>Dentro do prazo ({diffDays} dias).</strong> Não houve atraso na expedição; busque outros erros formais, sinalização ou radar.
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Simulador de Pontos CNH */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-brand-ink">Simulador de Limite CNH</h2>
              <p className="text-[11px] text-brand-muted">Regra vigente (20 / 30 / 40 pontos em 12 meses)</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-600">Seus pontos atuais</span>
                <span className="text-brand-navy font-extrabold">{simPoints} pts</span>
              </div>
              <input
                type="range"
                min="0"
                max="40"
                value={simPoints}
                onChange={(e) => setSimPoints(Number(e.target.value))}
                className="w-full accent-brand-emerald"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                Quantas multas gravíssimas (7 pts) nos últimos 12 meses?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { val: 0, label: 'Nenhuma (40)' },
                  { val: 1, label: '1 (30)' },
                  { val: 2, label: '2+ (20)' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setSeriousCount(opt.val)}
                    className={`py-2 rounded-xl text-[11px] font-bold border transition ${
                      seriousCount === opt.val
                        ? 'bg-brand-navy text-white border-brand-navy'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 flex items-center justify-between">
              <span className="text-xs text-slate-600">Seu limite atual</span>
              <span className="text-sm font-extrabold text-brand-navy">{limitByCTB} pontos</span>
            </div>
            <p className={`text-xs font-bold ${remaining <= 5 ? 'text-rose-600' : 'text-brand-emeraldDark'}`}>
              {remaining === 0
                ? 'Atenção: você atingiu ou ultrapassou o limite de suspensão!'
                : `Você ainda tem ${remaining} ponto(s) de margem antes da suspensão.`}
            </p>
          </div>
        </div>

        {/* Onde protocolar */}
        <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
          <h2 className="text-sm font-extrabold text-brand-ink">Onde protocolar seu PDF pronto</h2>

          {[
            {
              icon: Smartphone,
              title: 'Carteira Digital de Trânsito (CDT / Senatran)',
              desc: 'Mais rápido e gratuito para órgãos aderentes ao SNE. Faça upload do PDF gerado e acompanhe o protocolo pelo app.',
            },
            {
              icon: Building2,
              title: 'Portal do DETRAN / PRF / DNIT / Prefeitura',
              desc: 'Acesse a área de infrações do órgão autuador listado na notificação e envie o PDF com CNH e CRLV-e.',
            },
            {
              icon: Mail,
              title: 'Correios (Carta Registrada com AR)',
              desc: 'Imprima e assine a peça, anexe as cópias do checklist e envie ao endereço indicado na notificação guardando o comprovante.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                <div className="w-8 h-8 rounded-xl bg-brand-navy/10 text-brand-navy flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-brand-ink">{item.title}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
