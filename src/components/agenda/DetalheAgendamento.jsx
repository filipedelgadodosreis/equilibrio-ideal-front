import { useState } from 'react';
import { useAgendamento, useAcaoAgendamento } from '../../hooks/useAgenda';
import { dataDeIso, horaDeIso } from '../../utils/horarios';
import { nomeEspecialidade } from '../../utils/consultas';
import { StatusConsulta } from '../pacientes/StatusConsulta';

// Rótulos dos botões. "Corrigir" depende do status atual (Realizado ↔ Falta).
const ROTULOS = {
  Confirmar:           () => 'Confirmar',
  DesfazerConfirmacao: () => 'Desfazer confirmação',
  Realizar:            () => 'Realizada',
  Falta:               () => 'Falta',
  Cancelar:            () => 'Cancelar',
  Corrigir:            st => (st === 'Realizado' ? 'Corrigir para Falta' : 'Corrigir para Realizada'),
  Reabrir:             () => 'Reabrir',
};
// Ações que pedem um formulário antes de enviar.
const COM_FORMULARIO = ['Cancelar', 'Corrigir', 'Reabrir'];

const BOTAO = { padding: '7px 12px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff', fontFamily: 'Lato, sans-serif', fontSize: 12, fontWeight: 700, color: 'var(--navy)', cursor: 'pointer' };
const LINHA = { display: 'flex', gap: 8, fontSize: 12, color: 'var(--navy)', margin: '3px 0' };
const ROTULO = { width: 92, color: 'var(--text-soft)' };

function mensagemDaApi(err) {
  const d = err?.response?.data;
  return (d?.erros && Object.values(d.erros).join(' ')) || d?.mensagem || 'Não foi possível concluir a ação.';
}

/** Detalhe de uma consulta com as ações permitidas agora (vindas da API). */
export function DetalheAgendamento({ id, onFechar }) {
  const { data: ag, isLoading } = useAgendamento(id);
  const executar = useAcaoAgendamento();
  const [formulario, setFormulario] = useState(null);   // 'Cancelar' | 'Corrigir' | 'Reabrir'
  const [canceladoPor, setCanceladoPor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');

  async function agir(acao) {
    if (COM_FORMULARIO.includes(acao) && formulario !== acao) {
      setFormulario(acao); setMotivo(''); setCanceladoPor(''); setErro('');
      return;
    }
    const dados = acao === 'Cancelar' ? { canceladoPor, motivo }
                : COM_FORMULARIO.includes(acao) ? { motivo } : undefined;
    setErro('');
    try {
      await executar.mutateAsync({ id, acao, dados });
      setFormulario(null);
    } catch (err) {
      setErro(mensagemDaApi(err));
    }
  }

  const formularioValido = motivo.trim() !== '' && (formulario !== 'Cancelar' || canceladoPor !== '');

  return (
    <>
      <div onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(27,58,92,.4)', zIndex: 200 }} />
      <div role="dialog" aria-label="Detalhe da consulta" style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: 201, background: '#fff',
        borderRadius: 14, boxShadow: '0 20px 50px rgba(27,58,92,.2)', width: 460, padding: '22px 24px 18px', fontFamily: 'Lato, sans-serif',
      }}>
        {isLoading || !ag ? <div style={{ fontSize: 13, color: 'var(--text-soft)' }}>Carregando consulta…</div> : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: 'var(--navy)', flex: 1 }}>{ag.pacienteNome}</div>
              <StatusConsulta status={ag.status} />
            </div>
            <div style={LINHA}><span style={ROTULO}>Data</span>{dataDeIso(ag.dataHora)} {horaDeIso(ag.dataHora)} · {ag.duracaoMinutos} min</div>
            <div style={LINHA}><span style={ROTULO}>Profissional</span>{ag.profissionalNome} · {nomeEspecialidade(ag.especialidade)}</div>
            <div style={LINHA}><span style={ROTULO}>Convênio</span>{ag.convenioNome || 'Particular'}</div>
            {ag.salaNome && <div style={LINHA}><span style={ROTULO}>Sala</span>{ag.salaNome}</div>}
            {ag.status === 'Cancelado' && ag.canceladoPor && (
              <div style={LINHA}><span style={ROTULO}>Cancelada</span>pelo {ag.canceladoPor === 'Clinica' ? 'clínica' : 'paciente'}</div>
            )}

            {formulario && (
              <div role="group" aria-label={`Formulário: ${formulario}`} style={{ marginTop: 14, padding: 12, background: 'var(--sky-mist)', borderRadius: 8 }}>
                {formulario === 'Cancelar' && (
                  <div role="radiogroup" aria-label="Quem cancelou" style={{ display: 'flex', gap: 14, fontSize: 12, marginBottom: 8 }}>
                    {[['Paciente', 'Pelo paciente'], ['Clinica', 'Pela clínica']].map(([v, r]) => (
                      <label key={v}><input type="radio" name="canceladoPor" value={v} checked={canceladoPor === v} onChange={() => setCanceladoPor(v)} /> {r}</label>
                    ))}
                  </div>
                )}
                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-soft)' }}>
                  Motivo <span style={{ color: '#C53030' }}>*</span>
                  <textarea className="edit-textarea" maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)}
                            style={{ height: 54, resize: 'vertical', marginTop: 4 }} />
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                  <button type="button" style={BOTAO} onClick={() => setFormulario(null)}>Voltar</button>
                  <button type="button" style={{ ...BOTAO, background: 'var(--navy)', color: '#fff', border: 'none', opacity: formularioValido ? 1 : 0.5 }}
                          disabled={!formularioValido || executar.isPending} onClick={() => agir(formulario)}>
                    {ROTULOS[formulario](ag.status)}
                  </button>
                </div>
              </div>
            )}

            {erro && <div role="alert" style={{ marginTop: 10, fontSize: 12, color: '#C53030' }}>{erro}</div>}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16, alignItems: 'center' }}>
              {!formulario && (ag.acoes ?? []).map(acao => (
                <button key={acao} type="button" style={BOTAO} disabled={executar.isPending} onClick={() => agir(acao)}>
                  {ROTULOS[acao]?.(ag.status) ?? acao}
                </button>
              ))}
              {!formulario && (ag.acoes ?? []).length === 0 && (
                <span style={{ fontSize: 11, color: 'var(--text-soft)' }}>Nenhuma ação disponível para esta consulta agora.</span>
              )}
              <div style={{ flex: 1 }} />
              <button type="button" style={BOTAO} onClick={onFechar}>Fechar</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
