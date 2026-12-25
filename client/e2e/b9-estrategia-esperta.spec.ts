// JORNADA SÓ POR CLIQUES (B9 do balanceador completo, docs/design/balanceador-completo/PLANO.md, B9): em Livros › One
// Piece › Comparar e balancear › Testar a luta, o Zé contra o Marinheiro. O padrão da tela é a Esperta, e o resultado diz
// "Estratégia: Esperta". No "O que considerar", embaixo das chaves, o seletor "Estratégia do robô": escolher Simples e
// testar de novo dá "Estratégia: Simples"; escolher Esperta de volta e testar de novo, "Estratégia: Esperta" (print 1, a
// 1280). Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador da Esperta'
const PASTA = 'C:/appdata/maps/map_b9'
const ID_CENA = 'scene_b9'
const PASTA_DE_MAPAS = 'pasta_b9'
/** O teto de uma rodada de lutas no worker (o vite frio e a máquina carregada). */
const LUTAS_MS = 180_000

/** O disco de mentira: uma aventura e uma pasta One Piece com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [ze(60), MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b9', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b9', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b9', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B9EST')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('o seletor "Estratégia do robô": a Esperta é o padrão, e o resultado diz a estratégia das lutas', async ({ page }) => {
  test.setTimeout(500_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirOBalanceador(page)

  // O Zé nos Aliados (o clique põe no lado marcado), o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Zé/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()

  // Testar com o padrão da tela: a Esperta.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: LUTAS_MS })
  await expect(page.getByText('Estratégia: Esperta')).toBeVisible()

  // O seletor embaixo das chaves: a Esperta marcada; escolher a Simples e testar de novo.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('Esperta')
  await menu.locator('summary').click()
  const seletor = menu.getByRole('group', { name: 'Estratégia do robô' })
  const esperta = seletor.getByRole('radio', { name: /Esperta/ })
  const simples = seletor.getByRole('radio', { name: /Simples/ })
  await expect(esperta).toBeChecked()
  await simples.click()
  await expect(simples).toBeChecked()
  await expect(menu.locator('summary')).toContainText('Simples')
  const velho = page.getByText('A montagem mudou depois deste teste.')
  await expect(velho).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(velho).toHaveCount(0, { timeout: LUTAS_MS })
  await expect(page.getByText('Estratégia: Simples')).toBeVisible()

  // Escolher a Esperta de volta e testar de novo: o resultado volta a dizer "Estratégia: Esperta".
  await esperta.click()
  await expect(esperta).toBeChecked()
  await expect(velho).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(velho).toHaveCount(0, { timeout: LUTAS_MS })
  await expect(page.getByText('Estratégia: Esperta')).toBeVisible()
  await page.waitForTimeout(800)
  await seletor.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B9-01.png` })
})
