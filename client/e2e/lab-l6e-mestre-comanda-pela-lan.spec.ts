// JORNADA SÓ POR CLIQUES DA L6e (g2) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6,
// "Ficou da L6d"): a Bia joga a Rosa pela LAN; a Yume Encantadora do mestre usa o Encantar na Rosa. Na vez da Rosa, a
// tela da Bia diz de quem é a vez e que o mestre comanda até o encanto acabar, e o menu de ações dela não aparece.
// Antes, a faixa dela não dizia nada: a vez parecia de outra ficha qualquer.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora
// é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem
// store direto: clique, tecla e texto.
//
// COMO RODAR (o vite do próprio Playwright, na porta da trilha, no Edge da máquina):
//   LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l6e-mestre-comanda-pela-lan.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { rosa, yumeEncantadora } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ENCAN1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Encanto'
const ID_CENA = 'scene_encanto'
const CHAVE_DO_MAPA = 'map_encanto'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const YUME = 'Yume Encantadora'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-yume', yumeEncantadora.ficha.id, YUME, 8, '#c0392b')],
  }
}

function disco(): Record<string, string> {
  const daBia = { ...rosa.ficha, tipo: 'jogador' }
  const doMestre = { ...yumeEncantadora.ficha, tipo: 'npc' }
  const aventura = { version: 1, id: 'adv_encanto', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [daBia, doMestre], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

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

test('a Yume do mestre encanta a Rosa da Bia: na vez da Rosa, a tela da Bia diz que o mestre comanda', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, ROSA)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  // A Yume encanta a Rosa (o Encantar não erra: ninguém reage).
  await vezDe(mestre, YUME)
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await mesa.getByRole('radio', { name: /Encantar/ }).check()
  await mesa.getByRole('radio', { name: new RegExp(ROSA) }).check()
  await mesa.getByRole('button', { name: /^Lançar Encantar/ }).click()
  await expect(mestre.locator('.bt-carta').filter({ hasText: ROSA }).first(), 'a Rosa deveria ficar Encantada').toContainText(/encantad/i, { timeout: ESPERA })

  // A vez da Rosa: a tela da Bia diz que o mestre comanda, e as ações dela não aparecem.
  await vezDe(mestre, ROSA)
  const estado = jogadora.locator('.bt-faixa__estado')
  await expect(estado, 'a faixa da Bia deveria dizer que o mestre comanda a Rosa encantada').toContainText(`Vez de ${ROSA} · o mestre comanda`, { timeout: ESPERA })
  await expect(jogadora.getByRole('list', { name: `Ações de ${ROSA}` })).toHaveCount(0)
  // A faixa do Encantar passa primeiro (os efeitos cobrem a tela no print).
  await expect(jogadora.locator('.pp-batalha-efeitos[data-pulavel="sim"]')).toHaveCount(0, { timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/L6-05-bia-ve-o-mestre-comandar-a-rosa-1280.png` })
})
