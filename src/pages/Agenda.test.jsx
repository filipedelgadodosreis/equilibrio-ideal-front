import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { agendamentosApi } from '../api/agendamentos';
import { profissionaisApi } from '../api/profissionais';
import { salasApi } from '../api/salas';
import { escalasApi } from '../api/escalas';
import { renderApp, logarComo } from '../test/renderApp';

// Fatia 0: a grade só mostrava consultas se a lista trouxesse profissionalId
// (agora traz) e o dia era ignorado pela API (agora vai dataInicio/dataFim).

vi.mock('../api/agendamentos', () => ({
  agendamentosApi: { listar: vi.fn(), obter: vi.fn(), disponibilidade: vi.fn(), criar: vi.fn(), alterarStatus: vi.fn() },
}));
vi.mock('../api/profissionais', () => ({ profissionaisApi: { listar: vi.fn(), obter: vi.fn() } }));
vi.mock('../api/salas', () => ({ salasApi: { listar: vi.fn() } }));
vi.mock('../api/escalas', () => ({ escalasApi: { doDia: vi.fn() } }));
vi.mock('../api/pacientes', () => ({
  pacientesApi: { listar: vi.fn(), listarPaginado: vi.fn(), obter: vi.fn() },
}));

const PROFS = [
  { id: 'p-psi',   nome: 'Dra. Ana Psi',   especialidade: 'Psicologia' },
  { id: 'p-nutri', nome: 'Dr. Bruno Nutri', especialidade: 'Nutricao' },
];

// Escala do dia (GET /escala/dia): faixas e células livres de 30 min.
function escalaDe(id, nome, especialidade, faixas, ocupadas = []) {
  const livres = [];
  for (const f of faixas) {
    for (let t = toMin(f.horaInicio); t + 30 <= toMin(f.horaFim); t += 30) {
      const hora = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      if (!ocupadas.includes(hora)) livres.push({ hora, salaId: f.salaId, salaNome: f.salaNome });
    }
  }
  return { profissionalId: id, nome, especialidade, faixas, horariosLivres: livres };
}
function toMin(h) { const [a, b] = h.split(':').map(Number); return a * 60 + b; }
const MANHA_SALA1 = [{ horaInicio: '08:00', horaFim: '12:00', salaId: 's1', salaNome: 'Sala 1' }];
const DIA_TODO    = [{ horaInicio: '08:00', horaFim: '21:00', salaId: 's1', salaNome: 'Sala 1' }];

