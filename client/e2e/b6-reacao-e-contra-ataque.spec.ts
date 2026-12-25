// JORNADA SÓ POR CLIQUES (B6 do balanceador completo, docs/design/balanceador-completo/PLANO.md, B6): em Livros › One
// Piece › Comparar e balancear › Testar a luta, o Zé (Corte Duplo e a reação Passo Rápido, que esquiva) contra o
// Marinheiro. O menu "O que considerar" tem as chaves "Técnicas de reação" e "Contra-ataque", ligadas; o teste mostra o
// Passo Rápido e o Contra-ataque nas "Técnicas mais usadas" (print 1). Desligar as duas e testar de novo tira os dois da
// lista e o cartão diz "Desligado por você" (print 2). Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import { ABA_DAS_TECNICAS } from '../src/lib/batalha/leituraDaFicha'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CartaoDaFicha, Personagem } from '../src/lib/personagem'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador da Reacao'
const PASTA = 'C:/appdata/maps/map_b6'
const ID_CENA = 'scene_b6'
const PASTA_DE_MAPAS = 'pasta_b6'

/** A reação que anula ("esquiva do golpe"), 20 SP: o Sabre do Marinheiro tira 36% da vida do Zé, então ela sai. */
const PASSO_RAPIDO: CartaoDaFicha = {
  id: 'tec_passo_b6',
  nome: 'Passo Rápido',
  campos: { acao: 'Reação', tipo: 'Reação', custo: '20 SP', efeito: 'Esquiva do golpe' },
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
}
const ZE_BASE = ze(60)
const ZE: Personagem = { ...ZE_BASE, abas: { ...ZE_BASE.abas, [ABA_DAS_TECNICAS]: [...(ZE_BASE.abas[ABA_DAS_TECNICAS] ?? []), PASSO_RAPIDO] } }

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [ZE, MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b6', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b6', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b6', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B6REA')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('a reação com técnica e o contra-ataque aparecem nas mais usadas e saem quando desligados', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)

  // O Zé nos Aliados (o clique põe no lado marcado), o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Zé/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()

  // Testar com o padrão da tela: a técnica de reação e o contra-ataque entram nos usos.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const maisUsadas = page.getByRole('region', { name: /Técnicas mais usadas/ })
  await expect(maisUsadas).toBeVisible({ timeout: 180_000 })
  await expect(maisUsadas.getByText('Passo Rápido').first()).toBeVisible()
  await expect(maisUsadas.getByText('Contra-ataque').first()).toBeVisible()

  // O menu tem as duas chaves novas, ligadas por padrão.
  const menu = page.locator('details.bl-considerar')
  await menu.locator('summary').click()
  const reacoes = menu.getByRole('checkbox', { name: /Técnicas de reação/ })
  const contra = menu.getByRole('checkbox', { name: /Contra-ataque/ })
  await expect(reacoes).toBeChecked()
  await expect(contra).toBeChecked()
  await page.waitForTimeout(800)
  await maisUsadas.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B6-01.png` })

  // Desligar as duas: o teste novo tira o Passo Rápido e o Contra-ataque das mais usadas e diz o que foi desligado.
  await menu.locator('summary').scrollIntoViewIfNeeded()
  await reacoes.click()
  await contra.click()
  await expect(menu.locator('summary')).toContainText('Técnicas de reação')
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible({ timeout: 180_000 })
  await expect(fora.getByText(/Passo Rápido \(Técnicas de reação desligado\)/)).toBeVisible()
  await expect(maisUsadas.getByText('Passo Rápido')).toHaveCount(0)
  await expect(maisUsadas.getByText('Contra-ataque')).toHaveCount(0)
  await page.waitForTimeout(800)
  await fora.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B6-02.png` })
})
