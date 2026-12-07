// Ajudantes da Arena para as jornadas dos dados 3D (dados-3d-jornada.spec.ts). A E4 tem cópia local destas duas
// funções em dados-3d-teste-na-arena.spec.ts; a E10, que junta aquele passo à casa da jornada, passa a usar estas.
import { expect, type Page } from '@playwright/test'

/** O d20 de mentira (como a lab-l3-devolve): `secureRollDie` lê um `Uint32Array(1)` do `crypto` (`(valor % 20) + 1`). */
export async function fixarOD20(page: Page, d20: number): Promise<void> {
  await page.addInitScript((valor: number) => {
    const original = crypto.getRandomValues.bind(crypto)
    function sorteioFixo<T extends ArrayBufferView | null>(matriz: T): T {
      if (matriz instanceof Uint32Array && matriz.length === 1) {
        matriz[0] = valor
        return matriz
      }
      return original(matriz)
    }
    crypto.getRandomValues = sorteioFixo
  }, d20 - 1)
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
export async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
