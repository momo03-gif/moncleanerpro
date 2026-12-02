import { describe, it, expect } from 'vitest';
import { bilanParActivite } from './activite';

describe('bilanParActivite — ménage et services séparés', () => {
  const missions = [
    { status: 'completed', service: 'cleaning' as const, price: 50, cleanerGain: 20 },
    { status: 'completed', service: 'delivery' as const, price: 0, cleanerGain: 5 },
    { status: 'completed', service: 'repair' as const, price: 37.5, cleanerGain: 22.5, actualDurationMinutes: 75, errandSpent: 24 },
    { status: 'completed', service: 'errand' as const, price: 20, cleanerGain: 12, actualDurationMinutes: 40 },
    { status: 'pending', service: 'repair' as const, price: 99, cleanerGain: 99 },
  ];
  const { menage, services } = bilanParActivite(missions);

  it('le ménage garde ses revenus ; la livraison n\'y ajoute que son coût', () => {
    expect(menage).toMatchObject({ missions: 2, revenus: 50, salaires: 25, marge: 25 });
  });

  it('interventions et courses à part, matériel hors chiffre d\'affaires', () => {
    expect(services).toMatchObject({ missions: 2, revenus: 57.5, salaires: 34.5, marge: 23, minutes: 115, materiel: 24 });
  });

  it('les missions non terminées ne comptent pas', () => {
    expect(services.revenus).toBe(57.5);
  });
});
