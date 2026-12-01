import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../api/pacientes';
import { conveniosApi } from '../api/convenios';
import { renderApp, logarComoRecepcao } from '../test/renderApp';
import { apiFalsaPacientes } from '../test/apiFalsaPacientes';
import { PACIENTES, CONVENIOS, HAPVIDA, PARTICULAR } from '../test/dadosPacientes';

vi.mock('../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../api/convenios', () => ({ conveniosApi: { listar: vi.fn() } }));

const chip       = nome => screen.getByRole('button', { name: new RegExp(`^${nome} \\(`) });
const selectConv = () => screen.getByRole('combobox', { name: /^Convênio/ });
const opcoes     = () => within(selectConv()).getAllByRole('option').map(o => o.textContent);
const tabela     = () => screen.getByRole('table');
const naTabela   = () => within(tabela()).getAllByRole('row').slice(1).map(r => r.cells[0].textContent);

async function abrirLista() {
  renderApp('/pacientes');
  await screen.findByText('Ana Lima');
  // Espera os convênios chegarem ao select.
  await within(selectConv()).findByRole('option', { name: /^Unimed/ });
}

beforeEach(() => {
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes(PACIENTES, CONVENIOS));
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
});

afterEach(() => localStorage.clear());

describe('lista de pacientes — filtros', () => {
  it('abre em Ativos, com contagem em cada chip', async () => {
    await abrirLista();

    expect(chip('Ativos')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Ativos')).toHaveTextContent('Ativos (3)');
    expect(chip('Inativos')).toHaveTextContent('Inativos (2)');
    expect(chip('Todos')).toHaveTextContent('Todos (5)');
    expect(selectConv()).toHaveValue('todos');
  });

  it('paciente inativo some do padrão e aparece em Inativos', async () => {
    const user = userEvent.setup();
    await abrirLista();

    expect(naTabela().join()).not.toMatch(/Bruno|Elisa/);
    expect(naTabela()).toHaveLength(3);

    await user.click(chip('Inativos'));
    expect(naTabela().join()).toMatch(/Bruno/);
    expect(naTabela().join()).toMatch(/Elisa/);
    expect(naTabela()).toHaveLength(2);
  });

  it('combina Ativos + Hapvida', async () => {
    const user = userEvent.setup();
    await abrirLista();

    await user.selectOptions(selectConv(), HAPVIDA);

    expect(naTabela()).toHaveLength(1);
    expect(naTabela()[0]).toMatch(/Ana Lima/);

    // Trocar a situação mantém o convênio escolhido.
    await user.click(chip('Todos'));
    expect(naTabela()).toHaveLength(2);
    expect(naTabela().join()).toMatch(/Bruno Reis/);
  });

  it('contagens do select mudam com a Situação', async () => {
    const user = userEvent.setup();
    await abrirLista();

    expect(opcoes()).toEqual([
      'Todos (3)', 'Particular (1)', 'Bradesco Saúde (0)', 'Hapvida Notredame (1)', 'Unimed (1)',
    ]);

    await user.click(chip('Todos'));
    expect(opcoes()).toEqual([
      'Todos (5)', 'Particular (2)', 'Bradesco Saúde (0)', 'Hapvida Notredame (2)', 'Unimed (1)',
    ]);

    await user.click(chip('Inativos'));
    expect(opcoes()).toEqual([
      'Todos (2)', 'Particular (1)', 'Bradesco Saúde (0)', 'Hapvida Notredame (1)', 'Unimed (0)',
    ]);
  });

  it('filtra o Particular pelo convênio, com o selo de particular', async () => {
    const user = userEvent.setup();
    await abrirLista();

    await user.selectOptions(selectConv(), PARTICULAR);
    expect(naTabela()).toHaveLength(1);
    expect(naTabela()[0]).toMatch(/Diego Ramos/);

    // Selo violeta de particular (antes vinha de convenioNome vazio, que não ocorre mais).
    const linha = within(tabela()).getAllByRole('row')[1];
    expect(within(linha).getByText('Particular')).toHaveStyle({ background: '#F2EFFA' });
  });

  it('paciente de convênio leva o selo azul', async () => {
    await abrirLista();
    const linhaAna = screen.getByText('Ana Lima').closest('tr');
    expect(within(linhaAna).getByText('Hapvida Notredame')).not.toHaveStyle({ background: '#F2EFFA' });
  });

  it('filtro sem resultado avisa sem sugerir cadastrar o primeiro paciente', async () => {
    const user = userEvent.setup();
    await abrirLista();

    await user.click(chip('Inativos'));
    await user.selectOptions(selectConv(), 'a66bd9bb-f312-45b2-b61e-6f697f04039d'); // Bradesco

    expect(screen.getByText('Nenhum paciente com os filtros selecionados.')).toBeInTheDocument();
  });
});
