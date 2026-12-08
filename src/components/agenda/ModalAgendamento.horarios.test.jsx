import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalAgendamento } from './ModalAgendamento';
import { pacientesApi } from '../../api/pacientes';
import { useDisponibilidade, useParametrosConsulta, useCriarAgendamento, useProfissionais } from '../../hooks/useAgenda';
import { useEscalaDoDia } from '../../hooks/useEscala';

// Fatia 0.1: erro da disponibilidade com "tentar de novo", dia sem horários,
// duração vinda da API e aviso de valor não cadastrado.

vi.mock('../../api/pacientes', () => ({ pacientesApi: { listar: vi.fn(), obter: vi.fn() } }));
vi.mock('../../hooks/useAgenda', () => ({
  useProfissionais:      vi.fn(),
  useSalas:              () => ({ data: [] }),
  useDisponibilidade:    vi.fn(),
  useParametrosConsulta: vi.fn(),
  useCriarAgendamento:   vi.fn(),
}));

vi.mock('../../hooks/useEscala', () => ({ useEscalaDoDia: vi.fn() }));

const CONTEXTO = {
  pacienteId: 'pac1', pacienteNome: 'Lia Souza',
  profissional: { id: 'prof1', especialidade: 'Psicologia' }, data: new Date(2031, 2, 10, 12),
};

async function abrirNoPasso2() {
  pacientesApi.obter.mockResolvedValue({ data: { id: 'pac1', nome: 'Lia Souza', convenioNome: 'Unimed' } });
  render(<ModalAgendamento aberto onFechar={vi.fn()} contextoInicial={CONTEXTO} />);
  await screen.findByRole('button', { name: '← Voltar' });
}

const horario = h => screen.getByRole('button', { name: h });

const criar = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  criar.mockResolvedValue({ data: {} });
  useCriarAgendamento.mockReturnValue({ mutateAsync: criar, isPending: false });
  useProfissionais.mockReturnValue({ data: [{ id: 'prof1', nome: 'Dra. Ana', especialidade: 'Psicologia' }] });
  useEscalaDoDia.mockReturnValue({ data: undefined });
  useParametrosConsulta.mockReturnValue({ data: { duracaoMinutos: 30, duracaoPadrao: true, valor: null, valorCadastrado: false } });
});

describe('modal — horários', () => {
  it('erro da API: mostra a mensagem e deixa tentar de novo (não fica em "carregando")', async () => {
    const refetch = vi.fn();
    useDisponibilidade.mockReturnValue({
      data: undefined, isError: true, refetch,
      error: { response: { status: 400, data: { mensagem: 'Profissional não encontrado.' } } },
    });
    const user = userEvent.setup();
    await abrirNoPasso2();

    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('Profissional não encontrado.');
    expect(screen.queryByText(/carregando/)).not.toBeInTheDocument();

    await user.click(within(alerta).getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('dia sem horários: avisa e não libera nenhum (antes liberava todos)', async () => {
    useDisponibilidade.mockReturnValue({ data: [], isError: false });
    await abrirNoPasso2();

    expect(screen.getByText('Nenhum horário disponível neste dia.')).toBeInTheDocument();
    expect(horario('09:00')).toBeDisabled();
    expect(horario('14:30')).toBeDisabled();
  });

  it('só os horários devolvidos pela API ficam habilitados', async () => {
    useDisponibilidade.mockReturnValue({ data: [{ inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: 's1', salaNome: 'Sala 1' }], isError: false });
    await abrirNoPasso2();

    expect(horario('09:00')).toBeEnabled();
    expect(horario('09:30')).toBeDisabled();
  });
});

describe('modal — duração e valor', () => {
  beforeEach(() => {
    useDisponibilidade.mockReturnValue({ data: [{ inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: 's1', salaNome: 'Sala 1' }], isError: false });
  });

  it('sem valor cadastrado: 30 min (padrão) e aviso no Confirmar', async () => {
    const user = userEvent.setup();
    await abrirNoPasso2();

    expect(screen.getByLabelText('Duração')).toHaveTextContent('30 min(padrão)');
    await user.click(horario('09:00'));
    await user.click(screen.getByRole('button', { name: 'Próximo →' }));

    expect(screen.getByRole('note')).toHaveTextContent('Valor não cadastrado para este convênio e especialidade.');
    expect(screen.getByText('30 min')).toBeInTheDocument();
  });

  it('com valor cadastrado: duração dele, valor no resumo e sem aviso', async () => {
    useParametrosConsulta.mockReturnValue({ data: { duracaoMinutos: 50, duracaoPadrao: false, valor: 150, valorCadastrado: true } });
    const user = userEvent.setup();
    await abrirNoPasso2();

    expect(screen.getByLabelText('Duração')).toHaveTextContent('50 min');
    expect(screen.getByLabelText('Duração')).not.toHaveTextContent('padrão');
    await user.click(horario('09:00'));
    await user.click(screen.getByRole('button', { name: 'Próximo →' }));

    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.getByText(/R\$\s?150,00/)).toBeInTheDocument();
  });

  it('consulta pede parâmetros com profissional e paciente', async () => {
    useDisponibilidade.mockReturnValue({ data: [], isError: false });
    await abrirNoPasso2();
    expect(useParametrosConsulta).toHaveBeenLastCalledWith('prof1', 'pac1');
  });
});

describe('modal — sala vem da escala', () => {
  it('mostra a sala do horário escolhido e a leva ao Confirmar; não envia sala', async () => {
    useDisponibilidade.mockReturnValue({ data: [
      { inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: 's1', salaNome: 'Sala 1' },
      { inicio: '2031-03-10T14:00:00Z', fim: '2031-03-10T14:30:00Z', salaId: 's2', salaNome: 'Sala 2' },
    ], isError: false });
    const user = userEvent.setup();
    await abrirNoPasso2();

    expect(screen.queryByText(/Sala.*opcional/)).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Sala/ })).not.toBeInTheDocument();

    await user.click(horario('14:00'));
    expect(screen.getByText('Sala 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próximo →' }));
    expect(screen.getByText('Sala 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirmar/ }));
    expect(criar).toHaveBeenCalledTimes(1);
    expect(criar.mock.calls[0][0]).not.toHaveProperty('salaId');
  });

  it('horário de faixa sem sala: aviso e não avança', async () => {
    useDisponibilidade.mockReturnValue({ data: [{ inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: null, salaNome: null }], isError: false });
    const user = userEvent.setup();
    await abrirNoPasso2();

    await user.click(horario('09:00'));
    expect(screen.getByRole('alert')).toHaveTextContent('Escala sem sala cadastrada para este horário — ajuste a escala do profissional.');
    expect(screen.getByRole('button', { name: 'Próximo →' })).toBeDisabled();
  });
});

