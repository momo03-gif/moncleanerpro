import { describe, it, expect } from 'vitest';
import { computeMissionGain, tauxEffectif, prixAuTemps } from './pay';
import { prixClientTotal } from './course';

describe('Services hors ménage (intervention, course) : au temps', () => {
  it('le cleaner est payé à son taux « services » sur une intervention ou une course', () => {
    expect(tauxEffectif('repair', 12, 18)).toBe(18);
    expect(tauxEffectif('errand', 12, 18)).toBe(18);
  });

  it('sans taux « services », son taux habituel', () => {
    expect(tauxEffectif('repair', 12, null)).toBe(12);
    expect(tauxEffectif('repair', 12, 0)).toBe(12);
  });

  it('le ménage garde toujours le taux ménage', () => {
    expect(tauxEffectif('cleaning', 12, 18)).toBe(12);
    expect(computeMissionGain({ service: 'cleaning', hourlyRate: 12, deliveryRate: 0, durationMinutes: 60, serviceRate: 18 })).toBe(12);
  });

  it('gain intervention = taux services × temps (+ prime de course)', () => {
    expect(computeMissionGain({ service: 'repair', hourlyRate: 12, deliveryRate: 0, durationMinutes: 90, serviceRate: 18 })).toBe(27);
    expect(computeMissionGain({ service: 'errand', hourlyRate: 12, deliveryRate: 0, durationMinutes: 30, serviceRate: 18, bonus: 5 })).toBe(14);
  });

  it('prix client = taux client × temps réel, au centime', () => {
    expect(prixAuTemps(40, 75)).toBe(50);
    expect(prixAuTemps(35, 47)).toBe(27.42);
    expect(prixAuTemps(0, 60)).toBe(0);
  });

  it('le client paie le temps + le matériel au prix du ticket (intervention comme course)', () => {
    expect(prixClientTotal({ service: 'repair', price: 50, errandSpent: 23.9 })).toBe(73.9);
    expect(prixClientTotal({ service: 'errand', price: 20, errandSpent: 10 })).toBe(30);
    expect(prixClientTotal({ service: 'cleaning', price: 40, errandSpent: 10 })).toBe(40);
  });
});
