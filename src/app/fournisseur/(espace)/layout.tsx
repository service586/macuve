import { NavTabs } from "@/components/NavTabs";
import { requireSupplier } from "@/lib/auth";
import { displayPhone } from "@/lib/phone";
import { PageTitle, secondaryButtonClass } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { logout } from "../../auth/actions";

// Espace livreur : comme l'administration, un menu d'onglets réservé aux livreurs connectés.
const LINKS = [
  { href: "/fournisseur", label: "Commandes" },
  { href: "/fournisseur/historique", label: "Historique et gains" },
  { href: "/fournisseur/profil", label: "Mon profil" },
] as const;

export default async function SupplierLayout({ children }: LayoutProps<"/fournisseur">) {
  const { user, supplier } = await requireSupplier();
  return (
    <div className="space-y-6">
      <PageTitle subtitle={`${user.name} · ${displayPhone(user.phone)}`}>{supplier.businessName}</PageTitle>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <NavTabs links={LINKS} root="/fournisseur" />
        <form action={logout} className="ml-auto">
          <SubmitButton className={`${secondaryButtonClass} !py-1.5 text-sm`}>Se déconnecter</SubmitButton>
        </form>
      </div>
      {children}
    </div>
  );
}
