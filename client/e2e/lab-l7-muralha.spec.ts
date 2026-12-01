// JORNADA SÓ POR CLIQUES (L7 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, MUR): na
// Arena de testes, o Geomante da Muralha contra o Bastião. Na vez do Geomante, a Muralha de Pedra para a direita: as 3
// casas à frente dele viram parede, e o Registro diz isso. O mestre arrasta o Bastião para uma casa da Muralha: ele não
// entra (fica onde estava). A prova é por clique: o 2º arrasto sai da casa de antes do Bastião e o leva para perto do
// Geomante; o Golpe de Escudo (alcance 1) só sai se ele estava lá. Nenhum setState: o disco é de mentira.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Geomante ergue a Muralha e o Bastião não entra nela', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB7W')
  await page.getByRole('button', { name: 'Pôr Geomante da Muralha no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // O Geomante nasce na casa 1,3: a Muralha de Pedra para a direita põe a parede em 2,3, 3,3 e 4,3.
  await vezDe(page, 'Geomante da Muralha')
  await page.getByRole('list', { name: 'Ações de Geomante da Muralha' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Muralha de Pedra/ }).first().click()
  // O chip da seta (o rótulo dele tem o title do lado): o clique de gente.
  await page.getByTitle('Direita', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Direita', exact: true })).toBeChecked()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /muralha linha 3 por 2 rodadas/ }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L7-02-geomante-ergue-a-muralha-1280.png` })

  // O Bastião (casa 10,3) arrastado para a casa 4,3 da Muralha: não entra. Depois, da casa de antes, para a 2,4 (colada no Geomante).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 4, row: 3 })
  await page.waitForTimeout(500)
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 4 })
  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe de Escudo/ }).first().click()
  const noGeomante = page.getByRole('checkbox', { name: /Geomante da Muralha/ })
  if (!(await noGeomante.isChecked())) await noGeomante.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Golpe de Escudo/ }).first()).toBeVisible()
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
