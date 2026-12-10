// ── Compte-rendu de ménage côté client — logique PURE ─────────────────────────
//
// Le résumé d'une ligne d'un compte-rendu : ce que le client doit savoir tout de
// suite (dégât, consommables, objet oublié), ou « Rien à signaler ». Sert à la
// en tête de la page du ménage côté client.
//
// Le compte-rendu reste DANS l'espace client (pas d'email).
// Règle métier : le client ne doit jamais connaître la durée d'un ménage —
// aucun horaire de début ni de fin dans ce qui lui est montré.

export interface RapportResumable {
  issues?: string | null;
  consumables?: string[] | null;
  consumablesNote?: string | null;
  lostFound?: string | null;
}

/** Nombre de points qui demandent une action du client. */
export function pointsAVoir(r: RapportResumable | null | undefined): number {
  if (!r) return 0;
  let n = 0;
  if (r.issues?.trim()) n++;
  if ((r.consumables?.length ?? 0) > 0 || r.consumablesNote?.trim()) n++;
  if (r.lostFound?.trim()) n++;
  return n;
}

/** Résumé d'une ligne : « Un dégât signalé et 3 consommables à racheter. » */
export function resumeRapport(r: RapportResumable | null | undefined): string {
  const parts: string[] = [];
  if (r?.issues?.trim()) parts.push('un dégât signalé');
  const n = r?.consumables?.length ?? 0;
  if (n > 0 || r?.consumablesNote?.trim()) parts.push(n > 1 ? `${n} consommables à racheter` : 'consommables à racheter');
  if (r?.lostFound?.trim()) parts.push('un objet oublié');
  if (parts.length === 0) return 'Rien à signaler.';
  const txt = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`;
  return txt.charAt(0).toUpperCase() + txt.slice(1) + '.';
}