const AGENDA = [
  { id: 'a1', pacienteNome: 'Lia Souza', profissionalNome: 'Dra. Ana Psi', especialidade: 'Psicologia',
    salaNome: 'Sala 1', convenioNome: null, dataHora: '2031-03-10T09:00:00Z', duracaoMinutos: 50,
    status: 'Agendado', valor: 150, profissionalId: 'p-psi', salaId: 's1', pacienteId: 'pac1' },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2031-03-10T13:00:00Z')); // 10/03/2031 10:00 em SP
  vi.clearAllMocks();
  logarComo('Recepcao');
  agendamentosApi.listar.mockResolvedValue({ data: AGENDA });
  profissionaisApi.listar.mockResolvedValue({ data: PROFS });
  salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1' }] });
  // Padrão: os dois profissionais com escala o dia todo (testes antigos da grade).
  escalasApi.doDia.mockResolvedValue({ data: [
    escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', DIA_TODO, ['09:00']),
    escalaDe('p-nutri', 'Dr. Bruno Nutri', 'Nutricao', DIA_TODO),
  ] });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('agenda — correções da fatia 0', () => {
  it('pede o dia por dataInicio/dataFim (o "data" antigo era ignorado pela API)', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    expect(agendamentosApi.listar).toHaveBeenCalledWith(
      expect.objectContaining({ dataInicio: '2031-03-10', dataFim: '2031-03-10' }));
    expect(agendamentosApi.listar.mock.lastCall[0]).not.toHaveProperty('data');
  });

  it('mostra a consulta na coluna do profissional, pelo profissionalId', async () => {
    renderApp('/agenda');
    const card = await screen.findByText('Lia Souza');
    expect(within(card.closest('[style]').parentElement).getByText(/Agendado/)).toBeInTheDocument();
    // Só uma vez: na coluna do profissional certo, não em todas.
    expect(screen.getAllByText('Lia Souza')).toHaveLength(1);
  });

  it('clicar numa consulta abre o detalhe com ações, não o modal de nova consulta', async () => {
    agendamentosApi.obter.mockResolvedValue({ data: { ...AGENDA[0], acoes: ['Confirmar', 'Cancelar'] } });
    const user = userEvent.setup();
    renderApp('/agenda');

    await user.click(await screen.findByText('Lia Souza'));

    const detalhe = await screen.findByRole('dialog', { name: 'Detalhe da consulta' });
    expect(agendamentosApi.obter).toHaveBeenCalledWith('a1');
    expect(await within(detalhe).findByRole('button', { name: 'Confirmar' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Nome ou CPF...')).not.toBeInTheDocument();
  });

  it('cabeçalho e corpo da grade usam a mesma definição de colunas', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    const cabecalho = screen.getByTestId('agenda-cabecalho');
    const corpo     = screen.getByTestId('agenda-corpo');

    // Mesma grade (largura de cada coluna) nas duas partes…
    expect(cabecalho.style.display).toBe('grid');
    expect(corpo.style.display).toBe('grid');
    // Item 2: colunas esticam para ocupar a largura (1fr), com mínimo de 152px.
    expect(cabecalho.style.gridTemplateColumns).toBe('54px repeat(2, minmax(152px, 1fr))');
    expect(corpo.style.gridTemplateColumns).toBe(cabecalho.style.gridTemplateColumns);
    // …com o mesmo número de colunas, na mesma ordem de profissionais.
    expect(corpo.children).toHaveLength(cabecalho.children.length);
    const ordem = el => [...el.querySelectorAll(':scope > [data-coluna]')].map(c => c.dataset.coluna);
    expect(ordem(corpo)).toEqual(ordem(cabecalho));
    expect(ordem(cabecalho)).toEqual(['p-psi', 'p-nutri']);
    // Sem largura própria que somaria padding fora do border-box.
    [...cabecalho.children, ...corpo.children].forEach(c => {
      expect(c.style.width).toBe('');
      expect(c.style.boxSizing).toBe('border-box');
    });
  });

  it('a consulta fica na coluna do seu profissional', async () => {
    renderApp('/agenda');
    const card = await screen.findByText('Lia Souza');
    expect(card.closest('[data-coluna]').dataset.coluna).toBe('p-psi');
  });
});


describe('agenda — filtro por sala (fatia 1.5)', () => {
  it('filtra pela sala que a consulta herdou da escala', async () => {
    agendamentosApi.listar.mockResolvedValue({ data: [
      AGENDA[0],
      { ...AGENDA[0], id: 'a2', pacienteNome: 'Theo Lima', dataHora: '2031-03-10T14:00:00Z', salaId: 's2', salaNome: 'Sala 2' },
    ] });
    salasApi.listar.mockResolvedValue({ data: [{ id: 's1', nome: 'Sala 1' }, { id: 's2', nome: 'Sala 2' }] });
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');

    expect(await screen.findByText('Theo Lima')).toBeInTheDocument();
    expect(screen.getByText('Lia Souza')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^🏥\s*Sala\b/ }));
    await user.click(screen.getAllByText('Sala 2').at(-1));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(screen.getByText('Theo Lima')).toBeInTheDocument();
    expect(screen.queryByText('Lia Souza')).not.toBeInTheDocument();
  });
});

