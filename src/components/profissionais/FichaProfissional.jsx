import { useState } from 'react';
import Sidebar from '../Sidebar';
import { useAuth } from '../../context/auth';
import { useSalas } from '../../hooks/useAgenda';
import { useProfissional, useSalvarProfissional } from '../../hooks/useProfissionais';
import { mascaraCPF, mascaraTelefone } from '../../utils/paciente';
import { nomeEspecialidade } from '../../utils/consultas';
import {
  ESPECIALIDADES_PROF, FORM_PROFISSIONAL_VAZIO, AVISO_SEM_ESCALA,
  validarProfissional, montarPayloadProfissional, formDoProfissional,
} from '../../utils/profissional';
import { EscalaProfissional } from './EscalaProfissional';

const CAMPO = { width: '100%', boxSizing: 'border-box', border: '1.5px solid var(--border)', borderRadius: 7, padding: '6px 9px', fontFamily: 'var(--font-lato)', fontSize: 13, background: '#fff', height: 34 };
const ROTULO = { display: 'block', fontSize: 10, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--text-soft)', marginBottom: 4 };
const BOTAO = { padding: '7px 14px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff', fontSize: 12, fontWeight: 700, color: 'var(--navy)', cursor: 'pointer', fontFamily: 'var(--font-lato)' };
const SELO = (cor, fundo) => ({ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10, color: cor, background: fundo, whiteSpace: 'nowrap' });

function Campo({ id, rotulo, obrigatorio, erro, children }) {
  return (
    <div>
      <label htmlFor={id} style={ROTULO}>{rotulo}{obrigatorio && <span style={{ color: '#C53030' }}> *</span>}</label>
      {children}
      {erro && <div id={`${id}-erro`} style={{ marginTop: 3, fontSize: 11, color: '#C53030' }}>{erro}</div>}
    </div>
  );
}

function Valor({ rotulo, children }) {
  return (
    <div>
      <div style={ROTULO}>{rotulo}</div>
      <div style={{ fontSize: 13, color: 'var(--navy)' }}>{children || <span style={{ color: 'var(--text-soft)' }}>—</span>}</div>
    </div>
  );
}

/**
 * Ficha do profissional, no padrão da ficha do paciente: abas Dados e Escala.
 * Admin cria e edita; Recepção só consulta. Criar leva direto à aba Escala.
 */
