import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  AJUSTE_DA_CHUVA_DE_FOGO,
  VOLTA_DO_RELOGIO_DO_AMBIENTE_S,
  abrigoDoMestreNoPiso,
  criarTesteDoAbrigo,
  pedrasNoInstante,
  type PedraDeFogo,
} from '../src/regras/chuvaDeFogo'
import { ventoDoMapa, vetorDoVento } from '../src/lib/ambiente'
import { pointInPolygonInclusive } from '../src/lib/roomNesting'
import type { MapData, RegionPoint } from '../src/types/map'
import { AVENTURA_DA_ROTINA, discoDaRotina, jogadorasDaRotina } from '../desempenho/mapaDaRotina'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PROVA DA CHUVA DE FOGO (mecânica 7, 15/12/2026, `pixi/ambiente/chuvaDeFogo.ts`). Não é portão; só roda com
 * PROVA_CHUVA_DE_FOGO=1. A mesa é a da rotina (`desempenho/mapaDaRotina.ts`: 8 salas e a gente de fundo andando), com
 * a Ana na praça.
 * - Jornada só por cliques: o mestre abre o Clima, liga "Chuva de fogo no mapa inteiro" e leva a intensidade ao fim pelo
 *   teclado; a tela da Ana ganha as pedras (pixels de fogo contados no print dela, antes e depois).
 * - p95 do quadro e tarefas longas, com a rotina andando: sem chuva, com a chuva forte (100%) e sem chuva de novo.
 * - Gráfico do movimento (a mesma conta do desenho, a cada 0,1 s), folha de contato (16 quadros com o tempo) e o print
 *   do mestre com o painel ao lado do print da Ana.
 * - Folha ampliada de UMA marca (volta 3): 4x4 casas em volta de uma batida que a conta prevê, de logo antes dela até a
 *   marca sumir.
 * Saída: `docs/design/mecanicas/chuva-de-fogo/`.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/mecanicas/chuva-de-fogo'
const CODIGO = 'FOGO01'
const MEDIR_MS = 4_000
const ANA = jogadorasDaRotina(1)[0]
const QUADROS_DA_FOLHA = 16
/** Menor mancha de fogo que conta como pedra na tela (px). */
const MANCHA_MINIMA = 12
/**
 * A RÉGUA DA VOLTA 2 (conselho): com a chuva cheia, a tela aproximada da Ana mostra pelo menos isto de manchas de fogo
 * no chão em TODO quadro de `QUADROS_DA_REGUA` (a volta 1 mostrava umas 4), e pelo menos `PIXELS_NO_MINIMO` de fogo.
 */
const MANCHAS_NO_MINIMO = 12
const PIXELS_NO_MINIMO = 1500
const QUADROS_DA_REGUA = 5

/** A faixa em volta do mapa, na tela do mestre, que não pode ter fogo (px). */
const FAIXA_FORA_DO_MAPA = 56
/** A folha ampliada de uma marca: quantos quadros, de quanto antes da batida, de quanto em quanto, quantas casas de lado. */
const QUADROS_DA_MARCA = 12
const MARCA_COMECA_S = -0.2
const MARCA_PASSO_S = 0.2
const CASAS_DA_MARCA = 4
/** A batida escolhida fica a até tantas casas do meio da tela da Ana (o pátio dela, fora da névoa). */
const CASAS_DO_MEIO = 7
/**
 * Só as vagas baixas de cada ladrilho: elas existem em qualquer vista. O número de vagas por ladrilho cai quando a vista
 * tem mais ladrilhos (`tetoDeVagas`), então a vaga 30 pode existir na conta e não na tela da Ana.
 */
const VAGAS_SEGURAS = 16
/** O recorte da folha ampliada aceita até esta fração de preto (névoa): quase nada, só o contorno de uma ficha. */
const ESCURO_NO_RECORTE = 0.02

/** O que o `screenshot` devolve (o Buffer do Node, sem os tipos do Node no tsconfig das jornadas). */
type Print = Awaited<ReturnType<Page['screenshot']>>
type Medida = { p95: number; maior: number; quadros: number; longas: number[] }

