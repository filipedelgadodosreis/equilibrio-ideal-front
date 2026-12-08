import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    },
  });
}