describe('agenda — reflete a escala do dia (item 10)', () => {
  const colunasDoCabecalho = () =>
    [...screen.getByTestId('agenda-cabecalho').querySelectorAll('[data-coluna]')].map(c => c.getAttribute('data-coluna'));
  const celula = (prof, hora) =>
    screen.getByTestId('agenda-corpo').querySelector(`[data-coluna="${prof}"] [data-hora="${hora}"]`);

  beforeEach(() => {
    // Segunda 10/03/2031: Ana atende de manhã na Sala 1; Bruno não tem escala na segunda.
    escalasApi.doDia.mockResolvedValue({ data: [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', MANHA_SALA1, ['09:00'])] });
  });

  it('pede a escala da data aberta', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');
    expect(escalasApi.doDia).toHaveBeenCalledWith('2031-03-10');
  });

  it('profissional sem escala na segunda não aparece por padrão nem em "Disponíveis"', async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    expect(colunasDoCabecalho()).toEqual(['p-psi']);
    const grupo = screen.getByRole('button', { name: '▸ 1 profissional sem escala neste dia' });
    expect(grupo).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Dr\. Bruno Nutri/)).not.toBeInTheDocument();   // recolhido: sem nomes

    await user.click(screen.getByRole('switch', { name: /Disponíveis/ }));
    expect(colunasDoCabecalho()).toEqual(['p-psi']);
    expect(screen.queryByRole('button', { name: /sem escala neste dia/ })).not.toBeInTheDocument();
  });

  it('"Disponíveis" também tira quem tem escala mas nenhum horário livre', async () => {
    escalasApi.doDia.mockResolvedValue({ data: [
      escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', MANHA_SALA1, ['09:00']),
      { ...escalaDe('p-nutri', 'Dr. Bruno Nutri', 'Nutricao', MANHA_SALA1), horariosLivres: [] },
    ] });
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');
    expect(colunasDoCabecalho()).toEqual(['p-psi', 'p-nutri']);

    await user.click(screen.getByRole('switch', { name: /Disponíveis/ }));
    expect(colunasDoCabecalho()).toEqual(['p-psi']);
  });

  it('o grupo recolhido abre as colunas de quem não tem escala, todas bloqueadas', async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    await user.click(screen.getByRole('button', { name: /profissional sem escala neste dia/ }));
    expect(colunasDoCabecalho()).toEqual(['p-psi', 'p-nutri']);
    expect(celula('p-nutri', '10:00')).toHaveAttribute('data-situacao', 'fora');
    expect(screen.queryByRole('button', { name: /Agendar com Dr\. Bruno Nutri/ })).not.toBeInTheDocument();
  });

  it('horário fora da faixa fica bloqueado; dentro, livre e clicável', async () => {
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    expect(celula('p-psi', '13:00')).toHaveAttribute('data-situacao', 'fora');
    expect(celula('p-psi', '13:00')).toHaveAttribute('title', '13:00 — fora da escala');
    expect(within(celula('p-psi', '13:00')).queryByRole('button')).not.toBeInTheDocument();
    expect(celula('p-psi', '12:00')).toHaveAttribute('data-situacao', 'fora'); // faixa termina às 12:00
    expect(celula('p-psi', '09:00')).toHaveAttribute('data-situacao', 'consulta');
    expect(within(celula('p-psi', '11:30')).getByRole('button', { name: 'Agendar com Dra. Ana Psi às 11:30 · Sala 1' })).toBeInTheDocument();
  });

  it('hoje: célula cujo horário já passou fica bloqueada, mesmo se a escala a trouxer livre', async () => {
    // Agora = 10/03/2031 10:00 na clínica; a escala (mock) ainda lista 08:00 e 09:30 como livres.
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    for (const hora of ['08:00', '09:30']) {
      expect(celula('p-psi', hora)).toHaveAttribute('data-situacao', 'passado');
      expect(celula('p-psi', hora)).toHaveAttribute('title', `${hora} — horário já passou`);
      expect(within(celula('p-psi', hora)).queryByRole('button')).not.toBeInTheDocument();
    }
    expect(celula('p-psi', '09:00')).toHaveAttribute('data-situacao', 'consulta'); // a consulta continua visível
    expect(celula('p-psi', '10:00')).toHaveAttribute('data-situacao', 'livre');
  });

  it('dia anterior: nenhuma célula clicável', async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: '‹' }));

    await waitFor(() => expect(escalasApi.doDia).toHaveBeenCalledWith('2031-03-09'));
    expect(screen.queryByRole('button', { name: /Agendar com/ })).not.toBeInTheDocument();
  });

  it('clique em célula livre abre o modal com profissional, data, hora e sala', async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    await user.click(screen.getByRole('button', { name: 'Agendar com Dra. Ana Psi às 10:00 · Sala 1' }));
    expect(await screen.findByLabelText('Horário escolhido na agenda'))
      .toHaveTextContent('Dra. Ana Psi · 10/03/2031 · 10:00 · Sala 1');
  });

  it('escala indisponível: avisa e mostra todos, sem bloqueio', async () => {
    escalasApi.doDia.mockRejectedValue(new Error('rede'));
    renderApp('/agenda');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar a escala do dia');
    expect(colunasDoCabecalho()).toEqual(['p-psi', 'p-nutri']);
  });
});

