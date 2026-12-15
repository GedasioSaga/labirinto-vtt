// O CRONÔMETRO, jornada por cliques (docs/planos/mecanicas-novas/PLANO.md, seção 5; pedido do dono em PEDIDOS.md,
// "Mais 3 ideias aceitas": "pode colocar um contagem regressiva de uma cronometro"). Pela mesa online:
//  1. a Bia joga com a Lara na cena do mestre;
//  2. o mestre abre "Cronômetro" no topo da sala, escreve 00:10, "Bomba", liga "Mostrar frase" (A ponte desaba!),
//     "Tremer a tela", "Pausar a cena" e "Trocar o estado do mundo" (Maré vira baixa), "Criar" e "Começar";
//  3. o mestre vê o relógio contar no cartão; a Bia vê "Bomba" contando no alto da tela;
//  4. no zero a Bia lê "A ponte desaba!" e o mapa treme junto da frase, um evento só: nenhum recado "Tudo treme!"
//     (conselho, volta 4); a pílula diz "Cena parada" (nunca "o outro grupo"); no mestre a cena fica pausada (Grupo) e
//     a Maré está baixa (Aventura);
//  5. um 2º cronômetro, "Gás" (pelo "Novo cronômetro" recolhido), com frase e tremor mas SEGURADO: zera sem frase e sem abalo;
//  6. o mestre dispensa a Bomba zerada pela pastilha do topo: a pílula some do mestre e a placa some da Bia (volta 4);
//  7. um 3º, "Muralha", só com o tremor (sem frase): o zero dá o recado "Tudo treme!", que abre abaixo da pilha, na área
//     livre do mapa (8 px depois do painel aberto, sem cobrir o "Ficha").
//  O pop do mestre não corta nem rola, nem com o formulário aberto por cima da lista.
//
// PROVAS (regra de teste de jogos), em docs/design/mecanicas/cronometro/: prints de layout a 1280x800 (mestre criando,
// mestre vendo contar, jogadora vendo contar, o zero com frase e tremor, o formulário aberto com a lista, a pastilha
// zerada que dispensa), a folha de contato de 12 quadros do número com o tempo embaixo, o gráfico do zero (a cada
// 0,1 s: a escala do número de 00:03 a 00:01 e o deslocamento do mapa no zero, com as propriedades viradas teste),
// o desempenho na tela da Bia durante a contagem (p95 do quadro e a maior tarefa longa) e o som do tique: 10 tiques
// renderizados offline com o mesmo `montarTique` da página, no volume padrão e no máximo (os .wav + medidas). Só cliques e digitação: sem setState.
//
// COMO RODAR (de client/, porta própria para não brigar com outra árvore):
//   LAB_PORTA=1487 LAB_NAVEGADOR=<chrome.exe do chromium-1243> npx playwright test e2e/cronometro-jornada.spec.ts --workers=1
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CRONO1'
const BIA = 'Bia'
const LARA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Cronometro'
const ID_CENA = 'scene_cronometro'
const CHAVE_DO_MAPA = 'map_cronometro'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const FRASE = 'A ponte desaba!'
const FRASE_SEGURADA = 'Gás!'
const TREMOR = 'Tudo treme!'
// O playwright roda de client/ (playwright.config.ts), como em b10i-quanto-dura-1280.spec.ts.
const PROVAS = '../docs/design/mecanicas/cronometro'
const TAXA_DO_SOM = 48_000

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: 7 * GRADE + 25, y: 4 * GRADE + 25, size: 1, image: null, color: '#3cff00' }
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }], tokens: [lara] }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const estados = [{ id: 'est_mare', nome: 'Maré', valores: ['alta', 'baixa'], atual: 'alta' }]
  const aventura = { version: 1, id: 'adv_cronometro', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2, estados }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface Medida {
  quadros: number[]
  longas: number[]
  ligada: boolean
}

/** Liga, na página da Bia, o registro dos quadros (rAF) e das tarefas longas. */
async function ligarMedida(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const medida: Medida = { quadros: [], longas: [], ligada: true }
    Reflect.set(window, '__medidaDoCronometro', medida)
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) medida.longas.push(entrada.duration)
    }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now()
    const passo = (agora: number) => {
      medida.quadros.push(agora - antes)
      antes = agora
      if (medida.ligada) requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  })
}