/** Os quadros (rAF) e as tarefas longas durante `ms`, sem mexer em nada. */
async function medir(page: Page, ms: number): Promise<Medida> {
  return page.evaluate(async (ms) => {
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) longas.push(Math.round(e.duration))
    })
    obs.observe({ type: 'longtask' })
    const quadro = (): Promise<number> => new Promise((r) => requestAnimationFrame(r))
    const deltas: number[] = []
    let antes = await quadro()
    const fim = antes + ms
    while (antes < fim) {
      const agora = await quadro()
      deltas.push(agora - antes)
      antes = agora
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    deltas.sort((a, b) => a - b)
    return { p95: Math.round(deltas[Math.floor(0.95 * (deltas.length - 1))] * 10) / 10, maior: Math.round(deltas[deltas.length - 1]), quadros: deltas.length, longas }
  }, ms)
}

/** O fogo que a tela mostra DENTRO do chão do mapa: os pixels laranja quentes e saturados e as manchas (pedras, brasas). */
type FogoNaTela = { pixels: number; manchas: number }

/** O retângulo do mapa na tela, pela câmera que o canvas publica (`data-camera`: x, y e escala). */
async function chaoNaTela(page: Page, largura: number, altura: number): Promise<{ x0: number; y0: number; x1: number; y1: number }> {
  const canvas = page.locator('canvas[data-camera]').first()
  const [cx, cy, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || cx === undefined || cy === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x0: caixa.x + cx, y0: caixa.y + cy, x1: caixa.x + cx + largura * escala, y1: caixa.y + cy + altura * escala }
}

/**
 * Conta o fogo do print só dentro do chão do mapa (a névoa preta de fora não conta): o laranja quente e saturado que o
 * chão, a luz e a gente da rotina não têm. Mancha = pixels de fogo colados (8 vizinhos) com pelo menos `MANCHA_MINIMA`.
 */
async function fogoNoChao(page: Page, chao: { x0: number; y0: number; x1: number; y1: number }): Promise<FogoNaTela> {
  const png = await page.screenshot()
  return page.evaluate(async ({ b64, chao, minima }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    const L = img.width
    const x0 = Math.max(0, Math.ceil(chao.x0))
    const y0 = Math.max(0, Math.ceil(chao.y0))
    const x1 = Math.min(img.width, Math.floor(chao.x1))
    const y1 = Math.min(img.height, Math.floor(chao.y1))
    const fogo = new Uint8Array(img.width * img.height)
    let pixels = 0
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = (y * L + x) * 4
        const r = d[i] ?? 0
        const gr = d[i + 1] ?? 0
        const b = d[i + 2] ?? 0
        if (r > 200 && r - gr > 70 && r - b > 130) {
          fogo[y * L + x] = 1
          pixels += 1
        }
      }
    }
    let manchas = 0
    const pilha: number[] = []
    for (let k = 0; k < fogo.length; k += 1) {
      if (fogo[k] !== 1) continue
      fogo[k] = 2
      pilha.push(k)
      let tamanho = 0
      while (pilha.length > 0) {
        const p = pilha.pop() ?? 0
        tamanho += 1
        const px = p % L
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const q = p + dy * L + dx
            if (px + dx < 0 || px + dx >= L || q < 0 || q >= fogo.length || fogo[q] !== 1) continue
            fogo[q] = 2
            pilha.push(q)
          }
        }
      }
      if (tamanho >= minima) manchas += 1
    }
    return { pixels, manchas }
  }, { b64: png.toString('base64'), chao, minima: MANCHA_MINIMA })
}

