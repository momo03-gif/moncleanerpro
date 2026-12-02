// ── Ce qu'on gagne, par activité (logique PURE) ──────────────────────────────
// Le ménage et les services (intervention technique, course / achat) ne se
// lisent pas pareil : le ménage a un prix par logement, les services se
// facturent au temps réel. On les sépare partout où l'on parle de revenus.
//
// Revenus = prix client des missions TERMINÉES et facturables (la livraison
// n'est jamais facturée). Le matériel acheté pour un service est refacturé au
// prix du ticket : c'est un remboursement, hors chiffre d'affaires — affiché à
// part, jamais additionné aux revenus.

import { estFacturable, estServiceHoraire } from './service';
import { coutMainOeuvre } from './pay';
import type { MissionService } from './types';

export interface MissionActivite {
  status: string;
  service?: MissionService | null;
  price?: number | null;
  cleanerGain?: number | null;
  prestataireGain?: number | null;
  missionDurationMinutes?: number | null;
  actualDurationMinutes?: number | null;
  errandSpent?: number | null;
}

export interface BilanActivite {
  missions: number;
  revenus: number;
  salaires: number;
  marge: number;
  /** Services seulement : minutes facturées et matériel refacturé (hors CA). */
  minutes: number;
  materiel: number;
}

const c = (v: number) => Math.round(v * 100) / 100;

/** Bilan des missions terminées, séparé entre ménage (et livraisons) et services. */
export function bilanParActivite(missions: MissionActivite[]): { menage: BilanActivite; services: BilanActivite } {
  const vide = (): BilanActivite => ({ missions: 0, revenus: 0, salaires: 0, marge: 0, minutes: 0, materiel: 0 });
  const menage = vide();
  const services = vide();
  for (const m of missions) {
    if (m.status !== 'completed') continue;
    const b = estServiceHoraire(m.service) ? services : menage;
    b.missions += 1;
    if (estFacturable(m.service)) b.revenus += Number(m.price) || 0;
    b.salaires += coutMainOeuvre(m);
    if (b === services) {
      b.minutes += Number(m.actualDurationMinutes ?? m.missionDurationMinutes) || 0;
      b.materiel += Number(m.errandSpent) || 0;
    }
  }
  for (const b of [menage, services]) {
    b.revenus = c(b.revenus); b.salaires = c(b.salaires); b.marge = c(b.revenus - b.salaires);
    b.materiel = c(b.materiel); b.minutes = Math.round(b.minutes);
  }
  return { menage, services };
}
