// JORNADA SÓ POR CLIQUES DA MIRA TRAVADA (pedido de 04/12/2026: "se eu dou lock in em um alvo porque que quando eu movo
// meu mouse ele tira seleção"; docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Mira travada (04/12)"). Na Arena de
// testes, a Presa do laboratório com uma linha reta de 1 casa que vira também na diagonal (a forma do Abraço Armado do
// dono). Antes da escolha a área segue o mouse; escolhida a seta →, o Brakka colado à direita fica marcado e o mouse
// passando pelo outro lado do mapa não vira a área nem o desmarca. O clique no mapa vira para o lado do clique e trava de
// novo. Nenhum setState, evaluate de store nem store direto: o disco é de mentira (helpers/mestreDeMentira.ts).
//
// VERMELHO: sem a trava (`MiraDoGolpe.tsx`, o efeito do lado do mouse sem o `travadaAgora` e sem o `ouvirCliqueNoMapa`), o
// mouse à esquerda desmarca o Brakka depois da seta →.
//
// COMO RODAR: LAB_PORTA=1492 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l7-mira-travada.spec.ts --workers=1 --trace=off --reporter=line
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
const ABRACO = 'Abraço de Teste'
/** A pausa de gente entre um gesto e outro (o tempo de reação das regras de teste). */
const PAUSA_DE_GENTE_MS = 250

/** As personas do laboratório, com a Presa levando a linha de 1 casa com diagonal (o Abraço Armado do dono, inventado). */
function disco(): Record<string, string> {
  const abraco = tecnica(ABRACO, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 1, diagonal: true } }, dano: comDano(golpe, 10) }))
  const personagens = FICHAS_DO_LABORATORIO.map((ficha) => (ficha.id === presa.ficha.id ? comAs(presa.ficha, [abraco]) : ficha))
  const aventura = { version: 1, id: 'adv_laboratorio', name: AVENTURA, startSceneId: 'scene_laboratorio', scenes: [{ id: 'scene_laboratorio', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Laboratório' }], mapas: [{ chave: 'map_laboratorio', pastaId: PASTA_DE_MAPAS }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_laboratorio', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens }, null, 2),
  }
}

/** O mouse anda até a casa em passos, como gente, e espera um instante. */
async function passarPor(page: Page, casa: CasaDaArena): Promise<void> {
  const ponto = await casaNaTela(page, casa)
  await page.mouse.move(ponto.x, ponto.y, { steps: 10 })
  await page.waitForTimeout(PAUSA_DE_GENTE_MS)
}

test('na Arena, a área da linha de 1 casa fica travada na seta escolhida e o alvo marcado não sai quando o mouse passa pelo outro lado', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'TRAVA')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  // A Presa nasce na casa (1,3); o Brakka, na (10,3), e o mestre o traz para colar à direita dela.
  await page.getByRole('button', { name: `Pôr ${PRESA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })

  await vezDe(page, PRESA)
  await page.getByRole('list', { name: `Ações de ${PRESA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${ABRACO}`) }).first().click()
  const brakka = page.locator('.bt-alvo').getByRole('checkbox', { name: /Brakka/ })
  const frase = page.locator('.bt-mira__alcance-lado')
  const seta = (rotulo: string) => page.locator('label.bt-mira__lado').filter({ has: page.getByRole('radio', { name: rotulo, exact: true }) })

  // Antes da escolha, a área segue o mouse: à esquerda da Presa ela olha para a esquerda e o Brakka sai.
  await passarPor(page, { col: 0, row: 3 })
  await expect(page.getByRole('radio', { name: 'Esquerda', exact: true })).toBeChecked()
  await expect(brakka).not.toBeChecked()

  // A escolha: a seta → marca o Brakka.
  await seta('Direita').click()
  await expect(brakka).toBeChecked()
  // O mouse volta ao mapa pelo outro lado e passeia por ele: nada vira, nada desmarca.
  await passarPor(page, { col: 0, row: 3 })
  await passarPor(page, { col: 1, row: 6 })
  await passarPor(page, { col: 0, row: 1 })
  await expect(brakka, 'o mouse do outro lado desmarcou o alvo travado').toBeChecked()
  await expect(page.getByRole('radio', { name: 'Direita', exact: true })).toBeChecked()
  await expect(frase).toHaveText(' · travado para a direita · clique numa seta ou no mapa para virar')
  await page.screenshot({ path: `${PROVAS}/L7-mira-travada-01-seta-e-mouse-do-outro-lado-1280.png` })

  // O clique no mapa (casa vazia acima da Presa) vira para cima e trava de novo: o mouse à direita não a vira.
  const acima = await casaNaTela(page, { col: 1, row: 1 })
  await page.mouse.move(acima.x, acima.y, { steps: 10 })
  await page.waitForTimeout(PAUSA_DE_GENTE_MS)
  await page.mouse.click(acima.x, acima.y)
  await expect(page.getByRole('radio', { name: 'Cima', exact: true })).toBeChecked()
  await expect(brakka).not.toBeChecked()
  await passarPor(page, { col: 4, row: 3 })
  await expect(page.getByRole('radio', { name: 'Cima', exact: true })).toBeChecked()
  await expect(frase).toHaveText(' · travado para cima · clique numa seta ou no mapa para virar')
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
