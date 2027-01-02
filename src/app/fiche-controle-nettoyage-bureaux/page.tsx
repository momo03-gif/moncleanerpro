import Link from 'next/link';
import { VITRINE_VIEWPORT } from '@/lib/vitrineViewport';

export const viewport = VITRINE_VIEWPORT;
export const metadata = {
  title: 'Fiche de contrôle du nettoyage des bureaux | MonCleanerPro',
  description: 'Retrouvez les points que nous vérifions dans vos bureaux et le suivi des remarques. Fiche à imprimer et à compléter sur place.',
  alternates: { canonical: 'https://moncleanerpro.fr/fiche-controle-nettoyage-bureaux' },
};

const zones = [
  ['Accueil', 'Tapis débarrassé des saletés', 'Porte vitrée sans traces de doigts', 'Comptoir dégagé dépoussiéré'],
  ['Open space', 'Surfaces libres des bureaux dépoussiérées', 'Corbeilles prévues vidées', 'Sol propre sous les sièges'],
  ['Salles de réunion', 'Table sans traces ni miettes', 'Chaises remises en place', 'Sol propre sous la table'],
  ['Sanitaires', 'Vasques et robinetterie sans traces', 'Cuvettes et poignées propres', 'Manque de savon ou de papier signalé'],
  ['Cuisine et espace pause', 'Évier rincé', 'Plan de travail sans résidus', 'Sol sans traces collantes'],
];

export default function FicheBureaux() {
  return (
    <main className="mx-auto max-w-3xl bg-[#FAFAF8] px-5 py-10 text-stone-900 print:max-w-none print:bg-white print:p-0 print:text-[10pt] print:text-black">
      <p className="font-semibold text-[#795b16] print:text-black">MonCleanerPro</p>
      <h1 className="my-4 text-3xl font-bold print:my-2 print:text-xl">Fiche de contrôle du nettoyage des bureaux</h1>
      <p>Nous vérifions les tâches convenues avec vous. Cochez les points conformes, rayez ceux qui ne concernent pas votre site et notez les écarts en bas de page.</p>
      <p className="my-4 print:hidden">Pour utiliser cette fiche sur place, choisissez « Imprimer » dans le menu de votre navigateur.</p>
      <div className="my-4 flex flex-wrap gap-4">
        <span className="grow border-b border-stone-500">Site</span>
        <span className="grow border-b border-stone-500">Date</span>
      </div>
      {zones.map(([zone, ...points]) => (
        <section key={zone} className="mb-5 break-inside-avoid print:mb-2">
          <h2 className="mb-1 border-b border-[#C9A84C] font-bold">{zone}</h2>
          <ul>
            {points.map(point => (
              <li key={point} className="flex gap-2">
                <span aria-hidden="true" className="mt-1 size-3 shrink-0 border border-current" />
                {point}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="break-inside-avoid">
        <h2 className="font-bold">Comment suivons-nous votre remarque ?</h2>
        <p>Dans l’application, indiquez la pièce et le point à revoir. Nous consultons le rapport et les photos du passage avec l’équipe. Si une reprise est nécessaire, nous l’organisons avec vous, puis nous vérifions le résultat et vous confirmons la suite donnée.</p>
        {['Zone et remarque', 'Action convenue', 'Résultat vérifié le'].map(label => (
          <p key={label} className="mt-4 border-b border-stone-500 pb-2 print:mt-2">{label}</p>
        ))}
      </section>
      <Link className="mt-8 inline-block underline print:hidden" href="/nettoyage-bureaux-lyon">Entretien de vos bureaux à Lyon</Link>
    </main>
  );
}
