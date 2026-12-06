import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  scryptSync,
  timingSafeEqual,
  randomUUID,
} from "node:crypto";
import { sellerRates, qualificationGoals, inviterRate } from "./policy.ts";
import path from "node:path";
import { orderCodeCapacity } from "./order-code.ts";

export class UserError extends Error {}
export const sandbox = process.env.KALOPS_MODE !== "live";
const folder = path.resolve(
  process.env.KALOPS_DATA_DIR || "data",
  sandbox ? "sandbox" : "live",
);
let connection: DatabaseSync;
export function db() {
  if (connection) return connection;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(path.join(folder, "kalops.sqlite"));
  try {
    database.exec(`
    PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL,
      coupon TEXT NOT NULL UNIQUE, sponsor TEXT REFERENCES users(id), role TEXT NOT NULL DEFAULT 'reseller',
      status TEXT NOT NULL DEFAULT 'ativo', demo INTEGER DEFAULT 0, mfa TEXT, lastotp INTEGER DEFAULT 0,
      terms TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS users_sponsor ON users(sponsor);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY, starts INTEGER NOT NULL UNIQUE, rates TEXT NOT NULL, goals TEXT NOT NULL, hold INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,coupon TEXT NOT NULL, owner TEXT REFERENCES users(id),base INTEGER NOT NULL,refunded INTEGER NOT NULL DEFAULT 0,items TEXT NOT NULL,created INTEGER NOT NULL,plan INTEGER REFERENCES plans(id));
    CREATE INDEX IF NOT EXISTS orders_owner ON orders(owner,created);
    CREATE TABLE IF NOT EXISTS order_buyers(order_id TEXT PRIMARY KEY REFERENCES orders(id),user_id TEXT NOT NULL REFERENCES users(id));
    CREATE INDEX IF NOT EXISTS orders_buyer ON order_buyers(user_id);
    CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,order_id TEXT REFERENCES orders(id),user_id TEXT REFERENCES users(id),level INTEGER NOT NULL,bps INTEGER NOT NULL,value INTEGER NOT NULL,kind TEXT NOT NULL,available INTEGER NOT NULL,created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS entries_user ON entries(user_id,created);
    CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payouts(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),amount INTEGER NOT NULL,pix TEXT NOT NULL,mask TEXT NOT NULL,state TEXT NOT NULL,receipt TEXT,created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor TEXT,action TEXT NOT NULL,ref TEXT NOT NULL,detail TEXT NOT NULL,created INTEGER NOT NULL);

  `);
    const version = database.prepare("PRAGMA user_version").get()?.user_version;
    if (Number(version) < 2) {
      database.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS order_numbers (
        seq INTEGER PRIMARY KEY AUTOINCREMENT CHECK(seq BETWEEN 1 AND ${orderCodeCapacity}),
        order_id TEXT NOT NULL UNIQUE REFERENCES orders(id)
      );
      CREATE TRIGGER IF NOT EXISTS assign_order_number AFTER INSERT ON orders BEGIN
        INSERT INTO order_numbers(order_id) VALUES(NEW.id);
      END;
      INSERT INTO order_numbers(order_id)
        SELECT o.id FROM orders o
        WHERE NOT EXISTS (SELECT 1 FROM order_numbers n WHERE n.order_id=o.id)
        ORDER BY o.created,o.rowid;
      PRAGMA user_version=2;
      COMMIT;
    `);
    }
    database.exec("BEGIN IMMEDIATE");
    if (
      Number(database.prepare("PRAGMA user_version").get()?.user_version) < 3
    ) {
      database.exec(`
        ALTER TABLE users ADD COLUMN invite_code TEXT;
        UPDATE users SET invite_code='REV-' || hex(randomblob(6));
        CREATE UNIQUE INDEX users_invite ON users(invite_code);
        ALTER TABLE plans ADD COLUMN inviter_bps INTEGER;
        PRAGMA user_version=3;
      `);
    }
    if (sandbox) {
      const rates = JSON.stringify(sellerRates),
        goals = JSON.stringify(qualificationGoals);
      database
        .prepare(
          "INSERT OR IGNORE INTO plans(id,starts,rates,goals,hold,inviter_bps) VALUES(1,0,?,?,0,?)",
        )
        .run(rates, goals, inviterRate);
      database
        .prepare(
          `INSERT INTO plans(starts,rates,goals,hold,inviter_bps)
        SELECT unixepoch(),?,?,hold,? FROM plans
        WHERE id=(SELECT id FROM plans WHERE starts<=unixepoch() ORDER BY starts DESC LIMIT 1)
          AND inviter_bps IS NULL AND starts<unixepoch()`,
        )
        .run(rates, goals, inviterRate);
    }
    database.exec("COMMIT");
    connection = database;
    return connection;
  } catch (error) {
    database.close();
    throw error;
  }
}
export const rows = <T>(sql: string, ...args: SQLInputValue[]) =>
  db()
    .prepare(sql)
    .all(...args) as T[];
export const one = <T>(sql: string, ...args: SQLInputValue[]) =>
  rows<T>(sql, ...args)[0];
export const run = (sql: string, ...args: SQLInputValue[]) =>
  db()
    .prepare(sql)
    .run(...args);
export const now = () => Math.floor(Date.now() / 1000);
export function tx<T>(work: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db().exec("COMMIT");
    return result;
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}
export function audit(actor: string, action: string, ref: string, detail = "") {
  run(
    "INSERT INTO audit(actor,action,ref,detail,created) VALUES(?,?,?,?,?)",
    actor,
    action,
    ref,
    detail,
    now(),
  );
}
function secret() {
  db();
  const file = path.join(folder, "private.key");
  try {
    writeFileSync(file, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  return readFileSync(file);
}
export function seal(input: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([cipher.update(input, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
export function unseal(value: string) {
  const b = Buffer.from(value, "base64"),
    d = createDecipheriv("aes-256-gcm", secret(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
}
export function hashPass(pass: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + "." + scryptSync(pass, salt, 64).toString("hex");
}
export function matches(pass: string, hash: string) {
  const [salt, value] = hash.split(".");
  return timingSafeEqual(scryptSync(pass, salt, 64), Buffer.from(value, "hex"));
}
export type User = {
  id: string;
  name: string;
  email: string;
  coupon: string;
  invite_code: string;
  role: string;
  status: string;
  demo: number;
  sponsor: string | null;
  created: number;
};
export function newUser(
  name: string,
  email: string,
  pass: string,
  sponsor: string | null,
  demo = false,
) {
  if (one("SELECT 1 FROM users WHERE email=?", email))
    throw new UserError("Este e-mail já está cadastrado.");
  const id = randomUUID(),
    coupon = "KLP-" + randomBytes(4).toString("hex").toUpperCase();
  run(
    "INSERT INTO users(id,name,email,pass,coupon,invite_code,sponsor,demo,terms,created) VALUES(?,?,?,?,?,?,?,?,?,?)",
    id,
    name,
    email,
    hashPass(pass),
    coupon,
    "REV-" + randomBytes(6).toString("hex").toUpperCase(),
    sponsor,
    Number(demo),
    "piloto-v1",
    now(),
  );
  return one<User>("SELECT * FROM users WHERE id=?", id)!;
}
export function limit(key: string, max: number, seconds: number) {
  const t = now();
  run("DELETE FROM limits WHERE expires<=?", t);
  const row = one<{ n: number }>(
    "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n",
    key,
    t + seconds,
  );
  if (row.n > max)
    throw new UserError("Muitas tentativas. Aguarde alguns minutos.");
}
