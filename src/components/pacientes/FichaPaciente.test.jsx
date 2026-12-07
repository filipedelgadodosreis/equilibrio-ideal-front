import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { FichaPaciente } from './FichaPaciente';
import { AuthProvider } from '../../context/AuthContext';
import { pacientesApi } from '../../api/pacientes';
import { conveniosApi } from '../../api/convenios';
import { CONVENIOS, HAPVIDA } from '../../test/dadosPacientes';
import { FORM_VAZIO } from '../../utils/paciente';

vi.mock('../../api/pacientes', () => ({
  pacientesApi: {
    listar: vi.fn(), obter: vi.fn(), criar: vi.fn(), atualizar: vi.fn(),
    alterarStatus: vi.fn(), historico: vi.fn(),
  },
}));
vi.mock('../../api/convenios', () => ({
  conveniosApi: { listar: vi.fn(() => Promise.resolve({ data: [] })) },
}));
// A Sidebar depende de AuthContext e não faz parte do que se testa aqui.
vi.mock('../Sidebar', () => ({ default: () => null }));

const PARTICULAR = '30000000-0000-0000-0000-000000000001';

const FICHA_MENOR = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', rg: null, dataNascimento: '2015-03-10',
  sexo: 'Feminino', naturalidade: null, telefone: null, whatsapp: '11981797291', email: null,
  logradouro: null, cep: null, numero: null, bairro: null, cidade: null, uf: null, observacoes: null,
  ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular', numeroCarteirinha: null,
  validadeCarteirinha: null, nomeTitular: null, criadoEm: '2026-01-10T12:00:00Z', complemento: null,
  estadoCivil: null, profissao: null, notificaWhatsapp: true,
  responsavelNome: 'Maria Souza', responsavelCpf: '11144477735', responsavelParentesco: 'Mãe',
  responsavelTelefone: '1134567890',
  emergenciaNome: 'Carlos Souza', emergenciaParentesco: 'Tio(a)', emergenciaTelefone: '11987654321',
};

function renderFicha(props) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthProvider>
          <FichaPaciente onVoltar={vi.fn()} onSalvo={vi.fn()} {...props} />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const campo  = nome => screen.getByRole('textbox', { name: nome });
const select = nome => screen.getByRole('combobox', { name: nome });
const aba    = nome => screen.getByRole('tab', { name: nome });
const salvar = user => user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

async function preencherAdulto(user, { dataNascimento = '1990-07-01' } = {}) {
  await user.type(campo('Nome completo'), 'Ana Lima');
  await user.type(campo('CPF'), '52998224725');
  fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: dataNascimento } });
  await user.type(campo(/^WhatsApp/), '11981797291');
}

async function preencherResponsavel(user) {
  await user.type(campo(/^Nome do responsável/), 'Maria Souza');
  await user.type(campo(/^CPF do responsável/), '11144477735');
  await user.selectOptions(select(/^Parentesco\b(?! do contato)/), 'Mãe');
  await user.type(campo(/^Telefone do responsável/), '11987654321');
}

beforeEach(() => {
  // Só o Date é falso: "hoje" na clínica = 23/11/2026. Timers reais para o user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T15:00:00Z'));
  vi.clearAllMocks();
  pacientesApi.historico.mockResolvedValue({ data: [] });
  pacientesApi.criar.mockImplementation(async data => ({ data: { ...FICHA_MENOR, ...data, id: 'novo' } }));
  pacientesApi.atualizar.mockImplementation(async (id, data) => ({ data: { ...FICHA_MENOR, ...data, id } }));
});

afterEach(() => vi.useRealTimers());

