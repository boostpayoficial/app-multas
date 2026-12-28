import React, { useEffect, useState } from 'react';
import { X, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';

const TOUR_STEPS = [
  {
    selector: '[data-tour="home-hero"]',
    title: 'Bem-vindo ao DefesaCerta!',
    body: 'Aqui você acompanha prazos urgentes, pontos da CNH/PPD e o resumo de todos os seus recursos em um só lugar.',
  },
  {
    selector: '[data-tour="nav-new"]',
    title: 'Gerar novo recurso em minutos',
    body: 'Toque no botão + para abrir o formulário guiado: escolha Defesa Prévia, JARI ou Indicação de Condutor, anexe fotos comprimidas e baixe o PDF pronto.',
  },
  {
    selector: '[data-tour="nav-appeals"]',
    title: 'Seus recursos e protocolos',
    body: 'Gerencie rascunhos, marque como protocolado, salve o número do protocolo e gere novamente o PDF quando precisar.',
  },
  {
    selector: '[data-tour="nav-guide"]',
    title: 'Calculadora de prazos & guia',
    body: 'Descubra se a notificação passou dos 30 dias legais (nulidade automática!) e veja como protocolar na CDT, DETRAN ou Correios.',
  },
  {
    selector: '[data-tour="nav-profile"]',
    title: 'Notificações Push e Assinatura',
    body: 'Ative os alertas reais no celular para não perder nenhum prazo mesmo com o app fechado. No admin, você também gerencia todos os assinantes.',
  },
];

export default function InteractiveTour({ open, onClose }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);

  const step = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open || !step) return;

    const updateRect = () => {
      const el = document.querySelector(step.selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const r = el.getBoundingClientRect();
        setRect({
          top: Math.max(8, r.top - 6),
          left: Math.max(8, r.left - 6),
          width: Math.min(window.innerWidth - 16, r.width + 12),
          height: r.height + 12,
        });
      } else {
        setRect(null);
      }
    };

    const timer = setTimeout(updateRect, 120);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [open, step]);

  if (!open || !step) return null;

  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const isNearBottom = rect ? rect.top > window.innerHeight * 0.55 : false;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      {/* Dark backdrop */}
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[1px]" />

      {/* Highlight cutout */}
      {rect && (
        <div
          className="absolute rounded-2xl border-2 border-brand-emerald shadow-[0_0_0_9999px_rgba(2,6,23,0.68)] transition-all duration-300 pointer-events-none"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}

      {/* Floating tooltip card */}
      <div
        className={`fixed left-4 right-4 max-w-md mx-auto bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 animate-slide-up transition-all ${
          isNearBottom ? 'bottom-28' : 'top-auto bottom-28'
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-emeraldDark bg-emerald-50 px-2.5 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Tour {stepIndex + 1} de {TOUR_STEPS.length}
          </div>
          <button
            type="button"
            onClick={() => onClose(true)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-full"
            aria-label="Pular tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 className="text-base font-extrabold text-brand-ink">{step.title}</h3>
        <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{step.body}</p>

        {/* Progress dots */}
        <div className="flex items-center gap-1.5 mt-4 mb-4">
          {TOUR_STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-6 bg-brand-emerald' : 'w-1.5 bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (stepIndex === 0 ? onClose(true) : setStepIndex((i) => i - 1))}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1 transition"
          >
            {stepIndex === 0 ? (
              'Pular'
            ) : (
              <>
                <ArrowLeft className="w-3.5 h-3.5" />
                Anterior
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => (isLast ? onClose(true) : setStepIndex((i) => i + 1))}
            className="px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navyLight text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md active:scale-95 transition"
          >
            {isLast ? 'Concluir tour' : 'Próximo'}
            {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
