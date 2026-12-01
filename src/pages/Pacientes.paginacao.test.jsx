import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../api/pacientes';
import { conveniosApi } from '../api/convenios';
import { renderApp, logarComoRecepcao } from '../test/renderApp';
import { apiFalsaPacientes } from '../test/apiFalsaPacientes';
import { CONVENIOS, HAPVIDA, UNIMED, PARTICULAR } from '../test/dadosPacientes';

vi.mock('../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../api/convenios', () => ({ conveniosApi: { listar: vi.fn() } }));

// 120 ativos + 10 inativos, todos com convênio (um terço Particular).
const CICLO = [HAPVIDA, UNIMED, PARTICULAR];
const NOME_CONV = { [HAPVIDA]: 'Hapvida Notredame', [UNIMED]: 'Unimed', [PARTICULAR]: 'Particular' };
const PACIENTES = Array.from({ length: 130 }, (_, i) => {
  const n = String(i + 1).padStart(3, '0');
  const convenioId = CICLO[i % 3];
  return {
    id: `p${n}`, nome: `Paciente ${n}`, cpf: `${n}00000000`, whatsapp: '11981797291', email: null,
    convenioId, convenioNome: NOME_CONV[convenioId], convenioEhParticular: convenioId === PARTICULAR,
    ativo: i < 120, dataCadastro: `2026-01-${String((i % 28) + 1).padStart(2, '0')}T12:00:00Z`,
    ultimaConsulta: null, totalConsultas: 0,
  };
});

const faixa      = () => screen.getByText(/^\d+–\d+ de \d+$|^0 de 0$/);
const anterior   = () => screen.getByRole('button', { name: '‹ Anterior' });
const proxima    = () => screen.getByRole('button', { name: 'Próxima ›' });
const ultimaChamada = () => pacientesApi.listarPaginado.mock.lastCall[0];

async function abrirLista() {
  renderApp('/pacientes');
  await screen.findByText('1–50 de 120');
}

async function irParaPagina2(user) {
  await user.click(proxima());
  await screen.findByText('51–100 de 120');
}

beforeEach(() => {
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes(PACIENTES, CONVENIOS));
  pacientesApi.obter.mockImplementation(async id => ({ data: { ...PACIENTES.find(p => p.id === id), criadoEm: '2026-01-01T00:00:00Z' } }));
  pacientesApi.historico.mockResolvedValue({ data: [] });
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
});

afterEach(() => localStorage.clear());

describe('lista de pacientes — paginação', () => {
  it('abre na página 1 com 50 itens, pedindo o formato paginado', async () => {
    await abrirLista();

    expect(ultimaChamada()).toMatchObject({ situacao: 'ativos', ordem: 'nome', pagina: 1, tamanhoPagina: 50 });
    expect(screen.getByText('Paciente 001')).toBeInTheDocument();
    expect(screen.queryByText('Paciente 051')).not.toBeInTheDocument();
    expect(anterior()).toBeDisabled();
    expect(proxima()).toBeEnabled();
  });

  it('Próxima e Anterior trocam de página e atualizam "x–y de N"', async () => {
    const user = userEvent.setup();
    await abrirLista();

    await irParaPagina2(user);
    expect(ultimaChamada().pagina).toBe(2);
    expect(screen.getByText('Paciente 051')).toBeInTheDocument();
    expect(screen.queryByText('Paciente 001')).not.toBeInTheDocument();

    await user.click(proxima());
    expect(await screen.findByText('101–120 de 120')).toBeInTheDocument();
    expect(proxima()).toBeDisabled();

    await user.click(anterior());
    expect(await screen.findByText('51–100 de 120')).toBeInTheDocument();
  });

  it('mudar a Situação volta para a página 1', async () => {
    const user = userEvent.setup();
    await abrirLista();
    await irParaPagina2(user);

    await user.click(screen.getByRole('button', { name: /^Inativos \(/ }));

    expect(await screen.findByText('1–10 de 10')).toBeInTheDocument();
    expect(ultimaChamada()).toMatchObject({ situacao: 'inativos', pagina: 1 });
  });

  it('mudar o Convênio volta para a página 1', async () => {
    const user = userEvent.setup();
    await abrirLista();
    await irParaPagina2(user);

    await user.selectOptions(screen.getByRole('combobox', { name: /^Convênio/ }), HAPVIDA);

    expect(await screen.findByText('1–40 de 40')).toBeInTheDocument();
    expect(ultimaChamada()).toMatchObject({ convenioId: HAPVIDA, pagina: 1 });
  });

  it('mudar a ordenação volta para a página 1', async () => {
    const user = userEvent.setup();
    await abrirLista();
    await irParaPagina2(user);

    await user.selectOptions(screen.getByRole('combobox', { name: /Ordenar por/ }), 'cadastro');

    await waitFor(() => expect(ultimaChamada()).toMatchObject({ ordem: 'cadastro', pagina: 1 }));
    expect(faixa()).toHaveTextContent('1–50 de 120');
  });

  it('busca com debounce de 300 ms: uma chamada só, já na página 1', async () => {
    const user = userEvent.setup();
    await abrirLista();
    await irParaPagina2(user);
    const antes = pacientesApi.listarPaginado.mock.calls.length;

    await user.type(screen.getByPlaceholderText('Buscar por nome ou CPF…'), 'Paciente 11');

    // Digitando, nada sai: a página 2 continua.
    expect(faixa()).toHaveTextContent('51–100 de 120');
    expect(await screen.findByText('1–10 de 10')).toBeInTheDocument(); // 110..119
    const comBusca = pacientesApi.listarPaginado.mock.calls.slice(antes).map(c => c[0]);
    expect(comBusca.map(c => c.busca)).toEqual(['Paciente 11']);
    expect(comBusca[0].pagina).toBe(1);
  });

  it('a página é mantida na ida e volta da ficha', async () => {
    const user = userEvent.setup();
    await abrirLista();
    await irParaPagina2(user);

    await user.click(screen.getByText('Paciente 060'));
    await screen.findByText('Paciente 060', { selector: '.rv-name' });
    await user.click(screen.getByRole('link', { name: /Pacientes/ }));

    expect(await screen.findByText('51–100 de 120')).toBeInTheDocument();
  });
});
