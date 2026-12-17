"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Share2,
  X,
} from "lucide-react";
import { money, products, store } from "@/lib/catalog";
import styles from "./catalog.module.css";

const campaigns = ["stone", "leave", "orion"];
const shelf = products
  .map((product) => {
    const campaign = campaigns.indexOf(product.id);
    return {
      ...product,
      group: product.category.startsWith("Barba") ? "Barba" : "Cabelo",
      image:
        campaign >= 0
          ? `/campanha/${product.id}.png`
          : product.photo && "/produtos/" + product.photo,
      order:
        campaign >= 0 ? campaign : campaigns.length + Number(!product.photo),
    };
  })
  .sort((a, b) => a.order - b.order);

type Product = (typeof shelf)[number];

function draft(product: Product, coupon: string) {
  const pack = product.category.split(" · ")[1];
  const name = product.name + (pack ? ` (${pack})` : "");
  const details = product.path
    ? store + product.path
    : "Fale comigo para conferir a disponibilidade.";
  return `Oi! Minha sugestão da Kalops para a sua barbearia é ${name}. Use meu cupom de compra ${coupon} ao fazer o pedido.\n\n${details}`;
}

function ShareProduct({
  product,
  coupon,
  demo,
  onClose,
}: {
  product: Product;
  coupon: string;
  demo: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(
    () =>
      (demo
        ? "[Demonstração Kalops · cupom de teste, sem validade na loja]\n\n"
        : "") + draft(product, coupon),
  );
  const [status, setStatus] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setCanShare(typeof navigator.share === "function");
    dialog.current?.showModal();
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Mensagem copiada.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus("Texto selecionado. Use a opção Copiar do seu dispositivo.");
    }
  }

  async function share() {
    setStatus("");
    try {
      await navigator.share({ text });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("Não foi possível abrir o compartilhamento. Copie a mensagem.");
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="share-title"
      onClose={onClose}
    >
      <header>
        <h2 id="share-title">Compartilhar produto</h2>
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </header>
      <div className={styles.selection}>
        {product.image && (
          <Image src={product.image} alt="" width={72} height={72} />
        )}
        <div>
          <strong>{product.name}</strong>
          {product.image && (
            <a href={product.image} download>
              <Download size={15} aria-hidden="true" /> Baixar foto
            </a>
          )}
        </div>
      </div>
      <label htmlFor="share-draft">Edite a mensagem antes de enviar</label>
      <textarea
        id="share-draft"
        ref={field}
        rows={7}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setStatus("");
        }}
      />
      {demo && (
        <small>Este cupom é de teste. Use apenas na demonstração.</small>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={copy} disabled={!text.trim()}>
          {status === "Mensagem copiada." ? (
            <Check size={16} />
          ) : (
            <Copy size={16} />
          )}
          Copiar mensagem
        </button>
        {canShare && (
          <button type="button" onClick={share} disabled={!text.trim()}>
            <Share2 size={16} /> Compartilhar
          </button>
        )}
      </div>
      <p role="status">{status}</p>
    </dialog>
  );
}

export function CatalogShelf({
  coupon,
  demo,
}: {
  coupon: string;
  demo: boolean;
}) {
  const [group, setGroup] = useState("Todos");
  const [selected, setSelected] = useState<Product | null>(null);
  const items = shelf.filter((p) => group === "Todos" || p.group === group);
  return (
    <>
      <div className={styles.toolbar}>
        <div role="group" aria-label="Filtrar produtos">
          {["Todos", "Cabelo", "Barba"].map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={group === label}
              onClick={() => setGroup(label)}
            >
              {label}
            </button>
          ))}
        </div>
        {demo && (
          <a href="#simular" className={styles.jump}>
            Simular venda <ArrowDown size={14} aria-hidden="true" />
          </a>
        )}
      </div>
      <p className="sr-only" role="status">
        {items.length} produtos
      </p>
      <div className={styles.grid}>
        {items.map((p, i) => (
          <article key={p.id} className={styles.product}>
            <div className={styles.photo}>
              {p.image ? (
                <Image
                  src={p.image}
                  alt={p.name}
                  fill
                  loading={i < 3 ? "eager" : "lazy"}
                  sizes="(max-width: 760px) 50vw, (max-width: 1060px) 36vw, 30vw"
                />
              ) : (
                <>
                  <Image
                    src="/brand/simbolo.png"
                    alt=""
                    width={58}
                    height={96}
                    unoptimized
                  />
                  <span>Produto sem foto</span>
                </>
              )}
            </div>
            <div className={styles.info}>
              <small>{p.category}</small>
              <h2>{p.name}</h2>
              <div className={styles.price}>
                <strong>{money(p.price)}</strong>
                {p.path && (
                  <a
                    href={store + p.path}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Ver na loja · ${p.name} (nova aba)`}
                  >
                    Ver na loja <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                )}
              </div>
              <button
                type="button"
                aria-label={`Compartilhar ${p.name}`}
                aria-haspopup="dialog"
                onClick={() => setSelected(p)}
              >
                <Share2 size={16} aria-hidden="true" /> Compartilhar
              </button>
            </div>
          </article>
        ))}
      </div>
      {selected && (
        <ShareProduct
          product={selected}
          coupon={coupon}
          demo={demo}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
