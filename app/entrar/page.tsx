import { Auth } from "@/components/auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  return <Auth error={(await searchParams).erro} />;
}
