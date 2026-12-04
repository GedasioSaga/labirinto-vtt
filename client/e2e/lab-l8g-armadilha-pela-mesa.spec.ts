// JORNADA SÓ POR CLIQUES DA L8g (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da
// L8f" (a), o antigo (c) da L8e; decisão 27 (a)): no mapa da aventura, o mestre joga a Lyra da Runa (NPC) pela Mesa da
// batalha. A Runa Explosiva cai "num ponto": a Mesa não tem grade e diz "Marca a área no mapa: use o menu do mapa."; o
// mestre toca em "Usar pelo menu no mapa", abre a Runa no menu da vez, marca na grade "Onde cai" (`EscolhaDoPonto`) a casa
// 3 à direita da Lyra e lança. A Runa fica no chão e o Registro diz isso.
//
// COMO PROVA: clique e o que a tela escreve (o Registro). Nenhum setState, evaluate de store nem store direto. O mestre é
// o app inteiro com o disco de mentira (helpers/lanDeMentira.ts), sem jogadora.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8g-armadilha-pela-mesa.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { bastiao, lyraDaRuna } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'RUNA8G'
const AVENTURA = 'TESTE-CLAUDE Runa pela Mesa'
const ID_CENA = 'scene_runa_mesa'
const CHAVE_DO_MAPA = 'map_runa_mesa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LYRA = 'Lyra da Runa'
const GRADE = 50
/** Espera de tela comum (o pedido cruzar a Mesa e o registro pintar). */
const ESPERA = 10_000
/** A grade "Onde cai" da mira vai `alcance + 1` casas para cada lado de quem usa (`EscolhaDoPonto.tsx`): a Runa tem alcance 6. */
const LADO_DA_GRADE = 7
/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Lyra na 2,5 e o Bastião na 10,5: a Runa cai na 5,5, entre os dois, longe de todo mundo (fica no chão).
    tokens: [token('tok-lyra', lyraDaRuna.ficha.id, LYRA, 2, 5, '#3cff00'), token('tok-bastiao', bastiao.ficha.id, 'Bastião', 10, 5, '#c0392b')],
  }
}

/** A Lyra numa equipe do mestre: o Bastião, sem equipe, é o outro lado. */
const EQUIPE_DA_LYRA = { id: 'equipe_lyra', nome: 'Lado da Lyra', cor: '#336699', membros: [lyraDaRuna.ficha.id] }

function disco(): Record<string, string> {
  const personagens = [{ ...lyraDaRuna.ficha, tipo: 'npc' }, { ...bastiao.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_runa_mesa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA, equipes: [EQUIPE_DA_LYRA] }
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

test('pela Mesa da batalha, o mestre põe a Runa Explosiva da Lyra num ponto pelo menu no mapa, e ela fica no chão', async ({ page: mestre }) => {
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

  await vezDe(mestre, LYRA)
  await mesaDaBatalha.getByRole('radio', { name: /^Runa Explosiva/ }).check()
  // A Mesa não marca o ponto (decisão 27 (a)): manda para o menu do mapa, onde a mira tem a grade "Onde cai".
  await expect(mesaDaBatalha.locator('.mb-lancar__porque')).toHaveText('Marca a área no mapa: use o menu do mapa.')
  await mesaDaBatalha.getByRole('button', { name: 'Usar pelo menu no mapa' }).click()

  await mestre.getByRole('list', { name: `Ações de ${LYRA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await mestre.getByRole('button', { name: /^Runa Explosiva/ }).first().click()
  const grade = mestre.getByRole('grid', { name: 'Casas em volta de quem usa' })
  await grade.getByRole('row').nth(LADO_DA_GRADE).getByRole('gridcell').nth(LADO_DA_GRADE + 3).click()
  await expect(mestre.getByText('Centro a 3 casas de quem usa.'), 'a grade "Onde cai" deveria marcar o ponto a 3 casas da Lyra').toBeVisible()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L8-12-mesa-manda-a-runa-para-o-menu-no-mapa-1280.png` })
  await mestre.getByRole('button', { name: /Enter/ }).click()

  // A Runa fica no chão, sem tirar dano de ninguém (só quem pisa toma).
  await expect.poll(async () => (await mestre.locator('body').textContent()) ?? '', { timeout: ESPERA }).toMatch(/Runa Explosiva: armadilha raio 1 \(50 de dano\) por 3 rodadas/)
})
