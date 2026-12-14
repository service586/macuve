"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, requireRole } from "@/lib/auth";
import { isAirtelNumber, normalizeGabonPhone } from "@/lib/phone";
import { checkLoginCode, sendLoginCode } from "@/lib/loginCodes";
import { isSmsTestMode } from "@/lib/notify";
import { verifyFirebasePhoneToken } from "@/lib/firebaseToken";

export type CodeState =
  | { step: "phone"; error?: string }
  | { step: "pin"; phone: string; error?: string }
  | { step: "code"; phone: string; reset?: boolean; isNew?: boolean; testCode?: string; error?: string };

// Au-delà, le code secret est effacé : il faut de nouveau confirmer le numéro par SMS.
const MAX_PIN_FAILURES = 5;

const NOT_AIRTEL = "Le compte client se crée avec votre numéro Airtel Money (074, 076 ou 077).";
const NOT_CUSTOMER = "Ce numéro est déjà utilisé par un compte livreur ou administrateur.";

// Contrôle fait avant d'envoyer le SMS : numéro Airtel valide, qui n'appartient pas à un livreur ou à l'administrateur.
// hasPin : le compte existe déjà avec un code secret, on le demande au lieu d'envoyer un SMS.
// isNew : aucun compte avec ce numéro, le SMS sert à l'inscription.
type PhoneCheck = { ok: true; phone: string; hasPin: boolean; isNew: boolean } | { ok: false; error: string };
async function checkPhone(raw: string): Promise<PhoneCheck> {
  const phone = normalizeGabonPhone(raw);
  if (!phone) return { ok: false, error: "Numéro invalide. Exemple : 077 12 34 56" };
  if (!isAirtelNumber(phone)) return { ok: false, error: NOT_AIRTEL };
  const existing = await db.user.findUnique({ where: { phone } });
  if (existing && existing.role !== "CUSTOMER") return { ok: false, error: NOT_CUSTOMER };
  return { ok: true, phone, hasPin: Boolean(existing?.pinHash), isNew: !existing };
}

function safeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/compte";
}

// Numéro vérifié par SMS : le compte est créé au premier passage, puis la session est ouverte.
// Sans nom ou sans code secret (nouveau compte, code oublié), le client passe d'abord par « Bienvenue ».
async function openCustomerSession(phone: string, next: string, reset = false): Promise<{ error: string }> {
  // Le nom est repris de la dernière commande passée avec ce numéro, s'il y en a une.
  const lastOrder = await db.order.findFirst({ where: { customerPhone: phone }, orderBy: { createdAt: "desc" } });
  const isNew = !(await db.user.findUnique({ where: { phone }, select: { id: true } }));
  const user = await db.user.upsert({
    where: { phone },
    create: { phone, role: "CUSTOMER", name: lastOrder?.customerName ?? "" },
    update: reset ? { pinHash: null, pinFailures: 0 } : {},
  });
  if (user.role !== "CUSTOMER") return { error: NOT_CUSTOMER };
  await createSession(user.id);
  const target = safeNext(next);
  if (!user.name || !user.pinHash) redirect(`/compte/bienvenue?next=${encodeURIComponent(target)}${isNew ? "&nouveau=1" : ""}`);
  redirect(target);
}

// Connexion avec le code secret à 4 chiffres, sans SMS (appareil neuf ou après une déconnexion).
export async function pinCustomerLogin(
  rawPhone: string,
  pin: string,
  next: string,
): Promise<{ error: string; needSms?: boolean }> {
  const phone = normalizeGabonPhone(rawPhone);
  const user = phone ? await db.user.findUnique({ where: { phone } }) : null;
  if (!user || user.role !== "CUSTOMER" || !user.pinHash) {
    return { error: "Ce numéro n'a pas de code secret. Confirmez-le par SMS.", needSms: true };
  }
  if (!/^\d{4}$/.test(pin) || !(await bcrypt.compare(pin, user.pinHash))) {
    const failures = user.pinFailures + 1;
    if (failures >= MAX_PIN_FAILURES) {
      await db.user.update({ where: { id: user.id }, data: { pinHash: null, pinFailures: 0 } });
      return {
        error: "Trop de codes incorrects. Par sécurité, confirmez votre numéro par SMS puis choisissez un nouveau code secret.",
        needSms: true,
      };
    }
    await db.user.update({ where: { id: user.id }, data: { pinFailures: failures } });
    const left = MAX_PIN_FAILURES - failures;
    return { error: `Code secret incorrect. Encore ${left} essai${left > 1 ? "s" : ""}.` };
  }
  if (user.pinFailures) await db.user.update({ where: { id: user.id }, data: { pinFailures: 0 } });
  await createSession(user.id);
  redirect(safeNext(next));
}

