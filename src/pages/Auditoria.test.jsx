import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { auditoriaApi } from '../api/auditoria';
import { pacientesApi } from '../api/pacientes';
import { renderApp, logarComo } from '../test/renderApp';

vi.mock('../api/auditoria', () => ({
  auditoriaApi: { listar: vi.fn(), obter: vi.fn(), usuarios: vi.fn(), doPaciente: vi.fn() },
}));
vi.mock('../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));

const evento = (id, extra = {}) => ({
  id, ocorridoEm: '2026-12-07T13:05:00Z', acao: 'Alteracao', entidade: 'Paciente', entidadeId: 'p1',
  usuarioId: 'u2', usuarioNome: 'Recepção Ana', pacienteId: 'p1', pacienteNome: 'Lia Souza',
  origem: 'Usuario', ip: '203.0.113.9', camposAlterados: null, detalhes: null, ...extra,
});

const PAGINA = {
  itens: [
    evento('e1'),
    evento('e2', { acao: 'FalhaLogin', entidade: 'Usuario', usuarioId: null, usuarioNome: null, pacienteId: null, pacienteNome: null,
                   detalhes: { cpfInformado: '123.***.***-09', motivo: 'SenhaIncorreta' } }),
  ],
  total: 120, pagina: 1, tamanhoPagina: 50,
};

const ultimaChamada = () => auditoriaApi.listar.mock.lastCall[0];
const filtros = () => screen.getByRole('group', { name: 'Filtros' });

beforeEach(() => {
  vi.clearAllMocks();
  logarComo('Admin');
  auditoriaApi.listar.mockImplementation(async params => ({ data: { ...PAGINA, pagina: params.pagina } }));
  auditoriaApi.usuarios.mockResolvedValue({ data: [{ id: 'u2', nome: 'Recepção Ana', perfil: 'Recepcao' }] });
  auditoriaApi.obter.mockImplementation(async id => ({ data: id === 'e1'
    ? evento('e1', { camposAlterados: {
        Nome: { antes: 'Lia', depois: 'Lia Souza' },
        Observacoes: { alterado: true },
      } })
    : PAGINA.itens[1] }));
});

afterEach(() => localStorage.clear());

async function abrir() {
  renderApp('/auditoria');
  await screen.findByText('Lia Souza');
}

describe('tela de Auditoria', () => {
  it('lista com data no horário da clínica, usuário, ação, entidade, paciente, origem e IP', async () => {
    await abrir();
    const linha = screen.getByText('Lia Souza').closest('tr');

    expect(within(linha).getByText('07/12/2026, 10:05:00')).toBeInTheDocument();
    expect(within(linha).getByText('Recepção Ana')).toBeInTheDocument();
    expect(within(linha).getByText('Alteração')).toBeInTheDocument();
    expect(within(linha).getByText('Paciente')).toBeInTheDocument();
    expect(within(linha).getByText('Usuário')).toBeInTheDocument();
    expect(within(linha).getByText('203.0.113.9')).toBeInTheDocument();
    expect(screen.getByText('1–50 de 120')).toBeInTheDocument();
    expect(ultimaChamada()).toMatchObject({ pagina: 1, tamanhoPagina: 50 });
  });

  it('clicar mostra antes e depois; campo sensível aparece só como alterado', async () => {
    const user = userEvent.setup();
    await abrir();

    await user.click(screen.getByText('Lia Souza'));
    const detalhe = await screen.findByLabelText('Detalhe do evento');
    const nome = within(detalhe).getByText('Nome').closest('tr');
    expect(within(nome).getByText('Lia')).toBeInTheDocument();
    expect(within(nome).getByText('Lia Souza')).toBeInTheDocument();
    expect(within(within(detalhe).getByText('Observações').closest('tr')).getByText('alterado (valor não registrado)')).toBeInTheDocument();
    expect(auditoriaApi.obter).toHaveBeenCalledWith('e1');
  });

  it('falha de login mostra CPF mascarado e motivo', async () => {
    const user = userEvent.setup();
    await abrir();
    await user.click(screen.getByText('Falha de login'));
    expect(await screen.findByText('CPF informado: 123.***.***-09 · motivo: senha incorreta')).toBeInTheDocument();
  });

  it('filtros de usuário, entidade e período vão para a API e voltam à página 1', async () => {
    const user = userEvent.setup();
    await abrir();
    await user.click(screen.getByRole('button', { name: 'Próxima ›' }));
    await waitFor(() => expect(ultimaChamada().pagina).toBe(2));

    await user.selectOptions(within(filtros()).getByRole('combobox', { name: /Usuário/ }), 'u2');
    await waitFor(() => expect(ultimaChamada()).toMatchObject({ usuarioId: 'u2', pagina: 1 }));

    await user.selectOptions(within(filtros()).getByRole('combobox', { name: /Entidade/ }), 'DocumentoPaciente');
    fireEvent.change(within(filtros()).getByLabelText('De'),  { target: { value: '2026-12-01' } });
    fireEvent.change(within(filtros()).getByLabelText('Até'), { target: { value: '2026-12-07' } });

    await waitFor(() => expect(ultimaChamada()).toMatchObject({
      usuarioId: 'u2', entidade: 'DocumentoPaciente', de: '2026-12-01', ate: '2026-12-07', pagina: 1,
    }));

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => expect(ultimaChamada()).toMatchObject({ usuarioId: undefined, entidade: undefined, de: undefined, ate: undefined }));
  });

  it('filtro de paciente: busca, escolhe e envia o pacienteId', async () => {
    pacientesApi.listar.mockResolvedValue({ data: [{ id: 'p9', nome: 'Theo Souza' }] });
    const user = userEvent.setup();
    await abrir();

    await user.type(within(filtros()).getByPlaceholderText('Nome ou CPF…'), 'Theo');
    await user.click(await screen.findByRole('option', { name: 'Theo Souza' }));

    await waitFor(() => expect(ultimaChamada()).toMatchObject({ pacienteId: 'p9', pagina: 1 }));
    expect(pacientesApi.listar).toHaveBeenCalledWith({ busca: 'Theo' });

    await user.click(screen.getByRole('button', { name: 'Remover filtro de paciente' }));
    await waitFor(() => expect(ultimaChamada().pacienteId).toBeUndefined());
  });

  it('só Admin: Recepção é mandada para "sem permissão"', async () => {
    localStorage.clear();
    logarComo('Recepcao');
    renderApp('/auditoria');
    expect(await screen.findByText('Acesso negado')).toBeInTheDocument();
    expect(auditoriaApi.listar).not.toHaveBeenCalled();
  });
});
