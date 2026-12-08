import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { escalasApi } from '../api/escalas';
import { profissionaisApi } from '../api/profissionais';
import { salasApi } from '../api/salas';
import { renderApp, logarComo } from '../test/renderApp';

vi.mock('../api/escalas', () => ({
  escalasApi: { listar: vi.fn(), criar: vi.fn(), atualizar: vi.fn(), excluir: vi.fn(), divergencias: vi.fn(), doDia: vi.fn() },
}));
vi.mock('../api/profissionais', () => ({ profissionaisApi: { listar: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn() } }));
vi.mock('../api/salas', () => ({ salasApi: { listar: vi.fn() } }));

const ANA = {
  id: 'p1', nome: 'Dra. Ana', especialidade: 'Psicologia', cpf: '52998224725', registroConselho: 'CRP 06/123',
  telefone: null, whatsapp: '11988887777', email: 'ana@clinica.com', ativo: true, temEscala: true, temAcesso: false,
};
const FAIXAS = [
  { id: 'f1', profissionalId: 'p1', diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', salaId: 's1', salaNome: 'Sala 1' },
  { id: 'f2', profissionalId: 'p1', diaSemana: 1, horaInicio: '13:00', horaFim: '18:00', salaId: null, salaNome: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  logarComo('Admin');
  profissionaisApi.listar.mockResolvedValue({ data: [
    { id: 'p1', nome: 'Dra. Ana', especialidade: 'Psicologia', registroConselho: 'CRP 06/123', ativo: true, temEscala: true },
    { id: 'p2', nome: 'Dr. Beto', especialidade: 'Nutricao', registroConselho: null, ativo: true, temEscala: false },
    { id: 'p3', nome: 'Dra. Cida', especialidade: 'Fonoaudiologia', registroConselho: 'CRFa 1', ativo: false, temEscala: true },
  ] });
  profissionaisApi.obter.mockImplementation(async id => ({ data: id === 'p1' ? ANA : { ...ANA, id, nome: 'Dra. Nova', especialidade: 'Fonoaudiologia', temEscala: false } }));
  salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1', ativa: true }, { id: 's2', nome: 'Sala 2', ativa: true }] });
  escalasApi.listar.mockResolvedValue({ data: FAIXAS });
  escalasApi.divergencias.mockResolvedValue({ data: [] });
});

afterEach(() => localStorage.clear());

const aba = nome => screen.getByRole('tab', { name: nome });

async function abrirFicha(perfil = 'Admin', nome = /Dra\. Ana/) {
  logarComo(perfil);
  const user = userEvent.setup();
  renderApp('/profissionais');
  await user.click(await screen.findByRole('button', { name: nome }));
  await screen.findByRole('heading', { name: 'Dra. Ana' });
  return user;
}

async function abrirEscala(perfil = 'Admin') {
  const user = await abrirFicha(perfil);
  await user.click(aba('Escala'));
  return { user, escala: await screen.findByRole('region', { name: 'Escala de Dra. Ana' }) };
}

describe('lista de profissionais', () => {
  it('selo "Sem escala" e "Inativo"; Admin tem "+ Novo profissional"', async () => {
    renderApp('/profissionais');
    const tabela = await screen.findByRole('table', { name: 'Lista de profissionais' });
    const linha = nome => within(tabela).getByRole('button', { name: nome }).closest('tr');
    expect(within(linha('Dr. Beto')).getByText('Sem escala')).toHaveAttribute('title', 'Sem escala, este profissional não aparece na agenda.');
    expect(within(linha('Dra. Ana')).queryByText('Sem escala')).not.toBeInTheDocument();
    expect(within(linha('Dra. Cida')).getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Novo profissional' })).toBeInTheDocument();
    expect(profissionaisApi.listar).toHaveBeenCalledWith();   // ativos e inativos
  });

  it('Recepção não cadastra', async () => {
    logarComo('Recepcao');
    renderApp('/profissionais');
    await screen.findByRole('table', { name: 'Lista de profissionais' });
    expect(screen.queryByRole('button', { name: '+ Novo profissional' })).not.toBeInTheDocument();
  });
});

describe('novo profissional', () => {
  async function abrirNovo() {
    const user = userEvent.setup();
    renderApp('/profissionais');
    await user.click(await screen.findByRole('button', { name: '+ Novo profissional' }));
    return { user, form: screen.getByRole('group', { name: 'Novo profissional' }) };
  }

  it('obrigatórios e CPF inválido barram antes da API; a aba Escala só abre depois de salvar', async () => {
    const { user, form } = await abrirNovo();
    expect(aba('Escala')).toBeDisabled();

    await user.click(within(form).getByRole('button', { name: 'Salvar e cadastrar escala' }));
    expect(within(form).getByText('Nome é obrigatório.')).toBeInTheDocument();
    expect(within(form).getByText('Especialidade é obrigatória.')).toBeInTheDocument();
    expect(within(form).getByText('CPF é obrigatório.')).toBeInTheDocument();
    expect(within(form).getByText(/registro no conselho/)).toBeInTheDocument();

    await user.type(within(form).getByLabelText(/CPF/), '12345678900');
    await user.click(within(form).getByRole('button', { name: 'Salvar e cadastrar escala' }));
    expect(within(form).getByText('CPF inválido.')).toBeInTheDocument();
    expect(profissionaisApi.criar).not.toHaveBeenCalled();
  });

  it('salvar envia os dados e leva direto à aba Escala, com o aviso de sem escala', async () => {
    profissionaisApi.criar.mockResolvedValue({ data: { ...ANA, id: 'p9', nome: 'Dra. Nova', especialidade: 'Fonoaudiologia', temEscala: false } });
    escalasApi.listar.mockResolvedValue({ data: [] });
    const { user, form } = await abrirNovo();

    await user.type(within(form).getByLabelText(/Nome completo/), 'Dra. Nova');
    await user.selectOptions(within(form).getByLabelText(/Especialidade/), 'Fonoaudiologia');
    expect(within(form).getByLabelText(/Registro no conselho \(CRFa\)/)).toHaveAttribute('placeholder', 'CRFa 2-12345');
    await user.type(within(form).getByLabelText(/CPF/), '52998224725');
    await user.type(within(form).getByLabelText(/Registro no conselho/), 'CRFa 2-99999');
    await user.type(within(form).getByLabelText('Telefone / WhatsApp'), '11977776666');
    await user.type(within(form).getByLabelText('E-mail'), 'nova@clinica.com');
    await user.click(within(form).getByRole('button', { name: 'Salvar e cadastrar escala' }));

    await waitFor(() => expect(profissionaisApi.criar).toHaveBeenCalledWith({
      nome: 'Dra. Nova', especialidade: 'Fonoaudiologia', cpf: '52998224725', registroConselho: 'CRFa 2-99999',
      whatsapp: '11977776666', telefone: null, email: 'nova@clinica.com', ativo: true,
    }));
    expect(await screen.findByRole('tab', { name: 'Escala', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Escala de Dra. Nova' })).toBeInTheDocument();
    expect(screen.getByText('Sem escala, este profissional não aparece na agenda.')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Mensagem' })).toHaveTextContent('Profissional cadastrado');
  });

  it('erro de campo da API (CPF duplicado) aparece no campo', async () => {
    profissionaisApi.criar.mockRejectedValue({ response: { status: 400, data: { mensagem: 'Já existe profissional com este CPF.', erros: { cpf: 'Já existe profissional com este CPF.' } } } });
    const { user, form } = await abrirNovo();
    await user.type(within(form).getByLabelText(/Nome completo/), 'X');
    await user.selectOptions(within(form).getByLabelText(/Especialidade/), 'Psicologia');
    await user.type(within(form).getByLabelText(/CPF/), '52998224725');
    await user.type(within(form).getByLabelText(/Registro no conselho/), 'CRP 1');
    await user.click(within(form).getByRole('button', { name: 'Salvar e cadastrar escala' }));
    expect(await within(form).findByLabelText(/CPF/)).toHaveAttribute('aria-invalid', 'true');
    expect(within(form).getByRole('alert')).toHaveTextContent('Já existe profissional com este CPF.');
  });
});

describe('ficha — aba Dados', () => {
  it('Admin edita e salva', async () => {
    profissionaisApi.atualizar.mockResolvedValue({ data: { ...ANA, nome: 'Dra. Ana Lima' } });
    const user = await abrirFicha();
    const dados = screen.getByRole('tabpanel', { name: 'Dados' });
    expect(within(dados).getByText('529.982.247-25')).toBeInTheDocument();
    expect(within(dados).getByText('(11) 98888-7777')).toBeInTheDocument();

    await user.click(within(dados).getByRole('button', { name: 'Editar dados' }));
    const nome = screen.getByLabelText(/Nome completo/);
    await user.clear(nome);
    await user.type(nome, 'Dra. Ana Lima');
    await user.click(screen.getByLabelText('Ativo'));
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }));

    await waitFor(() => expect(profissionaisApi.atualizar).toHaveBeenCalledWith('p1', expect.objectContaining({
      nome: 'Dra. Ana Lima', cpf: '52998224725', whatsapp: '11988887777', ativo: false,
    })));
    expect(await screen.findByRole('status', { name: 'Mensagem' })).toHaveTextContent('Dados salvos.');
  });

  it('sem escala: aviso na ficha', async () => {
    profissionaisApi.obter.mockResolvedValue({ data: { ...ANA, temEscala: false } });
    await abrirFicha();
    expect(screen.getByText('Sem escala, este profissional não aparece na agenda.')).toBeInTheDocument();
  });

  it('Recepção só consulta', async () => {
    await abrirFicha('Recepcao');
    expect(screen.queryByRole('button', { name: 'Editar dados' })).not.toBeInTheDocument();
  });
});

describe('ficha — aba Escala', () => {
  it('lista as faixas e destaca a faixa sem sala', async () => {
    const { escala } = await abrirEscala();
    expect(within(escala).getByText('Sala 1')).toBeInTheDocument();
    expect(within(escala).getByText('Sem sala — agendamento bloqueado')).toBeInTheDocument();
  });

  it('Admin cria faixa com sala obrigatória e vê as consultas a revisar', async () => {
    escalasApi.criar.mockResolvedValue({ data: { faixa: {}, consultasAfetadas: [
      { agendamentoId: 'a1', pacienteNome: 'Lia Souza', dataHora: '2026-11-30T09:00:00Z', motivo: 'Sala diferente da escala', salaAtualNome: 'Sala 1', salaEscalaNome: 'Sala 2' },
    ] } });
    const { user, escala } = await abrirEscala();

    await user.click(within(escala).getByRole('button', { name: '+ Nova faixa' }));
    const form = screen.getByRole('group', { name: 'Nova faixa' });
    const salvar = within(form).getByRole('button', { name: 'Salvar faixa' });
    await user.selectOptions(within(form).getByRole('combobox', { name: /Dia/ }), '2');
    fireEvent.change(within(form).getByLabelText(/Início/), { target: { value: '08:00' } });
    fireEvent.change(within(form).getByLabelText(/Fim/), { target: { value: '12:00' } });
    expect(salvar).toBeDisabled();   // sem sala
    await user.selectOptions(within(form).getByRole('combobox', { name: /Sala/ }), 's2');
    await user.click(salvar);

    await waitFor(() => expect(escalasApi.criar).toHaveBeenCalledWith('p1', { diaSemana: 2, horaInicio: '08:00', horaFim: '12:00', salaId: 's2' }));
    expect(await screen.findByRole('region', { name: 'Consultas a revisar' }))
      .toHaveTextContent('30/11/2026 09:00 · Lia Souza · Sala diferente da escala');
  });

  it('conflito de sala (409): mostra quem ocupa', async () => {
    escalasApi.atualizar.mockRejectedValue({ response: { status: 409, data: { mensagem: 'A Sala 2 já está com Dr. Bruno nas segundas, 09:00–12:00.' } } });
    const { user, escala } = await abrirEscala();
    await user.click(within(escala).getByRole('button', { name: 'Editar Segunda 13:00' }));
    const form = screen.getByRole('group', { name: 'Editar faixa' });
    await user.selectOptions(within(form).getByRole('combobox', { name: /Sala/ }), 's2');
    await user.click(within(form).getByRole('button', { name: 'Salvar faixa' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Dr. Bruno nas segundas, 09:00–12:00');
  });

  it('excluir faixa', async () => {
    escalasApi.excluir.mockResolvedValue({ data: { faixa: null, consultasAfetadas: [] } });
    const { user, escala } = await abrirEscala();
    await user.click(within(escala).getByRole('button', { name: 'Excluir Segunda 08:00' }));
    await waitFor(() => expect(escalasApi.excluir).toHaveBeenCalledWith('f1'));
  });

  it('Recepção vê a escala e as divergências, sem editar', async () => {
    escalasApi.divergencias.mockResolvedValue({ data: [
      { agendamentoId: 'a9', pacienteNome: 'Theo', dataHora: '2026-12-01T10:00:00Z', motivo: 'Faixa da escala sem sala', salaAtualNome: null, salaEscalaNome: null },
    ] });
    const { escala } = await abrirEscala('Recepcao');
    expect(within(escala).queryByRole('button', { name: '+ Nova faixa' })).not.toBeInTheDocument();
    expect(within(escala).queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Consultas a revisar' })).toHaveTextContent('Theo · Faixa da escala sem sala');
  });
});
