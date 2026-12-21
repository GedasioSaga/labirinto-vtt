// O RALO QUE SUGA O GÁS (21/12/2026; plano docs/planos/ralo-que-suga/PLANO.md, R4): só com cliques. O mapa já vem
// com uma fileira de 8 casas de gás, o ralo de masmorra no meio dela (alcance 1) e uma válvula.
// (1) A ficha do ralo: "Sugar agora" tira as 3 casas em volta dele do desenho do editor (`data-gas` 8 → 5) e "Parar"
//     as devolve.
// (2) A válvula: "Ligar a um evento", o ralo no mapa, a frase pronta "Sugar o gás com...", "Acionar agora" (5) e o
//     Ctrl+Z (8).
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nenhum setState nem
// store escrita: o `data-gas` é o que o editor DESENHOU.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-ralo.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { comPincelada } from '../src/regras/gas'
import type { MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Ralo que suga'
const ID_CENA = 'scene_ralo_que_suga'
const CHAVE_DO_MAPA = 'map_ralo_que_suga'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LINHA_DO_GAS = 4
/** As 8 casas pintadas (colunas 2 a 9) e as que sobram com o ralo da coluna 5 sugando (alcance 1: 4, 5 e 6 saem). */
const CASAS_PINTADAS = '8'
const CASAS_COM_O_RALO = '5'

type Ponto = { x: number; y: number }

const centroDaCasa = (coluna: number, linha: number): Ponto => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
const RALO = centroDaCasa(5, LINHA_DO_GAS)
const VALVULA = centroDaCasa(12, 8)

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const largura = COLUNAS * GRADE
  const altura = LINHAS * GRADE
  const casas = Array.from({ length: 8 }, (_, i) => [i + 2, LINHA_DO_GAS] as const)
  const gas = comPincelada(undefined, { casas, modo: 'pincel', cor: '#6fa452', piso: 0 }, { casa: GRADE, largura, altura }, () => 'gas-da-jornada')
  if (gas === null || gas === undefined) throw new Error('a pincelada da jornada não pintou')
  const ralo: Prop = { id: 'ralo', src: '', ...RALO, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'raloDeMasmorra', ralo: { ligado: true, alcance: 1, gas: 'todos', paraNaParede: true } }
  const valvula: Prop = { id: 'valvula', src: '', ...VALVULA, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'manivelaDeValvula' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, largura, 0), parede('w-l', largura, 0, largura, altura), parede('w-s', largura, altura, 0, altura), parede('w-o', 0, altura, 0, 0)],
    gas,
    props: [ralo, valvula],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_ralo_que_suga', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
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

test('o ralo suga o gás pela ficha e pela válvula, e o gás volta', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  // A 1ª carga do vite frio passa dos 15 s com a máquina ocupada; depois dela, 15 s por passo.
  mestre.setDefaultTimeout(90_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'RALO01')
  mestre.setDefaultTimeout(15_000)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)
  const clicarNoMapa = async (p: Ponto) => {
    const t = await naTelaDoMestre(mestre, p)
    await mestre.mouse.click(t.x, t.y)
  }
  const desenhado = mestre.locator('[data-gas]')
  await expect(desenhado, 'o editor desenha as 8 casas pintadas').toHaveAttribute('data-gas', CASAS_PINTADAS)

  // (1) A ficha do ralo.
  await clicarNoMapa(RALO)
  const sugar = mestre.getByRole('button', { name: 'Sugar agora' })
  await expect(sugar).toBeVisible()
  await sugar.click()
  await expect(desenhado, '"Sugar agora" tira as casas em volta do ralo').toHaveAttribute('data-gas', CASAS_COM_O_RALO)
  await mestre.getByRole('button', { name: 'Parar' }).click()
  await expect(desenhado, '"Parar" devolve o gás').toHaveAttribute('data-gas', CASAS_PINTADAS)

  // (2) A válvula ligada ao ralo pelo próprio mapa.
  await clicarNoMapa(VALVULA)
  await mestre.getByRole('button', { name: 'Ligar a um evento' }).click()
  await clicarNoMapa(RALO)
  const primeira = mestre.getByRole('menu').getByRole('menuitem').first()
  await expect(primeira).toHaveText(/^Sugar o gás com /)
  await primeira.click()
  await expect(mestre.getByText(/^Ao girar: sugar o gás com .+\. Girar de novo: para de sugar\.$/)).toBeVisible()
  await mestre.getByRole('button', { name: 'Acionar agora' }).click()
  await expect(desenhado, 'a válvula liga o ralo').toHaveAttribute('data-gas', CASAS_COM_O_RALO)
  await mestre.keyboard.press('Control+z')
  await expect(desenhado, 'o Ctrl+Z desfaz o "Acionar agora"').toHaveAttribute('data-gas', CASAS_PINTADAS)
})