/** O gráfico do movimento: o caminho de 12 pedras por vento, amostrado a cada 0,1 s pela conta do desenho. */
function graficoDoMovimento(): string {
  const G = 50
  const LARGURA = 40 * G
  const ALTURA = 30 * G
  const casa: RegionPoint[] = [{ x: 700, y: 500 }, { x: 1100, y: 500 }, { x: 1100, y: 800 }, { x: 700, y: 800 }]
  const ventos: Record<string, readonly [number, number]> = { calmo: [0, 0], leste: [0.8, 0], oeste: [-0.8, 0] }
  const amostras: Record<string, Array<Array<{ t: number; x: number; y: number }>>> = {}
  const resumo: string[] = []
  for (const [nome, vento] of Object.entries(ventos)) {
    const porPedra = new Map<string, Array<{ t: number; x: number; y: number }>>()
    let nascidasNaCasa = 0
    for (let i = 0; i <= 60; i += 1) {
      const t = 1000 + i / 10
      const pedras: PedraDeFogo[] = pedrasNoInstante(t, { intensidade: 0.9, vento, grid: G, largura: LARGURA, altura: ALTURA }, { x: 0, y: 0, largura: LARGURA, altura: ALTURA }, (p) => pointInPolygonInclusive(p, casa, 0))
      for (const p of pedras) {
        if (pointInPolygonInclusive({ x: p.alvoX, y: p.alvoY }, casa, 0)) nascidasNaCasa += 1
        if (p.fase !== 'caindo') continue
        const chave = `${p.vaga}:${p.ciclo}`
        const lista = porPedra.get(chave) ?? []
        lista.push({ t: Math.round(i) / 10, x: Math.round(p.x), y: Math.round(p.y) })
        porPedra.set(chave, lista)
      }
    }
    amostras[nome] = [...porPedra.values()].filter((l) => l.length >= 6).slice(0, 12)
    const dx = amostras[nome].map((l) => (l[l.length - 1]?.x ?? 0) - (l[0]?.x ?? 0))
    resumo.push(`vento ${nome}: ${amostras[nome].length} pedras no gráfico, deslocamento de lado de ${Math.min(...dx)} a ${Math.max(...dx)} px; pedras com alvo dentro da casa: ${nascidasNaCasa}`)
  }
  writeFileSync(`${PASTA_DA_PROVA}/grafico-amostras.json`, JSON.stringify(amostras, null, 1))
  const cores: Record<string, string> = { calmo: '#7d828a', leste: '#c0652e', oeste: '#4f6f94' }
  const linhas = Object.entries(amostras).flatMap(([nome, lista], coluna) =>
    lista.map((pontos) => {
      const x0 = pontos[0]?.x ?? 0
      const y0 = pontos[0]?.y ?? 0
      const d = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${(110 + coluna * 230 + (p.x - x0) / 2.5).toFixed(1)},${(56 + (p.y - y0) / 2.5).toFixed(1)}`).join(' ')
      const pontinhos = pontos.map((p) => `<circle cx="${(110 + coluna * 230 + (p.x - x0) / 2.5).toFixed(1)}" cy="${(56 + (p.y - y0) / 2.5).toFixed(1)}" r="1.6" fill="${cores[nome]}"/>`).join('')
      return `<path d="${d}" fill="none" stroke="${cores[nome]}" stroke-width="1.2" stroke-opacity="0.55"/>${pontinhos}`
    }),
  )
  const rotulos = Object.keys(amostras).map((nome, coluna) => `<text x="${110 + coluna * 230}" y="32" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#2b2b2b">vento ${nome}</text>`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="250" viewBox="0 0 720 250"><rect width="720" height="250" fill="#faf8f4"/>${rotulos.join('')}${linhas.join('')}<text x="20" y="236" font-family="sans-serif" font-size="11" fill="#5c5c5c">12 pedras por vento, do nascer à batida: um ponto a cada 0,1 s, todas do mesmo começo (px de mundo / 2,5). Queda para baixo; o vento inclina.</text></svg>`
  writeFileSync(`${PASTA_DA_PROVA}/grafico-do-movimento.svg`, svg)
  return resumo.join('\n')
}

/** Junta imagens numa folha só, com a legenda embaixo de cada uma, e tira o print dela. */
async function folha(page: Page, imagens: Array<{ png: Print; legenda: string }>, colunas: number, largura: number, caminho: string): Promise<void> {
  const celulas = imagens.map(({ png, legenda }) => `<figure><img src="data:image/png;base64,${png.toString('base64')}" style="width:${largura}px"/><figcaption>${legenda}</figcaption></figure>`).join('')
  await page.setContent(`<html><body style="margin:0;background:#1b1712;font:13px sans-serif;color:#e8dfcf"><div style="display:grid;grid-template-columns:repeat(${colunas},${largura}px);gap:8px;padding:8px;width:max-content">${celulas}</div><style>figure{margin:0}figcaption{padding:3px 0 0;text-align:center}img{display:block}</style></body></html>`)
  await page.locator('div').first().screenshot({ path: caminho })
}

type Chao = { x0: number; y0: number; x1: number; y1: number }
type Batida = { vaga: number; ciclo: number; x: number; y: number; ms: number; segura: boolean }

/**
 * As batidas dos próximos segundos na tela da página, pela MESMA conta do desenho (relógio de parede): onde (px de
 * tela) e quando (`ms` = `Date.now()` da batida). `segura` = vaga que existe em qualquer vista (`VAGAS_SEGURAS`).
 */
function batidasPrevistas(mapa: MapData, chao: Chao, tela: { width: number; height: number }, deS: number, ateS: number): Batida[] {
  const largura = mapa.width * mapa.grid
  const altura = mapa.height * mapa.grid
  const escala = (chao.x1 - chao.x0) / largura
  const entrada = { intensidade: 1, vento: vetorDoVento(ventoDoMapa(mapa)), grid: mapa.grid, largura, altura }
  const vista = { x: -chao.x0 / escala, y: -chao.y0 / escala, largura: tela.width / escala, altura: tela.height / escala }
  const abrigada = criarTesteDoAbrigo(abrigoDoMestreNoPiso(mapa, 0))
  const agora = Date.now()
  const passo = 0.02
  const vistas = new Map<string, Batida>()
  for (let s = deS; s <= ateS; s += passo) {
    const t = ((agora / 1000) % VOLTA_DO_RELOGIO_DO_AMBIENTE_S) + s
    for (const pedra of pedrasNoInstante(t, entrada, vista, abrigada)) {
      if (pedra.fase !== 'chao') continue
      const chave = `${pedra.vaga}:${pedra.ciclo}`
      if (vistas.has(chave)) continue
      const segura = pedra.vaga % AJUSTE_DA_CHUVA_DE_FOGO.vagasNoLadrilhoNoMaximo < VAGAS_SEGURAS
      vistas.set(chave, { vaga: pedra.vaga, ciclo: pedra.ciclo, x: chao.x0 + pedra.alvoX * escala, y: chao.y0 + pedra.alvoY * escala, ms: agora + (s - pedra.desdeABatida) * 1000, segura })
    }
  }
  return [...vistas.values()]
}

/** A fração de pixels quase pretos (a névoa) em cada recorte de um print da página agora. */
async function escuroNosRecortes(page: Page, recortes: Array<{ x: number; y: number; width: number; height: number }>): Promise<number[]> {
  if (recortes.length === 0) return []
  const png = await page.screenshot()
  return page.evaluate(async ({ b64, recortes }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    return recortes.map((r) => {
      const d = g.getImageData(r.x, r.y, r.width, r.height).data
      let escuros = 0
      for (let i = 0; i < d.length; i += 4) if (Math.max(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0) < 40) escuros += 1
      return escuros / Math.max(1, d.length / 4)
    })
  }, { b64: png.toString('base64'), recortes })
}

/**
 * A FOLHA AMPLIADA (volta 3): escolhe uma batida perto do meio da tela da Ana, longe de outras, e tira `QUADROS_DA_MARCA`
 * recortes de 4x4 casas em volta dela, de logo antes da batida até a marca sumir. Devolve os quadros e o resumo.
 */
async function quadrosDeUmaMarca(page: Page, mapa: MapData, chao: Chao): Promise<{ quadros: Array<{ png: Print; legenda: string }>; resumo: string }> {
  const tela = page.viewportSize() ?? { width: 1280, height: 800 }
  const casa = ((chao.x1 - chao.x0) / (mapa.width * mapa.grid)) * mapa.grid
  const lado = Math.round(CASAS_DA_MARCA * casa)
  const marcaS = AJUSTE_DA_CHUVA_DE_FOGO.marcaS
  const batidas = batidasPrevistas(mapa, chao, tela, -marcaS, 4)
  const agora = Date.now()
  const perto = (a: Batida, b: Batida): boolean => Math.abs(a.x - b.x) < lado / 2 + casa && Math.abs(a.y - b.y) < lado / 2 + casa
  const vizinhas = (b: Batida): number =>
    batidas.filter((o) => o !== b && perto(o, b) && o.ms > b.ms - marcaS * 1000 && o.ms < b.ms + (MARCA_COMECA_S + QUADROS_DA_MARCA * MARCA_PASSO_S) * 1000).length
  const recorte = (b: Batida) => ({ x: Math.round(b.x - lado / 2), y: Math.round(b.y - lado / 2), width: lado, height: lado })
  const candidatas = batidas
    .filter((b) => b.segura && b.ms > agora + 1_500 && b.ms < agora + 3_800)
    .filter((b) => Math.hypot(b.x - tela.width / 2, b.y - tela.height / 2) <= CASAS_DO_MEIO * casa)
    .filter((b) => b.x - lado / 2 >= 0 && b.y - lado / 2 >= 0 && b.x + lado / 2 <= tela.width && b.y + lado / 2 <= tela.height)
  // Só recorte todo no chão que a Ana vê: o preto da névoa (fora do pátio) não entra na folha.
  const escuro = await escuroNosRecortes(page, candidatas.map(recorte))
  const escolhida = candidatas
    .map((b, i) => ({ b, escuro: escuro[i] ?? 1, vizinhas: vizinhas(b), meio: Math.hypot(b.x - tela.width / 2, b.y - tela.height / 2) }))
    .filter((c) => c.escuro <= ESCURO_NO_RECORTE)
    .sort((p, q) => p.vizinhas - q.vizinhas || p.meio - q.meio)[0]
  if (escolhida === undefined) throw new Error(`nenhuma batida prevista no chão perto do meio da tela da Ana (${batidas.length} no total)`)
  const { b } = escolhida
  const clip = recorte(b)
  const quadros: Array<{ png: Print; legenda: string }> = []
  for (let i = 0; i < QUADROS_DA_MARCA; i += 1) {
    const alvo = b.ms + (MARCA_COMECA_S + i * MARCA_PASSO_S) * 1000
    const espera = alvo - Date.now()
    if (espera > 0) await page.waitForTimeout(espera)
    const desde = (Date.now() - b.ms) / 1000
    const png = await page.screenshot({ clip })
    const texto = `${desde < 0 ? '−' : '+'}${Math.abs(desde).toFixed(2).replace('.', ',')} s`
    quadros.push({ png, legenda: `batida ${texto}` })
  }
  const resumo = `folha ampliada da marca: vaga ${b.vaga}, ciclo ${b.ciclo}, batida em (${Math.round(b.x)}, ${Math.round(b.y)}) px da tela da Ana; recorte ${lado} px = ${CASAS_DA_MARCA} casas; ${escolhida.vizinhas} outras batidas previstas no recorte durante a folha (a conta, com a vista da Ana aproximada); ${QUADROS_DA_MARCA} quadros de ${quadros[0]?.legenda ?? ''} a ${quadros[quadros.length - 1]?.legenda ?? ''}`
  return { quadros, resumo }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('prova da chuva de fogo: jornada por cliques, p95 com a rotina, gráfico, folha e prints', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_CHUVA_DE_FOGO !== '1', 'só a prova da chuva de fogo (PROVA_CHUVA_DE_FOGO=1)')
  test.setTimeout(400_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined || ANA === undefined) throw new Error('sem baseURL ou sem a Ana')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const relato: string[] = ['Chromium do Playwright, 1280 x 800, Vite de dev sem vigia de arquivo; mesa da rotina (8 salas, gente de fundo andando), a Ana na praça']
  relato.push(graficoDoMovimento())

  const { arquivos, mapas } = discoDaRotina(1)
  const mapaDaAna = [...mapas.values()][0]
  if (mapaDaAna === undefined) throw new Error('sem o mapa da rotina')
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA_DA_ROTINA, codigo: CODIGO, guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: { width: 1280, height: 800 }, espera: 20_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 20_000 }).toContain(ANA.nome)
  await mestreAtribui(mestre, ANA.nome, ANA.ficha)
  await expect(ana.locator('canvas').first()).toBeVisible({ timeout: 30_000 })
  await esconderColunaDireita(mestre)
  // A Ana fecha o painel e aproxima duas vezes, pelos botões dela: as pedras ficam do tamanho do jogo.
  const painel = ana.locator('.pp-bar > .pp-toggle')
  if ((await painel.getAttribute('aria-expanded')) === 'true') await painel.click()
  await expect(painel).toHaveAttribute('aria-expanded', 'false')
  for (let i = 0; i < 2; i += 1) {
    await ana.getByRole('button', { name: 'Aproximar' }).click()
    await ana.waitForTimeout(300)
  }
  await mestre.waitForTimeout(3_000)

  // A: sem chuva, a rotina andando.
  const texto = (m: Medida): string => `p95 ${m.p95} ms, maior ${m.maior} ms, ${m.quadros} quadros, tarefas longas [${m.longas.join(', ')}]`
  const chao = await chaoNaTela(ana, mapaDaAna.width * mapaDaAna.grid, mapaDaAna.height * mapaDaAna.grid)
  const fogoAntes = await fogoNoChao(ana, chao)
  const semMestre = await medir(mestre, MEDIR_MS)
  const semAna = await medir(ana, MEDIR_MS)

  // A jornada, só por cliques e teclado: Clima, a chave, a intensidade no fim.
  await mestre.getByRole('button', { name: 'Clima', exact: true }).click()
  const chave = mestre.getByText('Chuva de fogo no mapa inteiro')
  await chave.scrollIntoViewIfNeeded()
  await chave.click()
  const intensidade = mestre.getByLabel('Intensidade da chuva de fogo', { exact: true })
  await expect(intensidade).toBeEnabled()
  await intensidade.focus()
  await mestre.keyboard.press('End')
  await expect(intensidade).toHaveValue('100')
  await expect(mestre.getByText('Tempestade de fogo · 100%')).toBeVisible()
  await ana.waitForTimeout(2_500)
  // A chuva já cheia (o aparecer leva ~1 s): a régua olha vários quadros, e TODO quadro tem de passar.
  const quadrosDaRegua: FogoNaTela[] = []
  for (let i = 0; i < QUADROS_DA_REGUA; i += 1) {
    quadrosDaRegua.push(await fogoNoChao(ana, chao))
    await ana.waitForTimeout(300)
  }
  const pior = { pixels: Math.min(...quadrosDaRegua.map((q) => q.pixels)), manchas: Math.min(...quadrosDaRegua.map((q) => q.manchas)) }
  const regua = `jornada (régua da volta 2): no chão do mapa na tela da Ana, antes ${fogoAntes.manchas} manchas e ${fogoAntes.pixels} px de fogo; com a chuva, por quadro [${quadrosDaRegua.map((q) => `${q.manchas} manchas/${q.pixels} px`).join(', ')}]; pior quadro ${pior.manchas} manchas e ${pior.pixels} px (mínimo ${MANCHAS_NO_MINIMO} e ${PIXELS_NO_MINIMO})`
  relato.push(regua)
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, `${relato.join('\n')}\n`)
  expect(pior.manchas, regua).toBeGreaterThanOrEqual(MANCHAS_NO_MINIMO)
  expect(pior.pixels, regua).toBeGreaterThanOrEqual(PIXELS_NO_MINIMO)

  // Os prints: o mestre com o painel e a Ana, lado a lado.
  const printMestre = await mestre.screenshot()
  const printAna = await ana.screenshot()
  writeFileSync(`${PASTA_DA_PROVA}/1-mestre-com-o-painel.png`, printMestre)
  writeFileSync(`${PASTA_DA_PROVA}/2-tela-da-ana.png`, printAna)

  // O corte no retângulo do mapa (volta 3): na tela do mestre, que mostra o mapa inteiro, a faixa logo fora dele (em cima
  // e dos lados; embaixo ficam a barra e a dica) não tem fogo. A 4 px da borda, para não contar o serrilhado dela.
  const mapaDoMestre = await chaoNaTela(mestre, mapaDaAna.width * mapaDaAna.grid, mapaDaAna.height * mapaDaAna.grid)
  const { x0, y0, x1, y1 } = mapaDoMestre
  const faixas = [
    { x0: x0 - FAIXA_FORA_DO_MAPA, y0: y0 - FAIXA_FORA_DO_MAPA, x1: x1 + FAIXA_FORA_DO_MAPA, y1: y0 - 4 },
    { x0: x0 - FAIXA_FORA_DO_MAPA, y0, x1: x0 - 4, y1 },
    { x0: x1 + 4, y0, x1: x1 + FAIXA_FORA_DO_MAPA, y1 },
  ]
  const foraDoMapa: FogoNaTela[] = []
  for (const faixa of faixas) foraDoMapa.push(await fogoNoChao(mestre, faixa))
  const corte = `corte no mapa (volta 3): fogo na faixa de ${FAIXA_FORA_DO_MAPA} px fora do mapa, na tela do mestre (em cima, à esquerda, à direita): ${foraDoMapa.map((f) => `${f.pixels} px`).join(', ')}`
  relato.push(corte)
  expect(foraDoMapa.reduce((soma, f) => soma + f.pixels, 0), corte).toBe(0)

  // B: a chuva forte, a rotina andando.
  const comMestre = await medir(mestre, MEDIR_MS)
  const comAna = await medir(ana, MEDIR_MS)

  // A folha de contato: 16 quadros da tela da Ana com a chuva cheia há vários segundos, cobrindo a vida de uma marca.
  const quadros: Array<{ png: Print; legenda: string }> = []
  const zero = Date.now()
  for (let i = 0; i < QUADROS_DA_FOLHA; i += 1) {
    const png = await ana.screenshot({ clip: { x: 340, y: 200, width: 600, height: 400 } })
    quadros.push({ png, legenda: `t = ${((Date.now() - zero) / 1000).toFixed(2).replace('.', ',')} s` })
    await ana.waitForTimeout(90)
  }
  // A folha ampliada: uma marca só, do nascer com faísca ao sumir (volta 3).
  const marca = await quadrosDeUmaMarca(ana, mapaDaAna, chao)
  relato.push(marca.resumo)

  // A2: desligada pelo mesmo clique, a rotina andando.
  await chave.click()
  await expect(intensidade).toBeDisabled()
  await mestre.waitForTimeout(1_000)
  const deNovoMestre = await medir(mestre, MEDIR_MS)
  const deNovoAna = await medir(ana, MEDIR_MS)

  relato.push(`A  sem chuva, mestre: ${texto(semMestre)}`)
  relato.push(`A  sem chuva, Ana: ${texto(semAna)}`)
  relato.push(`B  chuva 100%, mestre: ${texto(comMestre)}`)
  relato.push(`B  chuva 100%, Ana: ${texto(comAna)}`)
  relato.push(`A2 sem chuva de novo, mestre: ${texto(deNovoMestre)}`)
  relato.push(`A2 sem chuva de novo, Ana: ${texto(deNovoAna)}`)
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, `${relato.join('\n')}\n`)

  await folha(mestre, quadros, 4, 300, `${PASTA_DA_PROVA}/3-folha-de-contato.png`)
  await folha(mestre, marca.quadros, 4, 300, `${PASTA_DA_PROVA}/5-folha-ampliada-da-marca.png`)
  await folha(mestre, [{ png: printMestre, legenda: 'mestre: Clima > Chuva de fogo, 100%' }, { png: printAna, legenda: 'Ana (jogadora): as mesmas pedras' }], 2, 760, `${PASTA_DA_PROVA}/4-mestre-e-ana-lado-a-lado.png`)

  expect([semMestre, semAna, comMestre, comAna, deNovoMestre, deNovoAna].flatMap((m) => m.longas).every((ms) => ms < 200)).toBe(true)
  expect(Math.max(comMestre.p95, comAna.p95)).toBeLessThanOrEqual(17)
})
