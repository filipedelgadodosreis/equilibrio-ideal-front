import { useMemo, useState } from 'react';
import { useNavigate, useOutlet } from 'react-router-dom';
import { usePacientes, useConvenios } from '../hooks/usePacientes';
import { ListaPacientes } from '../components/pacientes/ListaPacientes';
import {
  SITUACAO_PADRAO, CONVENIO_TODOS,
  filtrarPacientes, contarSituacoes, opcoesConvenio,
} from '../utils/filtrosPacientes';

// Opções de ordenação. `campo` é o dado que cada uma exige: enquanto a API não
// o projetar no DTO da lista, a opção aparece desabilitada em vez de inerte.
const ORDENACOES = [
  { key: 'nome',     label: 'Nome A–Z',         campo: null },
  { key: 'ultima',   label: 'Última consulta',  campo: 'ultimaConsulta' },
  { key: 'cadastro', label: 'Data de cadastro', campo: 'dataCadastro' },
];

// Datas ISO ordenam lexicograficamente na mesma ordem que cronologicamente.
// Ausentes vão para o fim, para não ocuparem o topo do mais recente.
function porIsoDesc(campo) {
  return (a, b) => {
    const va = a[campo], vb = b[campo];
    if (!va && !vb) return 0;
    if (!va) return 1;
    if (!vb) return -1;
    return va < vb ? 1 : va > vb ? -1 : 0;
  };
}

// Layout de /pacientes: a ficha (/pacientes/novo e /pacientes/:id) é rota
// filha. Filtro, busca e ordem ficam aqui, então sobrevivem à ida e volta da
// ficha; o item "Pacientes" do menu sempre cai na lista.
export default function Pacientes() {
  const navigate = useNavigate();
  const [situacao, setSituacao] = useState(SITUACAO_PADRAO);
  const [convenio, setConvenio] = useState(CONVENIO_TODOS);
  const [busca, setBusca]   = useState('');
  const [ordem, setOrdem]   = useState('nome');
  const [data, setData]     = useState(new Date());
  const ficha               = useOutlet({ data, setData });

  // Só a busca vai para a API. Situação e convênio são recortados no cliente
  // para que chips e select exibam contagens a partir de um único conjunto
  // — com filtro server-side a lista só conteria o subconjunto ativo.
  // TODO: voltar a filtrar no servidor quando GET /pacientes ganhar paginação;
  // hoje o endpoint devolve o conjunto inteiro, então o custo é aceitável.
  const { data: pacientes = [], isLoading } = usePacientes({ busca: busca || undefined });
  const { data: convenios = [] }            = useConvenios();

  const contagensSituacao = useMemo(() => contarSituacoes(pacientes), [pacientes]);
  const opcoesDeConvenio  = useMemo(
    () => opcoesConvenio(pacientes, convenios, situacao),
    [pacientes, convenios, situacao],
  );

  const ordenacoes = useMemo(() => ORDENACOES.map(o => ({
    ...o,
    disponivel: !o.campo || pacientes.some(p => p[o.campo] != null),
  })), [pacientes]);

  const visiveis = useMemo(() => {
    const filtrados = filtrarPacientes(pacientes, { situacao, convenio });
    if (ordem === 'ultima')   return [...filtrados].sort(porIsoDesc('ultimaConsulta'));
    if (ordem === 'cadastro') return [...filtrados].sort(porIsoDesc('dataCadastro'));
    return [...filtrados].sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  }, [pacientes, situacao, convenio, ordem]);

  function abrirFicha(p, editando = false) {
    navigate(`/pacientes/${p.id}`, editando ? { state: { editar: true } } : undefined);
  }
  function abrirNovo() { navigate('/pacientes/novo'); }

  if (ficha) return ficha;

  return (
    <ListaPacientes
      pacientes={visiveis}
      isLoading={isLoading}
      situacao={situacao}
      onSituacaoChange={setSituacao}
      contagensSituacao={contagensSituacao}
      convenio={convenio}
      onConvenioChange={setConvenio}
      opcoesConvenio={opcoesDeConvenio}
      busca={busca}
      onBuscaChange={setBusca}
      ordem={ordem}
      onOrdemChange={setOrdem}
      ordenacoes={ordenacoes}
      onVerFicha={p => abrirFicha(p, false)}
      onEditarFicha={p => abrirFicha(p, true)}
      onNovoPaciente={abrirNovo}
      selectedDate={data}
      onDateChange={setData}
    />
  );
}
