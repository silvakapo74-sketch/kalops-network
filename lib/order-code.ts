// A sequência é permanente. Começar em K0000 mantém os primeiros códigos
// reconhecíveis e a volta a 00000 aproveita todo o espaço de cinco posições.
export const orderCodeCapacity = 36 ** 5;
const firstCode = parseInt("K0000", 36);

export function orderCode(sequence: number): string {
  if (
    !Number.isInteger(sequence) ||
    sequence < 1 ||
    sequence > orderCodeCapacity
  )
    throw new RangeError("Sequência de pedido inválida.");
  return ((firstCode + sequence - 1) % orderCodeCapacity)
    .toString(36)
    .toUpperCase()
    .padStart(5, "0");
}
