import { describe, it, expect } from 'vitest';
import { relanceDue, type FactureARelancer } from './relancesFacturesRegle';

const base: FactureARelancer = { status: 'issued', paidAt: null, dueDate: '2027-01-31', recipientEmail: 'a@b.fr',
  relancesAuto: true, relance1At: null, relance2At: null };

describe('relanceDue', () => {
  it('rien avant ni le jour de l’échéance', () => {
    expect(relanceDue(base, '2027-01-30')).toBeNull();
    expect(relanceDue(base, '2027-01-31')).toBeNull();
  });
  it('1re relance le lendemain de l’échéance', () => {
    expect(relanceDue(base, '2027-02-01')).toBe(1);
  });
  it('2e relance 15 jours après la 1re, jamais de 3e', () => {
    const r1 = { ...base, relance1At: '2027-02-01T07:00:00Z' };
    expect(relanceDue(r1, '2027-02-15')).toBeNull();
    expect(relanceDue(r1, '2027-02-16')).toBe(2);
    expect(relanceDue({ ...r1, relance2At: '2027-02-16T07:00:00Z' }, '2027-04-01')).toBeNull();
  });
  it('jamais une facture payée, exclue, sans échéance ou sans adresse', () => {
    expect(relanceDue({ ...base, status: 'paid' }, '2027-03-01')).toBeNull();
    expect(relanceDue({ ...base, paidAt: '2027-02-01' }, '2027-03-01')).toBeNull();
    expect(relanceDue({ ...base, relancesAuto: false }, '2027-03-01')).toBeNull();
    expect(relanceDue({ ...base, dueDate: null }, '2027-03-01')).toBeNull();
    expect(relanceDue({ ...base, recipientEmail: null }, '2027-03-01')).toBeNull();
  });
});
