// JORNADA SÓ POR CLIQUES (B3 do balanceador completo, docs/design/balanceador-completo/PLANO.md): em Livros › One Piece ›
// Comparar e balancear › Testar a luta, o Vincent (a passiva Olhar artístico, a marca) contra o Marinheiro. Antes da B3
// o robô das 100 lutas nunca respondia o "Marcar o alvo?": a passiva não aparecia nas "Técnicas mais usadas" e a luta
// típica não tinha linha de marca. Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts) só com as duas
// fichas de teste (lib/treino/fichasDeTreino.testkit.ts), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { MARINHEIRO, VINCENT } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador da Marca'
const PASTA = 'C:/appdata/maps/map_b3'
const ID_CENA = 'scene_b3'
const PASTA_DE_MAPAS = 'pasta_b3'

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Vincent e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [VINCENT, MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b3', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b3', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b3', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da L1). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B3MAR')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('nas 100 lutas, o robô responde a marca do Vincent: o Olhar artístico entra nas mais usadas e a luta típica marca', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)

  // O Vincent nos Aliados (o clique põe no lado marcado, os Aliados de começo); o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Vincent G\./ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()
  // A vaga pelo grupo das cópias (o nome some com reticências quando o lado é estreito: o span fica sem largura).
  await expect(page.getByRole('region', { name: /^Aliados/ }).getByRole('group', { name: 'Cópias de Vincent G.' })).toBeVisible()
  await expect(page.getByRole('region', { name: /^Inimigos/ }).getByRole('group', { name: 'Cópias de Marinheiro' })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/B3-01.png` })

  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const maisUsadas = page.getByRole('region', { name: /Técnicas mais usadas/ })
  await expect(maisUsadas.getByText('Olhar artístico')).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(1500)
  await maisUsadas.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B3-02.png` })

  // A luta típica: o registro de uma das lutas mostra a resposta do robô ao "Marcar o alvo?".
  const tipica = page.locator('details.bl-tipica')
  await tipica.locator('summary').click()
  await expect(tipica.getByRole('listitem').filter({ hasText: /^Vincent G\. (não )?marcou Marinheiro/ }).first()).toBeVisible()
  await tipica.getByRole('listitem').filter({ hasText: /^Vincent G\. (não )?marcou Marinheiro/ }).first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B3-03.png` })
})
