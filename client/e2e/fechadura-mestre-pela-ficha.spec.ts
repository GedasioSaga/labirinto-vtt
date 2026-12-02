// O MESTRE TENTA ABRIR PELA FICHA ENCOSTADA (decisão do dono, 01/12/2026: "Minigame com a ficha"; docs/design/fechaduras/PLANO.md).
// Relato: "não consigo testar o puzzle na porta: quando eu aperto a porta abre e dá para ver através dela". No app do
// mestre, a porta trancada com fechadura não abre direto pelo gesto do mapa: a ficha encostada joga o minigame, e a
// tentativa é de verdade (acertou, destranca e abre).
//
// SÓ CLIQUES: o mestre arrasta a ficha até a porta, dá dois cliques na porta, joga o Lock pick (segura e solta no
// estalo) e lê o estado da porta na ficha dela. A régua da tela sai da FOTO (o centro do verde da ficha e do vermelho
// do marco), como as réguas de pixel das outras jornadas; nenhum setState.
//
// COMO RODAR (Vite numa porta própria, sem HMR, no Edge da máquina):
//   LAB_PORTA=1475 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-mestre-pela-ficha.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Fechadura do mestre'
const ID_CENA = 'scene_fech_mestre'
const CHAVE_DO_MAPA = 'map_fech_mestre'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
/** A porta: uma casa da parede do meio. */
const PORTA = { x: 400, y: 225 }
/** A ficha nasce longe da porta e o marco vermelho mais longe ainda, do outro lado (a régua da foto). */
const LONGE = { x: 525, y: 225 }
const ENCOSTADA = { x: 425, y: 225 }
const MARCO = { x: 125, y: 225 }
const AVISO_DE_ENCOSTAR = 'Encoste uma ficha na porta para tentar abrir.'
/** O aviso ainda na tela: a torrada dispensada fica uns ms saindo (`.gr-sai`, inerte) antes de deixar o DOM. */
const avisoNaTela = (mestre: Page): Locator => mestre.getByText(AVISO_DE_ENCOSTAR).and(mestre.locator(':not(.gr-sai *)'))

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: 400, y1, x2: 400, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, 50)
  const vincent: Token = { id: 'tok-v', characterId: 'p-v', name: 'Vincent G.', ...LONGE, size: 1, image: null, color: '#3cff00' }
  const marco: Token = { id: 'tok-m', characterId: null, name: 'Marco', ...MARCO, size: 1, image: null, color: '#ff0000' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 780, h: 480 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 200, null),
      parede('w-porta', 200, 250, { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'lockpick', dificuldade: 'facil', quebra: false } }),
      parede('w-baixo', 250, 500, null),
    ],
    tokens: [vincent, marco],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: 'p-v',
      tipo: 'jogador',
      nome: 'Vincent G.',
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      mochila: [{ id: 'vaga_lockpick', itemId: 'item_lock_pick', nome: 'Lock pick', quantidade: 1 }],
    },
  ]
  const aventura = { version: 1, id: 'adv_fech_mestre', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface Regua {
  ox: number
  oy: number
  escala: number
}

/** A régua do mapa do mestre pela FOTO: o centro do verde da ficha e o do vermelho do marco (só no meio da tela, fora das colunas). */
async function medirRegua(mestre: Page): Promise<Regua> {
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
    let gx = 0, gy = 0, gn = 0
    for (let y = 0; y < tela.height; y++) for (let x = 0; x < LIMITE_X; x++) {
      const i = (y * tela.width + x) * 4
      if (Math.abs(px[i] - 60) < 30 && px[i + 1] > 225 && px[i + 2] < 40) { gx += x; gy += y; gn++ }
    }
    if (gn === 0) return null
    const verdeX = gx / gn
    // O vermelho da porta trancada fica a ~125 px de mundo da ficha; o marco, a 400: só o que está bem à esquerda conta.
    let rx = 0, rn = 0
    for (let y = 0; y < tela.height; y++) for (let x = 0; x < verdeX - 300; x++) {
      const i = (y * tela.width + x) * 4
      if (px[i] > 235 && px[i + 1] < 20 && px[i + 2] < 20) { rx += x; rn++ }
    }
    return rn === 0 ? null : { verdeX, verdeY: gy / gn, vermelhoX: rx / rn }
  }, foto)
  if (centros === null) throw new Error('régua: a foto do mestre não tem o verde da ficha e o vermelho do marco')
  const escala = (centros.verdeX - centros.vermelhoX) / (LONGE.x - MARCO.x)
  return { ox: centros.verdeX - LONGE.x * escala, oy: centros.verdeY - LONGE.y * escala, escala }
}

