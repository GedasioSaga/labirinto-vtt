// A ANIMAÇÃO DO LUGAR (M84), só com cliques e teclas, pela mesa online:
//  1. no cartão da passagem, o mestre abre a bandeja, escolhe a "Porta dupla" e assiste em tela cheia;
//  2. a Bia toca na passagem: a animação toca, ela pula, fecha e lê o cartão;
//  3. ela toca de novo: agora é a versão de 1 segundo, e o Esc a dispensa.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). O mapa vem do arquivo; o resto é gesto, sem mexer em store.
// O que vai e o que não vai no fio dela está em `src/net/hostBridge.animacaoDoLugar.test.ts`.
//
// COMO RODAR: LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-animacao-do-lugar.spec.ts --workers=1
// Com LUGAR_FOTOS=<pasta>, guarda as fotos em JPG e as medidas de cada tela em `medidas.json`.
import { writeFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { moldeDaIntencao, pinoDoMolde } from '../src/regras/pinos/molde'
import type { MapData, Token } from '../src/types/map'
import { canvasDoMapa } from './helpers/canvasDoMapa'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

const TELA = { width: 1366, height: 768 }
test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: TELA })

const FOTOS = process.env.LUGAR_FOTOS ?? ''
const [BIA, LARA] = ['Bia', 'Lara']
const AVENTURA = 'TESTE-CLAUDE Animação do lugar'
const CHAVE_DO_MAPA = 'map_animacao_do_lugar'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const ESPERA = 15_000
/** O instante forte da "Porta dupla": as duas folhas abertas pela metade. */
const PORTA_ENTREABERTA_MS = 1700
const NOME = 'O portão do norte'
const TEXTO = 'A dobradiça range como quem reclama.'
const PASSAGEM = { col: 11, row: 6 }

