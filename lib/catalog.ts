export const store = "https://revenda.kalopscosmeticos.com.br";
export const products = [
  {
    id: "seco",
    name: "Pomada Efeito Seco",
    price: 3400,
    category: "Finalização",
    photo: "",
    path: "",
  },
  {
    id: "stone",
    name: "Pomada Stone Hold",
    price: 2500,
    category: "Finalização · 80 g",
    photo: "stone.jpg",
    path: "/stone-hold-kalops-cera-modeladora-80g/p",
  },
  {
    id: "leave",
    name: "Leave-in Kalops",
    price: 1900,
    category: "Proteção · 100 ml",
    photo: "leave.webp",
    path: "/leave-in-kalops-vitamina-e-protecao-termica-e-solar-100ml/p",
  },
  {
    id: "oleo",
    name: "Óleo para Barba",
    price: 3800,
    category: "Barba · 30 ml",
    photo: "oleo.jpg",
    path: "/oleo-para-barba-kalops-30ml/p",
  },
  {
    id: "ice",
    name: "Shampoo Ice Fresh",
    price: 3200,
    category: "Barba · 120 ml",
    photo: "ice.jpg",
    path: "/shampoo-para-barba-kalops-ice-fresh-120ml/p",
  },
  {
    id: "orion",
    name: "Ativador de Cachos Orion",
    price: 2500,
    category: "Cachos · 250 g",
    photo: "orion.webp",
    path: "/orion-kalops-ativador-de-cachos-com-gelatina-250g/p",
  },
];
export const money = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    v / 100,
  );
export const date = (s: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(s * 1000);
