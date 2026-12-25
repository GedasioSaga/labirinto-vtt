// JORNADA SÓ POR CLIQUES (B8 do balanceador completo, docs/design/balanceador-completo/PLANO.md, B8): em Livros › One
// Piece › Comparar e balancear › Testar a luta, o Rei Lázaro (com 3 companions ligados na ficha) contra o Marinheiro. Com
// o padrão da tela, os companions entram e a linha do dono diz "Rei Lázaro (com companions)"; o menu "O que considerar"
// tem a chave "Companions", ligada, com a frase do que ela faz. Desligar a chave e testar de novo: "Companions" entra no
// "Desligado por você" e a linha volta a ser só "Rei Lázaro" (print 1, a 1280). Nenhum setState: o disco é de mentira
// (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import type { Caracteristica, ModoDoCompanion } from '../src/lib/caracteristicas/tipos'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Personagem } from '../src/lib/personagem'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador dos Companions'
const PASTA = 'C:/appdata/maps/map_b8'
const ID_CENA = 'scene_b8'
const PASTA_DE_MAPAS = 'pasta_b8'
const COM_COMPANIONS = 'Rei Lázaro (com companions)'

const NA_LUTA: ModoDoCompanion = 'luta'
/** Os 3 lobos do rei: o Marinheiro do treino com outro id e outro nome (NPC). */
const LOBOS: Personagem[] = ['Lobo Cinza', 'Lobo Branco', 'Lobo Negro'].map((nome, indice) => ({ ...MARINHEIRO, id: `b8_lobo_${indice + 1}`, nome, tipo: 'npc' }))
const GUARDA_REAL: Caracteristica = { tipo: 'companion', id: 'b8_guarda_real', nome: 'Guarda Real', limite: 3, ligados: LOBOS.map((lobo) => ({ personagemId: lobo.id, modo: NA_LUTA })) }
const REI_LAZARO: Personagem = { ...ze(60), id: 'b8_rei_lazaro', nome: 'Rei Lázaro', caracteristicas: [GUARDA_REAL] }

/** O disco de mentira: uma aventura e uma pasta One Piece com o rei, os 3 lobos e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [REI_LAZARO, ...LOBOS, MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b8', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b8', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b8', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B8CMP')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('a chave "Companions" do "O que considerar": ligada, o dano dos companions vai na linha do dono; desligada, sai', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirOBalanceador(page)

  // O rei nos Aliados (o clique põe no lado marcado), o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Rei Lázaro/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()

  // Testar com o padrão da tela: os companions entram, e a linha do rei diz que o dano deles está nela.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: 180_000 })
  await expect(page.getByText(COM_COMPANIONS).first()).toBeVisible()
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByText('Companions', { exact: true })).toHaveCount(0)

  // O menu tem a chave "Companions", ligada, com a frase do que ela faz.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('tudo ligado')
  await menu.locator('summary').click()
  const companions = menu.getByRole('checkbox', { name: /Companions/ })
  await expect(companions).toBeChecked()
  await expect(menu.getByText(/os companions da ficha entram ao lado do dono/)).toBeVisible()

  // Desligar e testar de novo: "Companions" entra no "Desligado por você" e o rei luta sozinho.
  await companions.click()
  await expect(companions).not.toBeChecked()
  const velho = page.getByText('A montagem mudou depois deste teste.')
  await expect(velho).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(velho).toHaveCount(0, { timeout: 180_000 })
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible()
  await expect(fora.getByText('Companions', { exact: true })).toBeVisible()
  await expect(page.getByText(COM_COMPANIONS)).toHaveCount(0)
  await expect(menu.locator('summary')).toContainText('desligado: Companions')
  await page.waitForTimeout(800)
  await companions.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B8-01.png` })
})
