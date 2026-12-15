import { test, expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Agua, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * JORNADA DA COMPORTA SÓ POR GESTO (volta 2 do conselho, 14/12/2026). Nenhuma ação passa pela store: o mestre
 * clica com o direito na comporta e escolhe no menu; a jogadora arrasta a ficha dela. A store do mestre só é LIDA
 * para conferir. O mapa é o de quem já tinha a comporta antes do "Corta a água": a comporta sem o campo, aberta.
 * Volta 4 (14/12/2026): abrir com a ficha no leito seco a EMPURRA para a margem mais perto, e o Ctrl+Z a devolve.
 * Só roda com PROVA_COMPORTA=1. Fotos em `docs/design/comporta/app/` (6 a 9, 12 a 14, 16 a 18).
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/comporta/app'
const AVENTURA = 'TESTE-CLAUDE Comporta Gesto'
const ID_CENA = 'scene_comporta_gesto'
const CHAVE_DO_MAPA = 'map_comporta_gesto'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const CODIGO = 'GESTO1'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const LARGURA = 20 * GRADE
const ALTURA = 12 * GRADE
const TELA = { width: 1280, height: 800 }
const RIO_X = 550
const COMPORTA_Y = 300
const LINHA = 425
const ANTES = { x: 425, y: LINHA }
const NO_LEITO = { x: RIO_X, y: LINHA }
/** A troca leva 3 s: espera ela acabar e o recorte chegar. */
const DEPOIS_DA_TROCA_MS = 4_000

type Ponto = { x: number; y: number }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: ANTES.x, y: ANTES.y, size: 1, image: null, color: '#3cff00' }
  const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, pontos: [{ x: RIO_X, y: 20 }, { x: RIO_X, y: ALTURA - 20 }] }
  // A comporta de antes: sem "Corta a água" no arquivo.
  const comporta: Prop = { id: 'comporta', src: '', x: RIO_X, y: COMPORTA_Y, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    aguas: [rio],
    props: [comporta],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_comporta_gesto', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Lê (só lê) a store do mestre: a comporta e a ficha. */
async function oMestreVe(mestre: Page): Promise<{ versao: string | null; corta: boolean; lara: Ponto | null }> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const map = mapas.useMapStore.getState().map
    const c = map.props.find((p) => p.id === 'comporta')
    const t = map.tokens.find((k) => k.id === 'tok-lara')
    // A 1ª versão (fechada) fica sem o campo no arquivo.
    return { versao: c === undefined ? null : c.mobiliaVersao === 'aberta' ? 'aberta' : 'fechada', corta: c?.cortaAgua !== undefined && c.cortaAgua.desligado !== true, lara: t === undefined ? null : { x: t.x, y: t.y } }
  })
}

/** O ponto do mundo na tela do mestre (px da página). */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  return mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
}

