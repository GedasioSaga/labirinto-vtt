// JORNADA SÓ POR CLIQUES (L8c do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da
// L8a" (a)): na Arena de testes, a Rosa Guiada com o Ricochete Guiado (o tiro de 40 que salta 1 vez, a até 3 casas, com a
// metade e "quem usa escolhe") contra o Bastião, a Yume colada nele e a Sombra a 3 casas. A mira abre o 1º salto na Yume (a
// mais perto); a mestra escolhe a Sombra com o mouse e o Registro mostra o salto nela. Nenhum setState: o disco é de mentira.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, quem usa o Ricochete Guiado escolhe com o mouse a Sombra para o salto, no lugar da Yume mais perto', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB8C')
  await page.getByRole('button', { name: 'Pôr Rosa Guiada no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Yume no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Sombra no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // A Rosa nasce na 1,3; o Bastião na 10,3, a Yume na 11,3 e a Sombra na 10,4. A mestra leva a Rosa à 4,3 (o Bastião no
  // alcance de 8) e a Sombra à 10,6 (a 3 casas do Bastião: cabe no salto, mas a Yume, a 1, é a mais perto).
  await arrastarFicha(page, { col: 1, row: 3 }, { col: 4, row: 3 })
  await arrastarFicha(page, { col: 10, row: 4 }, { col: 10, row: 6 })
  await vezDe(page, 'Rosa Guiada')
  await page.getByRole('list', { name: 'Ações de Rosa Guiada' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Ricochete Guiado/ }).first().click()
  const noBastiao = page.getByRole('checkbox', { name: /Bastião/ })
  if (!(await noBastiao.isChecked())) await noBastiao.check()
  for (const outro of ['Yume', 'Sombra']) {
    const caixa = page.getByRole('checkbox', { name: new RegExp(outro) })
    if ((await caixa.count()) > 0 && (await caixa.isChecked())) await caixa.uncheck()
  }

  // O 1º salto abre na Yume (a mais perto); a mestra clica na Sombra.
  const salto = page.getByRole('group', { name: '1º salto · de Bastião' })
  await expect(salto.getByRole('radio', { name: /^Yume/ })).toBeChecked()
  await salto.getByText(/^Sombra · 3 casas/).click()
  await expect(salto.getByRole('radio', { name: /^Sombra/ })).toBeChecked()
  await salto.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L8-04-a-mira-pergunta-para-quem-salta-1280.png` })
  await page.getByRole('button', { name: /Enter/ }).click()

  // O salto tem linha própria no Registro, na Sombra escolhida.
  const doSalto = registro.getByRole('listitem').filter({ hasText: 'Ricochete Guiado (1º salto)' })
  await expect(doSalto.first()).toBeVisible()
  await expect(doSalto.first()).toContainText('Sombra')
  await expect(doSalto.first()).not.toContainText('Yume')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L8-05-o-salto-vai-para-a-sombra-escolhida-1280.png` })
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 5; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
