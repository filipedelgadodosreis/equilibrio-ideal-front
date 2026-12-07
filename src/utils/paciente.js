// Regras puras do cadastro de paciente — sem React, sem API.
// As regras de validação espelham o PacienteValidator da API
// (equilibrio-ideal-api/EquilibrioIdeal.Application/Pacientes/PacienteValidator.cs);
// as mensagens são as mesmas, para a recepção ver o mesmo texto venha o erro
// do front ou do servidor.

export const MAIORIDADE   = 18;
export const IDADE_MAXIMA = 130;
export const FUSO_CLINICA = 'America/Sao_Paulo';

export const MOTIVOS_INATIVACAO = [
  'Alta', 'Desistência', 'Mudança', 'Troca de convênio', 'Óbito', 'Outro',
];

export const PARENTESCOS = [
  'Mãe', 'Pai', 'Avó', 'Avô', 'Tio(a)', 'Irmão(ã)',
  'Cônjuge', 'Filho(a)', 'Tutor(a) legal', 'Outro',
];

// Campos do formulário — e só eles vão no payload (nunca o objeto inteiro
// que veio da API, com id, convenioNome, ativo, criadoEm…).
export const FORM_VAZIO = {
  nome: '', cpf: '', rg: '', dataNascimento: '', sexo: '', estadoCivil: '',
  profissao: '', naturalidade: '',
  whatsapp: '', telefone: '', email: '', notificaWhatsapp: false,
  responsavelNome: '', responsavelCpf: '', responsavelParentesco: '', responsavelTelefone: '',
  emergenciaNome: '', emergenciaParentesco: '', emergenciaTelefone: '',
  cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '',
  observacoes: '',
  convenioId: '', numeroCarteirinha: '', validadeCarteirinha: '', nomeTitular: '',
};

// Ordem das abas da ficha; também define qual aba abre quando há erro.
export const ABAS = [
  { key: 'dados',       label: 'Dados pessoais' },
  { key: 'contato',     label: 'Contato' },
  { key: 'responsavel', label: 'Responsável e emergência' },
  { key: 'convenio',    label: 'Convênio' },
  { key: 'endereco',    label: 'Endereço' },
  { key: 'obs',         label: 'Observações' },
  { key: 'documentos',  label: 'Documentos' },
  { key: 'historico',   label: 'Consultas' },
  { key: 'auditoria',   label: 'Histórico de alterações' },   // só Admin
];

const ABA_DO_CAMPO = {
  nome: 'dados', cpf: 'dados', rg: 'dados', dataNascimento: 'dados', sexo: 'dados',
  estadoCivil: 'dados', profissao: 'dados', naturalidade: 'dados',
  whatsapp: 'contato', telefone: 'contato', email: 'contato', notificaWhatsapp: 'contato',
  responsavelNome: 'responsavel', responsavelCpf: 'responsavel',
  responsavelParentesco: 'responsavel', responsavelTelefone: 'responsavel',
  emergenciaNome: 'responsavel', emergenciaParentesco: 'responsavel', emergenciaTelefone: 'responsavel',
  convenioId: 'convenio', numeroCarteirinha: 'convenio', validadeCarteirinha: 'convenio', nomeTitular: 'convenio',
  cep: 'endereco', logradouro: 'endereco', numero: 'endereco', complemento: 'endereco',
  bairro: 'endereco', cidade: 'endereco', uf: 'endereco',
  observacoes: 'obs',
};

export function abaDoCampo(campo) {
  return ABA_DO_CAMPO[campo];
}

/** Aba (na ordem das abas) do primeiro campo com erro; null se não há erro. */
export function primeiraAbaComErro(erros) {
  const abasComErro = new Set(
    Object.entries(erros ?? {}).filter(([, msg]) => msg).map(([campo]) => abaDoCampo(campo)),
  );
  return ABAS.find(a => abasComErro.has(a.key))?.key ?? null;
}

// ── Máscaras ────────────────────────────────────────────────────────────────

export const digitos = v => String(v ?? '').replace(/\D/g, '');

export function mascaraCPF(v = '') {
  return digitos(v).slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})/, '$1-$2');
}

// (11) 98179-7291 para celular (11 dígitos) e (11) 3456-7890 para fixo (10).
// Limpa os não-dígitos antes de formatar, então serve tanto para o que está
// sendo digitado quanto para o valor que volta da API — mascarado ou cru.
export function mascaraTelefone(v = '') {
  const n = digitos(v).slice(0, 11);
  if (n.length <= 2)  return n;
  if (n.length <= 6)  return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}

