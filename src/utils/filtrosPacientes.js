// Filtros da lista de pacientes: Situação (chips) e Convênio (select),
// independentes e combináveis. Regras puras, sem React.
//
// Particular é um convênio como os outros (todo paciente tem convenioId) e é
// reconhecido pelo flag da API — convenioEhParticular na listagem de
// pacientes, ehParticular em GET /convenios —, nunca pelo nome nem por
// convenioId nulo.

export const SITUACOES = [
  { key: 'ativos',   label: 'Ativos' },
  { key: 'inativos', label: 'Inativos' },
  { key: 'todos',    label: 'Todos' },
];

export const SITUACAO_PADRAO      = 'ativos';
export const CONVENIO_TODOS       = 'todos';
export const CONVENIO_PARTICULAR  = 'particular';

export function naSituacao(p, situacao) {
  if (situacao === 'ativos')   return !!p.ativo;
  if (situacao === 'inativos') return !p.ativo;
  return true;
}

/** convenio: 'todos' | 'particular' | id de um convênio. */
export function noConvenio(p, convenio) {
  if (convenio === CONVENIO_TODOS)      return true;
  if (convenio === CONVENIO_PARTICULAR) return p.convenioEhParticular === true;
  return String(p.convenioId) === String(convenio);
}

export function filtrarPacientes(pacientes, { situacao, convenio }) {
  return pacientes.filter(p => naSituacao(p, situacao) && noConvenio(p, convenio));
}

/** Contagem de cada chip de Situação, sobre o conjunto inteiro. */
export function contarSituacoes(pacientes) {
  return Object.fromEntries(
    SITUACOES.map(s => [s.key, pacientes.filter(p => naSituacao(p, s.key)).length]),
  );
}

/**
 * Opções do select de Convênio, com contagem respeitando a Situação:
 * Todos, Particular e os demais convênios cadastrados em ordem alfabética
 * (inclusive os sem paciente, com zero).
 */
export function opcoesConvenio(pacientes, convenios, situacao) {
  const daSituacao = pacientes.filter(p => naSituacao(p, situacao));
  const contar     = convenio => daSituacao.filter(p => noConvenio(p, convenio)).length;

  const outros = convenios
    .filter(c => !c.ehParticular)
    .slice()
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'))
    .map(c => ({ value: String(c.id), label: c.nome, contagem: contar(String(c.id)) }));

  return [
    { value: CONVENIO_TODOS,      label: 'Todos',      contagem: daSituacao.length },
    { value: CONVENIO_PARTICULAR, label: 'Particular', contagem: contar(CONVENIO_PARTICULAR) },
    ...outros,
  ];
}
