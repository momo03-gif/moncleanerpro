'use client';

import { useState, useEffect, useMemo } from 'react';
import type { Mission, MissionStatus } from '@/lib/types';
import { formatDuration, money } from '@/lib/format';
import { coutMainOeuvre } from '@/lib/pay';
import { prixClientTotal } from '@/lib/course';
import { libelleMois } from '@/lib/prestataireApi';
import Loading from '@/components/Loading';
import MissionPhotos from '@/components/MissionPhotos';

// ════════════════════════════════════════════════════════════════════════════
//  Interventions — l'onglet des interventions techniques et des courses /
//  achats. Une ligne par mission : qui l'a faite, pour qui, quoi. On l'ouvre
//  pour tout le détail : travail demandé, temps passé, taux, matériel (et qui
//  l'a payé), ce qui est facturé au client, ce que ça coûte, ce qu'on gagne,
//  et les photos (ticket compris).
// ════════════════════════════════════════════════════════════════════════════

type Filtre = 'avenir' | 'encours' | 'terminees' | 'toutes';
type Type = 'tous' | 'repair' | 'errand';

const STATUT: Record<MissionStatus, { label: string; couleur: string; fond: string }> = {
  pending: { label: 'À attribuer', couleur: '#9A6A1E', fond: '#C48A2A14' },
  accepted: { label: 'Attribuée', couleur: '#3F5A78', fond: '#4A6A8A14' },
  in_progress: { label: 'En cours', couleur: '#8A6A1E', fond: '#C9A84C1F' },
  completed: { label: 'Terminée', couleur: '#3F6B4F', fond: '#5A8A6A14' },
  cancelled: { label: 'Annulée', couleur: '#8A8078', fond: '#F2EFE9' },
};

const c2 = (v: number) => Math.round(v * 100) / 100;
const dateLongue = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const heure = (iso?: string) => iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '';
const client = (m: Mission) => m.partnerName || m.requestedBy || '';
const intervenant = (m: Mission) => m.cleanerName || m.assigneeName || '';
const travail = (m: Mission) => (m.service === 'repair' ? m.repairDetails : m.errandDetails) || '';
const minutesReelles = (m: Mission) => Math.round(m.actualDurationMinutes ?? 0);

export default function InterventionsPage() {
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [type, setType] = useState<Type>('tous');
  const [recherche, setRecherche] = useState('');
  const [ouverte, setOuverte] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      const { getErrandMissionsDB } = await import('@/lib/db');
      const lues = await getErrandMissionsDB();
      if (vivant) setMissions(lues);
    })();
    return () => { vivant = false; };
  }, []);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (missions ?? []).filter(m => {
      if (type !== 'tous' && m.service !== type) return false;
      if (filtre === 'avenir' && !(m.status === 'pending' || m.status === 'accepted')) return false;
      if (filtre === 'encours' && m.status !== 'in_progress') return false;
      if (filtre === 'terminees' && m.status !== 'completed') return false;
      if (filtre === 'toutes' && m.status === 'cancelled') return false;
      if (!q) return true;
      return [m.property, m.address, client(m), intervenant(m), m.prestataireName, travail(m)]
        .some(v => (v ?? '').toLowerCase().includes(q));
    });
  }, [missions, filtre, type, recherche]);

  // Ce mois-ci, sur les terminées.
  const mois = new Date().toISOString().slice(0, 7);
  const bilan = useMemo(() => {
    const t = (missions ?? []).filter(m => m.status === 'completed' && m.date.startsWith(mois));
    const facture = c2(t.reduce((s, m) => s + (Number(m.price) || 0), 0));
    const cout = c2(t.reduce((s, m) => s + coutMainOeuvre(m), 0));
    return {
      nb: t.length, facture, cout, gain: c2(facture - cout),
      minutes: t.reduce((s, m) => s + minutesReelles(m), 0),
      ouvertes: (missions ?? []).filter(m => m.status === 'pending' || m.status === 'accepted' || m.status === 'in_progress').length,
    };
  }, [missions, mois]);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Interventions</h1>
        <p className="text-sm mt-1" style={{ color: '#A8A09A' }}>
          Interventions techniques et courses : qui a fait quoi, pour qui. Ouvrez une ligne pour le détail.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Tuile titre="À faire / en cours" valeur={String(bilan.ouvertes)} />
        <Tuile titre={`Terminées en ${libelleMois(mois).split(' ')[0]}`} valeur={String(bilan.nb)} sous={bilan.minutes > 0 ? `${formatDuration(bilan.minutes)} passées` : undefined} />
        <Tuile titre="Facturé (temps)" valeur={money(bilan.facture)} couleur="#5A8A6A" />
        <Tuile titre="Gain du mois" valeur={money(bilan.gain)} sous={`coût ${money(bilan.cout)}`} couleur={bilan.gain >= 0 ? '#1A1A1A' : '#B85A50'} />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex gap-1 p-1 rounded-2xl" style={{ backgroundColor: '#F5F3EF' }}>
          {([['toutes', 'Toutes'], ['avenir', 'À faire'], ['encours', 'En cours'], ['terminees', 'Terminées']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFiltre(k)} className="px-3 py-1.5 rounded-xl text-xs font-medium"
              style={{ backgroundColor: filtre === k ? '#FFFFFF' : 'transparent', color: filtre === k ? '#1A1A1A' : '#A8A09A' }}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1 p-1 rounded-2xl" style={{ backgroundColor: '#F5F3EF' }}>
          {([['tous', 'Tout'], ['repair', 'Interventions'], ['errand', 'Courses']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setType(k)} className="px-3 py-1.5 rounded-xl text-xs font-medium"
              style={{ backgroundColor: type === k ? '#FFFFFF' : 'transparent', color: type === k ? '#1A1A1A' : '#A8A09A' }}>{l}</button>
          ))}
        </div>
        <input value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Client, intervenant, logement…"
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border text-sm" style={{ borderColor: '#E8E4DC', color: '#1A1A1A', backgroundColor: '#FFFFFF' }} />
      </div>

      {missions === null ? <Loading variant="skeleton" rows={4} /> : liste.length === 0 ? (
        <div className="rounded-2xl border p-8 text-center" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-sm" style={{ color: '#7A7068' }}>Aucune intervention ici.</p>
        </div>
      ) : (
        <div className="rounded-2xl border overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          {liste.map(m => (
            <Ligne key={m.id} m={m} ouverte={ouverte === m.id} onToggle={() => setOuverte(o => (o === m.id ? null : m.id))} />
          ))}
        </div>
      )}
    </div>
  );
}