describe('modal — paciente vindo da ficha', () => {
  it('não dispara a busca de pacientes (o paciente já está escolhido)', async () => {
    useDisponibilidade.mockReturnValue({ data: [], isError: false });
    await abrirNoPasso2();
    await new Promise(r => setTimeout(r, 400)); // passa o debounce de 300 ms
    expect(pacientesApi.listar).not.toHaveBeenCalled();
  });
});

describe('modal — profissionais da escala do dia', () => {
  const ESCALA = { '2031-03-10': ['prof1'], '2031-03-11': ['prof2'] };

  beforeEach(() => {
    useProfissionais.mockReturnValue({ data: [
      { id: 'prof1', nome: 'Dra. Ana', especialidade: 'Psicologia' },
      { id: 'prof2', nome: 'Dr. Caio', especialidade: 'Psicologia' },
    ] });
    useEscalaDoDia.mockImplementation(dia => ({ data: (ESCALA[dia] ?? []).map(id => ({ profissionalId: id, faixas: [], horariosLivres: [] })) }));
    useDisponibilidade.mockReturnValue({ data: [{ inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: 's1', salaNome: 'Sala 1' }], isError: false });
  });

  it('lista só quem tem escala na data escolhida', async () => {
    await abrirNoPasso2();
    const select = screen.getByRole('combobox', { name: 'Profissional' });
    const nomes = within(select).getAllByRole('option').map(o => o.textContent);
    expect(nomes).toEqual(['Selecione...', 'Dra. Ana']);
  });

  it('trocar a data para um dia sem escala do escolhido: aviso no campo e não avança', async () => {
    const user = userEvent.setup();
    await abrirNoPasso2();
    await user.click(horario('09:00'));
    expect(screen.getByRole('button', { name: 'Próximo →' })).toBeEnabled();

    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2031-03-11' } });

    const select = screen.getByRole('combobox', { name: 'Profissional' });
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Dra. Ana não tem escala em 11/03/2031. Escolha outro profissional ou outra data.');
    expect(within(select).getAllByRole('option').map(o => o.textContent))
      .toEqual(['Selecione...', 'Dr. Caio', 'Dra. Ana (sem escala neste dia)']);
    expect(screen.queryByRole('button', { name: '09:00' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Próximo →' })).toBeDisabled();
  });
});


describe('modal — erros da API ao confirmar', () => {
  beforeEach(() => {
    useDisponibilidade.mockReturnValue({ data: [{ inicio: '2031-03-10T09:00:00Z', fim: '2031-03-10T09:30:00Z', salaId: 's1', salaNome: 'Sala 1' }], isError: false });
  });

  async function confirmarNoHorario() {
    const user = userEvent.setup();
    await abrirNoPasso2();
    await user.click(horario('09:00'));
    await user.click(screen.getByRole('button', { name: 'Próximo →' }));
    await user.click(screen.getByRole('button', { name: /Confirmar/ }));
  }

  it('500: mostra "Erro inesperado (código X)" vindo da API, para a recepção informar o código', async () => {
    criar.mockRejectedValue({ response: { status: 500, data: { mensagem: 'Erro inesperado (código 1A2B3C4D)', codigo: '1A2B3C4D' } } });
    await confirmarNoHorario();
    expect(await screen.findByText('Erro inesperado (código 1A2B3C4D)')).toBeInTheDocument();
  });

  it('409: mostra o conflito de horário', async () => {
    criar.mockRejectedValue({ response: { status: 409, data: { mensagem: 'Conflito de horário: o profissional já possui agendamento neste horário.' } } });
    await confirmarNoHorario();
    expect(await screen.findByText(/Conflito de horário/)).toBeInTheDocument();
  });

  it('manda a hora sem fuso, como a API espera (aaaa-mm-ddTHH:mm:00)', async () => {
    criar.mockResolvedValue({ data: {} });
    await confirmarNoHorario();
    expect(criar.mock.calls[0][0].dataHora).toBe('2031-03-10T09:00:00');
  });
});
