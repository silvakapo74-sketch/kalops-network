// Coordenadas relativas ao palco quadrado, com o centro em (0, 0).
// O fundo, o produto, a tampa e a sombra têm movimentos independentes.
export const products = ["leave", "stone", "orion"] as const;
export type Product = (typeof products)[number];
type Pose = {
  x: number;
  y: number;
  size: number;
  roll: number;
  pitch?: number;
  yaw?: number;
};
type Scene = { name: string; poses: Partial<Record<Product, Pose>> };

export const scenes: Scene[] = [
  {
    name: "Leave-in & Stone Hold",
    poses: {
      leave: { x: -21, y: -6, size: 0.89, roll: 6 },
      stone: { x: 22.5, y: 8, size: 0.65, roll: -6 },
    },
  },
  {
    name: "Pomada Stone Hold",
    poses: { stone: { x: 0, y: -5, size: 1.02, roll: -3 } },
  },
  {
    name: "Leave-in Kalops",
    poses: { leave: { x: 0, y: -4, size: 1, roll: 1 } },
  },
  {
    name: "Ativador de cachos Orion",
    poses: { orion: { x: 0, y: -5, size: 1.06, roll: 1 } },
  },
];

const duration = 5100;
const landing = 0.34;
export const settledAt = duration * landing;
const land = "cubic-bezier(.16,.78,.22,1)";
const ease = "cubic-bezier(.42,0,.54,1)";

export function transform({ x, y, size, roll, pitch = 0, yaw = 0 }: Pose) {
  return `translate3d(${x}%, ${y}%, 0) perspective(1300px) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg) scale(${size})`;
}

export function shadow(product: Product, pose: Pose, lift = 0) {
  const width = product === "leave" ? 0.34 : 0.62;
  const x = pose.x + (product === "leave" ? 5 : -2) * pose.size;
  return {
    transform: `translateX(${x}%) scale(${width * pose.size * (1 - lift * 0.28)}, ${1 - lift * 0.18})`,
    opacity: 0.92 - lift * 0.42,
  };
}

function entrance(product: Product, pose: Pose): Keyframe[] {
  const { x, y, size, roll } = pose;
  const at = (offset: number, p: Pose, easing = land) => ({
    offset,
    transform: transform(p),
    easing,
  });
  if (product === "leave") {
    return [
      at(
        0,
        { x: x - 4, y: -99, size: size * 0.84, roll: 32, yaw: -38, pitch: 18 },
        "cubic-bezier(.31,.04,.16,1)",
      ),
      at(0.18, {
        x: x + 1,
        y: y + 3.4,
        size,
        roll: roll - 3.8,
        yaw: 4,
        pitch: -4,
      }),
    ];
  }
  if (product === "stone") {
    const start = {
      x: x + 34,
      y: 82,
      size: size * 0.54,
      roll: -80,
      pitch: 48,
      yaw: 15,
    };
    return [
      at(0, start),
      at(0.035, start, "cubic-bezier(.2,.63,.23,1)"),
      at(0.2, {
        x: x - 1,
        y: y - 3.1,
        size: size * 1.027,
        roll: roll + 3.5,
        pitch: -5,
        yaw: -6,
      }),
    ];
  }
  // O pote completa a volta com a frente voltada à câmera.
  return [
    at(
      0,
      { x: 57, y: -38, size: 0.21, roll: -368, pitch: -36, yaw: 46 },
      "cubic-bezier(.22,.22,.16,1)",
    ),
    at(0.254, {
      x: -0.9,
      y: y + 0.5,
      size: size * 1.035,
      roll: roll + 6,
      pitch: 2,
      yaw: -5,
    }),
  ];
}

