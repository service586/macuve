import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { getCurrentCustomer } from "@/lib/auth";
import { getFirebaseWebConfig } from "@/lib/firebaseConfig";
import { isSmsTestMode } from "@/lib/notify";
import { PhoneLogin } from "./PhoneLogin";

export default async function CustomerLoginPage({ searchParams }: PageProps<"/compte/connexion">) {
  if (await getCurrentCustomer()) redirect("/compte");
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle="Entrez votre numéro Airtel Money puis votre code secret à 4 chiffres.">Connexion</PageTitle>
      <Card>
        <PhoneLogin firebase={isSmsTestMode() ? getFirebaseWebConfig() : null} next={nextPath} />
      </Card>
      <div className="mt-4 space-y-2 text-center text-sm text-slate-600">
        <p>
          Pas encore de compte ?{" "}
          <Link href={nextPath ? `/compte/inscription?next=${encodeURIComponent(nextPath)}` : "/compte/inscription"} className="font-semibold text-sky-700 underline">
            Inscrivez-vous
          </Link>
        </p>
        <p>
          Vous êtes livreur ?{" "}
          <Link href="/fournisseur/connexion" className="font-semibold text-sky-700 underline">
            Espace livreur
          </Link>
        </p>
        <p>
          Vous avez commandé sans compte ?{" "}
          <Link href="/suivi" className="text-sky-700 underline">
            Suivre une commande avec son numéro
          </Link>
        </p>
      </div>
    </div>
  );
}
