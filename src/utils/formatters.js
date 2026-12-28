import templates from '../data/legalTemplates.json';

export function formatDateBR(dateStr) {
  if (!dateStr) return '___/___/____';
  const clean = String(dateStr).split(' ')[0].split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeBR(dateStr) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).trim().replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatCurrencyBRL(value) {
  const num = Number(value || 0);
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).split(' ')[0].split('T')[0];
  const target = new Date(`${clean}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  const diff = target.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function daysBetween(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return null;
  const s = new Date(`${String(startDateStr).split(' ')[0].split('T')[0]}T12:00:00`);
  const e = new Date(`${String(endDateStr).split(' ')[0].split('T')[0]}T12:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
}

export function getAppealTypeMeta(id) {
  return templates.appealTypes.find((t) => t.id === id) || templates.appealTypes[0];
}

export function getCategoryMeta(id) {
  return templates.categories.find((c) => c.id === id) || templates.categories[0];
}

export const STATUS_META = {
  rascunho: { label: 'Rascunho', bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },
  pronto: { label: 'Pronto (PDF)', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  protocolado: { label: 'Protocolado', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  deferido: { label: 'Deferido', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  indeferido: { label: 'Indeferido', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
};

export const SUBSCRIPTION_STATUS_META = {
  active: { label: 'Ativo', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  expired: { label: 'Vencido', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  suspended: { label: 'Suspenso', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
};
