import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { escalasApi } from '../api/escalas';
import { profissionaisApi } from '../api/profissionais';
import { salasApi } from '../api/salas';
import { renderApp, logarComo } from '../test/renderApp';

vi.mock('../api/escalas', () => ({
  escalasApi: { listar: vi.fn(), criar: vi.fn(), atualizar: vi.fn(), excluir: vi.fn(), divergencias: vi.fn() },
}));
vi.mock('../api/profissionais', () => ({ profissionaisApi: { listar: vi.fn(), obter: vi.fn() } }));
vi.mock('../api/salas', () => ({ salasApi: { listar: vi.fn() } }));

const FAIXAS = [
  { id: 'f1', profissionalId: 'p1', diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', salaId: 's1', salaNome: 'Sala 1' },
  { id: 'f2', profissionalId: 'p1', diaSemana: 1, horaInicio: '13:00', horaFim: '18:00', salaId: null, salaNome: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  profissionaisApi.listar.mockResolvedValue({ data: [{ id: 'p1', nome: 'Dra. Ana', especialidade: 'Psicologia' }] });
  salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1', ativa: true }, { id: 's2', nome: 'Sala 2', ativa: true }] });
  escalasApi.listar.mockResolvedValue({ data: FAIXAS });
  escalasApi.divergencias.mockResolvedValue({ data: [] });
});

afterEach(() => localStorage.clear());

async function abrirEscala(perfil = 'Admin') {
  logarComo(perfil);
  const user = userEvent.setup();
  renderApp('/profissionais');
  await user.click(await screen.findByRole('button', { name: /Dra\. Ana/ }));
  return { user, escala: await screen.findByRole('region', { name: 'Escala de Dra. Ana' }) };
}

describe('tela de Profissionais — escala com sala', () => {
  it('lista as faixas e destaca a faixa sem sala', async () => {
    const { escala } = await abrirEscala();
    expect(within(escala).getByText('Sala 1')).toBeInTheDocument();
    expect(within(escala).getByText('Sem sala — agendamento bloqueado')).toBeInTheDocument();
  });

  it('Admin cria faixa com sala obrigatória e vê as consultas a revisar', async () => {
    escalasApi.criar.mockResolvedValue({ data: { faixa: {}, consultasAfetadas: [
      { agendamentoId: 'a1', pacienteNome: 'Lia Souza', dataHora: '2026-11-30T09:00:00Z', motivo: 'Sala diferente da escala', salaAtualNome: 'Sala 1', salaEscalaNome: 'Sala 2' },
    ] } });
    const { user, escala } = await abrirEscala();

    await user.click(within(escala).getByRole('button', { name: '+ Nova faixa' }));
    const form = screen.getByRole('group', { name: 'Nova faixa' });
    const salvar = within(form).getByRole('button', { name: 'Salvar faixa' });

    await user.selectOptions(within(form).getByRole('combobox', { name: /Dia/ }), '2');
    fireEvent.change(within(form).getByLabelText(/Início/), { target: { value: '08:00' } });
    fireEvent.change(within(form).getByLabelText(/Fim/), { target: { value: '12:00' } });
    expect(salvar).toBeDisabled(); // sem sala
    await user.selectOptions(within(form).getByRole('combobox', { name: /Sala/ }), 's2');
    await user.click(salvar);

    await waitFor(() => expect(escalasApi.criar).toHaveBeenCalledWith('p1', { diaSemana: 2, horaInicio: '08:00', horaFim: '12:00', salaId: 's2' }));
    const revisar = await screen.findByRole('region', { name: 'Consultas a revisar' });
    expect(revisar).toHaveTextContent('30/11/2026 09:00 · Lia Souza · Sala diferente da escala');
  });

  it('conflito de sala (409): mostra quem ocupa', async () => {
    escalasApi.atualizar.mockRejectedValue({ response: { status: 409, data: { mensagem: 'A Sala 2 já está com Dr. Bruno nas segundas, 09:00–12:00.' } } });
    const { user, escala } = await abrirEscala();

    await user.click(within(escala).getByRole('button', { name: 'Editar Segunda 13:00' }));
    const form = screen.getByRole('group', { name: 'Editar faixa' });
    await user.selectOptions(within(form).getByRole('combobox', { name: /Sala/ }), 's2');
    await user.click(within(form).getByRole('button', { name: 'Salvar faixa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dr. Bruno nas segundas, 09:00–12:00');
    expect(escalasApi.atualizar).toHaveBeenCalledWith('f2', expect.objectContaining({ salaId: 's2' }));
  });

  it('excluir faixa', async () => {
    escalasApi.excluir.mockResolvedValue({ data: { faixa: null, consultasAfetadas: [] } });
    const { user, escala } = await abrirEscala();
    await user.click(within(escala).getByRole('button', { name: 'Excluir Segunda 08:00' }));
    await waitFor(() => expect(escalasApi.excluir).toHaveBeenCalledWith('f1'));
  });

  it('Recepção vê a escala e as divergências, sem editar', async () => {
    escalasApi.divergencias.mockResolvedValue({ data: [
      { agendamentoId: 'a9', pacienteNome: 'Theo', dataHora: '2026-12-01T10:00:00Z', motivo: 'Faixa da escala sem sala', salaAtualNome: null, salaEscalaNome: null },
    ] });
    const { escala } = await abrirEscala('Recepcao');

    expect(within(escala).queryByRole('button', { name: '+ Nova faixa' })).not.toBeInTheDocument();
    expect(within(escala).queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Consultas a revisar' })).toHaveTextContent('Theo · Faixa da escala sem sala');
  });
});
