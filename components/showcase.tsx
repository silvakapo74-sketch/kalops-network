"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  animateScene,
  products,
  scenes,
  settledAt,
  shadow,
  transform,
  type Product,
} from "./showcase-motion";
import paths from "./showcase-paths.json";
import styles from "@/app/home.module.css";
import studio from "./showcase.module.css";

function Photo({ item }: { item: Product }) {
  return (
    <Image
      src={`/campanha/${item}.png`}
      alt=""
      draggable={false}
      width={1254}
      height={1254}
      sizes="(max-width: 760px) 95vw, (max-width: 1680px) 46vw, 820px"
      loading="eager"
      fetchPriority={item === "orion" ? "auto" : "high"}
    />
  );
}

function ProductLayer({ item, index }: { item: Product; index: number }) {
  const pose = scenes[index].poses[item];
  const frame = paths[item];
  const center = (start: number, size: number) =>
    50 - ((start + size / 2) / 1254) * 100 + "%";
  return (
    <>
      <div
        data-shadow={item}
        className={studio.shadow}
        style={pose ? shadow(item, pose, 0.35) : { opacity: 0 }}
      />
      <div
        data-body={item}
        className={studio.body}
        style={{
          opacity: pose ? 1 : 0,
          transform: pose && transform(pose),
          zIndex: pose ? 3 : 2,
        }}
      >
        <div
          className={studio.product}
          style={{
            left: center(frame.x, frame.width),
            top: center(frame.y, frame.height),
            clipPath: `url(#kalops-${item})`,
          }}
        >
          <Photo item={item} />
          {item === "stone" && (
            <div className={studio.lidPlane}>
              <div data-lid className={studio.lid}>
                <div className={studio.lidPrint}>
                  <Photo item={item} />
                </div>
              </div>
            </div>
          )}
          <div data-glint className={studio.glint} />
        </div>
      </div>
    </>
  );
}

function nextIndex(index: number, by = 1) {
  return (index + by + scenes.length) % scenes.length;
}

export function Showcase() {
  const [index, select] = useState(0);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const previous = useRef<number | null>(null);
  const gallery = useRef<HTMLElement>(null);
  const playback = useRef<ReturnType<typeof animateScene> | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const root = gallery.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const onPreference = () => setReduced(media.matches);
    onPreference();
    media.addEventListener("change", onPreference);
    let visible = false;
    let disposed = false;
    const onVisibility = () => setInView(visible && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.25;
        onVisibility();
      },
      { threshold: [0, 0.25] },
    );
    observer.observe(root);
    document.addEventListener("visibilitychange", onVisibility);
    // As texturas são compartilhadas por todas as cenas. A primeira troca só
    // começa depois de o navegador ter as três fotos prontas para desenhar.
    const images = Array.from(root.querySelectorAll("img"));
    Promise.allSettled(images.map((img) => img.decode())).then(() => {
      if (!disposed) setReady(true);
    });
    return () => {
      disposed = true;
      observer.disconnect();
      media.removeEventListener("change", onPreference);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useLayoutEffect(() => {
    const from = previous.current;
    if (!ready) return;
    previous.current = index;
    if (reduced) return;
    const scene = animateScene(
      gallery.current!,
      index,
      from === index ? null : from,
    );
    playback.current = scene;
    scene.clock.onfinish = () => select(nextIndex);
    return () => {
      scene.clock.onfinish = null;
      scene.animations.forEach((a) => a.cancel());
      playback.current = null;
    };
  }, [index, ready, reduced]);

  useLayoutEffect(() => {
    const scene = playback.current;
    if (!scene) return;
    // Em pausa, também se pode navegar e ler o rótulo de cada produto.
    const settle = paused && Number(scene.clock.currentTime) < settledAt;
    for (const animation of scene.animations) {
      if (animation.playState === "finished") continue;
      if (paused || !inView) {
        if (
          settle &&
          Number(animation.effect?.getComputedTiming().endTime) <= settledAt
        ) {
          animation.finish();
          continue;
        }
        animation.pause();
        if (settle) animation.currentTime = settledAt;
      } else animation.play();
    }
  }, [paused, inView, index, ready, reduced]);

  const step = (by: number) => select((n) => nextIndex(n, by));
  function startSwipe(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function endSwipe(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !e.isPrimary) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.25)
      step(dx < 0 ? 1 : -1);
  }

  return (
    <section
      ref={gallery}
      className={styles.gallery}
      aria-label="Produtos em destaque"
      aria-roledescription="carrossel"
      data-scene={index}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }}
    >
      <div
        className={studio.frame}
        data-loading={ready ? undefined : true}
        aria-hidden="true"
        onPointerDown={startSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <svg width="0" height="0" className={studio.masks}>
          <defs>
            {products.map((item) => (
              <clipPath
                key={item}
                id={`kalops-${item}`}
                clipPathUnits="objectBoundingBox"
              >
                <path d={paths[item].d} transform={`scale(${1 / 1254})`} />
              </clipPath>
            ))}
          </defs>
        </svg>
        <div className={studio.stage}>
          <div className={studio.lights} />
          <div className={studio.floor} />
          {products.map((item) => (
            <ProductLayer key={item} item={item} index={index} />
          ))}
        </div>
      </div>
      <div className={styles.caption}>
        <span
          aria-live={paused || reduced ? "polite" : "off"}
          aria-atomic="true"
        >
          <b>0{index + 1}</b> / 0{scenes.length}
          <i>
            <em data-progress />
          </i>
          <strong>{scenes[index].name}</strong>
        </span>
        {!reduced && (
          <button
            type="button"
            aria-label={paused ? "Reproduzir animação" : "Pausar animação"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
        <button
          type="button"
          aria-label="Produto anterior"
          onClick={() => step(-1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Próximo produto"
          onClick={() => step(1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </section>
  );
}
