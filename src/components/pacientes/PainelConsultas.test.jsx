import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pacientesApi } from '../../api/pacientes';
import { conveniosApi } from '../../api/convenios';
import { documentosApi } from '../../api/documentos';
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
vi.mock('../../api/documentos', () => ({
  documentosApi: { listar: vi.fn(), enviar: vi.fn(), url: vi.fn(), excluir: vi.fn() },
}));

const FICHA = {
  id: 'p1', nome: 'Lia Souza', cpf: '52998224725', dataNascimento: '1990-07-01', whatsapp: '11981797291',
  ativo: true, convenioId: PARTICULAR, convenioNome: 'Particular', criadoEm: '2026-01-10T12:00:00Z',
  notificaWhatsapp: true, totalFaltas: 2,
  proximaConsulta: { agendamentoId: 'a5', dataHora: '2026-11-25T09:00:00Z', especialidade: 'Nutricao',
                     profissionalNome: 'Dra. Carla Mendes', status: 'Confirmado' },
};

const h = (id, dataHora, status) => ({ agendamentoId: id, dataHora, status, especialidade: 'Psicologia',
                                        profissionalNome: 'Dr. Bruno', convenioNome: null, valor: 0 });
const HISTORICO = [
  h('a1', '2026-11-10T09:00:00Z', 'Realizado'),
  h('a2', '2026-11-12T09:00:00Z', 'Falta'),
  h('a3', '2026-11-16T09:00:00Z', 'Falta'),
  h('a4', '2026-11-18T09:00:00Z', 'Cancelado'),
  h('a5', '2026-11-25T09:00:00Z', 'Confirmado'),
  h('a6', '2026-12-02T14:30:00Z', 'Agendado'),
];

const stat   = rotulo => screen.getByText(rotulo, { selector: '.ps-stat-l' }).previousSibling;
const cartao = () => screen.getByRole('region', { name: 'Próxima consulta' });

async function abrirFicha(ficha = FICHA) {
  pacientesApi.obter.mockResolvedValue({ data: ficha });
  renderApp(`/pacientes/${ficha.id}`);
  await screen.findByText(ficha.nome, { selector: '.rv-name' });
}

beforeEach(() => {
  // Agora: 23/11/2026 10:00 em São Paulo.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T13:00:00Z'));
  vi.clearAllMocks();
  logarComoRecepcao();
  pacientesApi.listarPaginado.mockImplementation(apiFalsaPacientes([], CONVENIOS));
  pacientesApi.historico.mockResolvedValue({ data: HISTORICO });
  conveniosApi.listar.mockResolvedValue({ data: CONVENIOS });
  documentosApi.listar.mockResolvedValue({ data: [] });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('cabeçalho da ficha', () => {
  it('cartão de próxima consulta com data, hora, especialidade, profissional e status — sem botões', async () => {
    await abrirFicha();

    expect(cartao()).toHaveTextContent('Qua, 25/11/2026 · 09:00');
    expect(cartao()).toHaveTextContent('Nutrição · Dra. Carla Mendes');
    expect(within(cartao()).getByText('Confirmado')).toBeInTheDocument();
    expect(within(cartao()).queryByRole('button')).not.toBeInTheDocument();
  });

  it('sem consulta futura: "Nenhuma consulta agendada"', async () => {
    await abrirFicha({ ...FICHA, proximaConsulta: null });
    expect(cartao()).toHaveTextContent('Nenhuma consulta agendada');
  });

  it('contador de Faltas ao lado de Consultas/Realizadas/Agendadas', async () => {
    await abrirFicha();
    expect(await screen.findByText('6', { selector: '.ps-stat-n' })).toBeInTheDocument();
    expect(stat('Consultas')).toHaveTextContent('6');
    expect(stat('Realizadas')).toHaveTextContent('1');
    expect(stat('Faltas')).toHaveTextContent('2');
  });
});

describe('aba Consultas', () => {
  it('renomeada, com Próximas e Anteriores em hora de parede', async () => {
    const user = userEvent.setup();
    await abrirFicha();
    expect(screen.queryByRole('tab', { name: 'Histórico de consultas' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Consultas' }));

    const proximas = screen.getByRole('region', { name: 'Próximas consultas' });
    const linhasProx = within(proximas).getAllByRole('row').slice(1).map(r => r.cells[0].textContent);
    expect(linhasProx).toEqual(['25/11/2026 09:00', '02/12/2026 14:30']); // sem deslocar 3h

    const anteriores = screen.getByRole('region', { name: 'Consultas anteriores' });
    expect(within(anteriores).getAllByRole('row')).toHaveLength(1 + 4);
  });

  it('filtros Todas/Realizadas/Faltas/Canceladas com contagem', async () => {
    const user = userEvent.setup();
    await abrirFicha();
    await user.click(screen.getByRole('tab', { name: 'Consultas' }));
    const anteriores = screen.getByRole('region', { name: 'Consultas anteriores' });
    const linhas = () => within(anteriores).getAllByRole('row').slice(1);

    expect(within(anteriores).getByRole('button', { name: 'Faltas (2)' })).toBeInTheDocument();
    await user.click(within(anteriores).getByRole('button', { name: 'Faltas (2)' }));
    expect(linhas()).toHaveLength(2);
    expect(linhas().every(r => r.textContent.includes('Falta'))).toBe(true);

    await user.click(within(anteriores).getByRole('button', { name: 'Canceladas (1)' }));
    expect(linhas()).toHaveLength(1);

    await user.click(within(anteriores).getByRole('button', { name: 'Realizadas (1)' }));
    expect(linhas()[0]).toHaveTextContent('Realizado');
  });
});

describe('aba Documentos na ficha', () => {
  it('existe para paciente cadastrado e só consulta a API quando aberta', async () => {
    const user = userEvent.setup();
    await abrirFicha();
    expect(documentosApi.listar).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: 'Documentos' }));
    expect(await screen.findByText('Nenhum documento enviado.')).toBeInTheDocument();
    expect(documentosApi.listar).toHaveBeenCalledWith('p1');
  });

  it('não aparece no cadastro novo', async () => {
    renderApp('/pacientes/novo');
    await screen.findByRole('textbox', { name: 'Nome completo' });
    expect(screen.queryByRole('tab', { name: 'Documentos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Consultas' })).not.toBeInTheDocument();
  });
});
