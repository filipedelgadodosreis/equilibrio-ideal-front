import { describe, it, expect } from 'vitest';
import { paramsDaLista, opcoesConvenio, faixaDaPagina, TAMANHO_PAGINA } from './filtrosPacientes';
import { PARTICULAR, HAPVIDA } from '../test/dadosPacientes';

const CONTAGENS = {
  situacao: { ativos: 3, inativos: 2, todos: 5 },
  // Como a API devolve: ordenado por nome, Particular no meio.
  convenios: [
    { convenioId: 'b', nome: 'Bradesco Saúde',    ehParticular: false, quantidade: 0 },
    { convenioId: HAPVIDA, nome: 'Hapvida Notredame', ehParticular: false, quantidade: 1 },
    { convenioId: PARTICULAR, nome: 'Particular', ehParticular: true,  quantidade: 1 },
    { convenioId: 'u', nome: 'Unimed',            ehParticular: false, quantidade: 1 },
  ],
};

describe('paramsDaLista', () => {
  it('monta o formato paginado, sem convenioId para "todos" e sem busca vazia', () => {
    expect(paramsDaLista({ busca: '  ', situacao: 'ativos', convenio: 'todos', ordem: 'nome', pagina: 1 }))
      .toEqual({ busca: undefined, situacao: 'ativos', convenioId: undefined, ordem: 'nome', pagina: 1, tamanhoPagina: TAMANHO_PAGINA });
  });

  it('envia o convenioId escolhido e a busca aparada', () => {
    expect(paramsDaLista({ busca: ' Ana ', situacao: 'todos', convenio: HAPVIDA, ordem: 'ultima', pagina: 3 }))
      .toMatchObject({ busca: 'Ana', convenioId: HAPVIDA, ordem: 'ultima', pagina: 3 });
  });
});

describe('opcoesConvenio', () => {
  it('Todos com o total da situação, Particular pelo flag, demais em ordem alfabética', () => {
    const opcoes = opcoesConvenio(CONTAGENS, 'ativos');
    expect(opcoes.map(o => o.label)).toEqual(['Todos', 'Particular', 'Bradesco Saúde', 'Hapvida Notredame', 'Unimed']);
    expect(opcoes.map(o => o.contagem)).toEqual([3, 1, 0, 1, 1]);
    expect(opcoes[1].value).toBe(PARTICULAR);
  });

  it('o total de "Todos" acompanha a situação escolhida', () => {
    expect(opcoesConvenio(CONTAGENS, 'inativos')[0].contagem).toBe(2);
  });

  it('um convênio chamado "Particular ..." sem o flag não é o Particular', () => {
    const opcoes = opcoesConvenio({ situacao: {}, convenios: [
      { convenioId: 'x', nome: 'Particular Premium', ehParticular: false, quantidade: 4 },
    ] }, 'ativos');
    expect(opcoes.map(o => o.label)).toEqual(['Todos', 'Particular Premium']);
  });

  it('antes da primeira resposta: só "Todos"', () => {
    expect(opcoesConvenio(undefined, 'ativos')).toEqual([{ value: 'todos', label: 'Todos', contagem: 0 }]);
  });
});

describe('faixaDaPagina', () => {
  it.each([
    [{ pagina: 1, tamanhoPagina: 50, total: 120 }, { inicio: 1,   fim: 50,  temAnterior: false, temProxima: true }],
    [{ pagina: 2, tamanhoPagina: 50, total: 120 }, { inicio: 51,  fim: 100, temAnterior: true,  temProxima: true }],
    [{ pagina: 3, tamanhoPagina: 50, total: 120 }, { inicio: 101, fim: 120, temAnterior: true,  temProxima: false }],
    [{ pagina: 1, tamanhoPagina: 50, total: 50 },  { inicio: 1,   fim: 50,  temAnterior: false, temProxima: false }],
    [{ pagina: 1, tamanhoPagina: 50, total: 0 },   { inicio: 0,   fim: 0,   temAnterior: false, temProxima: false }],
  ])('%o', (entrada, esperado) => {
    expect(faixaDaPagina(entrada)).toMatchObject({ ...esperado, total: entrada.total });
  });
});
