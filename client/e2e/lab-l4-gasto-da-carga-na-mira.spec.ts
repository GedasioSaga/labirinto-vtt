// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da
// L4-ACU" itens 1 a 3; linha 9b da fila). Na Arena de testes, a Ferra (o kit magnético com Carga 3; o Punho de Massa gasta
// de 1 a 3 Cargas, +10 cada) mira o Lastro (o kit com Carga 1: a Âncora Magnética vale contra o empurrão do Punho). A mira
// pergunta "Quanto gastar de Carga Magnética?" com o 3 marcado (ACU 3); a linha do Lastro soma "+ 30 Carga Magnética: gastou
// 3" na conta (ACU 1) e diz "Âncora Magnética: vantagem" (ACU 2); com 1, a conta passa a "+ 10 … gastou 1". Nenhum setState:
// o disco é de mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, a mira do Punho de Massa pergunta quanto gastar, soma o +10 por Carga e diz a Âncora do alvo', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB4A')
  await page.getByRole('button', { name: 'Pôr Ferra no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Lastro no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()

  await vezDe(page, 'Ferra')
  await page.getByRole('list', { name: 'Ações de Ferra' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Punho de Massa/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Lastro/ })
  if (!(await caixa.isChecked())) await caixa.check()

  // ACU 3: a pergunta do gasto na hora, de 1 a 3, com o teto marcado.
  const pergunta = page.getByRole('group', { name: 'Quanto gastar de Carga Magnética?' })
  await expect(pergunta).toBeVisible()
  await expect(pergunta.getByRole('radio', { name: '3' })).toBeChecked()
  // ACU 1 e 2: a linha do Lastro com o +30 das 3 Cargas na conta e a Âncora dele.
  const linhaDoLastro = page.locator('.bt-mira .bt-alvo', { hasText: 'Lastro' })
  await expect(linhaDoLastro).toContainText('+ 30 Carga Magnética: gastou 3)')
  await expect(linhaDoLastro).toContainText('Âncora Magnética: vantagem')

  // Com 1 Carga, a conta muda na hora.
  await pergunta.getByText('1', { exact: true }).click()
  await expect(pergunta.getByRole('radio', { name: '1' })).toBeChecked()
  await expect(linhaDoLastro).toContainText('+ 10 Carga Magnética: gastou 1)')
  await expect(linhaDoLastro).not.toContainText('gastou 3')
  await page.waitForTimeout(400)
  await linhaDoLastro.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L4-ACU-04-gasto-e-ancora-na-mira-1280.png`, animations: 'disabled' })
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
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
