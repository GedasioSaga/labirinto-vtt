/**
 * UMA GRAVAÇÃO DO `adventure.json` POR VEZ (28/12/2026). O Salvar grava a lista
 * de cenas da memória; a cena nova em que a mesa já comprou algo entra na lista
 * do disco (`lib/trocas/cenaNovaNoDisco.ts`). As duas ao mesmo tempo: a que
 * leu a lista antes apagaria a cena que a outra acabou de pôr.
 */
let fila: Promise<void> = Promise.resolve()

/** Põe `fazer` no fim da fila. Quem está dentro dela não chama `saveAdventureToDisk` (esperaria a si mesmo). */
export function naFilaDaAventura<T>(fazer: () => Promise<T>): Promise<T> {
  const vez = fila.then(fazer)
  fila = vez.then(
    () => undefined,
    () => undefined,
  )
  return vez
}
