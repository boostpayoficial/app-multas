import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ImagePlus,
  Trash2,
  AlertTriangle,
  Sparkles,
  Save,
  FileCheck2,
} from 'lucide-react';
import templates from '../data/legalTemplates.json';
import { buildAppealText } from '../utils/appealBuilder.js';
import { compressImageFile } from '../utils/imageCompressor.js';
import { generateAppealPdf } from '../utils/pdfGenerator.js';
import { daysBetween, formatBytes, getCategoryMeta } from '../utils/formatters.js';

const STEPS = [
  'Tipo & Motivo',
  'Dados do Auto',
  'Fatos & Partes',
  'Anexos',
  'Revisão & PDF',
];

function createEmptyForm(user, initialType, initialCategory) {
  return {
    appeal_type: initialType || 'defesa_previa',
    infraction_category: initialCategory || 'erro_dados',
    status: 'pronto',
    protocol_number: '',
    ait_number: '',
    orgao_autuador: '',
    plate: '',
    vehicle_brand: '',
    vehicle_model: '',
    infraction_code: '',
    infraction_date: '',
    infraction_time: '',
    infraction_location: '',
    notification_date: '',
    deadline_date: '',
    fine_amount: '',
    points: '4',
    is_ppd: false,
    owner_name: user?.name || '',
    owner_cpf: user?.document || '',
    owner_cnh: '',
    owner_address: '',
    owner_city: '',
    owner_state: '',
    owner_phone: user?.phone || '',
    owner_email: user?.email || '',
    driver_name: '',
    driver_cpf: '',
    driver_cnh: '',
    driver_address: '',
    form_answers: {},
    generated_text: '',
    attachments: [],
  };
}

