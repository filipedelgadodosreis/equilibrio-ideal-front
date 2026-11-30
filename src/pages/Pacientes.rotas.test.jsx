import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { pacientesApi } from '../api/pacientes';

// Rotas reais do App (PrivateRoute, Sidebar, Pacientes, FichaPacienteRota);
// só a camada de API é falsa.

vi.mock('../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../api/convenios', () => ({
  conveniosApi: { listar: vi.fn(() => Promise.resolve({ data: [] })) },
}));

const PARTICULAR = '30000000-0000-0000-0000-000000000001';

const LISTA = [
  { id: 'p1', nome: 'Lia Souza', cpf: '52998224725', whatsapp: '11981797291', email: null,
    convenioNome: 'Particular', ativo: true, dataCadastro: '2026-01-10T12:00:00Z',
    ultimaConsulta: null, totalConsultas: 0 },
];

const FICHA = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', dataNascimento: '1990-07-01',
  whatsapp: '11981797291', ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular',
  criadoEm: '2026-01-10T12:00:00Z', notificaWhatsapp: true,
};

// Sessão de recepção: o AuthProvider só decodifica o JWT do localStorage.
function logarComoRecepcao() {
  const b64 = o => btoa(JSON.stringify(o));
  const payload = { sub: 'u1', nome: 'Recepção', cpf: '1', role: 'Recepcao', exp: Math.floor(Date.now() / 1000) + 3600 };
  localStorage.setItem('eq_token', `${b64({ alg: 'HS256' })}.${b64(payload)}.x`);
}

// Mostra a rota atual e simula o botão Voltar do navegador.
function Sonda() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <div data-testid="rota">{location.pathname}</div>
      <button type="button" onClick={() => navigate(-1)}>voltar-navegador</button>
    </>
  );
}

function renderApp(url) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <AuthProvider>
          <AppRoutes />
          <Sonda />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const rota       = () => screen.getByTestId('rota').textContent;
const menu       = nome => screen.getByRole('link', { name: new RegExp(nome) });
const tituloFicha = nome => screen.findByText(nome, { selector: '.rv-name' });
const naLista    = () => screen.findByPlaceholderText('Buscar por nome ou CPF…');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T15:00:00Z'));
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listar.mockResolvedValue({ data: LISTA });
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
