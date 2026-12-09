import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { displayPhone } from "@/lib/phone";
import { SetupForm } from "./SetupForm";

// Après la vérification du numéro par SMS : nom et code secret, une seule fois.
export default async function WelcomePage({ searchParams }: PageProps<"/compte/bienvenue">) {
  const user = await requireRole("CUSTOMER");
  const { next } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/compte";
  if (user.pinHash && user.name) redirect(target);
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle={`Numéro confirmé : ${displayPhone(user.phone)}`}>Bienvenue sur MaCuve</PageTitle>
      <Card>
        <SetupForm name={user.name} needsPin={!user.pinHash} next={target} />
      </Card>
    </div>
  );
}