async function lerMedida(pagina: Page): Promise<{ p95: number; quadros: number; maiorLonga: number; longas: number }> {
  return pagina.evaluate(() => {
    const medida = Reflect.get(window, '__medidaDoCronometro') as Medida // as: é o objeto que ligarMedida pôs na mesma página logo antes; a página não tem tipo para ele
    medida.ligada = false
    const quadros = medida.quadros.slice(1).sort((a, b) => a - b)
    const p95 = quadros[Math.min(quadros.length - 1, Math.floor(quadros.length * 0.95))] ?? 0
    return { p95, quadros: quadros.length, maiorLonga: Math.max(0, ...medida.longas), longas: medida.longas.length }
  })
}

interface AmostraDoZero {
  /** `performance.now()` da página da Bia. */
  t: number
  /** A escala do número da Bomba (o tique dos últimos 10 s); 1 = em repouso. */
  escala: number
  /** O deslocamento do invólucro do mapa (`.pp-mapa-tremor`), em px. */
  dx: number
  dy: number
  /** O que o número mostra ("00:03") e o estado da placa (`urgente`, `zerou`). */
  texto: string
  estado: string
}

interface RegistroDoZero {
  amostras: AmostraDoZero[]
  ligado: boolean
}

/** Liga, na página da Bia, uma amostra por quadro: a escala do número da Bomba e o deslocamento do mapa. */
async function ligarGrafico(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const registro: RegistroDoZero = { amostras: [], ligado: true }
    Reflect.set(window, '__graficoDoZero', registro)
    const matriz = (elemento: Element | null): DOMMatrixReadOnly | null => {
      if (elemento === null) return null
      const transform = getComputedStyle(elemento).transform
      return transform === 'none' || transform === '' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform)
    }
    const passo = () => {
      if (!registro.ligado) return
      // A placa existe só enquanto a Bomba está na mesa: sem ela, o número em repouso.
      const placa = document.querySelector('.crono[aria-label^="Bomba"]')
      const numero = placa === null ? null : placa.querySelector('.crono__numero')
      const mapa = matriz(document.querySelector('.pp-mapa-tremor'))
      registro.amostras.push({
        t: performance.now(),
        escala: matriz(numero)?.a ?? 1,
        dx: mapa?.e ?? 0,
        dy: mapa?.f ?? 0,
        texto: numero?.textContent ?? '',
        estado: placa?.getAttribute('data-estado') ?? '',
      })
      requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  })
}

async function lerGrafico(pagina: Page): Promise<AmostraDoZero[]> {
  return pagina.evaluate(() => {
    const registro = Reflect.get(window, '__graficoDoZero') as RegistroDoZero // as: é o objeto que ligarGrafico pôs na mesma página logo antes; a página não tem tipo para ele
    registro.ligado = false
    return registro.amostras
  })
}

/** A janela do gráfico, em s a partir do zero na placa da Bia: do 00:03 (com folga) até o mapa parar de tremer. */
const GRAFICO_DE_S = -3.2
const GRAFICO_ATE_S = 1.6
const FAIXA_DO_GRAFICO_S = 0.1

interface FaixaDoGrafico {
  /** Início da faixa de 0,1 s, em s a partir do zero. */
  t: number
  /** O maior desvio da faixa (`null` = nenhuma amostra nela). */
  escala: number | null
  deslocamento: number | null
  numero: string
}

/** Uma faixa a cada 0,1 s: em cada uma, a amostra mais longe do repouso (o pico do tique de 180 ms não se perde). */
function faixasDe100ms(amostras: readonly AmostraDoZero[], zero: number): FaixaDoGrafico[] {
  const faixas: FaixaDoGrafico[] = []
  const quantas = Math.round((GRAFICO_ATE_S - GRAFICO_DE_S) / FAIXA_DO_GRAFICO_S)
  for (let i = 0; i < quantas; i += 1) {
    const de = GRAFICO_DE_S + i * FAIXA_DO_GRAFICO_S
    const dentro = amostras.filter((amostra) => {
      const t = (amostra.t - zero) / 1000
      return t >= de && t < de + FAIXA_DO_GRAFICO_S
    })
    const t = Number(de.toFixed(1))
    const primeira = dentro[0]
    if (primeira === undefined) {
      faixas.push({ t, escala: null, deslocamento: null, numero: '' })
      continue
    }
    const escala = dentro.reduce((pico, amostra) => (Math.abs(amostra.escala - 1) > Math.abs(pico - 1) ? amostra.escala : pico), 1)
    const deslocamento = Math.max(...dentro.map((amostra) => Math.hypot(amostra.dx, amostra.dy)))
    faixas.push({ t, escala: Number(escala.toFixed(4)), deslocamento: Number(deslocamento.toFixed(2)), numero: primeira.texto })
  }
  return faixas
}

