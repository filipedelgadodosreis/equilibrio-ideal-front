import client from './client';

const base = pacienteId => `/pacientes/${pacienteId}/documentos`;

export const documentosApi = {
  listar:  (pacienteId)               => client.get(base(pacienteId)),
  // multipart: o axios troca o Content-Type pelo do navegador, com boundary.
  enviar:  (pacienteId, { arquivo, nome, tipo }) => {
    const form = new FormData();
    form.append('arquivo', arquivo, nome);
    form.append('tipo', tipo);
    return client.post(base(pacienteId), form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  url:     (pacienteId, documentoId)  => client.get(`${base(pacienteId)}/${documentoId}/url`),
  excluir: (pacienteId, documentoId)  => client.delete(`${base(pacienteId)}/${documentoId}`),
};
