// Só a comparação ignora marcas e maiúsculas. A tela usa a grafia do cadastro.
export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