/** As cores do gráfico (paleta de referência do dataviz, modo claro): uma série por painel, tinta de texto nos rótulos. */
const COR = { serie: '#257de0', superficie: '#ffffff', tinta: '#191919', tintaFraca: '#666666', grade: '#e7e7e7', eixo: '#c2c2c2' }

/** Um painel: a linha das faixas (quebrada onde não houve amostra), os pontos, a grade e os rótulos do eixo y. */
function painelDoGrafico(faixas: readonly FaixaDoGrafico[], valor: (faixa: FaixaDoGrafico) => number | null, topo: number, escalaY: { de: number; ate: number; marcas: number[]; formato: (v: number) => string }, titulo: string): string {
  const LARGURA = 960
  const ESQUERDA = 64
  const DIREITA = 24
  const ALTURA = 180
  const x = (t: number) => ESQUERDA + ((t + FAIXA_DO_GRAFICO_S / 2 - GRAFICO_DE_S) / (GRAFICO_ATE_S - GRAFICO_DE_S)) * (LARGURA - ESQUERDA - DIREITA)
  const xDoInstante = (t: number) => ESQUERDA + ((t - GRAFICO_DE_S) / (GRAFICO_ATE_S - GRAFICO_DE_S)) * (LARGURA - ESQUERDA - DIREITA)
  const y = (v: number) => topo + ALTURA - ((Math.min(escalaY.ate, Math.max(escalaY.de, v)) - escalaY.de) / (escalaY.ate - escalaY.de)) * ALTURA
  const partes: string[] = [`<text x="${ESQUERDA}" y="${topo - 14}" fill="${COR.tinta}" font-size="14" font-weight="600">${titulo}</text>`]
  for (const marca of escalaY.marcas) {
    partes.push(`<line x1="${ESQUERDA}" x2="${LARGURA - DIREITA}" y1="${y(marca)}" y2="${y(marca)}" stroke="${COR.grade}" stroke-width="1"/>`)
    partes.push(`<text x="${ESQUERDA - 8}" y="${y(marca) + 4}" fill="${COR.tintaFraca}" font-size="11" text-anchor="end">${escalaY.formato(marca)}</text>`)
  }
  // Os segundos que a placa mostra: uma linha por virada, mais forte no zero.
  const viradas: readonly (readonly [number, string])[] = [[-3, '00:03'], [-2, '00:02'], [-1, '00:01'], [0, '00:00 (zero)'], [1, '+1 s']]
  for (const [t, rotulo] of viradas) {
    partes.push(`<line x1="${xDoInstante(t)}" x2="${xDoInstante(t)}" y1="${topo}" y2="${topo + ALTURA}" stroke="${t === 0 ? COR.eixo : COR.grade}" stroke-width="1"/>`)
    partes.push(`<text x="${xDoInstante(t) + 4}" y="${topo + ALTURA + 16}" fill="${COR.tintaFraca}" font-size="11">${rotulo}</text>`)
  }
  for (let i = 0; i <= Math.round((GRAFICO_ATE_S - GRAFICO_DE_S) / FAIXA_DO_GRAFICO_S); i += 1) {
    const xi = xDoInstante(GRAFICO_DE_S + i * FAIXA_DO_GRAFICO_S)
    partes.push(`<line x1="${xi}" x2="${xi}" y1="${topo + ALTURA}" y2="${topo + ALTURA + 4}" stroke="${COR.eixo}" stroke-width="1"/>`)
  }
  partes.push(`<line x1="${ESQUERDA}" x2="${LARGURA - DIREITA}" y1="${topo + ALTURA}" y2="${topo + ALTURA}" stroke="${COR.eixo}" stroke-width="1"/>`)
  let trecho: string[] = []
  const trechos: string[][] = []
  for (const faixa of faixas) {
    const v = valor(faixa)
    if (v === null) {
      if (trecho.length > 0) trechos.push(trecho)
      trecho = []
      continue
    }
    trecho.push(`${x(faixa.t).toFixed(1)},${y(v).toFixed(1)}`)
  }
  if (trecho.length > 0) trechos.push(trecho)
  for (const pontos of trechos) partes.push(`<polyline points="${pontos.join(' ')}" fill="none" stroke="${COR.serie}" stroke-width="2" stroke-linejoin="round"/>`)
  for (const faixa of faixas) {
    const v = valor(faixa)
    if (v !== null) partes.push(`<circle cx="${x(faixa.t).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" fill="${COR.serie}" stroke="${COR.superficie}" stroke-width="2"/>`)
  }
  return partes.join('')
}

