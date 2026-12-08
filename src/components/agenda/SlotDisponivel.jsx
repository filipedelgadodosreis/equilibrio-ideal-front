const LISTRAS = 'repeating-linear-gradient(45deg, var(--green-pale), var(--green-pale) 4px, #fff 4px, #fff 8px)';

/**
 * Célula livre da grade (dentro da escala, sem consulta). Botão de verdade,
 * com rótulo. `destaque`: modo "Disponíveis" (listrado, com "+ hora").
 */
export function SlotDisponivel({ hora, rotulo, destaque = false, onClick }) {
  const fundo = destaque ? LISTRAS : 'transparent';
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={onClick}
      style={{
        position:   'absolute',
        inset:      0,
        width:      '100%',
        border:     'none',
        margin:     0,
        background: fundo,
        cursor:     'pointer',
        display:    'flex',
        alignItems: 'center',
        padding:    '0 8px',
        fontFamily: 'var(--font-lato)',
        fontSize:   10,
        color:      'var(--avail-txt)',
        fontWeight: 700,
        transition: 'background .15s',
      }}
      onMouseOver={e => { e.currentTarget.style.background = 'var(--avail)'; }}
      onMouseOut={e => { e.currentTarget.style.background = fundo; }}
    >
      {destaque ? `+ ${hora}` : ''}
    </button>
  );
}