describe('FichaPaciente — cadastro', () => {
  it('cadastra adulto sem responsável, enviando só campos do formulário e só dígitos', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user);
    await salvar(user);

    await waitFor(() => expect(pacientesApi.criar).toHaveBeenCalledTimes(1));
    const payload = pacientesApi.criar.mock.calls[0][0];
    expect(Object.keys(payload).sort()).toEqual(Object.keys(FORM_VAZIO).sort());
    expect(payload).toMatchObject({
      nome: 'Ana Lima', cpf: '52998224725', dataNascimento: '1990-07-01', whatsapp: '11981797291',
      responsavelNome: null, responsavelCpf: null, responsavelParentesco: null, responsavelTelefone: null,
      emergenciaNome: null, emergenciaParentesco: null, emergenciaTelefone: null,
    });
    expect(await screen.findByText(/Paciente cadastrado com sucesso/)).toBeInTheDocument();
  });

  it('adulto: campos do responsável sem asterisco e sem aviso', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });
    await preencherAdulto(user);

    expect(campo('Nome do responsável')).toBeInTheDocument(); // nome exato, sem " *"
    expect(screen.queryByRole('note', { name: 'Responsável obrigatório' })).not.toBeInTheDocument();
  });

  it('menor sem responsável: não envia, abre a aba do responsável e explica o porquê', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user, { dataNascimento: '2015-03-10' });
    expect(aba('Dados pessoais')).toHaveAttribute('aria-selected', 'true');

    await salvar(user);

    expect(pacientesApi.criar).not.toHaveBeenCalled();
    expect(aba('Responsável e emergência')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('note', { name: 'Responsável obrigatório' })).toHaveTextContent('Paciente menor de idade (11 anos)');
    expect(campo('Nome do responsável*')).toBeInTheDocument();
    expect(screen.getByText('Nome do responsável obrigatório para paciente menor de idade.')).toBeInTheDocument();
    expect(screen.getByText('CPF do responsável obrigatório para paciente menor de idade.')).toBeInTheDocument();
    expect(screen.getByText('Parentesco do responsável obrigatório para paciente menor de idade.')).toBeInTheDocument();
    expect(screen.getByText('Telefone do responsável obrigatório para paciente menor de idade.')).toBeInTheDocument();
  });

  it('véspera dos 18 é menor; no dia do aniversário já não é', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });
    await preencherAdulto(user, { dataNascimento: '2008-11-24' });
    expect(screen.getByRole('note', { name: 'Responsável obrigatório' })).toHaveTextContent('(17 anos)');

    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '2008-11-23' } });
    expect(screen.queryByRole('note', { name: 'Responsável obrigatório' })).not.toBeInTheDocument();
  });

  it('cadastra menor com responsável', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user, { dataNascimento: '2015-03-10' });
    await preencherResponsavel(user);
    expect(campo(/^CPF do responsável/)).toHaveValue('111.444.777-35');
    expect(campo(/^Telefone do responsável/)).toHaveValue('(11) 98765-4321');

    await salvar(user);

    await waitFor(() => expect(pacientesApi.criar).toHaveBeenCalledTimes(1));
    expect(pacientesApi.criar.mock.calls[0][0]).toMatchObject({
      responsavelNome: 'Maria Souza', responsavelCpf: '11144477735',
      responsavelParentesco: 'Mãe', responsavelTelefone: '11987654321',
    });
  });

  it('contato de emergência incompleto: não envia e aponta o telefone', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user);
    await user.type(campo('Nome do contato'), 'Carlos');
    await salvar(user);

    expect(pacientesApi.criar).not.toHaveBeenCalled();
    expect(aba('Responsável e emergência')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Telefone do contato de emergência obrigatório.')).toBeInTheDocument();
  });
});

