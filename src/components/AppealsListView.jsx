import React, { useState } from 'react';
import { Search, Download, Edit3, Trash2, Plus, FileStack, CheckCircle2 } from 'lucide-react';
import {
  STATUS_META,
  formatDateBR,
  formatCurrencyBRL,
  getAppealTypeMeta,
  getCategoryMeta,
} from '../utils/formatters.js';
import { generateAppealPdf } from '../utils/pdfGenerator.js';

export default function AppealsListView({
  appeals,
  onNew,
  onEdit,
  onDelete,
  onUpdateStatus,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [editingProtocolId, setEditingProtocolId] = useState(null);
  const [protocolDraft, setProtocolDraft] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const filtered = appeals.filter((item) => {
    const matchesFilter = filter === 'all' || item.status === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (item.ait_number || '').toLowerCase().includes(q) ||
      (item.plate || '').toLowerCase().includes(q) ||
      (item.orgao_autuador || '').toLowerCase().includes(q) ||
      (item.protocol_number || '').toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const handleDownload = async (item) => {
    setDownloadingId(item.id);
    try {
      await generateAppealPdf(item);
    } finally {
      setDownloadingId(null);
    }
  };

  const saveProtocol = async (id) => {
    await onUpdateStatus(id, 'protocolado', protocolDraft.trim());
    setEditingProtocolId(null);
    setProtocolDraft('');
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="bg-brand-navy text-white px-5 pt-top-safe pb-5 rounded-b-3xl shadow-soft">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold">Meus Recursos</h1>
            <p className="text-xs text-slate-300 mt-0.5">{appeals.length} processo(s) isolado(s) na sua conta</p>
          </div>
          <button
            type="button"
            onClick={onNew}
            className="px-3 py-2 rounded-xl bg-brand-emerald text-white text-xs font-bold inline-flex items-center gap-1 shadow-md active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            Novo
          </button>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por AIT, placa, órgão ou protocolo..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white placeholder:text-slate-300 text-xs outline-none focus:bg-white/15"
          />
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* Status filter pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'rascunho', label: 'Rascunho' },
            { id: 'pronto', label: 'Pronto' },
            { id: 'protocolado', label: 'Protocolado' },
            { id: 'deferido', label: 'Deferido' },
            { id: 'indeferido', label: 'Indeferido' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                filter === tab.id
                  ? 'bg-brand-navy text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-dashed border-slate-200 mt-2">
            <FileStack className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-brand-ink">Nenhum recurso encontrado</p>
            <p className="text-xs text-brand-muted mt-1">
              {appeals.length === 0
                ? 'Toque em "Novo" para criar sua primeira defesa em PDF.'
                : 'Tente outro filtro ou termo de busca.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const statusMeta = STATUS_META[item.status] || STATUS_META.rascunho;
              const typeMeta = getAppealTypeMeta(item.appeal_type);
              const catMeta = getCategoryMeta(item.infraction_category);

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-brand-emeraldDark">
                        {typeMeta.shortLabel}
                      </span>
                      <h3 className="text-sm font-extrabold text-brand-ink truncate">
                        {item.ait_number ? `AIT ${item.ait_number}` : 'Sem número AIT'}{' '}
                        {item.plate ? `• ${item.plate}` : ''}
                      </h3>
                      <p className="text-[11px] text-brand-muted truncate mt-0.5">{catMeta.title}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${statusMeta.bg} ${statusMeta.text}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-2xl p-2.5">
                    <div>
                      <span className="text-slate-400 block">Órgão</span>
                      <span className="font-bold text-brand-ink truncate block">
                        {item.orgao_autuador || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Prazo</span>
                      <span className="font-bold text-brand-ink block">
                        {item.deadline_date ? formatDateBR(item.deadline_date) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Valor</span>
                      <span className="font-bold text-brand-ink block">
                        {item.fine_amount ? formatCurrencyBRL(item.fine_amount) : '—'}
                      </span>
                    </div>
                  </div>

                  {item.protocol_number && (
                    <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Protocolo: {item.protocol_number}
                    </p>
                  )}

                  {/* Quick status selector */}
                  <div className="flex items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        if (nextStatus === 'protocolado' && !item.protocol_number) {
                          setEditingProtocolId(item.id);
                          setProtocolDraft('');
                        } else {
                          onUpdateStatus(item.id, nextStatus, item.protocol_number);
                        }
                      }}
                      className="flex-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 outline-none"
                    >
                      <option value="rascunho">Status: Rascunho</option>
                      <option value="pronto">Status: Pronto (PDF)</option>
                      <option value="protocolado">Status: Protocolado</option>
                      <option value="deferido">Status: Deferido (Ganho!)</option>
                      <option value="indeferido">Status: Indeferido</option>
                    </select>
                  </div>

                  {editingProtocolId === item.id && (
                    <div className="flex items-center gap-2">
                      <input
                        value={protocolDraft}
                        onChange={(e) => setProtocolDraft(e.target.value)}
                        placeholder="Nº do protocolo (opcional)"
                        className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-xs outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => saveProtocol(item.id)}
                        className="px-3 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold"
                      >
                        Salvar
                      </button>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      disabled={downloadingId === item.id}
                      className="flex-1 py-2.5 rounded-xl bg-brand-emerald hover:bg-brand-emeraldDark text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {downloadingId === item.id ? 'Gerando...' : 'Baixar PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-brand-ink text-xs font-bold inline-flex items-center gap-1 transition"
                      aria-label="Editar recurso"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Deseja realmente excluir este recurso?')) {
                          onDelete(item.id);
                        }
                      }}
                      className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold inline-flex items-center gap-1 transition"
                      aria-label="Excluir recurso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
