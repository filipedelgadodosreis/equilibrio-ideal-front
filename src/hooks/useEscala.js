import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, addDays } from 'date-fns';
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
      // Selo "Sem escala" da lista e aviso da ficha.
      qc.invalidateQueries({ queryKey: ['profissionais'] });
      qc.invalidateQueries({ queryKey: ['profissional', profissionalId] });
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

/** Quantos dias à frente a agenda procura um horário livre. */
export const DIAS_BUSCA_PROXIMO_LIVRE = 14;

/**
 * Próximo dia (até 14 à frente) em que algum dos profissionais tem horário
 * livre, como 'aaaa-mm-dd'; null se não houver. `ids`: profissionais
 * considerados (os filtros da agenda).
 */
export function useProximoDiaLivre(dia, ids, { enabled = true } = {}) {
  const chaveIds = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['escala-dia', 'proximo-livre', dia, chaveIds],
    queryFn: async () => {
      const base = new Date(`${dia}T12:00:00`);
      for (let i = 1; i <= DIAS_BUSCA_PROXIMO_LIVRE; i++) {
        const candidato = format(addDays(base, i), 'yyyy-MM-dd');
        const res = await escalasApi.doDia(candidato);
        if ((res.data ?? []).some(e => ids.includes(e.profissionalId) && e.horariosLivres.length > 0)) return candidato;
      }
      return null;
    },
    enabled: enabled && !!dia && ids.length > 0,
    staleTime: 60_000,
  });
}
