import type { Page } from '@playwright/test'

/**
 * OS RECURSOS DO PINO QUE A FERRAMENTA CRAVA (M80): o pino por intenção abre um cartão no mapa, e o "Tipo do pino", o destino, a loja, a cabine e a
 * alavanca ficam no Livro, em Mais escolhas › O que acontece. Leva até lá, com o pino já aberto; chamar com eles à vista não faz nada.
 */
export async function abrirOsRecursosDoPino(page: Page): Promise<void> {
  if (await page.getByRole('radiogroup', { name: 'Tipo do pino' }).isVisible()) return
  const cartao = page.getByRole('dialog', { name: 'O pino' })
  await cartao.waitFor({ state: 'visible' })
  // Com o Livro já na página Ficha, o botão diz "Menos escolhas" e as abas estão à vista.
  const mais = cartao.getByRole('button', { name: 'Mais escolhas' })
  if (await mais.isVisible()) await mais.click()
  await page.getByRole('tab', { name: 'O que acontece', exact: true }).click()
  await page.getByRole('button', { name: /^Destino, loja, cabine, alavanca/ }).click()
}
