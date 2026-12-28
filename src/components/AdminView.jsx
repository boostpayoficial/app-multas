import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Search,
  Edit3,
  KeyRound,
  Sparkles,
  Trash2,
  X,
  Save,
  Bell,
  Webhook,
  Users,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../utils/api.js';
import { SUBSCRIPTION_STATUS_META, formatDateTimeBR } from '../utils/formatters.js';

export default function AdminView({ onBack, onStartTour }) {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [tab, setTab] = useState('users'); // 'users' | 'webhooks'
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [ovRes, usersRes, whRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/webhooks'),
      ]);
      setOverview(ovRes.overview);
      setUsers(usersRes.users || []);
      setWebhooks(whRes.logs || []);
    } catch (err) {
      setFeedback(err.message || 'Erro ao carregar dados admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openEdit = (u) => {
    setEditingUser(u);
    setEditForm({
      name: u.name || '',
      phone: u.phone || '',
      plan_name: u.plan_name || 'Plano Pro',
      subscription_period: u.subscription_period || 'lifetime',
      subscription_status: u.raw_status || u.subscription_status || 'active',
      subscription_end: u.subscription_end ? u.subscription_end.split(' ')[0] : '',
    });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      await apiRequest(`/api/admin/users/${editingUser.id}`, {
        method: 'PUT',
        body: {
          ...editForm,
          subscription_end:
            editForm.subscription_period === 'lifetime'
              ? null
              : editForm.subscription_end
                ? `${editForm.subscription_end} 23:59:59`
                : undefined,
        },
      });
      setEditingUser(null);
      setFeedback('Usuário atualizado com sucesso!');
      await loadData();
    } catch (err) {
      setFeedback(err.message || 'Erro ao atualizar usuário.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (id) => {
    if (!window.confirm('Remover a senha deste usuário? No próximo login ele criará uma nova senha.')) return;
    await apiRequest(`/api/admin/users/${id}/reset-password`, { method: 'POST' });
    setFeedback('Senha resetada! O usuário definirá nova senha no próximo acesso.');
    await loadData();
  };

  const handleResetTutorial = async (id) => {
    await apiRequest(`/api/admin/users/${id}/reset-tutorial`, { method: 'POST' });
    setFeedback('Tutorial reativado para este usuário!');
    await loadData();
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Excluir permanentemente ${u.email} e todos os seus recursos?`)) return;
    try {
      await apiRequest(`/api/admin/users/${u.id}`, { method: 'DELETE' });
      setFeedback('Usuário excluído.');
      await loadData();
    } catch (err) {
      setFeedback(err.message || 'Erro ao excluir.');
    }
  };

  const handleTriggerPushBatch = async () => {
    setFeedback('Disparando lote Web Push...');
    const res = await apiRequest('/api/admin/push/send-batch', { method: 'POST' });
    setFeedback(`Lote finalizado: ${res.totalSent} notificação(ões) enviada(s) para ${res.totalUsers} usuário(s).`);
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.subscription_period_label || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-brand-surface animate-fade-in">
      {/* Header */}
      <div className="bg-brand-navy text-white px-4 pt-top-safe pb-5 rounded-b-3xl shadow-soft">
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="text-center">
            <h1 className="text-sm font-extrabold">Painel Admin</h1>
            <p className="text-[11px] text-slate-300">Gestão de assinantes &amp; planos</p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Atualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* KPIs */}
        {overview && (
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-white/10 rounded-2xl py-2.5 px-1">
              <p className="text-base font-extrabold">{overview.total_users}</p>
              <p className="text-[10px] text-slate-300">Usuários</p>
            </div>
            <div className="bg-white/10 rounded-2xl py-2.5 px-1">
              <p className="text-base font-extrabold text-brand-emerald">{overview.active_users}</p>
              <p className="text-[10px] text-slate-300">Ativos</p>
            </div>
            <div className="bg-white/10 rounded-2xl py-2.5 px-1">
              <p className="text-base font-extrabold text-rose-300">{overview.expired_users}</p>
              <p className="text-[10px] text-slate-300">Vencidos</p>
            </div>
            <div className="bg-white/10 rounded-2xl py-2.5 px-1">
              <p className="text-base font-extrabold text-blue-300">{overview.total_appeals}</p>
              <p className="text-[10px] text-slate-300">Recursos</p>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* Quick Admin Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleTriggerPushBatch}
            className="py-2.5 px-3 rounded-2xl bg-brand-emerald text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Bell className="w-3.5 h-3.5" />
            Disparar Push (lote)
          </button>
          <button
            type="button"
            onClick={onStartTour}
            className="py-2.5 px-3 rounded-2xl bg-white border border-slate-200 text-brand-navy text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Testar Tutorial
          </button>
        </div>

        {feedback && (
          <div className="text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback('')}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-slate-200/70 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
              tab === 'users' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Usuários ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('webhooks')}
            className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
              tab === 'webhooks' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" />
            Webhooks ({webhooks.length})
          </button>
        </div>

        {tab === 'users' && (
          <>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por e-mail, nome ou plano..."
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs outline-none focus:border-brand-navy"
              />
            </div>

            <div className="space-y-2.5">
              {filteredUsers.map((u) => {
                const subMeta = SUBSCRIPTION_STATUS_META[u.subscription_status] || SUBSCRIPTION_STATUS_META.active;
                return (
                  <div key={u.id} className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-extrabold text-brand-ink truncate">
                            {u.name || 'Sem nome'}
                          </h3>
                          {u.role === 'admin' && (
                            <span className="text-[9px] font-extrabold uppercase bg-brand-navy text-white px-1.5 py-0.5 rounded-md">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-brand-muted truncate">{u.email}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${subMeta.bg} ${subMeta.text} ${subMeta.border}`}>
                        {subMeta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-2xl p-2.5">
                      <div>
                        <span className="text-slate-400 block">Plano</span>
                        <span className="font-bold text-brand-ink truncate block">{u.subscription_period_label}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Vence</span>
                        <span className="font-bold text-brand-ink block">
                          {u.subscription_period === 'lifetime'
                            ? 'Vitalício'
                            : formatDateTimeBR(u.subscription_end)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Recursos</span>
                        <span className="font-bold text-brand-ink block">{u.appeals_count} • {u.has_password ? 'Senha OK' : 'Sem senha'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="flex-1 py-2 rounded-xl bg-brand-navy text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPassword(u.id)}
                        className="px-2.5 py-2 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-bold inline-flex items-center gap-1"
                        title="Resetar senha (força definir no próximo login)"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetTutorial(u.id)}
                        className="px-2.5 py-2 rounded-xl bg-emerald-50 text-brand-emeraldDark text-[11px] font-bold inline-flex items-center gap-1"
                        title="Exibir tutorial novamente"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="px-2.5 py-2 rounded-xl bg-rose-50 text-rose-600 text-[11px] font-bold"
                          title="Excluir usuário"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'webhooks' && (
          <div className="space-y-2.5">
            {webhooks.length === 0 ? (
              <div className="bg-white rounded-3xl p-6 text-center text-xs text-brand-muted border border-dashed border-slate-200">
                Nenhum webhook recebido ainda. Endpoint: <code className="font-mono font-bold text-brand-navy">POST /api/webhook/checkout</code>
              </div>
            ) : (
              webhooks.map((wh) => (
                <div key={wh.id} className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-card text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-navy">{wh.event}</span>
                    <span className="text-[10px] font-semibold text-slate-400">{wh.created_at}</span>
                  </div>
                  <p className="text-slate-700 truncate">{wh.customer_email}</p>
                  <p className="text-[11px] text-brand-emeraldDark font-semibold">
                    Período: {wh.period_resolved} • Status: {wh.status_resolved} {wh.order_id ? `• Pedido #${wh.order_id}` : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveUser}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-brand-ink">Editar usuário</h2>
                <p className="text-xs text-brand-muted truncate">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Nome</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Telefone</label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Nome do Plano</label>
                <input
                  value={editForm.plan_name}
                  onChange={(e) => setEditForm((f) => ({ ...f, plan_name: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Período</label>
                <select
                  value={editForm.subscription_period}
                  onChange={(e) => setEditForm((f) => ({ ...f, subscription_period: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
                >
                  <option value="monthly">Mensal</option>
                  <option value="quarterly">Trimestral</option>
                  <option value="annual">Anual</option>
                  <option value="lifetime">Vitalício</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Status</label>
                <select
                  value={editForm.subscription_status}
                  onChange={(e) => setEditForm((f) => ({ ...f, subscription_status: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
                >
                  <option value="active">Ativo</option>
                  <option value="expired">Vencido</option>
                  <option value="suspended">Suspenso</option>
                </select>
              </div>

              {editForm.subscription_period !== 'lifetime' && (
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Data de vencimento</label>
                  <input
                    type="date"
                    value={editForm.subscription_end}
                    onChange={(e) => setEditForm((f) => ({ ...f, subscription_end: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
