import { one } from "@/lib/db";
import { Auth } from "@/components/auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ref?: string; convite?: string }>;
}) {
  const q = await searchParams;
  const legacy =
    q.ref && !q.convite
      ? one<{ invite_code: string }>(
          "SELECT invite_code FROM users WHERE coupon=? AND status='ativo'",
          q.ref.toUpperCase(),
        )
      : undefined;
  return (
    <Auth
      signup
      error={q.erro}
      refCode={q.convite ?? legacy?.invite_code ?? q.ref}
    />
  );
}