/** O gráfico do zero numa página só: dois painéis com o mesmo eixo do tempo (duas medidas, nunca dois eixos y). */
function desenharGrafico(faixas: readonly FaixaDoGrafico[]): string {
  const escala = painelDoGrafico(faixas, (faixa) => faixa.escala, 96, { de: 1, ate: 1.1, marcas: [1, 1.04, 1.08], formato: (v) => `${v.toFixed(2)}×` }, 'Escala do número da placa (o tique de cada segundo, de 00:03 a 00:01)')
  const mapa = painelDoGrafico(faixas, (faixa) => faixa.deslocamento, 372, { de: 0, ate: 10, marcas: [0, 4, 8], formato: (v) => `${v} px` }, 'Deslocamento do mapa no zero (o tremor junto da frase)')
  const subtitulo = 'Tela da Bia, 1280x800. Uma amostra por quadro, resumida em faixas de 0,1 s (cada ponto é o maior desvio da faixa). Tempo a partir do zero na placa.'
  return `<!doctype html><html><body style="margin:0;background:${COR.superficie};font-family:system-ui,sans-serif"><svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600"><text x="64" y="30" fill="${COR.tinta}" font-size="17" font-weight="600">O zero do cronômetro, a cada 0,1 s</text><text x="64" y="52" fill="${COR.tintaFraca}" font-size="12">${subtitulo}</text>${escala}${mapa}</svg></body></html>`
}

/** Preenche o "Novo cronômetro" do pop até a frase. */
async function escreverCronometro(painel: Locator, tempo: string, rotulo: string, frase: string): Promise<void> {
  const campoDoTempo = painel.getByLabel('Tempo (mm:ss)')
  await campoDoTempo.click()
  await campoDoTempo.press('Control+a')
  await campoDoTempo.pressSequentially(tempo, { delay: 20 })
  await painel.getByLabel('Rótulo').pressSequentially(rotulo, { delay: 20 })
  await painel.getByRole('switch', { name: 'Mostrar frase' }).click()
  await painel.getByRole('textbox', { name: 'Frase', exact: true }).pressSequentially(frase, { delay: 10 })
}

/** O som do tique: 10 tiques (os últimos 10 s), renderizados offline pelo mesmo `montarTique` da página. */
async function renderizarTiques(pagina: Page, volume: number): Promise<number[]> {
  return pagina.evaluate(
    async ({ taxa, volume }) => {
      const { montarTique } = await import('/src/player/pagina/somDoTique.ts')
      const contexto = new OfflineAudioContext(1, taxa * 10, taxa)
      for (let i = 0; i < 10; i += 1) montarTique(contexto, 0.05 + i, volume)
      const buffer = await contexto.startRendering()
      return Array.from(buffer.getChannelData(0))
    },
    { taxa: TAXA_DO_SOM, volume },
  )
}

type Caixa = { x: number; y: number; width: number; height: number }

async function caixaDe(alvo: Locator, nome: string): Promise<Caixa> {
  const caixa = await alvo.boundingBox()
  if (caixa === null) throw new Error(`${nome}: fora da tela`)
  return caixa
}