describe('FichaPaciente — edição', () => {
  it('edita preservando responsável e emergência, sem mandar campos de leitura', async () => {
    pacientesApi.obter.mockResolvedValue({ data: FICHA_MENOR });
    const user = userEvent.setup();
    renderFicha({ pacienteId: 'p1', iniciarEditando: true });

    const nome = await screen.findByRole('textbox', { name: 'Nome completo' });
    expect(campo(/^CPF do responsável/)).toHaveValue('111.444.777-35');
    expect(campo(/^Telefone do responsável/)).toHaveValue('(11) 3456-7890');
    expect(select(/^Parentesco do contato/)).toHaveValue('Tio(a)');

    await user.clear(nome);
    await user.type(nome, 'Lia Souza Lima');
    await salvar(user);

    await waitFor(() => expect(pacientesApi.atualizar).toHaveBeenCalledTimes(1));
    const [id, payload] = pacientesApi.atualizar.mock.calls[0];
    expect(id).toBe('p1');
    expect(payload).toMatchObject({
      nome: 'Lia Souza Lima', dataNascimento: '2015-03-10', whatsapp: '11981797291',
      responsavelNome: 'Maria Souza', responsavelCpf: '11144477735',
      responsavelParentesco: 'Mãe', responsavelTelefone: '1134567890',
      emergenciaNome: 'Carlos Souza', emergenciaParentesco: 'Tio(a)', emergenciaTelefone: '11987654321',
    });
    for (const k of ['id', 'ativo', 'convenioNome', 'criadoEm']) expect(payload).not.toHaveProperty(k);
  });

  it('paciente antigo sem data: o erro aparece na aba Dados pessoais ao salvar', async () => {
    pacientesApi.obter.mockResolvedValue({
      data: { ...FICHA_MENOR, dataNascimento: null, responsavelNome: null, responsavelCpf: null,
              responsavelParentesco: null, responsavelTelefone: null },
    });
    const user = userEvent.setup();
    renderFicha({ pacienteId: 'p1', iniciarEditando: true });

    await screen.findByRole('textbox', { name: 'Nome completo' });
    await user.click(aba('Contato'));
    await salvar(user);

    expect(pacientesApi.atualizar).not.toHaveBeenCalled();
    expect(aba('Dados pessoais')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Data de nascimento obrigatória.')).toBeInTheDocument();
    expect(screen.getByLabelText('Data de nascimento')).toHaveStyle({ borderColor: '#FC8181' });
  });
});

describe('FichaPaciente — CPF do paciente na edição', () => {
  const LEGADO = { ...FICHA_MENOR, cpf: '12345678900', dataNascimento: '1980-01-15',
                   responsavelNome: null, responsavelCpf: null, responsavelParentesco: null, responsavelTelefone: null };

  it('paciente antigo com CPF inválido salva sem mexer no CPF', async () => {
    pacientesApi.obter.mockResolvedValue({ data: LEGADO });
    const user = userEvent.setup();
    renderFicha({ pacienteId: 'p1', iniciarEditando: true });

    const nome = await screen.findByRole('textbox', { name: 'Nome completo' });
    await user.type(nome, ' Lima');
    await salvar(user);

    await waitFor(() => expect(pacientesApi.atualizar).toHaveBeenCalledTimes(1));
    expect(pacientesApi.atualizar.mock.calls[0][1].cpf).toBe('12345678900');
  });

  it('trocar para CPF inválido mostra erro na aba Dados pessoais', async () => {
    pacientesApi.obter.mockResolvedValue({ data: LEGADO });
    const user = userEvent.setup();
    renderFicha({ pacienteId: 'p1', iniciarEditando: true });

    const cpf = await screen.findByRole('textbox', { name: 'CPF' });
    await user.clear(cpf);
    await user.type(cpf, '12345678901');
    await user.click(aba('Contato'));
    await salvar(user);

    expect(pacientesApi.atualizar).not.toHaveBeenCalled();
    expect(aba('Dados pessoais')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('CPF inválido.')).toBeInTheDocument();
  });
});

describe('FichaPaciente — troca automática de aba no erro', () => {
  it('erro do front em aba fechada: abre a aba do primeiro campo com erro', async () => {
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await user.type(campo('Nome completo'), 'Ana Lima');
    await user.type(campo('CPF'), '52998224725');
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '1990-07-01' } });
    await user.type(campo('Telefone'), '1133');      // incompleto, aba Contato
    await user.type(campo('Nome do contato'), 'X');  // emergência incompleta, aba seguinte
    await user.click(aba('Endereço'));

    await salvar(user);

    expect(aba('Contato')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('WhatsApp obrigatório.')).toBeInTheDocument();
  });

  it('erro da API ({ mensagem, erros }): mostra a mensagem e abre a aba do campo', async () => {
    pacientesApi.criar.mockRejectedValue({
      response: { status: 400, data: { mensagem: 'CPF já cadastrado.', erros: { cpf: 'CPF já cadastrado.' } } },
    });
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user);
    await user.click(aba('Contato'));
    await salvar(user);

    await waitFor(() => expect(aba('Dados pessoais')).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getAllByText('CPF já cadastrado.')).toHaveLength(2); // no campo e no aviso geral
  });

  it('erro da API sem "erros" por campo ainda mostra a "mensagem"', async () => {
    pacientesApi.criar.mockRejectedValue({ response: { status: 400, data: { mensagem: 'Convênio inativo.' } } });
    const user = userEvent.setup();
    renderFicha({ isNovo: true });

    await preencherAdulto(user);
    await salvar(user);

    expect(await screen.findByText('Convênio inativo.')).toBeInTheDocument();
  });
});

