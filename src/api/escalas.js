import client from './client';

// Escala semanal do profissional (faixas com sala). Escrita só Admin.
// As escritas devolvem { faixa, consultasAfetadas }: consultas futuras cuja
// sala diverge da nova escala, para a recepção revisar.
export const escalasApi = {
  listar:       (profissionalId)        => client.get(`/profissionais/${profissionalId}/escala`),
  criar:        (profissionalId, faixa) => client.post(`/profissionais/${profissionalId}/escala`, faixa),
  atualizar:    (faixaId, faixa)        => client.put(`/escala/${faixaId}`, faixa),
  excluir:      (faixaId)               => client.delete(`/escala/${faixaId}`),
  divergencias: (profissionalId)        => client.get('/escala/divergencias', { params: { profissionalId } }),
  // [{ profissionalId, nome, especialidade, faixas: [{ horaInicio, horaFim, salaId, salaNome }],
  //    horariosLivres: [{ hora, salaId, salaNome }] }] — só quem tem escala na data.
  doDia:        (data)                  => client.get('/escala/dia', { params: { data } }),
};
