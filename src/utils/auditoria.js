// Exibição da auditoria — regras puras.
import { FUSO_CLINICA } from './paciente';
import { formatarTamanho } from './compressaoImagem';

export const ACOES = {
  Criacao:               'Criação',
  Alteracao:             'Alteração',
  Exclusao:              'Exclusão',
  Login:                 'Login',
  FalhaLogin:            'Falha de login',
  VisualizacaoDocumento: 'Visualização de documento',
  MigracaoDados:         'Migração de dados',
  RetencaoAuditoria:     'Retenção da auditoria',
};

export const ENTIDADES = {
  Paciente:           'Paciente',
  Agendamento:        'Agendamento',
  DocumentoPaciente:  'Documento',
  Usuario:            'Usuário',
  Profissional:       'Profissional',
  EscalaProfissional: 'Escala',
  Convenio:           'Convênio',
  ValorConsulta:      'Valor de consulta',
  Sala:               'Sala',
  Configuracao:       'Configuração',
  Migration:          'Migração',
  EventoAuditoria:    'Auditoria',
};

export const ORIGENS = { Usuario: 'Usuário', Bot: 'Bot', RotinaInterna: 'Rotina interna' };

const MOTIVOS_FALHA = {
  UsuarioNaoEncontrado: 'usuário não encontrado',
  UsuarioInativo:       'usuário inativo',
  SenhaIncorreta:       'senha incorreta',
};

const CAMPOS = {
  DataNascimento: 'Data de nascimento', EstadoCivil: 'Estado civil', NotificaWhatsapp: 'Notificações por WhatsApp',
  Whatsapp: 'WhatsApp', Email: 'E-mail', Cpf: 'CPF', Rg: 'RG', Uf: 'UF', Cep: 'CEP',
  ConvenioId: 'Convênio', NumeroCarteirinha: 'Nº da carteirinha', ValidadeCarteirinha: 'Validade da carteirinha',
  NomeTitular: 'Nome do titular', Observacoes: 'Observações', Ativo: 'Ativo',
  MotivoInativacao: 'Motivo da inativação', ObservacaoInativacao: 'Descrição da inativação', InativadoEm: 'Inativado em',
  ResponsavelNome: 'Nome do responsável', ResponsavelCpf: 'CPF do responsável',
  ResponsavelParentesco: 'Parentesco do responsável', ResponsavelTelefone: 'Telefone do responsável',
  EmergenciaNome: 'Contato de emergência', EmergenciaParentesco: 'Parentesco do contato', EmergenciaTelefone: 'Telefone do contato',
  NomeOriginal: 'Nome do arquivo', ChaveArquivo: 'Arquivo no bucket', ContentType: 'Formato',
  TamanhoBytes: 'Tamanho', EnviadoPorId: 'Enviado por', EnviadoEm: 'Enviado em',
  ExcluidoEm: 'Excluído em', ExcluidoPorId: 'Excluído por', SenhaHash: 'Senha',
  MotivoCancelamento: 'Motivo do cancelamento', DataHora: 'Data e hora', DuracaoMinutos: 'Duração (min)',
};

export const rotuloAcao     = a => ACOES[a] ?? a;
export const rotuloEntidade = e => ENTIDADES[e] ?? e;
export const rotuloOrigem   = o => ORIGENS[o] ?? o;

/** "DataNascimento" → "Data de nascimento"; desconhecido → "Data nascimento". */
export function rotuloCampo(campo) {
  if (CAMPOS[campo]) return CAMPOS[campo];
  const palavras = campo.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return palavras.charAt(0).toUpperCase() + palavras.slice(1);
}

// ocorridoEm é instante UTC real (não hora de parede): exibe no fuso da clínica.
const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_CLINICA, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
});
export const formatarOcorridoEm = iso => (iso ? DATA_HORA.format(new Date(iso)) : '');

export function formatarValor(v, campo) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (campo === 'TamanhoBytes' && typeof v === 'number') return formatarTamanho(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split('-').reverse().join('/');
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
    // DataHora de agendamento é hora de parede: lê do texto; carimbos com Z são instantes reais.
    if (campo === 'DataHora') return `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}`;
    return formatarOcorridoEm(v);
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Linhas da tabela antes/depois, em ordem alfabética do rótulo. */
export function camposDoEvento(camposAlterados) {
  return Object.entries(camposAlterados ?? {})
    .map(([campo, v]) => ({
      campo,
      rotulo:   rotuloCampo(campo),
      sensivel: v?.alterado === true,
      antes:    v?.alterado ? null : formatarValor(v?.antes, campo),
      depois:   v?.alterado ? null : formatarValor(v?.depois, campo),
    }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}

/** Resumo de ações sem entidade alterada (login, documento, migração). */
export function resumoDetalhes(acao, detalhes) {
  if (!detalhes) return '';
  switch (acao) {
    case 'FalhaLogin':
      return `CPF informado: ${detalhes.cpfInformado ?? '—'} · motivo: ${MOTIVOS_FALHA[detalhes.motivo] ?? detalhes.motivo ?? '—'}`;
    case 'VisualizacaoDocumento':
      return `Documento: ${detalhes.NomeOriginal ?? '—'}${detalhes.Tipo ? ` (${detalhes.Tipo})` : ''}`;
    case 'RetencaoAuditoria':
      return `Apagados por retenção: ${detalhes.logins ?? 0} login(s), ${detalhes.eventosPaciente ?? 0} de paciente, ${detalhes.demais ?? 0} outros`;
    case 'MigracaoDados':
      return `${detalhes.migration ?? 'Migração'}: ${detalhes.linhasAfetadas ?? 0} linha(s) afetada(s)`;
    default:
      return JSON.stringify(detalhes);
  }
}
