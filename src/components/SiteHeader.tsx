import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./Logo";

// Boutons de l'en-tête : « Inscription » plein (l'action principale), « Connexion » en contour,
// et un lien discret vers l'espace livreur (sur téléphone, il est dans la page Connexion et le pied de page). Une fois connecté, un seul bouton mène à son espace.
const solid =
  "inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 sm:px-4 text-sm font-bold text-sky-800 shadow-sm ring-1 ring-white/70 transition hover:bg-sky-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300";
const outline =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-2 sm:px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/60 transition hover:bg-white/10 hover:ring-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300";
const quiet =
  "items-center gap-1.5 rounded-full px-2.5 py-2 sm:px-3 text-sm font-medium text-sky-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300";

function UserIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0H3Z" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </svg>
  );
}

export async function SiteHeader() {
  const user = await getCurrentUser();

  let actions;
  if (user?.role === "ADMIN") {
    actions = (
      <Link href="/admin" className={solid}>
        Administration
      </Link>
    );
  } else if (user?.role === "SUPPLIER") {
    actions = (
      <Link href="/fournisseur" className={solid}>
        <TruckIcon /> Mon espace livreur
      </Link>
    );
  } else if (user?.role === "CUSTOMER") {
    actions = (
      <Link href="/compte" className={solid}>
        <UserIcon /> {user.name ? user.name.split(" ")[0] : "Mon compte"}
      </Link>
    );
  } else {
    actions = (
      <>
        <Link href="/fournisseur/connexion" className={`${quiet} hidden sm:inline-flex`}>
          <TruckIcon /> Espace livreur
        </Link>
        <Link href="/compte/connexion" className={outline}>
          Connexion
        </Link>
        <Link href="/compte/inscription" className={solid}>
          Inscription
        </Link>
      </>
    );
  }

  return (
    <header className="bg-gradient-to-r from-sky-900 to-sky-700 text-white shadow-md">
      <nav className="mx-auto flex max-w-5xl items-center gap-1.5 px-4 py-3 sm:gap-2">
        <Link href="/" className="mr-auto rounded-lg transition hover:opacity-90" aria-label="MaCuve, retour à l'accueil" title="Accueil">
          <Logo />
        </Link>
        {actions}
      </nav>
    </header>
  );
}
