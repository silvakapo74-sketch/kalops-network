import { createHmac, timingSafeEqual } from "node:crypto";
import { processEvent } from "@/lib/finance";
import { UserError, now } from "@/lib/db";
import { ZodError } from "zod";
export async function POST(req: Request) {
  const secret = process.env.KALOPS_WEBHOOK_SECRET;
  if (!secret || secret.length < 32)
    return Response.json(
      { erro: "Integração não configurada" },
      { status: 503 },
    );
  const time = req.headers.get("x-kalops-timestamp") || "",
    sig = req.headers.get("x-kalops-signature") || "";
  if (
    !/^\d{10}$/.test(time) ||
    Math.abs(now() - Number(time)) > 300 ||
    !/^[a-f0-9]{64}$/.test(sig)
  )
    return new Response(null, { status: 401 });
  const stream = req.body?.getReader();
  if (!stream) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    size += value.length;
    if (size > 65536) {
      await stream.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  const body = Buffer.concat(chunks);
  const expected = createHmac("sha256", secret)
    .update(time + ".")
    .update(body)
    .digest();
  if (!timingSafeEqual(expected, Buffer.from(sig, "hex")))
    return new Response(null, { status: 401 });
  try {
    return Response.json({
      resultado: processEvent(JSON.parse(body.toString())),
    });
  } catch (e) {
    if (
      e instanceof UserError ||
      e instanceof SyntaxError ||
      e instanceof ZodError
    )
      return Response.json(
        { erro: e instanceof UserError ? e.message : "Evento inválido" },
        { status: 422 },
      );
    throw e;
  }
}
