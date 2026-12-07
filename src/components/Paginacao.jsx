// Navegação Anterior/Próxima com "x–y de N" (lista de pacientes, auditoria).
const ESTILO_BOTAO_PAGINA = {
  padding: '5px 12px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff',
  fontFamily: 'var(--font-lato)', fontSize: 11, fontWeight: 700, color: 'var(--navy)', cursor: 'pointer',
};

export function Paginacao({ inicio, fim, total, temAnterior, temProxima, onAnterior, onProxima }) {
  const estilo = ativo => ({ ...ESTILO_BOTAO_PAGINA, opacity: ativo ? 1 : 0.4, cursor: ativo ? 'pointer' : 'default' });
  return (
    <nav aria-label="Paginação" style={{
      height: 44, background: '#fff', borderTop: '1px solid var(--border)', flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, padding: '0 24px',
    }}>
      <span style={{ fontSize: 11, color: 'var(--text-soft)' }}>
        {total === 0 ? '0 de 0' : `${inicio}–${fim} de ${total}`}
      </span>
      <button type="button" onClick={onAnterior} disabled={!temAnterior} style={estilo(temAnterior)}>‹ Anterior</button>
      <button type="button" onClick={onProxima}  disabled={!temProxima}  style={estilo(temProxima)}>Próxima ›</button>
    </nav>
  );
}
