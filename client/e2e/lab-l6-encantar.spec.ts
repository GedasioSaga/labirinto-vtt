// JORNADA SÓ POR CLIQUES (L6b do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, LAD): na
// Arena de testes, a Yume Encantadora contra a Rosa e o Brakka. A Yume usa o Encantar na Rosa (ela fica "Encantado": luta
// do lado de quem pôs até o prazo); na vez da Rosa, a mira do Tiro Certeiro acende o Brakka, o antigo colega, e a Yume,
// agora do lado dela, sai da lista. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, a Yume encanta a Rosa, e a mira dela acende o Brakka e não a Yume', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB6B')
  await page.getByRole('button', { name: 'Pôr Yume Encantadora no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // A Rosa nasce na borda da direita (casa 10,3): o mestre a traz para o meio, com a Yume e o Brakka no alcance do Tiro Certeiro.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 5, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Yume Encantadora')
  await page.getByRole('list', { name: 'Ações de Yume Encantadora' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Encantar/ }).first().click()
  const naRosa = page.getByRole('checkbox', { name: /Rosa/ })
  if (!(await naRosa.isChecked())) await naRosa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Encantar/ }).filter({ hasText: /Rosa/ }).first()).toBeVisible()

  await vezDe(page, 'Rosa')
  await page.getByRole('list', { name: 'Ações de Rosa' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Tiro Certeiro/ }).first().click()
  // A mira: o Brakka (o antigo colega) acende; a Yume, agora do lado da Rosa, nem entra na lista de inimigos.
  await expect(page.getByRole('checkbox', { name: /Brakka/ })).toHaveCount(1)
  await expect(page.getByRole('checkbox', { name: /Yume/ })).toHaveCount(0)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L6-03-rosa-encantada-mira-o-brakka-1280.png` })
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