async function naTelaDela(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error('o canvas da jogadora não publica a câmera')
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

/** O mestre escolhe a comporta com um clique e abre o menu com o direito; escolhe o item. */
async function peloMenu(mestre: Page, item: 'Fechar comporta' | 'Abrir comporta', foto?: string): Promise<void> {
  const alvo = await naTelaDoMestre(mestre, { x: RIO_X, y: COMPORTA_Y })
  await mestre.mouse.click(alvo.x, alvo.y)
  await mestre.mouse.click(alvo.x, alvo.y, { button: 'right' })
  if (foto !== undefined) {
    await expect(mestre.getByRole('menuitem', { name: item })).toBeVisible()
    // A foto espera o menu parar: a entrada dele (opacidade e escala) acaba antes do clique da câmera.
    const menu = mestre.getByRole('menu').first()
    await menu.evaluate(async (el) => {
      const animacoes = [el, ...(el.parentElement === null ? [] : [el.parentElement])].flatMap((alvo) => alvo.getAnimations({ subtree: true }))
      await Promise.all(animacoes.map(async (a) => a.finished))
    })
    await expect.poll(() => menu.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    await mestre.screenshot({ path: foto, clip: { x: Math.max(0, alvo.x - 60), y: Math.max(0, alvo.y - 40), width: 420, height: 420 } })
  }
  await mestre.getByRole('menuitem', { name: item }).click()
}

/** A jogadora arrasta a ficha dela de `de` até `para`, em passos. */
async function arrastar(jogadora: Page, de: Ponto, para: Ponto): Promise<void> {
  const a = await naTelaDela(jogadora, de)
  const b = await naTelaDela(jogadora, para)
  await jogadora.mouse.move(a.x, a.y)
  await jogadora.mouse.down()
  for (let i = 1; i <= 12; i += 1) await jogadora.mouse.move(a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12)
  await jogadora.mouse.up()
}

/** O canvas do mestre mostra água (azul) no ponto do mundo? Lê os pixels da tela, como o olho vê. */
async function aguaNoMestre(mestre: Page, p: Ponto): Promise<boolean> {
  return azulNaTela(mestre, await naTelaDoMestre(mestre, p))
}

/** A tela de quem olha está azul (água) em volta do ponto da página? */
async function azulNaTela(pagina: Page, c: Ponto): Promise<boolean> {
  const png = await pagina.screenshot({ clip: { x: c.x - 4, y: c.y - 4, width: 8, height: 8 } })
  const { r, b } = await pagina.evaluate(async (dados) => {
    const img = new Image()
    img.src = `data:image/png;base64,${dados}`
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, cv.width, cv.height).data
    let r = 0
    let b = 0
    for (let i = 0; i < px.length; i += 4) {
      r += px[i]
      b += px[i + 2]
    }
    return { r, b }
  }, png.toString('base64'))
  return b > r
}

/**
 * A ficha da Lara (o disco verde `#3cff00`) está no ponto do mundo, na tela de quem olha? Conta os pixels bem verdes
 * no quadrado de 12 px em volta do ponto, como o olho vê (a letra no meio do disco não engana a conta).
 */
async function laraNaTela(pagina: Page, ondeNaTela: Ponto): Promise<boolean> {
  const LADO = 12
  const png = await pagina.screenshot({ clip: { x: ondeNaTela.x - LADO / 2, y: ondeNaTela.y - LADO / 2, width: LADO, height: LADO } })
  const verdes = await pagina.evaluate(async (dados) => {
    const img = new Image()
    img.src = `data:image/png;base64,${dados}`
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, cv.width, cv.height).data
    let n = 0
    for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 170 && px[i + 1] > px[i] + 70 && px[i + 1] > px[i + 2] + 70) n += 1
    return n
  }, png.toString('base64'))
  return verdes >= (LADO * LADO) / 4
}

/** Põe duas fotos lado a lado, com o nome embaixo de cada uma, e grava em `caminho`. */
async function ladoALado(pagina: Page, fotos: { titulo: string; png: Awaited<ReturnType<Page['screenshot']>> }[], caminho: string): Promise<void> {
  await pagina.evaluate(async (fotos) => {
    const imgs = await Promise.all(fotos.map(async (f) => {
      const i = new Image()
      i.src = `data:image/png;base64,${f.dados}`
      await i.decode()
      return i
    }))
    const G = 12
    const ALTURA_DA_FOTO = 400
    const larguras = imgs.map((i) => Math.round((i.width * ALTURA_DA_FOTO) / i.height))
    const cv = document.createElement('canvas')
    cv.width = larguras.reduce((s, l) => s + l + G, G)
    cv.height = G + ALTURA_DA_FOTO + 30
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    let x = G
    imgs.forEach((img, i) => {
      ctx.drawImage(img, x, G, larguras[i], ALTURA_DA_FOTO)
      ctx.fillStyle = '#eceae4'
      ctx.font = '600 14px Segoe UI, sans-serif'
      ctx.fillText(fotos[i].titulo, x, G + ALTURA_DA_FOTO + 20)
      x += larguras[i] + G
    })
    const caixa = document.createElement('div')
    caixa.id = 'lado-a-lado'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, fotos.map((f) => ({ titulo: f.titulo, dados: f.png.toString('base64') })))
  await pagina.locator('#lado-a-lado').screenshot({ path: caminho })
  await pagina.evaluate(() => document.getElementById('lado-a-lado')?.remove())
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('ficha da comporta antiga: um controle só de abrir e fechar, e o rio seca', async ({ page: mestre }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_000)
  const leito = { x: RIO_X, y: 500 }
  expect(await aguaNoMestre(mestre, leito), 'antes: o rio corre embaixo da comporta').toBe(true)

  // O mestre escolhe a comporta com um clique: a ficha dela abre. Fecha no primeiro "Fechada" que vê (o de cima).
  const alvo = await naTelaDoMestre(mestre, { x: RIO_X, y: COMPORTA_Y })
  await mestre.mouse.click(alvo.x, alvo.y)
  const fechada = mestre.getByRole('radio', { name: 'Fechada', exact: true })
  await expect(fechada.first()).toBeVisible()
  await fechada.first().click()
  await expect.poll(async () => (await oMestreVe(mestre)).versao).toBe('fechada')
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  expect((await oMestreVe(mestre)).corta, 'a comporta antiga fechada pela ficha passa a cortar a água').toBe(true)
  expect(await aguaNoMestre(mestre, leito), 'depois: o leito embaixo da comporta secou').toBe(false)
  // Um controle só para o mesmo estado: nenhum outro "Fechada | Aberta" na ficha.
  await expect(fechada).toHaveCount(1)
  await fechada.scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/14-ficha-um-controle-so.png`, clip: { x: 0, y: 0, width: 340, height: 800 } })

  // Fechada com o "Corta a água" desligado: a ficha avisa que a água passa (volta 4), e o rio corre de novo.
  const aviso = mestre.getByText('Fechada, mas a água passa', { exact: false })
  await expect(aviso).toHaveCount(0)
  await mestre.getByRole('checkbox', { name: 'Corta a água' }).click()
  await expect(aviso).toBeVisible()
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  expect(await aguaNoMestre(mestre, leito), 'fechada sem cortar: a água volta ao leito').toBe(true)
  await aviso.scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/17-ficha-fechada-mas-a-agua-passa.png`, clip: { x: 0, y: 0, width: 340, height: 800 } })
})

