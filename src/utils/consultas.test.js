import { describe, it, expect } from 'vitest';
import {
  agoraParedeIso, separarConsultas, filtrarAnteriores, contarPorFiltro, formatarDiaHora, nomeEspecialidade,
} from './consultas';

const c = (id, dataHora, status) => ({ agendamentoId: id, dataHora, status });
const AGORA = '2026-11-23T10:00';

const HISTORICO = [
  c('passada-realizada', '2026-11-10T09:00:00Z', 'Realizado'),
  c('falta-1',           '2026-11-12T09:00:00Z', 'Falta'),
  c('hoje-cedo',         '2026-11-23T09:30:00Z', 'Agendado'),   // já passou
  c('hoje-tarde',        '2026-11-23T16:00:00Z', 'Confirmado'),
  c('futura-cancelada',  '2026-11-24T15:00:00Z', 'Cancelado'),
  c('futura',            '2026-11-25T09:00:00Z', 'Agendado'),
];

describe('agoraParedeIso', () => {
  it('hora de parede de São Paulo, não UTC', () => {
    expect(agoraParedeIso(new Date('2026-11-24T00:30:00Z'))).toBe('2026-11-23T21:30');
    expect(agoraParedeIso(new Date('2026-11-23T13:00:00Z'))).toBe('2026-11-23T10:00');
  });
});

describe('separarConsultas', () => {
  const { proximas, anteriores } = separarConsultas(HISTORICO, AGORA);

  it('próximas: a partir de agora, Agendada/Confirmada, da mais cedo para a mais tarde', () => {
    expect(proximas.map(h => h.agendamentoId)).toEqual(['hoje-tarde', 'futura']);
  });

  it('anteriores: passadas e cancelada futura, da mais recente para a mais antiga', () => {
    expect(anteriores.map(h => h.agendamentoId))
      .toEqual(['futura-cancelada', 'hoje-cedo', 'falta-1', 'passada-realizada']);
  });

  it('filtros e contagens das anteriores', () => {
    expect(filtrarAnteriores(anteriores, 'faltas').map(h => h.agendamentoId)).toEqual(['falta-1']);
    expect(filtrarAnteriores(anteriores, 'canceladas').map(h => h.agendamentoId)).toEqual(['futura-cancelada']);
    expect(filtrarAnteriores(anteriores, 'realizadas')).toHaveLength(1);
    expect(contarPorFiltro(anteriores)).toEqual({ todas: 4, realizadas: 1, faltas: 1, canceladas: 1 });
  });
});

describe('formatação', () => {
  it('dia da semana e hora de parede lidos do texto', () => {
    expect(formatarDiaHora('2026-11-25T09:00:00Z')).toBe('Qua, 25/11/2026 · 09:00');
    expect(formatarDiaHora('2026-11-23T21:30:00Z')).toBe('Seg, 23/11/2026 · 21:30');
  });

  it('especialidade com acento', () => {
    expect(nomeEspecialidade('Nutricao')).toBe('Nutrição');
    expect(nomeEspecialidade('Psicologia')).toBe('Psicologia');
  });
});
