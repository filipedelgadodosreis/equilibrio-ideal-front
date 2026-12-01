import { useRef, useState } from 'react';
import { useDocumentos, useEnviarDocumento, useExcluirDocumento } from '../../hooks/useDocumentos';
import { documentosApi } from '../../api/documentos';
import { ACCEPT, prepararArquivo, formatarTamanho } from '../../utils/compressaoImagem';
import { FUSO_CLINICA } from '../../utils/paciente';

// Só documentos administrativos. Laudo/avaliação/relatório psicológico são
// do prontuário (acesso restrito ao profissional) e não entram aqui.
const TIPOS_DOCUMENTO = ['Carteirinha do convênio', 'RG/CPF', 'Pedido médico', 'Termo de consentimento', 'Outros'];

const BOTAO = { padding: '6px 12px', border: '1.5px solid var(--border)', borderRadius: 7, background: '#fff', fontFamily: 'Lato, sans-serif', fontSize: 11, fontWeight: 700, color: 'var(--navy)', cursor: 'pointer' };
const TH = { padding: '9px 14px', textAlign: 'left', fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-soft)', borderBottom: '1.5px solid var(--border)', whiteSpace: 'nowrap' };
const TD = { padding: '10px 14px', fontSize: 12, color: 'var(--navy)' };

// enviadoEm é instante UTC real (não é hora de agendamento): mostra no fuso da clínica.
const DATA_HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_CLINICA, dateStyle: 'short', timeStyle: 'short' });
const mensagemDaApi = (err, padrao) => {
  const d = err?.response?.data;
  return (d?.erros && Object.values(d.erros)[0]) || d?.mensagem || padrao;
};

