import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { notifyAdminsSync } from './notificationEvents';
import { aujourdhuiParis, dansJoursParis } from './dateParis';

// Point du soir pour l'admin : ce qui risque de passer à la trappe.
//
// Le 29/12/2026, 12 ménages du lendemain n'avaient pas d'intervenant et 8
// missions passées n'avaient jamais été clôturées (3 interventions non
// facturées). Rien ne le signalait : il fallait ouvrir le planning et compter.

/** Les données de démonstration ne doivent pas encombrer le point. */
const estDemo = (nom?: string | null) => /d[ée]mo/i.test(nom ?? '');

type Ligne = { id: string; service: string | null; cleaner_id: string | null; prestataire_id?: string | null;
  date_from: string; status: string; airbnbs: { name?: string | null } | null };

const nomDe = (m: Ligne) => (m.airbnbs?.name ?? 'un logement').trim();

function liste(noms: string[], max = 5): string {
  const uniques = [...new Set(noms)];
  return uniques.length <= max ? uniques.join(', ') : `${uniques.slice(0, max).join(', ')} et ${uniques.length - max} autre(s)`;
}

export async function envoyerPointAdmin(supabase: SupabaseClient): Promise<{ sansIntervenant: number; nonCloturees: number }> {
  const demain = dansJoursParis(1);
  const today = aujourdhuiParis();
  const il30 = dansJoursParis(-30);

  const { data: demainBrut } = await supabase.from('missions')
    .select('id, service, cleaner_id, prestataire_id, date_from, status, airbnbs(name)')
    .eq('date_from', demain).eq('status', 'pending').is('cleaner_id', null);
  const sansIntervenant = ((demainBrut ?? []) as unknown as Ligne[])
    .filter(m => !m.prestataire_id && (m.service ?? 'cleaning').includes('cleaning') && !estDemo(m.airbnbs?.name));

  const { data: passeBrut } = await supabase.from('missions')
    .select('id, service, cleaner_id, date_from, status, airbnbs(name)')
    .lt('date_from', today).gte('date_from', il30)
    .in('status', ['pending', 'assigned', 'in_progress']);
  const nonCloturees = ((passeBrut ?? []) as unknown as Ligne[]).filter(m => !estDemo(m.airbnbs?.name));

  if (sansIntervenant.length) {
    const n = sansIntervenant.length;
    await notifyAdminsSync(`${n} ménage${n > 1 ? 's' : ''} de demain sans intervenant`,
      `À assigner pour demain : ${liste(sansIntervenant.map(nomDe))}.`);
  }
  if (nonCloturees.length) {
    const n = nonCloturees.length;
    const interventions = nonCloturees.filter(m => m.service === 'repair').length;
    await notifyAdminsSync(`${n} mission${n > 1 ? 's' : ''} passée${n > 1 ? 's' : ''} jamais clôturée${n > 1 ? 's' : ''}`,
      `Encore ouvertes : ${liste(nonCloturees.map(nomDe))}.`
      + (interventions ? ` Dont ${interventions} intervention${interventions > 1 ? 's' : ''} : tant qu'elle n'est pas clôturée, elle n'est ni facturée ni payée.` : ''));
  }
  return { sansIntervenant: sansIntervenant.length, nonCloturees: nonCloturees.length };
}
