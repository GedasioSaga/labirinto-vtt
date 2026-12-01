// JORNADA SÓ POR CLIQUES (L7 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, MOV): na
// Arena de testes, a Yume Substituta e a Cópia Ilusória contra o Bastião. O mestre arrasta a Cópia para o meio da grade; na
// vez da Yume, a Substituição na Cópia: as duas trocam de lugar, e o Registro diz isso. Nenhum setState: o disco é de
// mentira (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, a Yume troca de lugar com a cópia pela Substituição', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB7M')
  await page.getByRole('button', { name: 'Pôr Yume Substituta no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Cópia Ilusória no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // A Yume nasce na casa 1,3 e a Cópia na 0,3 (as 2 colunas da borda): o mestre leva a Cópia para o meio (6,5).
  await arrastarFicha(page, { col: 0, row: 3 }, { col: 6, row: 5 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Yume Substituta')
  await page.getByRole('list', { name: 'Ações de Yume Substituta' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Substituição/ }).first().click()
  const naCopia = page.getByRole('checkbox', { name: /Cópia Ilusória/ })
  if (!(await naCopia.isChecked())) await naCopia.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Yume Substituta e Cópia Ilusória trocam de lugar/ }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L7-01-yume-troca-de-lugar-com-a-copia-1280.png` })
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
