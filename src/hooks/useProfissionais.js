import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profissionaisApi } from '../api/profissionais';

/** Lista do cadastro: ativos e inativos, com o selo de escala (temEscala). */
export function useProfissionaisCadastro() {
  return useQuery({
    queryKey: ['profissionais', 'cadastro'],
    queryFn:  () => profissionaisApi.listar(),
    select:   res => res.data,
  });
}

export function useProfissional(id) {
  return useQuery({
    queryKey: ['profissional', id],
    queryFn:  () => profissionaisApi.obter(id),
    select:   res => res.data,
    enabled:  !!id,
  });
}

/** Criar (sem id) ou atualizar (com id). Atualiza listas da agenda e do cadastro. */
export function useSalvarProfissional(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dados => (id ? profissionaisApi.atualizar(id, dados) : profissionaisApi.criar(dados)),
    onSuccess: res => {
      qc.setQueryData(['profissional', res.data.id], res);
      qc.invalidateQueries({ queryKey: ['profissionais'] });
      qc.invalidateQueries({ queryKey: ['escala-dia'] });
    },
  });
}
