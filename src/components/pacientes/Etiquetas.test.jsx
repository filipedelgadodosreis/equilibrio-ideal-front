import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { pacientesApi } from '../../api/pacientes';
import { conveniosApi } from '../../api/convenios';
import { renderApp, logarComoRecepcao } from '../../test/renderApp';
import { apiFalsaPacientes } from '../../test/apiFalsaPacientes';
import { PACIENTES, CONVENIOS, HAPVIDA, PARTICULAR } from '../../test/dadosPacientes';

vi.mock('../../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../../api/convenios', () => ({ conveniosApi: { listar: vi.fn() } }));

// Cores do protótipo cadastro-pacientes.html (.tag.part / .tag.conv).
// A borda do azul usa var(--sky-light), que o jsdom descarta; nele só dá para
// conferir fundo e texto. O lilás é todo em hex e é conferido por inteiro.
const LILAS = { background: '#F2EFFA', color: '#6B52A8', border: '1px solid #C5B8E8' };
const AZUL  = { background: 'var(--sky-pale)', color: '#1E6FA3' };

const fichaDe = (id, nome, convenioId, convenioNome) => ({
  id, nome, cpf: '52998224725', dataNascimento: '1990-07-01', whatsapp: '11981797291',
  ativo: true, convenioId, convenioNome, criadoEm: '2026-01-10T12:00:00Z', notificaWhatsapp: true,
});

const etiquetaConvenioDaLinha = async nome => {
  const linha = (await screen.findByText(nome)).closest('tr');
  return within(linha).getByText((_, el) => el?.dataset?.etiqueta === 'particular' || el?.dataset?.etiqueta === 'convenio');
};

const etiquetaConvenioDaFicha = () =>
  document.querySelector('.pat-summary [data-etiqueta="particular"], .pat-summary [data-etiqueta="convenio"]');

beforeEach(() => {
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes(PACIENTES, CONVENIOS));
  pacientesApi.historico.mockResolvedValue({ data: [] });
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
});

afterEach(() => localStorage.clear());

describe('etiqueta de convênio — lista', () => {
  it('paciente particular: lilás com o texto "Particular"', async () => {
    renderApp('/pacientes');
    const etiqueta = await etiquetaConvenioDaLinha('Diego Ramos');

    expect(etiqueta).toHaveTextContent(/^Particular$/);
    expect(etiqueta).toHaveStyle(LILAS);
  });

  it('paciente Hapvida: azul com o nome do convênio', async () => {
    renderApp('/pacientes');
    const etiqueta = await etiquetaConvenioDaLinha('Ana Lima');

    expect(etiqueta).toHaveTextContent(/^Hapvida Notredame$/);
    expect(etiqueta).toHaveStyle(AZUL);
  });
});

describe('etiqueta de convênio — cabeçalho da ficha', () => {
  it('paciente particular: lilás com o texto "Particular"', async () => {
    pacientesApi.obter.mockResolvedValue({ data: fichaDe('p-diego', 'Diego Ramos', PARTICULAR, 'Particular') });
    renderApp('/pacientes/p-diego');

    // O Particular é reconhecido pelo ehParticular de GET /convenios.
    await waitFor(() => expect(etiquetaConvenioDaFicha()?.dataset.etiqueta).toBe('particular'));
    expect(etiquetaConvenioDaFicha()).toHaveTextContent(/^Particular$/);
    expect(etiquetaConvenioDaFicha()).toHaveStyle(LILAS);
  });

  it('paciente Hapvida: azul com o nome do convênio', async () => {
    pacientesApi.obter.mockResolvedValue({ data: fichaDe('p-ana', 'Ana Lima', HAPVIDA, 'Hapvida Notredame') });
    renderApp('/pacientes/p-ana');

    await screen.findByText('Ana Lima', { selector: '.rv-name' });
    await waitFor(() => expect(conveniosApi.listar).toHaveBeenCalled());
    expect(etiquetaConvenioDaFicha().dataset.etiqueta).toBe('convenio');
    expect(etiquetaConvenioDaFicha()).toHaveTextContent(/^Hapvida Notredame$/);
    expect(etiquetaConvenioDaFicha()).toHaveStyle(AZUL);
  });

  it('cadastro novo nasce com etiqueta Particular', async () => {
    renderApp('/pacientes/novo');
    await waitFor(() => expect(etiquetaConvenioDaFicha()?.dataset.etiqueta).toBe('particular'));
    expect(etiquetaConvenioDaFicha()).toHaveStyle(LILAS);
  });
});

describe('etiqueta de situação', () => {
  it('lista: Ativo verde e Inativo cinza (cores mantidas)', async () => {
    renderApp('/pacientes');
    const linhaAna = (await screen.findByText('Ana Lima')).closest('tr');
    expect(within(linhaAna).getByText('● Ativo')).toHaveStyle({ color: '#1A6A42', background: 'var(--green-pale)' });
  });

  it('ficha de paciente inativo mostra a mesma etiqueta da lista', async () => {
    pacientesApi.obter.mockResolvedValue({ data: { ...fichaDe('p-bruno', 'Bruno Reis', HAPVIDA, 'Hapvida Notredame'), ativo: false } });
    renderApp('/pacientes/p-bruno');

    const etiqueta = await screen.findByText('⊘ Inativo');
    expect(etiqueta).toHaveStyle({ color: '#999', background: '#F5F5F5', border: '1px solid #DDD' });
  });
});
