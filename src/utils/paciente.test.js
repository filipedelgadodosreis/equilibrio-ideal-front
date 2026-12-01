import { describe, it, expect } from 'vitest';
import {
  PARENTESCOS, FORM_VAZIO,
  digitos, mascaraCPF, mascaraTelefone, validarCPF, semVazios, fimDoMes,
  hojeNaClinica, calcularIdade, ehMenor, formatarDataCalendario,
  validarPaciente, primeiraAbaComErro, abaDoCampo, formDoPaciente, montarPayload,
  cpfOpcional,
} from './paciente';

const HOJE            = '2026-11-23';
const CPF_PACIENTE    = '529.982.247-25';
const CPF_RESPONSAVEL = '111.444.777-35';

const adulto = (extra = {}) => ({
  ...FORM_VAZIO,
  nome: 'Ana Lima', cpf: CPF_PACIENTE, dataNascimento: '1990-07-01', whatsapp: '(11) 98179-7291',
  ...extra,
});

const responsavel = {
  responsavelNome: 'Maria Souza', responsavelCpf: CPF_RESPONSAVEL,
  responsavelParentesco: 'Mãe', responsavelTelefone: '(11) 98765-4321',
};

describe('máscaras e utilitários', () => {
  it('digitos', () => {
    expect(digitos('(11) 98765-4321')).toBe('11987654321');
    expect(digitos(null)).toBe('');
  });

  it('mascaraCPF', () => {
    expect(mascaraCPF('52998224725')).toBe('529.982.247-25');
    expect(mascaraCPF('5299')).toBe('529.9');
    expect(mascaraCPF('529.982.247-25999')).toBe('529.982.247-25');
  });

  it('mascaraTelefone fixo e celular', () => {
    expect(mascaraTelefone('1134567890')).toBe('(11) 3456-7890');
    expect(mascaraTelefone('11987654321')).toBe('(11) 98765-4321');
    expect(mascaraTelefone('11')).toBe('11');
    expect(mascaraTelefone('119')).toBe('(11) 9');
    expect(mascaraTelefone(undefined)).toBe('');
  });

  it('validarCPF', () => {
    expect(validarCPF('52998224725')).toBe(true);
    expect(validarCPF(CPF_PACIENTE)).toBe(true);
    expect(validarCPF('52998224724')).toBe(false);
    expect(validarCPF('11111111111')).toBe(false);
    expect(validarCPF('123')).toBe(false);
  });

  it('semVazios troca "" por null e preserva false e 0', () => {
    expect(semVazios({ a: '', b: false, c: 0, d: 'x' })).toEqual({ a: null, b: false, c: 0, d: 'x' });
  });

  it('fimDoMes completa AAAA-MM com o último dia', () => {
    expect(fimDoMes('2027-02')).toBe('2027-02-28');
    expect(fimDoMes('2028-02')).toBe('2028-02-29');
    expect(fimDoMes('2027-12-31')).toBe('2027-12-31');
    expect(fimDoMes('')).toBe('');
  });
});

describe('datas de calendário', () => {
  it('hojeNaClinica usa America/Sao_Paulo, não UTC', () => {
    // 23/11 às 23h30 em São Paulo — em UTC já é 24/11.
    expect(hojeNaClinica(new Date('2026-11-24T02:30:00Z'))).toBe('2026-11-23');
    expect(hojeNaClinica(new Date('2026-11-24T03:00:00Z'))).toBe('2026-11-24');
  });

  it.each([
    ['2008-11-23', 18], // aniversário no dia
    ['2008-11-24', 17], // véspera
    ['2008-11-22', 18],
    ['2008-12-01', 17],
    ['2026-11-23', 0],
  ])('calcularIdade(%s) em 23/11/2026 = %i', (nasc, idade) => {
    expect(calcularIdade(nasc, HOJE)).toBe(idade);
  });

  it('calcularIdade: nascido em 29/02 completa ano em 01/03', () => {
    expect(calcularIdade('2008-02-29', '2026-02-28')).toBe(17);
    expect(calcularIdade('2008-02-29', '2026-03-01')).toBe(18);
  });

  it('calcularIdade aceita data com hora vinda da API e rejeita lixo', () => {
    expect(calcularIdade('2010-05-01T00:00:00', '2026-05-01')).toBe(16);
    expect(calcularIdade('', HOJE)).toBeNull();
    expect(calcularIdade('01/05/2010', HOJE)).toBeNull();
  });

  it('não sofre do bug de new Date("AAAA-MM-DD") em São Paulo', () => {
    // A forma antiga: em UTC-3 isto é 30/04 às 21h.
    expect(new Date('2010-05-01').getDate()).toBe(30);
    expect(calcularIdade('2010-05-01', '2026-05-01')).toBe(16);
    expect(formatarDataCalendario('2010-05-01')).toBe('01/05/2010');
  });

  it('ehMenor', () => {
    expect(ehMenor('2008-11-24', HOJE)).toBe(true);
    expect(ehMenor('2008-11-23', HOJE)).toBe(false);
    expect(ehMenor('', HOJE)).toBe(false);
    expect(ehMenor('2030-01-01', HOJE)).toBe(false);
  });
});

