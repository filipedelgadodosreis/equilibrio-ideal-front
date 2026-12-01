import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../api/pacientes';
import { renderApp, logarComoRecepcao } from '../test/renderApp';
import { apiFalsaPacientes } from '../test/apiFalsaPacientes';
import { CONVENIOS } from '../test/dadosPacientes';

// Rotas reais do App (PrivateRoute, Sidebar, Pacientes, FichaPacienteRota);
// só a camada de API é falsa.

vi.mock('../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../api/convenios', () => ({
  conveniosApi: { listar: vi.fn(() => Promise.resolve({ data: [] })) },
}));

const PARTICULAR = '30000000-0000-0000-0000-000000000001';

const LISTA = [
  { id: 'p1', nome: 'Lia Souza', cpf: '52998224725', whatsapp: '11981797291', email: null,
    convenioId: PARTICULAR, convenioNome: 'Particular', convenioEhParticular: true, ativo: true, dataCadastro: '2026-01-10T12:00:00Z',
    ultimaConsulta: null, totalConsultas: 0 },
];

const FICHA = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', dataNascimento: '1990-07-01',
  whatsapp: '11981797291', ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular',
  criadoEm: '2026-01-10T12:00:00Z', notificaWhatsapp: true,
};

const rota       = () => screen.getByTestId('rota').textContent;
const menu       = nome => screen.getByRole('link', { name: new RegExp(nome) });
const tituloFicha = nome => screen.findByText(nome, { selector: '.rv-name' });
const naLista    = () => screen.findByPlaceholderText('Buscar por nome ou CPF…');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T15:00:00Z'));
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes(LISTA, CONVENIOS));
  pacientesApi.obter.mockResolvedValue({ data: FICHA });
  pacientesApi.historico.mockResolvedValue({ data: [] });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('rotas de pacientes', () => {
  it('URL direta /pacientes/:id abre a ficha', async () => {
    renderApp('/pacientes/p1');

    expect(await tituloFicha('Lia Souza')).toBeInTheDocument();
    expect(pacientesApi.obter).toHaveBeenCalledWith('p1');
    expect(screen.queryByPlaceholderText('Buscar por nome ou CPF…')).not.toBeInTheDocument();
  });

  it('com a ficha aberta, o menu "Pacientes" volta à lista', async () => {
    const user = userEvent.setup();
    renderApp('/pacientes/p1');
    await tituloFicha('Lia Souza');

    await user.click(menu('Pacientes'));

    expect(await naLista()).toBeInTheDocument();
    expect(rota()).toBe('/pacientes');
  });

  it('clicar no paciente da lista abre /pacientes/:id; o Voltar do navegador volta à lista com a busca', async () => {
    const user = userEvent.setup();
    renderApp('/pacientes');

    await user.type(await naLista(), 'Lia');
    await user.click(await screen.findByText('Lia Souza'));

    expect(await tituloFicha('Lia Souza')).toBeInTheDocument();
    expect(rota()).toBe('/pacientes/p1');

    await user.click(screen.getByRole('button', { name: 'voltar-navegador' }));
    expect(await naLista()).toHaveValue('Lia');
    expect(rota()).toBe('/pacientes');
  });

  it('botão "← Voltar" da ficha leva à lista', async () => {
    const user = userEvent.setup();
    renderApp('/pacientes/p1');
    await tituloFicha('Lia Souza');

    await user.click(screen.getByRole('button', { name: '← Voltar' }));

    expect(await naLista()).toBeInTheDocument();
    expect(rota()).toBe('/pacientes');
  });

  it('cadastro em /pacientes/novo termina na ficha do criado, em /pacientes/:id, fora do modo edição', async () => {
    const criado = { ...FICHA, id: 'novo-id', nome: 'Ana Lima', cpf: '39053344705' };
    pacientesApi.criar.mockResolvedValue({ data: criado });
    pacientesApi.obter.mockImplementation(async id => ({ data: id === 'novo-id' ? criado : FICHA }));
    const user = userEvent.setup();
    renderApp('/pacientes');

    await user.click(await screen.findByRole('button', { name: /Novo Paciente/ }));
    expect(rota()).toBe('/pacientes/novo');

    await user.type(screen.getByRole('textbox', { name: 'Nome completo' }), 'Ana Lima');
    await user.type(screen.getByRole('textbox', { name: 'CPF' }), '39053344705');
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '1990-07-01' } });
    await user.type(screen.getByRole('textbox', { name: /^WhatsApp/ }), '11981797291');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(rota()).toBe('/pacientes/novo-id'));
    expect(await tituloFicha('Ana Lima')).toBeInTheDocument();
    expect(screen.getByText(/Paciente cadastrado com sucesso/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Nome completo' })).not.toBeInTheDocument();

    // replace: voltar não reabre o formulário já enviado.
    await user.click(screen.getByRole('button', { name: 'voltar-navegador' }));
    expect(await naLista()).toBeInTheDocument();
  });

  it('"Editar" na lista abre a ficha já em edição', async () => {
    const user = userEvent.setup();
    renderApp('/pacientes');

    const linha = (await screen.findByText('Lia Souza')).closest('tr');
    await user.click(within(linha).getByTitle('Editar ficha'));

    expect(rota()).toBe('/pacientes/p1');
    expect(await screen.findByRole('textbox', { name: 'Nome completo' })).toHaveValue('Lia Souza');
  });
});
