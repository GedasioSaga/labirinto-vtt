// A ANIMAÇÃO DO LUGAR (M84), só com cliques e teclas, pela mesa online:
//  1. o mestre crava uma passagem, escreve o nome e o texto, põe a imagem pelo seletor de arquivo e escolhe a "Porta dupla" no cartão;
//  2. ele assiste em tela cheia, e em "Mais escolhas" manda a frase com o "Fazer agora";
//  3. a Bia vê a animação sem tocar em nada, pula, fecha e lê o cartão;
//  4. ela toca no pino: agora é a versão de 1 segundo, e o Esc a dispensa;
//  5. a TV abre no lugar da tela da Bia, que segue na mesa, e o "Fazer agora" de novo toca nela também.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). O mapa vem do arquivo e o pino nasce na tela; tudo é gesto, sem mexer em store.
// O que vai e o que não vai no fio dela e da TV está em `src/net/hostBridge.animacaoDoLugar.test.ts`.
//
// COMO RODAR: LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-animacao-do-lugar.spec.ts --workers=1
// Com LUGAR_FOTOS=<pasta>, guarda as fotos em JPG e mede: as tarefas longas desde que cada página abre e desde antes de cada clique, e o ritmo
// dos quadros. O segundo teste só existe com ela: um mapa de 200 x 200 casas e as catorze animações em tela cheia, uma por uma.
import { writeFileSync } from 'node:fs'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { mapaSintetico } from '../desempenho/mapaSintetico'
import { LUGARES } from '../src/cenario/lugares/dados'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { moldeDaIntencao, pinoDoMolde } from '../src/regras/pinos/molde'
import type { MapData, Token } from '../src/types/map'
import { canvasDoMapa } from './helpers/canvasDoMapa'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, tvEntra } from './helpers/lanDeMentira'
import { TAREFA_LONGA_MS, medir, type ComInstante, type Medida } from './helpers/medirNaJornada'

const TELA = { width: 1366, height: 768 }
test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: TELA })

const FOTOS = process.env.LUGAR_FOTOS ?? ''
const [BIA, LARA] = ['Bia', 'Lara']
const AVENTURA = 'TESTE-CLAUDE Animação do lugar'
const CHAVE_DO_MAPA = 'map_animacao_do_lugar'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ESPERA = 15_000
const NOME = 'O portão do norte'
const TEXTO = 'A dobradiça range como quem reclama.'
const LADO_DO_GRANDE = 200
/** Quanto da animação entra na medida dela, contado de quando ela aparece: a mais curta das catorze tem 3,6 s. */
const MEDE_MS = 2800

