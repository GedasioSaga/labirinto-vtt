import { mkdirSync, writeFileSync } from 'node:fs'
import { test, expect, type Browser, type Locator, type Page } from '@playwright/test'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData } from '../src/types/map'
import type { CondicaoPropria } from '../src/types/mapa/fichas'
import { AVENTURA_DA_ROTINA, CENA_A, discoDaRotina } from '../desempenho/mapaDaRotina'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

/**
 * O CORPO NA TELA (PLANO.md §2), na mesa da rotina (a gente de fundo ligada): o mestre liga o efeito em Cena › O corpo
 * na tela (na página Grupo até 24/12/2026) e põe "Envenenado" na ficha da Bia pelo livro; só a tela da Bia fica verde (a da Ana, não). Depois, as
 * provas por efeito: o gráfico a cada 0,1 s, a folha de contato de 12 quadros, o p95 com tudo ligado e o movimento
 * reduzido. Vida baixa e bêbado acendem por condições do mestre já postas na ficha dela (só a chave da campanha
 * é clicada aqui).
 *
 * Volta 2 do conselho (15/12/2026): a Bia e a Ana lado a lado com o mapa ocupando a tela (8), vida baixa + veneno
 * com a faixa da borda vermelha (9), o mestre com os 3 ligados (10), a opção "Efeitos do corpo" da jogadora (11) e a
 * tela dela com a opção desligada (12); o tremor medido também por quadro (`pico`) e o gráfico do movimento reduzido.
 */
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const TELA = { width: 1280, height: 800 }
const ESPERA = 15_000
const PROVAS = '../docs/design/mecanicas/corpo-na-tela'
const P95_MAX_MS = 17

const FERIDA: CondicaoPropria = { id: 'cond_ferida', nome: 'Ferida aberta', cor: '#c0392b', simbolo: 'gota', efeitoNaTela: 'vidaBaixa' }
const TRAGO: CondicaoPropria = { id: 'cond_trago', nome: 'Trago forte', cor: '#c9a227', simbolo: 'estrela', efeitoNaTela: 'balanco' }

