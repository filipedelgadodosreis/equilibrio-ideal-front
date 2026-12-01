import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../../api/pacientes';
import { conveniosApi } from '../../api/convenios';
import { renderApp, logarComoRecepcao } from '../../test/renderApp';
import { apiFalsaPacientes } from '../../test/apiFalsaPacientes';
import { CONVENIOS, PARTICULAR } from '../../test/dadosPacientes';

vi.mock('../../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../../api/convenios', () => ({ conveniosApi: { listar: vi.fn() } }));

const FICHA = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', dataNascimento: '1990-07-01',
  whatsapp: '11981797291', ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular',
  criadoEm: '2026-01-10T12:00:00Z', notificaWhatsapp: true,
  observacoes: 'Prefere atendimento à tarde.',
};

const campo  = nome => screen.getByRole('textbox', { name: nome });
const aba    = nome => screen.getByRole('tab', { name: nome });
const salvar = user => user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

async function abrirFicha(ficha = FICHA) {
  pacientesApi.obter.mockResolvedValue({ data: ficha });
  renderApp(`/pacientes/${ficha.id}`);
  await screen.findByText(ficha.nome, { selector: '.rv-name' });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T15:00:00Z'));
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes([], CONVENIOS));
  pacientesApi.historico.mockResolvedValue({ data: [] });
  pacientesApi.alterarStatus.mockResolvedValue({});
  pacientesApi.criar.mockImplementation(async data => ({ data: { ...FICHA, ...data, id: 'novo' } }));
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('observações administrativas', () => {
  it('título, aviso fixo e conteúdo existente preservado', async () => {
    await abrirFicha();

    expect(screen.getByText('OBSERVAÇÕES ADMINISTRATIVAS')).toBeInTheDocument();
    expect(screen.queryByText('OBSERVAÇÕES CLÍNICAS')).not.toBeInTheDocument();
    expect(screen.getByRole('note', { name: 'Aviso das observações' }))
      .toHaveTextContent('Não registre aqui informações clínicas — use o prontuário');
    expect(screen.getByText('Prefere atendimento à tarde.')).toBeInTheDocument();
  });

  it('na edição: aviso continua e o placeholder não sugere dado clínico', async () => {
    const user = userEvent.setup();
    await abrirFicha();
    await user.click(screen.getAllByText('Editar')[0]);

    const texto = screen.getByRole('textbox', { name: 'Observações administrativas' });
    expect(texto).toHaveValue('Prefere atendimento à tarde.');
    expect(texto.placeholder).not.toMatch(/alergia|clínic/i);
    expect(screen.getByRole('note', { name: 'Aviso das observações' })).toBeInTheDocument();
  });
});

describe('CPF opcional para menor com responsável', () => {
  async function preencherMenor(user, { comResponsavel }) {
    renderApp('/pacientes/novo');
    await user.type(await screen.findByRole('textbox', { name: 'Nome completo' }), 'Theo Souza');
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '2015-03-10' } });
    await user.type(campo(/^WhatsApp/), '11981797291');
    if (comResponsavel) {
      await user.type(campo(/^Nome do responsável/), 'Maria Souza');
      await user.type(campo(/^CPF do responsável/), '11144477735');
      await user.selectOptions(screen.getByRole('combobox', { name: /^Parentesco\b(?! do contato)/ }), 'Mãe');
      await user.type(campo(/^Telefone do responsável/), '11987654321');
    }
  }

  it('menor sem CPF com responsável: cadastra com cpf null e mostra que é opcional', async () => {
    const user = userEvent.setup();
    await preencherMenor(user, { comResponsavel: true });

    expect(screen.getByText('Opcional: menor com responsável legal de CPF válido.')).toBeInTheDocument();
    await salvar(user);

    await waitFor(() => expect(pacientesApi.criar).toHaveBeenCalledTimes(1));
    expect(pacientesApi.criar.mock.calls[0][0].cpf).toBeNull();
  });

  it('menor sem CPF e sem responsável: não envia e aponta o CPF na aba Dados pessoais', async () => {
    const user = userEvent.setup();
    await preencherMenor(user, { comResponsavel: false });
    await user.click(aba('Contato'));
    await salvar(user);

    expect(pacientesApi.criar).not.toHaveBeenCalled();
    expect(aba('Dados pessoais')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('CPF obrigatório — ou informe o responsável legal com CPF válido.')).toBeInTheDocument();
  });

  it('adulto sem CPF: não envia', async () => {
    const user = userEvent.setup();
    renderApp('/pacientes/novo');
    await user.type(await screen.findByRole('textbox', { name: 'Nome completo' }), 'Ana Lima');
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '1990-07-01' } });
    await user.type(campo(/^WhatsApp/), '11981797291');
    await salvar(user);

    expect(pacientesApi.criar).not.toHaveBeenCalled();
    expect(screen.getByText('CPF obrigatório.')).toBeInTheDocument();
  });
});

