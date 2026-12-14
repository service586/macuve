"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Auth, ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import { checkCustomerPhone, firebaseCustomerLogin, pinCustomerLogin } from "../actions";
import { PinField } from "./PinField";
import { NewAccountNotice } from "./NewAccountNotice";
import { Alert, buttonClass, inputClass, labelClass, secondaryButtonClass } from "@/components/ui";
import { displayPhone } from "@/lib/phone";
import type { FirebaseWebConfig } from "@/lib/firebaseConfig";

// Firebase n'est chargé que sur les pages où l'on se connecte.
let authPromise: Promise<Auth> | null = null;
function getFirebaseAuth(config: FirebaseWebConfig): Promise<Auth> {
  authPromise ??= (async () => {
    const { getApps, initializeApp } = await import("firebase/app");
    const { initializeAuth, inMemoryPersistence } = await import("firebase/auth");
    const app = getApps()[0] ?? initializeApp(config);
    // Firebase ne sert qu'à vérifier le numéro : la session reste celle du site, rien n'est gardé dans le navigateur.
    const auth = initializeAuth(app, { persistence: inMemoryPersistence });
    auth.languageCode = "fr";
    return auth;
  })();
  return authPromise;
}

function errorCode(e: unknown): string {
  return typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
}

function messageFor(e: unknown): string {
  const code = errorCode(e);
  const messages: Record<string, string> = {
    "auth/invalid-phone-number": "Numéro refusé par le service SMS. Vérifiez-le.",
    "auth/too-many-requests": "Trop de tentatives avec ce téléphone. Réessayez plus tard.",
    "auth/quota-exceeded": "Le service SMS est momentanément saturé. Réessayez plus tard.",
    "auth/invalid-verification-code": "Code incorrect.",
    "auth/code-expired": "Code expiré. Demandez-en un nouveau.",
    "auth/network-request-failed": "Pas de connexion Internet. Réessayez.",
  };
  // Les autres erreurs (domaine non autorisé, SMS désactivé pour le Gabon…) relèvent du réglage Firebase :
  // le code est affiché pour pouvoir le corriger.
  if (messages[code]) return messages[code];
  // Détail renvoyé par Firebase (ex. « Hostname match not found »), utile pour corriger le réglage en cause.
  const detail = e instanceof Error ? e.message.replace(/^Firebase:\s*/, "").replace(/\s*\(auth\/[^)]*\)\.?$/, "").trim() : "";
  const prefix = code === "auth/captcha-check-failed" ? "La vérification anti-robot a échoué" : "L'envoi du code n'a pas fonctionné";
  const info = [code, detail && !/^Error$/i.test(detail) ? detail : ""].filter(Boolean).join(" : ");
  return `${prefix}${info ? ` (${info})` : ""}. Rechargez la page et réessayez.`;
}

