// ── Paiement cleaner ────────────────────────────────────────────────────────
// Règle unique : ce que MonCleanerPro paie au cleaner.
//   gain cleaner = taux horaire du cleaner × durée de la mission (minutes) / 60
//
// À NE PAS confondre avec la facturation client (missions.price / airbnbs.client_price),
// qui reste indépendante.

import type { MissionService } from './types';
import { serviceParts, estAuTemps, estServiceHoraire } from './service';

// Durées proposées en raccourci sur les formulaires (minutes).
export const DURATION_PRESETS = [15, 20, 30, 45, 60, 90, 120];

// Calcule le gain cleaner, arrondi au centime.
export function computeCleanerGain(hourlyRate: number, durationMinutes: number): number {
  const rate = Number(hourlyRate) || 0;
  const minutes = Number(durationMinutes) || 0;
  return Math.round((rate * minutes / 60) * 100) / 100;
}

// Prix client FACTURÉ pour un ménage hôtel / EHPAD selon le pointage.
// Règle : on facture le MAX du temps accordé et du temps réel. Un dépassement est
// facturé au réel ; un ménage plus rapide est facturé au temps convenu (jamais
// moins). Sans temps prévu ou sans prix de base → on renvoie le prix de base tel
// quel. (Ne s'applique PAS aux Airbnb : prix fixe par ménage.)
export function billableHotelPrice(basePrice: number, plannedMinutes: number, realMinutes: number): number {
  const base = Number(basePrice) || 0;
  const planned = Number(plannedMinutes) || 0;
  const real = Number(realMinutes) || 0;
  if (base <= 0 || planned <= 0) return base;
  return Math.round(base * Math.max(1, real / planned) * 100) / 100;
}

/**
 * Ce que la mission COÛTE en main-d'œuvre : le gain du cleaner de l'équipe, ou
 * ce qu'on doit au prestataire à qui elle a été confiée (ses agents ont un gain
 * à 0 — on paie le prestataire, pas eux). À utiliser pour les marges et la
 * comptabilité ; la paie d'un cleaner reste cleanerGain.
 */
export function coutMainOeuvre(m: { cleanerGain?: number | null; prestataireGain?: number | null }): number {
  return (Number(m.cleanerGain) || 0) + (Number(m.prestataireGain) || 0);
}

// Gain d'une mission selon sa prestation :
//   ménage   → taux horaire × durée / 60
//   livraison → montant fixe par livraison (delivery_rate)
//   ménage + livraison (même personne) → les deux s'additionnent
export function computeMissionGain(params: {
  service?: MissionService | null;
  hourlyRate: number;
  deliveryRate: number;
  durationMinutes: number;
  /** Prime fixe (course / achat : cf. lib/course.ts). */
  bonus?: number;
  /** Taux « services » du cleaner (intervention, course). Vide → son taux habituel. */
  serviceRate?: number | null;
}): number {
  const parts = serviceParts(params.service);
  let gain = Math.max(0, Number(params.bonus) || 0);
  // Ménage ou intervention : au temps passé.
  if (estAuTemps(params.service)) gain += tauxEffectif(params.service, params.hourlyRate, params.serviceRate) * (Number(params.durationMinutes) || 0) / 60;
  if (parts.delivery) gain += Number(params.deliveryRate) || 0;
  return Math.round(gain * 100) / 100;
}

/** Taux horaire appliqué au cleaner : son taux « services » sur une intervention ou une course, s'il en a un. */
export function tauxEffectif(service: MissionService | string | null | undefined, hourlyRate: number, serviceRate?: number | null): number {
  const s = Number(serviceRate) || 0;
  return estServiceHoraire(service) && s > 0 ? s : (Number(hourlyRate) || 0);
}

/** Prix client d'un service au temps : taux horaire client × minutes / 60, au centime. */
export function prixAuTemps(tauxClient: number, minutes: number): number {
  return Math.round((Number(tauxClient) || 0) * Math.max(0, Number(minutes) || 0) / 60 * 100) / 100;
}

// ── Dépassement du temps accordé (pointage) ────────────────────────────────────
// Règle de l'utilisateur (novembre 2026) : on ne paie QUE le temps accordé.
// Un dépassement de plus de 5 min devient une demande de temps supplémentaire ;
// acceptée par l'admin, elle s'ajoute au temps accordé (et donc à la paie).
// Jusqu'à 5 min, rien n'est demandé : le temps accordé suffit.
export const TOLERANCE_DEPASSEMENT_MIN = 5;

/** Minutes payées (le temps accordé) et minutes à faire valider, pour un temps pointé. */
export function tempsRetenu(plannedMinutes: number, realMinutes: number): { payees: number; aValider: number } {
  const planned = Math.max(0, Math.round(Number(plannedMinutes) || 0));
  const real = Math.max(0, Math.round(Number(realMinutes) || 0));
  // Sans temps accordé, il n'y a rien à quoi se tenir : le pointage fait foi.
  if (planned <= 0) return { payees: real, aValider: 0 };
  return { payees: planned, aValider: real > planned + TOLERANCE_DEPASSEMENT_MIN ? real - planned : 0 };
}
