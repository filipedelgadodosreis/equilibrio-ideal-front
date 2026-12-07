import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { agendamentosApi } from './agendamentos';

vi.mock('./client', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('agendamentosApi — contrato com a API', () => {
  it('alterarStatus manda { status, motivoCancelamento } (antes ia "novoStatus")', () => {
    agendamentosApi.alterarStatus('a1', 'Cancelado', 'Paciente pediu');
    expect(client.patch).toHaveBeenCalledWith('/agendamentos/a1/status', { status: 'Cancelado', motivoCancelamento: 'Paciente pediu' });
  });

  it('disponibilidade manda o pacienteId (obrigatório na API)', () => {
    agendamentosApi.disponibilidade('p-psi', '2031-03-10', 'pac1');
    expect(client.get).toHaveBeenCalledWith('/agendamentos/disponibilidade', {
      params: { profissionalId: 'p-psi', data: '2031-03-10', pacienteId: 'pac1' },
    });
  });
});
