// JORNADA SÓ POR CLIQUES (L7 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, PER): na
// Arena de testes, o Bastião Sentinela contra a Sombra. A Sentinela é a passiva "quando um inimigo foge de perto (até 1
// casa)", 1 vez por rodada, que age fora da vez só com o Atacar, de graça. O mestre arrasta a Sombra para colar no Bastião
// e, na vez dela, para longe: a passiva dispara sozinha, o Registro diz, e o menu do centro dá ao Bastião o Atacar fora da
// vez, com a Sombra sugerida. O Atacar sai nela (lá longe) e o menu some. Nenhum setState: o disco é de mentira.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, a Sombra foge de perto do Bastião Sentinela e leva o Atacar fora da vez', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB7P')
  await page.getByRole('button', { name: 'Pôr Bastião Sentinela no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Sombra no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // O Bastião nasce na casa 1,3 e a Sombra na 10,3: o mestre a cola nele (2,3) e, na vez dela, a leva para a 6,3.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  await vezDe(page, 'Sombra')
  await arrastarFicha(page, { col: 2, row: 3 }, { col: 6, row: 3 })
  const linha = registro.getByRole('listitem').filter({ hasText: /Sentinela \(Inimigo sai de perto \(até 1 casa\)\) · age fora da vez: só Atacar, de graça/ })
  await expect(linha.first()).toBeVisible()

  // O menu do centro: o Bastião ataca fora da vez, só o Atacar, de graça.
  const doContra = page.getByRole('list', { name: 'Contra-ataque' })
  const atacar = doContra.getByRole('button', { name: /^Atacar/ })
  await expect(atacar).toContainText('Sentinela de Bastião Sentinela: fora da vez, só Atacar, de graça')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L7-03-sentinela-ataque-de-oportunidade-1280.png` })

  await atacar.click()
  await page.getByRole('list', { name: 'Atacar' }).getByRole('button', { name: /^Mão nua/ }).click()
  const naSombra = page.getByRole('checkbox', { name: /Sombra/ })
  await expect(naSombra, 'o menu sugere quem fugiu').toBeChecked()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(doContra).toHaveCount(0)
  // A linha do Atacar fora da vez, e não outra com os dois nomes: o Bastião Sentinela bate com a Mão nua na Sombra.
  await expect(registro.getByRole('listitem').filter({ hasText: /Bastião Sentinela usa Mão nua em Sombra \(contra-ataque\): \d+/ }).first()).toBeVisible()
  // A Sombra está 4 casas longe e o golpe a alcança da casa de onde ela saiu (decisão (b) da L7c): a mira do mestre na Arena
  // não pergunta o alcance (visto na T1 do bloco 10: o Atacar sai direto no Enter).
  await expect(page.getByRole('button', { name: 'Usar mesmo assim' })).toHaveCount(0)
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
