import client from './client';

export const pacientesApi = {
  // Formato antigo (lista inteira): busca do ModalAgendamento.
  listar:        (params)    => client.get('/pacientes', { params }),
  // Formato paginado: { itens, total, pagina, tamanhoPagina, contagens }.
  listarPaginado: (params)   => client.get('/pacientes', { params }),
  obter:         (id)        => client.get(`/pacientes/${id}`),
  criar:         (data)      => client.post('/pacientes', data),
  atualizar:     (id, data)  => client.put(`/pacientes/${id}`, data),
  // motivo/observacao só na inativação; reativar limpa os dois na API.
  alterarStatus: (id, ativo, motivo, observacao) =>
    client.patch(`/pacientes/${id}/status`, { ativo, motivo, observacao }),
  historico:     (id)        => client.get(`/pacientes/${id}/historico`),
};
