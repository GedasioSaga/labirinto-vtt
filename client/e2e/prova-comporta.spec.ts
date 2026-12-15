import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Abismo, Agua, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PROVA DA COMPORTA QUE CORTA A ÁGUA (pedido de 14/12/2026, `lib/agua/comporta.ts`). Não é jornada nem portão; só
 * roda com PROVA_COMPORTA=1. O mapa: três rios em pé, cada um com uma comporta deitada no meio (aberta), e a Lara
 * entre os dois primeiros. O mestre abre e fecha pelo `trocarComporta` (o mesmo do menu e da ficha; o gesto está na
 * jornada). Volta 3 do conselho (14/12/2026):
 * - o 1º fechamento da sessão, num app do zero: o quadro de 0,1 s sem a caixa de linhas provisória, nenhuma imagem
 *   nova começada e o pico do quadro perto do parado;
 * - a FRENTE DA ÁGUA medida na cena filmada (os pixels do leito a cada 0,1 s), no tempo da ficha (3 s), com o gráfico
 *   em `docs/design/comporta/frente-da-agua.svg`.
 * Saída: `docs/design/comporta/app/` (as fotos do mestre e da jogadora, a folha de contato e o relato com o p95).
 * A cachoeira na tela DA JOGADORA (15/12/2026, o `sNoRio` do rio do recorte): a tela dela filmada ao fechar e abrir,
 * a folha `20-cachoeira-na-jogadora.png` e os pixels da cortina em `relato-cachoeira-na-jogadora.txt`. Ao fechar, a
 * cortina some quando a água passa, como no mestre; o 1º fechar é vigiado (sem a caixa provisória da comporta).
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/comporta/app'
const GRAFICO = '../docs/design/comporta/frente-da-agua.svg'
const AVENTURA = 'TESTE-CLAUDE Comporta'
const ID_CENA = 'scene_comporta'
const CHAVE_DO_MAPA = 'map_comporta'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const CODIGO = 'COMPO1'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const XS = [300, 550, 800]
const MEIO = 300
const COMPORTAS = XS.map((_, i) => `comporta-${i + 1}`)
/** A troca leva 3 s (o padrão da comporta); a foto espera ela acabar e a mensagem chegar. */
const DEPOIS_DA_TROCA_MS = 4_000
const BEIRA_DO_ABISMO = 470
const FIM_DO_TERCEIRO = 500
const PONTA_DO_RIO = ALTURA - 20
/** O leito filmado no rio do meio (px de mundo): logo abaixo da peça da comporta até a ponta do rio (o último ponto). */
const LEITO = { x: XS[1], de: MEIO + 35, ate: PONTA_DO_RIO }
/** A prova da frente: amostra a cada 0,1 s por 3,6 s; a folha, um quadro a cada 0,3 s (12). */
const FILME_MS = 3_600
/**
 * A CACHOEIRA NA TELA DA JOGADORA (15/12/2026, o `sNoRio` do rio do recorte): o trecho da folha (o terceiro rio e o
 * abismo, como na folha do mestre) e a área medida, dentro do abismo logo abaixo da beira, onde a cortina cai.
 */
const TRECHO_DA_QUEDA: Retangulo = [XS[2] - 110, MEIO - 40, 220, ALTURA - MEIO + 40]
const AREA_DA_CORTINA: Retangulo = [XS[2] - 30, BEIRA_DO_ABISMO + 10, 60, 45]
/** Pixel da cortina: claro e azulado (o fundo do abismo é escuro e neutro). Luminância 0-255; azul acima do vermelho. */
const PIXEL_DA_CORTINA = { luz: 70, azul: 8 }
/** Metas escritas antes de medir (% da área com pixel da cortina): com ela, ao menos 15%; sem ela, no máximo 2%. */
const CORTINA_PRESENTE = 15
const CORTINA_AUSENTE = 2
/** A água leva uns 2,3 s da comporta à beira (3 s até a ponta): até 1,2 s ela ainda não chegou ao abismo. */
const ANTES_DA_AGUA_MS = 1_200
/** De 3,6 s em diante a troca acabou (3 s da ficha, 0,35 s da cortina e o fio de mentira). */
const DEPOIS_DA_AGUA_MS = 3_600
/**
 * Fechou: no mestre a cortina some quando a água passa pela beira (~2,4 s, folha 5). Meta escrita antes de medir: na
 * tela dela, a cortina não some antes de 2 s (antes do conserto de 15/12/2026, sumia aos 0,2 s, com o recorte seco).
 */
const SUMIR_NAO_ANTES_MS = 2_000
const FILME_DA_JOGADORA_MS = 4_500

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: 425, y: 225, size: 1, image: null, color: '#3cff00' }
  // O terceiro rio cai num abismo (a cachoeira some com o rio seco e volta ao abrir).
  const aguas: Agua[] = XS.map((x, i) => ({ id: `rio-${i + 1}`, tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, pontos: [{ x, y: 20 }, { x, y: i === 2 ? FIM_DO_TERCEIRO : PONTA_DO_RIO }] }))
  const abismo: Abismo = { id: 'abismo', pontos: [{ x: XS[2] - 100, y: BEIRA_DO_ABISMO }, { x: XS[2] + 100, y: BEIRA_DO_ABISMO }, { x: XS[2] + 100, y: ALTURA - 10 }, { x: XS[2] - 100, y: ALTURA - 10 }] }
  const props: Prop[] = XS.map((x, i) => ({ id: COMPORTAS[i], src: '', x, y: MEIO, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta', cortaAgua: { segundos: 3 } }))
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    aguas,
    abismos: [abismo],
    props,
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_comporta', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** O quadro do canvas fica até o próximo: sem isso o drawImage pega o buffer já limpo (deixa o quadro um nada mais caro). */
async function guardarOQuadro(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Reflect.set(HTMLCanvasElement.prototype, 'getContext', function (this: HTMLCanvasElement, tipo: string, opcoes?: Record<string, unknown>) {
      return Reflect.apply(original, this, [tipo, tipo === 'webgl2' || tipo === 'webgl' ? { ...(opcoes ?? {}), preserveDrawingBuffer: true } : opcoes])
    })
  })
}

/** O canvas do mestre já mostra água (azul) no ponto do mundo? (o shader da água aquece em segundo plano) */
async function aguaNaTela(page: Page, p: { x: number; y: number }): Promise<boolean> {
  return page.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) return false
    const k = cv.width / cv.getBoundingClientRect().width
    const { x, y, scale } = mapas.useMapStore.getState().camera
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (ctx === null) return false
    ctx.drawImage(cv, (p.x * scale + x) * k, (p.y * scale + y) * k, 1, 1, 0, 0, 1, 1)
    const [r, , b] = ctx.getImageData(0, 0, 1, 1).data
    return b > r + 10
  }, p)
}

