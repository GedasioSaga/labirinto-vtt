// AS MEDIDAS DO PAINEL DO BANDO (laboratório de mecânicas, L2 S0/S1; LC-3c leva-as para cá, sobra (a) e (b) da LC-3b):
// o cartaz do alvo acima do pé preso da mira e o painel longe do Registro aberto. Saíram de lab-l2-invocacao.spec.ts
// para a jornada do bando pela LAN (lc3c-bando-pela-lan.spec.ts) medir pelo mesmo caminho.
import { expect, type Locator, type Page } from '@playwright/test'

/** As conferências seguem depois de um vermelho, para a rodada vermelha mostrar todos de uma vez. */
const suave = expect.configure({ soft: true })

/** A borda direita da caixa fica à esquerda da borda esquerda do Registro aberto, na janela de agora. */
export async function longeDoRegistro(page: Page, caixa: Locator, oQue: string): Promise<void> {
  const caixaDoRegistro = page.locator('.bt-faixa__registro')
  await expect(caixaDoRegistro).toBeVisible()
  // `poll`: depois de mudar a janela, a faixa e o menu se medem de novo (ResizeObserver) antes de assentar.
  await suave
    .poll(async () => {
      const daCaixa = await caixa.boundingBox()
      const doRegistro = await caixaDoRegistro.boundingBox()
      if (daCaixa === null || doRegistro === null) return Number.POSITIVE_INFINITY
      return Math.round(daCaixa.x + daCaixa.width - doRegistro.x)
    }, { message: `a direita de "${oQue}" passa da esquerda do Registro (px)` })
    .toBeLessThanOrEqual(0)
}

/**
 * O painel do bando (no lugar do menu da vez) termina antes de o Registro aberto começar e nada dele vaza para o lado:
 * a borda direita da caixa do painel fica à esquerda da borda esquerda da caixa do Registro, na janela de agora.
 */
export async function painelLongeDoRegistro(page: Page, painel: Locator): Promise<void> {
  await longeDoRegistro(page, painel, 'o painel do bando')
  // Nome comprido corta com reticências: nada do painel pede rolagem para o lado.
  expect(await painel.evaluate((caixa) => caixa.scrollWidth - caixa.clientWidth)).toBeLessThanOrEqual(0)
}

/** S1: o cartaz do alvo termina acima do pé da mira (o Atacar preso), sem rolar o painel. */
export async function alvoAcimaDoPe(painel: Locator, nomeDoAlvo: string): Promise<void> {
  const cartaz = painel.locator('.bt-mira .bt-alvo').filter({ hasText: nomeDoAlvo })
  const pe = painel.locator('.bt-mira__pe')
  await expect(cartaz).toBeVisible()
  await suave
    .poll(async () => {
      const doCartaz = await cartaz.boundingBox()
      const doPe = await pe.boundingBox()
      if (doCartaz === null || doPe === null) return Number.POSITIVE_INFINITY
      return Math.round(doCartaz.y + doCartaz.height - doPe.y)
    }, { message: 'o alvo da mira do bando passa por baixo do pé preso (px)' })
    .toBeLessThanOrEqual(0)
}