export function validarCPF(cpf) {
  const n = digitos(cpf);
  if (n.length !== 11 || /^(\d)\1+$/.test(n)) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += parseInt(n[i]) * (10 - i);
  let r = (s * 10) % 11; if (r >= 10) r = 0;
  if (r !== parseInt(n[9])) return false;
  s = 0;
  for (let i = 0; i < 10; i++) s += parseInt(n[i]) * (11 - i);
  r = (s * 10) % 11; if (r >= 10) r = 0;
  return r === parseInt(n[10]);
}

const telefoneValido = v => [10, 11].includes(digitos(v).length);

// Campo em branco não é dado. Enviar null em vez de "" faz qualquer nullable da
// API aceitar (DateOnly?, int?, Guid?), sem precisar listar campo a campo.
// Comparação estrita para não converter false nem 0.
export function semVazios(obj) {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, v === '' ? null : v]),
  );
}

// <input type="month"> devolve "2027-12", que não é um DateOnly válido.
// Carteirinha vale até o fim do mês informado, então completamos com o último
// dia. Valor já completo ou vazio passa intacto.
export function fimDoMes(aaaaMM) {
  const m = typeof aaaaMM === 'string' && aaaaMM.match(/^(\d{4})-(\d{2})$/);
  if (!m) return aaaaMM;
  const ultimo = new Date(Number(m[1]), Number(m[2]), 0).getDate();
  return `${m[1]}-${m[2]}-${String(ultimo).padStart(2, '0')}`;
}

// ── Datas de calendário (AAAA-MM-DD, sem fuso) ──────────────────────────────
// Nunca new Date("2010-05-01"): isso é meia-noite UTC, que em São Paulo vira
// 30/04 às 21h e erra a idade no dia do aniversário.