describe('FichaPaciente — convênio', () => {
  const carteirinha = () => screen.queryByText('Nº da carteirinha');
  const plano       = () => screen.getByRole('combobox', { name: 'Plano de saúde' });

  beforeEach(() => conveniosApi.listar.mockResolvedValue({ data: CONVENIOS }));

  async function abrirAbaConvenio(ficha, { editando = true } = {}) {
    pacientesApi.obter.mockResolvedValue({ data: ficha });
    const user = userEvent.setup();
    renderFicha({ pacienteId: 'p1', iniciarEditando: editando });
    await screen.findByText(ficha.nome, { selector: '.rv-name' });
    await user.click(aba('Convênio'));
    return user;
  }

  it('Particular aparece uma vez só no select e vem selecionado, sem carteirinha', async () => {
    await abrirAbaConvenio(FICHA_MENOR); // convenioId = Particular
    await within(plano()).findByRole('option', { name: 'Unimed' });

    const opcoes = within(plano()).getAllByRole('option').map(o => o.textContent);
    expect(opcoes.filter(o => /Particular/.test(o))).toEqual(['Particular (sem convênio)']);
    expect(opcoes).toEqual(['Particular (sem convênio)', 'Bradesco Saúde', 'Hapvida Notredame', 'Unimed']);
    expect(plano()).toHaveValue('');
    expect(carteirinha()).not.toBeInTheDocument();
  });

  it('trocar para um convênio mostra a carteirinha e envia o convenioId', async () => {
    const user = await abrirAbaConvenio(FICHA_MENOR);
    await within(plano()).findByRole('option', { name: 'Hapvida Notredame' });

    await user.selectOptions(plano(), HAPVIDA);
    expect(carteirinha()).toBeInTheDocument();

    await salvar(user);
    await waitFor(() => expect(pacientesApi.atualizar).toHaveBeenCalledTimes(1));
    expect(pacientesApi.atualizar.mock.calls[0][1].convenioId).toBe(HAPVIDA);
  });

  it('paciente particular editado sem mexer no convênio continua Particular', async () => {
    const user = await abrirAbaConvenio(FICHA_MENOR);
    await within(plano()).findByRole('option', { name: 'Unimed' });

    await salvar(user);
    await waitFor(() => expect(pacientesApi.atualizar).toHaveBeenCalledTimes(1));
    expect(pacientesApi.atualizar.mock.calls[0][1].convenioId).toBe(PARTICULAR);
  });

  it('em visualização: convênio mostra carteirinha, particular não', async () => {
    await abrirAbaConvenio({ ...FICHA_MENOR, convenioId: HAPVIDA, convenioNome: 'Hapvida Notredame' }, { editando: false });
    expect(await screen.findByText('Nº da carteirinha')).toBeInTheDocument();
  });

  it('em visualização: paciente particular não mostra carteirinha', async () => {
    await abrirAbaConvenio(FICHA_MENOR, { editando: false });
    await waitFor(() => expect(conveniosApi.listar).toHaveBeenCalled());
    await screen.findByText('Particular', { selector: '.fld-value' });
    expect(carteirinha()).not.toBeInTheDocument();
  });
});

