import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { getCurrentCustomer } from "@/lib/auth";
import { getFirebaseWebConfig } from "@/lib/firebaseConfig";
import { PhoneLogin } from "./PhoneLogin";

export default async function CustomerLoginPage({ searchParams }: PageProps<"/compte/connexion">) {
  if (await getCurrentCustomer()) redirect("/compte");
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle="Créez votre compte ou connectez-vous avec votre numéro Airtel Money. La première fois, un code vous est envoyé par SMS ; ensuite, votre code secret à 4 chiffres suffit.">
        Mon compte
      </PageTitle>
      <Card>
        <PhoneLogin firebase={getFirebaseWebConfig()} next={typeof next === "string" ? next : undefined} />
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">
        Vous avez commandé sans compte ?{" "}
        <Link href="/suivi" className="text-sky-700 underline">
          Suivre une commande avec son numéro
        </Link>
      </p>
    </div>
  );
}
