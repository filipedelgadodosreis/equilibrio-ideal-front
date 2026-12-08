import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalAgendamento } from './ModalAgendamento';
import { pacientesApi } from '../../api/pacientes';
import { useDisponibilidade } from '../../hooks/useAgenda';

// Regressão da troca de useEffect+setState por estado derivado/ajuste no
// render (lint react-hooks/set-state-in-effect): contexto inicial e busca.

vi.mock('../../api/pacientes', () => ({
  pacientesApi: { listar: vi.fn(), obter: vi.fn() },
}));
vi.mock('../../hooks/useAgenda', () => ({
  useProfissionais:    () => ({ data: [] }),
  useSalas:            () => ({ data: [] }),
  useDisponibilidade:  vi.fn(() => ({ data: undefined })),
  useCriarAgendamento: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useParametrosConsulta: () => ({ data: undefined }),
}));

vi.mock('../../hooks/useEscala', () => ({ useEscalaDoDia: () => ({ data: undefined }) }));

const busca = () => screen.queryByPlaceholderText('Nome ou CPF...');

function adiado() {
  let resolver;
  const promessa = new Promise(r => { resolver = r; });
  return { promessa, resolver };
}

beforeEach(() => vi.clearAllMocks());

describe('ModalAgendamento — paciente vindo da ficha', () => {
  it('preenche o nome na hora e vai ao passo 2 com a ficha carregada', async () => {
    const ficha = adiado();
    pacientesApi.obter.mockReturnValue(ficha.promessa);

    render(<ModalAgendamento aberto onFechar={vi.fn()}
                             contextoInicial={{ pacienteId: 'p1', pacienteNome: 'Lia Souza' }} />);

    expect(busca()).toHaveValue('Lia Souza');
    expect(pacientesApi.obter).toHaveBeenCalledWith('p1');

    ficha.resolver({ data: { id: 'p1', nome: 'Lia Souza Lima', cpf: '52998224725' } });
    await waitFor(() => expect(busca()).not.toBeInTheDocument()); // saiu do passo 1
    expect(screen.getByRole('button', { name: '← Voltar' })).toBeInTheDocument();

    // Disponibilidade consultada com o paciente (a API exige pacienteId).
    expect(useDisponibilidade.mock.lastCall[2]).toBe('p1');
  });

  it('se a ficha falhar, fica no passo 1 com o nome para reselecionar', async () => {
    pacientesApi.obter.mockRejectedValue(new Error('rede'));
    render(<ModalAgendamento aberto onFechar={vi.fn()}
                             contextoInicial={{ pacienteId: 'p1', pacienteNome: 'Lia Souza' }} />);

    await waitFor(() => expect(pacientesApi.obter).toHaveBeenCalled());
    expect(busca()).toHaveValue('Lia Souza');
  });
});

describe('ModalAgendamento — busca de paciente', () => {
  it('mostra "Buscando...", depois os resultados; apagar a busca esconde a lista', async () => {
    const resposta = adiado();
    pacientesApi.listar.mockReturnValue(resposta.promessa);
    const user = userEvent.setup();
    render(<ModalAgendamento aberto onFechar={vi.fn()} />);

    await user.type(busca(), 'Ana');
    expect(await screen.findByText('Buscando...')).toBeInTheDocument();
    expect(pacientesApi.listar).toHaveBeenCalledWith({ busca: 'Ana' });

    resposta.resolver({ data: [{ id: 'a1', nome: 'Ana Lima', cpf: '52998224725', convenioNome: 'Particular' }] });
    expect(await screen.findByText('Ana Lima')).toBeInTheDocument();
    expect(screen.queryByText('Buscando...')).not.toBeInTheDocument();

    await user.clear(busca());
    await waitFor(() => expect(screen.queryByText('Ana Lima')).not.toBeInTheDocument());
    expect(screen.queryByText('Nenhum paciente encontrado.')).not.toBeInTheDocument();
  });

  it('sem resultados mostra "Nenhum paciente encontrado."', async () => {
    pacientesApi.listar.mockResolvedValue({ data: [] });
    const user = userEvent.setup();
    render(<ModalAgendamento aberto onFechar={vi.fn()} />);

    await user.type(busca(), 'Zé');
    expect(await screen.findByText('Nenhum paciente encontrado.')).toBeInTheDocument();
  });

  it('descarta resposta antiga que chega depois da busca nova', async () => {
    const antiga = adiado();
    const nova   = adiado();
    pacientesApi.listar.mockReturnValueOnce(antiga.promessa).mockReturnValueOnce(nova.promessa);
    const user = userEvent.setup();
    render(<ModalAgendamento aberto onFechar={vi.fn()} />);

    await user.type(busca(), 'An');
    await waitFor(() => expect(pacientesApi.listar).toHaveBeenCalledTimes(1));
    await user.type(busca(), 'tônio');
    await waitFor(() => expect(pacientesApi.listar).toHaveBeenCalledTimes(2));

    nova.resolver({ data: [{ id: 'b', nome: 'Antônio Reis', cpf: '1' }] });
    antiga.resolver({ data: [{ id: 'a', nome: 'Ana Lima', cpf: '2' }] });

    expect(await screen.findByText('Antônio Reis')).toBeInTheDocument();
    expect(screen.queryByText('Ana Lima')).not.toBeInTheDocument();
  });
});
