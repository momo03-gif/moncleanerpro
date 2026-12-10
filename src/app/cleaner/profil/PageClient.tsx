'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useFeedback } from '@/contexts/FeedbackContext';
import { getMissionsForCleanerDB, getCleanerByUserId, updateCleanerStatusDB, updateCleanerAvailableDaysDB, updateCleanerLicensePlateDB } from '@/lib/db';
import type { Mission } from '@/lib/types';
import { moisParis } from '@/lib/dateParis';
import { serviceParts } from '@/lib/service';
import { formatDuration } from '@/lib/format';
import { missionStatusCfg, missionStatusLabel } from '@/lib/labels';
import Icon, { type IconName } from '@/components/Icon';
import { Card, SectionTitle } from '@/components/ui';
import MotivationPanel from './MotivationPanel';
import Loading from '@/components/Loading';
import DeleteAccountCard from '@/components/DeleteAccountCard';

type Statut = 'available' | 'busy' | 'offline';

// Ligne `cleaners` : seuls les champs lus ici.
type CleanerRow = {
  status?: Statut;
  phone?: string | null;
  can_deliver?: boolean;
  available_days?: string[] | null;
  license_plate?: string | null;
};

const STATUTS: { value: Statut; label: string; color: string }[] = [
  { value: 'available', label: 'Disponible', color: '#5A8A6A' },
  { value: 'busy',      label: 'En mission', color: '#C48A2A' },
  { value: 'offline',   label: 'Hors ligne', color: '#A8A09A' },
];

const JOURS = [
  { key: 'monday',    label: 'L', full: 'Lundi' },
  { key: 'tuesday',   label: 'M', full: 'Mardi' },
  { key: 'wednesday', label: 'M', full: 'Mercredi' },
  { key: 'thursday',  label: 'J', full: 'Jeudi' },
  { key: 'friday',    label: 'V', full: 'Vendredi' },
  { key: 'saturday',  label: 'S', full: 'Samedi' },
  { key: 'sunday',    label: 'D', full: 'Dimanche' },
];

const JOURS_DEFAUT = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