describe('validarPaciente', () => {
  it('adulto completo sem responsável é válido', () => {
    expect(validarPaciente(adulto(), HOJE)).toEqual({});
  });

  it('nome, CPF e WhatsApp continuam obrigatórios', () => {
    const e = validarPaciente(adulto({ nome: ' ', cpf: '', whatsapp: '' }), HOJE);
    expect(e.nome).toBe('Nome obrigatório.');
    expect(e.cpf).toBe('CPF obrigatório.');
    expect(e.whatsapp).toBe('WhatsApp obrigatório.');
  });

  describe('regra 1 — data de nascimento', () => {
    it('obrigatória', () => {
      expect(validarPaciente(adulto({ dataNascimento: '' }), HOJE).dataNascimento)
        .toBe('Data de nascimento obrigatória.');
    });
    it('não pode ser futura; hoje é aceito', () => {
      expect(validarPaciente(adulto({ dataNascimento: '2026-11-24' }), HOJE).dataNascimento)
        .toBe('Data de nascimento não pode ser futura.');
      expect(validarPaciente(adulto({ dataNascimento: HOJE, ...responsavel }), HOJE)).toEqual({});
    });
    it('130 anos é aceito, 131 não', () => {
      expect(validarPaciente(adulto({ dataNascimento: '1895-11-24' }), HOJE)).toEqual({});
      expect(validarPaciente(adulto({ dataNascimento: '1895-11-23' }), HOJE).dataNascimento)
        .toMatch(/acima de 130 anos/);
    });
  });

  describe('regra 2 — menor exige responsável', () => {
    it('menor sem responsável: os 4 campos, nessa ordem', () => {
      const e = validarPaciente(adulto({ dataNascimento: '2015-03-10' }), HOJE);
      expect(Object.keys(e)).toEqual(['responsavelNome', 'responsavelCpf', 'responsavelParentesco', 'responsavelTelefone']);
    });
    it('véspera dos 18 ainda exige; no dia dos 18 não', () => {
      expect(validarPaciente(adulto({ dataNascimento: '2008-11-24' }), HOJE).responsavelNome).toBeDefined();
      expect(validarPaciente(adulto({ dataNascimento: '2008-11-23' }), HOJE)).toEqual({});
    });
    it('menor com responsável completo é válido', () => {
      expect(validarPaciente(adulto({ dataNascimento: '2015-03-10', ...responsavel }), HOJE)).toEqual({});
    });
    it('sem data, não exige responsável (o erro fica na data)', () => {
      expect(Object.keys(validarPaciente(adulto({ dataNascimento: '' }), HOJE))).toEqual(['dataNascimento']);
    });
  });

  describe('regra 3 — CPF do responsável', () => {
    it('dígito verificador inválido', () => {
      expect(validarPaciente(adulto({ ...responsavel, responsavelCpf: '111.444.777-36' }), HOJE).responsavelCpf)
        .toBe('CPF do responsável inválido.');
    });
    it('igual ao do paciente, com ou sem máscara', () => {
      expect(validarPaciente(adulto({ ...responsavel, responsavelCpf: '52998224725' }), HOJE).responsavelCpf)
        .toBe('CPF do responsável deve ser diferente do CPF do paciente.');
    });
  });

  describe('regra 4 — adulto: responsável opcional, mas válido', () => {
    it('parcial é válido', () => {
      expect(validarPaciente(adulto({ responsavelNome: 'Maria' }), HOJE)).toEqual({});
    });
    it('preenchido inválido aponta cada campo', () => {
      const e = validarPaciente(adulto({
        responsavelCpf: '123.456.789-00', responsavelParentesco: 'Vizinho', responsavelTelefone: '(11) 9876',
      }), HOJE);
      expect(e).toEqual({
        responsavelCpf:        'CPF do responsável inválido.',
        responsavelParentesco: 'Parentesco inválido.',
        responsavelTelefone:   'Telefone do responsável incompleto — informe DDD e número.',
      });
    });
    it('aceita todos os parentescos da lista', () => {
      for (const p of PARENTESCOS)
        expect(validarPaciente(adulto({ ...responsavel, responsavelParentesco: p }), HOJE)).toEqual({});
    });
  });

  describe('regra 5 — contato de emergência', () => {
    it('só parentesco exige nome e telefone', () => {
      expect(Object.keys(validarPaciente(adulto({ emergenciaParentesco: 'Irmão(ã)' }), HOJE)))
        .toEqual(['emergenciaNome', 'emergenciaTelefone']);
    });
    it('nome e telefone sem parentesco é válido', () => {
      expect(validarPaciente(adulto({ emergenciaNome: 'João', emergenciaTelefone: '(11) 3333-4444' }), HOJE)).toEqual({});
    });
    it('telefone incompleto', () => {
      expect(validarPaciente(adulto({ emergenciaNome: 'João', emergenciaTelefone: '(11) 3333' }), HOJE).emergenciaTelefone)
        .toMatch(/incompleto/);
    });
  });

  describe('regra 6 — telefones com 10 ou 11 dígitos', () => {
    it.each([
      ['(11) 3333-4444', true], ['(11) 98765-4321', true], ['98765-4321', false], ['(11) 9876', false],
    ])('%s → válido=%s', (tel, ok) => {
      expect(!validarPaciente(adulto({ whatsapp: tel }), HOJE).whatsapp).toBe(ok);
      expect(!validarPaciente(adulto({ telefone: tel }), HOJE).telefone).toBe(ok);
    });
  });
});

