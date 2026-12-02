// JORNADA SÓ POR CLIQUES (L10b do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Arena
// (jornada)"; FRM): na Arena de testes, o Kael Fera contra o Recruta. O Urso do Kael é a forma montada com o "ao ligar" (o
// Rugido: Amedrontado nos inimigos a até 2 casas), o Escudo da forma 150 e o "acaba quando o Escudo zerar". O mestre arrasta
// o Recruta para 2 casas do Kael e, na vez dele, liga o Urso pelo menu: o Registro diz que o Rugido pegou o Recruta.
// Nenhum setState: o disco é de mentira.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Kael Fera vira Urso e o Rugido pega o Recruta a 2 casas', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB10B')
  await page.getByRole('button', { name: 'Pôr Kael Fera no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // O Kael nasce na casa 1,3 e o Recruta na 10,3: o mestre põe o Recruta na 3,3 (a 2 casas do Kael).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 3, row: 3 })
  await vezDe(page, 'Kael Fera')

  // O menu do centro: Transformação, o Urso, Ativar (Livre).
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: /^Urso/ }).click()
  const painel = page.getByRole('form', { name: 'Urso' })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()

  // O Rugido pegou o Recruta (a 2 casas), e o Escudo da forma somou.
  await expect(registro.getByRole('listitem').filter({ hasText: /Kael Fera ativa Urso .*Escudo \+150 · Urso \(ao ligar\): Amedrontado em Recruta/ }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L10b-01-urso-rugido-pega-a-2-casas-1280.png` })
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
