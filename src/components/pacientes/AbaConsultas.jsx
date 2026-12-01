import { useState } from 'react';
import {
  FILTROS_ANTERIORES, separarConsultas, filtrarAnteriores, contarPorFiltro,
  agoraParedeIso, nomeEspecialidade,
} from '../../utils/consultas';
import { dataDeIso, horaDeIso } from '../../utils/horarios';
import { StatusConsulta } from './StatusConsulta';

const TH = { padding: '9px 14px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)', whiteSpace: 'nowrap' };
const TD = { padding: '10px 14px', fontSize: 12, color: 'var(--navy)' };

function Tabela({ consultas, vazio }) {
  if (consultas.length === 0)
    return <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-soft)', fontSize: 13 }}>{vazio}</div>;
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr style={{ background: 'var(--sky-mist)' }}>
          {['Data', 'Especialidade', 'Profissional', 'Convênio', 'Status'].map(h => <th key={h} style={TH}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {consultas.map(h => (
          <tr key={h.agendamentoId} style={{ borderBottom: '1px solid rgba(212,232,242,.5)' }}>
            {/* Hora de parede lida do texto: new Date() adiantaria 3h. */}
            <td style={{ ...TD, whiteSpace: 'nowrap' }}>{dataDeIso(h.dataHora)} {horaDeIso(h.dataHora)}</td>
            <td style={TD}>{nomeEspecialidade(h.especialidade)}</td>
            <td style={TD}>{h.profissionalNome}</td>
            <td style={TD}>{h.convenioNome || 'Particular'}</td>
            <td style={{ padding: '10px 14px' }}><StatusConsulta status={h.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Aba "Consultas": Próximas e Anteriores (com filtros). Só leitura.
// "Acompanhamentos" entra quando existir a entidade de série.
export function AbaConsultas({ historico, agora = agoraParedeIso() }) {
  const [filtro, setFiltro] = useState('todas');
  const { proximas, anteriores } = separarConsultas(historico, agora);
  const contagens = contarPorFiltro(anteriores);

  return (
    <>
      <section className="section" aria-label="Próximas consultas">
        <div className="sec-hd"><span className="sec-title">PRÓXIMAS</span></div>
        <Tabela consultas={proximas} vazio="Nenhuma consulta futura." />
      </section>

      <section className="section" aria-label="Consultas anteriores">
        <div className="sec-hd">
          <span className="sec-title">ANTERIORES</span>
          <div role="group" aria-label="Filtrar consultas anteriores" style={{ display: 'flex', gap: 6 }}>
            {FILTROS_ANTERIORES.map(f => (
              <button key={f.key} type="button" aria-pressed={filtro === f.key} onClick={() => setFiltro(f.key)}
                      style={{
                        padding: '3px 11px', borderRadius: 18, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                        border: `1.5px solid ${filtro === f.key ? 'var(--navy)' : 'var(--border)'}`,
                        background: filtro === f.key ? 'var(--navy)' : '#fff',
                        color: filtro === f.key ? '#fff' : 'var(--text-soft)', fontFamily: 'Lato, sans-serif',
                      }}>
                {f.label} ({contagens[f.key]})
              </button>
            ))}
          </div>
        </div>
        <Tabela consultas={filtrarAnteriores(anteriores, filtro)} vazio="Nenhuma consulta registrada." />
      </section>
    </>
  );
}