export function FichaProfissional({ profissionalId, isNovo, abaInicial = 'dados', mensagemInicial, onVoltar, onCriado, selectedDate, onDateChange }) {
  const { usuario } = useAuth();
  const ehAdmin = usuario?.perfil === 'Admin';
  const { data: prof, isLoading, isError } = useProfissional(isNovo ? null : profissionalId);
  const { data: salas = [] } = useSalas();
  const salvar = useSalvarProfissional(isNovo ? null : profissionalId);

  const [aba, setAba]           = useState(isNovo ? 'dados' : abaInicial);
  const [editando, setEditando] = useState(isNovo);
  const [form, setForm]         = useState(FORM_PROFISSIONAL_VAZIO);
  const [erros, setErros]       = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [mensagem, setMensagem] = useState(mensagemInicial ?? '');

  if (isNovo && !ehAdmin) {
    return <Casca selectedDate={selectedDate} onDateChange={onDateChange}><div style={{ padding: 24, fontSize: 13 }}>Apenas o Admin cadastra profissionais. <button type="button" style={BOTAO} onClick={onVoltar}>← Voltar</button></div></Casca>;
  }
  if (!isNovo && (isLoading || isError || !prof)) {
    return <Casca selectedDate={selectedDate} onDateChange={onDateChange}><div style={{ padding: 24, fontSize: 13, color: 'var(--text-soft)' }}>{isLoading ? 'Carregando…' : 'Profissional não encontrado.'}</div></Casca>;
  }

  const muda = (campo, valor) => { setForm(f => ({ ...f, [campo]: valor })); setErros(e => ({ ...e, [campo]: undefined })); };

  function editar() {
    setForm(formDoProfissional(prof));
    setErros({}); setErroGeral(''); setMensagem('');
    setEditando(true);
  }

  async function gravar() {
    const e = validarProfissional(form);
    setErros(e); setErroGeral('');
    if (Object.keys(e).length) return;
    try {
      const res = await salvar.mutateAsync(montarPayloadProfissional(form, prof));
      if (isNovo) { onCriado(res.data); return; }
      setEditando(false);
      setMensagem('Dados salvos.');
    } catch (err) {
      const d = err?.response?.data;
      if (d?.erros) setErros(d.erros);
      setErroGeral(d?.mensagem || 'Não foi possível salvar o profissional.');
    }
  }

  const esp = ESPECIALIDADES_PROF.find(x => x.value === (editando ? form.especialidade : prof?.especialidade));
  const titulo = isNovo ? (form.nome || 'Novo profissional') : prof.nome;
  const semEscala = !isNovo && prof.temEscala === false;

  const input = (campo, extra = {}) => ({
    id: `prof-${campo}`, value: form[campo] ?? '', style: { ...CAMPO, ...(erros[campo] ? { borderColor: '#FC8181' } : {}) },
    'aria-invalid': erros[campo] ? true : undefined, 'aria-describedby': erros[campo] ? `prof-${campo}-erro` : undefined,
    onChange: e => muda(campo, e.target.value), ...extra,
  });

  return (
    <Casca selectedDate={selectedDate} onDateChange={onDateChange}>
      <div style={{ background: '#fff', borderBottom: '1px solid var(--border)', padding: '12px 24px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" style={BOTAO} onClick={onVoltar}>← Voltar</button>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 19, color: 'var(--navy)', fontWeight: 600 }}>{titulo}</h1>
          {!isNovo && <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>{nomeEspecialidade(prof.especialidade)}{prof.registroConselho ? ` · ${prof.registroConselho}` : ''}</span>}
          {!isNovo && !prof.ativo && <span style={SELO('#742A2A', '#FED7D7')}>Inativo</span>}
          {semEscala && <span style={SELO('#975A16', '#FEFCBF')}>Sem escala</span>}
        </div>
        {semEscala && (
          <div role="status" style={{ marginTop: 10, padding: '7px 12px', background: '#FFFBEB', border: '1px solid #F6E05E', borderRadius: 8, fontSize: 12, color: '#744210' }}>
            {AVISO_SEM_ESCALA}{ehAdmin && aba !== 'escala' && <> <button type="button" onClick={() => setAba('escala')} style={{ border: 'none', background: 'none', padding: 0, color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: 12 }}>Cadastrar escala</button></>}
          </div>
        )}
        {mensagem && <div role="status" aria-label="Mensagem" style={{ marginTop: 10, fontSize: 12, color: '#276749', fontWeight: 700 }}>✓ {mensagem}</div>}
        <div role="tablist" aria-label="Seções do profissional" style={{ display: 'flex', gap: 4, marginTop: 12 }}>
          {[['dados', 'Dados'], ['escala', 'Escala']].map(([k, rotulo]) => (
            <button key={k} type="button" role="tab" aria-selected={aba === k} disabled={k === 'escala' && isNovo}
                    title={k === 'escala' && isNovo ? 'Salve os dados para cadastrar a escala' : undefined}
                    onClick={() => setAba(k)}
                    style={{ padding: '8px 16px', border: 'none', borderBottom: `2.5px solid ${aba === k ? 'var(--navy)' : 'transparent'}`, background: 'none',
                             fontFamily: 'var(--font-lato)', fontSize: 12, fontWeight: 700, color: aba === k ? 'var(--navy)' : 'var(--text-soft)',
                             cursor: k === 'escala' && isNovo ? 'not-allowed' : 'pointer', opacity: k === 'escala' && isNovo ? 0.5 : 1 }}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        {aba === 'dados' && (
          <section role="tabpanel" aria-label="Dados" style={{ maxWidth: 760, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: 20 }}>
            {editando ? (
              <div role="group" aria-label={isNovo ? 'Novo profissional' : 'Editar dados'} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <Campo id="prof-nome" rotulo="Nome completo" obrigatorio erro={erros.nome}><input {...input('nome')} /></Campo>
                <Campo id="prof-especialidade" rotulo="Especialidade" obrigatorio erro={erros.especialidade}>
                  <select {...input('especialidade')}>
                    <option value="">Selecione...</option>
                    {ESPECIALIDADES_PROF.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                  </select>
                </Campo>
                <Campo id="prof-cpf" rotulo="CPF" obrigatorio erro={erros.cpf}>
                  <input {...input('cpf', { value: mascaraCPF(form.cpf), onChange: e => muda('cpf', mascaraCPF(e.target.value)), placeholder: '000.000.000-00' })} />
                </Campo>
                <Campo id="prof-registroConselho" rotulo={`Registro no conselho${esp ? ` (${esp.conselho})` : ' (CRP/CRFa/CRN)'}`} obrigatorio erro={erros.registroConselho}>
                  <input {...input('registroConselho', { placeholder: esp?.exemplo ?? 'CRP / CRFa / CRN' })} />
                </Campo>
                <Campo id="prof-whatsapp" rotulo="Telefone / WhatsApp" erro={erros.whatsapp}>
                  <input {...input('whatsapp', { value: mascaraTelefone(form.whatsapp), onChange: e => muda('whatsapp', mascaraTelefone(e.target.value)), placeholder: '(11) 98888-7777' })} />
                </Campo>
                <Campo id="prof-email" rotulo="E-mail" erro={erros.email}><input {...input('email', { type: 'email' })} /></Campo>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--navy)' }}>
                  <input type="checkbox" checked={!!form.ativo} onChange={e => muda('ativo', e.target.checked)} /> Ativo
                </label>
                {erroGeral && <div role="alert" style={{ gridColumn: '1 / -1', fontSize: 12, color: '#C53030' }}>{erroGeral}</div>}
                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" style={BOTAO} onClick={isNovo ? onVoltar : () => { setEditando(false); setErros({}); setErroGeral(''); }}>Cancelar</button>
                  <button type="button" disabled={salvar.isPending} onClick={gravar}
                          style={{ ...BOTAO, background: 'var(--navy)', color: '#fff', border: 'none' }}>
                    {salvar.isPending ? 'Salvando…' : isNovo ? 'Salvar e cadastrar escala' : 'Salvar dados'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                  <Valor rotulo="Nome completo">{prof.nome}</Valor>
                  <Valor rotulo="Especialidade">{nomeEspecialidade(prof.especialidade)}</Valor>
                  <Valor rotulo="CPF">{prof.cpf && mascaraCPF(prof.cpf)}</Valor>
                  <Valor rotulo="Registro no conselho">{prof.registroConselho}</Valor>
                  <Valor rotulo="Telefone / WhatsApp">{(prof.whatsapp || prof.telefone) && mascaraTelefone(prof.whatsapp || prof.telefone)}</Valor>
                  <Valor rotulo="E-mail">{prof.email}</Valor>
                  <Valor rotulo="Situação">{prof.ativo ? 'Ativo' : 'Inativo'}</Valor>
                </div>
                {ehAdmin && <div style={{ marginTop: 18 }}><button type="button" style={BOTAO} onClick={editar}>Editar dados</button></div>}
              </>
            )}
          </section>
        )}

        {aba === 'escala' && !isNovo && (
          <div role="tabpanel" aria-label="Escala" style={{ maxWidth: 900 }}>
            <EscalaProfissional profissional={prof} podeEditar={ehAdmin} salas={salas} />
          </div>
        )}
      </div>
    </Casca>
  );
}

function Casca({ selectedDate, onDateChange, children }) {
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--sky-mist)', fontFamily: 'var(--font-lato)' }}>
      <Sidebar selectedDate={selectedDate} onDateChange={onDateChange} />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>{children}</main>
    </div>
  );
}
