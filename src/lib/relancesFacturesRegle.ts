// Quelle relance envoyer pour une facture impayée ? (logique PURE, testée)
//
// Deux rappels, pas plus : un aimable le lendemain de l'échéance, un second
// 15 jours après. Au-delà, c'est une affaire d'appel téléphonique, pas d'email
// automatique. Une facture payée, sans échéance, sans adresse ou exclue
// (factures d'avant le 29/12/2026) n'est jamais relancée.

export const DELAI_RELANCE_2_JOURS = 15;

export interface FactureARelancer {
  status: string | null;
  paidAt: string | null;
  dueDate: string | null;      // AAAA-MM-JJ
  recipientEmail: string | null;
  relancesAuto: boolean;
  relance1At: string | null;
  relance2At: string | null;
}

const plusJours = (iso: string, n: number) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** 1 ou 2 = la relance à envoyer aujourd'hui ; null = rien. */
export function relanceDue(f: FactureARelancer, aujourdhui: string): 1 | 2 | null {
  if (!f.relancesAuto || f.status === 'paid' || f.paidAt || !f.dueDate || !f.recipientEmail) return null;
  if (aujourdhui <= f.dueDate) return null;                 // pas encore en retard
  if (!f.relance1At) return 1;
  if (!f.relance2At && aujourdhui >= plusJours(f.relance1At, DELAI_RELANCE_2_JOURS)) return 2;
  return null;
}
