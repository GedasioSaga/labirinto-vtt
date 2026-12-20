// PASSAR PARA A LISTA (20/12/2026; decisão do dono, "faça o recomendado", a opção A do HANDOFF; plano
// docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md, "Mapa antigo"): a alavanca com a ligação antiga ("Muda o
// mundo": Energia para Desligada, Perguntar antes ligado) passa para a lista nova com UM clique. Do mapa sem nada
// selecionado: o clique na alavanca e o clique em "Passar para a lista". "Ao acionar" passa a dizer "Ao puxar: pôr
// Energia em Desligada", a seção antiga diz que passou, e o Ctrl+Z devolve tudo num passo.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nenhum setState nem store
// escrita: a store só é LIDA, para conferir o que foi gravado na alavanca.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-passar-para-a-lista.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
// Print: LAB_PRINTS=<pasta> grava a ficha depois do clique (passar-para-a-lista.png).
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { GatilhoDoMundo, MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

// O nome não pode conter o rótulo do botão: o botão da cena aberta leva o nome da aventura.
const AVENTURA = 'TESTE-CLAUDE Chave geral antiga'
const ID_CENA = 'scene_passar_lista'
const CHAVE_DO_MAPA = 'map_passar_lista'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 20 * GRADE
const ALTURA = 12 * GRADE
const PRINTS = process.env.LAB_PRINTS ?? ''
/** O aceite: a alavanca e o botão. */
const CLIQUES_MAXIMOS = 2
const NAVEGACAO_FRIA_MS = 150_000

type Ponto = { x: number; y: number }

const ALAVANCA: Ponto = { x: 12 * GRADE + GRADE / 2, y: 6 * GRADE }
const ENERGIA = 'estado_energia'
const LIGACAO_ANTIGA: GatilhoDoMundo = { estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'volta' }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  const alavanca: Prop = { id: 'chave-geral', src: '', x: ALAVANCA.x, y: ALAVANCA.y, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'alavancaDeParede', mudaOMundo: LIGACAO_ANTIGA }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    props: [alavanca],
  }
}

function disco(): Record<string, string> {
  const aventura = {
    version: 1,
    id: 'adv_passar_lista',
    name: AVENTURA,
    startSceneId: ID_CENA,
    scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }],
    estados: [{ id: ENERGIA, nome: 'Energia', valores: ['Ligada', 'Desligada'], atual: 'Ligada' }],
  }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** O ponto do mundo na tela do mestre, conferido: o clique cai no canvas do editor, não num livro por cima dele. */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const tela = await mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector<HTMLCanvasElement>('.lb-editor__canvas canvas')
    if (cv === null) throw new Error('o canvas do editor não abriu')
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do editor (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Lê (só lê) a store do mestre: a ligação antiga e a lista gravadas na alavanca, e quantos passos tem o Ctrl+Z. */
async function oMestreVe(mestre: Page): Promise<{ antiga: GatilhoDoMundo | null; efeitos: { tipo: string; alvo: string; valor: string }[]; quem: string | null; passos: number }> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { map, past } = mapas.useMapStore.getState()
    const alavanca = map.props.find((p) => p.id === 'chave-geral')
    const efeitos = (alavanca?.automacao?.efeitos ?? []).map((e) => ({ tipo: e.tipo, alvo: e.alvo, valor: String(e.valor) }))
    return { antiga: alavanca?.mudaOMundo ?? null, efeitos, quem: alavanca?.automacao?.quem ?? null, passos: past.length }
  })
}

test('passar a alavanca antiga para a lista: 2 cliques do mapa vazio, e o Ctrl+Z devolve num passo', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  // O servidor que o próprio config sobe começa frio: a 1ª carga do app inteiro passou de 15 s duas vezes (20/12).
  mestre.setDefaultNavigationTimeout(NAVEGACAO_FRIA_MS)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'PASS01')
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)

  let cliques = 0
  const passar = mestre.getByRole('button', { name: 'Passar para a lista', exact: true })
  await expect(passar, 'nada selecionado, nenhuma ficha aberta').toHaveCount(0)

  // 1. A alavanca no mapa: a ficha abre com "Ao acionar" vazio e a ligação antiga com o botão.
  const t = await naTelaDoMestre(mestre, ALAVANCA)
  await mestre.mouse.click(t.x, t.y)
  cliques += 1
  const vazia = mestre.getByText('Ao puxar: nada ainda.', { exact: true })
  await expect(vazia).toBeVisible()
  await expect(passar).toBeVisible()
  await expect(mestre.getByText('O que o objeto muda hoje vira o primeiro passo de Ao acionar. A seção Muda o mundo fica vazia. Ctrl+Z desfaz.')).toBeVisible()
  const antes = await oMestreVe(mestre)
  expect(antes.antiga).toEqual(LIGACAO_ANTIGA)
  expect(antes.efeitos).toEqual([])

  // 2. "Passar para a lista".
  await passar.click()
  cliques += 1
  const frase = mestre.getByText('Ao puxar: pôr Energia em Desligada. Puxar de novo: volta ao que era.', { exact: true })
  await expect(frase).toBeVisible()
  const passou = mestre.getByRole('status').filter({ hasText: 'Passou para a lista. Veja em Ao acionar.' })
  await expect(passou).toBeVisible()
  await expect(passar, 'a seção antiga ficou vazia: o botão some').toHaveCount(0)
  await expect(mestre.getByLabel('Muda o estado', { exact: true })).toHaveValue('')
  expect(cliques, 'cliques do mapa vazio até a lista').toBeLessThanOrEqual(CLIQUES_MAXIMOS)

  const depois = await oMestreVe(mestre)
  expect(depois.antiga, 'a ligação antiga saiu da alavanca').toBeNull()
  expect(depois.efeitos).toEqual([{ tipo: 'estado', alvo: ENERGIA, valor: 'Desligada' }])
  expect(depois.quem, 'o "Perguntar antes" virou o pedido de aprovação').toBe('aprova')
  expect(depois.passos, 'um passo só do Ctrl+Z').toBe(antes.passos + 1)
  if (PRINTS !== '') {
    await passou.scrollIntoViewIfNeeded()
    await mestre.screenshot({ path: resolve(PRINTS, 'passar-para-a-lista.png'), clip: { x: 0, y: 0, width: 460, height: 800 } })
  }

  // O Ctrl+Z devolve a ligação antiga e esvazia a lista, juntos.
  await mestre.keyboard.press('Control+z')
  await expect(passar).toBeVisible()
  await expect(vazia).toBeVisible()
  await expect(passou).toHaveCount(0)
  const desfeito = await oMestreVe(mestre)
  expect(desfeito.antiga).toEqual(LIGACAO_ANTIGA)
  expect(desfeito.efeitos).toEqual([])
  expect(desfeito.passos).toBe(antes.passos)
})
