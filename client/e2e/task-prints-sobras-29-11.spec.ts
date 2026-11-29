// PRINTS DE LAYOUT DAS SOBRAS DE 29/11 (piano de duas oitavas e painel com
// botão de apertar e disjuntor). Não é jornada: só confere que cabe e que o
// nome de quem tocou aparece, e grava os prints com LAB_PRINTS=1.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e os prints reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge LAB_PRINTS=1 npx playwright test e2e/task-prints-sobras-29-11.spec.ts --workers=1
import { test, expect } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS === '1'
const PASTA = '../docs/qualidade-de-vida/depois'

test('o piano de duas oitavas: 25 teclas com bemol, e o nome do Bento sobre a tecla que ele tocou', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=pianoDuas`)
  await expect(page.locator('.qpz-pn--duas')).toBeVisible({ timeout: ESPERA })
  await expect(page.locator('.qpz-pn__tecla')).toHaveCount(25)
  await expect(page.getByRole('button', { name: 'Si bemol agudo', exact: true })).toBeVisible()
  await page.evaluate(() => (Reflect.get(window, '__vitrinePuzzle') as { colegaToca: (tecla: number) => void }).colegaToca(22))
  await expect(page.locator('.qpz-pn__quem')).toHaveText('Bento', { timeout: ESPERA })
  await expect(page.getByRole('status').filter({ hasText: 'Bento tocou Si bemol agudo' })).toHaveCount(1)
  // A placa no meio da animação de entrada já assentada, antes de sumir (1,5 s).
  await page.waitForTimeout(350)
  if (PRINTS) await page.screenshot({ path: `${PASTA}/puzzle-piano-04.png` })
})

for (const [chave, nome, controle, numero] of [['luzesBotao', 'botão de apertar', 'botao', '01'], ['luzesDisjuntor', 'disjuntor', 'disjuntor', '02']] as const) {
  test(`o painel com ${nome}: aperta, o lampião muda e o controle volta`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto(`${VITRINE}?puzzle=${chave}`)
    const painel = page.locator('.qpz-int')
    await expect(painel).toBeVisible({ timeout: ESPERA })
    const primeiro = painel.locator('.qpz-int__chave').first()
    await expect(page.locator('[data-controle=' + controle + ']').first()).toBeAttached()
    const aceso = await primeiro.evaluate((el) => el.classList.contains('is-aceso'))
    await primeiro.click()
    await expect(primeiro).toHaveClass(aceso ? /^(?!.*is-aceso)/ : /is-aceso/, { timeout: ESPERA })
    await page.waitForTimeout(400)
    if (PRINTS) await page.screenshot({ path: `${PASTA}/puzzle-interruptores-controles-${numero}.png` })
  })
}
