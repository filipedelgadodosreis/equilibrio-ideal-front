import client from './client';

// Só leitura (a auditoria é só de inserção, alimentada pela API). Só Admin.
export const auditoriaApi = {
  listar:      (params)                => client.get('/auditoria', { params }),
  obter:       (id)                    => client.get(`/auditoria/${id}`),
  usuarios:    ()                      => client.get('/auditoria/usuarios'),
  doPaciente:  (pacienteId, params)    => client.get(`/pacientes/${pacienteId}/auditoria`, { params }),
};
