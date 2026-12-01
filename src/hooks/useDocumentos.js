import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentosApi } from '../api/documentos';

export function useDocumentos(pacienteId) {
  return useQuery({
    queryKey: ['documentos', pacienteId],
    queryFn:  () => documentosApi.listar(pacienteId),
    select:   res => res.data,
    enabled:  !!pacienteId,
    retry:    false,   // 503 (bucket não configurado) não melhora tentando de novo
  });
}

export function useEnviarDocumento(pacienteId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dados => documentosApi.enviar(pacienteId, dados),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['documentos', pacienteId] }),
  });
}

export function useExcluirDocumento(pacienteId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: documentoId => documentosApi.excluir(pacienteId, documentoId),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['documentos', pacienteId] }),
  });
}
