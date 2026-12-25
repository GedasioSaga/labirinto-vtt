// JORNADA SÓ POR GESTOS DO MOUSE A CAMINHO DO LANÇAR (sessão ao vivo na v0.6.33, 09/12/2026: "eu miro na hora da batalha
// mas quando vou atirar muda o alvo"). Na Arena de testes, a Presa do laboratório com a linha reta de 1 casa (inventada).
// O mestre mira para cima só com o mouse (sem seta, sem clique: a mira não trava), o Brakka acima fica marcado, e o mouse
// vai até o Lançar passando depressa pelas casas à direita da Presa. A linha não vira para a direita: o lado que o mouse
// só varreu ao sair do mapa não conta (`stores/batalha/miraNoMapa.ts`, `FIRMEZA_DO_LADO_MS`). O lado em que o mouse
// PAROU continua valendo (a mira pelo mouse segue igual).
//
// VERMELHO: sem a firmeza na store (o `soltarPonteiro` só apagando a casa em foco), a linha chega ao Lançar virada para a
// direita e o Brakka desmarcado.
//
// COMO RODAR: LAB_PORTA=1492 LAB_NAVEGADOR=msedge npx playwright test e2e/mira-caminho-do-lancar.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import type { CasaDaArena } from '../src/lib/arena/grade'
import { comAs, comDano, FICHAS_DO_LABORATORIO, presa, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { arrastarFicha, casaNaTela, palcoDaArena } from './helpers/laboratorio'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Laboratório de Mecânicas'
const PASTA = 'C:/appdata/maps/map_laboratorio'
const PASTA_DE_MAPAS = 'pasta_laboratorio'
const PRESA = 'Presa'
const LINHA = 'Linha de Teste'
/** O mouse parado no lado que mira, mais que a firmeza da store (500 ms). */
const MIRANDO_MS = 900

/** As personas do laboratório, com a Presa levando a linha reta de 1 casa (sem diagonal). */
function disco(): Record<string, string> {
  const linha = tecnica(LINHA, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 1 } }, dano: comDano(golpe, 10) }))
  const personagens = FICHAS_DO_LABORATORIO.map((ficha) => (ficha.id === presa.ficha.id ? comAs(presa.ficha, [linha]) : ficha))
  const aventura = { version: 1, id: 'adv_laboratorio', name: AVENTURA, startSceneId: 'scene_laboratorio', scenes: [{ id: 'scene_laboratorio', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Laboratório' }], mapas: [{ chave: 'map_laboratorio', pastaId: PASTA_DE_MAPAS }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_laboratorio', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens }, null, 2),
  }
}

async function pararEm(page: Page, casa: CasaDaArena, ms: number): Promise<void> {
  const ponto = await casaNaTela(page, casa)
  await page.mouse.move(ponto.x, ponto.y, { steps: 10 })
  await page.waitForTimeout(ms)
}

test('mirou para cima com o mouse; a caminho do Lançar o mouse passa pela direita e a linha não vira', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'CAMINHO')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  // A Presa nasce na casa (1,3); o Brakka, na (10,3), e o mestre o traz para logo acima dela.
  await page.getByRole('button', { name: `Pôr ${PRESA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 1, row: 2 })

  await vezDe(page, PRESA)
  await page.getByRole('list', { name: `Ações de ${PRESA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${LINHA}`) }).first().click()
  const brakka = page.locator('.bt-alvo').getByRole('checkbox', { name: /Brakka/ })
  const frase = page.locator('.bt-mira__alcance-lado')
  const lancar = page.getByRole('button', { name: /^Lançar/ })

  // A mira pelo mouse ainda vale: parado à direita, a linha olha para a direita; parado acima, para cima (o Brakka marca).
  await pararEm(page, { col: 5, row: 3 }, MIRANDO_MS)
  await expect(page.getByRole('radio', { name: 'Direita', exact: true })).toBeChecked()
  await pararEm(page, { col: 1, row: 0 }, MIRANDO_MS)
  await expect(page.getByRole('radio', { name: 'Cima', exact: true })).toBeChecked()
  await expect(brakka).toBeChecked()
  await expect(frase).toHaveText(' · virado para cima (mouse ou setas)')

  // A caminho do Lançar, depressa, pelas casas à direita da Presa (o caminho do dono até o painel).
  const direita = await casaNaTela(page, { col: 6, row: 3 })
  await page.mouse.move(direita.x, direita.y, { steps: 4 })
  const caixa = await lancar.boundingBox()
  if (caixa === null) throw new Error('o Lançar não está na tela')
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 4 })
  await page.waitForTimeout(250)
  await expect(page.getByRole('radio', { name: 'Cima', exact: true }), 'o caminho até o Lançar virou a linha').toBeChecked()
  await expect(brakka, 'o caminho até o Lançar desmarcou o alvo').toBeChecked()
  await expect(frase).toHaveText(' · virado para cima (mouse ou setas)')
  await page.screenshot({ path: `${PROVAS}/mira-caminho-do-lancar-01-no-lancar-ainda-para-cima-1280.png` })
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
