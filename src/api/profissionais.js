import client from './client';

export const profissionaisApi = {
  // [{ id, nome, especialidade, registroConselho, ativo, temEscala }]
  listar:    (params)    => client.get('/profissionais', { params }),
  // { id, nome, especialidade, cpf, registroConselho, telefone, whatsapp, email, ativo, temEscala, temAcesso }
  obter:     (id)        => client.get(`/profissionais/${id}`),
  // Admin. Erros de validação: 400 { mensagem, erros: { campo: mensagem } }.
  criar:     (dados)     => client.post('/profissionais', dados),
  atualizar: (id, dados) => client.put(`/profissionais/${id}`, dados),
};
