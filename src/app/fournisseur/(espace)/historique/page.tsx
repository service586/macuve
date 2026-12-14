import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { formatDate, formatLiters, formatXaf } from "@/lib/format";
import { Card } from "@/components/ui";

export default async function SupplierHistoryPage() {
  const { supplier } = await requireSupplier();
  const delivered = await db.order.findMany({
    where: { supplierId: supplier.id, status: "DELIVERED" },
    include: { payout: true, zone: true },
    orderBy: { deliveredAt: "desc" },
    take: 200,
  });
  const net = (o: { amountXaf: number; commissionXaf: number }) => o.amountXaf - o.commissionXaf;
  const toBePaid = delivered.filter((o) => o.payout?.status !== "PAID").reduce((s, o) => s + net(o), 0);
  const paid = delivered.filter((o) => o.payout?.status === "PAID").reduce((s, o) => s + net(o), 0);
  const liters = delivered.reduce((s, o) => s + o.liters, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 text-center">
        <Card className="!p-3">
          <div className="text-xs text-slate-500">À recevoir</div>
          <div className="font-bold">{formatXaf(toBePaid)}</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xs text-slate-500">Déjà reçu</div>
          <div className="font-bold">{formatXaf(paid)}</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xs text-slate-500">Eau livrée</div>
          <div className="font-bold">{formatLiters(liters)}</div>
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Livraisons terminées</h2>
        {delivered.length === 0 ? (
          <p className="text-slate-500">Aucune livraison terminée.</p>
        ) : (
          <Card className="!p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-2">Livrée</th>
                  <th className="px-4 py-2">Lieu</th>
                  <th className="px-4 py-2">Volume</th>
                  <th className="px-4 py-2">Pour vous</th>
                  <th className="px-4 py-2">Reversement</th>
                </tr>
              </thead>
              <tbody>
                {delivered.map((o) => (
                  <tr key={o.id} className="border-t border-slate-100">
                    <td className="px-4 py-2">{formatDate(o.deliveredAt)}</td>
                    <td className="px-4 py-2">
                      {o.neighborhood}, {o.zone.name}
                    </td>
                    <td className="px-4 py-2">{formatLiters(o.liters)}</td>
                    <td className="px-4 py-2">{formatXaf(net(o))}</td>
                    <td className="px-4 py-2">{o.payout?.status === "PAID" ? `Payé ${formatDate(o.payout.paidAt)}` : "À venir"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </div>
  );
}
