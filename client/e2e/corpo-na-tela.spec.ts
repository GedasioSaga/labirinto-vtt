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
 * O CORPO NA TELA (PLANO.md §2), na mesa da rotina (a gente de fundo ligada): o mestre liga o efeito em Grupo › O corpo
 * na tela e põe "Envenenado" na ficha da Bia pelo livro; só a tela da Bia fica verde (a da Ana, não). Depois, as
 * provas por efeito: o gráfico a cada 0,1 s, a folha de contato de 12 quadros, o p95 com tudo ligado e o movimento
 * reduzido. Vida baixa e bêbado acendem por condições do mestre já postas na ficha dela (só a chave da campanha
 * é clicada aqui).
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

function grupo(mestre: Page): Locator {
  return mestre.locator('#lb-rail-panel-room')
}

async function chave(mestre: Page, rotulo: 'Vida baixa' | 'Veneno' | 'Bêbado', ligada: boolean): Promise<void> {
  const caixa = grupo(mestre).getByRole('checkbox', { name: rotulo, exact: true })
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
        const relogio = setInterval(() => {
          const canvas = document.querySelector('canvas[data-corpo]')
          const [dx, dy, rot] = (canvas instanceof HTMLCanvasElement ? (canvas.dataset.corpo ?? '0 0 0') : '0 0 0').split(' ').map(Number)
          amostras.push({ t: Math.round(performance.now() - inicio), verde: opacidade('.pp-corpo__verde'), borda: opacidade('.pp-corpo__borda') * opacidade('.pp-corpo__batida'), dx, dy, rot })
          if (amostras.length >= n) {
            clearInterval(relogio)
            resolve(amostras)
          }
        }, 100)
      }),
    segundos * 10,
  )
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

test('o corpo na tela: o mestre liga e põe Envenenado; só a jogadora da ficha vê', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mkdirSync(PROVAS, { recursive: true })
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: discoComAsCondicoes(), aventura: AVENTURA_DA_ROTINA, codigo: 'CORPO1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA, espera: ESPERA })
  await expect.poll(() => grupo(mestre).innerText(), { timeout: ESPERA }).toContain('Ana')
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

  // VENENO: o verde e o arrepio na câmera.
  await gravarGrafico(browser, '3-veneno', 'Veneno (força 60)', await amostrar(bia, 4))
  await folhaDeContato(browser, bia, '3-veneno', 300)

  // VIDA BAIXA: a condição do mestre com "Efeito na tela: vida baixa" já está na ficha; o mestre só liga a chave.
  await chave(mestre, 'Veneno', false)
  await chave(mestre, 'Vida baixa', true)
  await expect.poll(() => bia.evaluate(() => Number(document.querySelector('.pp-corpo')?.getAttribute('data-pulso') ?? 0)), { timeout: ESPERA }).toBeGreaterThan(0.3)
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

  // MOVIMENTO REDUZIDO: fica só a cor; a câmera e a batida param.
  await chave(mestre, 'Veneno', true)
  await chave(mestre, 'Vida baixa', true)
  await chave(mestre, 'Bêbado', true)
  await bia.emulateMedia({ reducedMotion: 'reduce' })
  await bia.waitForTimeout(1500)
  const reduzido = await amostrar(bia, 2)
  expect(reduzido.every((a) => a.dx === 0 && a.dy === 0 && a.rot === 0), 'com movimento reduzido a câmera não se mexe').toBe(true)
  expect(Math.max(...reduzido.map((a) => a.borda)) - Math.min(...reduzido.map((a) => a.borda)), 'com movimento reduzido a borda não pulsa').toBeLessThan(0.02)
  expect(Math.min(...reduzido.map((a) => a.verde)), 'com movimento reduzido a cor fica').toBeGreaterThan(0.3)
  await bia.screenshot({ path: `${PROVAS}/7-movimento-reduzido.png` })
})