export function animateScene(
  stage: HTMLElement,
  index: number,
  previous: number | null,
) {
  const animations: Animation[] = [];
  const run = (element: Element, frames: Keyframe[], ms = duration) => {
    const animation = element.animate(frames, { duration: ms, fill: "both" });
    animations.push(animation);
    return animation;
  };
  for (const item of products) {
    const body = stage.querySelector<HTMLElement>(`[data-body="${item}"]`)!;
    const shade = stage.querySelector<HTMLElement>(`[data-shadow="${item}"]`)!;
    const start = previous === null ? undefined : scenes[previous].poses[item];
    const target = scenes[index].poses[item];
    if (!target) {
      if (!start) continue;
      const leave = item === "leave";
      const exit = {
        ...start,
        x: start.x + (leave ? -24 : 43),
        y: leave ? -99 : 50,
        roll: leave ? -22 : 47,
        size: start.size * 0.68,
        yaw: 28,
      };
      run(
        body,
        [
          {
            transform: transform(start),
            opacity: 1,
            easing: "cubic-bezier(.44,.01,.84,.54)",
          },
          { offset: 0.5, opacity: 0.96 },
          { transform: transform(exit), opacity: 0 },
        ],
        540,
      );
      run(
        shade,
        [shadow(item, start), { ...shadow(item, exit, 1), opacity: 0 }],
        540,
      );
      continue;
    }
    const { x, y, size, roll } = target;
    const settling = start
      ? [
          {
            offset: 0,
            transform: transform(start),
            easing: "cubic-bezier(.5,0,.15,1)",
          },
          {
            offset: 0.215,
            transform: transform({
              x: x - 1.4,
              y: y - 2.5,
              size: size * 1.04,
              roll: roll - 9,
              pitch: -9,
              yaw: 12,
            }),
            easing: land,
          },
        ]
      : entrance(item, target);
    run(body, [
      ...settling,
      { offset: landing, transform: transform(target), easing: ease },
      {
        offset: 0.58,
        transform: transform({
          ...target,
          y: y + (item === "stone" ? 1.55 : -1.55),
          roll: roll - 2.8,
          yaw: -6,
          pitch: 2,
        }),
        easing: ease,
      },
      {
        offset: 0.84,
        transform: transform({
          ...target,
          y: y + (item === "stone" ? -0.85 : 0.85),
          roll: roll + 1.4,
          yaw: 4,
          pitch: -1,
        }),
        easing: ease,
      },
      { offset: 1, transform: transform(target) },
    ]);
    run(shade, [
      {
        offset: 0,
        ...(start
          ? shadow(item, start)
          : { ...shadow(item, target, 1), opacity: 0 }),
        easing: ease,
      },
      {
        offset: 0.2,
        ...shadow(item, target, item === "stone" ? 0.95 : 0),
        easing: ease,
      },
      { offset: landing, ...shadow(item, target, 0.35), easing: ease },
      {
        offset: 0.58,
        ...shadow(item, target, item === "stone" ? 0 : 0.72),
        easing: ease,
      },
      {
        offset: 0.84,
        ...shadow(item, target, item === "stone" ? 0.68 : 0.14),
        easing: ease,
      },
      { offset: 1, ...shadow(item, target, 0.35) },
    ]);
    const lid = body.querySelector("[data-lid]");
    if (lid) {
      run(
        lid,
        [
          {
            transform: `rotate(${start ? -360 : 225}deg)`,
            easing: "cubic-bezier(.36,.1,.16,1)",
          },
          { transform: "rotate(0deg)" },
        ],
        1600,
      );
    }
    run(body.querySelector("[data-glint]")!, [
      { offset: 0, transform: "translateX(-102%)", opacity: 0 },
      {
        offset: 0.14,
        transform: "translateX(-74%)",
        opacity: 0.2,
        easing: ease,
      },
      { offset: 0.49, transform: "translateX(83%)", opacity: 0.33 },
      { offset: 0.53, transform: "translateX(105%)", opacity: 0 },
      { offset: 1, transform: "translateX(105%)", opacity: 0 },
    ]);
  }
  const clock = run(stage.querySelector("[data-progress]")!, [
    { transform: "scaleX(0)" },
    { transform: "scaleX(1)" },
  ]);
  return { animations, clock };
}