export function AbaDocumentos({ pacienteId, preparar = prepararArquivo }) {
  const { data: documentos = [], isLoading, error } = useDocumentos(pacienteId);
  const enviar  = useEnviarDocumento(pacienteId);
  const excluir = useExcluirDocumento(pacienteId);

  const [tipo, setTipo]             = useState('');
  const [preparado, setPreparado]   = useState(null);
  const [preparando, setPreparando] = useState(false);
  const [erro, setErro]             = useState('');
  const [aviso, setAviso]           = useState('');
  const [aExcluir, setAExcluir]     = useState(null);
  const inputArquivo                = useRef(null);

  async function escolherArquivo(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';                  // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    setErro(''); setAviso(''); setPreparado(null); setPreparando(true);
    try {
      setPreparado(await preparar(arquivo));
    } catch (err) {
      setErro(err.message);
    } finally {
      setPreparando(false);
    }
  }

  async function confirmarEnvio() {
    if (!preparado || !tipo) return;
    setErro('');
    try {
      await enviar.mutateAsync({ arquivo: preparado.arquivo, nome: preparado.nome, tipo });
      setAviso(`${preparado.nome} enviado.`);
      setPreparado(null);
      setTipo('');
    } catch (err) {
      setErro(mensagemDaApi(err, 'Não foi possível enviar o documento.'));
    }
  }

  async function visualizar(doc) {
    // Abre a aba já no clique (senão o bloqueador de pop-up barra) e só depois
    // aponta para a URL pré-assinada.
    const janela = window.open('', '_blank');
    if (janela) janela.opener = null;
    try {
      const { data } = await documentosApi.url(pacienteId, doc.id);
      if (janela) janela.location.href = data.url;
      else window.location.assign(data.url);
    } catch (err) {
      janela?.close();
      setErro(mensagemDaApi(err, 'Não foi possível abrir o documento.'));
    }
  }

  async function confirmarExclusao() {
    try {
      await excluir.mutateAsync(aExcluir.id);
      setAviso(`${aExcluir.nomeOriginal} excluído.`);
      setAExcluir(null);
    } catch (err) {
      setErro(mensagemDaApi(err, 'Não foi possível excluir o documento.'));
      setAExcluir(null);
    }
  }

  const indisponivel = error?.response?.status === 503;

  return (
    <>
      <section className="section" aria-label="Enviar documento">
        <div className="sec-hd"><span className="sec-title">ENVIAR DOCUMENTO</span></div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label>
            <span className="fld-label">Tipo <span style={{ color: '#C53030' }}>*</span></span>
            <select className="edit-select" value={tipo} onChange={e => setTipo(e.target.value)} disabled={indisponivel}>
              <option value="">Selecione...</option>
              {TIPOS_DOCUMENTO.map(t => <option key={t}>{t}</option>)}
            </select>
          </label>
          <input ref={inputArquivo} type="file" accept={ACCEPT} onChange={escolherArquivo}
                 aria-label="Arquivo do documento" style={{ display: 'none' }} />
          <button type="button" style={BOTAO} disabled={indisponivel || preparando} onClick={() => inputArquivo.current?.click()}>
            {preparando ? 'Preparando…' : 'Escolher arquivo'}
          </button>
          <span style={{ fontSize: 10, color: 'var(--text-soft)' }}>JPEG, PNG, WebP ou PDF · até 10 MB · fotos são reduzidas antes do envio</span>
        </div>

        {preparado && (
          <div role="group" aria-label="Confirmar envio" style={{ marginTop: 12, padding: '10px 12px', background: 'var(--sky-mist)', border: '1px solid var(--border)', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 12, color: 'var(--navy)' }}>
              <strong>{preparado.nome}</strong>{' — '}
              {preparado.comprimido
                ? <>{formatarTamanho(preparado.tamanhoOriginal)} → {formatarTamanho(preparado.tamanhoFinal)} após a compressão</>
                : <>{formatarTamanho(preparado.tamanhoFinal)} (enviado como está)</>}
            </div>
            <div style={{ flex: 1 }} />
            <button type="button" style={BOTAO} onClick={() => setPreparado(null)}>Cancelar</button>
            <button type="button" onClick={confirmarEnvio} disabled={!tipo || enviar.isPending}
                    style={{ ...BOTAO, background: 'var(--navy)', color: '#fff', border: 'none', opacity: tipo ? 1 : 0.5 }}>
              {enviar.isPending ? 'Enviando…' : 'Enviar'}
            </button>
            {!tipo && <div style={{ width: '100%', fontSize: 10, color: '#C53030' }}>Escolha o tipo do documento.</div>}
          </div>
        )}

        {erro  && <div role="alert"  style={{ marginTop: 10, fontSize: 12, color: '#C53030' }}>{erro}</div>}
        {aviso && <div role="status" style={{ marginTop: 10, fontSize: 12, color: '#1A6A42' }}>{aviso}</div>}
      </section>

      <section className="section" aria-label="Documentos do paciente">
        <div className="sec-hd"><span className="sec-title">DOCUMENTOS</span></div>
        {indisponivel ? (
          <div role="alert" style={{ fontSize: 12, color: '#C53030' }}>
            {error.response.data?.mensagem || 'Armazenamento de documentos indisponível.'}
          </div>
        ) : isLoading ? (
          <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Carregando documentos…</div>
        ) : documentos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-soft)', fontSize: 13 }}>Nenhum documento enviado.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--sky-mist)' }}>
                {['Tipo', 'Nome', 'Tamanho', 'Enviado por', 'Data', ''].map((h, i) => <th key={i} style={TH}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {documentos.map(d => (
                <tr key={d.id} style={{ borderBottom: '1px solid rgba(212,232,242,.5)' }}>
                  <td style={TD}>{d.tipo}</td>
                  <td style={TD}>{d.nomeOriginal}</td>
                  <td style={TD}>{formatarTamanho(d.tamanhoBytes)}</td>
                  <td style={TD}>{d.enviadoPorNome || '—'}</td>
                  <td style={{ ...TD, whiteSpace: 'nowrap' }}>{DATA_HORA.format(new Date(d.enviadoEm))}</td>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                    <button type="button" style={BOTAO} onClick={() => visualizar(d)} aria-label={`Visualizar ${d.nomeOriginal}`}>Visualizar</button>{' '}
                    <button type="button" style={{ ...BOTAO, color: '#C53030' }} onClick={() => setAExcluir(d)} aria-label={`Excluir ${d.nomeOriginal}`}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {aExcluir && (
        <>
          <div onClick={() => setAExcluir(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(27,58,92,.4)', zIndex: 200 }} />
          <div role="dialog" aria-label="Excluir documento" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: 201, background: '#fff', borderRadius: 14, width: 420, padding: '24px 24px 18px', fontFamily: 'Lato, sans-serif' }}>
            <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: 'var(--navy)', marginBottom: 8 }}>Excluir documento</div>
            <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.6, margin: 0 }}>
              Excluir <strong style={{ color: 'var(--navy)' }}>{aExcluir.nomeOriginal}</strong> da ficha?
              O arquivo continua guardado pelo prazo legal, mas deixa de aparecer aqui.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button type="button" style={BOTAO} onClick={() => setAExcluir(null)}>Cancelar</button>
              <button type="button" onClick={confirmarExclusao} disabled={excluir.isPending}
                      style={{ ...BOTAO, background: '#C53030', color: '#fff', border: 'none' }}>Excluir</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