/** Um vale ao entardecer desenhado aqui mesmo: a imagem do pino, sem arquivo de ninguém. */
const VALE = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><defs><linearGradient id="c" x2="0" y2="1"><stop offset="0" stop-color="#355c7d"/><stop offset=".55" stop-color="#f2b277"/><stop offset="1" stop-color="#f8e2b0"/></linearGradient></defs><rect width="1280" height="800" fill="url(#c)"/><circle cx="900" cy="330" r="64" fill="#fff3cf"/><path d="M0 470 220 280 430 450 690 240 930 460 1100 340 1280 470V800H0Z" fill="#5b5470"/><path d="M0 600Q320 480 640 590T1280 560V800H0Z" fill="#3c5a4a"/><path d="M560 800Q600 660 700 610T760 560" stroke="#e8d3a0" stroke-width="26" fill="none"/><path d="M180 560h120v90H180zM170 560l70-56 70 56zM330 580h80v70h-80zM322 580l48-40 48 40z" fill="#8a5a44"/></svg>',
).toString('base64')}`

interface Lugar {
  mapa: MapData
  /** Onde o pino fica, em pixels do mapa. */
  pino: { x: number; y: number }
}

const lara = (x: number, y: number): Token => ({ id: 'tok-lara', characterId: 'p-lara', name: LARA, x, y, size: 1, image: null, color: '#4e7fae' })

function mapaPequeno(): Lugar {
  const grade = 50
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 22, 12, grade)
  return {
    pino: { x: 11.5 * grade, y: 6.5 * grade },
    mapa: {
      ...base,
      floor: [{ id: 'chao', shape: { kind: 'rect', cx: 11 * grade, cy: 6 * grade, w: 22 * grade - 20, h: 12 * grade - 20 }, op: 'add', modifiers: {} }],
      tokens: [lara(9.5 * grade, 6.5 * grade)],
    },
  }
}

/** O mapa pesado do harness de desempenho, com a passagem já cravada ao lado da ficha dela. */
function mapaGrande(): Lugar {
  const base = mapaSintetico({ lado: LADO_DO_GRANDE })
  const [ficha] = base.tokens
  if (ficha === undefined) throw new Error('mapa sintético sem ficha')
  const pino = { x: ficha.x + 2 * base.grid, y: ficha.y }
  return {
    pino,
    mapa: { ...base, id: CHAVE_DO_MAPA, name: AVENTURA, concealZones: [], tokens: [lara(ficha.x, ficha.y)], pins: [{ ...pinoDoMolde(moldeDaIntencao('passagem'), 'pin-portao', pino), nome: NOME, description: TEXTO, image: VALE }] },
  }
}

function disco(mapa: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const ficha = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const cena = { id: 'scene_animacao_do_lugar', name: AVENTURA, file: 'map.json' }
  const aventura = { version: 1, id: 'adv_animacao_do_lugar', name: AVENTURA, startSceneId: cena.id, scenes: [cena], sistemaDeRpg: 'one-piece', personagens: [ficha], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A janela "Abrir" do sistema, que não existe no navegador: devolve uma foto de câmera (2600 x 1600, JPEG) feita na hora. */
async function porAFotoNoSeletor(mestre: Page): Promise<void> {
  await mestre.evaluate(
    async ({ vale, caminho }) => {
      const desenho = new Image()
      desenho.src = vale
      await desenho.decode()
      const tela = document.createElement('canvas')
      tela.width = 2600
      tela.height = 1600
      tela.getContext('2d')?.drawImage(desenho, 0, 0, tela.width, tela.height)
      const foto = await new Promise<Blob | null>((segue) => tela.toBlob(segue, 'image/jpeg', 0.9))
      const bytes = await foto?.arrayBuffer()
      const tauri: unknown = Reflect.get(window, '__TAURI_INTERNALS__')
      const invocar: unknown = typeof tauri === 'object' && tauri !== null ? Reflect.get(tauri, 'invoke') : undefined
      if (typeof tauri !== 'object' || tauri === null || typeof invocar !== 'function' || bytes === undefined) throw new Error('sem o Tauri de mentira')
      Reflect.set(tauri, 'invoke', (cmd: string, args: unknown, opcoes: unknown) => {
        if (cmd === 'plugin:dialog|open') return Promise.resolve(caminho)
        if (cmd === 'plugin:fs|read_file' && typeof args === 'object' && args !== null && Reflect.get(args, 'path') === caminho) return Promise.resolve(bytes)
        return Reflect.apply(invocar, tauri, [cmd, args, opcoes])
      })
    },
    { vale: VALE, caminho: 'C:/fotos/vale.jpg' },
  )
}

/** O ponto do mapa na tela, com a câmera já parada (ela desliza ao centralizar e ao abrir um cartão). */
async function naTela(page: Page, ponto: { x: number; y: number }): Promise<{ x: number; y: number; escala: number }> {
  const canvas = canvasDoMapa(page)
  let antes = ''
  await expect
    .poll(async () => {
      const agora = (await canvas.getAttribute('data-camera')) ?? ''
      const parada = agora !== '' && agora === antes
      antes = agora
      return parada
    }, { intervals: [300], timeout: ESPERA })
    .toBe(true)
  const [x, y, escala] = antes.split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x: caixa.x + x + ponto.x * escala, y: caixa.y + y + ponto.y * escala, escala }
}

/** No mapa grande a tela abre longe: a rodinha aproxima com o ponteiro em cima do pino. */
async function chegarPerto(page: Page, pino: Lugar['pino']): Promise<{ x: number; y: number }> {
  let onde = await naTela(page, pino)
  for (let volta = 0; onde.escala < 0.5 && volta < 20; volta += 1) {
    await page.mouse.move(onde.x, onde.y)
    await page.mouse.wheel(0, -300)
    onde = await naTela(page, pino)
  }
  return onde
}

/** Clica na cabeça do pino: quem está em pé cresce para cima. */
async function clicarNoPino(page: Page, pino: Lugar['pino']): Promise<void> {
  const { x, y } = await chegarPerto(page, pino)
  await page.mouse.click(x, y - 12)
}

/** O que o olho desta página anotou, em `performance.now()`: as tarefas longas, a abertura da placa das animações e o mapa à vista. */
interface Olhado {
  tarefas: ComInstante[]
  placa: ComInstante[]
  mapa: number | null
}

/** Olha a página desde o primeiro instante dela, antes de qualquer código do programa. */
async function olharDesdeOComeco(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const tarefas: Array<[number, number]> = []
    const placa: Array<[number, number]> = []
    const olhado = { tarefas, placa, mapa: null as number | null }
    Reflect.set(window, '__olhado', olhado)
    new PerformanceObserver((lista) => lista.getEntries().forEach(({ startTime, duration }) => tarefas.push([startTime, duration]))).observe({ type: 'longtask', buffered: true })
    const abrir: unknown = Reflect.get(HTMLCanvasElement.prototype, 'getContext')
    if (typeof abrir !== 'function') return
    // A tela das animações nasce com 2 x 2 pontos; nenhuma outra do programa abre a placa desse tamanho.
    Reflect.set(HTMLCanvasElement.prototype, 'getContext', function (this: HTMLCanvasElement, ...pedido: unknown[]) {
      const antes = performance.now()
      const contexto: unknown = Reflect.apply(abrir, this, pedido)
      if (this.width === 2 && this.height === 2 && pedido[0] === 'webgl2' && placa.length === 0) placa.push([antes, performance.now() - antes])
      return contexto
    })
    const espiar = (): void => {
      if (document.querySelector('canvas[data-camera]') === null) requestAnimationFrame(espiar)
      else olhado.mapa = performance.now()
    }
    requestAnimationFrame(espiar)
  })
}

const olhado = (page: Page): Promise<Olhado> =>
  page.evaluate((): Olhado => {
    const lido: unknown = Reflect.get(window, '__olhado')
    const campo = (nome: string): unknown => (typeof lido === 'object' && lido !== null ? Reflect.get(lido, nome) : undefined)
    const pares = (nome: string): Array<[number, number]> => {
      const valor = campo(nome)
      return Array.isArray(valor) ? valor.map((par: unknown): [number, number] => (Array.isArray(par) ? [Number(par[0]), Number(par[1])] : [0, 0])) : []
    }
    const mapa = campo('mapa')
    return { tarefas: pares('tarefas'), placa: pares('placa'), mapa: typeof mapa === 'number' ? mapa : null }
  })

interface Preparo {
  /** Quando a placa abriu e quando tudo o que é comum ficou pronto, em ms desde que a página abriu. */
  comecouMs: number
  prontoMs: number
  abrirAPlacaMs: number
  /** Quando o mapa apareceu nesta tela (na página do mestre ele já estava lá). */
  mapaMs: number | null
  maiorTarefaMs: number
  /** Só o que caiu depois de o mapa aparecer: é o que ela sentiria. */
  maiorTarefaComOMapaMs: number
}

/** Espera a placa desta página ficar pronta e diz quanto ela pesou. A placa tem de abrir sozinha: aqui só se espera o fim. */
async function esperarAPlaca(page: Page): Promise<number> {
  await expect.poll(async () => (await olhado(page)).placa.length, { message: 'a placa das animações abre sozinha', timeout: 30_000 }).toBe(1)
  return page.evaluate(async () => {
    const url = '/src/cenario/lugares/tela/aquecer.ts'
    const { aquecerLugares }: typeof import('../src/cenario/lugares/tela/aquecer') = await import(/* @vite-ignore */ url)
    await aquecerLugares()
    return performance.now()
  })
}

async function lerOPreparo(page: Page, prontoMs: number): Promise<Preparo> {
  // A tarefa longa só chega ao olho depois de acabar.
  await page.waitForTimeout(300)
  const { tarefas, placa, mapa } = await olhado(page)
  const [comecouMs, abrirAPlacaMs] = placa[0] ?? [0, 0]
  const doPreparo = tarefas.filter(([inicio, dura]) => inicio + dura > comecouMs && inicio < prontoMs)
  const maior = (lista: readonly ComInstante[]): number => Math.round(Math.max(0, ...lista.map(([, dura]) => dura)))
  const preparo: Preparo = { comecouMs: Math.round(comecouMs), prontoMs: Math.round(prontoMs), abrirAPlacaMs: Math.round(abrirAPlacaMs), mapaMs: mapa === null ? null : Math.round(mapa), maiorTarefaMs: maior(doPreparo), maiorTarefaComOMapaMs: mapa === null ? 0 : maior(doPreparo.filter(([inicio, dura]) => inicio + dura > mapa)) }
  console.log(`MEDIDA preparo: ${JSON.stringify(preparo)} ${JSON.stringify(tarefas.map(([inicio, dura]) => [Math.round(inicio), Math.round(dura)]))}`)
  return preparo
}

/** A abertura e o ritmo da animação que este gesto põe no ar, contados desde antes do clique. */
const medirNoAr = async (page: Page, rotulo: string, noAr: Locator, gesto: () => Promise<void>): Promise<{ maiorTarefaMs: number; p95Ms: number | null; quadros: number }> => {
  const { longtaskMaxMs, frameP95Ms, instantes }: Medida = await medir(page, rotulo, async () => {
    await gesto()
    await expect(noAr).toBeVisible()
    await page.waitForTimeout(MEDE_MS - 500)
  })
  return { maiorTarefaMs: Math.round(longtaskMaxMs), p95Ms: frameP95Ms === null ? null : Math.round(frameP95Ms * 10) / 10, quadros: instantes.quadros.length }
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${nome}.jpg`, type: 'jpeg', quality: 82 })
}