type Quadro = { url: string; ms: number }
type Amostra = { ms: number; pct: number }
type Retangulo = [number, number, number, number]

/** Grava recortes (retângulo de MUNDO) do canvas do mestre nos instantes `tempos` (ms) depois de trocar a comporta. */
async function gravar(page: Page, mundo: Retangulo, tempos: number[], id: string, versao: 'aberta' | 'fechada'): Promise<Quadro[]> {
  return page.evaluate(async ({ mundo, tempos, id, versao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const k = cv.width / caixa.width
    const { x: cx, y: cy, scale } = mapas.useMapStore.getState().camera
    const [x, y, w, h] = [(mundo[0] * scale + cx) * k, (mundo[1] * scale + cy) * k, mundo[2] * scale * k, mundo[3] * scale * k]
    const quadros: { url: string; ms: number }[] = []
    const t0 = performance.now()
    mapas.useMapStore.getState().trocarComporta(id, versao)
    for (const alvo of tempos) {
      while (performance.now() < t0 + alvo) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      const c = document.createElement('canvas')
      c.width = 96
      c.height = Math.round((96 * h) / w)
      c.getContext('2d')?.drawImage(cv, x, y, w, h, 0, 0, c.width, c.height)
      quadros.push({ url: c.toDataURL('image/png'), ms: Math.round(performance.now() - t0) })
    }
    return quadros
  }, { mundo, tempos, id, versao })
}

/**
 * FILMA a troca: a cada 0,1 s lê os pixels do leito (7 colunas de través, de 10 em 10 px) e acha a frente da água;
 * a cada 0,3 s, o recorte `trecho` para a folha. Linha de água = a maioria das colunas azul (a poça, pequena, não
 * vira maioria). Fechou: a frente é a 1ª linha de água (3 seguidas) descendo da comporta; abriu, a 1ª de leito seco.
 * `pct`: quanto do leito, da comporta até a ponta do rio, a frente já andou (100 = acabou).
 */
async function filmar(page: Page, id: string, versao: 'aberta' | 'fechada', trecho: Retangulo): Promise<{ frente: Amostra[]; quadros: Quadro[] }> {
  return page.evaluate(async ({ id, versao, trecho, leito, duracao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const k = cv.width / caixa.width
    const { x: cx, y: cy, scale } = mapas.useMapStore.getState().camera
    const naTela = (wx: number, wy: number): [number, number] => [(wx * scale + cx) * k, (wy * scale + cy) * k]
    const [sx, sy] = naTela(leito.x - 30, leito.de)
    const [ex, ey] = naTela(leito.x + 30, leito.ate)
    const sw = Math.max(2, Math.round(ex - sx))
    const sh = Math.max(4, Math.round(ey - sy))
    const tira = document.createElement('canvas')
    tira.width = sw
    tira.height = sh
    const ctx = tira.getContext('2d', { willReadFrequently: true })
    if (ctx === null) throw new Error('sem contexto 2d')
    const COLUNAS_DA_TIRA = 7
    const fecha = versao === 'fechada'
    const frenteAgora = (): number => {
      ctx.clearRect(0, 0, sw, sh)
      ctx.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh)
      const px = ctx.getImageData(0, 0, sw, sh).data
      const ehAgua = (linha: number): boolean => {
        let n = 0
        for (let c = 0; c < COLUNAS_DA_TIRA; c += 1) {
          const i = (linha * sw + Math.round((c / (COLUNAS_DA_TIRA - 1)) * (sw - 1))) * 4
          if (px[i + 2] > px[i] + 10) n += 1
        }
        return n >= 4
      }
      for (let linha = 0; linha + 2 < sh; linha += 1) if (ehAgua(linha) === fecha && ehAgua(linha + 1) === fecha && ehAgua(linha + 2) === fecha) return (100 * linha) / (sh - 1)
      return 100
    }
    const [tx, ty] = naTela(trecho[0], trecho[1])
    const [tw, th] = [trecho[2] * scale * k, trecho[3] * scale * k]
    const frente: { ms: number; pct: number }[] = []
    const quadros: { url: string; ms: number }[] = []
    const t0 = performance.now()
    mapas.useMapStore.getState().trocarComporta(id, versao)
    for (let alvo = 0; alvo <= duracao; alvo += 100) {
      while (performance.now() < t0 + alvo) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      const ms = Math.round(performance.now() - t0)
      frente.push({ ms, pct: Math.round(frenteAgora() * 10) / 10 })
      if (alvo % 300 === 0 && quadros.length < 12) {
        const c = document.createElement('canvas')
        c.width = 96
        c.height = Math.round((96 * th) / tw)
        c.getContext('2d')?.drawImage(cv, tx, ty, tw, th, 0, 0, c.width, c.height)
        quadros.push({ url: c.toDataURL('image/png'), ms })
      }
    }
    return { frente, quadros }
  }, { id, versao, trecho, leito: LEITO, duracao: FILME_MS })
}

/** O mestre troca a comporta (o `trocarComporta` do menu e da ficha) e diz quando (`Date.now()`, o relógio da máquina). */
async function trocarNoMestre(mestre: Page, id: string, versao: 'aberta' | 'fechada'): Promise<number> {
  return mestre.evaluate(async ({ id, versao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    mapas.useMapStore.getState().trocarComporta(id, versao)
    return Date.now()
  }, { id, versao })
}

const LARGADA_DO_FILME = '__largadaDoFilmeDaJogadora'

/**
 * FILMA a tela DA JOGADORA a partir do instante que `largada` devolve (`Date.now()`): a cada 0,1 s, quanto da área
 * `area` tem pixel da cortina (`PIXEL_DA_CORTINA`, em %); a cada 0,3 s, o recorte `trecho` para a folha. O tempo conta
 * do clique do mestre (o mesmo relógio da máquina), então a demora do fio entra na conta, como ela vê. A câmera vem do
 * `data-camera` do canvas dela (x, y e escala em px da página). `duracao` 0 = uma amostra só, sem troca nenhuma.
 */
async function filmarAJogadora(jogadora: Page, trecho: Retangulo, area: Retangulo, duracao: number, largada: () => Promise<number>): Promise<{ cortina: Amostra[]; quadros: Quadro[] }> {
  const filme = jogadora.evaluate(async ({ trecho, area, duracao, chave, pixel }) => {
    while (typeof Reflect.get(window, chave) !== 'number') await new Promise((r) => requestAnimationFrame(r))
    const t0 = Number(Reflect.get(window, chave))
    Reflect.deleteProperty(window, chave)
    const cv = document.querySelector('canvas[data-camera]')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem o canvas da jogadora')
    const k = cv.width / cv.getBoundingClientRect().width
    const naTela = (r: [number, number, number, number]): [number, number, number, number] => {
      const [x, y, escala] = (cv.dataset.camera ?? '').split(' ').map(Number)
      if (![x, y, escala].every(Number.isFinite)) throw new Error('o canvas da jogadora não publica a câmera')
      return [(r[0] * escala + x) * k, (r[1] * escala + y) * k, r[2] * escala * k, r[3] * escala * k]
    }
    const tira = document.createElement('canvas')
    const ctx = tira.getContext('2d', { willReadFrequently: true })
    if (ctx === null) throw new Error('sem contexto 2d')
    const cortinaAgora = (): number => {
      const [ax, ay, aw, ah] = naTela(area).map(Math.round)
      tira.width = aw
      tira.height = ah
      ctx.drawImage(cv, ax, ay, aw, ah, 0, 0, aw, ah)
      const px = ctx.getImageData(0, 0, aw, ah).data
      let daCortina = 0
      for (let i = 0; i < px.length; i += 4) if (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2] > pixel.luz && px[i + 2] > px[i] + pixel.azul) daCortina += 1
      return (100 * daCortina) / (aw * ah)
    }
    const cortina: { ms: number; pct: number }[] = []
    const quadros: { url: string; ms: number }[] = []
    for (let alvo = 0; alvo <= duracao; alvo += 100) {
      while (Date.now() < t0 + alvo) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      const ms = Date.now() - t0
      cortina.push({ ms, pct: Math.round(cortinaAgora() * 10) / 10 })
      if (alvo % 300 === 0) {
        const [tx, ty, tw, th] = naTela(trecho)
        const c = document.createElement('canvas')
        c.width = 110
        c.height = Math.round((110 * th) / tw)
        c.getContext('2d')?.drawImage(cv, tx, ty, tw, th, 0, 0, c.width, c.height)
        quadros.push({ url: c.toDataURL('image/png'), ms })
      }
    }
    return { cortina, quadros }
  }, { trecho, area, duracao, chave: LARGADA_DO_FILME, pixel: PIXEL_DA_CORTINA })
  // Se a largada falhar, o erro dela é o que sobe; o filme que fica esperando não vira rejeição solta.
  filme.catch(() => undefined)
  const t0 = await largada()
  await jogadora.evaluate(({ chave, t0 }) => Reflect.set(window, chave, t0), { chave: LARGADA_DO_FILME, t0 })
  return filme
}

/** O menor e o maior % de cortina entre as amostras de `de` a `ate` ms. */
function faixaDaCortina(amostras: Amostra[], de: number, ate: number): { menor: number; maior: number } {
  const dentro = amostras.filter((a) => a.ms >= de && a.ms <= ate).map((a) => a.pct)
  if (dentro.length === 0) throw new Error(`nenhuma amostra de ${de} a ${ate} ms`)
  return { menor: Math.min(...dentro), maior: Math.max(...dentro) }
}

/**
 * Um pedido ao raster dos móveis para uma comporta, na tela DA JOGADORA: quando (`Date.now()`), a peça, a versão, quem
 * pediu (o DESENHO da peça ou o PRÉ-PINTAR da outra versão, logo depois do desenho da mesma peça) e o que deu para
 * colar: a imagem pedida, a de outro nível, 'nada' (nenhuma pronta: o desenho põe a caixa de linhas provisória) ou
 * 'nula' (sem desenho com textura: as linhas de sempre).
 */
type PedidoDaComporta = { ms: number; id: string; versao: string; papel: 'desenho' | 'pre'; colou: 'pedida' | 'vizinha' | 'nada' | 'nula'; nivel: number }
const VIGIA_DA_COMPORTA = '__vigiaDaComporta'
const CAIXAS_DA_COMPORTA = '__caixasDaComporta'
/**
 * O fundo da caixa provisória: `PROP_SILHOUETTE_FILL_COLOR` e `PROP_SILHOUETTE_FILL_ALPHA` de
 * `pixi/drawPropSilhouettes.ts` (o `DEFAULT_FILL` do móvel sem cor própria, como as comportas desta prova). Copiados à
 * mão: importar o módulo puxaria o Pixi para o Node do Playwright.
 */
const FUNDO_DA_CAIXA = { cor: 0x000000, alfa: 0.35 }

/**
 * VIGIA o provisório da comporta na tela DA JOGADORA (15/12/2026), por dois lados:
 * - embrulha o `imagemParaDesenhar` do raster dela e guarda cada pedido para uma comporta (`PedidoDaComporta`);
 * - embrulha o `fill` do `Graphics` do Pixi dela e guarda o instante de cada fundo da caixa provisória
 *   (`FUNDO_DA_CAIXA`), venha de onde vier (o mapa desta prova só tem as comportas de móvel).
 * Devolve as imagens já começadas e as que esperam na fila.
 */
async function vigiarAComporta(jogadora: Page): Promise<{ geradas: number; naFila: number }> {
  return jogadora.evaluate(async ({ chave, chaveDasCaixas, fundo }) => {
    const nomes = performance.getEntriesByType('resource').map((e) => e.name)
    const url = nomes.find((nome) => new URL(nome).pathname === '/src/pixi/rasterDosMoveis.ts') ?? '/src/pixi/rasterDosMoveis.ts'
    const moveis: typeof import('/src/pixi/rasterDosMoveis.ts') = await import(/* @vite-ignore */ url)
    // O Pixi da página é o pré-empacotado do vite (com o `?v=` dele): a mesma URL dá o mesmo módulo, a mesma classe.
    const urlDoPixi = nomes.find((nome) => new URL(nome).pathname.endsWith('/pixi__js.js'))
    if (urlDoPixi === undefined) throw new Error('a página dela não carregou o pixi.js pré-empacotado')
    const pixi: typeof import('pixi.js') = await import(/* @vite-ignore */ urlDoPixi)
    const caixas: number[] = []
    Reflect.set(window, chaveDasCaixas, caixas)
    const fillDoPixi = pixi.Graphics.prototype.fill
    Reflect.set(pixi.Graphics.prototype, 'fill', function (this: InstanceType<typeof pixi.Graphics>, ...args: Parameters<typeof fillDoPixi>) {
      const estilo = args[0]
      if (typeof estilo === 'object' && estilo !== null && Reflect.get(estilo, 'color') === fundo.cor && Reflect.get(estilo, 'alpha') === fundo.alfa) caixas.push(Date.now())
      return fillDoPixi.apply(this, args)
    })
    const raster = moveis.rasterDosMoveis()
    const original = raster.imagemParaDesenhar.bind(raster)
    const pedidos: PedidoDaComporta[] = []
    Reflect.set(window, chave, pedidos)
    const vigiado: typeof raster.imagemParaDesenhar = (prop, ...resto) => {
      const r = original(prop, ...resto)
      if (prop.mobilia !== 'comporta') return r
      const id = prop.id ?? '?'
      const versao = prop.mobiliaVersao ?? 'fechada'
      const anterior = pedidos[pedidos.length - 1]
      // O desenho da peça pede a versão de agora e, logo em seguida, o pré-pintar pede a outra (`drawPropSilhouettes.ts`).
      const papel = anterior !== undefined && anterior.papel === 'desenho' && anterior.id === id && anterior.versao !== versao ? 'pre' : 'desenho'
      const colou = r === null ? 'nula' : r.mostrar === null ? 'nada' : r.mostrar === r.pedida ? 'pedida' : 'vizinha'
      pedidos.push({ ms: Date.now(), id, versao, papel, colou, nivel: r?.pedida.nivel ?? 0 })
      return r
    }
    raster.imagemParaDesenhar = vigiado
    return { geradas: raster.geradas, naFila: raster.naFila }
  }, { chave: VIGIA_DA_COMPORTA, chaveDasCaixas: CAIXAS_DA_COMPORTA, fundo: FUNDO_DA_CAIXA })
}

/** Lê o que a vigia guardou (os pedidos e os instantes das caixas) e as imagens começadas até agora. */
async function lerAVigia(jogadora: Page): Promise<{ pedidos: PedidoDaComporta[]; caixas: number[]; geradas: number }> {
  return jogadora.evaluate(async ({ chave, chaveDasCaixas }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/pixi/rasterDosMoveis.ts') ?? '/src/pixi/rasterDosMoveis.ts'
    const moveis: typeof import('/src/pixi/rasterDosMoveis.ts') = await import(/* @vite-ignore */ url)
    const guardados: unknown = Reflect.get(window, chave)
    const lista: unknown[] = Array.isArray(guardados) ? guardados : []
    const texto = (p: object, campo: string, valores: readonly string[]): boolean => valores.includes(String(Reflect.get(p, campo)))
    const ehPedido = (p: unknown): p is PedidoDaComporta =>
      typeof p === 'object' && p !== null && typeof Reflect.get(p, 'ms') === 'number' && typeof Reflect.get(p, 'id') === 'string' && typeof Reflect.get(p, 'versao') === 'string' && typeof Reflect.get(p, 'nivel') === 'number' && texto(p, 'papel', ['desenho', 'pre']) && texto(p, 'colou', ['pedida', 'vizinha', 'nada', 'nula'])
    const instantes: unknown = Reflect.get(window, chaveDasCaixas)
    const listaDeInstantes: unknown[] = Array.isArray(instantes) ? instantes : []
    const caixas = listaDeInstantes.filter((ms): ms is number => typeof ms === 'number')
    return { pedidos: lista.filter(ehPedido), caixas, geradas: moveis.rasterDosMoveis().geradas }
  }, { chave: VIGIA_DA_COMPORTA, chaveDasCaixas: CAIXAS_DA_COMPORTA })
}

/** Os quadros (rAF) e as tarefas longas durante `ms`, depois de trocar as comportas. */
async function medir(page: Page, ms: number, ids: readonly string[], versao: 'aberta' | 'fechada'): Promise<{ p95: number; maior: number; longas: number[] }> {
  return page.evaluate(async ({ ms, ids, versao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)) })
    obs.observe({ type: 'longtask' })
    for (const id of ids) mapas.useMapStore.getState().trocarComporta(id, versao)
    const deltas: number[] = []
    let antes = performance.now()
    const fim = antes + ms
    while (performance.now() < fim) {
      await new Promise((r) => requestAnimationFrame(r))
      const agora = performance.now()
      deltas.push(agora - antes)
      antes = agora
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    deltas.sort((a, b) => a - b)
    return { p95: Math.round(deltas[Math.floor(0.95 * (deltas.length - 1))] * 10) / 10, maior: Math.round(deltas[deltas.length - 1]), longas }
  }, { ms, ids, versao })
}