/** Um vale ao entardecer desenhado aqui mesmo: a imagem do pino, sem arquivo de ninguém. */
const VALE = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><defs><linearGradient id="c" x2="0" y2="1"><stop offset="0" stop-color="#355c7d"/><stop offset=".55" stop-color="#f2b277"/><stop offset="1" stop-color="#f8e2b0"/></linearGradient></defs><rect width="1280" height="800" fill="url(#c)"/><circle cx="900" cy="330" r="64" fill="#fff3cf"/><path d="M0 470 220 280 430 450 690 240 930 460 1100 340 1280 470V800H0Z" fill="#5b5470"/><path d="M0 600Q320 480 640 590T1280 560V800H0Z" fill="#3c5a4a"/><path d="M560 800Q600 660 700 610T760 560" stroke="#e8d3a0" stroke-width="26" fill="none"/><path d="M180 560h120v90H180zM170 560l70-56 70 56zM330 580h80v70h-80zM322 580l48-40 48 40z" fill="#8a5a44"/></svg>',
).toString('base64')}`

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 22, 12, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: 9.5 * GRADE, y: 6.5 * GRADE, size: 1, image: null, color: '#4e7fae' }
  const passagem = { ...pinoDoMolde(moldeDaIntencao('passagem'), 'pin-portao', { x: (PASSAGEM.col + 0.5) * GRADE, y: (PASSAGEM.row + 0.5) * GRADE }), nome: NOME, description: TEXTO, image: VALE }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 11 * GRADE, cy: 6 * GRADE, w: 22 * GRADE - 20, h: 12 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara],
    pins: [passagem],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const cena = { id: 'scene_animacao_do_lugar', name: AVENTURA, file: 'map.json' }
  const aventura = { version: 1, id: 'adv_animacao_do_lugar', name: AVENTURA, startSceneId: cena.id, scenes: [cena], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Clica na cabeça do pino, com a câmera já parada (ela desliza ao centralizar e ao abrir um cartão). */
async function clicarNaPassagem(page: Page): Promise<void> {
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
  await page.mouse.click(caixa.x + x + (PASSAGEM.col + 0.5) * GRADE * escala, caixa.y + y + (PASSAGEM.row + 0.5) * GRADE * escala - 12)
}

interface Medida {
  quadros: number
  p95Ms: number
  maiorTarefaMs: number
}
/** Os quadros e as tarefas longas desta página enquanto a animação toca. */
const medir = (page: Page, ms: number): Promise<Medida> =>
  page.evaluate(async (duracao) => {
    const tarefas: number[] = []
    const olho = new PerformanceObserver((lista) => lista.getEntries().forEach(({ duration }) => tarefas.push(duration)))
    olho.observe({ entryTypes: ['longtask'] })
    const quadros: number[] = []
    const fim = performance.now() + duracao
    await new Promise<void>((segue) => {
      let antes = performance.now()
      const andar = (agora: number): void => {
        quadros.push(agora - antes)
        antes = agora
        if (agora < fim) requestAnimationFrame(andar)
        else segue()
      }
      requestAnimationFrame(andar)
    })
    olho.disconnect()
    const emOrdem = [...quadros].sort((a, b) => a - b)
    return { quadros: quadros.length, p95Ms: Math.round((emOrdem[Math.floor(emOrdem.length * 0.95)] ?? 0) * 10) / 10, maiorTarefaMs: Math.round(Math.max(0, ...tarefas)) }
  }, ms)

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${nome}.jpg`, type: 'jpeg', quality: 82 })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre escolhe a Porta dupla no cartão; a Bia vê, pula, lê o cartão, e da segunda vez vê a de 1 segundo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'LUGAR1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(ESPERA)
  await mestreAtribui(mestre, BIA, LARA)

  // 1. O mestre: a bandeja no cartão do pino, a Porta dupla (a que combina com uma passagem) e a tela cheia.
  await clicarNaPassagem(mestre)
  const cartao = mestre.getByRole('dialog', { name: 'O pino' })
  await cartao.getByRole('button', { name: 'Escolher' }).click()
  const bandeja = cartao.getByRole('radiogroup', { name: 'Animação do lugar' })
  await expect(bandeja.getByRole('radio', { name: 'Nenhuma' })).toHaveAttribute('aria-checked', 'true')
  await bandeja.getByRole('radio', { name: 'Porta dupla' }).click()
  await expect(bandeja.getByRole('radio', { name: 'Porta dupla' })).toHaveAttribute('aria-checked', 'true')
  if (FOTOS !== '') await expect(bandeja.locator('.lb-mini-lugar__tela[data-pronta="true"]')).toHaveCount(14, { timeout: 60_000 })
  await foto(mestre, 'mestre-bandeja-no-cartao')
  await cartao.getByRole('button', { name: 'Pronto', exact: true }).click()

  // 2. As duas telas ao mesmo tempo: o mestre assiste, a Bia toca na passagem.
  const [delaNoAr, doMestreNoAr] = [bia.locator('.lb-lugar[data-no-ar="true"]'), mestre.locator('.lb-lugar[data-no-ar="true"]')]
  await cartao.getByRole('button', { name: /^Ver a animação/ }).click()
  await clicarNaPassagem(bia)
  await expect(doMestreNoAr).toBeVisible()
  await expect(delaNoAr).toBeVisible()
  if (FOTOS === '') await bia.getByRole('button', { name: 'Pular' }).click()
  else {
    const medidas = Promise.all([medir(mestre, 3200), medir(bia, 3200)])
    const [doMestre, dela] = await medidas
    writeFileSync(`${FOTOS}/medidas.json`, JSON.stringify({ doMestre, dela }, null, 2))
  }
  await expect(bia.getByRole('button', { name: 'Fechar' })).toBeVisible()
  await expect(bia.getByText(TEXTO), 'o cartão espera a animação').toBeHidden()
  await foto(bia, 'jogadora-fim')
  await bia.getByRole('button', { name: 'Fechar' }).click()
  await expect(bia.getByText(TEXTO)).toBeVisible()
  await mestre.keyboard.press('Escape')
  await mestre.keyboard.press('Escape')
  await expect(doMestreNoAr).toBeHidden()

  // 3. De novo: a versão de 1 segundo, e o Esc fecha.
  await bia.keyboard.press('Escape')
  await clicarNaPassagem(bia)
  await expect(delaNoAr).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Fechar' }), 'a versão curta para sozinha em 1 segundo').toBeVisible({ timeout: 4000 })
  await bia.keyboard.press('Escape')
  await expect(delaNoAr).toBeHidden()

  // As duas juntas no instante forte, para a prova.
  if (FOTOS === '') return
  await cartao.getByRole('button', { name: /^Ver a animação/ }).click()
  await expect(doMestreNoAr).toBeVisible()
  await mestre.waitForTimeout(PORTA_ENTREABERTA_MS)
  await foto(mestre, 'mestre-tela-cheia')
})
