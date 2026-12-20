// LIGAR UMA ALAVANCA A UM EVENTO (automação dos acionáveis, fatia d1; plano
// docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md, seção 4 e o aceite da d1): só com cliques. Do mapa sem nada
// selecionado até a ficha dizer "Ao puxar: fechar a Grande Comporta" bastam NO MÁXIMO 4 cliques: a alavanca, "Ligar a
// um evento", a comporta no mapa e a frase pronta "Fechar a Grande Comporta". A contagem mora aqui dentro (`clicar`).
// Depois: o verbo troca com 1 clique e o Ctrl+Z devolve num passo. A ficha só liga: a comporta não mexe (o "Acionar
// agora" é da fatia e).
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nenhum setState nem store
// escrita: a store só é LIDA no fim, para conferir o que foi gravado na alavanca.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-ligar-alavanca.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
// Print: LAB_PRINTS=<pasta> grava a ficha com a frase pronta.
import { resolve } from 'node:path'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Agua, MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Ligar alavanca'
const ID_CENA = 'scene_ligar_alavanca'
const CHAVE_DO_MAPA = 'map_ligar_alavanca'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 20 * GRADE
const ALTURA = 12 * GRADE
const PRINTS = process.env.LAB_PRINTS ?? ''
/** O teto do aceite (plano, seção 5: "Por que no máximo 4 cliques"). */
const CLIQUES_MAXIMOS = 4

type Ponto = { x: number; y: number }

const ALAVANCA: Ponto = { x: 12 * GRADE + GRADE / 2, y: 6 * GRADE }
const COMPORTA: Ponto = { x: 16 * GRADE, y: 4 * GRADE }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  const canal: Agua = { id: 'canal', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, nome: 'Canal do coletor', pontos: [{ x: COMPORTA.x, y: 20 }, { x: COMPORTA.x, y: ALTURA - 20 }] }
  const comporta: Prop = { id: 'grande-comporta', src: '', x: COMPORTA.x, y: COMPORTA.y, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta', playerLabel: 'Grande Comporta' }
  const alavanca: Prop = { id: 'alavanca-da-roda', src: '', x: ALAVANCA.x, y: ALAVANCA.y, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'alavancaDeParede' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    aguas: [canal],
    props: [comporta, alavanca],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_ligar_alavanca', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** O ponto do mundo na tela do mestre, conferido: o clique cai no canvas do editor, não num livro por cima dele. */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const tela = await mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('.lb-editor__canvas canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do editor (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Lê (só lê) a store do mestre: a ligação gravada na alavanca e a versão da comporta. */
async function oMestreVe(mestre: Page): Promise<{ efeitos: { tipo: string; alvo: string; valor: string; ligado: boolean }[]; comporta: string | undefined }> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const map = mapas.useMapStore.getState().map
    const alavanca = map.props.find((p) => p.id === 'alavanca-da-roda')
    const efeitos = (alavanca?.automacao?.efeitos ?? []).map((e) => ({ tipo: e.tipo, alvo: e.alvo, valor: String(e.valor), ligado: e.ligado }))
    return { efeitos, comporta: map.props.find((p) => p.id === 'grande-comporta')?.mobiliaVersao }
  })
}

test('ligar a alavanca à Grande Comporta: no máximo 4 cliques até a frase pronta', async ({ page: mestre }) => {
  test.setTimeout(120_000)
  mestre.setDefaultTimeout(15_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'LIGA01')
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)

  // A contagem do aceite: todo clique do mestre passa por aqui.
  let cliques = 0
  const clicarNoMapa = async (p: Ponto) => {
    const t = await naTelaDoMestre(mestre, p)
    await mestre.mouse.click(t.x, t.y)
    cliques += 1
  }
  const clicar = async (alvo: Locator) => {
    await alvo.click()
    cliques += 1
  }

  // Nada selecionado: nenhuma ficha de acionável aberta.
  const ligar = mestre.getByRole('button', { name: 'Ligar a um evento' })
  await expect(ligar).toHaveCount(0)

  // 1. A alavanca no mapa: a ficha dela abre, com "Ao acionar".
  await clicarNoMapa(ALAVANCA)
  await expect(ligar).toBeVisible()

  // 2. "Ligar a um evento": o mapa pede o alvo.
  await clicar(ligar)
  await expect(mestre.getByRole('status').filter({ hasText: 'Clique no que esta alavanca mexe' })).toBeVisible()

  // 3. A comporta no próprio mapa: o menu de frases prontas abre junto dela, a mais provável primeiro (ela está aberta).
  await clicarNoMapa(COMPORTA)
  const menu = mestre.getByRole('menu', { name: /Grande Comporta/ })
  await expect(menu).toBeVisible()
  const primeira = menu.getByRole('menuitem').first()
  await expect(primeira).toHaveText('Fechar a Grande Comporta')
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'ligar-alavanca-menu.png') })

  // 4. A frase pronta.
  await clicar(primeira)
  const frase = mestre.getByText('Ao puxar: fechar a Grande Comporta. Puxar de novo: abre.', { exact: true })
  await expect(frase).toBeVisible()
  expect(cliques, 'cliques do mapa vazio até a frase pronta').toBeLessThanOrEqual(CLIQUES_MAXIMOS)
  await expect(menu).toHaveCount(0)

  // Gravado na alavanca, sem mexer na comporta (aplicar é da fatia e).
  const depois = await oMestreVe(mestre)
  expect(depois.efeitos).toEqual([{ tipo: 'comporta', alvo: 'grande-comporta', valor: 'fechar', ligado: true }])
  expect(depois.comporta, 'ligar não aplica o efeito').toBe('aberta')
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'ligar-alavanca-ficha.png'), clip: { x: 0, y: 0, width: 420, height: 800 } })

  // O verbo troca com 1 clique, e o Ctrl+Z devolve num passo.
  await mestre.getByRole('button', { name: /^Fechar,/ }).click()
  await expect(mestre.getByText('Ao puxar: abrir a Grande Comporta. Puxar de novo: fecha.', { exact: true })).toBeVisible()
  await mestre.keyboard.press('Control+z')
  await expect(frase).toBeVisible()
})
