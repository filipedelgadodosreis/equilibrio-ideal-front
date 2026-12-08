import { digitos, validarCPF } from './paciente';

export const ESPECIALIDADES_PROF = [
  { value: 'Psicologia',     label: 'Psicologia',     conselho: 'CRP',  exemplo: 'CRP 06/123456' },
  { value: 'Fonoaudiologia', label: 'Fonoaudiologia', conselho: 'CRFa', exemplo: 'CRFa 2-12345' },
  { value: 'Nutricao',       label: 'Nutrição',       conselho: 'CRN',  exemplo: 'CRN-3 12345' },
];

export const FORM_PROFISSIONAL_VAZIO = {
  nome: '', especialidade: '', cpf: '', registroConselho: '', whatsapp: '', email: '', ativo: true,
};

export const AVISO_SEM_ESCALA = 'Sem escala, este profissional não aparece na agenda.';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Mesmas regras da API (nome, especialidade, CPF válido e registro obrigatórios). */
export function validarProfissional(f) {
  const e = {};
  if (!f.nome?.trim())             e.nome = 'Nome é obrigatório.';
  if (!f.especialidade)            e.especialidade = 'Especialidade é obrigatória.';
  if (!digitos(f.cpf))             e.cpf = 'CPF é obrigatório.';
  else if (!validarCPF(f.cpf))     e.cpf = 'CPF inválido.';
  if (!f.registroConselho?.trim()) e.registroConselho = 'Número do registro no conselho (CRP/CRFa/CRN) é obrigatório.';
  const fone = digitos(f.whatsapp);
  if (fone && (fone.length < 10 || fone.length > 11)) e.whatsapp = 'Telefone com DDD: 10 ou 11 dígitos.';
  if (f.email?.trim() && !EMAIL.test(f.email.trim())) e.email = 'E-mail inválido.';
  return e;
}

export function montarPayloadProfissional(f, atual = null) {
  return {
    nome:             f.nome.trim(),
    especialidade:    f.especialidade,
    cpf:              digitos(f.cpf),
    registroConselho: f.registroConselho.trim(),
    whatsapp:         digitos(f.whatsapp) || null,
    telefone:         atual?.telefone ?? null,   // campo antigo, não editado aqui: preservado
    email:            f.email?.trim() || null,
    ativo:            !!f.ativo,
  };
}

export function formDoProfissional(p) {
  return {
    nome: p.nome ?? '', especialidade: p.especialidade ?? '', cpf: p.cpf ?? '',
    registroConselho: p.registroConselho ?? '', whatsapp: p.whatsapp ?? p.telefone ?? '',
    email: p.email ?? '', ativo: p.ativo ?? true,
  };
}
