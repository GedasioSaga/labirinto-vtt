// JORNADA SÓ POR CLIQUES DA L8h (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da
// L8g" (a); decisão 34 (c)): no mapa da aventura, o mestre joga a Rosa (NPC) pela Mesa da batalha. Na vez dela, toca em
// "Usar item" (abre o menu no mapa), escolhe a Pedra Pesada da mochila (40 pelas peças), abre o "Ajustar" da mira, digita
// 70 no Dano base, liga a Surpresa e lança. O host
// ouve o ajuste do mestre no item como na técnica montada: a Yume toma 105 (70 × 1,5), sem reação. Antes, o host lia o
// dano das peças e punha a Surpresa em falso (a Yume tomava 40 e podia reagir).
//
// COMO PROVA: clique e o que a tela escreve (o Registro). Nenhum setState, evaluate de store nem store direto. O mestre é
// o app inteiro com o disco de mentira (helpers/lanDeMentira.ts), sem jogadora.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8h-ajuste-do-item-pelo-mestre.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { comDano, rosa, tecnica, yume } from '../src/lib/laboratorio/personas.testkit'
import { paraJson } from '../src/lib/nuvem/json'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'AJUSTE'
const AVENTURA = 'TESTE-CLAUDE Ajuste do item'
const ID_CENA = 'scene_ajuste_item'
const CHAVE_DO_MAPA = 'map_ajuste_item'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const GRADE = 50
/** Espera de tela comum (o pedido cruzar a Mesa e o registro pintar). */
const ESPERA = 10_000
/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

/** A Pedra Pesada: 40 de dano pelas peças, alcance 8, sem custo; o item da mochila da Rosa. */
function pedraPesada(): CarriedItem {
  const cartao = tecnica('Pedra Pesada', rosa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, dano: comDano(golpe, 40) }))
  const pecas = paraJson(cartao.mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('a Pedra Pesada não virou peças')
  return { id: 'vaga_pedra_pesada', nome: 'Pedra Pesada', quantidade: 3, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Rosa a 4 da Yume (no alcance de 8).
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 2, 5, '#3cff00'), token('tok-yume', yume.ficha.id, 'Yume', 6, 5, '#c0392b')],
  }
}

/** A Rosa numa equipe do mestre: a Yume, sem equipe, é o outro lado. */
const EQUIPE_DA_ROSA = { id: 'equipe_rosa', nome: 'Lado da Rosa', cor: '#336699', membros: [rosa.ficha.id] }

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'npc', mochila: [pedraPesada()] }, { ...yume.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_ajuste_item', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA, equipes: [EQUIPE_DA_ROSA] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('pela Mesa da batalha, o mestre ajusta a Pedra Pesada para 70 com Surpresa, e a Yume toma 105 sem reação', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()

  await vezDe(mestre, ROSA)
  // A Mesa manda o item para o menu no mapa ("Usar item · abre no mapa"); lá a mira do item tem o "Ajustar".
  await mesaDaBatalha.getByRole('button', { name: /^Usar item/ }).click()
  const pedra = mestre.getByRole('button', { name: /^Pedra Pesada/ }).first()
  if (!(await pedra.isVisible())) await mestre.getByRole('list', { name: `Ações de ${ROSA}` }).getByRole('button', { name: /^Itens/ }).click()
  await pedra.click()
  // A Yume vem marcada (a única do outro lado); o mestre abre o "Ajustar", digita 70 e liga a Surpresa.
  await expect(mestre.getByRole('checkbox', { name: /^Yume/ })).toBeChecked()
  await mestre.getByRole('button', { name: 'Ajustar', exact: true }).click()
  await mestre.getByRole('textbox', { name: 'Dano base', exact: true }).fill('70')
  // A chave é o rótulo (o input fica escondido sob o trilho): o clique vai no rótulo, como o do mestre.
  await mestre.locator('label.bt-chave', { hasText: 'Surpresa' }).click()
  await expect(mestre.getByRole('switch', { name: /^Surpresa/ })).toBeChecked()
  // S1 (bloco 16): o print saía no meio da transição de 150 ms da chave (trilho ainda cinza, bolinha à esquerda) e a
  // Surpresa parecia desligada; com as animações adiantadas até o fim, o print mostra a chave como ela fica.
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L8-14-mestre-ajusta-o-item-1280.png`, animations: 'disabled' })
  await mestre.getByRole('button', { name: /Enter/ }).click()

  // O host ouve o Dano base e a Surpresa do mestre no item (sem o ajuste, a Pedra tirava 40 e a Yume podia reagir).
  await expect
    .poll(async () => (await mestre.locator('body').textContent()) ?? '', { timeout: ESPERA, message: 'o Registro deveria dizer que a Yume tomou os 70 do mestre com a Surpresa (105)' })
    .toMatch(/Rosa usa Pedra Pesada em Yume \(Surpresa\): 105/)
})
