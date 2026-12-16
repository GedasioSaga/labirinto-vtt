// CANHÃO QUE ATIRA (ideia 18; protótipo aprovado em docs/design/imersao/canhao/): só com cliques. O mestre seleciona o
// morteiro no mapa, liga "Canhão que atira" na ficha do objeto, aperta "Pegar o canhão", leva o mouse até perto da Lara e
// clica: a bala voa, cai, e a carta do tiro aparece para ele decidir o dano. A Bia, pela LAN de mentira, vê a mesma
// queda na tela dela (o palco do canhão conta o tiro desenhado).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto. Antes de clicar no mapa, o ponto é conferido com `document.elementFromPoint`.
//
// COMO RODAR: o vite numa porta própria, sem HMR:
//   LAB_PORTA=1477 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/canhao-jornada.spec.ts --workers=1
// Com LAB_PRINTS=<pasta>, guarda as duas folhas do conselho: o protótipo ao lado do programa e a folha de contato do tiro.
import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CANH01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Canhao que atira'
const ID_CENA = 'scene_canhao'
const CHAVE_DO_MAPA = 'map_canhao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** O morteiro (2 x 2 casas) com a boca para a direita; a mira a 7 casas da boca (o morteiro vai de 6 a 14) e a Lara 1,5 casa adiante. */
const CANHAO = { x: 3 * GRADE, y: 5 * GRADE }
const LARA = { x: 12 * GRADE + GRADE / 2, y: 5 * GRADE }
const ALVO = { x: 11 * GRADE, y: 5 * GRADE }
const PRINTS = process.env.LAB_PRINTS ?? ''
/** Rodado de client/ (o playwright.config mora lá). */
const PROTOTIPO = `${process.cwd()}/../docs/design/imersao/canhao`
type Png = Awaited<ReturnType<Page['screenshot']>>

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 18, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00', health: { current: 100, max: 100 } } as Token
  const morteiro = { id: 'p-morteiro', src: '', ...CANHAO, width: 2 * GRADE, height: 2 * GRADE, rotation: 0, linkedMapPath: null, mobilia: 'morteiroDeCerco' } as Prop
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 9 * GRADE, cy: 5 * GRADE, w: 18 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }], props: [morteiro], tokens: [lara] }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_canhao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mundo na tela do mestre, pela câmera que o canvas do editor publica (`data-camera`: x, y, escala). */
async function naTelaDoMestre(mestre: Page, p: { x: number; y: number }): Promise<{ x: number; y: number; escala: number }> {
  const canvas = mestre.locator('.lb-editor__canvas canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  return { x: caixa.x + x + p.x * escala, y: caixa.y + y + p.y * escala, escala }
}

async function caiNoMapa(mestre: Page, p: { x: number; y: number }): Promise<boolean> {
  return mestre.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') != null, [p.x, p.y] as const)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Canhão que atira: o mestre pega o morteiro, mira e atira, a carta pede o dano e a Bia vê a bala cair, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })

  // 1) O mestre seleciona o morteiro e liga "Canhão que atira" na ficha do objeto.
  await pickTool(mestre, 'Selecionar')
  const noCanhao = await naTelaDoMestre(mestre, CANHAO)
  expect(await caiNoMapa(mestre, noCanhao), 'o clique no morteiro deveria cair no mapa').toBe(true)
  const recorte = (p: { x: number; y: number }, casas: number) => ({ x: p.x - (casas * GRADE * noCanhao.escala) / 2, y: p.y - (casas * GRADE * noCanhao.escala) / 2, width: casas * GRADE * noCanhao.escala, height: casas * GRADE * noCanhao.escala })
  const deCima = PRINTS === '' ? null : await mestre.screenshot({ clip: recorte(noCanhao, 3) })
  await mestre.mouse.click(noCanhao.x, noCanhao.y)
  const atira = mestre.getByRole('checkbox', { name: 'Canhão que atira' })
  await expect(atira, 'a ficha do morteiro deveria ter "Canhão que atira"').toBeVisible({ timeout: ESPERA })
  await atira.check()
  await mestre.getByRole('radio', { name: /^Morteiro/ }).click()

  // 2) Pega o canhão e leva o mouse até perto da Lara: a mira entra girando e firma.
  await mestre.getByRole('button', { name: 'Pegar o canhão' }).click()
  await expect(mestre.getByRole('status').filter({ hasText: 'Largar' })).toBeVisible({ timeout: ESPERA })
  const noAlvo = await naTelaDoMestre(mestre, ALVO)
  expect(await caiNoMapa(mestre, noAlvo), 'a mira deveria estar sobre o mapa, não sobre o livro').toBe(true)
  await mestre.mouse.move(noAlvo.x, noAlvo.y, { steps: 12 })
  await mestre.waitForTimeout(2500)
  const meio = { x: (noCanhao.x + noAlvo.x) / 2, y: (noCanhao.y + noAlvo.y) / 2 }
  const casasDoQuadro = 12
  const mira = PRINTS === '' ? null : await mestre.screenshot({ clip: recorte(meio, casasDoQuadro) })

  // 3) O clique atira: a bala cai no mestre e na Bia, e a carta do tiro pede a decisão do dano.
  const quadros: Array<{ t: number; png: Png }> = []
  const largada = Date.now()
  await mestre.mouse.click(noAlvo.x, noAlvo.y)
  if (PRINTS !== '') {
    while (quadros.length < 14) {
      const t = Date.now() - largada
      quadros.push({ t, png: await mestre.screenshot({ clip: recorte(meio, casasDoQuadro) }) })
      await mestre.waitForTimeout(Math.max(0, 140 - (Date.now() - largada - t)))
    }
  }
  await expect(mestre.locator('canvas.lb-canhao-palco'), 'o mestre deveria ver a bala cair').toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
  await expect(jogadora.locator('canvas.lb-canhao-palco'), 'a Bia deveria ver a bala cair perto dela').toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
  await expect(mestre.getByText('Seu tiro', { exact: false }).first(), 'a carta do tiro deveria aparecer ao mestre').toBeVisible({ timeout: ESPERA })
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/canhao-04-a-bia-ve-a-queda-1280.png` })

  if (PRINTS !== '' && deCima !== null && mira !== null) {
    const img = (png: Png, tipo = 'png') => `data:image/${tipo};base64,${png.toString('base64')}`
    const doPrototipo = (nome: string, tipo: string) => img(readFileSync(`${PROTOTIPO}/${nome}`), tipo)
    const folha = await browser.newPage({ viewport: { width: 1200, height: 900 } })
    const linha = (rotulo: string, a: string, b: string) => `<tr><th>${rotulo}</th><td><img src="${a}"></td><td><img src="${b}"></td></tr>`
    await folha.setContent(`<style>body{margin:0;padding:16px;background:#141418;color:#eceae4;font:14px system-ui}table{border-collapse:collapse}th,td{padding:6px;border:1px solid #333;vertical-align:middle}td img{width:420px;height:300px;object-fit:contain;background:#000}</style>
      <table><tr><th></th><th>Protótipo aprovado</th><th>No programa (15/12/2026)</th></tr>
      ${linha('Canhão de cima', doPrototipo('arte/morteiro.webp', 'webp'), img(deCima))}
      ${linha('Mira', doPrototipo('fotos/1-abertura-1280.png', 'png'), img(mira))}
      ${linha('Queda', doPrototipo('fotos/folha-de-contato.jpg', 'jpeg'), img(quadros[Math.min(6, quadros.length - 1)].png))}</table>`)
    await folha.screenshot({ path: `${PRINTS}/canhao-lado-a-lado.png`, fullPage: true })
    await folha.setContent(`<style>body{margin:0;padding:12px;background:#141418;color:#eceae4;font:13px system-ui}div{display:grid;grid-template-columns:repeat(4,280px);gap:8px}figure{margin:0}img{width:280px;height:280px;object-fit:cover;display:block}figcaption{text-align:center;padding:2px;font-variant-numeric:tabular-nums}</style>
      <div>${quadros.map((q) => `<figure><img src="${img(q.png)}"><figcaption>${(q.t / 1000).toFixed(2)} s</figcaption></figure>`).join('')}</div>`)
    await folha.screenshot({ path: `${PRINTS}/canhao-folha-de-contato.png`, fullPage: true })
    await folha.close()
  }
})
