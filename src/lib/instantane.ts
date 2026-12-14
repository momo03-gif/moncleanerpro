// ── Affichage instantané des écrans (comme une app native) ──────────────────
//
// Chaque écran principal garde sur le téléphone la DERNIÈRE version de ses
// données. À l'ouverture, on l'affiche tout de suite, puis le chargement réseau
// habituel la remplace dès qu'il répond (« stale-while-revalidate »). C'est ce
// que font WhatsApp & co : on voit d'abord ce qu'on avait, puis ça se met à jour.
//
// Deux niveaux :
//   - mémoire : instantané pendant la navigation dans l'app (aucune attente) ;
//   - IndexedDB (lib/offline/store) : survit à la fermeture de l'app.
//
// Sécurité : la clé contient l'id du compte (jamais de données d'un autre
// compte), et tout est effacé à la déconnexion (AuthContext → viderInstantanes
// + effacerDonneesHorsLigne, qui vide le même magasin IndexedDB).
//
// Règle d'usage : l'instantané n'est qu'un AFFICHAGE d'attente. Il ne doit
// jamais écraser des données fraîches : utiliser `frais` (cf. useInstantane).

import { lireCache, ecrireCache } from '@/lib/offline/store';

const memoire = new Map<string, unknown>();
const PREFIXE = 'instantane:';

export function cleInstantane(ecran: string, compteId: string | null | undefined): string | null {
  return compteId ? `${PREFIXE}${ecran}:${compteId}` : null;
}

/** Lecture : mémoire d'abord (immédiat), sinon téléphone (IndexedDB). */
export async function lireInstantane<T>(cle: string | null): Promise<T | null> {
  if (!cle) return null;
  if (memoire.has(cle)) return memoire.get(cle) as T;
  const v = await lireCache<T>(cle);
  if (v != null) memoire.set(cle, v);
  return v;
}

/** Lecture mémoire seule (synchrone) : pour initialiser un état sans attendre. */
export function lireInstantaneMemoire<T>(cle: string | null): T | null {
  return cle && memoire.has(cle) ? (memoire.get(cle) as T) : null;
}

/** Enregistre la dernière version (non bloquant, best-effort). */
export function ecrireInstantane(cle: string | null, valeur: unknown): void {
  if (!cle) return;
  memoire.set(cle, valeur);
  void ecrireCache(cle, valeur);
}

/** À la déconnexion : rien ne doit rester (téléphone prêté ou partagé). */
export function viderInstantanes(): void {
  memoire.clear();
}

function estEntierementVide(v: unknown): boolean {
  if (v == null) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') {
    const valeurs = Object.values(v as Record<string, unknown>);
    return valeurs.length > 0 && valeurs.every(x => x == null || (Array.isArray(x) && x.length === 0));
  }
  return false;
}

/**
 * Branche l'instantané sur un écran.
 *   const { frais, afficherInstantane } = …
 * - `afficherInstantane(appliquer)` : à appeler au montage ; applique la dernière
 *   version gardée SI le réseau n'a pas encore répondu.
 * - `marquerFrais()` : à appeler dès que les vraies données sont arrivées.
 * Implémenté sans hook React pour rester utilisable dans n'importe quel effet.
 */
export function creerInstantane<T>(cle: string | null) {
  let frais = false;
  return {
    marquerFrais(valeur: T) {
      frais = true;
      // Les fonctions de chargement renvoient des listes VIDES en cas de panne
      // réseau (elles avalent l'erreur). On ne remplace donc pas la version
      // gardée par un résultat entièrement vide, ni hors connexion.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (estEntierementVide(valeur)) return;
      ecrireInstantane(cle, valeur);
    },
    async afficherInstantane(appliquer: (v: T) => void): Promise<boolean> {
      const v = await lireInstantane<T>(cle);
      if (v == null || frais) return false;
      appliquer(v);
      return true;
    },
  };
}