function seCruzam(a: Caixa, b: Caixa): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre cria 10 s com frase, tremor, pausa e estado; a Bia vê contar e o zero; o 2º, segurado, zera calado; o zerado se dispensa; sem frase, o tremor é o recado', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PROVAS, { recursive: true })
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)

  // 2. O mestre cria a Bomba pelo topo da sala, com as quatro ações ligadas. O print 01 é o pop inteiro, sem rolar:
  //    a moldura do "Ao zerar" fecha antes do Criar.
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  const painel = mestre.getByRole('dialog', { name: 'Cronômetro' })
  await escreverCronometro(painel, '00:10', 'Bomba', FRASE)
  await painel.getByRole('switch', { name: 'Tremer a tela' }).click()
  await painel.getByRole('switch', { name: 'Pausar a cena' }).click()
  await painel.getByRole('switch', { name: 'Trocar estado' }).click()
  await painel.getByRole('combobox', { name: 'Estado', exact: true }).selectOption({ label: 'Maré' })
  await painel.getByRole('combobox', { name: 'Vira', exact: true }).selectOption({ label: 'baixa' })
  const criar = painel.getByRole('button', { name: 'Criar', exact: true })
  await expect(criar, 'Criar à vista sem rolar').toBeInViewport({ ratio: 1 })
  const moldura = await caixaDe(painel.getByRole('group', { name: /^Ao zerar/ }), 'Ao zerar')
  expect(moldura.y + moldura.height, 'a moldura do "Ao zerar" fecha antes do Criar').toBeLessThanOrEqual((await caixaDe(criar, 'Criar')).y)
  await mestre.screenshot({ path: `${PROVAS}/01-mestre-criando.png` })
  await criar.click()
  const cartao = painel.getByRole('region', { name: 'Cronômetro Bomba' })
  await cartao.getByRole('button', { name: 'Começar', exact: true }).click()
  const comecou = Date.now()
  await ligarMedida(bia)

  // 3. A Bia vê "Bomba" contando. A folha de contato vai do 00:10 ao zero, com a frase do zero inteira.
  //    No meio da contagem, o mestre: o relógio do cartão andou e o "Novo cronômetro" ficou recolhido
  //    numa linha, nada cortado (print 04). Sem esperar o tique do mestre, para não atrasar os quadros.
  await expect(bia.getByRole('timer', { name: /^Bomba: 00:\d\d/ }), 'a Bia deveria ver a Bomba contando').toBeVisible({ timeout: ESPERA })
  const placa = await caixaDe(bia.locator('.crono-pilha'), 'a placa da Bia')
  const centro = placa.x + placa.width / 2
  // Largo o bastante para a placa com a frase e a borda direita do painel.
  const recorte = { x: centro - 280, y: 0, width: 560, height: 260 }
  const quadros: { imagem: string; ms: number }[] = []
  // No meio de cada segundo: a vista da Bia conta a partir de quando a mensagem chega, uns décimos depois do clique.
  for (const momento of [600, 1_600, 2_600, 3_600, 4_600, 5_600, 6_600, 7_600, 8_600, 9_600, 10_800, 11_500]) {
    const espera = comecou + momento - Date.now()
    if (espera > 0) await bia.waitForTimeout(espera)
    quadros.push({ imagem: (await bia.screenshot({ clip: recorte, animations: 'allow' })).toString('base64'), ms: Date.now() - comecou })
    if (momento === 3_600) await bia.screenshot({ path: `${PROVAS}/02-jogadora-vendo-contar.png` })
    // Por volta do 00:04 na placa da Bia: liga a amostra do gráfico do zero (do 00:03 até o mapa parar de tremer).
    if (momento === 6_600) await ligarGrafico(bia)
    if (momento === 4_600) {
      await expect(cartao.getByRole('timer'), 'o relógio do mestre anda').not.toHaveText('00:10')
      await expect(cartao, 'o cartão inteiro à vista').toBeInViewport({ ratio: 1 })
      await expect(painel.getByRole('button', { name: /Novo cronômetro/ }), 'o formulário recolhido numa linha').toBeInViewport({ ratio: 1 })
      await mestre.screenshot({ path: `${PROVAS}/04-mestre-vendo-contar.png` })
    }
  }
  expect(quadros[0]?.ms ?? Infinity, 'o 1º quadro da folha ainda no 00:10').toBeLessThan(1_000)

  // 4. No zero: a frase e o mapa que treme junto dela, um evento só (conselho, volta 4): nenhum recado "Tudo treme!".
  //    A pílula diz "Cena parada". O gráfico do zero: o tique cresce o número uma vez por segundo e volta ao tamanho; o
  //    mapa fica parado enquanto conta, treme no zero e para de novo.
  await expect(bia.getByRole('alert').filter({ hasText: FRASE }), 'a Bia deveria ler a frase do zero').toBeVisible({ timeout: ESPERA })
  await expect(bia.getByRole('timer', { name: 'Bomba: acabou o tempo' })).toBeVisible()
  await bia.waitForTimeout(GRAFICO_ATE_S * 1000)
  const amostras = await lerGrafico(bia)
  await expect(bia.locator('.pp-note').filter({ hasText: TREMOR }), 'com a frase, o tremor não manda recado próprio').toHaveCount(0)
  const medida = await lerMedida(bia)
  const pilula = bia.locator('.pp-notice--pause')
  await expect(pilula, 'a pausa do cronômetro diz "Cena parada"').toHaveText('Cena parada', { timeout: ESPERA })
  await expect(pilula).not.toContainText('grupo')
  await bia.screenshot({ path: `${PROVAS}/03-o-zero.png` })
  const zero = amostras.find((amostra) => amostra.estado === 'zerou')?.t
  if (zero === undefined) throw new Error('a amostra do gráfico não viu a placa zerar')
  for (const texto of ['00:03', '00:02', '00:01']) {
    const escalas = amostras.filter((amostra) => amostra.texto === texto && amostra.estado === 'urgente').map((amostra) => amostra.escala)
    expect(Math.max(...escalas), `${texto}: o tique cresce o número`).toBeGreaterThanOrEqual(1.03)
    expect(Math.min(...escalas), `${texto}: e o número volta ao tamanho antes do próximo`).toBeLessThanOrEqual(1.002)
  }
  const deslocamento = (amostra: AmostraDoZero) => Math.hypot(amostra.dx, amostra.dy)
  const contando = amostras.filter((amostra) => amostra.t < zero && amostra.t >= zero + GRAFICO_DE_S * 1000)
  const noZero = amostras.filter((amostra) => amostra.t >= zero && amostra.t < zero + GRAFICO_ATE_S * 1000)
  expect(Math.max(...contando.map(deslocamento)), 'o mapa parado enquanto conta').toBeLessThanOrEqual(0.5)
  expect(Math.max(...noZero.map(deslocamento)), 'o mapa treme no zero, junto da frase').toBeGreaterThanOrEqual(3)
  const ultimaNoZero = noZero.at(-1)
  if (ultimaNoZero === undefined) throw new Error('a amostra do gráfico parou antes do zero')
  expect(deslocamento(ultimaNoZero), 'e para de tremer').toBeLessThanOrEqual(0.5)

  // 4b. No mestre: zerou, a cena pausada (Grupo) e a Maré baixa (Aventura).
  await expect(cartao.getByText('Zerou', { exact: true }), 'o cartão do mestre deveria dizer que zerou').toBeVisible({ timeout: ESPERA })
  await mestre.keyboard.press('Escape')
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await expect(mestre.getByRole('button', { name: `Pausar a cena ${AVENTURA}` }), 'a ação do zero: a cena pausada no mestre').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  await mestre.getByRole('tab', { name: 'Aventura' }).click()
  const secaoDoEstado = mestre.getByRole('button', { name: 'Estado do mundo', exact: true })
  if ((await secaoDoEstado.getAttribute('aria-expanded')) !== 'true') await secaoDoEstado.click()
  await expect(mestre.getByRole('group', { name: 'Maré' }).getByRole('radio', { name: 'baixa' }), 'a ação do zero: a Maré virou baixa').toBeChecked({ timeout: ESPERA })

  // 5. O 2º, "Gás", com frase e tremor, mas segurado: zera sem frase e sem abalo novo.
  const tremoresAntes = await bia.getByText(TREMOR).count()
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  await painel.getByRole('button', { name: /Novo cronômetro/ }).click()
  // O formulário abre no lugar dos cartões, com Cancelar e o foco no Tempo, sem nada cortado (print 05).
  await expect(painel.getByRole('region', { name: 'Cronômetro Bomba' }), 'aberto, o formulário toma o lugar dos cartões').toHaveCount(0)
  await expect(painel.getByLabel('Tempo (mm:ss)'), 'o foco vai ao Tempo').toBeFocused()
  await expect(painel.getByRole('button', { name: 'Cancelar', exact: true })).toBeInViewport({ ratio: 1 })
  await expect(painel.getByRole('region', { name: 'Novo cronômetro' }), 'o formulário inteiro à vista').toBeInViewport({ ratio: 1 })
  await mestre.screenshot({ path: `${PROVAS}/05-mestre-novo-com-lista.png` })
  await escreverCronometro(painel, '00:03', 'Gás', FRASE_SEGURADA)
  await painel.getByRole('switch', { name: 'Tremer a tela' }).click()
  await expect(painel.getByRole('group', { name: /^Ao zerar/ }), 'aberto por cima dos cartões, o "Ao zerar" sem rolar').toBeInViewport({ ratio: 1 })
  await criar.click()
  const cartaoDoGas = painel.getByRole('region', { name: 'Cronômetro Gás' })
  await cartaoDoGas.getByRole('button', { name: 'Segurar', exact: true }).click()
  await expect(cartaoDoGas.getByRole('button', { name: 'Segurar', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await cartaoDoGas.getByRole('button', { name: 'Começar', exact: true }).click()
  await expect(bia.getByRole('timer', { name: 'Gás: acabou o tempo' }), 'o Gás zera na Bia').toBeVisible({ timeout: ESPERA })
  await expect(cartaoDoGas.getByText('Zerou: ações seguradas', { exact: true }), 'o mestre vê que segurou').toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(1_500)
  await expect(bia.getByRole('alert').filter({ hasText: FRASE_SEGURADA }), 'segurado: nenhuma frase').toHaveCount(0)
  expect(await bia.getByText(TREMOR).count(), 'segurado: nenhum abalo novo').toBe(tremoresAntes)

  // 6. O mestre dispensa a Bomba zerada pela pastilha do topo, sem abrir o painel (conselho, volta 4): a pílula some do
  //    mestre e a placa some da Bia; o Gás fica (print 06, com as duas pastilhas zeradas).
  await mestre.keyboard.press('Escape')
  await expect(painel, 'o pop fechado').toBeHidden()
  const dispensarBomba = mestre.getByRole('button', { name: 'Dispensar Bomba', exact: true })
  await expect(dispensarBomba, 'a pastilha da Bomba zerada é um botão').toBeVisible()
  await mestre.screenshot({ path: `${PROVAS}/06-mestre-dispensa.png` })
  await dispensarBomba.click()
  await expect(dispensarBomba, 'a pílula da Bomba some do mestre').toHaveCount(0)
  await expect(bia.getByRole('timer', { name: /^Bomba/ }), 'a placa da Bomba some da Bia').toHaveCount(0, { timeout: ESPERA })
  await expect(bia.getByRole('timer', { name: 'Gás: acabou o tempo' }), 'o Gás, não dispensado, fica').toBeVisible()

  // 7. Sem frase, o tremor é o recado de sempre: "Muralha", 00:02, só "Tremer a tela". O recado abre abaixo da pilha,
  //    na área livre do mapa (8 px depois do painel aberto), sem cobrir o "Ficha".
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  await painel.getByRole('button', { name: /Novo cronômetro/ }).click()
  const tempoDaMuralha = painel.getByLabel('Tempo (mm:ss)')
  await tempoDaMuralha.press('Control+a')
  await tempoDaMuralha.pressSequentially('00:02', { delay: 20 })
  await painel.getByLabel('Rótulo').pressSequentially('Muralha', { delay: 20 })
  await painel.getByRole('switch', { name: 'Tremer a tela' }).click()
  await criar.click()
  await painel.getByRole('region', { name: 'Cronômetro Muralha' }).getByRole('button', { name: 'Começar', exact: true }).click()
  const recado = bia.locator('.pp-note').filter({ hasText: TREMOR })
  await expect(recado, 'sem frase, o abalo do zero chega à Bia').toBeVisible({ timeout: ESPERA })
  await expect(bia.getByRole('timer', { name: 'Muralha: acabou o tempo' })).toBeVisible()
  // O cartão entra e sacode (160 ms + 300 ms): mede depois de parado.
  await bia.waitForTimeout(700)
  const pilhaNoZero = await caixaDe(bia.locator('.crono-pilha'), 'a pilha no zero')
  const caixaDoRecado = await caixaDe(recado, 'o recado do abalo')
  expect(caixaDoRecado.y, 'o recado abre abaixo da pilha, com folga').toBeGreaterThanOrEqual(pilhaNoZero.y + pilhaNoZero.height + 8)
  expect(seCruzam(caixaDoRecado, await caixaDe(bia.getByRole('button', { name: 'Ficha de personagem', exact: true }), 'o botão Ficha')), 'o recado não cobre o "Ficha"').toBe(false)
  // Na área livre do mapa: depois do painel aberto (coluna, a 1280x800), sem encostar no canto de cima à direita nem no zoom.
  const painelDaBia = await caixaDe(bia.locator('.pp-panel'), 'o painel da Bia')
  expect(painelDaBia.width, 'o painel da Bia aberto, como coluna').toBeGreaterThan(200)
  expect(caixaDoRecado.x, 'o recado começa 8 px depois do painel').toBeGreaterThanOrEqual(painelDaBia.x + painelDaBia.width + 8)
  expect(seCruzam(caixaDoRecado, await caixaDe(bia.getByText('Fora das salas', { exact: true }), '"Fora das salas"')), 'o recado não encosta em "Fora das salas"').toBe(false)
  expect(seCruzam(caixaDoRecado, await caixaDe(bia.locator('.pp-zoom'), 'o zoom')), 'o recado não encosta no zoom').toBe(false)

  // O gráfico do zero, a cada 0,1 s: os números (.json) e o desenho (.png).
  const faixas = faixasDe100ms(amostras, zero)
  writeFileSync(`${PROVAS}/grafico-do-zero.json`, `${JSON.stringify({ quando: new Date().toISOString(), tela: '1280x800, jogadora, Bomba com frase e tremor', faixaS: FAIXA_DO_GRAFICO_S, faixas }, null, 2)}\n`)
  const grafico = await bia.context().newPage()
  await grafico.setViewportSize({ width: 960, height: 600 })
  await grafico.setContent(desenharGrafico(faixas))
  await grafico.screenshot({ path: `${PROVAS}/grafico-do-zero.png` })
  await grafico.close()

  // A folha de contato numa imagem só, montada numa página à parte.
  const folha = await bia.context().newPage()
  await folha.setViewportSize({ width: 1240, height: 720 })
  const celulas = quadros
    .map((quadro, i) => `<figure><img src="data:image/png;base64,${quadro.imagem}"><figcaption>${i + 1} · ${(quadro.ms / 1000).toFixed(2)} s</figcaption></figure>`)
    .join('')
  await folha.setContent(
    `<style>body{margin:0;background:#3a3f37;font:13px system-ui;color:#eee}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:12px}figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px;background:#2a2d28;padding:8px;border-radius:6px}img{max-width:100%}</style><main>${celulas}</main>`,
  )
  await folha.screenshot({ path: `${PROVAS}/folha-de-contato.png`, fullPage: true })

  // O som do tique, medido no volume padrão (0,5) e no máximo (medir não é ouvir: os .wav vão junto para ouvir).
  const exigir = createRequire(import.meta.url)
  const medidas = exigir('../../scripts/som/medidas.cjs') as {
    medirTudo: (canais: Float32Array[], taxa: number) => { picoDbfs: number; picoVerdadeiroDbtp: number; lufsIntegrado: number; cortes: number; cliques: unknown[] }
    wav16: (canais: Float32Array[], taxa: number) => Uint8Array
  } // as: o require de um .cjs volta sem tipo; é o mesmo formato que estatuas-no-mapa-deslize.spec.ts usa
  const sons: Record<string, unknown> = {}
  for (const [nome, volume] of [['tique', 0.5], ['tique-volume-maximo', 1]] as const) {
    const canais = [Float32Array.from(await renderizarTiques(bia, volume))]
    const som = medidas.medirTudo(canais, TAXA_DO_SOM)
    sons[nome] = { ...som, volume, tiques: 10 }
    writeFileSync(`${PROVAS}/${nome}.wav`, medidas.wav16(canais, TAXA_DO_SOM))
    console.log(`[cronometro] ${nome}: ${som.lufsIntegrado} LUFS, pico ${som.picoVerdadeiroDbtp} dBTP, ${som.cliques.length} clique(s)`)
    expect(som.picoVerdadeiroDbtp, `${nome}: pico verdadeiro`).toBeLessThanOrEqual(-1)
    expect(som.cortes, `${nome}: amostras cortadas`).toBe(0)
    expect(som.cliques, `${nome}: cliques`).toEqual([])
  }
  writeFileSync(`${PROVAS}/tique-medidas.json`, `${JSON.stringify(sons, null, 2)}\n`)
  writeFileSync(`${PROVAS}/desempenho.json`, `${JSON.stringify({ ...medida, quando: new Date().toISOString(), tela: '1280x800, jogadora, do Começar ao zero com tremor' }, null, 2)}\n`)
  console.log(`[cronometro] p95 ${medida.p95.toFixed(1)} ms em ${medida.quadros} quadros; maior tarefa longa ${medida.maiorLonga.toFixed(0)} ms`)
  expect(medida.p95, 'p95 do quadro na tela da Bia, da contagem ao zero com tremor').toBeLessThanOrEqual(17)
  expect(medida.maiorLonga, 'nenhuma tarefa longa de 200 ms ou mais').toBeLessThan(200)
})
