// JORNADA SÓ POR CLIQUES (B9b do balanceador completo, docs/design/balanceador-completo/PLANO.md, B9b; sobra 2 da B4): em
// Livros › One Piece › Comparar e balancear › Testar a luta, o Zé (com o Corte Duplo e um Peteleco de 1 de dano) contra o
// Marinheiro. O Peteleco nunca sai, e o cartão "O que ficou de fora" diz o motivo do robô: o golpe de mais dano (o Corte
// Duplo) sempre ganhou dele (print 1, a 1280). Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { ABA_DAS_TECNICAS } from '../src/lib/batalha/leituraDaFicha'
import { novoCartao, type Personagem } from '../src/lib/personagem'
import { MARINHEIRO, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador do motivo'
const PASTA = 'C:/appdata/maps/map_b9b'
const ID_CENA = 'scene_b9b'
const PASTA_DE_MAPAS = 'pasta_b9b'
/** O teto de uma rodada de lutas no worker (o vite frio e a máquina carregada). */
const LUTAS_MS = 180_000

/** O Zé com o Peteleco (1 de dano), que perde sempre para o Corte Duplo. */
function zeComPeteleco(): Personagem {
  const base = ze(60)
  return { ...base, abas: { ...base.abas, [ABA_DAS_TECNICAS]: [...(base.abas[ABA_DAS_TECNICAS] ?? []), { ...novoCartao('Peteleco'), id: 'tec_peteleco', campos: { acao: 'Simples', dano: '1' } }] } }
}

/** O disco de mentira: uma aventura e uma pasta One Piece com o Zé e o Marinheiro. */
function disco(): Record<string, string> {
  const personagens = [zeComPeteleco(), MARINHEIRO]
  const aventura = { version: 1, id: 'adv_b9b', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b9b', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b9b', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B9BMOT')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('o "nunca usada" diz o motivo do robô: o golpe de mais dano sempre ganhou do Peteleco', async ({ page }) => {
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

  // Testar com o padrão da tela: o Peteleco nunca sai, e o cartão diz por quê.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: LUTAS_MS })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByText(/o golpe de mais dano \(Corte Duplo\) sempre ganhou dela/)).toBeVisible()
  await page.waitForTimeout(800)
  await fora.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B9b-01.png` })
})