// Codes trop faciles à deviner.
function weakPin(pin: string): boolean {
  if (/^(\d)\1{3}$/.test(pin)) return true;
  return "0123456789".includes(pin) || "9876543210".includes(pin);
}

export type SetupState = { error?: string; name?: string } | undefined;

// Après la vérification par SMS : nom et code secret du client.
export async function setupCustomerAccount(_prev: SetupState, formData: FormData): Promise<SetupState> {
  const user = await requireRole("CUSTOMER");
  const next = safeNext(String(formData.get("next") ?? ""));
  const name = String(formData.get("name") ?? user.name).trim().slice(0, 80);
  if (name.length < 2) return { error: "Indiquez votre nom." };
  if (user.pinHash) {
    if (name !== user.name) await db.user.update({ where: { id: user.id }, data: { name } });
    redirect(next);
  }
  const pin = String(formData.get("pin") ?? "");
  if (!/^\d{4}$/.test(pin)) return { error: "Le code secret doit avoir 4 chiffres.", name };
  if (pin !== String(formData.get("pinConfirm") ?? "")) return { error: "Les deux codes ne sont pas identiques.", name };
  if (weakPin(pin)) return { error: "Ce code est trop facile à deviner (ex. 1234, 0000). Choisissez-en un autre.", name };
  await db.user.update({
    where: { id: user.id },
    data: { name, pinHash: await bcrypt.hash(pin, 10), pinFailures: 0 },
  });
  redirect(next);
}

// Mode test (sans Firebase) : le site génère lui-même le code.
export async function customerLogin(prev: CodeState, formData: FormData): Promise<CodeState> {
  const intent = formData.get("intent");
  if (intent === "restart") return { step: "phone" };
  const next = String(formData.get("next") ?? "");

  if (prev.step === "pin" && intent !== "forgot") {
    const failed = await pinCustomerLogin(prev.phone, String(formData.get("pin") ?? ""), next);
    if (failed.needSms) return sendCodeState(prev.phone, true, failed.error);
    return { ...prev, error: failed.error };
  }

  if (prev.step === "phone") {
    const checked = await checkPhone(String(formData.get("phone") ?? ""));
    if (!checked.ok) return { step: "phone", error: checked.error };
    if (checked.hasPin) return { step: "pin", phone: checked.phone };
    return sendCodeState(checked.phone, false, undefined, checked.isNew);
  }

  if (prev.step === "pin" || intent === "resend") {
    return sendCodeState(prev.phone, prev.step === "pin" || Boolean(prev.reset));
  }

  const result = await checkLoginCode(prev.phone, String(formData.get("code") ?? ""));
  if (!result.ok) return { ...prev, error: result.error };
  const failed = await openCustomerSession(prev.phone, next, prev.reset);
  return { step: "phone", error: failed.error };
}

async function sendCodeState(phone: string, reset: boolean, notice?: string, isNew = false): Promise<CodeState> {
  const sent = await sendLoginCode(phone);
  if (!sent.ok) return { step: "phone", error: sent.error };
  return { step: "code", phone, reset, isNew, testCode: isSmsTestMode() ? sent.code : undefined, error: notice };
}

// Avec Firebase : contrôle du numéro avant que Firebase n'envoie le SMS.
export async function checkCustomerPhone(raw: string): Promise<PhoneCheck> {
  return checkPhone(raw);
}

// Avec Firebase : le navigateur remet le jeton obtenu après la saisie du bon code.
// reset : le client a oublié son code secret, il en choisira un nouveau.
export async function firebaseCustomerLogin(idToken: string, next: string, reset = false): Promise<{ error: string }> {
  const verified = await verifyFirebasePhoneToken(idToken);
  if (!verified.ok) return { error: verified.error };
  if (!isAirtelNumber(verified.phone)) return { error: NOT_AIRTEL };
  return openCustomerSession(verified.phone, next, reset);
}