function partesData(aaaaMMdd) {
  const m = typeof aaaaMMdd === 'string' && aaaaMMdd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? { a: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}

/** "Hoje" na clínica (America/Sao_Paulo), como AAAA-MM-DD — mesma data que a API usa. */
export function hojeNaClinica(agora = new Date()) {
  // en-CA formata como AAAA-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_CLINICA, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(agora);
}

/** Idade em anos completos; faz aniversário no próprio dia. null se data inválida. */
export function calcularIdade(nascimento, hoje) {
  const n = partesData(nascimento);
  const h = partesData(hoje);
  if (!n || !h) return null;
  let idade = h.a - n.a;
  if (h.m < n.m || (h.m === n.m && h.d < n.d)) idade--;
  return idade;
}

/** true só quando há data válida e a idade é < 18. Sem data, não dá para saber. */
export function ehMenor(dataNascimento, hoje) {
  const idade = calcularIdade(dataNascimento, hoje);
  return idade !== null && idade >= 0 && idade < MAIORIDADE;
}

/** dd/mm/aaaa a partir de AAAA-MM-DD, sem passar por Date. */
export function formatarDataCalendario(aaaaMMdd) {
  const p = partesData(aaaaMMdd);
  if (!p) return aaaaMMdd ?? '';
  return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.a}`;
}

// ── Validação ───────────────────────────────────────────────────────────────

const preenchido = v => String(v ?? '').trim() !== '';

/**
 * CPF do paciente é opcional só para menor de 18 cujo responsável legal tem
 * CPF válido (mesma regra da API). Usado na validação e no asterisco.
 */
export function cpfOpcional(form, hoje) {
  return ehMenor(form.dataNascimento, hoje) && validarCPF(form.responsavelCpf ?? '');
}

/**
 * Erros por campo, na ordem das abas. Objeto vazio = válido.
 * `hoje` em AAAA-MM-DD (use hojeNaClinica()).
 * `cpfOriginal` (edição): CPF gravado. Se o CPF do form tem os mesmos dígitos,
 * não valida os verificadores — paciente antigo com CPF inválido não é
 * bloqueado; a API segue a mesma regra.
 */
export function validarPaciente(form, hoje, { cpfOriginal } = {}) {
  const e = {};

  // Dados pessoais
  if (!preenchido(form.nome)) e.nome = 'Nome obrigatório.';
  const cpfMantido = cpfOriginal != null && digitos(form.cpf) === digitos(cpfOriginal);
  if (!preenchido(form.cpf)) {
    if (!cpfOpcional(form, hoje))
      e.cpf = ehMenor(form.dataNascimento, hoje)
        ? 'CPF obrigatório — ou informe o responsável legal com CPF válido.'
        : 'CPF obrigatório.';
  }
  else if (!cpfMantido && !validarCPF(form.cpf)) e.cpf = 'CPF inválido.';

  // Regra 1
  const idade = preenchido(form.dataNascimento) ? calcularIdade(form.dataNascimento, hoje) : null;
  if (!preenchido(form.dataNascimento)) e.dataNascimento = 'Data de nascimento obrigatória.';
  else if (idade === null) e.dataNascimento = 'Data de nascimento inválida.';
  else if (form.dataNascimento.slice(0, 10) > hoje) e.dataNascimento = 'Data de nascimento não pode ser futura.';
  else if (idade > IDADE_MAXIMA) e.dataNascimento = `Data de nascimento inválida — idade acima de ${IDADE_MAXIMA} anos.`;

  // Regra 6
  if (!preenchido(form.whatsapp)) e.whatsapp = 'WhatsApp obrigatório.';
  else if (!telefoneValido(form.whatsapp)) e.whatsapp = 'WhatsApp incompleto — informe DDD e número.';
  if (preenchido(form.telefone) && !telefoneValido(form.telefone)) e.telefone = 'Telefone incompleto — informe DDD e número.';

  // Regras 2, 3 e 4 — responsável
  if (!e.dataNascimento && ehMenor(form.dataNascimento, hoje)) {
    const sufixo = ' obrigatório para paciente menor de idade.';
    if (!preenchido(form.responsavelNome))       e.responsavelNome       = 'Nome do responsável' + sufixo;
    if (!preenchido(form.responsavelCpf))        e.responsavelCpf        = 'CPF do responsável' + sufixo;
    if (!preenchido(form.responsavelParentesco)) e.responsavelParentesco = 'Parentesco do responsável' + sufixo;
    if (!preenchido(form.responsavelTelefone))   e.responsavelTelefone   = 'Telefone do responsável' + sufixo;
  }
  if (preenchido(form.responsavelCpf)) {
    if (!validarCPF(form.responsavelCpf)) e.responsavelCpf = 'CPF do responsável inválido.';
    else if (digitos(form.responsavelCpf) === digitos(form.cpf)) e.responsavelCpf = 'CPF do responsável deve ser diferente do CPF do paciente.';
  }
  if (preenchido(form.responsavelParentesco) && !PARENTESCOS.includes(form.responsavelParentesco))
    e.responsavelParentesco = 'Parentesco inválido.';
  if (preenchido(form.responsavelTelefone) && !telefoneValido(form.responsavelTelefone))
    e.responsavelTelefone = 'Telefone do responsável incompleto — informe DDD e número.';

  // Regra 5 — emergência: tudo ou nada (parentesco é opcional)
  if ([form.emergenciaNome, form.emergenciaParentesco, form.emergenciaTelefone].some(preenchido)) {
    if (!preenchido(form.emergenciaNome)) e.emergenciaNome = 'Nome do contato de emergência obrigatório.';
    if (preenchido(form.emergenciaParentesco) && !PARENTESCOS.includes(form.emergenciaParentesco))
      e.emergenciaParentesco = 'Parentesco inválido.';
    if (!preenchido(form.emergenciaTelefone)) e.emergenciaTelefone = 'Telefone do contato de emergência obrigatório.';
    else if (!telefoneValido(form.emergenciaTelefone))
      e.emergenciaTelefone = 'Telefone do contato de emergência incompleto — informe DDD e número.';
  }

  return e;
}

// ── Conversão API ⇄ formulário ──────────────────────────────────────────────

/** Formulário a partir da ficha da API: só os campos do form, com máscaras. */
export function formDoPaciente(p) {
  const form = { ...FORM_VAZIO };
  for (const k of Object.keys(FORM_VAZIO)) {
    if (p?.[k] !== null && p?.[k] !== undefined) form[k] = p[k];
  }
  return {
    ...form,
    cpf:                 mascaraCPF(form.cpf),
    whatsapp:            mascaraTelefone(form.whatsapp),
    telefone:            mascaraTelefone(form.telefone),
    responsavelCpf:      mascaraCPF(form.responsavelCpf),
    responsavelTelefone: mascaraTelefone(form.responsavelTelefone),
    emergenciaTelefone:  mascaraTelefone(form.emergenciaTelefone),
  };
}

/** Payload de POST/PUT: só campos do formulário; CPFs e telefones só com dígitos. */
export function montarPayload(form) {
  const so = {};
  for (const k of Object.keys(FORM_VAZIO)) so[k] = form[k] ?? '';
  return semVazios({
    ...so,
    cpf:                 digitos(so.cpf),
    whatsapp:            digitos(so.whatsapp),
    telefone:            digitos(so.telefone),
    responsavelCpf:      digitos(so.responsavelCpf),
    responsavelTelefone: digitos(so.responsavelTelefone),
    emergenciaTelefone:  digitos(so.emergenciaTelefone),
    validadeCarteirinha: fimDoMes(so.validadeCarteirinha),
  });
}
