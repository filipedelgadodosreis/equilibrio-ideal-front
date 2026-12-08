import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DetalheAgendamento } from './DetalheAgendamento';
import { agendamentosApi } from '../../api/agendamentos';

vi.mock('../../api/agendamentos', () => ({
  agendamentosApi: {
    obter: vi.fn(), confirmar: vi.fn(), desfazerConfirmacao: vi.fn(), realizar: vi.fn(), falta: vi.fn(),
    cancelar: vi.fn(), corrigir: vi.fn(), reabrir: vi.fn(),
  },
}));

const base = {
  id: 'a1', pacienteId: 'p1', pacienteNome: 'Lia Souza', profissionalNome: 'Dra. Ana', especialidade: 'Psicologia',
  convenioNome: 'Hapvida Notredame', salaNome: 'Sala 1', dataHora: '2026-11-25T09:00:00Z', duracaoMinutos: 50,
  status: 'Agendado', canceladoPor: null, motivoCorrecao: null, acoes: ['Confirmar', 'Cancelar'],
};

function renderDetalhe() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const onFechar = vi.fn();
  render(<QueryClientProvider client={qc}><DetalheAgendamento id="a1" onFechar={onFechar} /></QueryClientProvider>);
  return onFechar;
}

const dialogo = () => screen.getByRole('dialog', { name: 'Detalhe da consulta' });
const botao   = nome => within(dialogo()).getByRole('button', { name: nome });

beforeEach(() => {
  vi.clearAllMocks();
  agendamentosApi.obter.mockResolvedValue({ data: base });
});

describe('detalhe da consulta', () => {
  it('mostra a consulta em hora de parede e só as ações que a API permite', async () => {
    renderDetalhe();
    await screen.findByText('Lia Souza');

    expect(dialogo()).toHaveTextContent('25/11/2026 09:00 · 50 min');
    expect(dialogo()).toHaveTextContent('Dra. Ana · Psicologia');
    expect(botao('Confirmar')).toBeInTheDocument();
    expect(botao('Cancelar')).toBeInTheDocument();
    expect(within(dialogo()).queryByRole('button', { name: 'Realizada' })).not.toBeInTheDocument();
  });

  it('confirmar chama a API e passa a mostrar as ações seguintes', async () => {
    agendamentosApi.confirmar.mockResolvedValue({ data: { ...base, status: 'Confirmado', acoes: ['DesfazerConfirmacao', 'Cancelar'] } });
    const user = userEvent.setup();
    renderDetalhe();
    await screen.findByText('Lia Souza');

    await user.click(botao('Confirmar'));

    expect(agendamentosApi.confirmar).toHaveBeenCalledWith('a1');
    expect(await within(dialogo()).findByRole('button', { name: 'Desfazer confirmação' })).toBeInTheDocument();
    expect(within(dialogo()).getByText('Confirmado')).toBeInTheDocument();
  });

  it('cancelar exige quem cancelou e motivo antes de enviar', async () => {
    agendamentosApi.cancelar.mockResolvedValue({ data: { ...base, status: 'Cancelado', canceladoPor: 'Paciente', acoes: [] } });
    const user = userEvent.setup();
    renderDetalhe();
    await screen.findByText('Lia Souza');

    await user.click(botao('Cancelar'));
    const form = screen.getByRole('group', { name: 'Formulário: Cancelar' });
    const enviar = within(form).getByRole('button', { name: 'Cancelar' });
    expect(enviar).toBeDisabled();

    await user.click(within(form).getByLabelText('Pelo paciente'));
    expect(enviar).toBeDisabled();
    await user.type(within(form).getByRole('textbox'), 'Viagem');
    await user.click(enviar);

    await waitFor(() => expect(agendamentosApi.cancelar).toHaveBeenCalledWith('a1', { canceladoPor: 'Paciente', motivo: 'Viagem' }));
    expect(await within(dialogo()).findByText('pelo paciente')).toBeInTheDocument();
    expect(within(dialogo()).getByText('Nenhuma ação disponível para esta consulta agora.')).toBeInTheDocument();
  });

  it('transição recusada (409) mostra a mensagem da API', async () => {
    agendamentosApi.confirmar.mockRejectedValue({ response: { status: 409, data: { mensagem: 'Não dá para confirmar uma consulta cujo horário já passou.' } } });
    const user = userEvent.setup();
    renderDetalhe();
    await screen.findByText('Lia Souza');

    await user.click(botao('Confirmar'));
    expect(await within(dialogo()).findByRole('alert')).toHaveTextContent('horário já passou');
  });

  it('Admin corrige Falta para Realizada com motivo', async () => {
    agendamentosApi.obter.mockResolvedValue({ data: { ...base, status: 'Falta', acoes: ['Corrigir'] } });
    agendamentosApi.corrigir.mockResolvedValue({ data: { ...base, status: 'Realizado', acoes: ['Corrigir'] } });
    const user = userEvent.setup();
    renderDetalhe();
    await screen.findByText('Lia Souza');

    await user.click(botao('Corrigir para Realizada'));
    const form = screen.getByRole('group', { name: 'Formulário: Corrigir' });
    await user.type(within(form).getByRole('textbox'), 'Lançado errado');
    await user.click(within(form).getByRole('button', { name: 'Corrigir para Realizada' }));

    await waitFor(() => expect(agendamentosApi.corrigir).toHaveBeenCalledWith('a1', { motivo: 'Lançado errado' }));
    expect(await within(dialogo()).findByRole('button', { name: 'Corrigir para Falta' })).toBeInTheDocument();
  });

  it('fechar', async () => {
    const user = userEvent.setup();
    const onFechar = renderDetalhe();
    await screen.findByText('Lia Souza');
    await user.click(botao('Fechar'));
    expect(onFechar).toHaveBeenCalled();
  });
});
