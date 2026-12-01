// JORNADA SÓ POR CLIQUES (L8 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, SAL): na
// Arena de testes, a Rosa do Ricochete contra o Bastião e a Yume, colados na borda do Lado B. O Ricochete é o tiro de 40
// que salta 1 vez para o inimigo mais perto do alvo, a até 3 casas, com a metade e a reação do alvo novo. O mestre leva a
// Rosa para perto, atira no Bastião e o Registro mostra o salto na Yume, numa linha própria. Nenhum setState: o disco é de
// mentira.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Ricochete da Rosa acerta o Bastião e salta para a Yume colada nele', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB8S')
  await page.getByRole('button', { name: 'Pôr Rosa do Ricochete no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Yume no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // A Rosa nasce na casa 1,3; o Bastião na 10,3 e a Yume na 11,3 (as 2 colunas da borda, coladas). O mestre leva a Rosa à 4,3.
  await arrastarFicha(page, { col: 1, row: 3 }, { col: 4, row: 3 })
  await vezDe(page, 'Rosa do Ricochete')
  await page.getByRole('list', { name: 'Ações de Rosa do Ricochete' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Ricochete/ }).first().click()
  const noBastiao = page.getByRole('checkbox', { name: /Bastião/ })
  if (!(await noBastiao.isChecked())) await noBastiao.check()
  const naYume = page.getByRole('checkbox', { name: /Yume/ })
  if ((await naYume.count()) > 0 && (await naYume.isChecked())) await naYume.uncheck()
  await page.getByRole('button', { name: /Enter/ }).click()

  // O salto tem linha própria no Registro, na Yume; o tiro fica na linha dele, no Bastião.
  const doSalto = registro.getByRole('listitem').filter({ hasText: 'Ricochete (1º salto)' })
  await expect(doSalto.first()).toBeVisible()
  await expect(doSalto.first()).toContainText('Yume')
  await expect(doSalto.first()).not.toContainText('Bastião')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L8-01-rosa-ricocheteia-do-bastiao-para-a-yume-1280.png` })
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
