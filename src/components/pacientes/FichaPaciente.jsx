import { useState, useEffect, useRef, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import Sidebar from '../Sidebar';
import {
  usePaciente, useHistoricoPaciente,
  useAtualizarPaciente, useAlterarStatusPaciente,
  useCriarPaciente, useConvenios,
} from '../../hooks/usePacientes';
import {
  ABAS, PARENTESCOS, FORM_VAZIO, MOTIVOS_INATIVACAO, cpfOpcional,
  digitos, mascaraCPF, mascaraTelefone,
  validarPaciente, primeiraAbaComErro, montarPayload, formDoPaciente,
  hojeNaClinica, calcularIdade, ehMenor, formatarDataCalendario,
} from '../../utils/paciente';
import { EtiquetaConvenio, EtiquetaStatus } from './Etiquetas';
import './FichaPaciente.css';

const STATUS_HIST = {
  Realizado: { bg: 'var(--green-pale)', color: '#1A6A42',        border: 'var(--green-bdr)' },
  Cancelado:  { bg: '#FFF5F5',          color: '#C53030',         border: '#FED7D7' },
  Agendado:   { bg: 'var(--sky-pale)',   color: '#1E6FA3',         border: 'var(--sky-light)' },
  Falta:      { bg: 'var(--fono-bg)',    color: 'var(--fono-txt)', border: 'var(--fono)' },
};

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
             'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

function iniciais(nome = '') {
  return nome.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '??';
}

const ESTILO_ERRO = { borderColor: '#FC8181' };

function MsgErro({ erro }) {
  return erro ? <div style={{ fontSize: 10, color: '#C53030', marginTop: 3 }}>{erro}</div> : null;
}

function Obrigatorio({ quando = true }) {
  return quando ? <span style={{ color: '#C53030' }}> *</span> : null;
}

function F({ label, field, form, view, editMode, onChange, placeholder, type = 'text', erro, mask }) {
  const id = useId();
  return (
    <div>
      <div className="fld-label" id={id}>{label}</div>
      {editMode ? (
        <>
          <input
            type={type}
            className="edit-input"
            aria-labelledby={id}
            aria-invalid={erro ? true : undefined}
            value={form[field] ?? ''}
            onChange={e => onChange(field, mask ? mask(e.target.value) : e.target.value)}
            placeholder={placeholder}
            style={erro ? ESTILO_ERRO : undefined}
          />
          <MsgErro erro={erro} />
        </>
      ) : (
        <div className="fld-value">{view || <span className="fld-empty">—</span>}</div>
      )}
    </div>
  );
}

function SelectParentesco({ label, field, form, view, editMode, onChange, erro }) {
  const id = useId();
  return (
    <div>
      <div className="fld-label" id={id}>{label}</div>
      {editMode ? (
        <>
          <select
            className="edit-select"
            aria-labelledby={id}
            aria-invalid={erro ? true : undefined}
            value={form[field] || ''}
            onChange={e => onChange(field, e.target.value)}
            style={erro ? ESTILO_ERRO : undefined}
          >
            <option value="">Selecione...</option>
            {PARENTESCOS.map(p => <option key={p}>{p}</option>)}
          </select>
          <MsgErro erro={erro} />
        </>
      ) : (
        <div className="fld-value">{view || <span className="fld-empty">—</span>}</div>
      )}
    </div>
  );
}

export function FichaPaciente({ pacienteId, isNovo = false, iniciarEditando = false, mensagemInicial = null, onVoltar, onSalvo, selectedDate, onDateChange }) {
  const navigate = useNavigate();

  const { data: paciente, isLoading } = usePaciente(pacienteId);
  const { data: historico = [] }      = useHistoricoPaciente(pacienteId);
  const { data: convenios = [] }      = useConvenios();

  // Particular é um convênio (todo paciente tem convenioId), reconhecido pelo
  // flag ehParticular de GET /convenios. No select ele é a opção "" — que a API
  // grava como Particular —, sem repetir o item vindo da lista; e não tem
  // carteirinha.
  const particularId     = convenios.find(c => c.ehParticular)?.id;
  const ehParticular     = id => !id || String(id) === String(particularId);
  const conveniosPagos   = convenios.filter(c => !c.ehParticular);
  const criar     = useCriarPaciente();
  const atualizar = useAtualizarPaciente();
  const altStatus = useAlterarStatusPaciente();

  const [abaAtiva, setAbaAtiva]               = useState('dados');
  const [editMode, setEditMode]               = useState(isNovo || iniciarEditando);
  const [form, setForm]                       = useState(FORM_VAZIO);
  const [erros, setErros]                     = useState({});
  const [erro, setErro]                       = useState('');
  // mensagemInicial: aviso que chega pela navegação (ex.: cadastro concluído
  // em /pacientes/novo → ficha em /pacientes/:id, que é outra montagem).
  const [toast, setToast]                     = useState(mensagemInicial);
  const [confirmInativar, setConfirmInativar] = useState(false);
  const [inativacao, setInativacao]           = useState({ motivo: '', observacao: '', erro: '' });
  const [cepStatus, setCepStatus]             = useState(null); // 'buscando' | 'nao-encontrado' | 'erro'
  const cepEditado                            = useRef(false);

  // Carrega o formulário quando chega (ou muda) a ficha da API. Ajuste de
  // estado durante o render em vez de useEffect: evita um render com o form
  // vazio e o setState-em-efeito (react.dev/learn/you-might-not-need-an-effect).
  const [pacienteNoForm, setPacienteNoForm]   = useState(null);
  if (paciente && !isNovo && paciente !== pacienteNoForm) {
    setPacienteNoForm(paciente);
    setForm(formDoPaciente(paciente));
  }

  const hoje         = hojeNaClinica();
  const idadeForm    = calcularIdade(form.dataNascimento, hoje);
  const menorNoForm  = ehMenor(form.dataNascimento, hoje);

  // ViaCEP: consulta direta do navegador com fetch puro — o client axios manda
  // Authorization e a baseURL da nossa API, que não devem ir para um serviço
  // externo. Só preenche o que vier não-vazio, para não apagar o que já foi
  // digitado (há CEPs que não trazem logradouro). Falha nunca bloqueia nada:
  // os campos seguem editáveis à mão.
  // Todo aviso some sozinho; trocar de aviso reinicia a contagem.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    // Só consulta CEP que a pessoa digitou. Sem isso, abrir a ficha em modo
    // edição sobrescreveria um endereço já corrigido à mão pelo valor canônico
    // do ViaCEP.
    // O status ('buscando' / limpo) é definido em handleChange, ao digitar;
    // aqui só há setState dentro dos callbacks da requisição.
    if (!editMode || !cepEditado.current) return;
    const cep = digitos(form.cep);
    if (cep.length !== 8) return;

    let cancelado = false;

    fetch(`https://viacep.com.br/ws/${cep}/json/`)
      .then(r => r.json())
      .then(d => {
        if (cancelado) return;
        // O ViaCEP responde 200 com { erro: true } quando o CEP não existe.
        if (d?.erro) { setCepStatus('nao-encontrado'); return; }
        setCepStatus(null);
        setForm(f => ({
          ...f,
          logradouro: d.logradouro || f.logradouro,
          bairro:     d.bairro     || f.bairro,
          cidade:     d.localidade || f.cidade,
          uf:         d.uf         || f.uf,
        }));
      })
      .catch(() => { if (!cancelado) setCepStatus('erro'); });

    return () => { cancelado = true; };
  }, [form.cep, editMode]);

  const abas = isNovo ? ABAS.filter(a => a.key !== 'historico') : ABAS;

  function handleChange(field, value) {
    if (field === 'cep') {
      cepEditado.current = true;
      setCepStatus(digitos(value).length === 8 ? 'buscando' : null);
    }
    setForm(f => ({ ...f, [field]: value }));
    if (erros[field]) setErros(prev => ({ ...prev, [field]: undefined }));
  }

  function descartar() {
    if (isNovo) { onVoltar(); return; }
    setForm(formDoPaciente(paciente));
    setEditMode(false);
    setErros({});
    setErro('');
    setCepStatus(null);
    cepEditado.current = false;
  }

  // Erro em aba fechada não aparece para a recepção: abre a aba do primeiro
  // campo com erro, na ordem das abas.
  function mostrarErros(e) {
    setErros(e);
    const aba = primeiraAbaComErro(e);
    if (aba) setAbaAtiva(aba);
  }

  async function salvar() {
    const v = validarPaciente(form, hojeNaClinica(), { cpfOriginal: isNovo ? undefined : paciente?.cpf });
    if (Object.keys(v).length) {
      mostrarErros(v);
      setErro('Verifique os campos destacados.');
      return;
    }
    setErro('');
    try {
      // Só os campos do formulário; CPFs e telefones só com dígitos.
      const payload = montarPayload(form);
      if (isNovo) {
        const res = await criar.mutateAsync(payload);
        // editMode nasce de useState(isNovo) e não reage ao pai trocar de modo
        // — a ficha não remonta. Sem desligar aqui, o cadastro recém-salvo
        // continuaria em edição. Mesmo desfecho do salvamento de edição.
        setEditMode(false);
        setToast('Paciente cadastrado com sucesso!');
        onSalvo?.(res.data);
      } else {
        await atualizar.mutateAsync({ id: pacienteId, data: payload });
        setEditMode(false);
        cepEditado.current = false;
        setToast('Alterações salvas com sucesso!');
      }
    } catch (err) {
      // Formato de erro da API: { mensagem, erros?: { campo: texto } }.
      const data = err?.response?.data;
      if (data?.erros && Object.keys(data.erros).length) mostrarErros(data.erros);
      setErro(data?.mensagem || 'Erro ao salvar. Verifique os dados.');
    }
  }

  async function toggleStatus() {
    if (!paciente) return;
    if (paciente.ativo) { setConfirmInativar(true); return; }
    await altStatus.mutateAsync({ id: pacienteId, ativo: true });
    setToast('Paciente reativado!');
  }

  const inativacaoValida = !!inativacao.motivo &&
    (inativacao.motivo !== 'Outro' || inativacao.observacao.trim() !== '');

  function fecharInativacao() {
    setConfirmInativar(false);
    setInativacao({ motivo: '', observacao: '', erro: '' });
  }

  async function confirmarInativacao() {
    if (!inativacaoValida) return;
    try {
      await altStatus.mutateAsync({
        id: pacienteId, ativo: false,
        motivo: inativacao.motivo, observacao: inativacao.observacao.trim() || undefined,
      });
    } catch (err) {
      // Modal continua aberto com o erro da API ({ mensagem, erros }).
      setInativacao(i => ({ ...i, erro: err?.response?.data?.mensagem || 'Não foi possível inativar.' }));
      return;
    }
    fecharInativacao();
    // Inativar encerra a edição, como salvar. Aqui não é o caso do cadastro
    // (estado preso na inicialização): editMode simplesmente nunca era
    // desligado neste caminho.
    setEditMode(false);
    setToast('Paciente inativado.');
  }

  function agendar() {
    if (paciente) {
      navigate('/agenda', {
        state: { pacienteId: paciente.id, pacienteNome: paciente.nome },
      });
      return;
    }
    navigate('/agenda');
  }

  const isPending = criar.isPending || atualizar.isPending;

  if (!isNovo && (isLoading || !paciente)) {
    return (
      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
        <Sidebar selectedDate={selectedDate} onDateChange={onDateChange} />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-soft)', fontSize: 13, fontFamily: 'Lato, sans-serif' }}>
          {isLoading ? 'Carregando ficha...' : 'Paciente não encontrado.'}
        </div>
      </div>
    );
  }

  const p = paciente || {};

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', fontFamily: 'Lato, sans-serif' }}>
      <Sidebar selectedDate={selectedDate} onDateChange={onDateChange} />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

        {/* ── Header ── */}
        <div className="rv-hd">

          <div className="rv-hd-top">
            <button className="btn-back" onClick={onVoltar}>← Voltar</button>
            <span className="rv-name">{isNovo ? 'Novo Paciente' : p.nome}</span>
            {!isNovo && !p.ativo && (
              <EtiquetaStatus ativo={false} motivo={p.motivoInativacao} data={p.inativadoEm} observacao={p.observacaoInativacao} />
            )}
            <div style={{ flex: 1 }} />
            <button className="btn-agendar" onClick={agendar}>📅 Agendar consulta</button>
            {!isNovo && (
              <button className={p.ativo ? 'btn-inativar' : 'btn-reativar'} onClick={toggleStatus}>
                {p.ativo ? '⊘ Inativar paciente' : '✓ Reativar paciente'}
              </button>
            )}
            {(editMode || isNovo) && (
              <button className="btn-edit-pat" onClick={descartar}>✕ Cancelar edição</button>
            )}
          </div>

          <div className="pat-summary">
            <div className="ps-av">{isNovo ? 'NP' : iniciais(p.nome)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ps-name">{isNovo ? (form.nome || 'Novo Paciente') : p.nome}</div>
              <div className="ps-info">
                <span>🇧🇷</span>
                {!isNovo && p.cpf && <span>📋 {mascaraCPF(p.cpf)}</span>}
                {!isNovo && p.whatsapp && <span>📱 {mascaraTelefone(p.whatsapp)}</span>}
                {/* Novo paciente nasce Particular até escolher um convênio. */}
                <EtiquetaConvenio
                  nome={isNovo ? convenios.find(c => String(c.id) === String(form.convenioId))?.nome : p.convenioNome}
                  ehParticular={ehParticular(isNovo ? form.convenioId : p.convenioId)}
                />
              </div>
            </div>
            <div className="ps-stats">
              {['Consultas', 'Realizadas', 'Agendadas'].map(label => (
                <div key={label} className="ps-stat">
                  <div className="ps-stat-n">
                    {isNovo ? 0
                      : label === 'Consultas'  ? historico.length
                      : label === 'Realizadas' ? historico.filter(h => h.status === 'Realizado').length
                      :                          historico.filter(h => h.status === 'Agendado').length}
                  </div>
                  <div className="ps-stat-l">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rv-tabs">
            {abas.map(aba => (
              <button
                key={aba.key}
                type="button"
                role="tab"
                aria-selected={abaAtiva === aba.key}
                className={`rv-tab${abaAtiva === aba.key ? ' active' : ''}`}
                onClick={() => setAbaAtiva(aba.key)}
              >
                {aba.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="rv-body">

          {/* DADOS PESSOAIS */}
          <div className={`tab-panel${abaAtiva === 'dados' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">DADOS PESSOAIS</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>

              <div className="fg3" style={{ marginBottom: 14 }}>
                <div>
                  <div className="fld-label">Nome completo{isNovo && <span style={{ color: '#C53030' }}> *</span>}</div>
                  {editMode
                    ? <><input className="edit-input" aria-label="Nome completo" value={form.nome} onChange={e => handleChange('nome', e.target.value)} placeholder="Nome do paciente" style={erros.nome ? ESTILO_ERRO : undefined} /><MsgErro erro={erros.nome} /></>
                    : <div className="fld-value">{p.nome || <span className="fld-empty">—</span>}</div>}
                </div>
                <div>
                  <div className="fld-label">CPF<Obrigatorio quando={editMode && !cpfOpcional(form, hoje)} /></div>
                  {editMode
                    ? <><input className="edit-input" aria-label="CPF" value={form.cpf} onChange={e => handleChange('cpf', mascaraCPF(e.target.value))} placeholder="000.000.000-00" style={erros.cpf ? ESTILO_ERRO : undefined} /><MsgErro erro={erros.cpf} /></>
                    : <div className="fld-value">{p.cpf ? mascaraCPF(p.cpf) : <span className="fld-empty">—</span>}</div>}
                  {editMode && !form.cpf && cpfOpcional(form, hoje) && (
                    <div style={{ fontSize: 10, color: 'var(--text-soft)', marginTop: 3 }}>Opcional: menor com responsável legal de CPF válido.</div>
                  )}
                </div>
                <F label="RG" field="rg" form={form} view={p.rg} editMode={editMode} onChange={handleChange} placeholder="Opcional" />
              </div>

              <div className="fg3" style={{ marginBottom: 14 }}>
                <div>
                  <div className="fld-label">Data de nascimento<Obrigatorio quando={editMode} /></div>
                  {editMode
                    ? <><input type="date" className="edit-input" aria-label="Data de nascimento" value={form.dataNascimento ? form.dataNascimento.substring(0, 10) : ''} onChange={e => handleChange('dataNascimento', e.target.value)} style={erros.dataNascimento ? ESTILO_ERRO : undefined} /><MsgErro erro={erros.dataNascimento} /></>
                    : <div className="fld-value">{p.dataNascimento ? formatarDataCalendario(p.dataNascimento) : <span className="fld-empty">—</span>}</div>}
                </div>
                <div>
                  <div className="fld-label">Sexo</div>
                  {editMode
                    ? <select className="edit-select" value={form.sexo || ''} onChange={e => handleChange('sexo', e.target.value)}>
                        <option value="">Selecione...</option>
                        <option>Feminino</option><option>Masculino</option><option>Outro</option>
                      </select>
                    : <div className="fld-value">{p.sexo || <span className="fld-empty">—</span>}</div>}
                </div>
                <div>
                  <div className="fld-label">Estado civil</div>
                  {editMode
                    ? <select className="edit-select" value={form.estadoCivil || ''} onChange={e => handleChange('estadoCivil', e.target.value)}>
                        <option value="">Selecione...</option>
                        <option>Solteiro(a)</option><option>Casado(a)</option>
                        <option>Divorciado(a)</option><option>Viúvo(a)</option>
                        <option>União estável</option>
                      </select>
                    : <div className="fld-value">{p.estadoCivil || <span className="fld-empty">—</span>}</div>}
                </div>
              </div>

              <div className="fg2">
                <F label="Profissão"    field="profissao"    form={form} view={p.profissao}    editMode={editMode} onChange={handleChange} placeholder="Opcional" />
                <F label="Naturalidade" field="naturalidade" form={form} view={p.naturalidade} editMode={editMode} onChange={handleChange} placeholder="Opcional" />
              </div>
            </div>
          </div>

          {/* CONTATO */}
          <div className={`tab-panel${abaAtiva === 'contato' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">CONTATO</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>
              <div className="fg3" style={{ marginBottom: 14 }}>
                <F label={<>WhatsApp <span style={{ color: '#C53030' }}>*</span></>} field="whatsapp" form={form} view={mascaraTelefone(p.whatsapp)} editMode={editMode} onChange={handleChange} placeholder="(11) 99999-9999" mask={mascaraTelefone} erro={erros.whatsapp} />
                <F label="Telefone" field="telefone" form={form} view={mascaraTelefone(p.telefone)} editMode={editMode} onChange={handleChange} placeholder="(11) 3333-4444" mask={mascaraTelefone} erro={erros.telefone} />
                <F label="E-mail"   field="email"    form={form} view={p.email}    editMode={editMode} onChange={handleChange} placeholder="email@exemplo.com" type="email" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0' }}>
                <input
                  type="checkbox"
                  id="wppNotif"
                  checked={form.notificaWhatsapp || false}
                  onChange={e => handleChange('notificaWhatsapp', e.target.checked)}
                  disabled={!editMode}
                  style={{ width: 16, height: 16, cursor: editMode ? 'pointer' : 'default', accentColor: 'var(--sky)' }}
                />
                <label htmlFor="wppNotif" style={{ fontSize: 12, color: 'var(--navy)', cursor: editMode ? 'pointer' : 'default' }}>
                  Receber notificações por WhatsApp
                </label>
              </div>
            </div>
          </div>

          {/* RESPONSÁVEL E EMERGÊNCIA */}
          <div className={`tab-panel${abaAtiva === 'responsavel' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">RESPONSÁVEL LEGAL</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>
              {editMode && menorNoForm && (
                <div role="note" aria-label="Responsável obrigatório" style={{ padding: '8px 12px', background: 'var(--sky-pale)', border: '1px solid var(--sky-light)', borderRadius: 8, color: '#1E6FA3', fontSize: 12, marginBottom: 14 }}>
                  Paciente menor de idade ({idadeForm} {idadeForm === 1 ? 'ano' : 'anos'}): os dados do responsável legal são obrigatórios.
                  {' '}Com o CPF do responsável preenchido, o CPF do paciente fica opcional.
                </div>
              )}
              <div className="fg2" style={{ marginBottom: 14 }}>
                <F label={<>Nome do responsável<Obrigatorio quando={editMode && menorNoForm} /></>} field="responsavelNome" form={form} view={p.responsavelNome} editMode={editMode} onChange={handleChange} placeholder={menorNoForm ? '' : 'Opcional'} erro={erros.responsavelNome} />
                <F label={<>CPF do responsável<Obrigatorio quando={editMode && menorNoForm} /></>} field="responsavelCpf" form={form} view={p.responsavelCpf && mascaraCPF(p.responsavelCpf)} editMode={editMode} onChange={handleChange} placeholder="000.000.000-00" mask={mascaraCPF} erro={erros.responsavelCpf} />
              </div>
              <div className="fg2">
                <SelectParentesco label={<>Parentesco<Obrigatorio quando={editMode && menorNoForm} /></>} field="responsavelParentesco" form={form} view={p.responsavelParentesco} editMode={editMode} onChange={handleChange} erro={erros.responsavelParentesco} />
                <F label={<>Telefone do responsável<Obrigatorio quando={editMode && menorNoForm} /></>} field="responsavelTelefone" form={form} view={p.responsavelTelefone && mascaraTelefone(p.responsavelTelefone)} editMode={editMode} onChange={handleChange} placeholder="(11) 99999-9999" mask={mascaraTelefone} erro={erros.responsavelTelefone} />
              </div>
            </div>

            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">CONTATO DE EMERGÊNCIA</span>
              </div>
              {editMode && (
                <div style={{ fontSize: 11, color: 'var(--text-soft)', marginBottom: 12 }}>
                  Opcional. Se preencher, informe ao menos nome e telefone.
                </div>
              )}
              <div className="fg3">
                <F label="Nome do contato" field="emergenciaNome" form={form} view={p.emergenciaNome} editMode={editMode} onChange={handleChange} erro={erros.emergenciaNome} />
                <SelectParentesco label="Parentesco do contato" field="emergenciaParentesco" form={form} view={p.emergenciaParentesco} editMode={editMode} onChange={handleChange} erro={erros.emergenciaParentesco} />
                <F label="Telefone do contato" field="emergenciaTelefone" form={form} view={p.emergenciaTelefone && mascaraTelefone(p.emergenciaTelefone)} editMode={editMode} onChange={handleChange} placeholder="(11) 99999-9999" mask={mascaraTelefone} erro={erros.emergenciaTelefone} />
              </div>
            </div>
          </div>

          {/* CONVÊNIO */}
          <div className={`tab-panel${abaAtiva === 'convenio' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">CONVÊNIO</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>
              <div style={{ marginBottom: 14 }}>
                <div className="fld-label">Plano de saúde</div>
                {editMode
                  ? <select className="edit-select" aria-label="Plano de saúde" value={ehParticular(form.convenioId) ? '' : form.convenioId} onChange={e => handleChange('convenioId', e.target.value)}>
                      <option value="">Particular (sem convênio)</option>
                      {conveniosPagos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                  : <div className="fld-value">{p.convenioNome || <span className="fld-empty">Particular</span>}</div>}
              </div>
              {!ehParticular(editMode ? form.convenioId : p.convenioId) && (
                <div className="fg3">
                  <F label="Nº da carteirinha" field="numeroCarteirinha" form={form} view={p.numeroCarteirinha} editMode={editMode} onChange={handleChange} />
                  <div>
                    <div className="fld-label">Validade</div>
                    {editMode
                      ? <input type="month" className="edit-input" value={(form.validadeCarteirinha || '').substring(0, 7)} onChange={e => handleChange('validadeCarteirinha', e.target.value)} />
                      : <div className="fld-value">{p.validadeCarteirinha || <span className="fld-empty">—</span>}</div>}
                  </div>
                  <F label="Nome do titular" field="nomeTitular" form={form} view={p.nomeTitular} editMode={editMode} onChange={handleChange} placeholder="Se diferente do paciente" />
                </div>
              )}
            </div>
          </div>

          {/* ENDEREÇO */}
          <div className={`tab-panel${abaAtiva === 'endereco' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">ENDEREÇO</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 100px 160px', gap: '14px 20px', marginBottom: 14 }}>
                <div>
                  <div className="fld-label">CEP</div>
                  {editMode ? (
                    <>
                      <input
                        className="edit-input"
                        value={form.cep ?? ''}
                        onChange={e => handleChange('cep', e.target.value)}
                        placeholder="00000-000"
                      />
                      {cepStatus === 'buscando' && (
                        <div style={{ fontSize: 10, color: 'var(--text-soft)', marginTop: 3 }}>Buscando endereço…</div>
                      )}
                      {cepStatus === 'nao-encontrado' && (
                        <div style={{ fontSize: 10, color: '#C53030', marginTop: 3 }}>CEP não encontrado. Preencha à mão.</div>
                      )}
                      {cepStatus === 'erro' && (
                        <div style={{ fontSize: 10, color: '#C53030', marginTop: 3 }}>Não foi possível consultar. Preencha à mão.</div>
                      )}
                    </>
                  ) : (
                    <div className="fld-value">{p.cep || <span className="fld-empty">—</span>}</div>
                  )}
                </div>
                <F label="Logradouro"  field="logradouro"  form={form} view={p.logradouro}  editMode={editMode} onChange={handleChange} placeholder="Rua, Av..." />
                <F label="Número"      field="numero"      form={form} view={p.numero}      editMode={editMode} onChange={handleChange} placeholder="123" />
                <F label="Complemento" field="complemento" form={form} view={p.complemento} editMode={editMode} onChange={handleChange} placeholder="Opcional" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 80px', gap: '14px 20px' }}>
                <F label="Bairro" field="bairro" form={form} view={p.bairro} editMode={editMode} onChange={handleChange} placeholder="Bairro" />
                <F label="Cidade" field="cidade" form={form} view={p.cidade} editMode={editMode} onChange={handleChange} placeholder="Cidade" />
                <div>
                  <div className="fld-label">UF</div>
                  {editMode
                    ? <select className="edit-select" value={form.uf || ''} onChange={e => handleChange('uf', e.target.value)}>
                        <option value="">UF</option>
                        {UFS.map(uf => <option key={uf}>{uf}</option>)}
                      </select>
                    : <div className="fld-value">{p.uf || <span className="fld-empty">—</span>}</div>}
                </div>
              </div>
            </div>
          </div>

          {/* OBSERVAÇÕES */}
          <div className={`tab-panel${abaAtiva === 'obs' ? ' active' : ''}`}>
            <div className="section">
              <div className="sec-hd">
                <span className="sec-title">OBSERVAÇÕES ADMINISTRATIVAS</span>
                {!editMode && !isNovo && <span className="sec-edit" onClick={() => setEditMode(true)}>Editar</span>}
              </div>
              <div role="note" aria-label="Aviso das observações" style={{ padding: '8px 12px', background: '#FFFAF0', border: '1px solid #FBD38D', borderRadius: 8, color: '#975A16', fontSize: 12, marginBottom: 12 }}>
                Não registre aqui informações clínicas — use o prontuário.
              </div>
              {editMode
                ? <textarea
                    className="edit-textarea"
                    value={form.observacoes || ''}
                    onChange={e => handleChange('observacoes', e.target.value)}
                    aria-label="Observações administrativas"
                    placeholder="Ex.: prefere atendimento à tarde, contato preferencial, combinados de pagamento…"
                    style={{ height: 120, resize: 'vertical' }}
                  />
                : <div className="fld-value" style={{ lineHeight: 1.7 }}>
                    {p.observacoes || <span className="fld-empty">Nenhuma observação registrada.</span>}
                  </div>}
            </div>
          </div>

          {/* HISTÓRICO */}
          {!isNovo && (
            <div className={`tab-panel${abaAtiva === 'historico' ? ' active' : ''}`}>
              <div className="section">
                <div className="sec-hd">
                  <span className="sec-title">HISTÓRICO DE CONSULTAS</span>
                </div>
                {historico.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-soft)', fontSize: 13 }}>
                    Nenhuma consulta registrada.
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: 'var(--sky-mist)' }}>
                        {['Data', 'Especialidade', 'Profissional', 'Convênio', 'Status'].map(h => (
                          <th key={h} style={{ padding: '9px 14px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historico.map(h => {
                        const st = STATUS_HIST[h.status] || STATUS_HIST.Agendado;
                        return (
                          <tr key={h.id} style={{ borderBottom: '1px solid rgba(212,232,242,.5)' }}>
                            <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                              {format(new Date(h.dataHora), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                            </td>
                            <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--navy)' }}>{h.especialidade}</td>
                            <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--navy)' }}>{h.profissionalNome}</td>
                            <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--navy)' }}>{h.convenioNome || 'Particular'}</td>
                            <td style={{ padding: '10px 14px' }}>
                              <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                                {h.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {erro && (
            <div style={{ padding: '10px 14px', background: '#FFF5F5', border: '1px solid #FED7D7', borderRadius: 8, color: '#C53030', fontSize: 13, marginBottom: 16 }}>
              {erro}
            </div>
          )}

          {/* Save bar — sticky inside rv-body */}
          <div className={`save-bar${editMode || isNovo ? ' show' : ''}`}>
            <span className="save-bar-msg">✏️ Modo edição ativo</span>
            <div className="save-spc" />
            <button className="btn-discard" onClick={descartar}>Descartar</button>
            <button className="btn-save-pat" onClick={salvar} disabled={isPending}>
              {isPending ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>

        </div>
      </main>

      {/* Modal confirmação inativação */}
      {confirmInativar && (
        <>
          <div onClick={fecharInativacao} style={{ position: 'fixed', inset: 0, background: 'rgba(27,58,92,.4)', backdropFilter: 'blur(2px)', zIndex: 200 }} />
          <div role="dialog" aria-label="Inativar paciente" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: 201, background: '#fff', borderRadius: 14, boxShadow: '0 20px 50px rgba(27,58,92,.2)', width: 420, padding: '28px 28px 20px', fontFamily: 'Lato, sans-serif' }}>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: 'var(--navy)', marginBottom: 10 }}>Inativar paciente</div>
            <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.6, margin: 0 }}>
              Tem certeza que deseja inativar <strong style={{ color: 'var(--navy)' }}>{p.nome}</strong>?<br />
              O histórico é preservado e pode ser reativado a qualquer momento.
            </p>
            <label style={{ display: 'block', marginTop: 16 }}>
              <span className="fld-label">Motivo <span style={{ color: '#C53030' }}>*</span></span>
              <select className="edit-select" value={inativacao.motivo}
                      onChange={e => setInativacao(i => ({ ...i, motivo: e.target.value, erro: '' }))}>
                <option value="">Selecione...</option>
                {MOTIVOS_INATIVACAO.map(m => <option key={m}>{m}</option>)}
              </select>
            </label>
            <label style={{ display: 'block', marginTop: 12 }}>
              <span className="fld-label">
                Descrição{inativacao.motivo === 'Outro' ? <span style={{ color: '#C53030' }}> *</span> : ' (opcional)'}
              </span>
              <textarea className="edit-textarea" maxLength={500} value={inativacao.observacao}
                        onChange={e => setInativacao(i => ({ ...i, observacao: e.target.value, erro: '' }))}
                        style={{ height: 60, resize: 'vertical' }} />
            </label>
            {inativacao.erro && (
              <div role="alert" style={{ marginTop: 10, fontSize: 12, color: '#C53030' }}>{inativacao.erro}</div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button onClick={fecharInativacao} style={{ padding: '8px 16px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff', color: 'var(--text-soft)', fontFamily: 'Lato, sans-serif', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={confirmarInativacao} disabled={!inativacaoValida || altStatus.isPending} style={{ padding: '8px 16px', border: 'none', borderRadius: 7, background: '#C53030', color: '#fff', fontFamily: 'Lato, sans-serif', fontSize: 12, fontWeight: 700, cursor: inativacaoValida ? 'pointer' : 'default', opacity: inativacaoValida ? 1 : 0.5 }}>Inativar</button>
            </div>
          </div>
        </>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 32, right: 32, zIndex: 300, background: 'var(--navy)', color: '#fff', padding: '12px 20px', borderRadius: 10, fontWeight: 700, fontSize: 13, boxShadow: '0 8px 24px rgba(27,58,92,.3)' }}>
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
