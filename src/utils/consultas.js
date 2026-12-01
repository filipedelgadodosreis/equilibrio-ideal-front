// Painel de consultas da ficha — regras puras.
//
// dataHora dos agendamentos é "hora de parede" da clínica rotulada UTC (ver
// horarios.js): "2026-11-25T09:00:00Z" é 09:00 em São Paulo. Por isso nada
// aqui usa new Date(dataHora); compara-se o texto AAAA-MM-DDTHH:mm.

import { FUSO_CLINICA } from './paciente';

export const STATUS_FUTUROS = ['Agendado', 'Confirmado'];

export const FILTROS_ANTERIORES = [
  { key: 'todas',      label: 'Todas',      status: null },
  { key: 'realizadas', label: 'Realizadas', status: 'Realizado' },
  { key: 'faltas',     label: 'Faltas',     status: 'Falta' },
  { key: 'canceladas', label: 'Canceladas', status: 'Cancelado' },
];

const ESPECIALIDADES = { Psicologia: 'Psicologia', Nutricao: 'Nutrição', Fonoaudiologia: 'Fonoaudiologia' };
export const nomeEspecialidade = e => ESPECIALIDADES[e] ?? e ?? '';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Agora na clínica como "AAAA-MM-DDTHH:mm" (hora de parede, igual à API). */
export function agoraParedeIso(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_CLINICA, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(agora).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

const chave = dataHora => String(dataHora ?? '').slice(0, 16);

/**
 * Próximas: a partir de agora e Agendada/Confirmada, da mais cedo para a mais
 * tarde. Anteriores: todo o resto (passadas e canceladas/faltas futuras), da
 * mais recente para a mais antiga.
 */
export function separarConsultas(historico, agoraIso) {
  const proximas = [], anteriores = [];
  for (const h of historico ?? []) {
    const futura = chave(h.dataHora) >= agoraIso && STATUS_FUTUROS.includes(h.status);
    (futura ? proximas : anteriores).push(h);
  }
  proximas.sort((a, b) => chave(a.dataHora).localeCompare(chave(b.dataHora)));
  anteriores.sort((a, b) => chave(b.dataHora).localeCompare(chave(a.dataHora)));
  return { proximas, anteriores };
}

export function filtrarAnteriores(anteriores, filtro) {
  const status = FILTROS_ANTERIORES.find(f => f.key === filtro)?.status;
  return status ? anteriores.filter(h => h.status === status) : anteriores;
}

export function contarPorFiltro(anteriores) {
  return Object.fromEntries(FILTROS_ANTERIORES.map(f => [f.key, filtrarAnteriores(anteriores, f.key).length]));
}

/** "Ter, 25/11/2026 · 09:00" a partir do texto, sem fuso. */
export function formatarDiaHora(dataHora) {
  const m = String(dataHora ?? '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return '';
  const dia = DIAS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
  return `${dia}, ${m[3]}/${m[2]}/${m[1]} · ${m[4]}:${m[5]}`;
}
