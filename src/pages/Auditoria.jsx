import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { Paginacao } from '../components/Paginacao';
import { ListaEventos } from '../components/auditoria/ListaEventos';
import { useAuditoria, useUsuariosAuditoria } from '../hooks/useAuditoria';
import { pacientesApi } from '../api/pacientes';
import { ENTIDADES } from '../utils/auditoria';
import { faixaDaPagina } from '../utils/filtrosPacientes';

const TAMANHO = 50;
const SELECT = {
  border: '1.5px solid var(--border)', borderRadius: 7, padding: '3px 8px', fontFamily: 'var(--font-lato)', fontSize: 11,
  background: 'var(--sky-mist)', outline: 'none', color: 'var(--text)', height: 28,
};
const ROTULO = { fontSize: 11, color: 'var(--text-soft)', display: 'flex', alignItems: 'center', gap: 6 };

/** Busca de paciente para o filtro: digita, escolhe na lista. */
function FiltroPaciente({ selecionado, onSelecionar }) {
  const [texto, setTexto] = useState('');
  const [termo, setTermo] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setTermo(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { data: sugestoes = [] } = useQuery({
    queryKey: ['auditoria', 'busca-paciente', termo],
    queryFn:  () => pacientesApi.listar({ busca: termo }),   // formato antigo: lista simples
    select:   res => (res.data ?? []).slice(0, 8),
    enabled:  termo.length >= 2 && !selecionado,
  });

  if (selecionado)
    return (
      <span style={{ ...ROTULO, color: 'var(--navy)', fontWeight: 700 }}>
        Paciente: {selecionado.nome}
        <button type="button" aria-label="Remover filtro de paciente" onClick={() => { onSelecionar(null); setTexto(''); }}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-soft)', fontSize: 14 }}>×</button>
      </span>
    );

  return (
    <label style={{ ...ROTULO, position: 'relative' }}>
      Paciente
      <input type="text" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Nome ou CPF…"
             style={{ ...SELECT, width: 170, background: '#fff' }} />
      {termo.length >= 2 && sugestoes.length > 0 && (
        <ul role="listbox" aria-label="Pacientes encontrados" style={{
          position: 'absolute', top: 30, left: 56, zIndex: 20, margin: 0, padding: 0, listStyle: 'none', minWidth: 220,
          background: '#fff', border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 6px 18px rgba(27,58,92,.12)',
        }}>
          {sugestoes.map(p => (
            <li key={p.id} role="option" aria-selected={false} onClick={() => onSelecionar({ id: p.id, nome: p.nome })}
                style={{ padding: '7px 10px', fontSize: 12, color: 'var(--navy)', cursor: 'pointer' }}>{p.nome}</li>
          ))}
        </ul>
      )}
    </label>
  );
}

export default function Auditoria() {
  const [data, setData]           = useState(new Date());
  const [usuarioId, setUsuarioId] = useState('');
  const [entidade, setEntidade]   = useState('');
  const [paciente, setPaciente]   = useState(null);
  const [de, setDe]               = useState('');
  const [ate, setAte]             = useState('');
  const [pagina, setPagina]       = useState(1);

  const { data: usuarios = [] } = useUsuariosAuditoria();
  const { data: resultado, isLoading, isError, error } = useAuditoria({
    usuarioId:  usuarioId || undefined,
    entidade:   entidade || undefined,
    pacienteId: paciente?.id,
    de:         de || undefined,
    ate:        ate || undefined,
    pagina,
    tamanhoPagina: TAMANHO,
  });

  // Mudar filtro volta para a página 1 (no evento, sem efeito).
  const filtrar = setter => valor => { setter(valor); setPagina(1); };
  const temFiltro = usuarioId || entidade || paciente || de || ate;
  function limpar() { setUsuarioId(''); setEntidade(''); setPaciente(null); setDe(''); setAte(''); setPagina(1); }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--sky-mist)', fontFamily: 'var(--font-lato)' }}>
      <Sidebar selectedDate={data} onDateChange={setData} />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <div style={{ height: 56, background: '#fff', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', padding: '0 24px', flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 18, color: 'var(--navy)', fontWeight: 600 }}>Auditoria</span>
          <span style={{ marginLeft: 12, fontSize: 11, color: 'var(--text-soft)' }}>Quem fez o quê e quando — registros não podem ser alterados</span>
        </div>

        <div role="group" aria-label="Filtros" style={{ background: '#fff', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 14, padding: '8px 24px', flexWrap: 'wrap', flexShrink: 0 }}>
          <label style={ROTULO}>Usuário
            <select value={usuarioId} onChange={e => filtrar(setUsuarioId)(e.target.value)} style={SELECT}>
              <option value="">Todos</option>
              {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </label>
          <label style={ROTULO}>Entidade
            <select value={entidade} onChange={e => filtrar(setEntidade)(e.target.value)} style={SELECT}>
              <option value="">Todas</option>
              {Object.entries(ENTIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <FiltroPaciente selecionado={paciente} onSelecionar={filtrar(setPaciente)} />
          <label style={ROTULO}>De <input type="date" value={de} onChange={e => filtrar(setDe)(e.target.value)} style={SELECT} /></label>
          <label style={ROTULO}>Até <input type="date" value={ate} onChange={e => filtrar(setAte)(e.target.value)} style={SELECT} /></label>
          {temFiltro && <button type="button" onClick={limpar} style={{ ...SELECT, background: '#fff', cursor: 'pointer', fontWeight: 700 }}>Limpar filtros</button>}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', background: '#fff' }}>
          {isLoading ? <div style={{ padding: 24, fontSize: 13, color: 'var(--text-soft)' }}>Carregando eventos…</div>
            : isError ? <div role="alert" style={{ padding: 24, fontSize: 13, color: '#C53030' }}>
                {error?.response?.data?.mensagem || 'Não foi possível carregar a auditoria.'}
              </div>
            : <ListaEventos eventos={resultado?.itens ?? []} />}
        </div>

        <Paginacao {...faixaDaPagina({ pagina: resultado?.pagina ?? pagina, tamanhoPagina: resultado?.tamanhoPagina ?? TAMANHO, total: resultado?.total ?? 0 })}
                   onAnterior={() => setPagina(p => p - 1)} onProxima={() => setPagina(p => p + 1)} />
      </main>
    </div>
  );
}
