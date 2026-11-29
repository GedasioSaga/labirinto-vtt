// JORNADA SÓ POR CLIQUES (L1 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6): na Arena de
// testes, o Geomante contra o Bastião. A Onda Sísmica (Mover longe 2) leva o Bastião 2 casas no palco e o Desfazer o
// devolve; o Lamaçal deixa a zona no chão do palco; a Mira entra com a Presa colada nela. Nenhum setState: o disco é de
// mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique, arrasto e tecla.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, a Onda Sísmica empurra o Bastião 2 casas e o Desfazer o volta, o Lamaçal aparece no chão e a Mira entra com a Presa', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB01')
  await montarELutar(page, ['Geomante'], ['Bastião'])

  // O Bastião nasce na borda da direita (casa 10,3): o mestre o arrasta para colar no Geomante (1,3).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  // O registro da batalha fica fechado na faixa da ordem: o mestre o abre para ver e desfazer.
  // Vazio, ele é só a frase "Nada aconteceu ainda"; a lista nasce com a 1ª linha.
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await vezDe(page, 'Geomante')
  await usarTecnica(page, 'Geomante', 'Onda Sísmica', 'Bastião')
  const linhaDoEmpurrao = registro.getByRole('listitem').filter({ hasText: /2 casas/ }).last()
  await expect(linhaDoEmpurrao).toBeVisible()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${PROVAS}/L1-01.png` })

  // O Desfazer da linha do empurrão devolve o Bastião (a linha fica riscada, sem o botão).
  const desfazer = linhaDoEmpurrao.getByRole('button', { name: /^Desfazer: / })
  await desfazer.click()
  await expect(desfazer).toHaveCount(0)

  // Na vez seguinte do Geomante, o Lamaçal (raio 2 em volta dele) deixa a zona no chão do palco. Ele só pega o Bastião
  // se o Desfazer o trouxe de volta: empurrado, o Bastião ficava a 3 casas, fora do raio, e a caixa dele não marcava.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Geomante')
  await usarTecnica(page, 'Geomante', 'Lamaçal', 'Bastião')
  await expect(palcoDaArena(page)).toHaveAttribute('data-zonas', '1')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${PROVAS}/L1-02.png` })

  // A Mira entra com a Presa (companion): a carta da Presa entra na ordem e o token nasce colado nela.
  await page.getByRole('button', { name: 'Voltar à montagem' }).click()
  await page.getByRole('button', { name: 'Tirar Geomante do Lado A' }).click()
  await montarELutar(page, ['Mira'], [])
  await expect(page.getByRole('button', { name: /º Presa, companion de Mira/ })).toBeVisible()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${PROVAS}/L1-03.png` })
})

/** Põe as fichas nos lados pela montagem e começa o teste. */
async function montarELutar(page: Page, ladoA: readonly string[], ladoB: readonly string[]): Promise<void> {
  for (const nome of ladoA) await page.getByRole('button', { name: `Pôr ${nome} no Lado A` }).click()
  for (const nome of ladoB) await page.getByRole('button', { name: `Pôr ${nome} no Lado B` }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
}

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

/** Na vez de quem usa: Habilidades no menu da vez, a técnica na lista, o alvo marcado na mira e o Lançar. */
async function usarTecnica(page: Page, quem: string, tecnica: string, alvo: string): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${tecnica}`) }).first().click()
  const caixa = page.getByRole('checkbox', { name: new RegExp(alvo) })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  // As duas técnicas não erram; se a caixa de reação do alvo abrir mesmo assim, o mestre a dispensa (o "ninguém reage" do teste).
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
}