/**
 * O 1º FECHAMENTO da sessão: as imagens começadas pelo raster dos móveis antes e depois, os quadros e as tarefas
 * longas por `ms`, e o recorte da comporta (4x) nos instantes `tempos`.
 */
async function primeiroFechamento(page: Page, id: string, mundo: Retangulo, tempos: number[], ms: number): Promise<{ novas: number; p95: number; maior: number; longas: number[]; quadros: Quadro[] }> {
  return page.evaluate(async ({ id, mundo, tempos, ms }) => {
    const acha = (caminho: string): string => performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === caminho) ?? caminho
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ acha('/src/stores/mapStore.ts'))
    const moveis: typeof import('/src/pixi/rasterDosMoveis.ts') = await import(/* @vite-ignore */ acha('/src/pixi/rasterDosMoveis.ts'))
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const k = cv.width / caixa.width
    const { x: cx, y: cy, scale } = mapas.useMapStore.getState().camera
    const [x, y, w, h] = [(mundo[0] * scale + cx) * k, (mundo[1] * scale + cy) * k, mundo[2] * scale * k, mundo[3] * scale * k]
    const antes = moveis.rasterDosMoveis().geradas
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)) })
    obs.observe({ type: 'longtask' })
    const deltas: number[] = []
    const quadros: { url: string; ms: number }[] = []
    const t0 = performance.now()
    mapas.useMapStore.getState().trocarComporta(id, 'fechada')
    let anterior = t0
    let proximo = 0
    while (performance.now() < t0 + ms) {
      await new Promise((r) => requestAnimationFrame(r))
      const agora = performance.now()
      deltas.push(agora - anterior)
      anterior = agora
      if (proximo < tempos.length && agora - t0 >= tempos[proximo]) {
        const c = document.createElement('canvas')
        c.width = Math.round(w * 2)
        c.height = Math.round(h * 2)
        const ctx = c.getContext('2d')
        if (ctx !== null) {
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(cv, x, y, w, h, 0, 0, c.width, c.height)
        }
        quadros.push({ url: c.toDataURL('image/png'), ms: Math.round(agora - t0) })
        proximo += 1
      }
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    deltas.sort((a, b) => a - b)
    return { novas: moveis.rasterDosMoveis().geradas - antes, p95: Math.round(deltas[Math.floor(0.95 * (deltas.length - 1))] * 10) / 10, maior: Math.round(deltas[deltas.length - 1]), longas, quadros }
  }, { id, mundo, tempos, ms })
}

