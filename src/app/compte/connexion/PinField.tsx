import { inputClass, labelClass } from "@/components/ui";

// Champ du code secret à 4 chiffres, masqué, avec le clavier numérique sur téléphone.
export function PinField({ id = "pin", label = "Code secret (4 chiffres)", autoFocus = false }: { id?: string; label?: string; autoFocus?: boolean }) {
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="\d{4}"
        maxLength={4}
        title="4 chiffres"
        className={`${inputClass} font-mono text-xl tracking-[0.6em]`}
        required
        autoFocus={autoFocus}
      />
    </div>
  );
}