describe('validarPaciente — CPF do paciente na edição', () => {
  const legado = '123.456.789-00'; // CPF antigo, dígitos inválidos

  it('na criação (sem cpfOriginal) o CPF inválido é erro', () => {
    expect(validarPaciente(adulto({ cpf: legado }), HOJE).cpf).toBe('CPF inválido.');
  });

  it('mantido na edição, mesmo inválido, não bloqueia (com ou sem máscara)', () => {
    expect(validarPaciente(adulto({ cpf: legado }), HOJE, { cpfOriginal: '12345678900' })).toEqual({});
  });

  it('trocado na edição para CPF inválido é erro; para válido passa', () => {
    expect(validarPaciente(adulto({ cpf: '123.456.789-01' }), HOJE, { cpfOriginal: '12345678900' }).cpf)
      .toBe('CPF inválido.');
    expect(validarPaciente(adulto({ cpf: CPF_PACIENTE }), HOJE, { cpfOriginal: '12345678900' })).toEqual({});
  });
});

describe('CPF do paciente opcional para menor com responsável', () => {
  const menorSemCpf = extra => adulto({ cpf: '', dataNascimento: '2015-03-10', ...extra });

  it('menor sem CPF com responsável de CPF válido: válido', () => {
    expect(cpfOpcional(menorSemCpf(responsavel), HOJE)).toBe(true);
    expect(validarPaciente(menorSemCpf(responsavel), HOJE)).toEqual({});
  });

  it('menor sem CPF e sem responsável: CPF obrigatório explicando a exceção', () => {
    const e = validarPaciente(menorSemCpf(), HOJE);
    expect(e.cpf).toBe('CPF obrigatório — ou informe o responsável legal com CPF válido.');
    expect(e.responsavelCpf).toBeDefined();
  });

  it('menor sem CPF com CPF do responsável inválido: CPF obrigatório', () => {
    expect(cpfOpcional(menorSemCpf({ ...responsavel, responsavelCpf: '111.444.777-36' }), HOJE)).toBe(false);
  });

  it('adulto sem CPF: obrigatório mesmo com responsável', () => {
    expect(validarPaciente(adulto({ cpf: '', ...responsavel }), HOJE).cpf).toBe('CPF obrigatório.');
  });

  it('no dia dos 18 o CPF volta a ser obrigatório', () => {
    expect(validarPaciente(menorSemCpf({ ...responsavel, dataNascimento: '2008-11-23' }), HOJE).cpf).toBe('CPF obrigatório.');
  });

  it('payload manda cpf null', () => {
    expect(montarPayload(menorSemCpf(responsavel)).cpf).toBeNull();
  });
});

