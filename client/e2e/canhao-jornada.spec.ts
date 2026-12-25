// CANHÃO QUE ATIRA (ideia 18; protótipo aprovado em docs/design/imersao/canhao/): só com cliques. O mestre seleciona o
// morteiro no mapa, liga "Canhão que atira" na ficha do objeto, aperta "Pegar o canhão", leva o mouse até perto da Lara e
// clica: a bala voa, cai, e a carta do tiro aparece para ele decidir o dano. A Bia, pela LAN de mentira, vê a mesma
// queda na tela dela (o palco do canhão conta o tiro desenhado). No 2º teste, o canhão inimigo atira do escuro, atrás da
// parede (o mapa de `hostSession.canhaoNoEscuro.test.ts`): a Ana vê só o pedaço da faixa na luz dela, com a frase de
// correr, e nunca a boca do canhão.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto. Antes de clicar no mapa, o ponto é conferido com `document.elementFromPoint`.
//
// COMO RODAR: o vite numa porta própria, sem HMR:
//   LAB_PORTA=1477 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/canhao-jornada.spec.ts --workers=1
// Com LAB_PRINTS=<pasta>, guarda as folhas do conselho: o lado a lado, a folha de contato do tiro, a folha da mira, a
// tela da jogadora, a jogadora no escuro e a carta antes e depois de "Não vale". Com LAB_ANTES=1, o canhão de cima vai
// para `canhao-de-cima-antes.png` (rode assim com o desenho antigo do móvel, para o lado a lado ter o antes).
import { readFileSync } from 'node:fs'
import { test, expect, type Browser, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const ANA = 'Ana'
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
const CANHAO = { x: 2 * GRADE, y: 5 * GRADE }
const LARA = { x: 11 * GRADE + GRADE / 2, y: 5 * GRADE }
/** A mira vai em cima da Lara: a cruz tem de terminar sobre ela (volta 3 do conselho). */
const ALVO = LARA
/**
 * No escuro: a parede em x = 15 casas, o canhão inimigo atrás dela (boca para a esquerda) e a Lara no claro. O canhão tem
 * "Para na parede" desligada: aqui a parede só faz o escuro, e a bala tem de chegar ao lado da Lara.
 */
const PAREDE_X = 15 * GRADE
const CANHAO_INIMIGO = { x: 25 * GRADE, y: 5 * GRADE }
const LARA_NO_CLARO = { x: 3 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2 }
const ALVO_NO_ESCURO = { x: 6 * GRADE, y: 5 * GRADE }
/** Os quadros da folha da mira saem de 150 em 150 ms; os do tiro, de 140 em 140. */
const PASSO_DA_MIRA_MS = 150
/** O quadro da linha "Queda" do lado a lado: o primeiro depois da bala cair (o voo do morteiro a 8,6 casas é ~1,21 s). */
const DEPOIS_DA_QUEDA_MS = 1350
const PRINTS = process.env.LAB_PRINTS ?? ''
const ANTES = process.env.LAB_ANTES === '1'
/** Rodado de client/ (o playwright.config mora lá). */
const PROTOTIPO = `${process.cwd()}/../docs/design/imersao/canhao`
type Png = Awaited<ReturnType<Page['screenshot']>>
type Quadro = { t: number; png: Png; nota?: string }
type Caixa = { x: number; y: number; width: number; height: number }

const lara = (onde: { x: number; y: number }): Token =>
  ({ id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...onde, size: 1, image: null, color: '#3cff00', health: { current: 100, max: 100 } }) as Token
const chao = (casas: number) => [{ id: 'chao', shape: { kind: 'rect' as const, cx: (casas / 2) * GRADE, cy: 5 * GRADE, w: casas * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add' as const, modifiers: {} }]

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 18, 10, GRADE)
  const morteiro = { id: 'p-morteiro', src: '', ...CANHAO, width: 2 * GRADE, height: 2 * GRADE, rotation: 0, linkedMapPath: null, mobilia: 'morteiroDeCerco' } as Prop
  return { ...base, floor: chao(18), props: [morteiro], tokens: [lara(LARA)] } as MapData
}

function mapaNoEscuro(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 30, 10, GRADE)
  const canhao = { id: 'p-canhao-inimigo', src: '', ...CANHAO_INIMIGO, width: 3 * GRADE, height: 1.5 * GRADE, rotation: 180, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'inimigo', quem: 'mestre', alcance: 22, paraNaParede: false } } as Prop
  const parede: Wall = { id: 'w-meio', x1: PAREDE_X, y1: 0, x2: PAREDE_X, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null }
  return { ...base, floor: chao(30), walls: [parede], props: [canhao], tokens: [lara(LARA_NO_CLARO)] } as MapData
}

