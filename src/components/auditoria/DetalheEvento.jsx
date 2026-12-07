import { useEventoAuditoria } from '../../hooks/useAuditoria';
import { camposDoEvento, resumoDetalhes } from '../../utils/auditoria';

const TH = { padding: '6px 10px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1px solid var(--border)' };
const TD = { padding: '6px 10px', fontSize: 12, color: 'var(--navy)', verticalAlign: 'top', wordBreak: 'break-word' };

// Antes e depois de um evento (carregado ao expandir a linha).
export function DetalheEvento({ id }) {
  const { data: evento, isLoading, isError } = useEventoAuditoria(id);

  if (isLoading) return <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Carregando detalhe…</div>;
  if (isError || !evento) return <div role="alert" style={{ fontSize: 12, color: '#C53030' }}>Não foi possível carregar o detalhe.</div>;

  const campos = camposDoEvento(evento.camposAlterados);
  return (
    <div aria-label="Detalhe do evento">
      {evento.detalhes && (
        <div style={{ fontSize: 12, color: 'var(--navy)', marginBottom: campos.length ? 8 : 0 }}>
          {resumoDetalhes(evento.acao, evento.detalhes)}
        </div>
      )}
      {campos.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
          <thead><tr><th style={TH}>Campo</th><th style={TH}>Antes</th><th style={TH}>Depois</th></tr></thead>
          <tbody>
            {campos.map(c => (
              <tr key={c.campo}>
                <td style={{ ...TD, fontWeight: 700 }}>{c.rotulo}</td>
                {c.sensivel
                  ? <td style={{ ...TD, color: 'var(--text-soft)', fontStyle: 'italic' }} colSpan={2}>alterado (valor não registrado)</td>
                  : <><td style={TD}>{c.antes}</td><td style={TD}>{c.depois}</td></>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!evento.detalhes && campos.length === 0 && (
        <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Sem campos registrados.</div>
      )}
    </div>
  );
}