describe('inativação com motivo', () => {
  const dialogo = () => screen.getByRole('dialog', { name: 'Inativar paciente' });
  const botaoInativar = () => within(dialogo()).getByRole('button', { name: 'Inativar' });

  async function abrirModal(user) {
    await abrirFicha();
    await user.click(screen.getByRole('button', { name: /Inativar paciente/ }));
    return dialogo();
  }

  it('exige motivo; "Outro" exige descrição; envia motivo e descrição', async () => {
    const user = userEvent.setup();
    const modal = await abrirModal(user);

    expect(botaoInativar()).toBeDisabled();

    await user.selectOptions(within(modal).getByRole('combobox'), 'Outro');
    expect(botaoInativar()).toBeDisabled();

    await user.type(within(modal).getByRole('textbox'), 'Pediu para pausar');
    expect(botaoInativar()).toBeEnabled();
    await user.click(botaoInativar());

    await waitFor(() => expect(pacientesApi.alterarStatus).toHaveBeenCalledWith('p1', false, 'Outro', 'Pediu para pausar'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('motivo da lista sem descrição já habilita', async () => {
    const user = userEvent.setup();
    const modal = await abrirModal(user);

    expect(within(modal).getAllByRole('option').map(o => o.textContent))
      .toEqual(['Selecione...', 'Alta', 'Desistência', 'Mudança', 'Troca de convênio', 'Óbito', 'Outro']);
    await user.selectOptions(within(modal).getByRole('combobox'), 'Alta');
    await user.click(botaoInativar());

    await waitFor(() => expect(pacientesApi.alterarStatus).toHaveBeenCalledWith('p1', false, 'Alta', undefined));
  });

  it('erro da API mantém o modal aberto com a mensagem', async () => {
    pacientesApi.alterarStatus.mockRejectedValue({ response: { status: 400, data: { mensagem: 'Motivo inválido.' } } });
    const user = userEvent.setup();
    const modal = await abrirModal(user);

    await user.selectOptions(within(modal).getByRole('combobox'), 'Mudança');
    await user.click(botaoInativar());

    expect(await within(dialogo()).findByRole('alert')).toHaveTextContent('Motivo inválido.');
  });

  it('cancelar descarta o motivo escolhido', async () => {
    const user = userEvent.setup();
    let modal = await abrirModal(user);
    await user.selectOptions(within(modal).getByRole('combobox'), 'Alta');
    await user.click(within(modal).getByRole('button', { name: 'Cancelar' }));

    await user.click(screen.getByRole('button', { name: /Inativar paciente/ }));
    modal = dialogo();
    expect(within(modal).getByRole('combobox')).toHaveValue('');
  });

  it('selo da ficha inativa mostra motivo e data, com a descrição no tooltip', async () => {
    await abrirFicha({ ...FICHA, ativo: false, motivoInativacao: 'Mudança', inativadoEm: '2026-11-20',
                       observacaoInativacao: 'Foi para Curitiba' });

    const selo = screen.getByText('⊘ Inativo · Mudança · 20/11/2026');
    expect(selo).toHaveAttribute('title', 'Foi para Curitiba');
  });

  it('inativado antes do motivo existir: selo simples', async () => {
    await abrirFicha({ ...FICHA, ativo: false });
    expect(screen.getByText('⊘ Inativo')).toBeInTheDocument();
  });

  it('reativar envia ativo=true', async () => {
    const user = userEvent.setup();
    await abrirFicha({ ...FICHA, ativo: false, motivoInativacao: 'Alta', inativadoEm: '2026-11-20' });

    await user.click(screen.getByRole('button', { name: /Reativar paciente/ }));
    await waitFor(() => expect(pacientesApi.alterarStatus).toHaveBeenCalledWith('p1', true, undefined, undefined));
  });
});
