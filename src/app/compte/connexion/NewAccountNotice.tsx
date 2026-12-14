import { displayPhone } from "@/lib/phone";

// Numéro inconnu saisi (même depuis la page Connexion) : on dit clairement que le compte est en cours de création.
export function NewAccountNotice({ phone }: { phone: string }) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
      <p className="font-bold">Création de votre compte MaCuve</p>
      <p className="mt-1">
        Le numéro {displayPhone(phone)} n&apos;a pas encore de compte : nous le créons maintenant.
      </p>
      <ol className="mt-2 list-inside list-decimal space-y-0.5">
        <li>
          <strong>Étape 1 sur 2</strong> : entrez le code reçu par SMS pour confirmer votre numéro.
        </li>
        <li>
          <strong>Étape 2 sur 2</strong> : indiquez votre nom et choisissez votre code secret à 4 chiffres.
        </li>
      </ol>
    </div>
  );
}
