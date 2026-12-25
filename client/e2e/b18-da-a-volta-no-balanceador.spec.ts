// JORNADA SÓ POR CLIQUES (bloco 19, 05/12/2026; docs/design/balanceador-completo/PLANO.md, "Ficou do bloco 18"): o
// bloco 18 pôs o conserto do robô parado no mapa atrás da opção `contornar` ("Dá a volta"), ligada só no balanceador, e a
// chave dela saiu sozinha no menu "O que considerar" (a lista `OPCOES_NO_MENU`) sem jornada. Em Livros › One Piece ›
// Comparar e balancear › Testar a luta, o Zé contra o Marinheiro: o menu tem a chave "Dá a volta", LIGADA por padrão, com a
// frase do que ela faz; o teste com o padrão não a põe em "Desligado por você". Desligar a chave e testar de novo põe "Dá a
// volta" na lista (print 1 a chave desligada no menu, print 2 o resultado, a 1280). Nenhum setState nem evaluate: o disco é
// de mentira (helpers/mestreDeMentira.ts), como na jornada do Escudo (R1).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/balanceador-completo/provas'
const AVENTURA = 'Balanceador da volta'
const PASTA = 'C:/appdata/maps/map_b18'
const ID_CENA = 'scene_b18'
const PASTA_DE_MAPAS = 'pasta_b18'
const ROTULO = 'Dá a volta'

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [ze(60), MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b18', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b18', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b18', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B18VOL')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('a chave "Dá a volta" do "O que considerar": ligada por padrão, e desligada entra no "Desligado por você"', async ({ page }) => {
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

  // Testar com o padrão da tela: a chave fica ligada, e ela não entra no "Desligado por você".
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: 180_000 })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByText(ROTULO, { exact: true })).toHaveCount(0)

  // O menu tem a chave, ligada, com a frase do que ela faz.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('tudo ligado')
  await menu.locator('summary').click()
  const volta = menu.getByRole('checkbox', { name: new RegExp(`^${ROTULO}`) })
  await expect(volta).toBeChecked()
  await expect(menu.getByText(/anda dando a volta em vez de passar a vez/)).toBeVisible()

  // Desligar e testar de novo: a chave entra no "Desligado por você".
  await volta.click()
  await expect(volta).not.toBeChecked()
  await expect(menu.locator('summary')).toContainText(`desligado: ${ROTULO}`)
  await volta.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B18-01-da-a-volta-desligada-no-menu-1280.png`, animations: 'disabled' })
  // O resultado de antes fica na tela, marcado "A montagem mudou", até o novo chegar (T0 do auditor do bloco 8).
  const velho = page.getByText('A montagem mudou depois deste teste.')
  await expect(velho).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(velho).toHaveCount(0, { timeout: 180_000 })
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible()
  await expect(fora.getByText(ROTULO, { exact: true })).toBeVisible()
  await fora.getByRole('heading', { name: 'Desligado por você' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B18-02-da-a-volta-no-desligado-por-voce-1280.png`, animations: 'disabled' })
})
