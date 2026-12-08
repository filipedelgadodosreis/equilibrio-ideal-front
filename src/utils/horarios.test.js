import { describe, it, expect } from 'vitest';
import { agoraNaClinica } from './horarios';

describe('agoraNaClinica', () => {
  it('hora de parede em America/Sao_Paulo', () => {
    expect(agoraNaClinica(new Date('2031-03-10T13:05:00Z'))).toEqual({ dia: '2031-03-10', hora: '10:05' });
    expect(agoraNaClinica(new Date('2031-03-11T02:30:00Z'))).toEqual({ dia: '2031-03-10', hora: '23:30' });
  });
});
