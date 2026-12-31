/**
 * A HORA DA CENA NESTA TELA (31/12/2026): quem desenha o quadro diz que hora é, e os relógios do mapa levam os ponteiros até ela. Uma só por página,
 * como o período da sombra (`lib/sombra.ts`).
 */
let hora = 9
const ouvintes = new Set<() => void>()

export const horaDaCena = (): number => hora

/** Só avisa quando a hora muda: chamar a cada quadro não custa nada. */
export function definirHoraDaCena(nova: number): void {
  if (nova === hora || !Number.isFinite(nova)) return
  hora = nova
  for (const ouvinte of ouvintes) ouvinte()
}

/** Devolve o desligar. */
export function aoMudarAHora(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => void ouvintes.delete(ouvinte)
}
