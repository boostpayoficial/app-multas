import templates from '../data/legalTemplates.json';
import { formatDateBR, formatCurrencyBRL } from './formatters.js';

function interpolate(str, vars) {
  return String(str || '').replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = vars[key];
    return val !== undefined && val !== null && String(val).trim() !== '' ? String(val).trim() : `[${key}]`;
  });
}

export function buildAppealText(data) {
  const appealType = templates.appealTypes.find((t) => t.id === data.appeal_type) || templates.appealTypes[0];
  const category = templates.categories.find((c) => c.id === data.infraction_category) || templates.categories[0];
  const answers = data.form_answers || {};

  const vars = {
    ait_number: data.ait_number || 'NÃO INFORMADO',
    orgao_autuador: (data.orgao_autuador || 'ÓRGÃO DE TRÂNSITO COMPETENTE').toUpperCase(),
    plate: (data.plate || '___-____').toUpperCase(),
    vehicle_model: data.vehicle_model || '',
    vehicle_brand: data.vehicle_brand || '',
    infraction_code: data.infraction_code || 'N/I',
    infraction_date: formatDateBR(data.infraction_date),
    infraction_time: data.infraction_time || 'N/I',
    infraction_location: data.infraction_location || 'local constante do auto',
    notification_date: formatDateBR(data.notification_date),
    deadline_date: formatDateBR(data.deadline_date),
    fine_amount: formatCurrencyBRL(data.fine_amount),
    owner_name: data.owner_name || 'REQUERENTE',
    owner_cpf: data.owner_cpf || '___.___.___-__',
    owner_cnh: data.owner_cnh || '___________',
    owner_address: data.owner_address || 'endereço completo',
    owner_city: data.owner_city || 'Cidade',
    owner_state: (data.owner_state || 'UF').toUpperCase(),
    owner_phone: data.owner_phone || '',
    owner_email: data.owner_email || '',
    driver_name: data.driver_name || 'CONDUTOR(A) INDICADO(A)',
    driver_cpf: data.driver_cpf || '___.___.___-__',
    driver_cnh: data.driver_cnh || '___________',
    driver_address: data.driver_address || '',
    dispatch_date: formatDateBR(answers.dispatch_date || data.notification_date),
    error_type: answers.error_type || 'inconsistência formal no auto de infração',
    error_detail: answers.error_detail || 'Os dados registrados não correspondem à realidade fática do veículo ou do local.',
    sign_issue: answers.sign_issue || 'deficiência na sinalização viária',
    sign_detail: answers.sign_detail || 'A sinalização não atendia às condições de visibilidade exigidas pelo CTB.',
    delay_detail: answers.delay_detail || 'A expedição ultrapassou os 30 dias corridos previstos no CTB.',
    indication_reason: answers.indication_reason || 'O veículo encontrava-se sob posse e direção do(a) condutor(a) acima qualificado(a).',
    radar_issue: answers.radar_issue || 'ausência de comprovação de aferição válida pelo INMETRO',
    radar_detail: answers.radar_detail || 'Não consta comprovação de verificação metrológica regular do equipamento.',
    custom_summary: answers.custom_summary || 'Conforme documentos anexos, a autuação merece integral revisão e cancelamento.',
  };

  const today = new Date();
  const dateLong = today.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const ppdParagraph = data.is_ppd
    ? '\n\nRessalta-se, ainda, a especial urgência da análise do presente pedido, uma vez que o(a) recorrente encontra-se com Permissão para Dirigir (PPD), podendo a manutenção indevida da penalidade acarretar prejuízo severo e desproporcional ao seu direito de obtenção da CNH definitiva.'
    : '';

  const driverQualification =
    data.appeal_type === 'indicacao_condutor' || data.infraction_category === 'indicacao_condutor'
      ? `\n\nDADOS DO CONDUTOR INDICADO:\nNome: ${vars.driver_name}\nCPF: ${vars.driver_cpf} | CNH: ${vars.driver_cnh}\nEndereço: ${vars.driver_address || 'Conforme documento anexo'}`
      : '';

  const facts = interpolate(category.factsTemplate, vars) + ppdParagraph;
  const law = interpolate(category.lawTemplate, vars);
  const requests = category.requests
    .map((req, idx) => `${idx + 1}. ${interpolate(req, vars)}`)
    .join('\n');

  const lines = [
    `${appealType.recipientPrefix} ${vars.orgao_autuador}`,
    '',
    `REF.: ${appealType.label.toUpperCase()}`,
    `Auto de Infração (AIT) nº: ${vars.ait_number}`,
    `Placa: ${vars.plate}${vars.vehicle_brand || vars.vehicle_model ? ` | Veículo: ${vars.vehicle_brand} ${vars.vehicle_model}`.trim() : ''}`,
    `Data/Hora da Infração: ${vars.infraction_date} às ${vars.infraction_time} | Código: ${vars.infraction_code}`,
    `Local: ${vars.infraction_location}`,
    '',
    '1. QUALIFICAÇÃO DO(A) REQUERENTE',
    `${vars.owner_name}, inscrito(a) no CPF sob nº ${vars.owner_cpf}, portador(a) da CNH nº ${vars.owner_cnh}, residente e domiciliado(a) em ${vars.owner_address}, ${vars.owner_city}/${vars.owner_state}${vars.owner_phone ? `, telefone ${vars.owner_phone}` : ''}${vars.owner_email ? `, e-mail ${vars.owner_email}` : ''}, vem, tempestivamente e com fundamento no Código de Trânsito Brasileiro e na Constituição Federal, apresentar a presente ${appealType.label.toUpperCase()}, pelos fatos e fundamentos jurídicos a seguir expostos.${driverQualification}`,
    '',
    '2. DOS FATOS',
    facts,
    '',
    '3. DO DIREITO E DA FUNDAMENTAÇÃO JURÍDICA',
    `Base legal aplicável: ${category.legalBasis.join('; ')}.`,
    '',
    law,
    '',
    '4. DO PEDIDO',
    'Diante do exposto, requer-se a Vossa Senhoria:',
    requests,
    '',
    `Termos em que pede e espera deferimento.`,
    '',
    `${vars.owner_city}/${vars.owner_state}, ${dateLong}.`,
    '',
    '______________________________________________',
    `${vars.owner_name}`,
    `CPF: ${vars.owner_cpf} | CNH: ${vars.owner_cnh}`,
  ];

  if (data.appeal_type === 'indicacao_condutor' || data.infraction_category === 'indicacao_condutor') {
    lines.push(
      '',
      '______________________________________________',
      `${vars.driver_name} (Condutor Indicado)`,
      `CPF: ${vars.driver_cpf} | CNH: ${vars.driver_cnh}`
    );
  }

  return lines.join('\n');
}
