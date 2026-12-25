// JORNADA SÓ POR CLIQUES (B5 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6, B5, a parte do robô):
// em Livros › One Piece › Comparar e balancear › Testar a luta, o Zé com uma Poção Pequena na mochila contra o Marinheiro.
// O menu "O que considerar" tem as opções novas da B5 ligadas; o teste usa a Poção (ela não fica de fora); desligar
// "Itens consumíveis e balas" deixa o resultado velho, e o teste novo põe a Poção em "O que ficou de fora" com o motivo.
// Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { guardarMecanica } from '../src/lib/batalha/mecanica/modelos'
import { mecanicaDoModeloDeItem } from '../src/lib/batalha/mecanica/modelosDeItem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { paraJson } from '../src/lib/nuvem/json'
import type { Personagem } from '../src/lib/personagem'
import { MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import type { PecasDoEfeito } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador dos Itens'
const PASTA = 'C:/appdata/maps/map_b5'
const ID_CENA = 'scene_b5'
const PASTA_DE_MAPAS = 'pasta_b5'

/** As peças da Poção Pequena como o Acervo as guarda na vaga (JSON puro). */
function pecasDaPocao(): PecasDoEfeito {
  const json = paraJson(guardarMecanica(mecanicaDoModeloDeItem('pocaoPequena', SISTEMA_DO_TESTE)))
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new Error('a Poção não virou peças')
  return json
}

const ZE: Personagem = { ...ze(60), mochila: [{ id: 'vaga_pocao_b5', nome: 'Poção Pequena', quantidade: 3, tipo: 'consumivel', efeito: { mecanica: pecasDaPocao(), gasta: 'um', onde: 'sempre' } }] }

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [ZE, MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b5', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b5', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b5', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B5ITE')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('as opções da B5 no menu; a Poção da mochila entra na luta e, com os consumíveis desligados, fica de fora', async ({ page }) => {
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

  // O menu: as 7 opções novas da B5, ligadas.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('tudo ligado')
  await menu.locator('summary').click()
  const consumiveis = menu.getByRole('checkbox', { name: /Itens consumíveis e balas/ })
  await expect(consumiveis).toBeChecked()
  for (const nome of [/^Imbuir/, /Custo perguntado na hora/, /Vários alvos/, /Trocar o alvo recusado/, /Reviver aliados/, /Arma montada/]) {
    await expect(menu.getByRole('checkbox', { name: nome })).toBeChecked()
  }
  await consumiveis.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B5-01.png` })

  // Testar: a Poção entra na luta (não fica de fora).
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const maisUsadas = page.getByRole('region', { name: /Técnicas mais usadas/ })
  await expect(maisUsadas).toBeVisible({ timeout: 180_000 })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(page.getByText(/Poção Pequena \(/)).toHaveCount(0)
  // R0 (auditor do bloco 6, achado 6): e ela aparece entre as técnicas mais usadas (o robô bebeu), não só fora da lista de fora.
  await expect(maisUsadas).toContainText('Poção Pequena')

  // Desligar os consumíveis: o resultado de antes fica velho; o teste novo diz que a Poção ficou de fora e por quê.
  await consumiveis.click()
  await expect(menu.locator('summary')).toContainText('desligado: Itens consumíveis e balas')
  await expect(page.getByText('A montagem mudou depois deste teste.')).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible({ timeout: 180_000 })
  await expect(fora.getByText(/Poção Pequena \(Itens consumíveis e balas desligado\)/)).toBeVisible()
  await page.waitForTimeout(800)
  await fora.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B5-02.png` })
})
