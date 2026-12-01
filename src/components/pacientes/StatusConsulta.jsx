// Selo de status da consulta, nas cores do protótipo (.hist-status).
const CORES = {
  Realizado:  { bg: 'var(--green-pale)', color: '#1A6A42',        border: 'var(--green-bdr)' },
  Cancelado:  { bg: '#FFF5F5',           color: '#C53030',        border: '#FED7D7' },
  Agendado:   { bg: 'var(--sky-pale)',   color: '#1E6FA3',        border: 'var(--sky-light)' },
  Confirmado: { bg: 'var(--sky-pale)',   color: '#1E6FA3',        border: 'var(--sky-light)' },
  Falta:      { bg: 'var(--fono-bg)',    color: 'var(--fono-txt)', border: 'var(--fono)' },
};

export function StatusConsulta({ status }) {
  const c = CORES[status] ?? CORES.Agendado;
  return (
    <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap',
                   background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>
      {status}
    </span>
  );
}
