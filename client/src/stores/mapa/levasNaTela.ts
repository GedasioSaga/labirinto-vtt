/**
 * AS LEVAS NA TELA (31/12/2026): traz, um quadro para cada uma, o que falta do passo que entra em pedaços (`passoEmLevas.ts`). O clique ou a tecla do
 * mestre no meio delas põe o resto na hora: gesto nenhum começa num mapa pela metade.
 */
import { useMapStore } from '../mapStore'

const SEM_QUADRO_MS = 120
const GESTOS = ['pointerdown', 'keydown'] as const // as const: nomes de evento da janela

/** Um quadro na tela e uma tarefa nova. A janela escondida não tem quadro: aí vale o relógio. */
export const umQuadro = (): Promise<void> =>
  new Promise((pronto) => {
    const relogio = setTimeout(pronto, SEM_QUADRO_MS)
    requestAnimationFrame(() => {
      clearTimeout(relogio)
      setTimeout(pronto, 0)
    })
  })

export async function levarAoFim(): Promise<void> {
  const { proximaLeva, acabarAsLevas } = useMapStore.getState()
  for (const gesto of GESTOS) window.addEventListener(gesto, acabarAsLevas, { capture: true })
  try {
    await umQuadro()
    while (proximaLeva()) await umQuadro()
  } finally {
    for (const gesto of GESTOS) window.removeEventListener(gesto, acabarAsLevas, { capture: true })
  }
}

/** Faz a conta agora, grava depois que a tela respirou (`contaAdiantada.ts`) e traz as levas do que foi gravado. */
export async function contarEGravar(contar: () => void, gravar: () => void): Promise<void> {
  contar()
  await umQuadro()
  gravar()
  await levarAoFim()
}
