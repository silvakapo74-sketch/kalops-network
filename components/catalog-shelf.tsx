"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Link2,
  Plus,
  RotateCcw,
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

function draft(selection: Product[], coupon: string, demo: boolean) {
  const intro = demo
    ? "[Demonstração Kalops · cupom de teste, sem validade na loja]\n"
    : "";
  const suggestions = selection.map((product) => {
    const pack = product.category.split(" · ")[1];
    const name = product.name + (pack ? ` (${pack})` : "");
    const details = product.path
      ? store + product.path
      : "Fale comigo para conferir a disponibilidade.";
    return { name, details };
  });
  const order = `Use meu cupom de compra ${coupon} ao fazer o pedido.`;
  if (suggestions.length === 1) {
    const { name, details } = suggestions[0];
    return `${intro}Oi! Minha sugestão da Kalops para a sua barbearia é ${name}. ${order}\n\n${details}`;
  }
  const list = suggestions
    .map(({ name, details }) => `${name}\n${details}`)
    .join("\n\n");
  return `${intro}Oi! Separei estas sugestões da Kalops para a sua barbearia.\n\n${list}\n\n${order}`;
}

function ShareProduct({
  selection,
  coupon,
  demo,
  saved,
  onClose,
}: {
  selection: Product[];
  coupon: string;
  demo: boolean;
  saved?: string;
  onClose: (value?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const original = draft(selection, coupon, demo);
  const [text, setText] = useState(saved ?? original);
  const [undo, setUndo] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";
  const product = selection.length === 1 ? selection[0] : null;
  const links = selection.filter((item) => item.path);
  const changed = text !== original;
  const missing =
    !text.includes(coupon) ||
    links.some((item) => !text.includes(store + item.path));
  useEffect(() => {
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
      onClose={() => onClose(changed ? text : undefined)}
    >
      <header>
        <h2 id="share-title">
          {product
            ? "Compartilhar produto"
            : `Compartilhar ${selection.length} itens`}
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </header>
      <div className={styles.selection}>
        {product?.image && (
          <Image src={product.image} alt="" width={72} height={72} />
        )}
        <div>
          <strong>{selection.map((item) => item.name).join(" · ")}</strong>
          {product?.image && (
            <a href={product.image} download>
              <Download size={15} aria-hidden="true" /> Baixar foto
            </a>
          )}
        </div>
      </div>
      <div className={styles.editor}>
        <label htmlFor="share-draft">Mensagem</label>
        {(changed || undo !== null) && (
          <button
            type="button"
            onClick={() => {
              setText(undo ?? original);
              setUndo(changed ? text : null);
              setStatus(
                changed
                  ? "Mensagem original restaurada."
                  : "Edição recuperada.",
              );
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            {changed ? "Restaurar original" : "Desfazer"}
          </button>
        )}
      </div>
      <textarea
        id="share-draft"
        aria-describedby="share-details"
        ref={field}
        rows={7}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setUndo(null);
          setStatus("");
        }}
      />
      <div id="share-details" className={styles.review}>
        <div>
          {demo ? "Cupom de teste" : "Cupom de compra"}
          <code>{coupon}</code>
        </div>
        {links.length > 0 && (
          <span>
            <Link2 size={15} aria-hidden="true" />
            <span className="sr-only">Loja de atacado </span>
            {new URL(store).hostname}
          </span>
        )}
        {links.length < selection.length && (
          <span>Consulte a disponibilidade dos itens sem link.</span>
        )}
        {missing && (
          <strong>Confira o cupom e os links na mensagem editada.</strong>
        )}
      </div>
      <small>O rascunho fica aqui até você sair do catálogo.</small>
      <div className={styles.actions}>
        <button
          type="button"
          aria-label="Copiar mensagem"
          onClick={copy}
          disabled={!text.trim()}
        >
          {status === "Mensagem copiada." ? (
            <Check size={16} />
          ) : (
            <Copy size={16} />
          )}
          <span>
            Copiar
            <span className={canShare ? styles.copySuffix : undefined}>
              {" "}
              mensagem
            </span>
          </span>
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
  const [picked, setPicked] = useState<string[]>([]);
  const [selected, setSelected] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string | undefined>>({});
  const items = shelf.filter((p) => group === "Todos" || p.group === group);
  // A mesma combinação recupera o rascunho mesmo quando a ordem dos toques muda.
  const selection = shelf.filter((p) => picked.includes(p.id));
  const draftKey = selected.map((p) => p.id).join(",");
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
        <div className={styles.shortcuts}>
          <a
            href="/painel/guia#apresentacao"
            className={styles.jump}
            target="_blank"
            rel="noreferrer"
          >
            Roteiro de venda <ArrowUpRight size={14} aria-hidden="true" />
            <span className="sr-only"> (nova aba)</span>
          </a>
          {demo && (
            <a href="#simular" className={styles.jump}>
              Simular venda <ArrowDown size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
      <p className="sr-only" role="status">
        {items.length} produtos na lista. {selection.length} na seleção.
      </p>
      <div>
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
                <button
                  className={styles.pick}
                  type="button"
                  aria-label={`Selecionar ${p.name}`}
                  aria-pressed={picked.includes(p.id)}
                  onClick={() =>
                    setPicked((current) =>
                      current.includes(p.id)
                        ? current.filter((id) => id !== p.id)
                        : [...current, p.id],
                    )
                  }
                >
                  {picked.includes(p.id) ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <Plus size={18} aria-hidden="true" />
                  )}
                </button>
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
                  onClick={() => setSelected([p])}
                >
                  <Share2 size={16} aria-hidden="true" /> Compartilhar
                </button>
              </div>
            </article>
          ))}
        </div>
        {selection.length > 0 && (
          <div className={styles.selectionBar}>
            <button
              type="button"
              aria-label="Limpar seleção"
              onClick={() => setPicked([])}
            >
              Limpar
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setSelected(selection)}
            >
              <Share2 size={16} aria-hidden="true" />
              Compartilhar {selection.length}{" "}
              {selection.length === 1 ? "item" : "itens"}
            </button>
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <ShareProduct
          selection={selected}
          coupon={coupon}
          demo={demo}
          saved={drafts[draftKey]}
          onClose={(value) => {
            setDrafts((current) => ({ ...current, [draftKey]: value }));
            setSelected([]);
          }}
        />
      )}
    </>
  );
}