const noAr = (page: Page): Locator => page.locator('.lb-lugar[data-no-ar="true"]')

/** Pular para no fim, e fechar sai dela: os dois botões são o mesmo lugar da tela. */
async function pularEFechar(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pular', exact: true }).click()
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(page.locator('.lb-lugar')).toHaveCount(0)
}

let estouAqui: ReturnType<typeof setInterval> | undefined
test.afterEach(async () => {
  clearInterval(estouAqui)
  await fecharAsJogadoras()
})

test('o mestre crava a passagem, põe a imagem, escolhe a Porta dupla e revela; a Bia vê, pula, lê o cartão e revê em 1 segundo; a TV toca junto', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const { mapa, pino } = mapaPequeno()
  await olharDesdeOComeco(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(mapa), aventura: AVENTURA, codigo: 'LUGAR1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA, antesDeAbrir: olharDesdeOComeco })
  bia.setDefaultTimeout(ESPERA)
  const delaPronta = esperarAPlaca(bia)
  await mestreAtribui(mestre, BIA, LARA)
  const preparoDela = await lerOPreparo(bia, await delaPronta)

  // 1. O pino nasce no cartão: a passagem, o nome, o texto, a imagem e a animação.
  await porAFotoNoSeletor(mestre)
  await mestre.getByRole('button', { name: 'Pino', exact: true }).click()
  await expect(mestre.getByRole('toolbar', { name: 'Pinos' })).toBeVisible()
  await mestre.keyboard.press('5')
  const cravar = await naTela(mestre, pino)
  await mestre.mouse.click(cravar.x, cravar.y)
  const cartao = mestre.getByRole('dialog', { name: 'O pino' })
  const doMestrePronta = esperarAPlaca(mestre)
  await expect(cartao.getByRole('textbox', { name: 'Nome do pino' })).toBeFocused()
  await mestre.keyboard.type(NOME, { delay: 15 })
  await cartao.getByRole('textbox', { name: 'Texto do pino' }).fill(TEXTO)
  await cartao.getByRole('button', { name: 'Pôr uma imagem' }).click()
  await expect(cartao.getByRole('button', { name: 'Trocar a imagem' })).toBeVisible()
  const preparoDoMestre = await lerOPreparo(mestre, await doMestrePronta)

  await cartao.getByRole('button', { name: 'Escolher a animação do lugar' }).click()
  const bandeja = cartao.getByRole('radiogroup', { name: 'Animação do lugar' })
  await expect(bandeja.getByRole('radio', { name: 'Nenhuma' })).toHaveAttribute('aria-checked', 'true')
  await bandeja.getByRole('radio', { name: 'Porta dupla' }).click()
  await expect(bandeja.getByRole('radio', { name: 'Porta dupla' })).toHaveAttribute('aria-checked', 'true')
  if (FOTOS !== '') await expect(bandeja.locator('.lb-mini-lugar__tela[data-pronta="true"]')).toHaveCount(14, { timeout: 60_000 })
  await foto(mestre, 'jornada-1-mestre-escolhe')
  await cartao.getByRole('button', { name: 'Pronto', exact: true }).click()

  // 2. Ele assiste em tela cheia, e o cartão continua lá quando ela fecha.
  const verNoMestre = await medirNoAr(mestre, 'mestre vê', noAr(mestre), () => cartao.getByRole('button', { name: /^Ver a animação/ }).click())
  await pularEFechar(mestre)
  await expect(cartao).toBeVisible()

  // 3. "Fazer agora": a Bia não tocou em nada, e a animação entra na tela dela.
  // Com o Livro já na página Ficha, as abas estão à vista e o botão diz "Menos escolhas".
  const mais = cartao.getByRole('button', { name: 'Mais escolhas' })
  if (await mais.isVisible()) await mais.click()
  await mestre.getByRole('tab', { name: 'O que acontece', exact: true }).click()
  if (FOTOS !== '') {
    const escolhas = mestre.locator('.lb-cenario-secao')
    await escolhas.locator('summary', { hasText: 'Mais escolhas' }).click()
    await escolhas.getByRole('slider', { name: 'Volume' }).scrollIntoViewIfNeeded()
    await foto(mestre, 'jornada-1b-mestre-mais-escolhas')
  }
  await mestre.getByRole('button', { name: 'Mais uma frase' }).click()
  const fazerAgora = mestre.getByRole('button', { name: 'Fazer agora' })
  const revelada = await medirNoAr(bia, 'a Bia vê, revelada', noAr(bia), () => fazerAgora.click())
  await foto(bia, 'jornada-2-jogadora-no-ar')
  await expect(bia.getByText(TEXTO), 'o cartão espera a animação').toBeHidden()
  await bia.getByRole('button', { name: 'Pular', exact: true }).click()
  await expect(bia.getByRole('button', { name: 'Fechar', exact: true })).toBeVisible()
  await foto(bia, 'jornada-3-jogadora-pulou')
  await bia.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(bia.getByText(TEXTO)).toBeVisible()
  // O papel ainda está pousando.
  if (FOTOS !== '') await bia.waitForTimeout(700)
  await foto(bia, 'jornada-4-jogadora-cartao')

  // 4. Ela toca no pino: já viu este lugar, então é a versão de 1 segundo, e o Esc fecha.
  await bia.keyboard.press('Escape')
  await expect(bia.getByText(TEXTO)).toBeHidden()
  await clicarNoPino(bia, pino)
  await expect(noAr(bia)).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Fechar', exact: true }), 'a versão curta para sozinha em 1 segundo').toBeVisible({ timeout: 4000 })
  await bia.keyboard.press('Escape')
  await expect(noAr(bia)).toBeHidden()

  // 5. A TV, no lugar da página da Bia: duas páginas de cada vez na máquina. O aparelho dela segue dizendo "estou aqui", e para o mestre ela
  // continua na mesa; sem ninguém na cena, a TV não teria o que tocar.
  await mestre.getByRole('tab', { name: 'Mesa', exact: true }).click()
  await mestre.getByRole('button', { name: /^Tela da mesa/ }).click()
  const endereco = await mestre.getByText(/[?&]chave=/).innerText()
  await mestre.getByRole('combobox', { name: 'Cena na tela' }).selectOption({ label: AVENTURA })
  rede.sockets.delete('c-bia')
  await fecharAsJogadoras()
  estouAqui = setInterval(() => {
    void mestre.evaluate(() => window.__apEmitirTauri?.('net:message', { clientId: 'c-bia', msg: { type: 'ping' } })).catch(() => undefined)
  }, 1500)
  const tv = await tvEntra(browser, baseURL, rede, { clientId: 'c-tv', endereco: endereco.trim(), viewport: TELA })
  await expect(canvasDoMapa(tv)).toHaveAttribute('data-camera', /\d/, { timeout: ESPERA })
  await mestre.getByRole('tab', { name: 'Ficha', exact: true }).click()
  await fazerAgora.click()
  await expect(noAr(tv), 'a revelação para todos toca na TV').toBeVisible()
  await tv.waitForTimeout(1800)
  await foto(tv, 'jornada-5-tv-no-ar')

  if (FOTOS === '') return
  writeFileSync(`${FOTOS}/medidas.json`, JSON.stringify({ preparoDela, preparoDoMestre, verNoMestre, revelada }, null, 2))
  expect(preparoDela.maiorTarefaComOMapaMs, 'o preparo dela acaba atrás da tela de espera').toBeLessThan(TAREFA_LONGA_MS)
  expect(Math.max(verNoMestre.maiorTarefaMs, revelada.maiorTarefaMs), 'abrir a animação não para a página').toBeLessThan(TAREFA_LONGA_MS)
})

