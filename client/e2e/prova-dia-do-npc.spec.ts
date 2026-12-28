// O DIA DE CADA UM (rotina de NPC, R2): a jornada do mestre SÓ POR CLIQUES, sem setState.
//   1. Abre a ficha do NPC (Selecionar + clique nele), abre o cartão "Anda e vigia", escolhe "O dia dele" e clica "Passar para o dia dele".
//   2. Escolhe "Guarda": o NPC sai andando a ronda.
//   3. Na aba Grupo, troca o Período para "Noite": a pergunta diz quantos mudam; "Já estar lá" o põe no lugar de vigia,
//      e ele fica lá.
// A posição é LIDA do mapa do mestre (só leitura, nunca escrita). A régua da tela sai da FOTO, como nas outras jornadas.
//
// COMO RODAR (Vite numa porta própria, sem HMR):
//   LAB_PORTA=1488 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/prova-dia-do-npc.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Dia do NPC'
const ID_CENA = 'scene_dia_do_npc'
const CHAVE_DO_MAPA = 'map_dia_do_npc'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ESPERA = 10_000
const GRID = 50
/** O guarda (verde) nasce no meio do pátio; o marco (vermelho) fica parado à esquerda, para a régua da foto. */
const GUARDA = { x: 525, y: 225 }
const MARCO = { x: 75, y: 425 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRID)
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda da vila', ...GUARDA, size: 1, image: null, color: '#3cff00' }
  const marco: Token = { id: 'tok-marco', characterId: null, name: 'Marco', ...MARCO, size: 1, image: null, color: '#ff0000' }
  const patio: Region = {
    id: 'sala-patio',
    points: [
      { x: 0, y: 0 },
      { x: 800, y: 0 },
      { x: 800, y: 500 },
      { x: 0, y: 500 },
    ],
    tag: '',
    fillColor: '#2b2b2b',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Pátio' },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 800, h: 500 }, op: 'add', modifiers: {} }],
    walls: [parede('n', 0, 0, 800, 0), parede('s', 0, 500, 800, 500), parede('o', 0, 0, 0, 500), parede('l', 800, 0, 800, 500)],
    regions: [patio],
    tokens: [guarda, marco],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_dia_do_npc', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

interface Ponto {
  x: number
  y: number
}

/** A régua do mapa do mestre pela FOTO: o centro do verde do guarda e o do vermelho do marco. */
async function medirRegua(mestre: Page): Promise<{ ox: number; oy: number; escala: number }> {
  const foto = (await mestre.screenshot()).toString('base64')
  const centros = await mestre.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const ctx = tela.getContext('2d')
    if (ctx === null) return null
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, tela.width, tela.height).data
    const LIMITE_X = 940
    let gx = 0, gy = 0, gn = 0, rx = 0, ry = 0, rn = 0
    for (let y = 0; y < tela.height; y++) for (let x = 0; x < LIMITE_X; x++) {
      const i = (y * tela.width + x) * 4
      if (Math.abs(px[i] - 60) < 30 && px[i + 1] > 225 && px[i + 2] < 40) { gx += x; gy += y; gn++ }
      if (px[i] > 235 && px[i + 1] < 20 && px[i + 2] < 20) { rx += x; ry += y; rn++ }
    }
    return gn === 0 || rn === 0 ? null : { verdeX: gx / gn, verdeY: gy / gn, vermelhoX: rx / rn, vermelhoY: ry / rn }
  }, foto)
  if (centros === null) throw new Error('régua: a foto do mestre não tem o verde do guarda e o vermelho do marco')
  const escala = (centros.verdeX - centros.vermelhoX) / (GUARDA.x - MARCO.x)
  return { ox: centros.verdeX - GUARDA.x * escala, oy: centros.verdeY - GUARDA.y * escala, escala }
}

/** Onde o guarda está no mapa do mestre, e o lugar de vigia da Noite que o palpite deu (só leitura). */
async function lerGuarda(mestre: Page): Promise<{ x: number; y: number; jeito: string | null; vigia: Ponto | null }> {
  return mestre.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const t = useMapStore.getState().map.tokens.find((k) => k.id === 'tok-guarda')
    if (t === undefined) return { x: Number.NaN, y: Number.NaN, jeito: null, vigia: null }
    const noite = t.vida?.dia?.noite.onde
    return { x: t.x, y: t.y, jeito: t.vida?.jeito ?? null, vigia: noite !== undefined && noite.t === 'ponto' ? { x: noite.x, y: noite.y } : null }
  })
}

const distancia = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y)

test('o mestre passa o NPC para o dia dele, escolhe Guarda, ele anda; na Noite, "Já estar lá" o põe de vigia', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'DIANPC', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')
  const regua = await medirRegua(mestre)

  // 1. A ficha do NPC: clique nele, cartão "Anda e vigia", a linha "O dia dele", "Passar para o dia dele".
  await mestre.mouse.click(regua.ox + GUARDA.x * regua.escala, regua.oy + GUARDA.y * regua.escala)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('button', { name: /^Anda e vigia/ }).click()
  await livro.getByRole('radio', { name: /^O dia dele/ }).click()
  await livro.getByRole('button', { name: 'Passar para o dia dele' }).click()

  // 2. "Guarda": o jeito entra no mapa e ele sai andando a ronda.
  const jeito = livro.getByRole('radiogroup', { name: 'Jeito' })
  await jeito.getByRole('radio', { name: 'Guarda' }).click()
  await expect(jeito.getByRole('radio', { name: 'Guarda' })).toHaveAttribute('aria-checked', 'true')
  await expect(livro.getByText(/^Ronda em \d pontos$/).first(), 'o dia do guarda deveria mostrar a ronda de dia').toBeVisible()
  const comJeito = await lerGuarda(mestre)
  expect(comJeito.jeito).toBe('guarda')
  const vigia = comJeito.vigia
  if (vigia === null) throw new Error('o palpite do guarda deveria dar um lugar de vigia à Noite')
  await expect
    .poll(async () => distancia(await lerGuarda(mestre), vigia), { message: 'de Dia, o guarda deveria sair do lugar de vigia andando a ronda', timeout: ESPERA })
    .toBeGreaterThan(GRID)

  // 3. Aba Grupo, Período "Noite": a pergunta; "Já estar lá" o põe de vigia, e ele fica.
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: 'Noite' }).click()
  await expect(mestre.getByText('Noite: 1 vai mudar de lugar.')).toBeVisible({ timeout: ESPERA })
  await mestre.getByRole('button', { name: 'Já estar lá' }).click()
  await expect(mestre.getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: 'Noite' })).toHaveAttribute('aria-checked', 'true')
  await expect.poll(async () => distancia(await lerGuarda(mestre), vigia), { message: 'na Noite, "Já estar lá" deveria pôr o guarda de vigia', timeout: ESPERA }).toBeLessThan(1)
  await mestre.waitForTimeout(2_000)
  expect(distancia(await lerGuarda(mestre), vigia), 'de vigia, ele fica no lugar').toBeLessThan(1)
})
