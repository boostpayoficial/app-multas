import React from 'react';
import { Home, FileStack, Plus, BookOpen, User } from 'lucide-react';

export default function BottomNav({ activeTab, onChange }) {
  const items = [
    { id: 'home', label: 'Início', icon: Home, tour: 'nav-home' },
    { id: 'appeals', label: 'Recursos', icon: FileStack, tour: 'nav-appeals' },
    { id: 'new', label: 'Novo', icon: Plus, isCenter: true, tour: 'nav-new' },
    { id: 'guide', label: 'Guia', icon: BookOpen, tour: 'nav-guide' },
    { id: 'profile', label: 'Perfil', icon: User, tour: 'nav-profile' },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-nav bottom-nav-safe"
      aria-label="Navegação principal"
    >
      <div className="max-w-lg mx-auto px-2 pt-1.5 grid grid-cols-5 items-end">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;

          if (item.isCenter) {
            return (
              <div key={item.id} className="flex flex-col items-center justify-end -mt-5">
                <button
                  type="button"
                  data-tour={item.tour}
                  onClick={() => onChange(item.id)}
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition active:scale-95 ${
                    active
                      ? 'bg-brand-emeraldDark text-white ring-4 ring-emerald-100'
                      : 'bg-brand-emerald text-white hover:bg-brand-emeraldDark ring-4 ring-white'
                  }`}
                  aria-label="Novo recurso de multa"
                >
                  <Icon className="w-7 h-7 stroke-[2.5]" />
                </button>
                <span className={`text-[10px] font-semibold mt-1 ${active ? 'text-brand-emeraldDark' : 'text-slate-500'}`}>
                  {item.label}
                </span>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              data-tour={item.tour}
              onClick={() => onChange(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition active:scale-95 ${
                active ? 'text-brand-navy' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <div className={`px-3 py-1 rounded-full transition ${active ? 'bg-brand-navy/10' : ''}`}>
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              </div>
              <span className={`text-[10px] mt-0.5 ${active ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
