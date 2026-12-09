"use client";

import { useActionState } from "react";
import { setupCustomerAccount, type SetupState } from "../actions";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { PinField } from "../connexion/PinField";

export function SetupForm({ name, needsPin, next }: { name: string; needsPin: boolean; next: string }) {
  const [state, action] = useActionState<SetupState, FormData>(setupCustomerAccount, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <div>
        <label className={labelClass} htmlFor="name">
          Votre nom
        </label>
        <input key={state?.name} id="name" name="name" defaultValue={state?.name ?? name} className={inputClass} autoComplete="name" minLength={2} required />
      </div>
      {needsPin && (
        <>
          <p className="text-sm text-slate-600">
            Choisissez un code secret à 4 chiffres. Vous resterez connecté sur ce téléphone ; le code vous servira seulement
            pour vous reconnecter (nouveau téléphone, après une déconnexion), sans attendre de SMS.
          </p>
          <PinField label="Code secret" />
          <PinField id="pinConfirm" label="Confirmez le code secret" />
        </>
      )}
      <SubmitButton pendingText="Enregistrement…">Terminer</SubmitButton>
    </form>
  );
}
