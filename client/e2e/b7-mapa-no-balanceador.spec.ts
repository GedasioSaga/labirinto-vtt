// JORNADA SÓ POR CLIQUES (B7 do balanceador completo, docs/design/balanceador-completo/PLANO.md, B7): em Livros › One
// Piece › Comparar e balancear › Testar a luta, o Zé contra o Marinheiro. O menu "O que considerar" tem a chave "Mapa",
// LIGADA por padrão desde a B7d (a) (01/12; da B7a à B7c era desligada, e esta jornada conferia o contrário), com a frase
// do que ela faz; o teste com o padrão não põe "Mapa" em "Desligado por você". Desligar a chave e testar de novo põe o
// "Mapa" na lista (print 1, a 1280). Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador do Mapa'
const PASTA = 'C:/appdata/maps/map_b7'
const ID_CENA = 'scene_b7'
const PASTA_DE_MAPAS = 'pasta_b7'

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [ze(60), MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b7', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b7', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b7', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B7MAP')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('a chave "Mapa" do "O que considerar": ligada por padrão, e desligada entra no "Desligado por você"', async ({ page }) => {
  test.setTimeout(400_000)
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

  // Testar com o padrão da tela: o mapa entra, e nada fica "Desligado por você".
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: 180_000 })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByText('Mapa', { exact: true })).toHaveCount(0)

  // O menu tem a chave "Mapa", ligada, com a frase do que ela faz.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('tudo ligado')
  await menu.locator('summary').click()
  const mapa = menu.getByRole('checkbox', { name: /Mapa/ })
  await expect(mapa).toBeChecked()
  await expect(menu.getByText(/anda até o alvo, só golpeia no alcance/)).toBeVisible()

  // Desligar e testar de novo: o "Mapa" entra no "Desligado por você".
  await mapa.click()
  await expect(mapa).not.toBeChecked()
  // T0 (auditor do bloco 8): o resultado de antes fica na tela, marcado "A montagem mudou", até o novo chegar. Sem esperar
  // o novo, a conferência de baixo podia passar no meio da troca; o aviso some só quando o resultado sem o mapa chega.
  const velho = page.getByText('A montagem mudou depois deste teste.')
  await expect(velho).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(velho).toHaveCount(0, { timeout: 180_000 })
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible()
  await expect(fora.getByText('Mapa', { exact: true })).toBeVisible()
  await expect(menu.locator('summary')).toContainText('desligado: Mapa')
  await page.waitForTimeout(800)
  await mapa.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B7-01.png` })
})
