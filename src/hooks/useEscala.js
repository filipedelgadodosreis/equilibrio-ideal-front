import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { escalasApi } from '../api/escalas';

export function useEscala(profissionalId) {
  return useQuery({
    queryKey: ['escala', profissionalId],
    queryFn:  () => escalasApi.listar(profissionalId),
    select:   res => res.data,
    enabled:  !!profissionalId,
  });
}

export function useDivergenciasEscala(profissionalId) {
  return useQuery({
    queryKey: ['escala', profissionalId, 'divergencias'],
    queryFn:  () => escalasApi.divergencias(profissionalId),
    select:   res => res.data,
    enabled:  !!profissionalId,
  });
}

/** { acao: 'criar'|'atualizar'|'excluir', faixaId?, faixa? } */
export function useSalvarFaixa(profissionalId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ acao, faixaId, faixa }) =>
      acao === 'criar'     ? escalasApi.criar(profissionalId, faixa)
      : acao === 'atualizar' ? escalasApi.atualizar(faixaId, faixa)
      :                        escalasApi.excluir(faixaId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['escala', profissionalId] });
      qc.invalidateQueries({ queryKey: ['disponibilidade'] });
      qc.invalidateQueries({ queryKey: ['escala-dia'] });
    },
  });
}

/**
 * Quem tem escala na data, com faixas (início, fim, sala) e horários livres
 * da grade (30 min). Quem não vem na lista não tem escala no dia.
 * `data`: Date ou 'aaaa-mm-dd'.
 */
export function useEscalaDoDia(data, { enabled = true } = {}) {
  const dia = !data ? null : typeof data === 'string' ? data : format(data, 'yyyy-MM-dd');
  return useQuery({
    queryKey:        ['escala-dia', dia],
    queryFn:         () => escalasApi.doDia(dia),
    select:          res => res.data,
    enabled:         enabled && !!dia,
    refetchInterval: 30000,
  });
}
