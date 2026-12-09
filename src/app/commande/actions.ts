"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { newDeliveryCode, newOrderRef } from "@/lib/codes";
import { getCommissionPercent } from "@/lib/settings";
import { isAirtelNumber } from "@/lib/phone";
import { getPaymentProvider } from "@/lib/payments";
import { applyPaymentResult } from "@/lib/orders";
import { isInGrandLibreville } from "@/lib/geo";
import { createSession, getCurrentCustomer } from "@/lib/auth";
import { MAX_LITERS, MIN_LITERS, LITERS_STEP, priceForVolume } from "@/lib/volumes";

export type FormState = { error?: string } | undefined;

const SLOTS = ["Dès que possible", "Aujourd'hui", "Demain matin", "Demain après-midi"] as const;

const orderSchema = z.object({
  customerName: z.string().trim().min(2, "Indiquez votre nom"),
  zoneId: z.string().min(1, "Choisissez votre commune"),
  neighborhood: z.string().trim().min(2, "Indiquez votre quartier"),
  landmark: z.string().trim().min(3, "Indiquez un repère pour trouver votre domicile"),
  liters: z.coerce
    .number({ error: "Choisissez un volume" })
    .int()
    .min(MIN_LITERS, "Le volume minimum est de 1000 L")
    .max(MAX_LITERS, "Le volume maximum est de 10 000 L")
    .multipleOf(LITERS_STEP, "Le volume se commande par tranches de 1000 L"),
  slot: z.enum(SLOTS),
  lat: z.coerce.number({ error: "Placez votre domicile sur la carte" }),
  lng: z.coerce.number({ error: "Placez votre domicile sur la carte" }),
});

export async function createOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  // Toute commande passe par un compte client dont le numéro Airtel Money a été vérifié par SMS.
  const customer = await getCurrentCustomer();
  if (!customer) return { error: "Créez votre compte (ou connectez-vous) avec votre numéro Airtel Money pour commander." };
  const phone = customer.phone;
  if (!isAirtelNumber(phone)) return { error: "Votre compte n'a pas de numéro Airtel Money. Déconnectez-vous et reconnectez-vous avec votre numéro Airtel." };

  const parsed = orderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  if (!isInGrandLibreville(input)) return { error: "Placez votre domicile sur la carte, dans le Grand Libreville" };

  const zone = await db.zone.findUnique({ where: { id: input.zoneId } });
  if (!zone || !zone.active) return { error: "Cette commune n'est pas encore desservie" };
  const amountXaf = priceForVolume(zone.pricePer1000Xaf, input.liters);

  const commissionPercent = await getCommissionPercent();
  if (!customer.name) await db.user.update({ where: { id: customer.id }, data: { name: input.customerName } });
  const order = await db.order.create({
    data: {
      ref: newOrderRef(),
      customerId: customer.id,
      customerName: input.customerName,
      customerPhone: phone,
      zoneId: input.zoneId,
      neighborhood: input.neighborhood,
      landmark: input.landmark,
      slot: input.slot,
      lat: input.lat,
      lng: input.lng,
      liters: input.liters,
      amountXaf,
      commissionXaf: Math.round((amountXaf * commissionPercent) / 100),
      deliveryCode: newDeliveryCode(),
    },
  });

  await startPayment(order.id);
  // Le client qui commande prolonge sa connexion d'un an.
  await createSession(customer.id);
  redirect(`/commande/${order.ref}/paiement`);
}

async function startPayment(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const provider = getPaymentProvider();
  let providerRef: string | null = null;
  let error: string | null = null;
  try {
    ({ providerRef } = await provider.requestPayment({
      orderRef: order.ref,
      msisdn: order.customerPhone,
      amountXaf: order.amountXaf,
      customerName: order.customerName,
    }));
  } catch (e) {
    // Prestataire injoignable ou demande refusée : le client voit l'échec et peut réessayer.
    error = e instanceof Error ? e.message : String(e);
    console.error(`Demande de paiement ${order.ref} échouée :`, error);
  }
  await db.payment.create({
    data: {
      orderId: order.id,
      provider: provider.name,
      providerRef,
      msisdn: order.customerPhone,
      amountXaf: order.amountXaf,
      status: error ? "FAILED" : "PENDING",
      raw: error ? { error } : undefined,
    },
  });
}

export async function retryPayment(formData: FormData) {
  const ref = String(formData.get("ref"));
  const order = await db.order.findUnique({ where: { ref }, include: { payments: true } });
  if (!order || order.status !== "PENDING_PAYMENT") redirect(`/commande/${ref}`);
  await db.payment.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "FAILED" } });
  await startPayment(order.id);
  redirect(`/commande/${ref}/paiement`);
}

// Mode test uniquement : remplace la validation par code PIN sur le téléphone.
export async function simulatePayment(formData: FormData) {
  if (!getPaymentProvider().isTestMode) throw new Error("Simulation interdite hors mode test");
  const ref = String(formData.get("ref"));
  const outcome = formData.get("outcome") === "SUCCESS" ? "SUCCESS" : "FAILED";
  const payment = await db.payment.findFirst({
    where: { order: { ref }, status: "PENDING" },
    orderBy: { createdAt: "desc" },
  });
  if (payment) await applyPaymentResult(payment.id, outcome);
  redirect(outcome === "SUCCESS" ? `/commande/${ref}` : `/commande/${ref}/paiement`);
}

export async function cancelUnpaidOrder(formData: FormData) {
  const ref = String(formData.get("ref"));
  await db.order.updateMany({
    where: { ref, status: "PENDING_PAYMENT" },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
  redirect(`/commande/${ref}`);
}

const ratingSchema = z.object({
  ref: z.string(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export async function rateDelivery(formData: FormData) {
  const parsed = ratingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`/commande/${formData.get("ref")}`);
  const { ref, rating, comment } = parsed.data;
  const order = await db.order.findUnique({ where: { ref } });
  if (order && order.status === "DELIVERED" && order.rating === null && order.supplierId) {
    await db.$transaction([
      db.order.update({ where: { id: order.id }, data: { rating, ratingComment: comment || null } }),
      db.supplier.update({
        where: { id: order.supplierId },
        data: { ratingSum: { increment: rating }, ratingCount: { increment: 1 } },
      }),
    ]);
  }
  revalidatePath(`/commande/${ref}`);
}

export async function reportIssue(formData: FormData) {
  const ref = String(formData.get("ref"));
  const issue = String(formData.get("issue") ?? "").trim().slice(0, 1000);
  if (issue) await db.order.update({ where: { ref }, data: { issue } });
  revalidatePath(`/commande/${ref}`);
}

export async function findOrder(formData: FormData) {
  const ref = String(formData.get("ref") ?? "").trim().toUpperCase().replace(/\s/g, "");
  if (!ref) redirect("/suivi");
  const order = await db.order.findUnique({ where: { ref } });
  redirect(order ? `/commande/${ref}` : `/suivi?introuvable=1`);
}
