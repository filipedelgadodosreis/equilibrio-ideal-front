import { useState } from 'react';
import { useAuditoriaPaciente } from '../../hooks/useAuditoria';
import { faixaDaPagina } from '../../utils/filtrosPacientes';
import { ListaEventos } from '../auditoria/ListaEventos';
import { Paginacao } from '../Paginacao';

const TAMANHO = 50;

// Histórico de alterações do paciente (só Admin; a API também exige).
export function AbaHistoricoAlteracoes({ pacienteId }) {
  const [pagina, setPagina] = useState(1);
  const { data, isLoading, isError } = useAuditoriaPaciente(pacienteId, { pagina, tamanhoPagina: TAMANHO });

  return (
    <section className="section" aria-label="Histórico de alterações" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="sec-hd" style={{ padding: '14px 18px 0' }}><span className="sec-title">HISTÓRICO DE ALTERAÇÕES</span></div>
      {isLoading ? <div style={{ padding: 18, fontSize: 12, color: 'var(--text-soft)' }}>Carregando…</div>
        : isError ? <div role="alert" style={{ padding: 18, fontSize: 12, color: '#C53030' }}>Não foi possível carregar o histórico.</div>
        : <>
            <ListaEventos eventos={data?.itens ?? []} mostrarPaciente={false} vazio="Nenhuma alteração registrada." />
            <Paginacao {...faixaDaPagina({ pagina: data?.pagina ?? pagina, tamanhoPagina: data?.tamanhoPagina ?? TAMANHO, total: data?.total ?? 0 })}
                       onAnterior={() => setPagina(p => p - 1)} onProxima={() => setPagina(p => p + 1)} />
          </>}
    </section>
  );
}
