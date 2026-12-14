import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { displayPhone } from "@/lib/phone";
import { SetupForm } from "./SetupForm";

// Après la vérification du numéro par SMS : nom et code secret, une seule fois.
export default async function WelcomePage({ searchParams }: PageProps<"/compte/bienvenue">) {
  const user = await requireRole("CUSTOMER");
  const { next, nouveau } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/compte";
  if (user.pinHash && user.name) redirect(target);
  // Compte tout juste créé (inscription), et non un code secret oublié.
  const justCreated = nouveau === "1" && !user.pinHash;
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle={`Numéro confirmé : ${displayPhone(user.phone)}`}>Bienvenue sur MaCuve</PageTitle>
      {justCreated && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          <strong>Étape 2 sur 2</strong> : indiquez votre nom et choisissez votre code secret pour terminer la création de votre
          compte.
        </p>
      )}
      <Card>
        <SetupForm name={user.name} needsPin={!user.pinHash} next={target} />
      </Card>
    </div>
  );
}