describe('abas', () => {
  it('abaDoCampo', () => {
    expect(abaDoCampo('dataNascimento')).toBe('dados');
    expect(abaDoCampo('emergenciaTelefone')).toBe('responsavel');
  });

  it('primeiraAbaComErro segue a ordem das abas, não a do objeto', () => {
    expect(primeiraAbaComErro({ responsavelNome: 'x', whatsapp: 'y' })).toBe('contato');
    expect(primeiraAbaComErro({ emergenciaNome: 'x', dataNascimento: 'y' })).toBe('dados');
    expect(primeiraAbaComErro({ responsavelCpf: 'x' })).toBe('responsavel');
    expect(primeiraAbaComErro({ nome: undefined })).toBeNull();
    expect(primeiraAbaComErro({})).toBeNull();
  });
});

describe('formDoPaciente / montarPayload', () => {
  const daApi = {
    id: 'abc', ativo: true, convenioNome: 'Particular', criadoEm: '2026-01-01T00:00:00Z',
    nome: 'Ana', cpf: '52998224725', dataNascimento: '2015-03-10',
    whatsapp: '11981797291', telefone: null, notificaWhatsapp: true,
    responsavelNome: 'Maria', responsavelCpf: '11144477735', responsavelParentesco: 'Mãe',
    responsavelTelefone: '1134567890',
    emergenciaNome: null, emergenciaParentesco: null, emergenciaTelefone: '11987654321',
    convenioId: '30000000-0000-0000-0000-000000000001', validadeCarteirinha: null,
  };

  it('formDoPaciente mantém só campos do form, com máscaras e sem null', () => {
    const f = formDoPaciente(daApi);
    expect(Object.keys(f).sort()).toEqual(Object.keys(FORM_VAZIO).sort());
    expect(f.cpf).toBe('529.982.247-25');
    expect(f.responsavelCpf).toBe('111.444.777-35');
    expect(f.responsavelTelefone).toBe('(11) 3456-7890');
    expect(f.emergenciaTelefone).toBe('(11) 98765-4321');
    expect(f.telefone).toBe('');
    expect(f.emergenciaNome).toBe('');
  });

  it('montarPayload envia só campos do form, dígitos e null para vazio', () => {
    const payload = montarPayload({ ...formDoPaciente(daApi), validadeCarteirinha: '2027-02', extra: 'x' });
    expect(Object.keys(payload).sort()).toEqual(Object.keys(FORM_VAZIO).sort());
    expect(payload).not.toHaveProperty('id');
    expect(payload).not.toHaveProperty('convenioNome');
    expect(payload.cpf).toBe('52998224725');
    expect(payload.responsavelCpf).toBe('11144477735');
    expect(payload.responsavelTelefone).toBe('1134567890');
    expect(payload.emergenciaTelefone).toBe('11987654321');
    expect(payload.telefone).toBeNull();
    expect(payload.emergenciaNome).toBeNull();
    expect(payload.notificaWhatsapp).toBe(true);
    expect(payload.validadeCarteirinha).toBe('2027-02-28');
  });
});
