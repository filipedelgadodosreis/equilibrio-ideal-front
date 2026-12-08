import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useProfissionais, useDisponibilidade, useCriarAgendamento, useParametrosConsulta } from '../../hooks/useAgenda';
import { useEscalaDoDia } from '../../hooks/useEscala';
import { pacientesApi } from '../../api/pacientes';
import { horaDeIso } from '../../utils/horarios';

const HORARIOS = [];
for (let h = 8; h < 21; h++) {
  HORARIOS.push(`${String(h).padStart(2, '0')}:00`);
  if (h < 20) HORARIOS.push(`${String(h).padStart(2, '0')}:30`);
}

const ESPECIALIDADES = ['Psicologia', 'Nutricao', 'Fonoaudiologia'];
const PASSOS = ['Paciente', 'Consulta', 'Confirmar'];

const SEM_RESULTADO = { query: null, itens: [] };

export function ModalAgendamento({ aberto, onFechar, contextoInicial = null }) {
  const [passo, setPasso]     = useState(1);
  const [paciente, setPaciente] = useState(null);
  const [busca, setBusca]     = useState('');
  const [buscaQuery, setBuscaQuery] = useState('');
  // Resultado guardado junto da busca que o gerou: "buscando" e a lista
  // vazia para busca em branco são derivados, sem setState síncrono em efeito.
  const [buscaResult, setBuscaResult] = useState(SEM_RESULTADO);

  const [esp, setEsp]         = useState('Psicologia');
  const [profId, setProfId]   = useState(null);
  const [data, setData]       = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [horario, setHorario] = useState(null);

  const [toast, setToast]     = useState(null);
  const [erro, setErro]       = useState('');

  const { data: profs = [] }  = useProfissionais(esp);
  // Só quem tem escala na data escolhida. Sem a escala (erro), lista todos.
  const escalaDia             = useEscalaDoDia(data, { enabled: aberto });
  const idsComEscala          = escalaDia.data ? new Set(escalaDia.data.map(e => e.profissionalId)) : null;
  const profsDoDia            = idsComEscala ? profs.filter(p => idsComEscala.has(p.id)) : profs;
  const profSemEscala         = !!profId && !!idsComEscala && !idsComEscala.has(profId);
  const disponibilidade       = useDisponibilidade(profId, new Date(data + 'T12:00:00'), paciente?.id);
  const slots                 = disponibilidade.data;
  // Duração e valor vêm da API (ValoresConsulta, ou 30 min padrão sem valor
  // cadastrado). A API sempre calculou a duração sozinha: o seletor que havia
  // aqui nunca teve efeito.
  const { data: parametros }  = useParametrosConsulta(profId, paciente?.id);
  const duracaoTexto          = parametros ? `${parametros.duracaoMinutos} min` : '—';
  const criar                 = useCriarAgendamento();

  // Com paciente já escolhido (inclusive vindo da ficha) não há o que buscar.
  const temBusca  = buscaQuery.trim() !== '' && !paciente;
  const resultados = temBusca ? buscaResult.itens : [];
  const buscando   = temBusca && buscaResult.query !== buscaQuery;

  // Aplica o contexto inicial (slot clicado ou paciente vindo da ficha) quando
  // ele muda. Ajuste de estado durante o render, não em efeito
  // (react.dev/learn/you-might-not-need-an-effect).
  const [contextoAplicado, setContextoAplicado] = useState(null);
  if (contextoInicial && contextoInicial !== contextoAplicado) {
    setContextoAplicado(contextoInicial);
    if (contextoInicial.profissional) {
      setProfId(contextoInicial.profissional.id);
      setEsp(contextoInicial.profissional.especialidade || 'Psicologia');
    }
    if (contextoInicial.hora)       setHorario(contextoInicial.hora);
    if (contextoInicial.data)       setData(format(contextoInicial.data, 'yyyy-MM-dd'));
    if (contextoInicial.pacienteId) setBusca(contextoInicial.pacienteNome || '');
  }

  // Paciente vindo da ficha: busca a ficha completa, pois o POST precisa do
  // convenioId. Só pula para o passo 2 com a ficha em mãos; se a busca falhar,
  // fica no passo 1 com o nome preenchido para a recepção reselecionar.
  useEffect(() => {
    const id = contextoInicial?.pacienteId;
    if (!id) return;

    let cancelado = false;

    pacientesApi.obter(id)
      .then(res => {
        if (cancelado) return;
        const ficha = res.data;
        if (!ficha?.id) throw new Error('ficha vazia');
        setPaciente(ficha);
        setBusca(ficha.nome || contextoInicial.pacienteNome || '');
        setBuscaResult(SEM_RESULTADO);
        setPasso(2);
      })
      .catch(() => {
        if (cancelado) return;
        setPaciente(null);
        setPasso(1);
      });

    return () => { cancelado = true; };
  }, [contextoInicial]);

  // Debounce da busca de pacientes
  useEffect(() => {
    const t = setTimeout(() => setBuscaQuery(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  useEffect(() => {
    const q = buscaQuery;
    if (!q.trim() || paciente) return;
    // Descarta resposta de busca antiga que chegue depois da nova.
    let cancelado = false;
    pacientesApi.listar({ busca: q })
      .then(res => { if (!cancelado) setBuscaResult({ query: q, itens: res.data ?? [] }); })
      .catch(() => { if (!cancelado) setBuscaResult({ query: q, itens: [] }); });
    return () => { cancelado = true; };
  }, [buscaQuery, paciente]);

  function fechar() {
    setPasso(1);
    setPaciente(null);
    setBusca('');
    setBuscaQuery('');
    setBuscaResult(SEM_RESULTADO);
    setProfId(null);
    setHorario(null);
    setData(format(new Date(), 'yyyy-MM-dd'));
    setErro('');
    onFechar();
  }

  async function confirmar() {
    setErro('');
    try {
      const dataHora = `${data}T${horario}:00`;
      await criar.mutateAsync({
        pacienteId:     paciente.id,
        profissionalId: profId,
        convenioId:     paciente.convenioId || null,
        dataHora,
      });
      setToast('Agendamento criado com sucesso!');
      setTimeout(() => { setToast(null); fechar(); }, 1800);
    } catch (err) {
      setErro(err?.response?.data?.mensagem || 'Erro ao criar agendamento. Tente novamente.');
    }
  }

  // A sala vem da escala: é a do horário escolhido (não se escolhe sala).
  const slotEscolhido = Array.isArray(slots) ? slots.find(sl => horaDeIso(sl.inicio) === horario) : null;
  const semSala       = !!slotEscolhido && !slotEscolhido.salaId;

  function podeProsseguir() {
    if (passo === 1) return !!paciente;
    if (passo === 2) return !!profId && !profSemEscala && !!horario && !!horariosDisponiveis?.includes(horario) && !semSala;
    return true;
  }

  const profSelecionado = profs.find(p => p.id === profId);

  // Slots disponíveis: a API devolve objetos { inicio, fim } em ISO (ver
  // horaDeIso para a convenção de fuso). Entradas ilegíveis viram '' em vez de
  // serem descartadas, para não encolher o array e cair no fallback de
  // length === 0, que liberaria todos os horários.
  // Lista vazia = nenhum horário (antes liberava todos, quando a chamada
  // falhava e o array vinha vazio por engano).
  const horariosDisponiveis = slots
    ? Array.isArray(slots)
      ? slots.map(s => typeof s === 'string' ? s : horaDeIso(s.inicio))
      : []
    : null;
  const mensagemDisponibilidade = disponibilidade.error?.response?.data?.mensagem
    || 'Não foi possível carregar os horários.';

  if (!aberto) return null;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={fechar}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(27,58,92,.45)',
          backdropFilter: 'blur(2px)',
          zIndex: 100,
        }}
      />

      {/* Modal */}
      <div style={{
        position:     'fixed',
        top:          '50%',
        left:         '50%',
        transform:    'translate(-50%, -50%)',
        zIndex:       101,
        background:   '#fff',
        borderRadius: 16,
        boxShadow:    '0 24px 64px rgba(27,58,92,.22)',
        width:        '100%',
        maxWidth:     580,
        maxHeight:    '90vh',
        display:      'flex',
        flexDirection:'column',
        overflow:     'hidden',
      }}>

        {/* Header */}
        <div style={{
          padding:      '20px 24px 16px',
          borderBottom: '1px solid var(--border-sky)',
          flexShrink:   0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 18, color: 'var(--navy)', fontWeight: 700 }}>
              Novo Agendamento
            </span>
            <button onClick={fechar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-soft)', fontSize: 20, lineHeight: 1, padding: 4 }}>
              ×
            </button>
          </div>

          {/* Steps */}
          <div style={{ display: 'flex', gap: 4 }}>
            {PASSOS.map((label, i) => {
              const n       = i + 1;
              const ativo   = passo === n;
              const feito   = passo > n;
              return (
                <div key={label} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{
                    height:     3,
                    borderRadius: 2,
                    background: feito || ativo ? 'var(--navy)' : 'var(--border-sky)',
                    marginBottom: 5,
                    transition: 'background .2s',
                  }} />
                  <span style={{
                    fontSize:   10,
                    fontWeight: ativo ? 700 : 400,
                    color:      feito || ativo ? 'var(--navy)' : 'var(--text-soft)',
                  }}>
                    {feito ? '✓ ' : ''}{label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>

          {/* ── PASSO 1: Busca de Paciente ── */}
          {passo === 1 && (
            <div>
              {contextoInicial?.profissional && contextoInicial?.hora && (
                <div aria-label="Horário escolhido na agenda" style={{ marginBottom: 14, padding: '8px 12px', background: 'var(--sky-pale)', borderRadius: 8, fontSize: 12, color: 'var(--navy)' }}>
                  {[contextoInicial.profissional.nome,
                    contextoInicial.data && format(contextoInicial.data, 'dd/MM/yyyy'),
                    contextoInicial.hora,
                    contextoInicial.sala?.nome].filter(Boolean).join(' · ')}
                </div>
              )}
              <label style={labelStyle}>Buscar paciente</label>
              <input
                autoFocus
                type="text"
                placeholder="Nome ou CPF..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                style={inputStyle}
              />

              {buscando && (
                <p style={{ color: 'var(--text-soft)', fontSize: 12, marginTop: 8 }}>Buscando...</p>
              )}

              {resultados.length > 0 && !paciente && (
                <div style={{ marginTop: 8, border: '1px solid var(--border-sky)', borderRadius: 8, overflow: 'hidden' }}>
                  {resultados.map(p => (
                    <div
                      key={p.id}
                      onClick={() => { setPaciente(p); setBusca(p.nome); setBuscaResult(SEM_RESULTADO); }}
                      style={{
                        padding: '10px 14px',
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border-sky)',
                        transition: 'background .1s',
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'var(--sky-pale)'}
                      onMouseOut={e  => e.currentTarget.style.background = '#fff'}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--navy)' }}>{p.nome}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-soft)', marginTop: 2 }}>
                        {p.cpf} {p.convenioNome ? `· ${p.convenioNome}` : '· Particular'}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {paciente && (
                <div style={{
                  marginTop: 10,
                  padding: '12px 16px',
                  background: 'var(--green-pale)',
                  border: '1.5px solid var(--green-bdr)',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--navy)' }}>{paciente.nome}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-soft)', marginTop: 2 }}>
                      {paciente.cpf} {paciente.convenioNome ? `· ${paciente.convenioNome}` : '· Particular'}
                    </div>
                  </div>
                  <button
                    onClick={() => { setPaciente(null); setBusca(''); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-soft)', fontSize: 16 }}
                  >×</button>
                </div>
              )}

              {buscaQuery && !buscando && resultados.length === 0 && !paciente && (
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <p style={{ fontSize: 12, color: 'var(--text-soft)', marginBottom: 10 }}>
                    Nenhum paciente encontrado.
                  </p>
                  <button style={btnSecundario}>+ Cadastrar novo paciente</button>
                </div>
              )}
            </div>
          )}

          {/* ── PASSO 2: Dados da Consulta ── */}
          {passo === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={labelStyle}>Especialidade</label>
                <select
                  value={esp}
                  onChange={e => { setEsp(e.target.value); setProfId(null); setHorario(null); }}
                  style={inputStyle}
                >
                  {ESPECIALIDADES.map(e => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </div>


              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label htmlFor="modal-data" style={labelStyle}>Data</label>
                  <input
                    id="modal-data"
                    type="date"
                    value={data}
                    onChange={e => { setData(e.target.value); setHorario(null); }}
                    style={inputStyle}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Duração</label>
                  <div aria-label="Duração" style={{ ...inputStyle, background: 'var(--sky-mist)', display: 'flex', alignItems: 'center' }}>
                    {duracaoTexto}
                    {parametros?.duracaoPadrao && <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--text-soft)' }}>(padrão)</span>}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="modal-profissional" style={labelStyle}>Profissional</label>
                <select
                  id="modal-profissional"
                  value={profId || ''}
                  onChange={e => { setProfId(e.target.value || null); setHorario(null); }}
                  aria-invalid={profSemEscala || undefined}
                  aria-describedby={profSemEscala ? 'modal-profissional-aviso' : undefined}
                  style={{ ...inputStyle, ...(profSemEscala ? { borderColor: '#C53030' } : {}) }}
                >
                  <option value="">{idsComEscala && profsDoDia.length === 0 ? 'Ninguém desta especialidade tem escala neste dia' : 'Selecione...'}</option>
                  {profsDoDia.map(p => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                  {profSemEscala && profSelecionado && (
                    <option value={profSelecionado.id}>{profSelecionado.nome} (sem escala neste dia)</option>
                  )}
                </select>
                {profSemEscala && (
                  <div id="modal-profissional-aviso" role="alert" style={{ marginTop: 4, fontSize: 11, color: '#C53030' }}>
                    {profSelecionado?.nome || 'O profissional'} não tem escala em {format(new Date(data + 'T12:00:00'), 'dd/MM/yyyy')}. Escolha outro profissional ou outra data.
                  </div>
                )}
              </div>

              {profId && !profSemEscala && (
                <div>
                  <label style={labelStyle}>
                    Horário {horariosDisponiveis === null && !disponibilidade.isError ? '(carregando...)' : ''}
                  </label>
                  {disponibilidade.isError && (
                    <div role="alert" style={{ marginBottom: 8, padding: '8px 12px', background: '#FFF5F5', border: '1px solid #FED7D7', borderRadius: 8, color: '#C53030', fontSize: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ flex: 1 }}>{mensagemDisponibilidade}</span>
                      <button type="button" onClick={() => disponibilidade.refetch()}
                              style={{ border: '1px solid #C53030', background: '#fff', color: '#C53030', borderRadius: 6, padding: '3px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                        Tentar de novo
                      </button>
                    </div>
                  )}
                  {horariosDisponiveis?.length === 0 && (
                    <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--text-soft)' }}>Nenhum horário disponível neste dia.</div>
                  )}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, 1fr)',
                    gap: 6,
                    maxHeight: 180,
                    overflowY: 'auto',
                    padding: 2,
                  }}>
                    {HORARIOS.map(h => {
                      const disponivel = !!horariosDisponiveis?.includes(h);
                      const selecionado = horario === h;
                      return (
                        <button
                          key={h}
                          disabled={!disponivel}
                          onClick={() => setHorario(h)}
                          style={{
                            padding:      '6px 4px',
                            borderRadius: 6,
                            border:       selecionado ? '2px solid var(--navy)' : '1.5px solid var(--border-sky)',
                            background:   selecionado ? 'var(--navy)' : disponivel ? '#fff' : 'var(--sky-mist)',
                            color:        selecionado ? '#fff' : disponivel ? 'var(--navy)' : 'var(--text-soft)',
                            cursor:       disponivel ? 'pointer' : 'not-allowed',
                            fontSize:     11,
                            fontWeight:   selecionado ? 700 : 400,
                            opacity:      disponivel ? 1 : 0.5,
                          }}
                        >
                          {h}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {horario && slotEscolhido && (
                semSala
                  ? <div role="alert" style={{ padding: '8px 12px', background: '#FFF5F5', border: '1px solid #FED7D7', borderRadius: 8, color: '#C53030', fontSize: 12 }}>
                      Escala sem sala cadastrada para este horário — ajuste a escala do profissional.
                    </div>
                  : <div style={{ fontSize: 12, color: 'var(--navy)' }}>
                      <span style={labelStyle}>Sala</span> {slotEscolhido.salaNome} <span style={{ color: 'var(--text-soft)', fontSize: 11 }}>(definida na escala)</span>
                    </div>
              )}
            </div>
          )}

          {/* ── PASSO 3: Confirmação ── */}
          {passo === 3 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-soft)', marginBottom: 16 }}>
                Revise os dados antes de confirmar.
              </p>

              <div style={{ background: 'var(--sky-mist)', borderRadius: 10, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <ResumoLinha label="Paciente"      valor={paciente?.nome} />
                <ResumoLinha label="Convênio"      valor={paciente?.convenioNome || 'Particular'} />
                <ResumoLinha label="Especialidade" valor={esp} />
                <ResumoLinha label="Profissional"  valor={profSelecionado?.nome} />
                <ResumoLinha label="Data"          valor={format(new Date(data + 'T12:00:00'), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} />
                <ResumoLinha label="Horário"       valor={horario} />
                <ResumoLinha label="Duração"       valor={duracaoTexto} />
                {parametros?.valorCadastrado && (
                  <ResumoLinha label="Valor" valor={parametros.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} />
                )}
                {slotEscolhido?.salaNome && <ResumoLinha label="Sala" valor={slotEscolhido.salaNome} />}
              </div>

              {parametros && !parametros.valorCadastrado && (
                <div role="note" style={{ marginTop: 12, padding: '10px 14px', background: '#FFFAF0', border: '1px solid #FBD38D', borderRadius: 8, color: '#975A16', fontSize: 13 }}>
                  Valor não cadastrado para este convênio e especialidade.
                </div>
              )}

              {erro && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: '#FFF5F5', border: '1px solid #FED7D7', borderRadius: 8, color: '#C53030', fontSize: 13 }}>
                  {erro}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding:      '14px 24px',
          borderTop:    '1px solid var(--border-sky)',
          display:      'flex',
          justifyContent: 'space-between',
          alignItems:   'center',
          flexShrink:   0,
          background:   '#fff',
        }}>
          <button
            onClick={passo === 1 ? fechar : () => setPasso(p => p - 1)}
            style={btnSecundario}
          >
            {passo === 1 ? 'Cancelar' : '← Voltar'}
          </button>

          {passo < 3 ? (
            <button
              onClick={() => setPasso(p => p + 1)}
              disabled={!podeProsseguir()}
              style={{
                ...btnPrimario,
                opacity: podeProsseguir() ? 1 : 0.5,
                cursor:  podeProsseguir() ? 'pointer' : 'not-allowed',
              }}
            >
              Próximo →
            </button>
          ) : (
            <button
              onClick={confirmar}
              disabled={criar.isPending}
              style={{
                ...btnPrimario,
                background: 'var(--color-success)',
                opacity: criar.isPending ? 0.7 : 1,
              }}
            >
              {criar.isPending ? 'Salvando...' : '✓ Confirmar Agendamento'}
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          position:     'fixed',
          bottom:       32,
          right:        32,
          zIndex:       200,
          background:   'var(--color-success)',
          color:        '#fff',
          padding:      '12px 20px',
          borderRadius: 10,
          fontWeight:   700,
          fontSize:     13,
          boxShadow:    '0 8px 24px rgba(56,161,105,.35)',
        }}>
          ✓ {toast}
        </div>
      )}
    </>
  );
}

function ResumoLinha({ label, valor }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
      <span style={{ color: 'var(--text-soft)' }}>{label}</span>
      <span style={{ fontWeight: 700, color: 'var(--navy)' }}>{valor || '—'}</span>
    </div>
  );
}

const labelStyle = {
  display:       'block',
  fontSize:      11,
  fontWeight:    700,
  letterSpacing: '.08em',
  textTransform: 'uppercase',
  color:         'var(--text-soft)',
  marginBottom:  5,
};

const inputStyle = {
  width:        '100%',
  height:       42,
  padding:      '0 12px',
  border:       '1.5px solid var(--border-sky)',
  borderRadius: 8,
  background:   'var(--sky-mist)',
  fontFamily:   'var(--font-lato)',
  fontSize:     13,
  color:        'var(--text-navy)',
  outline:      'none',
  boxSizing:    'border-box',
};

const btnPrimario = {
  padding:      '9px 20px',
  border:       'none',
  borderRadius: 8,
  background:   'var(--navy)',
  color:        '#fff',
  fontFamily:   'var(--font-lato)',
  fontSize:     13,
  fontWeight:   700,
  cursor:       'pointer',
};

const btnSecundario = {
  padding:      '9px 16px',
  border:       '1.5px solid var(--border-sky)',
  borderRadius: 8,
  background:   '#fff',
  color:        'var(--text-soft)',
  fontFamily:   'var(--font-lato)',
  fontSize:     13,
  fontWeight:   400,
  cursor:       'pointer',
};
