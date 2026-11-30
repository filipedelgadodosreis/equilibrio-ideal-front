// Dados realistas para a lista: todo paciente tem convenioId (desde a
// migration AddConvenioParticular); o particular aponta para o convênio
// Particular, reconhecido pelo flag da API.

export const PARTICULAR = '30000000-0000-0000-0000-000000000001';
export const HAPVIDA    = 'a7fa756e-bdae-4c65-b6ea-b2cf750fad97';
export const UNIMED     = 'f88e529d-af11-401f-92dd-ebec610b0e81';
export const BRADESCO   = 'a66bd9bb-f312-45b2-b61e-6f697f04039d';

// Como GET /convenios devolve: ordenado por nome, com o Particular no meio.
export const CONVENIOS = [
  { id: BRADESCO,   nome: 'Bradesco Saúde',    ativo: true, participaTiss: true,  ehParticular: false },
  { id: HAPVIDA,    nome: 'Hapvida Notredame', ativo: true, participaTiss: true,  ehParticular: false },
  { id: PARTICULAR, nome: 'Particular',        ativo: true, participaTiss: false, ehParticular: true },
  { id: UNIMED,     nome: 'Unimed',            ativo: true, participaTiss: true,  ehParticular: false },
];

const paciente = (id, nome, convenioId, convenioNome, ativo) => ({
  id, nome, cpf: '52998224725', whatsapp: '11981797291', email: null,
  convenioId, convenioNome, convenioEhParticular: convenioId === PARTICULAR,
  ativo, dataCadastro: '2026-01-10T12:00:00Z', ultimaConsulta: null, totalConsultas: 0,
});

// Ativos: Ana (Hapvida), Carla (Unimed), Diego (Particular).
// Inativos: Bruno (Hapvida), Elisa (Particular). Bradesco sem paciente.
export const PACIENTES = [
  paciente('p-ana',   'Ana Lima',     HAPVIDA,    'Hapvida Notredame', true),
  paciente('p-bruno', 'Bruno Reis',   HAPVIDA,    'Hapvida Notredame', false),
  paciente('p-carla', 'Carla Mendes', UNIMED,     'Unimed',            true),
  paciente('p-diego', 'Diego Ramos',  PARTICULAR, 'Particular',        true),
  paciente('p-elisa', 'Elisa Torres', PARTICULAR, 'Particular',        false),
];