function disco(m: MapData): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_canhao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(m),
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

/** Um ponto da tela, na beira visível do mapa, a mais de `casas` da boca; sem nenhum, a câmera afasta (Ctrl+roda) e tenta de novo. */
async function pontoAlemDoAlcance(mestre: Page, boca: { x: number; y: number }, casas: number): Promise<{ x: number; y: number }> {
  const canvas = mestre.locator('.lb-editor__canvas canvas[data-camera]').first()
  for (let volta = 0; volta < 6; volta++) {
    const [cx, cy, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
    const caixa = await canvas.boundingBox()
    if (caixa === null || cx === undefined || cy === undefined || escala === undefined) throw new Error('o mapa não está na tela')
    // A ficha do objeto cobre a direita do canvas: de cada linha, vale o ponto mais à direita que ainda cai no mapa.
    const beira = 24
    // Primeiro a linha 6 casas abaixo da boca: a mira para mais baixo e a pílula da recusa cabe em cima dela.
    const linhas = [caixa.y + cy + (boca.y + 6 * GRADE) * escala, caixa.y + cy + boca.y * escala, caixa.y + caixa.height - beira, caixa.y + beira * 4]
    for (const y of linhas) {
      for (let x = caixa.x + caixa.width - beira; x > caixa.x + beira; x -= 32) {
        if (!(await caiNoMapa(mestre, { x, y }))) continue
        const noMundo = { x: (x - caixa.x - cx) / escala, y: (y - caixa.y - cy) / escala }
        if (Math.hypot(noMundo.x - boca.x, noMundo.y - boca.y) / GRADE > casas) return { x, y }
        break
      }
    }
    await afastarACamera(mestre, { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 })
  }
  throw new Error('nenhum ponto além do alcance cai no mapa')
}

/** Afasta a câmera do editor um degrau, com Ctrl+roda sobre o mapa (o gesto de zoom do mestre). */
async function afastarACamera(mestre: Page, sobre: { x: number; y: number }): Promise<void> {
  await mestre.mouse.move(sobre.x, sobre.y)
  await mestre.keyboard.down('Control')
  await mestre.mouse.wheel(0, 240)
  await mestre.keyboard.up('Control')
  await mestre.waitForTimeout(250)
}

/** O arquivo, se houver (o "antes" do canhão de cima só existe depois da rodada com LAB_ANTES=1). */
function lerSeHouver(caminho: string): Png | null {
  try {
    return readFileSync(caminho)
  } catch {
    return null
  }
}

const img = (png: Png, tipo = 'png') => `data:image/${tipo};base64,${png.toString('base64')}`

/** Uma folha de quadros com o tempo (e a nota) embaixo de cada um. */
async function folha(browser: Browser, quadros: readonly Quadro[], colunas: number, largura: number, caminho: string): Promise<void> {
  const pagina = await browser.newPage({ viewport: { width: colunas * (largura + 8) + 24, height: 600 } })
  await pagina.setContent(`<style>body{margin:0;padding:12px;background:#141418;color:#eceae4;font:13px system-ui}div{display:grid;grid-template-columns:repeat(${colunas},${largura}px);gap:8px}figure{margin:0}img{width:${largura}px;height:auto;display:block}figcaption{text-align:center;padding:2px;font-variant-numeric:tabular-nums}</style>
    <div>${quadros.map((q) => `<figure><img src="${img(q.png)}"><figcaption>${(q.t / 1000).toFixed(2).replace('.', ',')} s${q.nota === undefined ? '' : ` · ${q.nota}`}</figcaption></figure>`).join('')}</div>`)
  await pagina.screenshot({ path: caminho, fullPage: true })
  await pagina.close()
}

/** A caixa que pega as duas (para a barra do canhão entrar no recorte da mira). */
function juntas(a: Caixa, b: Caixa): Caixa {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Canhão que atira: o mestre pega o morteiro, mira e atira, a carta pede o dano e a Bia vê a bala cair, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(mapa()), aventura: AVENTURA, codigo: 'CANH01', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })

  // 1) O mestre seleciona o morteiro e liga "Canhão que atira" na ficha do objeto. O canhão de cima sai antes do clique,
  // sem seleção nem alças, em pixel de tela (escala 1 do print).
  await pickTool(mestre, 'Selecionar')
  const noCanhao = await naTelaDoMestre(mestre, CANHAO)
  expect(await caiNoMapa(mestre, noCanhao), 'o clique no morteiro deveria cair no mapa').toBe(true)
  const casa = GRADE * noCanhao.escala
  const recorte = (p: { x: number; y: number }, casas: number, k = casa) => ({ x: p.x - (casas * k) / 2, y: p.y - (casas * k) / 2, width: casas * k, height: casas * k })
  if (PRINTS !== '') await mestre.screenshot({ clip: recorte(noCanhao, 3), path: `${PRINTS}/canhao-de-cima-${ANTES ? 'antes' : 'agora'}.png` })
  await mestre.mouse.click(noCanhao.x, noCanhao.y)
  const atira = mestre.getByRole('checkbox', { name: 'Canhão que atira' })
  await expect(atira, 'a ficha do morteiro deveria ter "Canhão que atira"').toBeVisible({ timeout: ESPERA })
  await atira.check()
  await mestre.getByRole('radio', { name: /^Morteiro/ }).click()

  // 2) Pega o canhão: a mira entra girando, vem até perto da Lara e firma. A folha da mira tira um quadro a cada 150 ms,
  // com a barra do canhão no recorte, e termina com o mouse além das 14 casas: "Longe demais".
  await mestre.getByRole('button', { name: 'Pegar o canhão' }).click()
  const largadaDaMira = Date.now()
  const barra = mestre.getByRole('group').filter({ hasText: 'Largar' })
  await expect(barra).toBeVisible({ timeout: ESPERA })
  const noAlvo = await naTelaDoMestre(mestre, ALVO)
  expect(await caiNoMapa(mestre, noAlvo), 'a mira deveria estar sobre o mapa, não sobre o livro').toBe(true)
  const deOnde = await naTelaDoMestre(mestre, { x: 14 * GRADE, y: 3 * GRADE })
  await mestre.mouse.move(deOnde.x, deOnde.y)
  const caixaDaBarra = await barra.boundingBox()
  const caixaDoEditor = await mestre.locator('.lb-editor__canvas').boundingBox()
  if (caixaDaBarra === null || caixaDoEditor === null) throw new Error('a barra do canhão não está na tela')
  // Da beira de cima do mapa (a barra) até embaixo do alvo, do canhão até depois da barra e do alvo.
  const recorteDaMira = juntas({ ...caixaDaBarra, y: caixaDoEditor.y }, juntas(recorte(noCanhao, 3), recorte(noAlvo, 4)))
  const quadrosDaMira: Quadro[] = []
  // Até o anel parar de mudar: a mira chega na Lara perto de 0,9 s e o morteiro firma em 1,2 s parado (~2,1 s); os
  // últimos quadros, iguais, provam que parou.
  const PASSOS_DA_MIRA = 19
  for (let i = 0; i < PASSOS_DA_MIRA; i++) {
    const t = Date.now() - largadaDaMira
    if (PRINTS !== '') quadrosDaMira.push({ t, png: await mestre.screenshot({ clip: recorteDaMira }) })
    // Um quadro parado (a entrada girando), quatro levando o mouse até o alvo, o resto parado (a mira firma).
    if (i >= 1 && i <= 4) {
      await mestre.mouse.move(deOnde.x + ((noAlvo.x - deOnde.x) * i) / 4, deOnde.y + ((noAlvo.y - deOnde.y) * i) / 4, { steps: 3 })
    }
    await mestre.waitForTimeout(Math.max(0, PASSO_DA_MIRA_MS - (Date.now() - largadaDaMira - t)))
  }
  const alvoAgora = await naTelaDoMestre(mestre, ALVO)
  const canhaoAgora = await naTelaDoMestre(mestre, CANHAO)
  expect(await caiNoMapa(mestre, alvoAgora), 'o tiro deveria cair no mapa').toBe(true)
  await mestre.mouse.move(alvoAgora.x, alvoAgora.y, { steps: 12 })
  await mestre.waitForTimeout(2500)
  const meio = { x: (canhaoAgora.x + alvoAgora.x) / 2, y: (canhaoAgora.y + alvoAgora.y) / 2 }
  const casasDoQuadro = 14
  const quadroDoTiro = recorte(meio, casasDoQuadro, GRADE * canhaoAgora.escala)
  const mira = PRINTS === '' ? null : await mestre.screenshot({ clip: quadroDoTiro })

  // 3) O clique atira: a bala cai no mestre e na Bia, e a carta do tiro pede a decisão do dano.
  const quadros: Quadro[] = []
  const largada = Date.now()
  await mestre.mouse.click(alvoAgora.x, alvoAgora.y)
  if (PRINTS !== '') {
    while (quadros.length < 14) {
      const t = Date.now() - largada
      quadros.push({ t, png: await mestre.screenshot({ clip: quadroDoTiro }) })
      await mestre.waitForTimeout(Math.max(0, 140 - (Date.now() - largada - t)))
    }
  }
  await expect(mestre.locator('canvas.lb-canhao-palco'), 'o mestre deveria ver a bala cair').toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
  await expect(jogadora.locator('canvas.lb-canhao-palco'), 'a Bia deveria ver a bala cair perto dela').toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
  const carta = mestre.locator('.lb-canhao-carta').first()
  await expect(carta.getByText('Seu tiro', { exact: false }), 'a carta do tiro deveria aparecer ao mestre').toBeVisible({ timeout: ESPERA })
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/canhao-04-a-lara-ve-a-queda-1280.png` })

  // 4) "Não vale": a carta fica com "Não valeu." e sem "Desfazer o tiro".
  if (PRINTS !== '') await carta.screenshot({ path: `${PRINTS}/canhao-06-carta-antes-de-nao-vale.png` })
  await carta.getByRole('button', { name: 'Não vale' }).click()
  await expect(carta.getByText('Não valeu.')).toBeVisible()
  await expect(carta.getByRole('button', { name: 'Desfazer o tiro' })).toHaveCount(0)
  if (PRINTS !== '') await carta.screenshot({ path: `${PRINTS}/canhao-07-carta-depois-de-nao-vale.png` })

  // 5) Por último, o mouse além das 14 casas da boca (a boca fica a 0,95 casa do meio do morteiro, mais a folga de 0,3):
  // a mira, de volta depois da queda, para na beira e recusa. O ponto é a beira visível do mapa, conferida pelo
  // `elementFromPoint`; se não houver, a câmera afasta (por isso fica no fim, depois das fotos do tiro).
  const longe = await pontoAlemDoAlcance(mestre, { x: CANHAO.x + 0.95 * GRADE, y: CANHAO.y }, 14.6)
  await mestre.mouse.move(longe.x, longe.y, { steps: 6 })
  await mestre.waitForTimeout(1400)
  if (PRINTS !== '') {
    const t = Date.now() - largadaDaMira
    quadrosDaMira.push({ t, png: await mestre.screenshot({ clip: juntas(recorteDaMira, recorte(longe, 3)) }), nota: 'mouse além de 14 casas' })
  }

  if (PRINTS !== '' && mira !== null) {
    const doPrototipo = (nome: string, tipo: string) => img(readFileSync(`${PROTOTIPO}/${nome}`), tipo)
    const antes = `${PRINTS}/canhao-de-cima-antes.png`
    const agora = `${PRINTS}/canhao-de-cima-agora.png`
    const pagina = await browser.newPage({ viewport: { width: 1320, height: 900 } })
    const linha = (rotulo: string, celulas: string[]) => `<tr><th>${rotulo}</th>${celulas.map((c) => `<td>${c}</td>`).join('')}</tr>`
    const foto = (src: string, classe = '') => `<img class="${classe}" src="${src}">`
    const deCima = (caminho: string, legenda: string) => {
      const png = lerSeHouver(caminho)
      return png === null ? '<p>sem o print</p>' : `${foto(img(png), 'um')}<p>${legenda}</p>`
    }
    await pagina.setContent(`<style>body{margin:0;padding:16px;background:#141418;color:#eceae4;font:14px system-ui}table{border-collapse:collapse}th,td{padding:6px;border:1px solid #333;vertical-align:middle;text-align:center}td img{width:400px;height:290px;object-fit:contain;background:#000}td img.um{width:auto;height:auto;background:none}p{margin:4px 0 0;color:#a9a6a0;font-size:12px}</style>
      <table><tr><th></th><th>Protótipo aprovado</th><th>Programa, antes (b22c6e890)</th><th>Programa, agora (15/12/2026)</th></tr>
      ${linha('Canhão de cima', [foto(doPrototipo('arte/morteiro.webp', 'webp')), deCima(antes, `3 casas, câmera ${noCanhao.escala.toFixed(2)}, sem seleção`), deCima(agora, `3 casas, câmera ${noCanhao.escala.toFixed(2)}, sem seleção`)])}
      ${linha('Mira', [foto(doPrototipo('fotos/1-abertura-1280.png', 'png')), '', foto(img(mira))])}
      ${linha('Queda', [foto(doPrototipo('fotos/folha-de-contato.jpg', 'jpeg')), '', foto(img((quadros.find((q) => q.t >= DEPOIS_DA_QUEDA_MS) ?? quadros[quadros.length - 1]).png))])}</table>`)
    await pagina.screenshot({ path: `${PRINTS}/canhao-lado-a-lado.png`, fullPage: true })
    await pagina.close()
    await folha(browser, quadros, 4, 280, `${PRINTS}/canhao-folha-de-contato.png`)
    await folha(browser, quadrosDaMira, 4, 330, `${PRINTS}/canhao-folha-da-mira.png`)
  }
})

test('Canhão inimigo no escuro: a Ana vê só o pedaço da faixa na luz dela, com "Vai cair aqui. Corra!", e nunca a boca', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(mapaNoEscuro()), aventura: AVENTURA, codigo: 'CANH02', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: ANA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(ANA)
  await mestreAtribui(mestre, ANA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })

  // O mestre afasta a câmera até ver o pátio inteiro (30 casas), seleciona o canhão inimigo (já ligado na ficha), pega e
  // mira perto da Lara, do outro lado da parede.
  await pickTool(mestre, 'Selecionar')
  const canvas = mestre.locator('.lb-editor__canvas canvas[data-camera]').first()
  for (let volta = 0; volta < 8; volta++) {
    if ((await caiNoMapa(mestre, await naTelaDoMestre(mestre, CANHAO_INIMIGO))) && (await caiNoMapa(mestre, await naTelaDoMestre(mestre, LARA_NO_CLARO)))) break
    const caixa = await canvas.boundingBox()
    if (caixa === null) throw new Error('o mapa não está na tela')
    await afastarACamera(mestre, { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 })
  }
  const noCanhao = await naTelaDoMestre(mestre, CANHAO_INIMIGO)
  expect(await caiNoMapa(mestre, noCanhao), 'o clique no canhão inimigo deveria cair no mapa').toBe(true)
  await mestre.mouse.click(noCanhao.x, noCanhao.y)
  await mestre.getByRole('button', { name: 'Pegar o canhão' }).click()
  await expect(mestre.getByRole('group').filter({ hasText: 'Largar' })).toBeVisible({ timeout: ESPERA })
  const noAlvo = await naTelaDoMestre(mestre, ALVO_NO_ESCURO)
  expect(await caiNoMapa(mestre, noAlvo), 'a mira deveria estar sobre o mapa').toBe(true)
  await mestre.mouse.move(noAlvo.x, noAlvo.y, { steps: 12 })
  await mestre.waitForTimeout(3500)

  // A Ana afasta a câmera dela (2 cliques em "Afastar"), para a parede caber na tela.
  for (let i = 0; i < 2; i++) await jogadora.getByRole('button', { name: 'Afastar' }).click()
  await jogadora.waitForTimeout(600)
  // O recorte é o pátio pela câmera dela: da beira esquerda até 3 casas além da parede.
  const telaDela = jogadora.locator('canvas[data-camera]').first()
  const [jx, jy, je] = ((await telaDela.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixaDela = await telaDela.boundingBox()
  if (caixaDela === null || jx === undefined || jy === undefined || je === undefined) throw new Error('o mapa da Ana não está na tela')
  const mapaDela = { x: caixaDela.x + jx - GRADE * je, y: caixaDela.y + jy - GRADE * je, width: (PAREDE_X + 4 * GRADE) * je, height: 12 * GRADE * je }

  // O tiro: o mapa da Ana de 150 em 150 ms, da faixa com a frase até a queda.
  const quadros: Quadro[] = []
  const largada = Date.now()
  await mestre.mouse.click(noAlvo.x, noAlvo.y)
  if (PRINTS !== '') {
    while (quadros.length < 6) {
      const t = Date.now() - largada
      quadros.push({ t, png: await jogadora.screenshot({ clip: mapaDela }) })
      await jogadora.waitForTimeout(Math.max(0, PASSO_DA_MIRA_MS - (Date.now() - largada - t)))
    }
  }
  await expect(jogadora.locator('canvas.lb-canhao-palco'), 'a Ana deveria ver a bala cair perto dela').toHaveAttribute('data-tiros-vistos', '1', { timeout: ESPERA })
  if (PRINTS !== '') await folha(browser, quadros, 2, 620, `${PRINTS}/canhao-05-a-ana-no-escuro.png`)
})
