// JORNADA SÓ POR CLIQUES (L6 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, PRO): na
// Arena de testes, o Bastião Provocador e a Clériga contra a Rosa. O Bastião usa o Provocar na Rosa (ela fica "Provocado": o
// golpe de alvo escolhido só vai em quem pôs); na vez da Rosa, a mira do Tiro Certeiro só acende o Bastião: a Clériga sai
// da lista e, no "Mostrar todos", fica apagada com "Provocado: só mira Bastião Provocador". Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Bastião provoca a Rosa, e a mira dela só acende o Bastião', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB06')
  await page.getByRole('button', { name: 'Pôr Bastião Provocador no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Clériga no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // A Rosa nasce na borda da direita (casa 10,3): o mestre a traz para o meio, no alcance do Tiro Certeiro.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 5, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Bastião Provocador')
  await page.getByRole('list', { name: 'Ações de Bastião Provocador' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Provocar/ }).first().click()
  const naRosa = page.getByRole('checkbox', { name: /Rosa/ })
  if (!(await naRosa.isChecked())) await naRosa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Provocar/ }).filter({ hasText: /Rosa/ }).first()).toBeVisible()

  await vezDe(page, 'Rosa')
  await page.getByRole('list', { name: 'Ações de Rosa' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Tiro Certeiro/ }).first().click()
  // A mira: só o Bastião acende (já marcado); a Clériga, que não provocou, nem entra na lista (como o Invisível).
  await expect(page.getByRole('checkbox', { name: /Bastião Provocador/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Clériga/ })).toHaveCount(0)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L6-01-mira-provocada-so-o-bastiao-1280.png` })
  // "Mostrar todos": a Clériga aparece apagada, com o motivo.
  await page.getByRole('button', { name: /^Mostrar todos/ }).click()
  await expect(page.getByRole('checkbox', { name: /Clériga/ })).toBeDisabled()
  await expect(page.getByText('Provocado: só mira Bastião Provocador').first()).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/L6-02-mostrar-todos-cleriga-apagada-1280.png` })
})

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