function dateCourte(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

function Raccourci({ href, icon, label, hint }: { href: string; icon: IconName; label: string; hint: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 min-h-[60px] active:bg-surface transition-colors">
      <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-gold-soft text-gold-ink"><Icon name={icon} size={18} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-xs text-muted truncate">{hint}</span>
      </span>
      <Icon name="chevronRight" size={16} className="text-muted" />
    </Link>
  );
}

export default function CleanerProfil() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [row, setRow] = useState<CleanerRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [jours, setJours] = useState<string[]>(JOURS_DEFAUT);
  const [plaque, setPlaque] = useState('');
  const [plaqueEnregistree, setPlaqueEnregistree] = useState('');
  const joursTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    Promise.all([getMissionsForCleanerDB(user.id), getCleanerByUserId(user.id)])
      .then(([m, c]) => {
        if (!alive) return;
        setMissions(m);
        setRow(c);
        if (c?.available_days?.length) setJours(c.available_days);
        if (c?.license_plate) { setPlaque(c.license_plate); setPlaqueEnregistree(c.license_plate); }
      })
      // Avant : une erreur réseau laissait l'écran de chargement indéfiniment.
      .catch(() => { if (alive) setErreur(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => () => { if (joursTimer.current) clearTimeout(joursTimer.current); }, []);

  if (!user) return null;
  if (loading) return <Loading className="p-5 pt-8 text-sm" />;

  const mois = moisParis();
  const terminees = missions.filter(m => m.status === 'completed');
  const duMois = terminees.filter(m => m.date.startsWith(mois));
  // Heures du mois = durées accordées (ajustements admin inclus) des ménages
  // terminés. Les livraisons, payées au forfait, sont comptées à part.
  const heuresMois = Math.round(duMois.filter(m => serviceParts(m.service).cleaning).reduce((s, m) => s + (m.duration || 0), 0) * 10) / 10;
  const livraisonsMois = duMois.filter(m => serviceParts(m.service).delivery).length;
  const livreur = row?.can_deliver ?? false;
  const afficherLivraisons = livreur || livraisonsMois > 0;
  const statut = STATUTS.find(s => s.value === row?.status);
  const telephone = user.phone ?? row?.phone;

  async function changerStatut(value: Statut) {
    if (value === row?.status) return;
    const avant = row?.status;
    setRow(prev => ({ ...prev, status: value }));
    const ok = await updateCleanerStatusDB(user!.id, value);
    if (!ok) { setRow(prev => ({ ...prev, status: avant })); toast('Statut non enregistré, réessayez', 'error'); }
  }

  // Enregistrement automatique : plus de bouton à ne pas oublier. On attend
  // une courte pause pour regrouper plusieurs jours cochés d'affilée.
  function basculerJour(key: string) {
    const suivant = jours.includes(key) ? jours.filter(d => d !== key) : [...jours, key];
    setJours(suivant);
    if (joursTimer.current) clearTimeout(joursTimer.current);
    joursTimer.current = setTimeout(async () => {
      const ok = await updateCleanerAvailableDaysDB(user!.id, suivant);
      toast(ok ? 'Disponibilités enregistrées' : 'Disponibilités non enregistrées, réessayez', ok ? 'success' : 'error');
    }, 700);
  }

  async function enregistrerPlaque() {
    const p = plaque.trim();
    if (p === plaqueEnregistree) return;
    const ok = await updateCleanerLicensePlateDB(user!.id, p);
    if (ok) { setPlaqueEnregistree(p); toast('Véhicule enregistré', 'success'); }
    else toast('Plaque non enregistrée, réessayez', 'error');
  }

  const stats = [
    { label: user.agent ? 'Heures réalisées' : 'Heures à payer', value: `${heuresMois} h`, gold: true },
    { label: 'Missions', value: String(duMois.length), gold: false },
    ...(afficherLivraisons ? [{ label: 'Livraisons', value: String(livraisonsMois), gold: false }] : []),
  ];

  return (
    <div className="p-5 pb-8 mcp-in space-y-4">
      {erreur && (
        <p className="text-xs px-3.5 py-2.5 rounded-xl bg-surface text-muted">
          Impossible de charger toutes vos informations. Vérifiez votre connexion et rouvrez la page.
        </p>
      )}

      {/* ── Identité + chiffres du mois */}
      <Card className="p-5">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold bg-gold-soft text-gold-ink">
              {user.name.charAt(0).toUpperCase()}
            </div>
            {statut && (
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white" style={{ backgroundColor: statut.color }}
                aria-label={statut.label} />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-ink leading-tight truncate">{user.name}</h1>
            <p className="text-sm text-muted truncate">{user.email}</p>
            {telephone && <p className="text-sm text-muted">{telephone}</p>}
          </div>
        </div>

        <p className="mt-5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Ce mois-ci</p>
        <div className={`grid gap-2 ${stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {stats.map(s => (
            <div key={s.label} className="rounded-xl px-3 py-3 bg-surface">
              <p className={`text-xl font-bold tabular-nums ${s.gold ? 'text-gold-ink' : 'text-ink'}`}>{s.value}</p>
              <p className="text-xs text-muted mt-0.5 leading-tight">{s.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Statut : un seul contrôle, enregistré au toucher */}
      <Card className="p-5">
        <SectionTitle>Mon statut</SectionTitle>
        <div role="radiogroup" aria-label="Mon statut" className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-surface">
          {STATUTS.map(s => {
            const actif = row?.status === s.value;
            return (
              <button key={s.value} role="radio" aria-checked={actif} onClick={() => changerStatut(s.value)}
                className={`min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${actif ? 'bg-card shadow-[0_1px_3px_rgba(0,0,0,0.08)] text-ink' : 'text-muted'}`}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* ── Jours de disponibilité, enregistrés automatiquement */}
      <Card className="p-5">
        <SectionTitle aside={<span className="text-xs text-muted">{jours.length} j / 7</span>}>Mes disponibilités</SectionTitle>
        <div className="grid grid-cols-7 gap-1.5">
          {JOURS.map(j => {
            const actif = jours.includes(j.key);
            return (
              <button key={j.key} onClick={() => basculerJour(j.key)} aria-pressed={actif} aria-label={j.full}
                className={`aspect-square min-h-[40px] rounded-full text-sm font-semibold transition-all active:scale-95 border ${actif ? 'bg-gold text-ink border-gold' : 'bg-card text-muted border-line'}`}>
                {j.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted mt-3">Touchez un jour pour l’ajouter ou le retirer. C’est enregistré automatiquement.</p>
      </Card>

      {/* ── Véhicule : uniquement pour les livreurs (paiement du stationnement) */}
      {livreur && (
        <Card className="p-5">
          <SectionTitle>Mon véhicule</SectionTitle>
          <label htmlFor="plaque" className="text-xs text-muted">Plaque d’immatriculation, pour payer le stationnement pendant une livraison</label>
          <div className="mt-2 flex gap-2">
            <input id="plaque" value={plaque} autoCapitalize="characters"
              onChange={e => setPlaque(e.target.value.toUpperCase())}
              onBlur={enregistrerPlaque}
              onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              placeholder="AB-123-CD"
              className="mcp-field flex-1 min-w-0 px-4 py-3 text-sm font-mono tracking-wider" />
            {plaque.trim() !== plaqueEnregistree && (
              <button onClick={enregistrerPlaque} className="px-4 min-h-[44px] rounded-xl bg-gold text-ink text-sm font-semibold shrink-0">OK</button>
            )}
          </div>
        </Card>
      )}

      {/* ── Équipe : badges, niveau, classement. Pas pour l'agent d'un prestataire. */}
      {!user.agent && <MotivationPanel userId={user.id} userName={user.name} />}

      {/* ── Raccourcis */}
      <Card className="overflow-hidden divide-y divide-hairline">
        <Raccourci href="/cleaner/formation" icon="play" label="Formation" hint="Vidéos et standards de ménage" />
      </Card>

      {/* ── Dernières missions */}
      <Card className="overflow-hidden">
        <div className="px-5 pt-4 pb-2"><SectionTitle>Dernières missions</SectionTitle></div>
        {missions.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted">Aucune mission pour l’instant.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {missions.slice(0, 5).map(m => {
              const st = missionStatusCfg(m.status, m.noShow);
              return (
                <li key={m.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{m.property || 'Mission'}</p>
                    <p className="text-xs text-muted capitalize">{dateCourte(m.date)}{m.time ? ` · ${m.time.slice(0, 5)}` : ''}</p>
                  </div>
                  {/* Temps accordé (payé) — visible par le cleaner. */}
                  {serviceParts(m.service).cleaning && (m.missionDurationMinutes ?? 0) > 0 && (
                    <span className="text-xs font-semibold text-gold-ink shrink-0 tabular-nums">{formatDuration(m.missionDurationMinutes)}</span>
                  )}
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0" style={{ backgroundColor: st.bg, color: st.color }}>
                    {missionStatusLabel(m.status, m.service, m.noShow)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="pt-2">
        <DeleteAccountCard />
      </div>
    </div>
  );
}
