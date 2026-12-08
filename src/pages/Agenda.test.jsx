import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { agendamentosApi } from '../api/agendamentos';
import { profissionaisApi } from '../api/profissionais';
import { salasApi } from '../api/salas';
import { renderApp, logarComo } from '../test/renderApp';

// Fatia 0: a grade só mostrava consultas se a lista trouxesse profissionalId
// (agora traz) e o dia era ignorado pela API (agora vai dataInicio/dataFim).

vi.mock('../api/agendamentos', () => ({
  agendamentosApi: { listar: vi.fn(), obter: vi.fn(), disponibilidade: vi.fn(), criar: vi.fn(), alterarStatus: vi.fn() },
}));
vi.mock('../api/profissionais', () => ({ profissionaisApi: { listar: vi.fn(), obter: vi.fn() } }));
vi.mock('../api/salas', () => ({ salasApi: { listar: vi.fn() } }));
vi.mock('../api/pacientes', () => ({
  pacientesApi: { listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn() },
}));

const PROFS = [
  { id: 'p-psi',   nome: 'Dra. Ana Psi',   especialidade: 'Psicologia' },
  { id: 'p-nutri', nome: 'Dr. Bruno Nutri', especialidade: 'Nutricao' },
];

const AGENDA = [
  { id: 'a1', pacienteNome: 'Lia Souza', profissionalNome: 'Dra. Ana Psi', especialidade: 'Psicologia',
    salaNome: 'Sala 1', convenioNome: null, dataHora: '2031-03-10T09:00:00Z', duracaoMinutos: 50,
    status: 'Agendado', valor: 150, profissionalId: 'p-psi', salaId: 's1', pacienteId: 'pac1' },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2031-03-10T13:00:00Z')); // 10/03/2031 10:00 em SP
  vi.clearAllMocks();
  logarComo('Recepcao');
  agendamentosApi.listar.mockResolvedValue({ data: AGENDA });
  profissionaisApi.listar.mockResolvedValue({ data: PROFS });
  salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1' }] });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('agenda — correções da fatia 0', () => {
  it('pede o dia por dataInicio/dataFim (o "data" antigo era ignorado pela API)', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    expect(agendamentosApi.listar).toHaveBeenCalledWith(
      expect.objectContaining({ dataInicio: '2031-03-10', dataFim: '2031-03-10' }));
    expect(agendamentosApi.listar.mock.lastCall[0]).not.toHaveProperty('data');
  });

  it('mostra a consulta na coluna do profissional, pelo profissionalId', async () => {
    renderApp('/agenda');
    const card = await screen.findByText('Lia Souza');
    expect(within(card.closest('[style]').parentElement).getByText(/Agendado/)).toBeInTheDocument();
    // Só uma vez: na coluna do profissional certo, não em todas.
    expect(screen.getAllByText('Lia Souza')).toHaveLength(1);
  });

  it('clicar numa consulta abre o detalhe com ações, não o modal de nova consulta', async () => {
    agendamentosApi.obter.mockResolvedValue({ data: { ...AGENDA[0], acoes: ['Confirmar', 'Cancelar'] } });
    const user = userEvent.setup();
    renderApp('/agenda');

    await user.click(await screen.findByText('Lia Souza'));

    const detalhe = await screen.findByRole('dialog', { name: 'Detalhe da consulta' });
    expect(agendamentosApi.obter).toHaveBeenCalledWith('a1');
    expect(await within(detalhe).findByRole('button', { name: 'Confirmar' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Nome ou CPF...')).not.toBeInTheDocument();
  });

  it('cabeçalho e corpo da grade usam a mesma definição de colunas', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    const cabecalho = screen.getByTestId('agenda-cabecalho');
    const corpo     = screen.getByTestId('agenda-corpo');

    // Mesma grade (largura de cada coluna) nas duas partes…
    expect(cabecalho.style.display).toBe('grid');
    expect(corpo.style.display).toBe('grid');
    expect(cabecalho.style.gridTemplateColumns).toBe('54px repeat(2, 152px)');
    expect(corpo.style.gridTemplateColumns).toBe(cabecalho.style.gridTemplateColumns);
    // …com o mesmo número de colunas, na mesma ordem de profissionais.
    expect(corpo.children).toHaveLength(cabecalho.children.length);
    const ordem = el => [...el.querySelectorAll(':scope > [data-coluna]')].map(c => c.dataset.coluna);
    expect(ordem(corpo)).toEqual(ordem(cabecalho));
    expect(ordem(cabecalho)).toEqual(['p-psi', 'p-nutri']);
    // Sem largura própria que somaria padding fora do border-box.
    [...cabecalho.children, ...corpo.children].forEach(c => {
      expect(c.style.width).toBe('');
      expect(c.style.boxSizing).toBe('border-box');
    });
  });

  it('a consulta fica na coluna do seu profissional', async () => {
    renderApp('/agenda');
    const card = await screen.findByText('Lia Souza');
    expect(card.closest('[data-coluna]').dataset.coluna).toBe('p-psi');
  });
});


describe('agenda — filtro por sala (fatia 1.5)', () => {
  it('filtra pela sala que a consulta herdou da escala', async () => {
    agendamentosApi.listar.mockResolvedValue({ data: [
      AGENDA[0],
      { ...AGENDA[0], id: 'a2', pacienteNome: 'Theo Lima', dataHora: '2031-03-10T14:00:00Z', salaId: 's2', salaNome: 'Sala 2' },
    ] });
    salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1' }, { id: 's2', nome: 'Sala 2' }] });
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');

    expect(await screen.findByText('Theo Lima')).toBeInTheDocument();
    expect(screen.getByText('Lia Souza')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sala/ }));
    await user.click(screen.getAllByText('Sala 2').at(-1));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(screen.getByText('Theo Lima')).toBeInTheDocument();
    expect(screen.queryByText('Lia Souza')).not.toBeInTheDocument();
  });
});