function discoComAsCondicoes(): Record<string, string> {
  const { arquivos, mapas } = discoDaRotina(1)
  const mapa = mapas.get(CENA_A)
  if (mapa === undefined) throw new Error('a cena da rotina não nasceu')
  const comCondicoes: MapData = { ...mapa, tokens: mapa.tokens.map((t) => (t.id === 'tok-bia' ? { ...t, condicoesProprias: [FERIDA, TRAGO] } : t)) }
  const chave = Object.keys(arquivos).find((caminho) => caminho.endsWith('/map.json'))
  if (chave === undefined) throw new Error('sem map.json no disco da rotina')
  return { ...arquivos, [chave]: serializeMap(comCondicoes) }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** A ficha "O corpo na tela" da página Cena, aberta. */
async function fichaDoCorpo(mestre: Page): Promise<Locator> {
  await abrirPaginaDoLivro(mestre, 'Cena')
  const ficha = mestre.locator('[data-secao="corpo-na-tela"]')
  const cabecalho = ficha.locator('.gr-ficha__cab')
  if ((await cabecalho.getAttribute('aria-expanded')) !== 'true') await cabecalho.click()
  return ficha
}

async function chave(mestre: Page, rotulo: 'Vida baixa' | 'Veneno' | 'Bêbado', ligada: boolean): Promise<void> {
  const caixa = (await fichaDoCorpo(mestre)).getByRole('checkbox', { name: rotulo, exact: true })
  await caixa.scrollIntoViewIfNeeded()
  if (ligada) await caixa.check()
  else await caixa.uncheck()
}

/**
 * O mestre acha a ficha pelo livro (Cena › Buscar objeto) e põe a condição pelo "Pôr condição" dela: o token da
 * jogadora tem personagem, e a condição mora na ficha (`components/condicoes/CondicoesDaFicha.tsx`).
 */
async function porCondicao(mestre: Page, ficha: string, condicao: string): Promise<void> {
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(ficha)
  await mestre.getByRole('button', { name: ficha, exact: true }).first().click()
  const form = mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('form', { name: 'Pôr condição' })
  await expect(form).toBeVisible({ timeout: ESPERA })
  await form.getByRole('button', { name: /Condição/ }).first().click()
  const seletor = mestre.getByRole('dialog', { name: 'Escolher a condição' })
  await seletor.getByRole('combobox', { name: 'Buscar condição' }).fill(condicao)
  await seletor.getByRole('option', { name: new RegExp(`^${condicao}`) }).first().click()
  await form.getByRole('button', { name: 'Pôr condição', exact: true }).click()
}

interface Amostra {
  t: number
  verde: number
  borda: number
  dx: number
  dy: number
  rot: number
  /**
   * O maior |dx| ou |dy| desde a amostra anterior, lido a cada quadro. O tremor do veneno anda a 7-13 Hz: a amostra
   * de 0,1 s cai entre os picos e mostra menos do que a tela mostrou (conselho, volta 2).
   */
  pico: number
}

/** O estado da tela a cada 0,1 s, medido na própria página: o verde, a borda (camada × batida) e a câmera. */
async function amostrar(jogadora: Page, segundos: number): Promise<Amostra[]> {
  return jogadora.evaluate(
    (n) =>
      new Promise<Amostra[]>((resolve) => {
        const amostras: Amostra[] = []
        const inicio = performance.now()
        const opacidade = (seletor: string): number => {
          const el = document.querySelector(seletor)
          return el === null ? 0 : Number(getComputedStyle(el).opacity)
        }
        const camera = (): number[] => {
          const canvas = document.querySelector('canvas[data-corpo]')
          return (canvas instanceof HTMLCanvasElement ? (canvas.dataset.corpo ?? '0 0 0') : '0 0 0').split(' ').map(Number)
        }
        let pico = 0
        let medindo = true
        const quadro = () => {
          if (!medindo) return
          const [dx, dy] = camera()
          pico = Math.max(pico, Math.abs(dx), Math.abs(dy))
          requestAnimationFrame(quadro)
        }
        requestAnimationFrame(quadro)
        const relogio = setInterval(() => {
          const [dx, dy, rot] = camera()
          amostras.push({
            t: Math.round(performance.now() - inicio),
            verde: opacidade('.pp-corpo__verde'),
            borda: opacidade('.pp-corpo__borda') * opacidade('.pp-corpo__batida'),
            dx,
            dy,
            rot,
            pico: Math.max(pico, Math.abs(dx), Math.abs(dy)),
          })
          pico = 0
          if (amostras.length >= n) {
            medindo = false
            clearInterval(relogio)
            resolve(amostras)
          }
        }, 100)
      }),
    segundos * 10,
  )
}

/** Quantos arrepios as amostras pegaram: trechos seguidos com a câmera fora do lugar e pico acima de 1 px. */
function contarArrepios(amostras: Amostra[]): number {
  let arrepios = 0
  let picoDoTrecho = 0
  for (const a of amostras) {
    if (a.pico > 0) {
      picoDoTrecho = Math.max(picoDoTrecho, a.pico)
      continue
    }
    if (picoDoTrecho > 1) arrepios++
    picoDoTrecho = 0
  }
  return picoDoTrecho > 1 ? arrepios + 1 : arrepios
}

/** O gráfico das amostras (SVG numa página em branco, fotografado) e o JSON ao lado. */
async function gravarGrafico(browser: Browser, nome: string, titulo: string, amostras: Amostra[]): Promise<void> {
  writeFileSync(`${PROVAS}/${nome}-amostras.json`, JSON.stringify(amostras, null, 1))
  const largura = 900
  const altura = 260
  const fim = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const series: Array<{ rotulo: string; cor: string; valor: (a: Amostra) => number; escala: number }> = [
    { rotulo: 'verde (0-1)', cor: '#4caf50', valor: (a) => a.verde, escala: 1 },
    { rotulo: 'borda (0-1)', cor: '#e53935', valor: (a) => a.borda, escala: 1 },
    { rotulo: 'dx (px, ±14)', cor: '#42a5f5', valor: (a) => a.dx, escala: 14 },
    { rotulo: 'dy (px, ±14)', cor: '#ab47bc', valor: (a) => a.dy, escala: 14 },
    { rotulo: 'pico por quadro de |dx| ou |dy| (px, ±14)', cor: '#ffb74d', valor: (a) => a.pico, escala: 14 },
  ]
  const linhas = series
    .map((s) => {
      const pontos = amostras.map((a) => `${((a.t / fim) * largura).toFixed(1)},${(altura / 2 - (s.valor(a) / s.escala) * (altura / 2 - 6)).toFixed(1)}`).join(' ')
      return `<polyline fill="none" stroke="${s.cor}" stroke-width="2" points="${pontos}"/>`
    })
    .join('')
  const legenda = series.map((s) => `<span style="color:${s.cor};margin-right:16px">■ ${s.rotulo}</span>`).join('')
  const html = `<body style="margin:0;background:#16151a;color:#ddd;font:13px sans-serif;padding:12px"><div>${titulo} — amostra a cada 0,1 s, ${amostras.length} pontos</div><svg width="${largura}" height="${altura}" style="background:#222;margin-top:8px"><line x1="0" y1="${altura / 2}" x2="${largura}" y2="${altura / 2}" stroke="#555"/>${linhas}</svg><div style="margin-top:6px">${legenda}</div></body>`
  const folha = await browser.newPage({ viewport: { width: largura + 24, height: altura + 80 } })
  await folha.setContent(html)
  await folha.screenshot({ path: `${PROVAS}/${nome}-grafico.png` })
  await folha.close()
}

/** 12 quadros da tela da jogadora, com o tempo embaixo de cada um, numa imagem só. */
async function folhaDeContato(browser: Browser, jogadora: Page, nome: string, passoMs: number): Promise<void> {
  const quadros: Array<{ t: number; png: string }> = []
  const inicio = Date.now()
  for (let i = 0; i < 12; i++) {
    const alvo = inicio + i * passoMs
    const falta = alvo - Date.now()
    if (falta > 0) await jogadora.waitForTimeout(falta)
    const t = Date.now() - inicio
    const png = await jogadora.screenshot({ scale: 'css', type: 'png' })
    quadros.push({ t, png: png.toString('base64') })
  }
  const celulas = quadros.map((q) => `<figure style="margin:0"><img src="data:image/png;base64,${q.png}" style="width:320px;display:block"/><figcaption style="text-align:center">${(q.t / 1000).toFixed(2)} s</figcaption></figure>`).join('')
  const html = `<body style="margin:0;background:#16151a;color:#ddd;font:13px sans-serif;padding:8px"><div style="display:grid;grid-template-columns:repeat(4,320px);gap:6px">${celulas}</div></body>`
  const folha = await browser.newPage({ viewport: { width: 4 * 320 + 34, height: 3 * 230 } })
  await folha.setContent(html)
  await folha.screenshot({ path: `${PROVAS}/${nome}-folha.png`, fullPage: true })
  await folha.close()
}

async function verdeNaTela(jogadora: Page): Promise<number> {
  return jogadora.evaluate(() => {
    const el = document.querySelector('.pp-corpo__verde')
    return el === null ? 0 : Number(getComputedStyle(el).opacity)
  })
}

/** Degraus do + até o mapa da rotina ocupar a tela de 1280 × 800 (em volta do centro da tela). */
const DEGRAUS_ATE_O_MAPA_ENCHER = 3

/** Painel fechado e o mapa maior, pelos botões da tela (como a jogadora faria), para o verde cair sobre o mapa. */
async function mapaOcupaATela(jogadora: Page): Promise<void> {
  await jogadora.getByRole('button', { name: 'Fechar painel' }).click()
  const aproximar = jogadora.getByRole('button', { name: 'Aproximar' })
  for (let i = 0; i < DEGRAUS_ATE_O_MAPA_ENCHER; i++) {
    await aproximar.click()
    await jogadora.waitForTimeout(350)
  }
}

/** Um PNG de tela do Playwright (o projeto não tem `@types/node`, então nada de escrever `Buffer` como tipo). */
type Png = Awaited<ReturnType<Page['screenshot']>>

/** As telas lado a lado numa imagem só, com o nome embaixo de cada uma. */
async function ladoALado(browser: Browser, nome: string, telas: Array<{ rotulo: string; png: Png }>): Promise<void> {
  const celulas = telas.map((q) => `<figure style="margin:0"><img src="data:image/png;base64,${q.png.toString('base64')}" style="width:640px;display:block"/><figcaption style="text-align:center;margin-top:4px">${q.rotulo}</figcaption></figure>`).join('')
  const folha = await browser.newPage({ viewport: { width: telas.length * 646 + 16, height: 440 } })
  await folha.setContent(`<body style="margin:0;background:#16151a;color:#ddd;font:14px sans-serif;padding:8px"><div style="display:flex;gap:6px">${celulas}</div></body>`)
  await folha.screenshot({ path: `${PROVAS}/${nome}.png`, fullPage: true })
  await folha.close()
}

interface Cor {
  r: number
  g: number
  b: number
}

/** A cor média de um retângulo de uma foto da tela (lida num canvas de uma página em branco). */
async function corMedia(browser: Browser, png: Png, caixa: { x: number; y: number; w: number; h: number }): Promise<Cor> {
  const folha = await browser.newPage()
  try {
    return await folha.evaluate(
      async ({ dados, c }) => {
        const img = new Image()
        img.src = `data:image/png;base64,${dados}`
        await img.decode()
        const tela = document.createElement('canvas')
        tela.width = img.width
        tela.height = img.height
        const pincel = tela.getContext('2d')
        if (pincel === null) throw new Error('sem canvas 2d')
        pincel.drawImage(img, 0, 0)
        const { data } = pincel.getImageData(c.x, c.y, c.w, c.h)
        const soma = { r: 0, g: 0, b: 0 }
        for (let i = 0; i < data.length; i += 4) {
          soma.r += data[i]
          soma.g += data[i + 1]
          soma.b += data[i + 2]
        }
        const n = data.length / 4
        return { r: Math.round(soma.r / n), g: Math.round(soma.g / n), b: Math.round(soma.b / n) }
      },
      { dados: png.toString('base64'), c: caixa },
    )
  } finally {
    await folha.close()
  }
}

/** O canto de cima à direita, fora das pílulas da tela (Patio, Tela acesa). */
const CANTO_DE_CIMA_A_DIREITA = { x: TELA.width - 12, y: 0, w: 12, h: 6 }
/** O meio da tela, onde o mapa está depois do `mapaOcupaATela`. */
const MEIO_DA_TELA = { x: TELA.width / 2 - 200, y: TELA.height / 2 - 150, w: 400, h: 300 }

test('o corpo na tela: o mestre liga e põe Envenenado; só a jogadora da ficha vê', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mkdirSync(PROVAS, { recursive: true })
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: discoComAsCondicoes(), aventura: AVENTURA_DA_ROTINA, codigo: 'CORPO1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA, espera: ESPERA })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Ana')
  await mestreAtribui(mestre, 'Bia', 'Ficha Bia')
  await mestreAtribui(mestre, 'Ana', 'Ficha Ana')
  await expect(bia.locator('canvas').first()).toBeVisible({ timeout: ESPERA })

  // A JORNADA (só cliques): o mestre liga o Veneno e põe Envenenado na ficha da Bia.
  await expect.poll(() => verdeNaTela(bia), { message: 'antes de tudo, a tela da Bia não deveria ter verde' }).toBe(0)
  await chave(mestre, 'Veneno', true)
  await porCondicao(mestre, 'Ficha Bia', 'Envenenado')
  await expect.poll(() => verdeNaTela(bia), { timeout: ESPERA, message: 'a tela da Bia deveria ficar verde' }).toBeGreaterThan(0.3)
  await bia.screenshot({ path: `${PROVAS}/1-jornada-tela-da-bia.png` })
  // SEGREDO: a Ana vê a mesma cena e não recebe nada da ficha da Bia.
  expect(await verdeNaTela(ana), 'a tela da Ana não pode ficar verde com o veneno da Bia').toBe(0)
  await ana.screenshot({ path: `${PROVAS}/2-segredo-tela-da-ana.png` })

  // O VERDE NO MAPA (conselho, volta 2): painel fechado e mapa maior nas duas, a mesma cena lado a lado.
  await mapaOcupaATela(bia)
  await mapaOcupaATela(ana)
  await bia.waitForTimeout(800)
  const telaDaBia = await bia.screenshot({ scale: 'css' })
  const telaDaAna = await ana.screenshot({ scale: 'css' })
  await ladoALado(browser, '8-verde-bia-e-ana', [
    { rotulo: 'Bia: Envenenado, Veneno na força 60', png: telaDaBia },
    { rotulo: 'Ana: a mesma cena, sem veneno', png: telaDaAna },
  ])
  const meioDaBia = await corMedia(browser, telaDaBia, MEIO_DA_TELA)
  const meioDaAna = await corMedia(browser, telaDaAna, MEIO_DA_TELA)
  console.log(`[corpo-na-tela] meio da tela (rgb médio): Bia ${JSON.stringify(meioDaBia)}, Ana ${JSON.stringify(meioDaAna)}`)
  expect(meioDaBia.g - meioDaBia.r, 'o mapa da Bia mais verde que o da Ana').toBeGreaterThan(meioDaAna.g - meioDaAna.r + 5)

  // VENENO: o verde e o arrepio na câmera (força 60: pico acima de 3 px e pelo menos 2 arrepios em 4 s).
  const veneno = await amostrar(bia, 4)
  const picoPorQuadro = Math.max(...veneno.map((a) => a.pico))
  const picoNaAmostra = Math.max(...veneno.map((a) => Math.max(Math.abs(a.dx), Math.abs(a.dy))))
  const arrepios = contarArrepios(veneno)
  console.log(`[corpo-na-tela] veneno força 60: pico ${picoPorQuadro} px por quadro, ${picoNaAmostra} px nas amostras de 0,1 s, ${arrepios} arrepios em 4 s`)
  await gravarGrafico(browser, '3-veneno', `Veneno (força 60): pico ${picoPorQuadro.toFixed(2)} px por quadro, ${arrepios} arrepios em 4 s`, veneno)
  await folhaDeContato(browser, bia, '3-veneno', 300)
  expect(picoPorQuadro, 'o tremor da força 60 passa de 3 px').toBeGreaterThan(3)
  expect(arrepios, 'pelo menos 2 arrepios em 4 s').toBeGreaterThanOrEqual(2)

  // VIDA BAIXA + VENENO: a faixa da borda é do vermelho; a beira verde apaga (antes, verde sob o vermelho = marrom).
  // A foto sai no alto da batida, para o vermelho da borda aparecer inteiro.
  const pulso = () => bia.evaluate(() => Number(document.querySelector('.pp-corpo')?.getAttribute('data-pulso') ?? 0))
  await chave(mestre, 'Vida baixa', true)
  await expect.poll(pulso, { timeout: ESPERA }).toBeGreaterThan(0.3)
  await bia.waitForTimeout(900)
  const opacidadeNaBia = (seletor: string) =>
    bia.evaluate((s) => {
      const el = document.querySelector(s)
      return el === null ? -1 : Number(getComputedStyle(el).opacity)
    }, seletor)
  expect(await opacidadeNaBia('.pp-corpo__beira'), 'com a vida baixa acesa, a beira verde apaga').toBe(0)
  expect(await verdeNaTela(bia), 'o miolo verde continua').toBeGreaterThan(0.3)
  await expect.poll(() => opacidadeNaBia('.pp-corpo__batida'), { timeout: ESPERA, intervals: [20] }).toBeGreaterThan(0.9)
  const juntos = await bia.screenshot({ path: `${PROVAS}/9-vida-baixa-e-veneno.png`, scale: 'css' })
  console.log(`[corpo-na-tela] canto de cima à direita com vida baixa + veneno (rgb médio): ${JSON.stringify(await corMedia(browser, juntos, CANTO_DE_CIMA_A_DIREITA))}`)

  // VIDA BAIXA: a condição do mestre com "Efeito na tela: vida baixa" já está na ficha; o mestre só liga a chave.
  await chave(mestre, 'Veneno', false)
  await expect.poll(pulso, { timeout: ESPERA }).toBeGreaterThan(0.3)
  await bia.waitForTimeout(800)
  const vida = await amostrar(bia, 4)
  await gravarGrafico(browser, '4-vida-baixa', 'Vida baixa (força 60)', vida)
  await folhaDeContato(browser, bia, '4-vida-baixa', 100)
  const bordas = vida.map((a) => a.borda)
  expect(Math.max(...bordas) - Math.min(...bordas), 'a borda deveria pulsar').toBeGreaterThan(0.15)

  // BÊBADO: a câmera balança (o canvas não muda de lugar: o clique continua no mapa).
  await chave(mestre, 'Vida baixa', false)
  await chave(mestre, 'Bêbado', true)
  await bia.waitForTimeout(1200)
  const balanco = await amostrar(bia, 4)
  await gravarGrafico(browser, '5-bebado', 'Bêbado (força 60)', balanco)
  await folhaDeContato(browser, bia, '5-bebado', 300)
  expect(Math.max(...balanco.map((a) => Math.abs(a.dx))), 'a câmera deveria balançar').toBeGreaterThan(3)
  const caixa = await bia.locator('canvas[data-corpo]').boundingBox()
  expect(caixa?.x ?? -1, 'o canvas não sai do lugar (o balanço é na câmera)').toBe(0)

  // DESEMPENHO: os 3 ligados, na mesa da rotina; e os 3 desligados, para comparar.
  await chave(mestre, 'Veneno', true)
  await chave(mestre, 'Vida baixa', true)
  await bia.waitForTimeout(1000)
  const ligado = await medir(bia, 'corpo-ligado', () => bia.waitForTimeout(5000))
  await chave(mestre, 'Veneno', false)
  await chave(mestre, 'Vida baixa', false)
  await chave(mestre, 'Bêbado', false)
  await bia.waitForTimeout(1500)
  const desligado = await medir(bia, 'corpo-desligado', () => bia.waitForTimeout(5000))
  writeFileSync(`${PROVAS}/6-desempenho.json`, JSON.stringify({ ligado: { p95: ligado.frameP95Ms, longaMax: ligado.longtaskMaxMs }, desligado: { p95: desligado.frameP95Ms, longaMax: desligado.longtaskMaxMs } }, null, 1))
  console.log(`[corpo-na-tela] p95 ligado ${ligado.frameP95Ms} ms (longa ${ligado.longtaskMaxMs} ms); desligado ${desligado.frameP95Ms} ms (longa ${desligado.longtaskMaxMs} ms)`)
  expect(ligado.longtaskMaxMs, 'nenhuma tarefa longa com o corpo na tela').toBeLessThan(TAREFA_LONGA_MS)
  expect(ligado.frameP95Ms ?? 0, `p95 do quadro com os 3 ligados (teto ${P95_MAX_MS} ms)`).toBeLessThanOrEqual(P95_MAX_MS)

  // O LIGA/DESLIGA (conselho, volta 2): o mestre com os 3 ligados e as forças, a opção da jogadora, a tela limpa.
  await chave(mestre, 'Veneno', true)
  await chave(mestre, 'Vida baixa', true)
  await chave(mestre, 'Bêbado', true)
  const secaoDoMestre = (await fichaDoCorpo(mestre)).locator('.lb-corpo')
  await secaoDoMestre.scrollIntoViewIfNeeded()
  await secaoDoMestre.screenshot({ path: `${PROVAS}/10-mestre-corpo-na-tela.png` })
  await bia.locator('button.pp-toggle[aria-expanded="false"]').click()
  const opcao = bia.getByRole('checkbox', { name: /^Efeitos do corpo/ })
  await opcao.scrollIntoViewIfNeeded()
  await expect(opcao).toBeChecked()
  await expect.poll(() => bia.evaluate(() => document.querySelector('.pp-corpo')?.getAttribute('data-balanco') ?? '0'), { timeout: ESPERA }).not.toBe('0.00')
  await bia.waitForTimeout(800)
  await bia.locator('section.pp-section', { has: opcao }).screenshot({ path: `${PROVAS}/11-opcao-efeitos-do-corpo.png` })
  await opcao.uncheck()
  await expect.poll(() => verdeNaTela(bia), { timeout: ESPERA }).toBe(0)
  // A câmera volta ao lugar em ~1,2 s (constante de 0,2 s até 0,002 da força).
  await bia.waitForTimeout(1500)
  const limpa = await amostrar(bia, 1)
  expect(limpa.every((a) => a.verde === 0 && a.borda === 0 && a.pico === 0 && a.rot === 0), 'com a opção desligada, a tela da Bia fica limpa').toBe(true)
  await bia.screenshot({ path: `${PROVAS}/12-bia-com-a-opcao-desligada.png` })
  await opcao.check()
  await bia.getByRole('button', { name: 'Fechar painel' }).click()

  // MOVIMENTO REDUZIDO: fica só a cor; a câmera e a batida param (os 3 seguem ligados).
  await bia.emulateMedia({ reducedMotion: 'reduce' })
  await bia.waitForTimeout(1500)
  const reduzido = await amostrar(bia, 4)
  await gravarGrafico(browser, '7-movimento-reduzido', 'Movimento reduzido com veneno, vida baixa e bêbado acesos', reduzido)
  expect(reduzido.every((a) => a.dx === 0 && a.dy === 0 && a.rot === 0), 'com movimento reduzido a câmera não se mexe').toBe(true)
  expect(Math.max(...reduzido.map((a) => a.borda)) - Math.min(...reduzido.map((a) => a.borda)), 'com movimento reduzido a borda não pulsa').toBeLessThan(0.02)
  expect(Math.min(...reduzido.map((a) => a.verde)), 'com movimento reduzido a cor fica').toBeGreaterThan(0.3)
  await bia.screenshot({ path: `${PROVAS}/7-movimento-reduzido.png` })
})