/**
 * Monta a folha (linhas de quadros com o tempo embaixo de cada um) e grava em `caminho`. `emMs`: a legenda é o tempo
 * MEDIDO do quadro em ms (volta 4: o "0,1 s" arredondado escondia que o quadro saiu aos 117 ms).
 */
async function montarFolha(page: Page, linhas: [string, Quadro[]][], caminho: string, emMs = false): Promise<void> {
  await page.evaluate(async ({ linhas, emMs }) => {
    const G = 10
    const TOPO = 26
    const ROD = 22
    const cv = document.createElement('canvas')
    const imgs = await Promise.all(linhas.map(async ([, q]) => Promise.all(q.map(async (f) => { const i = new Image(); i.src = f.url; await i.decode(); return i }))))
    const L = Math.max(...imgs.map((linha) => linha[0].width))
    const porLinha = Math.max(...imgs.map((linha) => linha.length))
    const altDe = (r: number): number => imgs[r][0].height
    cv.width = G + porLinha * (L + G)
    cv.height = linhas.reduce((s, _, r) => s + TOPO + altDe(r) + ROD, G)
    const ctx = cv.getContext('2d')
    if (ctx === null) throw new Error('sem contexto 2d')
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    let y = G
    linhas.forEach(([titulo, quadros], r) => {
      ctx.fillStyle = '#eceae4'
      ctx.font = '600 14px Segoe UI, sans-serif'
      ctx.fillText(titulo, G, y + 16)
      quadros.forEach((q, i) => {
        const x = G + i * (L + G)
        ctx.drawImage(imgs[r][i], x, y + TOPO)
        ctx.fillStyle = '#a2a09a'
        ctx.font = '12px Segoe UI, sans-serif'
        ctx.fillText(emMs ? `${q.ms} ms` : `${(q.ms / 1000).toFixed(1).replace('.', ',')} s`, x, y + TOPO + altDe(r) + 15)
      })
      y += TOPO + altDe(r) + ROD
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, { linhas, emMs })
  await page.locator('#folha').screenshot({ path: caminho })
  await page.evaluate(() => document.getElementById('folha')?.remove())
}

/** A frente na amostra mais perto de `s` segundos (%). */
function frenteEm(amostras: Amostra[], s: number): number {
  let melhor = amostras[0]
  for (const a of amostras) if (Math.abs(a.ms - s * 1000) < Math.abs(melhor.ms - s * 1000)) melhor = a
  return melhor.pct
}

/** Quando a frente chegou à ponta (ms), ou `null`. */
function chegouAPonta(amostras: Amostra[]): number | null {
  return amostras.find((a) => a.pct >= 99.5)?.ms ?? null
}

/** O gráfico (SVG) da frente medida na cena: tempo em x, quanto do leito a frente andou em y. */
function graficoSvg(fecha: Amostra[], abre: Amostra[]): string {
  const L = 680
  const A = 340
  const m = 52
  const px = (ms: number): number => m + (ms / FILME_MS) * (L - 2 * m)
  const py = (pct: number): number => A - m - (pct / 100) * (A - 2 * m)
  const linha = (amostras: Amostra[], cor: string): string => {
    const pontos = amostras.map((a) => `${px(a.ms).toFixed(1)},${py(a.pct).toFixed(1)}`)
    const bolinhas = amostras.map((a) => `<circle cx="${px(a.ms).toFixed(1)}" cy="${py(a.pct).toFixed(1)}" r="2.2" fill="${cor}"/>`)
    return `<polyline fill="none" stroke="${cor}" stroke-width="2" points="${pontos.join(' ')}"/>${bolinhas.join('')}`
  }
  const marcas = [0, 1, 2, 3].map((s) => `<line x1="${px(s * 1000)}" y1="${A - m}" x2="${px(s * 1000)}" y2="${m}" stroke="#e3e3e3"/><text x="${px(s * 1000)}" y="${A - m + 16}" font-size="11" text-anchor="middle">${s} s</text>`).join('')
  const nivel = [0, 50, 100].map((p) => `<text x="${m - 6}" y="${py(p) + 4}" font-size="10" text-anchor="end" fill="#666">${p}%</text>`).join('')
  const faixa = `<rect x="${px(1200)}" y="${m}" width="${px(2700) - px(1200)}" height="${A - 2 * m}" fill="#f3efe6"/><text x="${px(1200) + 4}" y="${m + 12}" font-size="10" fill="#8a7a5a">água ainda andando de 1,2 a 2,7 s</text>`
  const ficha = `<line x1="${px(3000)}" y1="${m}" x2="${px(3000)}" y2="${A - m}" stroke="#444" stroke-dasharray="3 3"/><text x="${px(3000) + 4}" y="${m + 26}" font-size="10" fill="#444">3 s (a ficha)</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" font-family="sans-serif"><rect width="100%" height="100%" fill="#fff"/>${faixa}${marcas}${nivel}${ficha}<text x="${m}" y="${m - 22}" font-size="13">Frente da água MEDIDA NA CENA (pixels do leito, a cada 0,1 s): rio do meio da prova, da comporta à ponta</text><text x="${m}" y="${m - 8}" font-size="10" fill="#666">e2e/prova-comporta.spec.ts, PROVA_COMPORTA=1; 0% = na comporta, 100% = na ponta do rio (leito todo seco ou todo cheio)</text>${linha(fecha, '#7a5a2a')}${linha(abre, '#2f6f9f')}<text x="${L - m - 160}" y="${A - m - 40}" font-size="11" fill="#7a5a2a">fechou: a água sai</text><text x="${L - m - 160}" y="${A - m - 24}" font-size="11" fill="#2f6f9f">abriu: a água volta</text></svg>`
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('1º fechamento da sessão: a comporta já tem as duas versões desenhadas (sem caixa de linhas nem pico)', async ({ page: mestre }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  await guardarOQuadro(mestre)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  await esconderColunaDireita(mestre)
  await expect.poll(() => aguaNaTela(mestre, { x: XS[0], y: 450 }), { timeout: 60_000, message: 'a água aparece na tela' }).toBe(true)
  await mestre.waitForTimeout(2_000)
  const parado = await medir(mestre, 2_000, [], 'aberta')
  const primeiro = await primeiroFechamento(mestre, COMPORTAS[0], [XS[0] - 70, MEIO - 40, 140, 80], [0, 100, 200, 400], 1_500)
  await mestre.waitForTimeout(3_500)
  // O controle: uma mudança qualquer do mapa (travar outro objeto), para separar o custo da comporta do de toda mudança.
  const controle = await mestre.evaluate(async ({ id, ms }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)) })
    obs.observe({ type: 'longtask' })
    const t0 = performance.now()
    mapas.useMapStore.getState().updateProp(id, { locked: true })
    let anterior = t0
    let maior = 0
    while (performance.now() < t0 + ms) {
      await new Promise((r) => requestAnimationFrame(r))
      const agora = performance.now()
      maior = Math.max(maior, agora - anterior)
      anterior = agora
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    return { maior: Math.round(maior), longas }
  }, { id: COMPORTAS[2], ms: 1_500 })
  await montarFolha(mestre, [['1º fechamento da sessão, app do zero: a comporta já fechada desde o 1º quadro (legenda: ms medidos depois da troca)', primeiro.quadros]], `${PASTA_DA_PROVA}/15-primeiro-fechamento.png`, true)
  writeFileSync(
    `${PASTA_DA_PROVA}/relato-primeiro-fechamento.txt`,
    [
      'Chromium do Playwright, 1280 x 800, preserveDrawingBuffer ligado, app do zero, 1 comporta',
      `parado (2 s): quadro p95 ${parado.p95} ms, maior ${parado.maior} ms, tarefas longas ${JSON.stringify(parado.longas)}`,
      `1º fechamento (1,5 s): quadro p95 ${primeiro.p95} ms, maior ${primeiro.maior} ms, tarefas longas ${JSON.stringify(primeiro.longas)}, imagens novas começadas ${primeiro.novas}`,
      `controle, travar outro objeto (1,5 s): maior ${controle.maior} ms, tarefas longas ${JSON.stringify(controle.longas)}`,
    ].join('\n') + '\n',
  )
  expect(primeiro.quadros.find((q) => q.ms >= 100)?.ms ?? Infinity, 'o quadro de 0,1 s existe').toBeLessThan(200)
  expect(primeiro.novas, 'o 1º fechar não começa imagem nova: a versão fechada já estava pronta').toBe(0)
  // O pico que sobra é o de qualquer mudança do mapa (o controle), não o da comporta: no máximo um quadro a mais que ele.
  expect(primeiro.maior, 'o 1º fechar não pesa mais que uma mudança qualquer do mapa').toBeLessThanOrEqual(controle.maior + 17)
  expect(Math.max(0, ...primeiro.longas), 'nenhuma tarefa de 200 ms ou mais').toBeLessThan(200)
})

test('prova da comporta: o rio seca e enche no mestre e na jogadora, frente medida, folha de contato e p95', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const relato: string[] = []
  await guardarOQuadro(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_500)
  relato.push('Chromium do Playwright, 1280 x 800, preserveDrawingBuffer ligado no mestre (para a folha; deixa o quadro um nada mais caro)')

  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/1-mestre-aberta.png`, clip: tela })
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/2-jogadora-aberta.png` })

  // A ficha da comporta (a seção Comporta), pelo clique no objeto.
  const naTela = await mestre.evaluate(async ({ x, y }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas')
    if (!(cv instanceof HTMLCanvasElement)) throw new Error('sem canvas')
    const caixa = cv.getBoundingClientRect()
    const cam = mapas.useMapStore.getState().camera
    return { x: caixa.left + x * cam.scale + cam.x, y: caixa.top + y * cam.scale + cam.y }
  }, { x: XS[0], y: MEIO })
  await mestre.mouse.click(naTela.x, naTela.y)
  await mestre.waitForTimeout(600)
  // Exato: o resumo da seção ("Aberta, corta a água") também casa por trecho e fica escondido com a seção aberta.
  await mestre.getByText('Corta a água', { exact: true }).scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/10-ficha-da-comporta.png`, clip: { x: 0, y: 0, width: 340, height: 800 } })
  await mestre.keyboard.press('Escape')
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(400)

  // A folha e a frente: o rio do meio fechando e abrindo, filmado; a cachoeira do terceiro sumindo e voltando.
  const trecho: Retangulo = [XS[1] - 100, MEIO - 40, 200, ALTURA - MEIO + 40]
  const queda: Retangulo = [XS[2] - 110, MEIO - 40, 220, ALTURA - MEIO + 40]
  const passos = Array.from({ length: 12 }, (_, i) => i * 300)
  const fecha = await filmar(mestre, COMPORTAS[1], 'fechada', trecho)
  await mestre.waitForTimeout(1_500)
  const abre = await filmar(mestre, COMPORTAS[1], 'aberta', trecho)
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  const someACachoeira = await gravar(mestre, queda, passos, COMPORTAS[2], 'fechada')
  await mestre.waitForTimeout(1_500)
  const voltaACachoeira = await gravar(mestre, queda, passos, COMPORTAS[2], 'aberta')
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)

  writeFileSync(GRAFICO, graficoSvg(fecha.frente, abre.frente))
  const resumo = (nome: string, amostras: Amostra[]): string =>
    `${nome}: frente em 0,3 s ${frenteEm(amostras, 0.3)}%, 1,2 s ${frenteEm(amostras, 1.2)}%, 2,7 s ${frenteEm(amostras, 2.7)}%; chegou à ponta em ${((chegouAPonta(amostras) ?? NaN) / 1000).toFixed(2)} s`
  relato.push(resumo('fechou (o leito todo seco)', fecha.frente), resumo('abriu (o leito todo cheio)', abre.frente))
  relato.push(`amostras fechou: ${fecha.frente.map((a) => `${a.ms}:${a.pct}`).join(' ')}`, `amostras abriu: ${abre.frente.map((a) => `${a.ms}:${a.pct}`).join(' ')}`)

  // O p95 com as três comportas juntas.
  const fechando = await medir(mestre, 4_000, COMPORTAS, 'fechada')
  relato.push(`3 comportas fechando juntas (4 s): quadro p95 ${fechando.p95} ms, maior ${fechando.maior} ms, tarefas longas ${JSON.stringify(fechando.longas)}`)
  await mestre.waitForTimeout(1_000)
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/3-mestre-fechada.png`, clip: tela })
  await jogadora.waitForTimeout(1_000)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/4-jogadora-fechada.png` })
  const secos = await medir(mestre, 2_000, [], 'fechada')
  relato.push(`sem troca, os 3 rios secos (2 s): quadro p95 ${secos.p95} ms, maior ${secos.maior} ms, tarefas longas ${JSON.stringify(secos.longas)}`)
  const abrindo = await medir(mestre, 4_000, COMPORTAS, 'aberta')
  relato.push(`3 comportas abrindo juntas (4 s): quadro p95 ${abrindo.p95} ms, maior ${abrindo.maior} ms, tarefas longas ${JSON.stringify(abrindo.longas)}`)
  const parado = await medir(mestre, 2_000, [], 'aberta')
  relato.push(`sem troca, os 3 rios correndo (2 s): quadro p95 ${parado.p95} ms, maior ${parado.maior} ms, tarefas longas ${JSON.stringify(parado.longas)}`)

  await montarFolha(
    mestre,
    [
      ['Fechou: a água sai da comporta até a ponta do rio (3 s)', fecha.quadros],
      ['Abriu: a água volta da comporta até a ponta do rio (3 s)', abre.quadros],
      ['Fechou: a cachoeira para quando a água passa por ela', someACachoeira],
      ['Abriu: a cachoeira volta com a água', voltaACachoeira],
    ],
    `${PASTA_DA_PROVA}/5-folha-de-contato.png`,
  )
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, relato.join('\n') + '\n')

  // As metas da volta 3, escritas antes de medir: no tempo da ficha, sem fazer quase tudo no 1º segundo.
  expect(frenteEm(fecha.frente, 0.3), 'fechar já mexe no 1º décimo').toBeGreaterThan(2)
  expect(frenteEm(fecha.frente, 1.2), 'fechar: em 1,2 s, ainda longe da ponta').toBeLessThan(60)
  expect(frenteEm(fecha.frente, 2.7), 'fechar: em 2,7 s ainda há água no leito').toBeLessThan(100)
  expect(chegouAPonta(fecha.frente) ?? Infinity, 'fechar: o leito todo seco perto dos 3 s').toBeGreaterThanOrEqual(2_700)
  expect(chegouAPonta(fecha.frente) ?? Infinity, 'fechar: o leito todo seco até 3,3 s').toBeLessThanOrEqual(3_300)
  expect(frenteEm(abre.frente, 0.3), 'abrir arranca rápido').toBeGreaterThan(8)
  expect(frenteEm(abre.frente, 1.2), 'abrir: em 1,2 s, ainda longe da ponta').toBeLessThan(65)
  expect(frenteEm(abre.frente, 2.7), 'abrir: em 2,7 s a água ainda anda').toBeLessThan(100)
  expect(chegouAPonta(abre.frente) ?? Infinity, 'abrir: o leito todo cheio até 3,3 s').toBeLessThanOrEqual(3_300)
  expect(Math.max(fechando.maior, abrindo.maior), 'nenhuma tarefa de 200 ms ou mais').toBeLessThan(200)
})

test('a cachoeira na tela DA JOGADORA: some quando a água passa ao fechar e volta com ela ao abrir', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  // A lista de recursos da página dela guarda todos (o padrão, 250, deixava o pixi.js de fora às vezes: a vigia o acha por ela).
  const antesDeAbrir = async (pagina: Page): Promise<void> => {
    await guardarOQuadro(pagina)
    await pagina.addInitScript(() => performance.setResourceTimingBufferSize(10_000))
  }
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000, antesDeAbrir })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]'), 'o mapa aparece na tela dela').toHaveCount(1, { timeout: 60_000 })
  const agora = async (): Promise<number> => (await filmarAJogadora(jogadora, TRECHO_DA_QUEDA, AREA_DA_CORTINA, 0, async () => Date.now())).cortina[0].pct
  await expect.poll(agora, { timeout: 60_000, message: 'a cachoeira do terceiro rio aparece na tela dela' }).toBeGreaterThanOrEqual(CORTINA_PRESENTE)
  await jogadora.waitForTimeout(1_000)

  // O 1º fechar da sessão na tela dela, vigiado (relato de 15/12/2026: a caixa provisória em 1 de 3 rodadas, de 0,2 a 0,6 s).
  const antesDoFechar = await vigiarAComporta(jogadora)
  let fechouEm = 0
  const fecha = await filmarAJogadora(jogadora, TRECHO_DA_QUEDA, AREA_DA_CORTINA, FILME_DA_JOGADORA_MS, async () => (fechouEm = await trocarNoMestre(mestre, COMPORTAS[2], 'fechada')))
  const vigiado = await lerAVigia(jogadora)
  const vigia = { geradasAntes: antesDoFechar.geradas, geradasDepois: vigiado.geradas, naFilaAntes: antesDoFechar.naFila }
  const pedidosDaPeca = vigiado.pedidos.filter((p) => p.id === COMPORTAS[2]).map((p) => ({ ...p, ms: p.ms - fechouEm }))
  const provisorio = pedidosDaPeca.filter((p) => p.papel === 'desenho' && (p.colou === 'nada' || p.colou === 'nula'))
  // Os fundos da caixa provisória pintados na tela dela do clique do mestre ao fim do filme (ms depois do clique).
  const caixas = vigiado.caixas.map((ms) => ms - fechouEm).filter((ms) => ms >= 0)
  await jogadora.waitForTimeout(1_500)
  const abre = await filmarAJogadora(jogadora, TRECHO_DA_QUEDA, AREA_DA_CORTINA, FILME_DA_JOGADORA_MS, () => trocarNoMestre(mestre, COMPORTAS[2], 'aberta'))

  // A legenda diz o que a tela mostrou: o instante medido em que a cortina sumiu e voltou.
  const emSegundos = (ms: number | undefined): string => (ms === undefined ? 'nunca, no filme' : `${(ms / 1000).toFixed(1).replace('.', ',')} s`)
  const sumiu = fecha.cortina.find((a) => a.pct <= CORTINA_AUSENTE)?.ms
  const voltou = abre.cortina.find((a) => a.pct >= CORTINA_PRESENTE)?.ms
  await montarFolha(
    mestre,
    [
      [`Tela da ${BIA}, o mestre fechou: a cachoeira some aos ${emSegundos(sumiu)}, quando a água passa (como no mestre, folha 5)`, fecha.quadros],
      [`Tela da ${BIA}, o mestre abriu: a cachoeira volta aos ${emSegundos(voltou)}, quando a água chega à beira`, abre.quadros],
    ],
    `${PASTA_DA_PROVA}/20-cachoeira-na-jogadora.png`,
  )
  const serie = (amostras: Amostra[]): string => amostras.map((a) => `${a.ms}:${a.pct}`).join(' ')
  writeFileSync(
    `${PASTA_DA_PROVA}/relato-cachoeira-na-jogadora.txt`,
    [
      `Tela da ${BIA} (1280 x 800), terceiro rio: % da área da cortina (mundo ${AREA_DA_CORTINA.join(', ')}) com pixel claro e azulado, a cada 0,1 s depois do clique do mestre (ms:%)`,
      `fechou (sumiu aos ${sumiu ?? '-'} ms): ${serie(fecha.cortina)}`,
      `abriu (voltou aos ${voltou ?? '-'} ms): ${serie(abre.cortina)}`,
      `1º fechar, a comporta na tela dela: imagens esperando na fila antes ${vigia.naFilaAntes}, imagens novas começadas ${vigia.geradasDepois - vigia.geradasAntes}, pedidos do desenho sem imagem para colar (a caixa provisória) ${provisorio.length}, fundos da caixa provisória pintados no filme ${caixas.length}${caixas.length > 0 ? ` (ms: ${caixas.join(' ')})` : ''}`,
      `pedidos ao raster da ${COMPORTAS[2]} (ms depois do clique do mestre, versão, quem pediu, o que colou, nível da imagem pedida): ${pedidosDaPeca.map((p) => `${p.ms}:${p.versao}:${p.papel}:${p.colou}:n${p.nivel}`).join(' ')}`,
    ].join('\n') + '\n',
  )

  // Fechou: a cortina segue a frente da água, como no mestre. Antes do conserto (15/12/2026) ela sumia aos 0,2 s: o
  // recorte com o rio seco chegava, o `pontoNoRecorte` já não via água na beira e a cortina nem era montada.
  expect(faixaDaCortina(fecha.cortina, 0, ANTES_DA_AGUA_MS).menor, 'fechou: até 1,2 s a água ainda não passou pela beira').toBeGreaterThanOrEqual(CORTINA_PRESENTE)
  expect(sumiu ?? Infinity, 'fechou: a cachoeira só some quando a água passa (não antes de 2 s)').toBeGreaterThanOrEqual(SUMIR_NAO_ANTES_MS)
  expect(faixaDaCortina(fecha.cortina, DEPOIS_DA_AGUA_MS, FILME_DA_JOGADORA_MS).maior, 'fechou: a cachoeira some na tela dela').toBeLessThanOrEqual(CORTINA_AUSENTE)
  // Abriu: a cortina só volta quando a água chega à beira (o `sNoRio` do recorte); com a medida nula, voltava no
  // instante em que o aviso chegava, com o leito ainda seco.
  expect(faixaDaCortina(abre.cortina, 0, ANTES_DA_AGUA_MS).maior, 'abriu: até 1,2 s a água ainda não chegou ao abismo').toBeLessThanOrEqual(CORTINA_AUSENTE)
  expect(faixaDaCortina(abre.cortina, DEPOIS_DA_AGUA_MS, FILME_DA_JOGADORA_MS).menor, 'abriu: a cachoeira volta na tela dela').toBeGreaterThanOrEqual(CORTINA_PRESENTE)
  // O 1º fechar da sessão na tela dela: nenhum pedido do DESENHO da comporta ficou sem imagem para colar (seria a
  // caixa de linhas provisória por cima da peça), e nenhuma imagem nova começou (a versão fechada já estava pintada).
  expect(provisorio, 'fechou: a comporta não mostra a caixa provisória na tela dela').toEqual([])
  expect(caixas, 'fechou: nenhum fundo da caixa provisória foi pintado na tela dela').toEqual([])
  expect(vigia.geradasDepois - vigia.geradasAntes, 'fechou: nenhuma imagem nova da comporta começou na tela dela').toBe(0)
})
