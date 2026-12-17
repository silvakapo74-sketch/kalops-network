import { randomBytes } from "node:crypto";
import { products } from "./catalog.ts";
import { newUser, one, run, sandbox, tx, type User } from "./db.ts";
import { processEvent } from "./finance.ts";

const day = 86400;

export function seedDemoTeam(user: User) {
  if (!sandbox || !user.demo || user.sponsor) return;

  const team = tx(() => {
    const root = one<User>(
      "SELECT * FROM users WHERE id=? AND demo=1 AND sponsor IS NULL AND role='reseller'",
      user.id,
    );
    if (!root) return;

    const invite = (
      name: string,
      sponsor: User,
      days: number,
      status = "ativo",
    ) => {
      const email = `demo-${root.id}-${name.split(" ")[0].toLowerCase()}@example.invalid`;
      const existing = one<User>(
        "SELECT * FROM users WHERE email=? AND sponsor=? AND demo=1",
        email,
        sponsor.id,
      );
      if (existing) return existing;
      const member = newUser(
        name,
        email,
        randomBytes(32).toString("hex"),
        sponsor.id,
        true,
      );
      run(
        "UPDATE users SET created=?, status=? WHERE id=? AND demo=1",
        root.created - days * day,
        status,
        member.id,
      );
      return member;
    };

    const ana = invite("Ana Ribeiro", root, 24);
    const bruno = invite("Bruno Costa", root, 21);
    invite("Camila Reis", root, 1);
    const diego = invite("Diego Martins", ana, 18);
    invite("Elisa Lopes", bruno, 12, "suspenso");
    const fabio = invite("Fabio Lima", diego, 14);
    const gabi = invite("Gabriela Santos", fabio, 9);
    const hugo = invite("Hugo Rocha", gabi, 5);
    return { time: root.created, ana, bruno, diego, fabio, gabi, hugo };
  });
  if (!team) return;

  // Cada evento abre sua própria transação. IDs e datas estáveis permitem
  // retomar uma carga interrompida sem duplicar pedidos ou comissões.
  const sale = (seller: User, days: number, sku: string, quantity: number) => {
    const product = products.find((p) => p.id === sku)!;
    const id = `DEMO-${seller.id}-${days}`;
    processEvent({
      type: "order.paid",
      eventId: id,
      orderId: id,
      coupon: seller.coupon,
      buyerEmail: `cliente-${seller.id}@example.invalid`,
      paidAt: team.time - days * day,
      items: [{ sku, quantity, netCents: product.price * quantity }],
    });
  };
  sale(team.ana, 12, "stone", 6);
  sale(team.diego, 9, "leave", 4);
  sale(team.bruno, 7, "ice", 3);
  sale(team.fabio, 5, "oleo", 4);
  sale(team.ana, 3, "seco", 5);
  sale(team.gabi, 2, "orion", 3);
  sale(team.diego, 1, "stone", 4);
  sale(team.bruno, 0, "oleo", 2);
  sale(team.hugo, 0, "seco", 3);
}
