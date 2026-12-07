// JORNADA SÓ POR CLIQUES DO "ATÉ TIRAREM" NA BATALHA (docs/design/kit-magnetico/PLANO.md §13, mecânica 16): a condição que o
// gatilho de uma passiva põe "até tirarem" atravessa a vez do alvo e só sai quando quem pôs usa a técnica que a gasta.
//
// Na Arena de testes, a Lia Corrente (ficha inventada) acerta o Boneco Inventado (ficha inventada) com o Toque de Teste: a
// passiva Ímã Teimoso (Dispara sozinha ao acertar, uma vez por batalha) deixa o Boneco Vulnerável até tirarem. A vez da Lia
// passa, a do Boneco passa, e ele segue Vulnerável. Na volta, a Lia usa o Puxão de Teste (tira o Vulnerável pelo nome) e a
// condição sai. Com o prazo de 1 turno da peça (o "até tirarem" ignorado), a condição acabava no fim da vez da Lia.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1747 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-gatilho-ate-tirar-na-batalha.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { comAs, comDano, FICHAS_DO_LABORATORIO, passivaComGatilho, tecnica } from '../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../src/lib/personagem'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/kit-magnetico/provas'
const LIA = 'Lia Corrente'
const BONECO = 'Boneco Inventado'
const CONDICAO = 'Vulnerável'
const TOQUE = 'Toque de Teste'
const PUXAO = 'Puxão de Teste'
/** O dano dos dois golpes: pouco, para a luta seguir; o Boneco aguenta. */
const DANO = 10
/** Os turnos da peça (1): ignorado o "até tirarem", a condição acaba no fim da vez de quem pôs. */
const TURNOS_DA_PECA = 1

/** A Lia Corrente: a passiva que põe o Vulnerável até tirarem, o golpe que acerta e o que gasta. */
function liaCorrente(): Personagem {
  const dona = ficha(LIA, { forca: 30, agilidade: 90 }, { hp: 400, sp: 100, escudo: 0 }, {})
  const passiva = passivaComGatilho('Ímã Teimoso', dona, { quando: 'aoAcertar', vezes: 'umaPorBatalha', efeitos: [{ tipo: 'condAlvo', condicao: { nome: CONDICAO, turnos: TURNOS_DA_PECA }, ateTirar: true }] })
  const toque = tecnica(TOQUE, dona, (golpe) => ({ ...golpe, acao: 'simples', custos: [], limite: {}, teste: { tipo: 'naoErra' }, dano: comDano(golpe, DANO) }))
  const puxao = tecnica(PUXAO, dona, (golpe) => ({ ...golpe, acao: 'simples', custos: [], limite: {}, teste: { tipo: 'naoErra' }, dano: comDano(golpe, DANO), efeitos: [{ tipo: 'tirarSelos', quais: { nomes: [CONDICAO] } }] }))
  return comAs(dona, [passiva, toque, puxao])
}

const bonecoInventado = (): Personagem => ficha(BONECO, { forca: 10, agilidade: 10 }, { hp: 500, sp: 50, escudo: 0 }, {})

test('a condição que o gatilho põe "até tirarem" passa pela vez do alvo e sai quando quem pôs usa a técnica que a gasta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirArenaDoLaboratorio(page, 'LABATB', [...FICHAS_DO_LABORATORIO, liaCorrente(), bonecoInventado()])
  await page.getByRole('button', { name: `Pôr ${LIA} no Lado A` }).click()
  await page.getByRole('button', { name: `Pôr ${BONECO} no Lado B` }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // O Boneco nasce na borda da direita: o mestre o arrasta para colar na Lia (o Toque e o Puxão são corpo a corpo).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  const comACondicao = cartaDoBoneco(page, true)
  const semACondicao = cartaDoBoneco(page, false)
  await expect(semACondicao).toBeVisible()

  // 1. A Lia acerta o Boneco: a passiva dispara sozinha e ele fica Vulnerável.
  await vezDe(page, LIA)
  await usar(page, TOQUE)
  await expect(comACondicao).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/ATB-01-gatilho-poe-ate-tirarem-1280.png` })

  // 2. A vez da Lia passa, a do Boneco passa: a condição fica (é dele até a Lia gastar).
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, BONECO)
  await expect(comACondicao).toBeVisible()
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, LIA)
  await expect(comACondicao).toBeVisible()
  // A faixa da troca de vez sai da frente antes do print.
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/ATB-02-passou-a-vez-do-alvo-e-ficou-1280.png` })

  // 3. A Lia usa o Puxão de Teste, que gasta o Vulnerável: a condição sai.
  await usar(page, PUXAO)
  await expect(semACondicao).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('list', { name: 'Registro da batalha' }).getByRole('listitem').filter({ hasText: PUXAO }).filter({ hasText: `tirou ${CONDICAO}` })).toHaveCount(1)
  await page.screenshot({ path: `${PROVAS}/ATB-03-a-tecnica-gastou-1280.png` })
})

/** A carta do Boneco na ordem, com ou sem a condição no que o leitor de tela diz dela. */
function cartaDoBoneco(page: Page, com: boolean): Locator {
  return page.getByRole('button', { name: new RegExp(com ? `º ${BONECO},.*${CONDICAO}` : `º ${BONECO},(?!.*${CONDICAO})`) })
}

/** Habilidades › a técnica › o Boneco marcado › Enter. */
async function usar(page: Page, nome: string): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${LIA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
  const noBoneco = page.getByRole('checkbox', { name: new RegExp(BONECO) })
  if (!(await noBoneco.isChecked())) await noBoneco.check()
  await page.getByRole('button', { name: /Enter/ }).click()
}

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