function Ligne({ m, ouverte, onToggle }: { m: Mission; ouverte: boolean; onToggle: () => void }) {
  const st = STATUT[m.status] ?? STATUT.pending;
  const qui = intervenant(m);
  const pourQui = client(m);
  return (
    <div className="border-b last:border-b-0" style={{ borderColor: '#F2EFE9' }}>
      <button onClick={onToggle} className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#FCFBF9]">
        <span className="text-xs tabular-nums shrink-0 pt-0.5 w-12" style={{ color: '#A8A09A' }}>
          {new Date(`${m.date}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm truncate" style={{ color: '#1A1A1A' }}>
            <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ backgroundColor: '#4A6A8A14', color: '#3F5A78' }}>
              {m.service === 'repair' ? 'Intervention' : 'Course'}
            </span>
            {m.property || travail(m) || '—'}
          </p>
          <p className="text-xs truncate mt-0.5" style={{ color: '#A8A09A' }}>
            <span style={{ color: qui ? '#7A7068' : '#C48A2A' }}>{qui || 'Personne attribuée'}</span>
            {m.prestataireName ? ` (${m.prestataireName})` : ''}
            {pourQui ? <> · pour <span style={{ color: '#7A7068' }}>{pourQui}</span></> : ''}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full" style={{ backgroundColor: st.fond, color: st.couleur }}>{st.label}</span>
          {m.status === 'completed' && (
            <p className="text-sm font-semibold tabular-nums mt-1" style={{ color: '#1A1A1A' }}>{money(prixClientTotal(m))}</p>
          )}
        </div>
        <svg className="shrink-0 mt-1 transition-transform" style={{ transform: ouverte ? 'rotate(180deg)' : 'none' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B5ADA5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {ouverte && <Detail m={m} />}
    </div>
  );
}

function Detail({ m }: { m: Mission }) {
  const termine = m.status === 'completed';
  const minutes = minutesReelles(m);
  const taux = Number(m.cleanerHourlyRateSnapshot) || 0;
  const tauxClient = minutes > 0 && (Number(m.price) || 0) > 0 ? c2((Number(m.price) / minutes) * 60) : 0;
  const materiel = Number(m.errandSpent) || 0;
  const cout = coutMainOeuvre(m);
  const gain = c2((Number(m.price) || 0) - cout);
  const avance = m.errandPaidBy === 'cleaner' && materiel > 0
    ? m.errandPayPeriod ? `avance de l’intervenant, ajoutée à sa paie de ${libelleMois(m.errandPayPeriod)}`
      : m.errandReimbursedAt ? 'avance de l’intervenant, remboursée à part' : 'avance de l’intervenant, à lui rembourser'
    : 'carte de la société';

  return (
    <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-3 gap-3" style={{ backgroundColor: '#FCFBF9' }}>
      <Bloc titre="Qui">
        <Info label="Intervenant" valeur={intervenant(m) || 'Personne attribuée'} />
        {m.prestataireName && <Info label="Prestataire" valeur={m.prestataireName} />}
        {taux > 0 && <Info label="Taux appliqué" valeur={`${money(taux)}/h`} />}
        {(Number(m.errandBonus) || 0) > 0 && <Info label="Prime de course" valeur={money(Number(m.errandBonus))} />}
      </Bloc>

      <Bloc titre="Pour qui">
        <Info label="Client" valeur={client(m) || '—'} />
        {m.property && <Info label="Logement / lieu" valeur={m.property} />}
        {m.address && <Info label="Adresse" valeur={m.address} />}
      </Bloc>

      <Bloc titre="Quand">
        <Info label="Date" valeur={`${dateLongue(m.date)}${m.time ? ` · ${m.time.slice(0, 5)}` : ''}`} />
        {m.startedAt && <Info label="Pointage" valeur={`${heure(m.startedAt)}${m.endedAt ? ` → ${heure(m.endedAt)}` : ' → en cours'}`} />}
        <Info label={termine ? 'Temps passé' : 'Temps estimé'} valeur={termine && minutes > 0 ? formatDuration(minutes) : m.missionDurationMinutes ? formatDuration(m.missionDurationMinutes) : '—'} />
      </Bloc>

      <div className="md:col-span-3">
        <Bloc titre="Le travail">
          <p className="text-sm whitespace-pre-wrap" style={{ color: '#4A4540' }}>{travail(m) || 'Pas de description.'}</p>
          {m.notes && <p className="text-xs mt-2 whitespace-pre-wrap" style={{ color: '#7A7068' }}>Note : {m.notes}</p>}
        </Bloc>
      </div>

      <div className="md:col-span-3">
        <Bloc titre="L’argent">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <div>
              <Info label={termine ? `Temps facturé${tauxClient ? ` (${money(tauxClient)}/h)` : ''}` : (m.service === 'repair' ? 'Temps accordé (facturé à la fin)' : 'Temps (au réel, à la fin)')} valeur={termine ? money(Number(m.price) || 0) : '—'} />
              <Info label="Matériel (prix du ticket)" valeur={materiel > 0 ? money(materiel) : 'Aucun'} />
              {materiel > 0 && <Info label="Payé par" valeur={avance} rouge={avance.endsWith('rembourser')} />}
              {termine && <Info label="Total facturé au client" valeur={money(prixClientTotal(m))} gras />}
            </div>
            {termine && (
              <div>
                <Info label={m.prestataireName ? 'Coût (prestataire)' : 'Coût (salaire intervenant)'} valeur={money(cout)} />
                <Info label="Gain sur le temps" valeur={money(gain)} gras rouge={gain < 0} />
                <p className="text-[11px] mt-1" style={{ color: '#B0A795' }}>Le matériel est refacturé au prix coûtant : il ne compte pas dans le gain.</p>
              </div>
            )}
          </div>
        </Bloc>
      </div>

      <div className="md:col-span-3">
        <MissionPhotos missionId={m.id} mode="viewer" />
      </div>
    </div>
  );
}

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-3 h-full" style={{ backgroundColor: '#FFFFFF', borderColor: '#EFEBE3' }}>
      <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: '#A8A09A' }}>{titre}</p>
      {children}
    </div>
  );
}

function Info({ label, valeur, gras, rouge }: { label: string; valeur: string; gras?: boolean; rouge?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-xs" style={{ color: '#A8A09A' }}>{label}</span>
      <span className={`text-sm text-right ${gras ? 'font-semibold' : ''}`} style={{ color: rouge ? '#B85A50' : '#1A1A1A' }}>{valeur}</span>
    </div>
  );
}

function Tuile({ titre, valeur, sous, couleur }: { titre: string; valeur: string; sous?: string; couleur?: string }) {
  return (
    <div className="rounded-2xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
      <p className="text-xs" style={{ color: '#A8A09A' }}>{titre}</p>
      <p className="text-xl font-bold mt-0.5" style={{ color: couleur ?? '#1A1A1A' }}>{valeur}</p>
      {sous && <p className="text-[11px] mt-0.5" style={{ color: '#A8A09A' }}>{sous}</p>}
    </div>
  );
}