test('num mapa de 200 x 200 casas, as catorze abrem sem parar a página, e a mais pesada também na tela dela', async ({ page: mestre, browser, baseURL }) => {
  test.skip(FOTOS === '', 'só mede: precisa de LUGAR_FOTOS')
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(60_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const { mapa, pino } = mapaGrande()
  await olharDesdeOComeco(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(mapa), aventura: AVENTURA, codigo: 'LUGAR2', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 60_000, antesDeAbrir: olharDesdeOComeco })
  bia.setDefaultTimeout(60_000)
  const delaPronta = esperarAPlaca(bia)
  await mestreAtribui(mestre, BIA, LARA)
  const preparoDela = await lerOPreparo(bia, await delaPronta)

  await clicarNoPino(mestre, pino)
  const cartao = mestre.getByRole('dialog', { name: 'O pino' })
  await expect(cartao).toBeVisible()
  const preparoDoMestre = await lerOPreparo(mestre, await esperarAPlaca(mestre))

  const noMestre: Record<string, Awaited<ReturnType<typeof medirNoAr>>> = {}
  for (const { id, nome } of LUGARES) {
    await cartao.getByRole('button', { name: / a animação do lugar$/ }).click()
    await cartao.getByRole('radiogroup', { name: 'Animação do lugar' }).getByRole('radio', { name: nome }).click()
    await cartao.getByRole('button', { name: 'Pronto', exact: true }).click()
    noMestre[id] = await medirNoAr(mestre, id, noAr(mestre), () => cartao.getByRole('button', { name: /^Ver a animação/ }).click())
    await pularEFechar(mestre)
  }

  const [pesada] = [...LUGARES].sort((a, b) => (noMestre[b.id]?.maiorTarefaMs ?? 0) - (noMestre[a.id]?.maiorTarefaMs ?? 0) || (noMestre[b.id]?.p95Ms ?? 0) - (noMestre[a.id]?.p95Ms ?? 0))
  if (pesada === undefined) throw new Error('sem animações')
  await cartao.getByRole('button', { name: 'Trocar a animação do lugar' }).click()
  await cartao.getByRole('radiogroup', { name: 'Animação do lugar' }).getByRole('radio', { name: pesada.nome }).click()
  await chegarPerto(bia, pino)
  const nela = await medirNoAr(bia, `a Bia vê ${pesada.id}`, noAr(bia), () => clicarNoPino(bia, pino))
  await foto(bia, 'mapa-grande-jogadora-no-ar')

  writeFileSync(`${FOTOS}/medidas-mapa-grande.json`, JSON.stringify({ casas: `${LADO_DO_GRANDE} x ${LADO_DO_GRANDE}`, preparoDela, preparoDoMestre, noMestre, nela: { animacao: pesada.id, ...nela } }, null, 2))
  expect(preparoDela.maiorTarefaComOMapaMs, 'o preparo dela acaba atrás da tela de espera').toBeLessThan(TAREFA_LONGA_MS)
  expect(Math.max(nela.maiorTarefaMs, ...Object.values(noMestre).map(({ maiorTarefaMs }) => maiorTarefaMs)), 'nenhuma das catorze para a página ao abrir').toBeLessThan(TAREFA_LONGA_MS)
})