export function FirebasePhoneLogin({ config, next }: { config: FirebaseWebConfig; next?: string }) {
  const [step, setStep] = useState<"phone" | "pin" | "code">("phone");
  // Vrai quand le SMS sert à remplacer un code secret oublié.
  const [reset, setReset] = useState(false);
  // Vrai quand le numéro n'a pas encore de compte : le SMS sert à l'inscription.
  const [isNew, setIsNew] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const confirmation = useRef<ConfirmationResult | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const captchaHost = useRef<HTMLDivElement>(null);

  useEffect(() => () => verifier.current?.clear(), []);

  // Un nouveau reCAPTCHA à chaque demande : une vérification anti-robot ne sert qu'une fois.
  async function freshVerifier(auth: Auth): Promise<RecaptchaVerifier> {
    const { RecaptchaVerifier } = await import("firebase/auth");
    // Un nouvel emplacement à chaque fois : reCAPTCHA refuse de s'afficher deux fois au même endroit.
    verifier.current?.clear();
    const slot = document.createElement("div");
    captchaHost.current?.replaceChildren(slot);
    verifier.current = new RecaptchaVerifier(auth, slot, { size: "invisible" });
    return verifier.current;
  }

  async function sendCode(target: string) {
    const auth = await getFirebaseAuth(config);
    const { signInWithPhoneNumber } = await import("firebase/auth");
    // Numéros gabonais à 9 chiffres (+241 077…) ; ancienne écriture à 8 chiffres (+241 77…) si Firebase refuse la première.
    try {
      confirmation.current = await signInWithPhoneNumber(auth, `+241${target}`, await freshVerifier(auth));
    } catch (e) {
      if (errorCode(e) !== "auth/invalid-phone-number") throw e;
      confirmation.current = await signInWithPhoneNumber(auth, `+241${target.slice(1)}`, await freshVerifier(auth));
    }
  }

  async function onPhone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const checked = await checkCustomerPhone(String(new FormData(e.currentTarget).get("phone") ?? ""));
      if (!checked.ok) return setError(checked.error);
      setPhone(checked.phone);
      setIsNew(checked.isNew);
      // Compte déjà protégé par un code secret : pas de SMS.
      if (checked.hasPin) return setStep("pin");
      await sendCode(checked.phone);
      setReset(false);
      setStep("code");
    } catch (err) {
      console.error("Envoi du code Firebase :", err);
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  async function onPin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      // En cas de succès, le serveur redirige et ne renvoie rien.
      const result = await pinCustomerLogin(phone, String(new FormData(e.currentTarget).get("pin") ?? ""), next ?? "");
      if (!result?.error) return;
      setError(result.error);
      if (result.needSms) setStep("phone");
    } catch (err) {
      console.error("Connexion par code secret :", err);
      setError("La connexion n'a pas fonctionné. Vérifiez Internet et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  // Code secret oublié : on confirme le numéro par SMS, puis le client en choisit un nouveau.
  async function onForgot() {
    setBusy(true);
    setError(undefined);
    try {
      await sendCode(phone);
      setReset(true);
      setStep("code");
    } catch (err) {
      console.error("Envoi du code Firebase :", err);
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setBusy(true);
    setError(undefined);
    try {
      await sendCode(phone);
    } catch (err) {
      console.error("Renvoi du code Firebase :", err);
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  async function onCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!confirmation.current) return setStep("phone");
    setBusy(true);
    setError(undefined);
    try {
      const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
      const credential = await confirmation.current.confirm(code);
      const idToken = await credential.user.getIdToken();
      await (await getFirebaseAuth(config)).signOut();
      // En cas de succès, le serveur redirige et ne renvoie rien : seul un refus porte un message.
      const result = await firebaseCustomerLogin(idToken, next ?? "", reset);
      if (result?.error) setError(result.error);
    } catch (err) {
      console.error("Vérification du code Firebase :", err);
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {step === "phone" ? (
        <form onSubmit={onPhone} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="phone">
              Votre numéro Airtel Money
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className={inputClass}
              placeholder="077 12 34 56"
              defaultValue={phone ? displayPhone(phone) : undefined}
              required
            />
          </div>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Patientez…" : "Continuer"}
          </button>
        </form>
      ) : step === "pin" ? (
        <>
          <form onSubmit={onPin} className="space-y-4">
            <p className="text-sm text-slate-600">Bon retour ! Entrez le code secret de votre compte {displayPhone(phone)}.</p>
            <PinField autoFocus />
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Vérification…" : "Se connecter"}
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onForgot} disabled={busy} className={`${secondaryButtonClass} text-sm`}>
              Code secret oublié ?
            </button>
            <button
              type="button"
              onClick={() => {
                setError(undefined);
                setStep("phone");
              }}
              disabled={busy}
              className={`${secondaryButtonClass} text-sm`}
            >
              Changer de numéro
            </button>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={onCode} className="space-y-4">
            {isNew && !reset && <NewAccountNotice phone={phone} />}
            <p className="text-sm text-slate-600">Code envoyé par SMS au {displayPhone(phone)}.</p>
            <p className="text-xs text-slate-500">
              Pas reçu au bout d&apos;une minute ? Regardez dans les messages <strong>Spam</strong> ou <strong>Bloqués</strong> de
              votre téléphone : le code vient d&apos;un expéditeur inconnu.
            </p>
            <div>
              <label className={labelClass} htmlFor="code">
                Code à 6 chiffres
              </label>
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                className={`${inputClass} font-mono text-xl tracking-[0.4em]`}
                required
                autoFocus
              />
            </div>
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Vérification…" : "Valider"}
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onResend} disabled={busy} className={`${secondaryButtonClass} text-sm`}>
              Renvoyer le code
            </button>
            <button
              type="button"
              onClick={() => {
                setError(undefined);
                setStep("phone");
              }}
              disabled={busy}
              className={`${secondaryButtonClass} text-sm`}
            >
              Changer de numéro
            </button>
          </div>
        </>
      )}
      <div ref={captchaHost} />
    </div>
  );
}
