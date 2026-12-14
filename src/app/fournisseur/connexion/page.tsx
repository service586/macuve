import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";

export default async function SupplierLoginPage() {
  const user = await getCurrentUser();
  if (user?.role === "SUPPLIER" && user.supplier) redirect("/fournisseur");
  return (
    <div className="mx-auto max-w-md">
      <PageTitle subtitle="Réservé aux livreurs de citerne partenaires de MaCuve.">Espace livreur</PageTitle>
      <Card className="space-y-4">
        <LoginForm role="SUPPLIER" />
        <p className="text-sm text-slate-600">
          Pas encore partenaire ?{" "}
          <Link href="/fournisseur/inscription" className="font-semibold text-sky-700 underline">
            Inscrivez votre citerne
          </Link>
        </p>
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">
        Vous êtes client ?{" "}
        <Link href="/compte/connexion" className="text-sky-700 underline">
          Connexion client
        </Link>
      </p>
    </div>
  );
}
