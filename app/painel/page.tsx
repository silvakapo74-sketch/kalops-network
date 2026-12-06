import { requireUser } from "@/lib/session";
import { Overview, type Query } from "@/components/panel";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <Overview u={await requireUser()} q={await searchParams} />;
}
