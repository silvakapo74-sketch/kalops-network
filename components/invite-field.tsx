"use client";
import { useState } from "react";
export function InviteField({ code }: { code?: string }) {
  const [choice, setChoice] = useState(code !== undefined ? "sim" : "");
  return (
    <fieldset className="invite-field">
      <legend>Você tem um cupom de indicação?</legend>
      <div>
        {[
          ["sim", "Sim"],
          ["nao", "Não"],
        ].map(([value, text]) => (
          <label key={value}>
            <input
              type="radio"
              name="hasInvite"
              required
              value={value}
              checked={choice === value}
              onChange={() => setChoice(value)}
            />
            {text}
          </label>
        ))}
      </div>
      {choice === "sim" && (
        <label>
          Cupom do revendedor que convidou você
          <input
            name="ref"
            defaultValue={code}
            required
            placeholder="REV-…"
            maxLength={24}
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
      )}
    </fieldset>
  );
}
