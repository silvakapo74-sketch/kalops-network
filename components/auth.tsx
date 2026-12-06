import Link from "next/link";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { register, login, demo } from "@/lib/actions";
import { sandbox } from "@/lib/db";
export function Auth({
  signup = false,
  refCode = "",
  error,
}: {
  signup?: boolean;
  refCode?: string;
  error?: string;
}) {
  return (
    <main className="auth">
      <aside>
        <Link href="/">
          <Brand />
        </Link>
        <img
          className="auth-photo"
          src="/brand/barbearia.jpg"
          alt="Barbearia Kalops"
        />
        <span>Kalops Cosméticos</span>
      </aside>
      <section>
        <Link href="/" className="back">
          <ArrowLeft size={15} /> Início
        </Link>
        <div className="kicker">
          <i /> Área de revenda
        </div>
        <h1>{signup ? "Crie sua conta" : "Acesse seu painel"}</h1>
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        <form className="fields" action={signup ? register : login}>
          {signup && (
            <label>
              Nome
              <input
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={70}
                required
              />
            </label>
          )}
          <label>
            E-mail
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Senha
            <input
              type="password"
              name="pass"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 10 : 1}
              placeholder={signup ? "Pelo menos 10 caracteres" : undefined}
              required
              maxLength={128}
            />
          </label>
          {signup ? (
            <>
              <label>
                Cupom de indicação (opcional)
                <input name="ref" defaultValue={refCode} maxLength={24} />
              </label>
              <label className="check">
                <input type="checkbox" required name="terms" />{" "}
                <span>
                  Li e aceito as{" "}
                  <Link href="/regras" target="_blank">
                    regras do programa e de privacidade
                  </Link>
                  .
                </span>
              </label>
            </>
          ) : (
            <details>
              <summary>Acesso administrativo</summary>
              <label>
                Código do autenticador
                <input
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                />
              </label>
            </details>
          )}
          <Button>
            {signup ? "Criar minha conta" : "Entrar"} <ArrowRight size={16} />
          </Button>
        </form>
        <p>
          {signup ? "Já tem conta?" : "Primeiro acesso?"}{" "}
          <Link className="under" href={signup ? "/entrar" : "/cadastro"}>
            {signup ? "Entrar" : "Cadastre-se"}
          </Link>
        </p>
        {!signup && sandbox && (
          <form action={demo}>
            <Button variant="outline">Explorar demonstração</Button>
          </form>
        )}
      </section>
    </main>
  );
}
