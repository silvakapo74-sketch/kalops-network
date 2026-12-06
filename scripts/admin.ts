import { Secret, TOTP } from "otpauth";
import { newUser, one, run, tx, seal, audit } from "../lib/db.ts";
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  pass = process.env.ADMIN_PASSWORD || "";
if (!email?.includes("@") || pass.length < 12)
  throw Error("Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 12 caracteres).");
const key = new Secret({ size: 20 });
tx(() => {
  if (one("SELECT 1 FROM users WHERE email=?", email))
    throw Error("Já existe uma conta com esse e-mail.");
  const user = newUser("Administração Kalops", email, pass, null);
  run(
    "UPDATE users SET role='admin',mfa=? WHERE id=?",
    seal(key.base32),
    user.id,
  );
  audit(user.id, "admin.criado", user.id);
});
console.log(
  "Cadastre esta chave no autenticador em um terminal privado:",
  key.base32,
);
console.log(
  "Conta:",
  new TOTP({ issuer: "Kalops Network", label: email, secret: key }).label,
);
