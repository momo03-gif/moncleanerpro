import { describe, it, expect } from 'vitest';
import { pointsAVoir, resumeRapport } from './rapportClient';

describe('compte-rendu client', () => {
  it('rien à signaler quand le rapport est vide', () => {
    expect(resumeRapport(null)).toBe('Rien à signaler.');
    expect(pointsAVoir({ consumables: [] })).toBe(0);
  });
  it('résume dégât, consommables et objet oublié', () => {
    const r = { issues: 'robinet qui fuit', consumables: ['Savon', 'Éponges'], lostFound: 'chargeur' };
    expect(pointsAVoir(r)).toBe(3);
    expect(resumeRapport(r)).toBe('Un dégât signalé, 2 consommables à racheter et un objet oublié.');
  });
  it('une note libre de consommables compte comme un point', () => {
    expect(pointsAVoir({ consumablesNote: 'sel lave-vaisselle' })).toBe(1);
  });
});
