import { describe, it, expect } from 'vitest';
import {
  rotuloAcao, rotuloEntidade, rotuloOrigem, rotuloCampo, formatarValor, formatarOcorridoEm,
  camposDoEvento, resumoDetalhes,
} from './auditoria';

describe('rótulos', () => {
  it('ação, entidade e origem', () => {
    expect(rotuloAcao('FalhaLogin')).toBe('Falha de login');
    expect(rotuloAcao('Desconhecida')).toBe('Desconhecida');
    expect(rotuloEntidade('DocumentoPaciente')).toBe('Documento');
    expect(rotuloOrigem('RotinaInterna')).toBe('Rotina interna');
  });

  it('campo conhecido e desconhecido', () => {
    expect(rotuloCampo('DataNascimento')).toBe('Data de nascimento');
    expect(rotuloCampo('CodigoTuss')).toBe('Codigo tuss');
  });
});

describe('valores', () => {
  it('ocorridoEm (instante UTC) no fuso da clínica', () => {
    expect(formatarOcorridoEm('2026-12-08T02:30:15Z')).toBe('07/12/2026, 23:30:15');
  });

  it.each([
    [null, 'Nome', '—'],
    [true, 'Ativo', 'Sim'],
    ['1990-07-01', 'DataNascimento', '01/07/1990'],
    ['2026-11-25T09:00:00Z', 'DataHora', '25/11/2026 09:00'],   // hora de parede, sem fuso
    [2 * 1024 * 1024, 'TamanhoBytes', '2 MB'],
    ['Lia', 'Nome', 'Lia'],
  ])('%s (%s) → %s', (v, campo, esperado) => expect(formatarValor(v, campo)).toBe(esperado));
});

describe('camposDoEvento', () => {
  it('antes/depois e sensível sem valor, em ordem do rótulo', () => {
    const linhas = camposDoEvento({
      Nome:        { antes: 'Lia', depois: 'Lia Souza' },
      Observacoes: { alterado: true },
      Ativo:       { antes: true, depois: false },
    });
    expect(linhas.map(l => l.rotulo)).toEqual(['Ativo', 'Nome', 'Observações']);
    expect(linhas[1]).toMatchObject({ antes: 'Lia', depois: 'Lia Souza', sensivel: false });
    expect(linhas[2]).toMatchObject({ sensivel: true, antes: null, depois: null });
  });

  it('criação só tem "depois"', () => {
    expect(camposDoEvento({ Nome: { depois: 'Lia' } })[0]).toMatchObject({ antes: '—', depois: 'Lia' });
  });
});

describe('resumoDetalhes', () => {
  it('falha de login, documento e migração', () => {
    expect(resumoDetalhes('FalhaLogin', { cpfInformado: '123.***.***-09', motivo: 'SenhaIncorreta' }))
      .toBe('CPF informado: 123.***.***-09 · motivo: senha incorreta');
    expect(resumoDetalhes('VisualizacaoDocumento', { NomeOriginal: 'rg.png', Tipo: 'RG/CPF' })).toBe('Documento: rg.png (RG/CPF)');
    expect(resumoDetalhes('MigracaoDados', { migration: '2027_X', linhasAfetadas: 12 })).toBe('2027_X: 12 linha(s) afetada(s)');
    expect(rotuloAcao('RetencaoAuditoria')).toBe('Retenção da auditoria');
    expect(resumoDetalhes('RetencaoAuditoria', { logins: 40, eventosPaciente: 3, demais: 1 }))
      .toBe('Apagados por retenção: 40 login(s), 3 de paciente, 1 outros');
  });
});
