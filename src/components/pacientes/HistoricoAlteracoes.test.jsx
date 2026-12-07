import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../../api/pacientes';
import { conveniosApi } from '../../api/convenios';
import { auditoriaApi } from '../../api/auditoria';
import { renderApp, logarComo } from '../../test/renderApp';
import { CONVENIOS, PARTICULAR } from '../../test/dadosPacientes';

vi.mock('../../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../../api/convenios', () => ({ conveniosApi: { listar: vi.fn() } }));
vi.mock('../../api/auditoria', () => ({
  auditoriaApi: { listar: vi.fn(), obter: vi.fn(), usuarios: vi.fn(), doPaciente: vi.fn() },
}));

const FICHA = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', dataNascimento: '1990-07-01', whatsapp: '11981797291',
  ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular', criadoEm: '2026-01-10T12:00:00Z',
  notificaWhatsapp: true, totalFaltas: 0, proximaConsulta: null,
};

const aba = () => screen.queryByRole('tab', { name: 'Histórico de alterações' });

beforeEach(() => {
  vi.clearAllMocks();
  pacientesApi.obter.mockResolvedValue({ data: FICHA });
  pacientesApi.historico.mockResolvedValue({ data: [] });
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
  auditoriaApi.doPaciente.mockResolvedValue({ data: {
    itens: [{ id: 'e1', ocorridoEm: '2026-12-07T13:05:00Z', acao: 'Alteracao', entidade: 'Paciente', entidadeId: 'p1',
              usuarioId: 'u2', usuarioNome: 'Recepção Ana', pacienteId: 'p1', pacienteNome: 'Lia Souza',
              origem: 'Usuario', ip: '203.0.113.9' }],
    total: 1, pagina: 1, tamanhoPagina: 50 } });
  auditoriaApi.obter.mockResolvedValue({ data: { id: 'e1', acao: 'Alteracao', camposAlterados: { Nome: { antes: 'Lia', depois: 'Lia Souza' } } } });
});

afterEach(() => localStorage.clear());

async function abrirFicha() {
  renderApp('/pacientes/p1');
  await screen.findByText('Lia Souza', { selector: '.rv-name' });
}

describe('ficha — histórico de alterações', () => {
  it('Admin vê a aba com os eventos do paciente e o antes/depois', async () => {
    logarComo('Admin');
    const user = userEvent.setup();
    await abrirFicha();
    expect(auditoriaApi.doPaciente).not.toHaveBeenCalled(); // só carrega ao abrir

    await user.click(aba());
    const secao = await screen.findByRole('region', { name: 'Histórico de alterações' });
    expect(auditoriaApi.doPaciente).toHaveBeenCalledWith('p1', { pagina: 1, tamanhoPagina: 50 });
    expect(within(secao).getByText('Recepção Ana')).toBeInTheDocument();
    expect(within(secao).queryByRole('columnheader', { name: 'Paciente' })).not.toBeInTheDocument();

    await user.click(within(secao).getByText('Alteração'));
    expect(await within(secao).findByText('Lia Souza', { selector: 'td' })).toBeInTheDocument();
  });

  it('Recepção não vê a aba', async () => {
    logarComo('Recepcao');
    await abrirFicha();
    expect(aba()).not.toBeInTheDocument();
    expect(auditoriaApi.doPaciente).not.toHaveBeenCalled();
  });
});
