// JORNADA SÓ POR CLIQUES (B4 do balanceador completo, docs/design/balanceador-completo/PLANO.md §3): em Livros › One
// Piece › Comparar e balancear › Testar a luta, com o Assistente aberto (a página perde a coluna dele, a sobra de 30/11 a
// 1280 x 800), o Kael (a Invocação com o NPC Guarda do bestiário de molde, e uma técnica À mão) contra o Marinheiro.
// O menu "O que considerar" abre, o teste mostra o Guarda nas mais usadas (o molde do bestiário na tela) e o cartão
// "O que ficou de fora" com a técnica pulada; desligar a Invocação deixa o resultado velho e o teste novo diz
// "Desligado por você". Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { ABA_DAS_TECNICAS } from '../src/lib/batalha/leituraDaFicha'
import type { PecaInvocacao } from '../src/lib/batalha/mecanica/pecas'
import { camposComTextoGerado } from '../src/lib/batalha/mecanica/textoGerado'
import { comDano, kael, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../src/lib/personagem'
import { MARINHEIRO, SISTEMA_DO_TESTE } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador do Menu'
const PASTA = 'C:/appdata/maps/map_b4'
const ID_CENA = 'scene_b4'
const PASTA_DE_MAPAS = 'pasta_b4'

/** O Guarda do bestiário (NPC), com o golpe dele: o molde da Invocação do Kael. */
const GOLPE_DO_GUARDA = tecnica('Golpe do Guarda', MARINHEIRO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 15) }))
const GUARDA: Personagem = { ...MARINHEIRO, id: 'npc_guarda_b4', nome: 'Guarda', abas: { ...MARINHEIRO.abas, [ABA_DAS_TECNICAS]: [GOLPE_DO_GUARDA] } }

function invocacaoCom(id: string, peca: PecaInvocacao): CartaoDaFicha {
  const mecanica: MecanicaGuardada = { versao: 8, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [peca] }
  return { id, nome: peca.nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_TESTE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

const CHAMAR_GUARDA = invocacaoCom('tec_chamar_guarda', { tipo: 'invocacao', nome: 'Chamar o Guarda', vida: 300, dano: 0, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3, molde: { bestiario: GUARDA.id } })
const DESENHO_A_MAO: CartaoDaFicha = { ...tecnica('Desenho Livre', kael.ficha, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 30) })), aMao: true }
const KAEL: Personagem = { ...kael.ficha, abas: { ...kael.ficha.abas, [ABA_DAS_TECNICAS]: [CHAMAR_GUARDA, DESENHO_A_MAO] } }

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Kael, o Marinheiro e o Guarda. */
function disco(): Record<string, string> {
  const personagens = [KAEL, MARINHEIRO, GUARDA]
  const aventura = { version: 1, id: 'adv_b4', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b4', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b4', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B4MEN')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('o menu O que considerar liga e desliga, e o resultado diz o que ficou de fora; o Guarda do bestiário invoca', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)
  // O Assistente abre junto com o livro (a coluna de 368 px): é a tela da sobra de 30/11.
  await expect(page.getByRole('heading', { name: /Assistente do mestre/ })).toBeVisible()

  // O Kael nos Aliados (o clique põe no lado marcado), o Marinheiro nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Kael/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Marinheiro/ }).click()
  // O nome da ficha na vaga tem largura (antes da B4 ficava com 0 px com o Assistente aberto).
  const nomeDoKael = page.getByRole('region', { name: /^Aliados/ }).locator('.bl-vaga__nome').first()
  expect((await nomeDoKael.boundingBox())?.width ?? 0).toBeGreaterThan(60)

  // O menu: fechado diz "tudo ligado"; aberto, uma chave por opção.
  const menu = page.locator('details.bl-considerar')
  await expect(menu.locator('summary')).toContainText('tudo ligado')
  await menu.locator('summary').click()
  const invocacao = menu.getByRole('checkbox', { name: /Invocação/ })
  await expect(invocacao).toBeChecked()
  await expect(menu.getByRole('checkbox', { name: /Condições do mestre/ })).toBeChecked()
  await page.screenshot({ path: `${PROVAS}/B4-01.png` })

  // Testar: o Guarda do bestiário é o molde da Invocação (a técnica entra nas mais usadas) e a técnica À mão sai pulada.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const maisUsadas = page.getByRole('region', { name: /Técnicas mais usadas/ })
  await expect(maisUsadas.getByText('Chamar o Guarda')).toBeVisible({ timeout: 180_000 })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora.getByText(/Desenho Livre \(marcada À mão/)).toBeVisible()
  // A luta típica: o invocado bate com o Sabre da ficha do Guarda do bestiário (a peça tem dano 0 e nenhuma arma): o
  // molde vale na tela do balanceador.
  const tipica = page.locator('details.bl-tipica')
  await tipica.locator('summary').click()
  const golpeDoGuarda = tipica.getByRole('listitem').filter({ hasText: /^Chamar o Guarda 1 usa Sabre em Marinheiro/ }).first()
  await expect(golpeDoGuarda).toBeVisible()
  await page.waitForTimeout(800)
  await golpeDoGuarda.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B4-02.png` })

  // Desligar a Invocação: o resultado de antes fica velho; o teste novo diz o que ficou de fora.
  await menu.locator('summary').scrollIntoViewIfNeeded()
  await invocacao.click()
  await expect(menu.locator('summary')).toContainText('desligado: Invocação')
  await expect(page.getByText('A montagem mudou depois deste teste.')).toBeVisible()
  await page.getByRole('button', { name: 'Testar de novo' }).click()
  await expect(fora.getByRole('heading', { name: 'Desligado por você' })).toBeVisible({ timeout: 180_000 })
  await expect(fora.getByText(/Chamar o Guarda \(Invocação desligado\)/)).toBeVisible()
  await expect(maisUsadas.getByText('Chamar o Guarda')).toHaveCount(0)
  await page.waitForTimeout(800)
  await fora.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B4-03.png` })
})
