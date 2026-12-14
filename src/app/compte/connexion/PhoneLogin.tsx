"use client";

import type { FirebaseWebConfig } from "@/lib/firebaseConfig";
import { CodeLoginForm } from "./CodeLoginForm";
import { FirebasePhoneLogin } from "./FirebasePhoneLogin";

// Inscription / connexion du client avec son numéro Airtel Money vérifié par SMS.
// Avec un fournisseur SMS (SMS_PROVIDER), le site envoie lui-même le code ; sinon Firebase s'il est configuré ;
// sinon mode test (code affiché à l'écran).
export function PhoneLogin({ firebase, next }: { firebase: FirebaseWebConfig | null; next?: string }) {
  return firebase ? <FirebasePhoneLogin config={firebase} next={next} /> : <CodeLoginForm next={next} />;
}
