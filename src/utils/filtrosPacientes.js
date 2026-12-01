// Lista de pacientes paginada na API (GET /pacientes com situacao, convenioId,
// ordem, pagina, tamanhoPagina). Aqui só ficam as regras puras de montar os
// parâmetros, as opções do select e a faixa "x–y de N"; filtrar, contar e
// ordenar é trabalho do servidor.

export const SITUACOES = [
  { key: 'ativos',   label: 'Ativos' },
  { key: 'inativos', label: 'Inativos' },
  { key: 'todos',    label: 'Todos' },
];

export const ORDENACOES = [
  { key: 'nome',     label: 'Nome A–Z' },
  { key: 'ultima',   label: 'Última consulta' },
  { key: 'cadastro', label: 'Data de cadastro' },
];

export const SITUACAO_PADRAO = 'ativos';
export const CONVENIO_TODOS  = 'todos';
export const ORDEM_PADRAO    = 'nome';
export const TAMANHO_PAGINA  = 50;

/** Query string de GET /pacientes no formato paginado. */
export function paramsDaLista({ busca, situacao, convenio, ordem, pagina }) {
  return {
    busca:         busca?.trim() || undefined,
    situacao,
    convenioId:    convenio && convenio !== CONVENIO_TODOS ? convenio : undefined,
    ordem,
    pagina,
    tamanhoPagina: TAMANHO_PAGINA,
  };
}

/**
 * Opções do select de Convênio a partir de contagens.convenios da API (que
 * já respeitam busca e situação): Todos, Particular (pelo ehParticular, não
 * pelo nome) e os demais em ordem alfabética, inclusive com zero.
 */
export function opcoesConvenio(contagens, situacao) {
  const convenios  = contagens?.convenios ?? [];
  const particular = convenios.find(c => c.ehParticular);
  const outros     = convenios
    .filter(c => !c.ehParticular)
    .slice()
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));

  return [
    { value: CONVENIO_TODOS, label: 'Todos', contagem: contagens?.situacao?.[situacao] ?? 0 },
    ...(particular
      ? [{ value: String(particular.convenioId), label: 'Particular', contagem: particular.quantidade }]
      : []),
    ...outros.map(c => ({ value: String(c.convenioId), label: c.nome, contagem: c.quantidade })),
  ];
}

/** "x–y de N" e se há página anterior/próxima. */
export function faixaDaPagina({ pagina = 1, tamanhoPagina = TAMANHO_PAGINA, total = 0 } = {}) {
  const inicio = total === 0 ? 0 : (pagina - 1) * tamanhoPagina + 1;
  const fim    = Math.min(pagina * tamanhoPagina, total);
  return {
    inicio, fim, total,
    temAnterior: pagina > 1,
    temProxima:  pagina * tamanhoPagina < total,
  };
}