describe('agenda — ajustes dos prints (itens 1–4)', () => {
  const colunasDoCabecalho = () =>
    [...screen.getByTestId('agenda-cabecalho').querySelectorAll('[data-coluna]')].map(c => c.getAttribute('data-coluna'));
  const celula = (prof, hora) =>
    screen.getByTestId('agenda-corpo').querySelector(`[data-coluna="${prof}"] [data-hora="${hora}"]`);
  const TARDE = [{ horaInicio: '13:00', horaFim: '17:00', salaId: 's1', salaNome: 'Sala 1' }];
  const TRES_SEM_ESCALA = [
    { id: 'p-psi',   nome: 'Dra. Ana Psi',     especialidade: 'Psicologia' },
    { id: 'p-nutri', nome: 'Dr. Bruno Nutri',  especialidade: 'Nutricao' },
    { id: 'p-fono',  nome: 'Dra. Carla Fono',  especialidade: 'Fonoaudiologia' },
  ];

  it('1. recolhido numa linha só, sem nomes; expandido em chips, com destaque e contagem para quem tem consulta', async () => {
    profissionaisApi.listar.mockResolvedValue({ data: TRES_SEM_ESCALA });
    // Só a Ana tem escala; a consulta do dia é do Bruno (fora da escala).
    agendamentosApi.listar.mockResolvedValue({ data: [{ ...AGENDA[0], profissionalId: 'p-nutri', profissionalNome: 'Dr. Bruno Nutri' }] });
    escalasApi.doDia.mockResolvedValue({ data: [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', TARDE)] });
    const user = userEvent.setup({ advanceTimers: () => {} });
    renderApp('/agenda');

    const grupo = await screen.findByRole('button', { name: '▸ 2 profissionais sem escala neste dia' });
    expect(grupo.style.whiteSpace).toBe('nowrap');
    expect(grupo.parentElement).toHaveTextContent('· 1 consulta fora da escala');
    expect(screen.queryByRole('list', { name: 'Profissionais sem escala neste dia' })).not.toBeInTheDocument();

    await user.click(grupo);
    const chips = within(screen.getByRole('list', { name: 'Profissionais sem escala neste dia' })).getAllByRole('listitem');
    expect(chips.map(c => c.textContent)).toEqual(['Dr. Bruno Nutri · 1 consulta', 'Dra. Carla Fono']);
    expect(chips[0]).toHaveAttribute('data-consultas', '1');
    expect(chips[0].style.borderColor).not.toBe(chips[1].style.borderColor);   // destacado
    expect(chips[1].style.whiteSpace).not.toBe('nowrap');
    expect(chips[0].parentElement.style.flexWrap).toBe('wrap');
  });

  it('2. com um profissional só, a coluna estica (1fr) e cabeçalho e corpo seguem iguais', async () => {
    escalasApi.doDia.mockResolvedValue({ data: [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', DIA_TODO)] });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');
    expect(colunasDoCabecalho()).toEqual(['p-psi']);
    const definicao = screen.getByTestId('agenda-cabecalho').style.gridTemplateColumns;
    expect(definicao).toBe('54px repeat(1, minmax(152px, 1fr))');
    expect(screen.getByTestId('agenda-corpo').style.gridTemplateColumns).toBe(definicao);
  });

  it('3. bloqueadas visíveis: fora da escala e horário passado com hachurados diferentes entre si e da livre, e o motivo no rótulo', async () => {
    // Agora = 10:00; Ana atende 08–12. 08:00 passou; 13:00 fora; 10:30 livre.
    escalasApi.doDia.mockResolvedValue({ data: [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', MANHA_SALA1, ['09:00'])] });
    renderApp('/agenda');
    await screen.findByText('Lia Souza');

    const fora    = screen.getAllByRole('img', { name: '13:00 — fora da escala' })[0];
    const passado = screen.getAllByRole('img', { name: '08:00 — horário já passou' })[0];
    const livre   = celula('p-psi', '10:30');
    expect(fora).toHaveAttribute('title', '13:00 — fora da escala');
    expect(fora.style.background).toMatch(/repeating-linear-gradient/);
    expect(passado.style.background).toMatch(/repeating-linear-gradient/);
    expect(fora.style.background).not.toBe(passado.style.background);
    expect(livre.style.background).not.toMatch(/gradient/);
  });

  describe('4. estados vazios com o motivo e atalhos', () => {
    it('ninguém com escala: motivo, próximo dia livre (pula até ele) e, para Admin, o cadastro de escalas', async () => {
      logarComo('Admin');
      // Nenhuma escala hoje (10/03) nem amanhã; dia 12 há horário livre.
      escalasApi.doDia.mockImplementation(async dia => ({ data: dia === '2031-03-12'
        ? [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', TARDE)] : [] }));
      const user = userEvent.setup({ advanceTimers: () => {} });
      renderApp('/agenda');

      const aviso = await screen.findByRole('status', { name: 'Sem horário livre' });
      expect(aviso).toHaveTextContent('Nenhum profissional com escala neste dia.');
      expect(within(aviso).getByRole('link', { name: 'Cadastrar escalas em Profissionais' })).toHaveAttribute('href', '/profissionais');

      await user.click(await within(aviso).findByRole('button', { name: /Ir para o próximo dia com horário livre/ }));
      expect(await screen.findByText(/12 de março de 2031/)).toBeInTheDocument();
      await waitFor(() => expect(colunasDoCabecalho()).toEqual(['p-psi']));
    });

    it('Recepção não vê o link de cadastro; sem dia livre em 14 dias, o botão some', async () => {
      escalasApi.doDia.mockResolvedValue({ data: [] });
      renderApp('/agenda');
      const aviso = await screen.findByRole('status', { name: 'Sem horário livre' });
      await waitFor(() => expect(escalasApi.doDia).toHaveBeenCalledWith('2031-03-24'));   // 14 dias à frente
      expect(within(aviso).queryByRole('button', { name: /próximo dia/ })).not.toBeInTheDocument();
      expect(within(aviso).queryByRole('link')).not.toBeInTheDocument();
      expect(escalasApi.doDia).not.toHaveBeenCalledWith('2031-03-25');
    });

    it('há escala hoje, mas todos os horários já passaram', async () => {
      // Agora = 10:00; faixa 08–10 já terminou; a API não devolve horário livre.
      escalasApi.doDia.mockResolvedValue({ data: [{ ...escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia',
        [{ horaInicio: '08:00', horaFim: '10:00', salaId: 's1', salaNome: 'Sala 1' }]), horariosLivres: [] }] });
      renderApp('/agenda');
      expect(await screen.findByRole('status', { name: 'Sem horário livre' })).toHaveTextContent('Os horários de hoje já passaram.');
      expect(colunasDoCabecalho()).toEqual(['p-psi']);   // a grade continua lá, com o aviso por cima
    });

    it('há escala e o dia não passou, mas sem vaga', async () => {
      escalasApi.doDia.mockResolvedValue({ data: [{ ...escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', TARDE), horariosLivres: [] }] });
      renderApp('/agenda');
      expect(await screen.findByRole('status', { name: 'Sem horário livre' })).toHaveTextContent('Nenhum horário livre neste dia.');
    });

    it('com horário livre não há aviso', async () => {
      escalasApi.doDia.mockResolvedValue({ data: [escalaDe('p-psi', 'Dra. Ana Psi', 'Psicologia', TARDE)] });
      renderApp('/agenda');
      await screen.findByText('Lia Souza');
      expect(screen.queryByRole('status', { name: 'Sem horário livre' })).not.toBeInTheDocument();
    });
  });
});

