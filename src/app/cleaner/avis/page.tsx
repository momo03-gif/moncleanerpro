import { AvisGoogleQrCarte } from '@/components/AvisGoogle';

// Onglet « Avis » de l'agent (cleaner / livreur) : le QR est affiché d'emblée,
// en grand, pour le tendre au client en fin d'intervention.
export default function CleanerAvisPage() {
  return (
    <div className="p-5 mcp-in">
      <h1 className="text-2xl font-bold pt-2 text-ink">Avis Google</h1>
      <p className="text-sm text-muted mt-1">Montrez cet écran au client à la fin de l’intervention.</p>
      <div className="mt-5"><AvisGoogleQrCarte /></div>
      <ul className="mt-5 text-xs text-muted space-y-1 list-disc pl-5">
        <li>Proposez-le à chaque client, qu’il soit très satisfait ou non.</li>
        <li>N’offrez jamais de remise ou de cadeau en échange d’un avis.</li>
      </ul>
    </div>
  );
}