const naTela = (r: Regua, p: { x: number; y: number }) => ({ x: r.ox + p.x * r.escala, y: r.oy + p.y * r.escala })

async function arrastar(mestre: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move(para.x, para.y, { steps: 12 })
  await mestre.waitForTimeout(150)
  await mestre.mouse.up()
}

/** Lock pick: segura, solta no estalo ("Solte!"); se as folgas acabarem, "Tentar de novo" (a quebra está desligada). */
async function abrirComOLockPick(mestre: Page, moldura: Locator): Promise<void> {
  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  const deNovo = moldura.getByRole('button', { name: 'Tentar de novo' })
  await expect(segure, 'a tela do lock pick deveria ter o botão de segurar').toBeVisible({ timeout: ESPERA })
  for (let toque = 0; toque < 30 && !(await abriu.isVisible()); toque++) {
    if (await deNovo.isVisible()) {
      await deNovo.click()
      continue
    }
    if (!(await segure.isVisible())) {
      await segure.or(abriu).or(deNovo).first().waitFor({ state: 'visible', timeout: ESPERA })
      continue
    }
    await segure.hover()
    await mestre.mouse.down()
    await solte.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
    await mestre.mouse.up()
  }
  await abriu.waitFor({ state: 'visible', timeout: ESPERA })
}

test('o mestre encosta a ficha, dá dois cliques na porta trancada com fechadura, joga e a porta abre', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'FECHM1', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')
  const regua = await medirRegua(mestre)
  const porta = naTela(regua, PORTA)

  // Sem ficha encostada, os dois cliques dizem o que fazer e a porta não abre.
  await mestre.mouse.dblclick(porta.x, porta.y)
  await expect(mestre.getByText(AVISO_DE_ENCOSTAR).first(), 'sem ficha encostada, a tela deveria dizer o que fazer').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByRole('dialog', { name: /^Porta trancada/ })).toBeHidden()

  // Encosta o Vincent na porta e dá dois cliques nela: o minigame abre, jogado por ele.
  await arrastar(mestre, naTela(regua, LONGE), naTela(regua, ENCOSTADA))
  await mestre.mouse.dblclick(porta.x, porta.y)
  const moldura = mestre.getByRole('dialog', { name: /^Porta trancada/ })
  await expect(moldura, 'dois cliques na porta trancada com fechadura, com a ficha encostada, deveriam abrir o minigame').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Vincent G.')
  await expect(moldura).toContainText('Lock pick · Fácil')
  // O aviso de antes (02/12/2026): com o minigame aberto, "Encoste uma ficha..." não fica por cima da moldura.
  // Leitura única, sem esperar: o aviso some sozinho em 4 s, e esperar por ele esconderia o defeito.
  expect(await avisoNaTela(mestre).count(), 'com o minigame aberto, o aviso de encostar a ficha deveria sair').toBe(0)
  if (PRINTS !== '') await mestre.screenshot({ path: `${PRINTS}/mestre-1-minigame-pela-ficha-1280.png` })

  await abrirComOLockPick(mestre, moldura)
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  if (PRINTS !== '') await mestre.screenshot({ path: `${PRINTS}/mestre-2-a-porta-abriu-1280.png` })
  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  expect(await avisoNaTela(mestre).count(), 'fechar o minigame não deveria trazer o aviso de volta').toBe(0)

  // A tentativa foi de verdade: na ficha da porta, ela está aberta e destrancada.
  await mestre.mouse.click(porta.x, porta.y)
  await expect(mestre.getByRole('radiogroup', { name: 'Estado', exact: true }).getByRole('radio', { name: 'Aberta' })).toHaveAttribute('aria-checked', 'true', { timeout: ESPERA })
  await expect(mestre.getByRole('checkbox', { name: 'Trancada', exact: true })).not.toBeChecked()
})
