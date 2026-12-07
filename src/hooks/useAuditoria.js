import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { auditoriaApi } from '../api/auditoria';

export function useAuditoria(params) {
  return useQuery({
    queryKey:        ['auditoria', params],
    queryFn:         () => auditoriaApi.listar(params),
    select:          res => res.data,
    placeholderData: keepPreviousData,
  });
}

export function useAuditoriaPaciente(pacienteId, params) {
  return useQuery({
    queryKey:        ['auditoria', 'paciente', pacienteId, params],
    queryFn:         () => auditoriaApi.doPaciente(pacienteId, params),
    select:          res => res.data,
    enabled:         !!pacienteId,
    placeholderData: keepPreviousData,
  });
}

export function useEventoAuditoria(id) {
  return useQuery({
    queryKey: ['auditoria', 'evento', id],
    queryFn:  () => auditoriaApi.obter(id),
    select:   res => res.data,
    enabled:  !!id,
  });
}

export function useUsuariosAuditoria() {
  return useQuery({
    queryKey:  ['auditoria', 'usuarios'],
    queryFn:   () => auditoriaApi.usuarios(),
    select:    res => res.data,
    staleTime: 5 * 60 * 1000,
  });
}
