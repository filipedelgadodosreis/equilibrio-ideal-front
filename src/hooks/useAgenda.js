import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { agendamentosApi } from '../api/agendamentos';
import { profissionaisApi } from '../api/profissionais';
import { salasApi } from '../api/salas';

export function useProfissionais(especialidade = null) {
  return useQuery({
    queryKey:  ['profissionais', especialidade],
    queryFn:   () => profissionaisApi.listar({ especialidade, ativo: true }),
    select:    (res) => res.data,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSalas() {
  return useQuery({
    queryKey:  ['salas'],
    queryFn:   () => salasApi.listar(),
    select:    (res) => res.data,
    staleTime: 10 * 60 * 1000,
  });
}

export function useAgendamentos(data, filtros = {}) {
  const dia = format(data, 'yyyy-MM-dd');
  return useQuery({
    queryKey:        ['agendamentos', dia, filtros],
    // dataInicio/dataFim: o "data" antigo era ignorado pela API, que devolvia
    // todos os agendamentos.
    queryFn:         () => agendamentosApi.listar({
      dataInicio: dia,
      dataFim:    dia,
      ...filtros,
    }),
    select:          (res) => res.data,
    refetchInterval: 30000,
  });
}

export function useDisponibilidade(profissionalId, data, pacienteId) {
  return useQuery({
    queryKey: ['disponibilidade', profissionalId, format(data, 'yyyy-MM-dd'), pacienteId],
    queryFn:  () => agendamentosApi.disponibilidade(
      profissionalId,
      format(data, 'yyyy-MM-dd'),
      pacienteId,
    ),
    select:  (res) => res.data,
    enabled: !!profissionalId && !!pacienteId,
  });
}

export function useParametrosConsulta(profissionalId, pacienteId) {
  return useQuery({
    queryKey: ['parametros-consulta', profissionalId, pacienteId],
    queryFn:  () => agendamentosApi.parametrosConsulta(profissionalId, pacienteId),
    select:   (res) => res.data,
    enabled:  !!profissionalId && !!pacienteId,
  });
}

// A escala do dia traz os horários livres: muda junto com a agenda.
function invalidarAgenda(qc) {
  qc.invalidateQueries({ queryKey: ['agendamentos'] });
  qc.invalidateQueries({ queryKey: ['escala-dia'] });
}

export function useCriarAgendamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: agendamentosApi.criar,
    onSuccess:  () => invalidarAgenda(qc),
  });
}

export function useAlterarStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, motivo }) =>
      agendamentosApi.alterarStatus(id, status, motivo),
    onSuccess: () => invalidarAgenda(qc),
  });
}

export function useAgendamento(id) {
  return useQuery({
    queryKey: ['agendamento', id],
    queryFn:  () => agendamentosApi.obter(id),
    select:   (res) => res.data,
    enabled:  !!id,
  });
}

const FUNCOES_ACAO = {
  Confirmar:           (id)        => agendamentosApi.confirmar(id),
  DesfazerConfirmacao: (id)        => agendamentosApi.desfazerConfirmacao(id),
  Realizar:            (id)        => agendamentosApi.realizar(id),
  Falta:               (id)        => agendamentosApi.falta(id),
  Cancelar:            (id, dados) => agendamentosApi.cancelar(id, dados),
  Corrigir:            (id, dados) => agendamentosApi.corrigir(id, dados),
  Reabrir:             (id, dados) => agendamentosApi.reabrir(id, dados),
};

/** Executa uma ação do ciclo de vida e atualiza agenda, detalhe e ficha do paciente. */
export function useAcaoAgendamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, acao, dados }) => FUNCOES_ACAO[acao](id, dados),
    onSuccess:  (res, { id }) => {
      qc.setQueryData(['agendamento', id], res);
      invalidarAgenda(qc);
      qc.invalidateQueries({ queryKey: ['paciente'] });
      qc.invalidateQueries({ queryKey: ['paciente-historico'] });
    },
  });
}
