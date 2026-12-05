// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, "Ficou da
// 9b-SOS" (a), o SOS 4): na Arena de testes, a Sombra da Punhalada (x2 "só se pelas costas do alvo") contra o Bastião. O
// mestre traz a Sombra para o lado direito do Bastião e vira a frente dele pelo menu da carta ("Frente"): olhando para a
// esquerda, a Sombra está nas costas dele e a mira da Punhalada mostra o x2; olhando para a direita (de frente para ela),
// não. A seta da frente fica desenhada no boneco (o `data-frentes` do palco). Nenhum setState: o disco é de mentira
// (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const SOMBRA = 'Sombra da Punhalada'

test('na Arena, a Punhalada da Sombra mostra o x2 só pelas costas do Bastião', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB4C')
  await page.getByRole('button', { name: 'Pôr Bastião no Lado A' }).click()
  await page.getByRole('button', { name: `Pôr ${SOMBRA} no Lado B` }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // A Sombra nasce na borda da direita (casa 10,3): o mestre a traz para o lado direito do Bastião (casa 1,3).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })

  // O Bastião olha para a esquerda: a Sombra, à direita dele, está nas costas.
  await virar(page, 'Bastião', '← Olhar para a esquerda')
  await expect(palcoDaArena(page)).toHaveAttribute('data-frentes', /Bastião:oeste/)
  await vezDe(page, SOMBRA)
  await page.getByRole('list', { name: `Ações de ${SOMBRA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Punhalada/ }).first().click()
  const noBastiao = page.getByRole('checkbox', { name: /Bastião/ })
  if (!(await noBastiao.isChecked())) await noBastiao.check()
  const doBastiao = page.locator('.bt-alvo').filter({ has: noBastiao })
  await expect(doBastiao).toContainText('× 2 Pelas costas')
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/L4-SOS4-01-pelas-costas-x2-1280.png` })

  // Com a mira aberta, o mestre vira o Bastião para a direita, de frente para a Sombra: o x2 some da prévia.
  await virar(page, 'Bastião', '→ Olhar para a direita')
  await expect(palcoDaArena(page)).toHaveAttribute('data-frentes', /Bastião:leste/)
  await expect(doBastiao).toBeVisible()
  await expect(doBastiao).not.toContainText('Pelas costas')
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/L4-SOS4-02-de-frente-sem-x2-1280.png` })
})

/** Vira a ficha pelo menu da carta dela na faixa da ordem (o "Frente"). */
async function virar(page: Page, nome: string, frente: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^\\d+º ${nome}`) }).click()
  await page.getByRole('menuitemradio', { name: new RegExp(`^${frente}`) }).click()
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