test('jornada da comporta por gesto: fecha, a jogadora para no leito seco, abrir a empurra para a margem e o Ctrl+Z a devolve', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_000)

  // O mestre fecha pelo menu do clique direito.
  await peloMenu(mestre, 'Fechar comporta', `${PASTA_DA_PROVA}/11-menu-do-clique-direito.png`)
  await expect.poll(async () => (await oMestreVe(mestre)).versao).toBe('fechada')
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  // O rio de antes tem de cortar também: o "Corta a água" liga junto, no mesmo passo.
  expect((await oMestreVe(mestre)).corta, 'a comporta que já existia corta a água ao fechar pelo menu').toBe(true)

  // A jogadora entra no leito seco e para no meio dele.
  await arrastar(jogadora, ANTES, NO_LEITO)
  await expect.poll(async () => (await oMestreVe(mestre)).lara?.x ?? 0, { timeout: 8_000, message: 'a ficha dela anda até o meio do leito seco' }).toBeGreaterThan(RIO_X - GRADE)
  await mestre.waitForTimeout(800)
  const noLeito = (await oMestreVe(mestre)).lara
  if (noLeito === null) throw new Error('a ficha dela sumiu do mapa do mestre')
  expect(Math.abs(noLeito.x - RIO_X), 'a ficha dela para dentro da largura do rio (o leito seco)').toBeLessThan(GRADE)
  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/6-mestre-ficha-no-leito.png`, clip: tela })
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/7-jogadora-ficha-no-leito.png` })

  // Com ela parada no leito, o mestre abre pelo menu: a água volta e EMPURRA a ficha para a margem mais perto
  // (decisão do dono de 14/12/2026 23:03). A foto do menu, com a comporta fechada, mostra o "Abrir comporta".
  await peloMenu(mestre, 'Abrir comporta', `${PASTA_DA_PROVA}/16-menu-com-a-comporta-fechada.png`)
  // A FICHA ESPERA A ÁGUA (conselho da comporta aprovada, 14/12/2026): na tela dela, a água já voltou logo abaixo da
  // comporta e a Lara ainda está no leito; ela só desliza para a margem quando a frente chega a ela (~1 s depois).
  const logoAbaixo = await naTelaDela(jogadora, { x: RIO_X, y: COMPORTA_Y + GRADE })
  await expect.poll(async () => azulNaTela(jogadora, logoAbaixo), { timeout: 3_000, intervals: [30], message: 'na tela dela, a água começa a voltar logo abaixo da comporta' }).toBe(true)
  const esperando = await jogadora.screenshot()
  expect(await laraNaTela(jogadora, await naTelaDela(jogadora, noLeito)), 'na tela dela, a Lara espera a água no leito').toBe(true)
  await ladoALado(jogadora, [{ titulo: `Tela da ${BIA} logo depois de abrir: a água já passou da comporta e a Lara ainda espera no leito`, png: esperando }], `${PASTA_DA_PROVA}/19-jogadora-a-ficha-espera-a-agua.png`)
  await expect.poll(async () => (await oMestreVe(mestre)).versao).toBe('aberta')
  // Meia largura do rio (1 casa) mais meia casa da ficha, do meio do rio.
  await expect.poll(async () => Math.abs(((await oMestreVe(mestre)).lara?.x ?? RIO_X) - RIO_X), { message: 'a água que volta põe a ficha dela fora do rio' }).toBeGreaterThanOrEqual(GRADE + GRADE / 2)
  const naMargem = (await oMestreVe(mestre)).lara
  if (naMargem === null) throw new Error('a ficha dela sumiu do mapa do mestre')
  expect(naMargem.y, 'o empurrão é de lado, pela normal do rio em pé').toBe(noLeito.y)
  // Do lado em que ela estava; no meio exato do rio, o lado que olha para o meio do mapa.
  const ladoEsperado = noLeito.x === RIO_X ? Math.sign(LARGURA / 2 - RIO_X) : Math.sign(noLeito.x - RIO_X)
  expect(Math.sign(naMargem.x - RIO_X), 'a margem mais perto: do lado em que ela estava').toBe(ladoEsperado)
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  await expect.poll(async () => laraNaTela(jogadora, await naTelaDela(jogadora, naMargem)), { message: 'na tela dela, a Lara na margem' }).toBe(true)
  expect(await azulNaTela(jogadora, await naTelaDela(jogadora, { x: RIO_X, y: 500 })), 'na tela dela, o rio cheio de novo').toBe(true)
  // A legenda diz o que a foto mostra (conselho da comporta aprovada, 14/12/2026): a foto 18 saía sem nenhuma.
  await ladoALado(jogadora, [{ titulo: `Tela da ${BIA} depois que o mestre abriu: o rio cheio de novo e a água pôs a Lara na margem`, png: await jogadora.screenshot() }], `${PASTA_DA_PROVA}/18-jogadora-depois-de-abrir.png`)
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/8-mestre-abriu-pelo-menu.png`, clip: tela })

  // Ctrl+Z logo depois de abrir pelo menu (sem Esc nem clique): volta a fechada, e a ficha dela ao ponto da foto 6.
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => (await oMestreVe(mestre)).versao, { message: 'o Ctrl+Z desfaz o abrir' }).toBe('fechada')
  expect((await oMestreVe(mestre)).lara, 'no mestre, o Ctrl+Z devolve a Lara ao ponto exato do leito').toEqual(noLeito)
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  await expect.poll(async () => laraNaTela(jogadora, await naTelaDela(jogadora, noLeito)), { message: 'na tela dela, a Lara de volta ao leito' }).toBe(true)
  expect(await laraNaTela(jogadora, await naTelaDela(jogadora, naMargem)), 'na tela dela, nada da Lara na margem').toBe(false)
  expect(await laraNaTela(mestre, await naTelaDoMestre(mestre, noLeito)), 'na tela do mestre, a Lara no leito').toBe(true)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/9-jogadora-depois-do-ctrl-z.png` })
  // Os dois no mesmo estado: a comporta fechada de novo e o leito seco no mestre e na jogadora.
  expect(await aguaNoMestre(mestre, { x: RIO_X, y: 500 }), 'o Ctrl+Z seca o leito de novo no mestre').toBe(false)
  const doMestre = await mestre.screenshot({ clip: tela })
  const dela = await jogadora.screenshot()
  await ladoALado(mestre, [{ titulo: 'Mestre: abriu pelo menu e, em seguida, Ctrl+Z', png: doMestre }, { titulo: `${BIA}, no mesmo instante`, png: dela }], `${PASTA_DA_PROVA}/13-lado-a-lado-depois-do-ctrl-z.png`)

  // A jogadora clica com o DIREITO na comporta: nenhum item de abrir nem fechar, e a comporta fica como estava.
  const antesDoClique = (await oMestreVe(mestre)).lara
  const naComporta = await naTelaDela(jogadora, { x: RIO_X, y: COMPORTA_Y })
  await jogadora.mouse.click(naComporta.x, naComporta.y, { button: 'right' })
  await jogadora.waitForTimeout(300)
  const fotoDoClique = await jogadora.screenshot()
  await mestre.waitForTimeout(500)
  const depoisDoClique = (await oMestreVe(mestre)).lara
  // A legenda diz o que a foto mostra: o clique direito dela anda com a ficha (gesto da tela dela, pedido à parte).
  const andou = antesDoClique !== null && depoisDoClique !== null && (antesDoClique.x !== depoisDoClique.x || antesDoClique.y !== depoisDoClique.y)
  const legenda = andou ? 'O clique direito da jogadora só fez a ficha andar; não apareceu Abrir nem Fechar' : 'O clique direito da jogadora não abriu Abrir nem Fechar'
  await ladoALado(jogadora, [{ titulo: legenda, png: fotoDoClique }], `${PASTA_DA_PROVA}/12-jogadora-clica-na-comporta.png`)
  await expect(jogadora.getByText(/(Abrir|Fechar) comporta/)).toHaveCount(0)
  await expect(jogadora.getByRole('radio', { name: /^(Aberta|Fechada)$/ })).toHaveCount(0)
  await mestre.waitForTimeout(500)
  expect((await oMestreVe(mestre)).versao, 'o clique dela não mexe na comporta').toBe('fechada')
})
