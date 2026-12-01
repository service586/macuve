"use client";

import type { FirebaseWebConfig } from "@/lib/firebaseConfig";
import { CodeLoginForm } from "./CodeLoginForm";
import { FirebasePhoneLogin } from "./FirebasePhoneLogin";

// Inscription / connexion du client avec son numéro Airtel Money vérifié par SMS.
// Avec Firebase configuré, c'est Firebase qui envoie le SMS ; sinon le site reste en mode test.
export function PhoneLogin({ firebase, next }: { firebase: FirebaseWebConfig | null; next?: string }) {
  return firebase ? <FirebasePhoneLogin config={firebase} next={next} /> : <CodeLoginForm next={next} />;
}
