import { describe, it, expect } from 'vitest';
import {
  SITUACAO_PADRAO, naSituacao, noConvenio, filtrarPacientes, contarSituacoes, opcoesConvenio,
} from './filtrosPacientes';
import { PACIENTES, CONVENIOS, HAPVIDA, PARTICULAR } from '../test/dadosPacientes';

const nomes = lista => lista.map(p => p.nome.split(' ')[0]);
const opcao = (opcoes, label) => opcoes.find(o => o.label === label)?.contagem;

describe('filtros da lista de pacientes', () => {
  it('padrão é Ativos', () => {
    expect(SITUACAO_PADRAO).toBe('ativos');
    expect(nomes(filtrarPacientes(PACIENTES, { situacao: SITUACAO_PADRAO, convenio: 'todos' })))
      .toEqual(['Ana', 'Carla', 'Diego']);
  });

  it('situação', () => {
    expect(naSituacao({ ativo: true }, 'inativos')).toBe(false);
    expect(naSituacao({ ativo: false }, 'todos')).toBe(true);
    expect(contarSituacoes(PACIENTES)).toEqual({ ativos: 3, inativos: 2, todos: 5 });
  });

  it('Particular pelo flag da API, nunca pelo nome nem por convenioId', () => {
    expect(noConvenio({ convenioId: PARTICULAR, convenioEhParticular: true }, 'particular')).toBe(true);
    // Um convênio chamado "Particular Premium" não é o Particular.
    expect(noConvenio({ convenioId: 'x', convenioNome: 'Particular Premium', convenioEhParticular: false }, 'particular')).toBe(false);
    // convenioId preenchido não significa "tem convênio".
    expect(noConvenio({ convenioId: PARTICULAR, convenioEhParticular: true }, HAPVIDA)).toBe(false);
  });

  it('combina situação e convênio', () => {
    expect(nomes(filtrarPacientes(PACIENTES, { situacao: 'ativos',   convenio: HAPVIDA }))).toEqual(['Ana']);
    expect(nomes(filtrarPacientes(PACIENTES, { situacao: 'todos',    convenio: HAPVIDA }))).toEqual(['Ana', 'Bruno']);
    expect(nomes(filtrarPacientes(PACIENTES, { situacao: 'inativos', convenio: 'particular' }))).toEqual(['Elisa']);
  });

  it('opções do select: Todos, Particular, demais em ordem alfabética, inclusive com zero', () => {
    const opcoes = opcoesConvenio(PACIENTES, CONVENIOS, 'ativos');
    expect(opcoes.map(o => o.label)).toEqual(['Todos', 'Particular', 'Bradesco Saúde', 'Hapvida Notredame', 'Unimed']);
    expect(opcoes.map(o => o.contagem)).toEqual([3, 1, 0, 1, 1]);
  });

  it('contagens do select respeitam a situação', () => {
    const todos    = opcoesConvenio(PACIENTES, CONVENIOS, 'todos');
    const inativos = opcoesConvenio(PACIENTES, CONVENIOS, 'inativos');
    expect(opcao(todos, 'Todos')).toBe(5);
    expect(opcao(todos, 'Hapvida Notredame')).toBe(2);
    expect(opcao(todos, 'Particular')).toBe(2);
    expect(opcao(inativos, 'Unimed')).toBe(0);
    expect(opcao(inativos, 'Particular')).toBe(1);
  });

  it('convênios ainda não carregados: só Todos e Particular', () => {
    expect(opcoesConvenio(PACIENTES, [], 'ativos').map(o => o.label)).toEqual(['Todos', 'Particular']);
  });
});
