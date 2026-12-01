// Etiquetas de convênio e de situação do paciente — usadas na lista e na
// ficha, para as duas não divergirem. Cores e medidas do protótipo
// cadastro-pacientes.html (branch main): .tag, .tag.conv, .tag.part,
// .tag.active, .tag.inactive.

import { formatarDataCalendario } from '../../utils/paciente';

const BASE = {
  display: 'inline-block', padding: '2px 9px', borderRadius: 8,
  fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap',
};

const CORES = {
  particular: { background: '#F2EFFA',          color: '#6B52A8', border: '1px solid #C5B8E8' },
  convenio:   { background: 'var(--sky-pale)',   color: '#1E6FA3', border: '1px solid var(--sky-light)' },
  ativo:      { background: 'var(--green-pale)', color: '#1A6A42', border: '1px solid var(--green-bdr)' },
  inativo:    { background: '#F5F5F5',           color: '#999',    border: '1px solid #DDD' },
};

/**
 * Particular (lilás) x demais convênios (azul). `ehParticular` vem do flag da
 * API (convenioEhParticular na lista, ehParticular de GET /convenios), nunca
 * do nome — todo paciente tem convênio, e o Particular é um deles.
 */
export function EtiquetaConvenio({ nome, ehParticular }) {
  return (
    <span data-etiqueta={ehParticular ? 'particular' : 'convenio'}
          style={{ ...BASE, ...(ehParticular ? CORES.particular : CORES.convenio) }}>
      {ehParticular ? 'Particular' : (nome || 'Convênio')}
    </span>
  );
}

/**
 * Inativo pode trazer motivo e data (ficha): "⊘ Inativo · Alta · 23/11/2026",
 * com a descrição livre no tooltip. Sem motivo (inativados antes disso ou
 * na lista), só "⊘ Inativo".
 */
export function EtiquetaStatus({ ativo, motivo, data, observacao }) {
  const detalhes = ativo ? [] : [motivo, data && formatarDataCalendario(data)].filter(Boolean);
  return (
    <span data-etiqueta={ativo ? 'ativo' : 'inativo'}
          title={!ativo && observacao ? observacao : undefined}
          style={{ ...BASE, ...(ativo ? CORES.ativo : CORES.inativo) }}>
      {ativo ? '● Ativo' : ['⊘ Inativo', ...detalhes].join(' · ')}
    </span>
  );
}
