// JORNADA SÓ POR CLIQUES (L3 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, FORA): na
// Arena de testes, a Mira (com a Presa) contra o Bastião. O mestre dá à Mira a Ação Bônus pelo menu da carta (no One Piece
// a Bônus só existe quando o mestre dá), e ela usa o "Comando: Ataque!" na Presa. A Presa ganha o golpe fora da vez: o menu
// do centro mostra só o Atacar, de graça; o registro diz quem age e o que pode; o Desfazer da linha tira a ação. Nenhum
// setState: o disco é de mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Comando: Ataque! da Mira dá à Presa o golpe fora da vez: só o Atacar, de graça, e o Desfazer o tira', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB03')
  await page.getByRole('button', { name: 'Pôr Mira no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await expect(page.getByRole('button', { name: /º Presa, companion de Mira/ })).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Mira')
  // O mestre dá a Ação Bônus à Mira pelo menu da carta dela.
  await page.getByRole('button', { name: /^\d+º Mira/ }).click()
  await page.getByRole('menuitem', { name: /Ações extras/ }).click()
  await page.getByRole('button', { name: 'Mais Bônus' }).click()
  await page.getByRole('button', { name: 'Dar ações' }).click()

  await page.getByRole('list', { name: 'Ações de Mira' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Comando: Ataque!/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Presa/ })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()

  // A Presa ganha o golpe fora da vez: o menu do centro mostra só o Atacar, de graça.
  const doContra = page.getByRole('list', { name: 'Contra-ataque' })
  const atacar = doContra.getByRole('button', { name: /^Atacar/ })
  await expect(atacar).toBeVisible()
  await expect(atacar).toContainText('Comando: Ataque! de Mira: fora da vez, só Atacar, de graça')
  await expect(doContra.getByRole('button', { name: /^Habilidade/ })).toHaveCount(0)
  await expect(doContra.getByRole('button', { name: /^Mover/ })).toHaveCount(0)
  const linha = registro.getByRole('listitem').filter({ hasText: /Presa age fora da vez: só Atacar, de graça/ }).filter({ hasNotText: /desfeito/ })
  await expect(linha).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L3-03-presa-fora-da-vez-1280.png` })

  // O Desfazer da linha do comando tira a ação guardada: o menu da Presa some.
  await linha.getByRole('button', { name: /^Desfazer: / }).click()
  await expect(doContra).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Ações de Mira' })).toBeVisible()
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
