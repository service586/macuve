import { createRemoteJWKSet, jwtVerify } from "jose";
import { normalizeGabonPhone } from "./phone";

// Clés publiques de Google qui signent les jetons Firebase Authentication. Aucun compte de service n'est nécessaire.
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

// Le jeton doit venir d'une vérification par SMS toute récente.
const MAX_AGE_SECONDS = 10 * 60;

// Vérifie le jeton remis par Firebase après la saisie du code SMS et renvoie le numéro vérifié (ex. 077123456).
export async function verifyFirebasePhoneToken(idToken: string): Promise<{ ok: true; phone: string } | { ok: false; error: string }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return { ok: false, error: "Firebase n'est pas configuré sur le serveur." };
  try {
    const { payload } = await jwtVerify(idToken, JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ["RS256"],
    });
    const authTime = typeof payload.auth_time === "number" ? payload.auth_time : 0;
    if (!payload.sub || Date.now() / 1000 - authTime > MAX_AGE_SECONDS) {
      return { ok: false, error: "Vérification expirée. Recommencez." };
    }
    const phone = typeof payload.phone_number === "string" ? normalizeGabonPhone(payload.phone_number) : null;
    if (!phone) return { ok: false, error: "Le numéro vérifié n'est pas un numéro gabonais." };
    return { ok: true, phone };
  } catch (e) {
    console.error("Jeton Firebase refusé :", e instanceof Error ? e.message : e);
    return { ok: false, error: "La vérification du code a échoué. Recommencez." };
  }
}
