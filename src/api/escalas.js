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
};
