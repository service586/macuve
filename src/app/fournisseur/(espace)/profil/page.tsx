import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { formatDate, formatLiters } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { Card } from "@/components/ui";

const STATUS = { PENDING: "En cours de vérification", APPROVED: "Actif", SUSPENDED: "Suspendu" } as const;
const SOURCE = { FORAGE: "Forage", SEEG: "Réseau SEEG", AUTRE: "Autre" } as const;

export default async function SupplierProfilePage() {
  const { user, supplier } = await requireSupplier();
  const zones = await db.zone.findMany({
    where: { suppliers: { some: { supplierId: supplier.id } } },
    orderBy: { sortOrder: "asc" },
  });
  const rating = supplier.ratingCount ? `${(supplier.ratingSum / supplier.ratingCount).toFixed(1)} ★ (${supplier.ratingCount} avis)` : "Pas encore de note";

  const rows: [string, string][] = [
    ["Nom", user.name],
    ["Activité", supplier.businessName],
    ["Téléphone de connexion", displayPhone(user.phone)],
    ["Numéro Airtel Money pour les reversements", displayPhone(supplier.airtelNumber)],
    ["Capacité de la citerne", formatLiters(supplier.tankCapacityL)],
    ["Source de l'eau", SOURCE[supplier.waterSource]],
    ["Communes desservies", zones.map((z) => z.name).join(", ") || "Aucune"],
    ["Statut du compte", STATUS[supplier.status]],
    ["Note des clients", rating],
    ["Inscrit depuis", formatDate(supplier.createdAt)],
  ];

  return (
    <div className="max-w-2xl space-y-4">
      <Card className="!p-0">
        <dl className="divide-y divide-slate-100">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 px-5 py-3 sm:grid-cols-[1fr_1.3fr]">
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="text-sm text-slate-600">Pour modifier une de ces informations, contactez MaCuve.</p>
    </div>
  );
}
