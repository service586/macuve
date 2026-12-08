// Configuration web Firebase (Console Firebase > Paramètres du projet > Vos applications > Application Web).
// Ces valeurs ne sont pas secrètes : elles sont de toute façon visibles dans le navigateur.
// Tant qu'elles manquent, le site reste en mode test : le code de connexion s'affiche à l'écran.
export type FirebaseWebConfig = { apiKey: string; authDomain: string; projectId: string; appId: string };

export function getFirebaseWebConfig(): FirebaseWebConfig | null {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !projectId || !appId) return null;
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`;
  return { apiKey, authDomain, projectId, appId };
}
