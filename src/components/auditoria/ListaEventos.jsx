import { Fragment, useState } from 'react';
import { rotuloAcao, rotuloEntidade, rotuloOrigem, formatarOcorridoEm } from '../../utils/auditoria';
import { DetalheEvento } from './DetalheEvento';

const TH = { padding: '9px 14px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)', whiteSpace: 'nowrap' };
const TD = { padding: '10px 14px', fontSize: 12, color: 'var(--navy)' };

/** Tabela de eventos; clicar numa linha mostra o antes/depois. */
export function ListaEventos({ eventos, mostrarPaciente = true, vazio = 'Nenhum evento encontrado.' }) {
  const [aberto, setAberto] = useState(null);

  if (!eventos.length)
    return <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-soft)', fontSize: 13 }}>{vazio}</div>;

  const colunas = ['', 'Data / hora', 'Usuário', 'Ação', 'Entidade', ...(mostrarPaciente ? ['Paciente'] : []), 'Origem', 'IP'];
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr style={{ background: 'var(--sky-mist)' }}>{colunas.map((c, i) => <th key={i} style={TH}>{c}</th>)}</tr></thead>
      <tbody>
        {eventos.map(e => {
          const expandido = aberto === e.id;
          return (
            <Fragment key={e.id}>
              <tr onClick={() => setAberto(expandido ? null : e.id)} aria-expanded={expandido}
                  style={{ borderBottom: '1px solid rgba(212,232,242,.5)', cursor: 'pointer', background: expandido ? 'var(--sky-pale)' : undefined }}>
                <td style={{ ...TD, width: 16, color: 'var(--text-soft)' }}>{expandido ? '▾' : '›'}</td>
                <td style={{ ...TD, whiteSpace: 'nowrap' }}>{formatarOcorridoEm(e.ocorridoEm)}</td>
                <td style={TD}>{e.usuarioNome ?? (e.usuarioId ? '(usuário removido)' : '—')}</td>
                <td style={TD}>{rotuloAcao(e.acao)}</td>
                <td style={TD}>{rotuloEntidade(e.entidade)}</td>
                {mostrarPaciente && <td style={TD}>{e.pacienteNome ?? '—'}</td>}
                <td style={TD}>{rotuloOrigem(e.origem)}</td>
                <td style={{ ...TD, fontFamily: 'monospace', fontSize: 11 }}>{e.ip ?? '—'}</td>
              </tr>
              {expandido && (
                <tr><td colSpan={colunas.length} style={{ padding: '10px 14px 14px 34px', background: 'var(--sky-mist)' }}>
                  <DetalheEvento id={e.id} />
                </td></tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
