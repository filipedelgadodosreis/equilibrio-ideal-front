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

  // Duração que a consulta vai ter e se há valor cadastrado (convênio × especialidade).
  parametrosConsulta: (profissionalId, pacienteId) =>
    client.get('/agendamentos/parametros-consulta', { params: { profissionalId, pacienteId } }),

  criar: (data) =>
    client.post('/agendamentos', data),

  // Ações do ciclo de vida: devolvem o detalhe atualizado (com as próximas
  // ações em "acoes"). 409 = transição não permitida agora.
  confirmar:           (id)       => client.post(`/agendamentos/${id}/confirmar`),
  desfazerConfirmacao: (id)       => client.post(`/agendamentos/${id}/desfazer-confirmacao`),
  realizar:            (id)       => client.post(`/agendamentos/${id}/realizar`),
  falta:               (id)       => client.post(`/agendamentos/${id}/falta`),
  cancelar:            (id, dados) => client.post(`/agendamentos/${id}/cancelar`, dados), // { canceladoPor, motivo }
  corrigir:            (id, dados) => client.post(`/agendamentos/${id}/corrigir`, dados), // { motivo }
  reabrir:             (id, dados) => client.post(`/agendamentos/${id}/reabrir`, dados),  // { motivo }

  // Legado: contrato da API { status, motivoCancelamento }.
  alterarStatus: (id, status, motivoCancelamento = null) =>
    client.patch(`/agendamentos/${id}/status`, {
      status,
      motivoCancelamento,
    }),
};
