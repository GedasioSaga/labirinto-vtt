// JORNADA SÓ POR CLIQUES DA LINHA 6 DA FILA DO LABORATÓRIO, BLOCO 19 (docs/design/laboratorio-de-mecanicas/PLANO.md §5 e
// §6 LC): a (g) do "Ficou da LC-3c" FORA DA BATALHA. O mestre tem a Névoa criada (tira vida por vez) e o Segredo do Mestre.
// A Rosa da Bia leva a Pistola com a Bala Nebulosa, cujo "Ao acertar" põe a Névoa (a bala gravada antes, com 7 por vez), e
// a Clériga (NPC) leva um amuleto com o Segredo. Sem batalha aberta, na mochila da Bia (tecla I), a frase da Bala Nebulosa
// diz o que a Névoa faz ("7 de vida"), não "o mestre narra"; o Segredo, que só a ficha da Clériga nomeia, nunca chega.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto:
// clique, tecla e texto.
//
// COMO RODAR (vite sem HMR na porta da trilha, já de pé; o Edge da máquina):
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-mochila-fora-da-batalha.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect } from '@playwright/test'
import { cleriga, rosa } from '../src/lib/laboratorio/personas.testkit'
import { serializarCondicoes } from '../src/lib/condicoesNoDisco'
import { nomesNaFicha } from '../src/lib/condicoes/usos'
import { pecasDoItemGuardadas } from '../src/lib/itens/editorDoItem'
import type { RegraDaVaga } from '../src/lib/itens/modelo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, CondicaoPropria, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'BALA19'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Mochila fora da batalha'
const ID_CENA = 'scene_mochila'
const CHAVE_DO_MAPA = 'map_mochila'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const CLERIGA = 'Clériga'
const NEVOA = 'Névoa'
const SEGREDO = 'Segredo do Mestre'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

const CONDICOES: CondicaoPropria[] = [
  { id: 'cond_nevoa', nome: NEVOA, cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 5 },
  { id: 'cond_segredo', nome: SEGREDO, cor: '#224455', simbolo: 'gota', regra: 'vida', n: 9 },
]

const BALA_ID = 'item_nevoa'
/** A Bala Nebulosa gravada antes das condições personalizáveis, com 7 por vez na peça; o nome pelo percurso do "Renomear". */
function regraDaBala(): RegraDaVaga {
  const deAntes: CarriedItem = { id: 'vaga_antes', nome: 'Bala Nebulosa', regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: 'Envenenado', duracao: 2, n: 7 }], 'acerto') } }
  const regra = nomesNaFicha({ ...rosa.ficha, mochila: [deAntes] }, (achado) => (achado.nome === 'Envenenado' ? NEVOA : null)).mochila?.[0]?.regra
  if (regra === undefined) throw new Error('a bala perdeu a regra')
  return regra
}

function mochilaDaRosa(): CarriedItem[] {
  return [{ id: 'vaga_bala', nome: 'Bala Nebulosa', itemId: BALA_ID, tipo: 'municao', quantidade: 6, empilhavel: true, regra: regraDaBala() }]
}

const AMULETO: CarriedItem = { id: 'vaga_amuleto', nome: 'Amuleto', tipo: 'corpo', equipado: true, regra: { aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: SEGREDO, duracao: 2 }], 'acerto') } }

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-cleriga', cleriga.ficha.id, CLERIGA, 9, '#8e44ad')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador', mochila: mochilaDaRosa() }, { ...cleriga.ficha, tipo: 'npc', mochila: [AMULETO] }]
  const aventura = { version: 1, id: 'adv_mochila', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    [`${PASTA}/condicoes.json`]: serializarCondicoes(CONDICOES),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('sem batalha aberta, a mochila da Bia diz o que a Névoa da Bala Nebulosa faz; o Segredo da Clériga não chega', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, ROSA)
  // A Bia está em jogo com a ficha: o painel mostra o Inventário. Nenhuma batalha foi aberta.
  await expect(jogadora.getByRole('region', { name: 'Inventário' }), 'o painel da Bia deveria mostrar o "Inventário"').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toHaveCount(0)

  // A mochila (tecla I): a frase da Bala Nebulosa diz o que a Névoa faz, fora da batalha.
  await jogadora.keyboard.press('i')
  const inventario = jogadora.getByRole('dialog', { name: 'Inventário' })
  await expect(inventario, 'a tecla I deveria abrir a tela grande').toBeVisible({ timeout: ESPERA })
  await inventario.getByRole('grid', { name: `Itens de ${ROSA}` }).getByRole('button', { name: /^Bala Nebulosa/ }).click()
  const daNevoa = inventario.locator('.pp-inv__regras li', { hasText: NEVOA })
  await expect(daNevoa, 'fora da batalha, a frase da bala deveria dizer o que a Névoa faz').toContainText('7 de vida', { timeout: ESPERA })
  await expect(daNevoa).not.toContainText('o mestre narra')
  await jogadora.screenshot({ path: `${PROVAS}/L6-04-bia-mochila-fora-da-batalha-1280.png`, animations: 'disabled' })

  // A fronteira: o Segredo do Mestre (só a ficha da Clériga, NPC, o nomeia) nunca chega à tela da Bia.
  expect(await jogadora.content(), 'o Segredo da Clériga não chega à tela da Bia').not.toContain(SEGREDO)
})
