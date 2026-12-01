// Imitação em memória de GET /pacientes no formato paginado, com a mesma
// regra da API (PacienteService.ListarPaginadoAsync): contagens de situação
// respeitam a busca; as de convênio, busca e situação. Para testes de tela.

const pareceCpf = b => /\d/.test(b) && /^[\d.\-\s]+$/.test(b);

export function apiFalsaPacientes(pacientes, convenios) {
  return async (params = {}) => {
    const {
      busca, situacao = 'ativos', convenioId, ordem = 'nome', pagina = 1, tamanhoPagina = 50,
    } = params;

    const b = busca?.trim().toLowerCase();
    const daBusca = !b ? pacientes : pacientes.filter(p =>
      p.nome.toLowerCase().includes(b) ||
      (pareceCpf(b) && p.cpf.includes(b.replace(/\D/g, ''))));

    const naSituacao = p => situacao === 'todos' || (situacao === 'ativos' ? p.ativo : !p.ativo);
    const daSituacao = daBusca.filter(naSituacao);
    const filtrados  = convenioId ? daSituacao.filter(p => p.convenioId === convenioId) : daSituacao;

    const ordenados = [...filtrados].sort(
      ordem === 'cadastro' ? (x, y) => y.dataCadastro.localeCompare(x.dataCadastro)
      : ordem === 'ultima' ? (x, y) => (y.ultimaConsulta ?? '').localeCompare(x.ultimaConsulta ?? '')
      : (x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));

    return {
      data: {
        itens:         ordenados.slice((pagina - 1) * tamanhoPagina, pagina * tamanhoPagina),
        total:         filtrados.length,
        pagina,
        tamanhoPagina,
        contagens: {
          situacao: {
            ativos:   daBusca.filter(p => p.ativo).length,
            inativos: daBusca.filter(p => !p.ativo).length,
            todos:    daBusca.length,
          },
          convenios: convenios.map(c => ({
            convenioId:   c.id,
            nome:         c.nome,
            ehParticular: c.ehParticular,
            quantidade:   daSituacao.filter(p => p.convenioId === c.id).length,
          })),
        },
      },
    };
  };
}
