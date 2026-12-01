import { useEffect, useState } from 'react';
import { useNavigate, useOutlet } from 'react-router-dom';
import { usePacientesPaginados } from '../hooks/usePacientes';
import { ListaPacientes } from '../components/pacientes/ListaPacientes';
import {
  SITUACAO_PADRAO, CONVENIO_TODOS, ORDEM_PADRAO, ORDENACOES,
  paramsDaLista, opcoesConvenio,
} from '../utils/filtrosPacientes';

const ESPERA_BUSCA_MS = 300;

// Layout de /pacientes: a ficha (/pacientes/novo e /pacientes/:id) é rota
// filha. Filtros, busca, ordem e página ficam aqui, então sobrevivem à ida e
// volta da ficha; o item "Pacientes" do menu sempre cai na lista.
//
// Filtrar, contar, ordenar e paginar é feito pela API; mudar busca ou filtro
// volta para a página 1.
export default function Pacientes() {
  const navigate = useNavigate();
  const [situacao, setSituacao]           = useState(SITUACAO_PADRAO);
  const [convenio, setConvenio]           = useState(CONVENIO_TODOS);
  const [ordem, setOrdem]                 = useState(ORDEM_PADRAO);
  const [pagina, setPagina]               = useState(1);
  const [buscaDigitada, setBuscaDigitada] = useState('');
  const [busca, setBusca]                 = useState('');   // aplicada, após a espera
  const [data, setData]                   = useState(new Date());
  const ficha                             = useOutlet({ data, setData });

  // Debounce: só consulta a API 300 ms depois da última tecla. Voltar à
  // página 1 acontece junto, no mesmo callback (nunca setState síncrono em efeito).
  useEffect(() => {
    if (buscaDigitada === busca) return;
    const t = setTimeout(() => {
      setBusca(buscaDigitada);
      setPagina(1);
    }, ESPERA_BUSCA_MS);
    return () => clearTimeout(t);
  }, [buscaDigitada, busca]);

  const { data: resultado, isLoading } = usePacientesPaginados(
    paramsDaLista({ busca, situacao, convenio, ordem, pagina }),
  );

  function mudarSituacao(s) { setSituacao(s); setPagina(1); }
  function mudarConvenio(c) { setConvenio(c); setPagina(1); }
  function mudarOrdem(o)    { setOrdem(o);    setPagina(1); }

  function abrirFicha(p, editando = false) {
    navigate(`/pacientes/${p.id}`, editando ? { state: { editar: true } } : undefined);
  }
  function abrirNovo() { navigate('/pacientes/novo'); }

  if (ficha) return ficha;

  return (
    <ListaPacientes
      pacientes={resultado?.itens ?? []}
      isLoading={isLoading}
      situacao={situacao}
      onSituacaoChange={mudarSituacao}
      contagensSituacao={resultado?.contagens?.situacao ?? {}}
      convenio={convenio}
      onConvenioChange={mudarConvenio}
      opcoesConvenio={opcoesConvenio(resultado?.contagens, situacao)}
      busca={buscaDigitada}
      onBuscaChange={setBuscaDigitada}
      ordem={ordem}
      onOrdemChange={mudarOrdem}
      ordenacoes={ORDENACOES}
      pagina={resultado?.pagina ?? pagina}
      tamanhoPagina={resultado?.tamanhoPagina}
      total={resultado?.total ?? 0}
      onPaginaChange={setPagina}
      onVerFicha={p => abrirFicha(p, false)}
      onEditarFicha={p => abrirFicha(p, true)}
      onNovoPaciente={abrirNovo}
      selectedDate={data}
      onDateChange={setData}
    />
  );
}
