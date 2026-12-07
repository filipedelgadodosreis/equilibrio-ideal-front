import client from './client';

export const agendamentosApi = {
  listar: (params) =>
    client.get('/agendamentos', { params }),

  obter: (id) =>
    client.get(`/agendamentos/${id}`),

  // pacienteId é obrigatório na API (a duração vem do convênio do paciente);
  // sem ele a API respondia 400 e o modal ficava em "carregando".
  disponibilidade: (profissionalId, data, pacienteId) =>
    client.get('/agendamentos/disponibilidade', {
      params: { profissionalId, data, pacienteId },
    }),

  criar: (data) =>
    client.post('/agendamentos', data),

  // Contrato da API: { status, motivoCancelamento }.
  alterarStatus: (id, status, motivoCancelamento = null) =>
    client.patch(`/agendamentos/${id}/status`, {
      status,
      motivoCancelamento,
    }),
};
