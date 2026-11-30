// JORNADA SÓ POR CLIQUES (L3 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, GUA): na
// Arena de testes, o Bastião e a Clériga contra a Rosa. O Bastião usa a Guarda na Clériga (ela fica "Guardado": 100% do dano
// que recebe vai para ele, se estiver a até 1 casa; no Lado A os dois nascem colados), a Rosa atira na Clériga e ela não
// reage: o registro diz que o dano foi para o Bastião; o Desfazer da linha volta os dois. Nenhum setState: o disco é de
// mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique e arrasto.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Bastião guarda a Clériga: o tiro da Rosa nela vai para ele, e o Desfazer volta os dois', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB03')
  await page.getByRole('button', { name: 'Pôr Bastião no Lado A' }).click()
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

  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Guarda/ }).first().click()
  const naClériga = page.getByRole('checkbox', { name: /Clériga/ })
  if (!(await naClériga.isChecked())) await naClériga.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Guarda/ }).filter({ hasText: /Clériga/ }).first()).toBeVisible()

  await vezDe(page, 'Rosa')
  await page.getByRole('list', { name: 'Ações de Rosa' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Tiro Certeiro/ }).first().click()
  const naClerigaDeNovo = page.getByRole('checkbox', { name: /Clériga/ })
  if (!(await naClerigaDeNovo.isChecked())) await naClerigaDeNovo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: 'Não reagir' }).click()

  // O registro diz que o tiro foi para o Bastião (a guarda), não para a Clériga.
  const linha = registro.getByRole('listitem').filter({ hasText: /Guardado: \d+ foi para Bastião \(100% de \d+\)/ }).filter({ hasNotText: /desfeito/ })
  await expect(linha).toBeVisible()
  // As cartas: a Clériga inteira, o Bastião com o tiro (45 do Tiro Certeiro, sem Escudo).
  const cartaDe = (nome: string, vida: string) => page.getByRole('button', { name: new RegExp(`º ${nome}, .*HP ${vida}`) })
  await expect(cartaDe('Clériga', '500 de 500')).toBeVisible()
  await expect(cartaDe('Bastião', '655 de 700')).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L3-04-guarda-foi-para-o-bastiao-1280.png` })

  // O Desfazer da linha volta os dois: o tiro sai inteiro e o Bastião volta a 700.
  await linha.getByRole('button', { name: /^Desfazer: / }).click()
  await expect(cartaDe('Bastião', '700 de 700')).toBeVisible()
  await expect(cartaDe('Clériga', '500 de 500')).toBeVisible()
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
