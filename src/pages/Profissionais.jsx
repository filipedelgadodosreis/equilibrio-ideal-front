import { useState } from 'react';
import { useNavigate, useOutlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/auth';
import { useProfissionaisCadastro } from '../hooks/useProfissionais';
import { nomeEspecialidade } from '../utils/consultas';
import { AVISO_SEM_ESCALA } from '../utils/profissional';

const TH = { padding: '8px 14px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)' };
const TD = { padding: '10px 14px', fontSize: 13, color: 'var(--navy)', borderBottom: '1px solid rgba(212,232,242,.5)' };
const SELO = (cor, fundo) => ({ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10, color: cor, background: fundo, whiteSpace: 'nowrap', marginRight: 4 });

// Layout de /profissionais: a ficha (novo e :id) é rota filha, como em /pacientes.
export default function Profissionais() {
  const { usuario } = useAuth();
  const navigate    = useNavigate();
  const [data, setData] = useState(new Date());
  const ficha = useOutlet({ data, setData });
  const { data: profissionais = [], isLoading } = useProfissionaisCadastro();
  const ehAdmin = usuario?.perfil === 'Admin';

  if (ficha) return ficha;

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--sky-mist)', fontFamily: 'var(--font-lato)' }}>
      <Sidebar selectedDate={data} onDateChange={setData} />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <div style={{ height: 56, background: '#fff', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', padding: '0 24px', gap: 12, flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 18, color: 'var(--navy)', fontWeight: 600 }}>Profissionais</span>
          <span style={{ fontSize: 11, color: 'var(--text-soft)' }}>Dados e escala semanal — a sala de cada faixa define a sala das consultas</span>
          <div style={{ flex: 1 }} />
          {ehAdmin && (
            <button type="button" onClick={() => navigate('/profissionais/novo')}
                    style={{ padding: '7px 13px', border: 'none', borderRadius: 7, background: 'var(--navy)', color: '#fff', fontFamily: 'var(--font-lato)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
              + Novo profissional
            </button>
          )}
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: 24 }}>
          {isLoading ? <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Carregando…</div> : (
            <table aria-label="Lista de profissionais" style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 10, overflow: 'hidden' }}>
              <thead><tr>{['Nome', 'Especialidade', 'Registro', 'Situação'].map(h => <th key={h} style={TH}>{h}</th>)}</tr></thead>
              <tbody>
                {profissionais.length === 0 && <tr><td colSpan={4} style={{ ...TD, color: 'var(--text-soft)', textAlign: 'center' }}>Nenhum profissional cadastrado.</td></tr>}
                {profissionais.map(p => (
                  <tr key={p.id} style={{ opacity: p.ativo ? 1 : 0.6 }}>
                    <td style={TD}>
                      <button type="button" onClick={() => navigate(`/profissionais/${p.id}`)}
                              style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--font-lato)', fontSize: 13, fontWeight: 700, color: 'var(--navy)', textAlign: 'left' }}>
                        {p.nome}
                      </button>
                    </td>
                    <td style={TD}>{nomeEspecialidade(p.especialidade)}</td>
                    <td style={TD}>{p.registroConselho || <span style={{ color: 'var(--text-soft)' }}>—</span>}</td>
                    <td style={TD}>
                      {p.temEscala === false && <span style={SELO('#975A16', '#FEFCBF')} title={AVISO_SEM_ESCALA}>Sem escala</span>}
                      {!p.ativo && <span style={SELO('#742A2A', '#FED7D7')}>Inativo</span>}
                      {p.ativo && p.temEscala !== false && <span style={{ fontSize: 11, color: 'var(--text-soft)' }}>Ativo</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
