import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { getCurrentCustomer } from "@/lib/auth";
import { getFirebaseWebConfig } from "@/lib/firebaseConfig";
import { isSmsTestMode } from "@/lib/notify";
import { PhoneLogin } from "../connexion/PhoneLogin";

// Même parcours que la connexion (le numéro décide s'il s'agit d'un nouveau compte),
// présenté comme une inscription pour les nouveaux clients.
export default async function CustomerSignupPage({ searchParams }: PageProps<"/compte/inscription">) {
  if (await getCurrentCustomer()) redirect("/compte");
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle="Créez votre compte avec votre numéro Airtel Money : un code vous est envoyé par SMS, puis vous choisissez votre code secret à 4 chiffres.">
        Inscription
      </PageTitle>
      <Card>
        <PhoneLogin firebase={isSmsTestMode() ? getFirebaseWebConfig() : null} next={nextPath} />
      </Card>
      <div className="mt-4 space-y-2 text-center text-sm text-slate-600">
        <p>
          Déjà un compte ?{" "}
          <Link href={nextPath ? `/compte/connexion?next=${encodeURIComponent(nextPath)}` : "/compte/connexion"} className="font-semibold text-sky-700 underline">
            Connectez-vous
          </Link>
        </p>
        <p>
          Vous avez une citerne ?{" "}
          <Link href="/fournisseur/inscription" className="font-semibold text-sky-700 underline">
            Devenez livreur partenaire
          </Link>
        </p>
      </div>
    </div>
  );
}
