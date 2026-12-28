import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, ShieldCheck, CheckCircle2, RefreshCw } from 'lucide-react';

export function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  const mediaStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const mediaFullscreen = window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches;
  const iosStandalone = window.navigator.standalone === true;
  return Boolean(mediaStandalone || mediaFullscreen || iosStandalone);
}

function detectPlatform() {
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return { isIOS, isAndroid, isSafari };
}

export default function InstallGate({ onInstalled }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installing, setInstalling] = useState(false);
  const [platform] = useState(() => detectPlatform());
  const [checkedMsg, setCheckedMsg] = useState('');

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      setDeferredPrompt(null);
      if (onInstalled) onInstalled();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    const mql = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
    const handleDisplayChange = (e) => {
      if (e.matches && onInstalled) onInstalled();
    };
    if (mql && mql.addEventListener) {
      mql.addEventListener('change', handleDisplayChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      if (mql && mql.removeEventListener) {
        mql.removeEventListener('change', handleDisplayChange);
      }
    };
  }, [onInstalled]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setCheckedMsg('Instalação iniciada! Abra o DefesaCerta pelo ícone na sua tela inicial.');
      }
    } finally {
      setInstalling(false);
      setDeferredPrompt(null);
    }
  };

  const recheckStandalone = () => {
    if (isStandaloneMode()) {
      if (onInstalled) onInstalled();
    } else {
      setCheckedMsg('Ainda não detectamos o app instalado. Feche o navegador e abra pelo ícone DefesaCerta na tela inicial.');
    }
  };

  return (
    <div className="min-h-screen bg-brand-navy text-white flex flex-col justify-between px-5 py-8 pt-top-safe bottom-nav-safe relative overflow-hidden">
      {/* Subtle geometric background */}
      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-emerald/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-blue-500/15 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        {/* Brand */}
        <div className="flex flex-col items-center text-center mb-6 animate-fade-in">
          <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-2xl ring-2 ring-white/15 mb-4">
            <img src="/logo.webp" alt="DefesaCerta" className="w-full h-full object-cover" />
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/25 px-3 py-1 rounded-full mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            Instalação Obrigatória
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
            Instale o app <span className="text-brand-emerald">DefesaCerta</span> para entrar
          </h1>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            Para receber alertas reais de prazo e renovação com o celular bloqueado e ter experiência nativa, instale o aplicativo na sua tela inicial.
          </p>
        </div>

        {/* Mandatory banner card */}
        <div className="bg-white text-brand-ink rounded-3xl p-5 shadow-2xl animate-slide-up">
          {platform.isIOS ? (
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-brand-navy/10 flex items-center justify-center text-brand-navy">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-sm leading-tight">Como instalar no iPhone / iPad</h2>
                  <p className="text-xs text-brand-muted">
                    {platform.isSafari ? 'Siga os 3 passos rápidos no Safari:' : 'Abra este link no Safari e siga os passos:'}
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 text-sm">
                <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-brand-navy text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="flex-1">
                    <span className="font-semibold text-brand-ink">Toque em Compartilhar</span>
                    <div className="flex items-center gap-1.5 text-xs text-brand-muted mt-0.5">
                      <Share className="w-3.5 h-3.5 text-blue-600" />
                      Ícone na barra inferior do Safari
                    </div>
                  </div>
                </li>
                <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-brand-navy text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="flex-1">
                    <span className="font-semibold text-brand-ink">Adicionar à Tela de Início</span>
                    <div className="flex items-center gap-1.5 text-xs text-brand-muted mt-0.5">
                      <PlusSquare className="w-3.5 h-3.5 text-brand-navy" />
                      Role o menu e toque nessa opção
                    </div>
                  </div>
                </li>
                <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-brand-emerald text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="flex-1">
                    <span className="font-semibold text-brand-ink">Abra pelo ícone DefesaCerta</span>
                    <p className="text-xs text-brand-muted mt-0.5">A tela de login será liberada automaticamente.</p>
                  </div>
                </li>
              </ol>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-brand-emerald/15 flex items-center justify-center text-brand-emeraldDark">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-sm leading-tight">Instalar no Android / Dispositivo</h2>
                  <p className="text-xs text-brand-muted">Leva menos de 5 segundos e libera seu acesso.</p>
                </div>
              </div>

              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={installing}
                  className="w-full py-3.5 px-4 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition"
                >
                  <Download className="w-4 h-4" />
                  {installing ? 'Instalando...' : 'Instalar DefesaCerta Agora'}
                </button>
              ) : (
                <ol className="space-y-2.5 text-sm">
                  <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                    <span className="w-6 h-6 rounded-full bg-brand-navy text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Toque no menu <strong className="text-brand-ink">(⋮)</strong> no canto superior direito do Chrome.
                    </p>
                  </li>
                  <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                    <span className="w-6 h-6 rounded-full bg-brand-navy text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Selecione <strong className="text-brand-ink">"Instalar aplicativo"</strong> ou <strong className="text-brand-ink">"Adicionar à tela inicial"</strong>.
                    </p>
                  </li>
                  <li className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
                    <span className="w-6 h-6 rounded-full bg-brand-emerald text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Abra o <strong className="text-brand-ink">DefesaCerta</strong> pelo ícone criado na tela inicial para liberar o login.
                    </p>
                  </li>
                </ol>
              )}
            </div>
          )}

          {/* Benefits strip */}
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] font-medium text-slate-600">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
              Alertas de prazo reais
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
              Tela cheia sem barras
            </div>
          </div>

          {checkedMsg && (
            <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {checkedMsg}
            </p>
          )}

          <button
            type="button"
            onClick={recheckStandalone}
            className="mt-3 w-full py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Já instalei — verificar novamente
          </button>
        </div>
      </div>

      <p className="relative z-10 text-center text-[11px] text-slate-400 mt-6">
        O login é liberado automaticamente ao abrir o app instalado.
      </p>
    </div>
  );
}
