import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/auth';
import { useProfissionais, useSalas } from '../hooks/useAgenda';
import { useEscala, useDivergenciasEscala, useSalvarFaixa } from '../hooks/useEscala';
import { dataDeIso, horaDeIso } from '../utils/horarios';
import { nomeEspecialidade } from '../utils/consultas';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];   // semana começando na segunda
const FAIXA_VAZIA = { diaSemana: '1', horaInicio: '', horaFim: '', salaId: '' };

const CAMPO = { border: '1.5px solid var(--border)', borderRadius: 7, padding: '4px 8px', fontFamily: 'var(--font-lato)', fontSize: 12, background: '#fff', height: 30 };
const BOTAO = { padding: '5px 11px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff', fontSize: 11, fontWeight: 700, color: 'var(--navy)', cursor: 'pointer', fontFamily: 'var(--font-lato)' };
const TH = { padding: '8px 12px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)' };
const TD = { padding: '8px 12px', fontSize: 12, color: 'var(--navy)', borderBottom: '1px solid rgba(212,232,242,.5)' };

function mensagemDaApi(err) {
  const d = err?.response?.data;
  return (d?.erros && Object.values(d.erros).join(' ')) || d?.mensagem || 'Não foi possível salvar a faixa.';
}

/** Consultas futuras cuja sala diverge da escala — a recepção revisa (nada é mudado automaticamente). */
function ConsultasARevisar({ consultas }) {
  if (!consultas?.length) return null;
  return (
    <section aria-label="Consultas a revisar" style={{ marginTop: 16, padding: 12, background: '#FFFAF0', border: '1px solid #FBD38D', borderRadius: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#975A16', marginBottom: 6 }}>
        {consultas.length} consulta(s) futura(s) com sala diferente da escala — revise (cancelar ou remarcar):
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: 'var(--navy)' }}>
        {consultas.map(c => (
          <li key={c.agendamentoId}>
            {dataDeIso(c.dataHora)} {horaDeIso(c.dataHora)} · {c.pacienteNome} · {c.motivo}
            {c.salaAtualNome || c.salaEscalaNome ? ` (atual: ${c.salaAtualNome ?? '—'}; escala: ${c.salaEscalaNome ?? '—'})` : ''}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EscalaDoProfissional({ profissional, podeEditar, salas }) {
  const { data: faixas = [], isLoading } = useEscala(profissional.id);
  const { data: divergencias = [] }      = useDivergenciasEscala(profissional.id);
  const salvar = useSalvarFaixa(profissional.id);

  const [form, setForm]         = useState(null);   // { faixaId?, ...FAIXA_VAZIA }
  const [erro, setErro]         = useState('');
  const [afetadas, setAfetadas] = useState(null);

  function abrir(faixa) {
    setErro('');
    setForm(faixa
      ? { faixaId: faixa.id, diaSemana: String(faixa.diaSemana), horaInicio: faixa.horaInicio, horaFim: faixa.horaFim, salaId: faixa.salaId ?? '' }
      : { ...FAIXA_VAZIA });
  }

  async function enviar(acao, faixaId, faixa) {
    setErro('');
    try {
      const res = await salvar.mutateAsync({ acao, faixaId, faixa });
      setAfetadas(res.data?.consultasAfetadas ?? []);
      setForm(null);
    } catch (err) {
      setErro(mensagemDaApi(err));
    }
  }

  function gravar() {
    const faixa = { diaSemana: Number(form.diaSemana), horaInicio: form.horaInicio, horaFim: form.horaFim, salaId: form.salaId || null };
    enviar(form.faixaId ? 'atualizar' : 'criar', form.faixaId, faixa);
  }

  const ordenadas = [...faixas].sort((a, b) =>
    ORDEM_DIAS.indexOf(a.diaSemana) - ORDEM_DIAS.indexOf(b.diaSemana) || a.horaInicio.localeCompare(b.horaInicio));
  const valido = form && form.horaInicio && form.horaFim && form.salaId;

  return (
    <section aria-label={`Escala de ${profissional.nome}`}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 17, color: 'var(--navy)' }}>{profissional.nome}</div>
          <div style={{ fontSize: 11, color: 'var(--text-soft)' }}>{nomeEspecialidade(profissional.especialidade)} · escala semanal</div>
        </div>
        {podeEditar && !form && <button type="button" style={BOTAO} onClick={() => abrir(null)}>+ Nova faixa</button>}
      </div>

      {isLoading ? <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Carregando escala…</div> : (
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
          <thead><tr>{['Dia', 'Início', 'Fim', 'Sala', ''].map((h, i) => <th key={i} style={TH}>{h}</th>)}</tr></thead>
          <tbody>
            {ordenadas.length === 0 && (
              <tr><td colSpan={5} style={{ ...TD, color: 'var(--text-soft)', textAlign: 'center' }}>Sem faixas cadastradas.</td></tr>
            )}
            {ordenadas.map(f => (
              <tr key={f.id}>
                <td style={TD}>{DIAS[f.diaSemana]}</td>
                <td style={TD}>{f.horaInicio}</td>
                <td style={TD}>{f.horaFim}</td>
                <td style={TD}>
                  {f.salaNome ?? <span style={{ color: '#C53030', fontWeight: 700 }}>Sem sala — agendamento bloqueado</span>}
                </td>
                <td style={{ ...TD, whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {podeEditar && <>
                    <button type="button" style={BOTAO} aria-label={`Editar ${DIAS[f.diaSemana]} ${f.horaInicio}`} onClick={() => abrir(f)}>Editar</button>{' '}
                    <button type="button" style={{ ...BOTAO, color: '#C53030' }} aria-label={`Excluir ${DIAS[f.diaSemana]} ${f.horaInicio}`}
                            onClick={() => enviar('excluir', f.id)}>Excluir</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {form && (
        <div role="group" aria-label={form.faixaId ? 'Editar faixa' : 'Nova faixa'}
             style={{ marginTop: 12, padding: 12, background: 'var(--sky-mist)', borderRadius: 8, display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label style={{ fontSize: 11, color: 'var(--text-soft)' }}>Dia<br />
            <select style={CAMPO} value={form.diaSemana} onChange={e => setForm(f => ({ ...f, diaSemana: e.target.value }))}>
              {ORDEM_DIAS.map(d => <option key={d} value={d}>{DIAS[d]}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 11, color: 'var(--text-soft)' }}>Início<br />
            <input type="time" style={CAMPO} value={form.horaInicio} onChange={e => setForm(f => ({ ...f, horaInicio: e.target.value }))} />
          </label>
          <label style={{ fontSize: 11, color: 'var(--text-soft)' }}>Fim<br />
            <input type="time" style={CAMPO} value={form.horaFim} onChange={e => setForm(f => ({ ...f, horaFim: e.target.value }))} />
          </label>
          <label style={{ fontSize: 11, color: 'var(--text-soft)' }}>Sala <span style={{ color: '#C53030' }}>*</span><br />
            <select style={CAMPO} value={form.salaId} onChange={e => setForm(f => ({ ...f, salaId: e.target.value }))}>
              <option value="">Selecione...</option>
              {salas.filter(s => s.ativa !== false).map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
          <div style={{ flex: 1 }} />
          <button type="button" style={BOTAO} onClick={() => { setForm(null); setErro(''); }}>Cancelar</button>
          <button type="button" style={{ ...BOTAO, background: 'var(--navy)', color: '#fff', border: 'none', opacity: valido ? 1 : 0.5 }}
                  disabled={!valido || salvar.isPending} onClick={gravar}>Salvar faixa</button>
        </div>
      )}

      {erro && <div role="alert" style={{ marginTop: 10, fontSize: 12, color: '#C53030' }}>{erro}</div>}

      <ConsultasARevisar consultas={afetadas ?? divergencias} />
    </section>
  );
}

export default function Profissionais() {
  const { usuario } = useAuth();
  const [data, setData]           = useState(new Date());
  const [selecionado, setSelecionado] = useState(null);
  const { data: profissionais = [], isLoading } = useProfissionais(null);
  const { data: salas = [] } = useSalas();
  const podeEditar = usuario?.perfil === 'Admin';

  const atual = profissionais.find(p => p.id === selecionado);

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--sky-mist)', fontFamily: 'var(--font-lato)' }}>
      <Sidebar selectedDate={data} onDateChange={setData} />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <div style={{ height: 56, background: '#fff', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', padding: '0 24px', flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 18, color: 'var(--navy)', fontWeight: 600 }}>Profissionais</span>
          <span style={{ marginLeft: 12, fontSize: 11, color: 'var(--text-soft)' }}>
            Escala semanal — a sala de cada faixa define a sala das consultas{podeEditar ? '' : ' (somente leitura)'}
          </span>
        </div>
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          <nav aria-label="Lista de profissionais" style={{ width: 260, overflowY: 'auto', background: '#fff', borderRight: '1px solid var(--border)' }}>
            {isLoading && <div style={{ padding: 16, fontSize: 12, color: 'var(--text-soft)' }}>Carregando…</div>}
            {profissionais.map(p => (
              <button key={p.id} type="button" aria-pressed={p.id === selecionado} onClick={() => setSelecionado(p.id)}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 16px', border: 'none', borderBottom: '1px solid rgba(212,232,242,.5)',
                               background: p.id === selecionado ? 'var(--sky-pale)' : '#fff', cursor: 'pointer', fontFamily: 'var(--font-lato)' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>{p.nome}</div>
                <div style={{ fontSize: 11, color: 'var(--text-soft)' }}>{nomeEspecialidade(p.especialidade)}</div>
              </button>
            ))}
          </nav>
          <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
            {atual
              ? <EscalaDoProfissional key={atual.id} profissional={atual} podeEditar={podeEditar} salas={salas} />
              : <div style={{ fontSize: 13, color: 'var(--text-soft)' }}>Escolha um profissional para ver a escala.</div>}
          </div>
        </div>
      </main>
    </div>
  );
}
