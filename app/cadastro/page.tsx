import { Auth } from "@/components/auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ref?: string }>;
}) {
  const q = await searchParams;
  return <Auth signup error={q.erro} refCode={q.ref} />;
}
