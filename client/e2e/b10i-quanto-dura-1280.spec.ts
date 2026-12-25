// JORNADA SÓ POR CLIQUES (B10i do balanceador completo, bloco 17; docs/design/balanceador-completo/PLANO.md §6 B10, "Ficou
// da B10-robô" (a) e as sobras (2) e (3) da B4): em Livros › One Piece › Comparar e balancear › Testar a luta, a 1280 x 800
// com o Assistente aberto (a coluna dele de 368 px), o Marujo contra o Marinheiro.
//  - a frase da meta: "o número e o % das lutas." ficam na mesma linha (`.bl-meta__junto`, uma linha só de altura);
//  - o gráfico "Quanto dura": com o mouse no 1º e no último turno, a dica fica inteira dentro da área do gráfico (a B4
//    mudou o ponto de apoio dela, mas a jornada da B4 não passava o mouse).
// Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é clique e mouse.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Personagem } from '../src/lib/personagem'
import { MARINHEIRO } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador Quanto Dura'
const PASTA = 'C:/appdata/maps/map_b10i'
const ID_CENA = 'scene_b10i'
const PASTA_DE_MAPAS = 'pasta_b10i'
/** A altura de uma linha da frase da meta (20 px com entrelinha 1,6 = 32 px), com folga para o campo. */
const UMA_LINHA_PX = 40
/** Folga de arredondamento da medida (sub-pixel). */
const FOLGA_PX = 1

const MARUJO: Personagem = { ...MARINHEIRO, id: 'marujo_b10i', nome: 'Marujo' }

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Marujo e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [MARUJO, MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b10i', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b10i', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b10i', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B10IQD')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

/** As folgas de `dentro` nas bordas de `fora` (negativa = passou da borda) e a altura de `dentro`. */
async function cabeNaLargura(dentro: Locator, fora: Locator): Promise<{ esquerda: number; direita: number; altura: number }> {
  const a = await dentro.boundingBox()
  const b = await fora.boundingBox()
  if (a === null || b === null) throw new Error('sem a caixa da dica ou da área')
  return { esquerda: Math.round(a.x - b.x), direita: Math.round(b.x + b.width - (a.x + a.width)), altura: Math.round(a.height) }
}

test('a 1280 com o Assistente: a frase da meta numa linha e a dica do Quanto dura inteira no 1º e no último turno', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)
  await expect(page.getByRole('heading', { name: /Assistente do mestre/ })).toBeVisible()

  // O Marujo nos Aliados (o clique põe no lado marcado), o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Marujo/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()

  // A frase da meta: o campo da vitória e o "% das lutas." numa linha só.
  const junto = page.locator('.bl-meta__junto')
  await expect(junto).toContainText('% das lutas')
  const caixaDoJunto = await junto.boundingBox()
  expect(caixaDoJunto?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(UMA_LINHA_PX)
  await page.locator('form.bl-meta').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B10i-01-meta-1280.png`, animations: 'disabled' })

  // Testar; o gráfico "Quanto dura" aparece com uma coluna por turno.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const grafico = page.getByRole('region', { name: /Quanto dura/ })
  await expect(grafico).toBeVisible({ timeout: 180_000 })
  const area = grafico.locator('.bl-hist__area')
  const turnos = grafico.locator('.bl-hist__svg rect[fill="transparent"]')
  expect(await turnos.count()).toBeGreaterThan(1)
  await grafico.scrollIntoViewIfNeeded()
  const dica = grafico.locator('.bl-hist__dica')

  // O mouse no 1º turno: a dica nasce na borda esquerda e não sai da área.
  await turnos.first().hover()
  await expect(dica).toContainText('Turno ')
  const noPrimeiro = await cabeNaLargura(dica, area)
  await page.screenshot({ path: `${PROVAS}/B10i-02-dica-1o-turno-1280.png`, animations: 'disabled' })

  // O mouse no último turno: a dica encosta na borda direita, inteira.
  await turnos.last().hover()
  await expect(dica).toContainText('Turno ')
  const noUltimo = await cabeNaLargura(dica, area)
  await page.screenshot({ path: `${PROVAS}/B10i-03-dica-ultimo-turno-1280.png`, animations: 'disabled' })

  // Nenhuma folga negativa: a dica não passa da borda da área nos dois extremos.
  expect([noPrimeiro.esquerda >= -FOLGA_PX, noPrimeiro.direita >= -FOLGA_PX, noUltimo.esquerda >= -FOLGA_PX, noUltimo.direita >= -FOLGA_PX]).toEqual([true, true, true, true])
  // E não espremida: perto da borda direita a dica tem a altura da do 1º turno (o mesmo texto, uma linha), não uma palavra por linha.
  expect(noUltimo.altura).toBeLessThanOrEqual(noPrimeiro.altura + FOLGA_PX)
})
