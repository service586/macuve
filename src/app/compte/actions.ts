"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { createSession, requireRole } from "@/lib/auth";
import { isAirtelNumber, normalizeGabonPhone } from "@/lib/phone";
import { checkLoginCode, sendLoginCode } from "@/lib/loginCodes";
import { isSmsTestMode } from "@/lib/notify";
import { verifyFirebasePhoneToken } from "@/lib/firebaseToken";

export type CodeState =
  | { step: "phone"; error?: string }
  | { step: "code"; phone: string; testCode?: string; error?: string };

const NOT_AIRTEL = "Le compte client se crée avec votre numéro Airtel Money (074, 076 ou 077).";
const NOT_CUSTOMER = "Ce numéro est déjà utilisé par un compte livreur ou administrateur.";

// Contrôle fait avant d'envoyer le SMS : numéro Airtel valide, qui n'appartient pas à un livreur ou à l'administrateur.
async function checkPhone(raw: string): Promise<{ ok: true; phone: string } | { ok: false; error: string }> {
  const phone = normalizeGabonPhone(raw);
  if (!phone) return { ok: false, error: "Numéro invalide. Exemple : 077 12 34 56" };
  if (!isAirtelNumber(phone)) return { ok: false, error: NOT_AIRTEL };
  const existing = await db.user.findUnique({ where: { phone } });
  if (existing && existing.role !== "CUSTOMER") return { ok: false, error: NOT_CUSTOMER };
  return { ok: true, phone };
}

// Numéro vérifié par SMS : le compte est créé au premier passage, puis la session est ouverte.
async function openCustomerSession(phone: string, next: string): Promise<{ error: string }> {
  // Le nom est repris de la dernière commande passée avec ce numéro, s'il y en a une.
  const lastOrder = await db.order.findFirst({ where: { customerPhone: phone }, orderBy: { createdAt: "desc" } });
  const user = await db.user.upsert({
    where: { phone },
    create: { phone, role: "CUSTOMER", name: lastOrder?.customerName ?? "" },
    update: {},
  });
  if (user.role !== "CUSTOMER") return { error: NOT_CUSTOMER };
  await createSession(user.id);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/compte");
}

// Mode test (sans Firebase) : le site génère lui-même le code.
export async function customerLogin(prev: CodeState, formData: FormData): Promise<CodeState> {
  if (formData.get("intent") === "restart") return { step: "phone" };

  if (prev.step === "phone" || formData.get("intent") === "resend") {
    const checked = await checkPhone(String(formData.get("phone") ?? (prev.step === "code" ? prev.phone : "")));
    if (!checked.ok) return { step: "phone", error: checked.error };
    const { phone } = checked;
    const sent = await sendLoginCode(phone);
    if (!sent.ok) return prev.step === "code" ? { ...prev, error: sent.error } : { step: "phone", error: sent.error };
    return { step: "code", phone, testCode: isSmsTestMode() ? sent.code : undefined };
  }

  const { phone } = prev;
  const result = await checkLoginCode(phone, String(formData.get("code") ?? ""));
  if (!result.ok) return { ...prev, error: result.error };
  const failed = await openCustomerSession(phone, String(formData.get("next") ?? ""));
  return { step: "phone", error: failed.error };
}

// Avec Firebase : contrôle du numéro avant que Firebase n'envoie le SMS.
export async function checkCustomerPhone(raw: string): Promise<{ ok: true; phone: string } | { ok: false; error: string }> {
  return checkPhone(raw);
}

// Avec Firebase : le navigateur remet le jeton obtenu après la saisie du bon code.
export async function firebaseCustomerLogin(idToken: string, next: string): Promise<{ error: string }> {
  const verified = await verifyFirebasePhoneToken(idToken);
  if (!verified.ok) return { error: verified.error };
  if (!isAirtelNumber(verified.phone)) return { error: NOT_AIRTEL };
  return openCustomerSession(verified.phone, next);
}

export async function updateName(formData: FormData) {
  const user = await requireRole("CUSTOMER");
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (name.length >= 2) await db.user.update({ where: { id: user.id }, data: { name } });
  revalidatePath("/compte");
}
