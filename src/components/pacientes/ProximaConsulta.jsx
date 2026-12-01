import { formatarDiaHora, nomeEspecialidade } from '../../utils/consultas';
import { StatusConsulta } from './StatusConsulta';

// Cartão do cabeçalho da ficha. Só leitura: as ações (confirmar, remarcar,
// cancelar) entram no módulo de ciclo de vida da consulta.
export function ProximaConsulta({ consulta }) {
  return (
    <section aria-label="Próxima consulta" style={{
      padding: '8px 14px', background: '#fff', border: '1.5px solid var(--border)', borderRadius: 10,
      minWidth: 220, flexShrink: 0,
    }}>
      <div className="ps-stat-l" style={{ marginTop: 0, marginBottom: 4, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}>
        Próxima consulta
      </div>
      {consulta ? (
        <>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>{formatarDiaHora(consulta.dataHora)}</div>
          <div style={{ fontSize: 11, color: 'var(--text-soft)', margin: '2px 0 6px' }}>
            {nomeEspecialidade(consulta.especialidade)} · {consulta.profissionalNome}
          </div>
          <StatusConsulta status={consulta.status} />
        </>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--text-soft)', fontStyle: 'italic' }}>Nenhuma consulta agendada</div>
      )}
    </section>
  );
}
