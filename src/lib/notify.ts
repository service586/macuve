import { db } from "./db";

// Boîte d'envoi SMS. Chaque message est gardé dans la base et visible par l'administrateur.
// Avec SMS_PROVIDER=smsto ou twilio, il part aussi vraiment ; sinon (mode test) il reste dans la base.
export async function sendSms(to: string, message: string): Promise<boolean> {
  const row = await db.notification.create({ data: { to, message } });
  if (isSmsTestMode()) return false;
  try {
    await (smsProvider() === "smsto" ? sendWithSmsTo : sendWithTwilio)(to, message);
    await db.notification.update({ where: { id: row.id }, data: { sent: true } });
    return true;
  } catch (e) {
    // Un SMS qui ne part pas ne doit pas bloquer la commande : l'échec reste visible dans « SMS ».
    console.error("Échec d'envoi du SMS", row.id, e);
    const cause = e instanceof Error && e.cause instanceof Error ? ` (${e.cause.message})` : "";
    const error = `${e instanceof Error ? e.message : String(e)}${cause}`.slice(0, 500);
    await db.notification.update({ where: { id: row.id }, data: { error } });
    return false;
  }
}

// Tant qu'aucun fournisseur SMS n'est branché, les SMS ne partent pas vraiment :
// le code de connexion est alors affiché à l'écran pour pouvoir tester.
// Dès qu'un fournisseur est branché, c'est aussi lui qui envoie les codes de connexion (à la place de Firebase).
export function isSmsTestMode(): boolean {
  return smsProvider() === null;
}

function smsProvider(): "smsto" | "twilio" | null {
  const p = process.env.SMS_PROVIDER?.trim().toLowerCase();
  return p === "smsto" || p === "twilio" ? p : null;
}

// Depuis 2024, les numéros gabonais ont 9 chiffres, le 0 compris : 077123456 devient +241077123456.
export function toInternational(phone: string): string {
  return `+241${phone}`;
}

async function sendWithTwilio(to: string, message: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  // Nom d'expéditeur validé (ex. « MaCuve ») ou numéro Twilio.
  const from = process.env.TWILIO_FROM;
  if (!sid || !token || !from) throw new Error("TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_FROM sont requis");
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
    body: new URLSearchParams({ To: toInternational(to), From: from, Body: message }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // Twilio renvoie { code, message } : c'est ce qui aide à comprendre le refus.
    const body = (await res.json().catch(() => null)) as { code?: number; message?: string } | null;
    throw new Error(`Twilio ${res.status}${body?.code ? ` (erreur ${body.code})` : ""} : ${body?.message ?? res.statusText}`);
  }
}

// sms.to (https://sms.to) : envoi vers Airtel Gabon, nom d'expéditeur « MaCuve » possible.
async function sendWithSmsTo(to: string, message: string) {
  const key = process.env.SMSTO_API_KEY;
  if (!key) throw new Error("SMSTO_API_KEY est requis");
  const res = await fetch("https://api.sms.to/sms/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ to: toInternational(to), message, sender_id: process.env.SMS_SENDER || "MaCuve" }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
  if (!res.ok || body?.success === false) {
    throw new Error(`sms.to ${res.status} : ${body?.message ?? res.statusText}`);
  }
}