export default function AppealWizardView({
  user,
  initialAppeal,
  initialType,
  initialCategory,
  onSave,
  onCancel,
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() =>
    initialAppeal ? { ...createEmptyForm(user), ...initialAppeal } : createEmptyForm(user, initialType, initialCategory)
  );
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (initialAppeal) {
      setForm({ ...createEmptyForm(user), ...initialAppeal });
      setStep(0);
    } else {
      setForm(createEmptyForm(user, initialType, initialCategory));
      setStep(0);
    }
  }, [initialAppeal, initialType, initialCategory, user]);

  const categoryMeta = getCategoryMeta(form.infraction_category);
  const isIndication =
    form.appeal_type === 'indicacao_condutor' || form.infraction_category === 'indicacao_condutor';

  const expeditionDays = daysBetween(form.infraction_date, form.notification_date);
  const hasLateNotification = expeditionDays !== null && expeditionDays > 30;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateAnswer = (key, value) => {
    setForm((prev) => ({
      ...prev,
      form_answers: { ...(prev.form_answers || {}), [key]: value },
    }));
  };

  const regenerateText = () => {
    const text = buildAppealText(form);
    setForm((prev) => ({ ...prev, generated_text: text }));
  };

  const handleGoNext = () => {
    if (step === 3) {
      // Gera a peça jurídica automaticamente ao avançar para a revisão
      setForm((prev) => ({
        ...prev,
        generated_text: prev.generated_text?.trim() ? prev.generated_text : buildAppealText(prev),
      }));
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setCompressing(true);
    setFeedback({ type: '', text: '' });
    try {
      const remaining = Math.max(0, 8 - form.attachments.length);
      const selected = files.slice(0, remaining);
      const compressedList = [];
      for (const file of selected) {
        const compressed = await compressImageFile(file);
        compressedList.push(compressed);
      }
      setForm((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...compressedList],
      }));
      setFeedback({
        type: 'success',
        text: `${compressedList.length} foto(s) comprimida(s) e anexada(s) com sucesso!`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Erro ao comprimir imagem.' });
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const removeAttachment = (id) => {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((att) => att.id !== id),
    }));
  };

  const updateAttachmentCaption = (id, caption) => {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.map((att) => (att.id === id ? { ...att, caption } : att)),
    }));
  };

  const handleSave = async (statusOverride) => {
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        ...form,
        status: statusOverride || form.status || 'pronto',
        generated_text: form.generated_text?.trim() ? form.generated_text : buildAppealText(form),
        fine_amount: Number(form.fine_amount || 0),
        points: Number(form.points || 0),
      };
      const saved = await onSave(payload);
      setForm((prev) => ({ ...prev, ...saved }));
      setFeedback({ type: 'success', text: 'Recurso salvo na sua conta com segurança!' });
      return saved;
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Erro ao salvar recurso.' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    setFeedback({ type: '', text: '' });
    try {
      const finalAppeal = {
        ...form,
        generated_text: form.generated_text?.trim() ? form.generated_text : buildAppealText(form),
      };
      // Salva automaticamente antes de baixar o PDF
      await onSave({ ...finalAppeal, status: finalAppeal.status === 'rascunho' ? 'pronto' : finalAppeal.status });
      const info = await generateAppealPdf(finalAppeal);
      setFeedback({
        type: 'success',
        text: `PDF pronto baixado (${info.pages} pág., ${formatBytes(info.size)})!`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Erro ao gerar PDF.' });
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-surface animate-fade-in">
      {/* Top sticky header */}
      <div className="sticky top-0 z-30 bg-brand-navy text-white px-4 pt-top-safe pb-3.5 shadow-md">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            aria-label="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="text-center">
            <h1 className="text-sm font-extrabold">{form.id ? 'Editar Recurso' : 'Novo Recurso Guiado'}</h1>
            <p className="text-[11px] text-slate-300">
              Etapa {step + 1} de {STEPS.length}: {STEPS[step]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSave('rascunho')}
            disabled={saving}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Salvar
          </button>
        </div>

        {/* Progress bars */}
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (idx === 4 && !form.generated_text) regenerateText();
                setStep(idx);
              }}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? 'bg-brand-emerald' : 'bg-white/20'
              }`}
              aria-label={`Ir para ${label}`}
            />
          ))}
        </div>
      </div>

      <div className="px-4 py-4 space-y-4 max-w-lg mx-auto">
        {feedback.text && (
          <div
            className={`text-xs rounded-2xl px-3.5 py-2.5 font-medium border ${
              feedback.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* STEP 0: Tipo de Peça + Motivo */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-2.5">
              <h2 className="text-sm font-extrabold text-brand-ink">1. Qual peça você precisa gerar?</h2>
              {templates.appealTypes.map((type) => {
                const selected = form.appeal_type === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => {
                      updateField('appeal_type', type.id);
                      if (type.id === 'indicacao_condutor') {
                        updateField('infraction_category', 'indicacao_condutor');
                      }
                    }}
                    className={`w-full text-left p-3.5 rounded-2xl border-2 transition ${
                      selected
                        ? 'border-brand-emerald bg-emerald-50/60'
                        : 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-brand-ink">{type.label}</span>
                      {selected && (
                        <span className="w-5 h-5 rounded-full bg-brand-emerald text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-brand-navy mt-0.5">{type.stage}</p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{type.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-2.5">
              <h2 className="text-sm font-extrabold text-brand-ink">2. Qual a tese / tipo de infração?</h2>
              {templates.categories.map((cat) => {
                const selected = form.infraction_category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateField('infraction_category', cat.id)}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition flex items-start justify-between gap-2 ${
                      selected
                        ? 'border-brand-navy bg-brand-navy/5'
                        : 'border-slate-100 bg-white hover:border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-brand-ink">{cat.title}</p>
                      <p className="text-[11px] text-brand-muted mt-0.5">{cat.subtitle}</p>
                      <span className="inline-block text-[10px] font-bold text-brand-emeraldDark mt-1">
                        {cat.badge}
                      </span>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-brand-navy text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 1: Dados do Auto de Infração */}
        {step === 1 && (
          <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3.5">
            <h2 className="text-sm font-extrabold text-brand-ink">Dados da Notificação / AIT</h2>

            {hasLateNotification && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-brand-emeraldDark shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900">
                  <p className="font-bold">Possível nulidade automática detectada!</p>
                  <p className="mt-0.5">
                    Passaram-se <strong>{expeditionDays} dias</strong> entre a infração e a notificação (limite legal: 30 dias — Art. 281 § único II do CTB).
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Número do AIT (Auto de Infração)</label>
                <input
                  value={form.ait_number}
                  onChange={(e) => updateField('ait_number', e.target.value)}
                  placeholder="Ex.: A012345678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div className="col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Órgão Autuador</label>
                <input
                  value={form.orgao_autuador}
                  onChange={(e) => updateField('orgao_autuador', e.target.value)}
                  placeholder="Ex.: DETRAN-SP, PRF, DNIT, CET..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Placa</label>
                <input
                  value={form.plate}
                  onChange={(e) => updateField('plate', e.target.value.toUpperCase())}
                  placeholder="ABC1D23"
                  maxLength={8}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm uppercase font-semibold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Cód. da Infração</label>
                <input
                  value={form.infraction_code}
                  onChange={(e) => updateField('infraction_code', e.target.value)}
                  placeholder="Ex.: 745-50"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Marca</label>
                <input
                  value={form.vehicle_brand}
                  onChange={(e) => updateField('vehicle_brand', e.target.value)}
                  placeholder="Ex.: Volkswagen"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Modelo / Cor</label>
                <input
                  value={form.vehicle_model}
                  onChange={(e) => updateField('vehicle_model', e.target.value)}
                  placeholder="Ex.: Gol Prata"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Data da Infração</label>
                <input
                  type="date"
                  value={form.infraction_date}
                  onChange={(e) => updateField('infraction_date', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Hora</label>
                <input
                  type="time"
                  value={form.infraction_time}
                  onChange={(e) => updateField('infraction_time', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                />
              </div>

              <div className="col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Local exato da infração</label>
                <input
                  value={form.infraction_location}
                  onChange={(e) => updateField('infraction_location', e.target.value)}
                  placeholder="Rua/Av., nº, bairro, rodovia km..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Data Notificação</label>
                <input
                  type="date"
                  value={form.notification_date}
                  onChange={(e) => updateField('notification_date', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Prazo Limite Defesa</label>
                <input
                  type="date"
                  value={form.deadline_date}
                  onChange={(e) => updateField('deadline_date', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Valor da Multa (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.fine_amount}
                  onChange={(e) => updateField('fine_amount', e.target.value)}
                  placeholder="195.23"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Pontos na CNH</label>
                <select
                  value={form.points}
                  onChange={(e) => updateField('points', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-sm"
                >
                  <option value="0">0 pts (sem pontuação)</option>
                  <option value="3">3 pts (Leve)</option>
                  <option value="4">4 pts (Média)</option>
                  <option value="5">5 pts (Grave)</option>
                  <option value="7">7 pts (Gravíssima)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-3 bg-rose-50 border border-rose-200 rounded-2xl p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.is_ppd)}
                onChange={(e) => updateField('is_ppd', e.target.checked)}
                className="w-4 h-4 accent-rose-600"
              />
              <span className="text-xs font-semibold text-rose-900">
                Estou com CNH Provisória (PPD) — incluir alerta de urgência na peça
              </span>
            </label>
          </div>
        )}

        {/* STEP 2: Perguntas Guiadas + Proprietário / Condutor */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
              <div>
                <h2 className="text-sm font-extrabold text-brand-ink">{categoryMeta.title}</h2>
                <p className="text-[11px] text-brand-muted mt-0.5">
                  Base legal: {categoryMeta.legalBasis.join(' • ')}
                </p>
              </div>

              {categoryMeta.questions.map((q) => (
                <div key={q.id}>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">{q.label}</label>
                  {q.type === 'select' ? (
                    <select
                      value={form.form_answers?.[q.id] || ''}
                      onChange={(e) => updateAnswer(q.id, e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                    >
                      <option value="">Selecione uma opção...</option>
                      {q.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : q.type === 'date' ? (
                    <input
                      type="date"
                      value={form.form_answers?.[q.id] || ''}
                      onChange={(e) => updateAnswer(q.id, e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs"
                    />
                  ) : (
                    <textarea
                      rows={4}
                      value={form.form_answers?.[q.id] || ''}
                      onChange={(e) => updateAnswer(q.id, e.target.value)}
                      placeholder={q.placeholder}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-xs leading-relaxed"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
              <h2 className="text-sm font-extrabold text-brand-ink">Dados do Proprietário / Requerente</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Nome completo</label>
                  <input
                    value={form.owner_name}
                    onChange={(e) => updateField('owner_name', e.target.value)}
                    placeholder="Nome igual ao documento"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">CPF</label>
                  <input
                    value={form.owner_cpf}
                    onChange={(e) => updateField('owner_cpf', e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">CNH</label>
                  <input
                    value={form.owner_cnh}
                    onChange={(e) => updateField('owner_cnh', e.target.value)}
                    placeholder="Nº registro"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Endereço</label>
                  <input
                    value={form.owner_address}
                    onChange={(e) => updateField('owner_address', e.target.value)}
                    placeholder="Rua, nº, complemento, bairro"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Cidade</label>
                  <input
                    value={form.owner_city}
                    onChange={(e) => updateField('owner_city', e.target.value)}
                    placeholder="Ex.: São Paulo"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">UF</label>
                  <input
                    value={form.owner_state}
                    onChange={(e) => updateField('owner_state', e.target.value.toUpperCase())}
                    placeholder="SP"
                    maxLength={2}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none text-sm uppercase"
                  />
                </div>
              </div>
            </div>

            {isIndication && (
              <div className="bg-emerald-50/70 rounded-3xl p-4 border border-emerald-200 space-y-3">
                <h2 className="text-sm font-extrabold text-emerald-950">Dados do Condutor Indicado</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-[11px] font-bold text-emerald-900 block mb-1">Nome completo</label>
                    <input
                      value={form.driver_name}
                      onChange={(e) => updateField('driver_name', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-emerald-900 block mb-1">CPF do Condutor</label>
                    <input
                      value={form.driver_cpf}
                      onChange={(e) => updateField('driver_cpf', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-emerald-900 block mb-1">CNH do Condutor</label>
                    <input
                      value={form.driver_cnh}
                      onChange={(e) => updateField('driver_cnh', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white outline-none text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[11px] font-bold text-emerald-900 block mb-1">Endereço do Condutor</label>
                    <input
                      value={form.driver_address}
                      onChange={(e) => updateField('driver_address', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white outline-none text-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Anexos Comprimidos */}
        {step === 3 && (
          <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-4">
            <div>
              <h2 className="text-sm font-extrabold text-brand-ink">Fotos e Comprovantes (Anexos)</h2>
              <p className="text-xs text-brand-muted mt-0.5 leading-relaxed">
                As imagens são comprimidas automaticamente no seu celular e embutidas no final do PDF pronto para protocolar (até 8 anexos).
              </p>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-brand-emerald/50 bg-emerald-50/40 rounded-2xl p-6 cursor-pointer hover:bg-emerald-50 transition">
              <ImagePlus className="w-8 h-8 text-brand-emeraldDark mb-2" />
              <span className="text-xs font-bold text-brand-ink">
                {compressing ? 'Comprimindo imagens...' : 'Toque para adicionar fotos ou prints'}
              </span>
              <span className="text-[11px] text-brand-muted mt-0.5">
                {form.attachments.length}/8 anexos • JPG, PNG ou WebP
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={compressing || form.attachments.length >= 8}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {form.attachments.length > 0 && (
              <div className="space-y-3">
                {form.attachments.map((att, idx) => {
                  const savedPct =
                    att.originalSize > 0
                      ? Math.max(0, Math.round((1 - att.compressedSize / att.originalSize) * 100))
                      : 0;
                  return (
                    <div
                      key={att.id}
                      className="flex items-start gap-3 p-2.5 rounded-2xl border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={att.dataUrl}
                        alt={att.caption}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-brand-navy">Anexo {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeAttachment(att.id)}
                            className="text-rose-500 hover:text-rose-700 p-1"
                            aria-label="Remover anexo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          value={att.caption}
                          onChange={(e) => updateAttachmentCaption(att.id, e.target.value)}
                          placeholder="Legenda da evidência"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                        />
                        <p className="text-[10px] text-brand-emeraldDark font-semibold">
                          Comprimido: {formatBytes(att.compressedSize)}
                          {savedPct > 0 ? ` (${savedPct}% menor)` : ''}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Revisão & Geração do PDF */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-4 shadow-card border border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-brand-emeraldDark" />
                  <h2 className="text-sm font-extrabold text-brand-ink">Minuta Jurídica Pronta</h2>
                </div>
                <button
                  type="button"
                  onClick={regenerateText}
                  className="text-[11px] font-bold text-brand-navy bg-brand-navy/5 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 hover:bg-brand-navy/10"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Regerar texto
                </button>
              </div>
              <p className="text-[11px] text-brand-muted">
                Revise ou personalize qualquer trecho antes de baixar o PDF final com seus {form.attachments.length} anexo(s) comprimido(s).
              </p>

              <textarea
                rows={15}
                value={form.generated_text}
                onChange={(e) => updateField('generated_text', e.target.value)}
                className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy outline-none text-[11px] leading-relaxed font-mono"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={generatingPdf}
              className="w-full py-4 rounded-2xl bg-brand-emerald hover:bg-brand-emeraldDark text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition disabled:opacity-60"
            >
              <Download className="w-5 h-5" />
              {generatingPdf ? 'Gerando PDF...' : 'Baixar PDF Pronto para Protocolar'}
            </button>

            <button
              type="button"
              onClick={() => handleSave('pronto')}
              disabled={saving}
              className="w-full py-3 rounded-2xl bg-brand-navy hover:bg-brand-navyLight text-white font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Apenas salvar na minha conta'}
            </button>
          </div>
        )}

        {/* Bottom Wizard Navigation */}
        <div className="flex items-center justify-between gap-3 pt-2 pb-6">
          <button
            type="button"
            onClick={() => (step === 0 ? onCancel() : setStep((s) => s - 1))}
            className="px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5 shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 0 ? 'Cancelar' : 'Voltar'}
          </button>

          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={handleGoNext}
              className="flex-1 py-3 rounded-2xl bg-brand-navy hover:bg-brand-navyLight text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-md active:scale-[0.99] transition"
            >
              Continuar
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
