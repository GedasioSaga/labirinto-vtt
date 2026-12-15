// PROVA DA ARTE DA GENTE (R1.3 da rotina de NPC, 15/12/2026): a folha lado a lado, protótipo aprovado × programa, no
// mesmo zoom (mesmos px por casa), de dia e de noite, com a multidão andando. Só roda com `LAB_PROVA_GENTE=1`, sobre o
// build com a sonda que o `scripts/medir-desempenho.cjs` deixa em `LAB_DES_DIST`:
//   LAB_PROVA_GENTE=1 LAB_DES_DIST=<dist> npx playwright test -c playwright.desempenho.config.ts desempenho/prova-gente-r13.spec.ts
// Sai em docs/design/imersao/rotina-no-programa/lado-a-lado.png. São 5 capturas de canvas (2 do protótipo, 2 do mestre e 1 da jogadora de noite;
// os cones escondidos) numa imagem só; o protótipo é o `docs/design/imersao/rotina/index.html` aberto do disco.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test, type Page } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../e2e/helpers/lanDeMentira'
import { AVENTURA_DA_ROTINA, centroDoPatio, discoDaRotina, GRADE_DA_ROTINA, jogadorasDaRotina } from './mapaDaRotina'

const LIGADA = process.env.LAB_PROVA_GENTE === '1'
const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..')
const SAIDA = resolve(RAIZ, 'docs', 'design', 'imersao', 'rotina-no-programa')
const PROTOTIPO = pathToFileURL(resolve(RAIZ, 'docs', 'design', 'imersao', 'rotina', 'index.html')).href
/** Px por casa nas duas telas (o programa chega perto pela roda; o protótipo recebe o mesmo número). */
const CASA_ALVO_PX = 40
const RECORTE = { largura: 720, altura: 440 }
const TELA = { width: 1600, height: 900 }

interface AppNaSonda {
  stage: { children: Array<{ scale: { x: number }; toGlobal: (p: { x: number; y: number }) => { x: number; y: number } }> }
  canvas: HTMLCanvasElement
  screen: { width: number; height: number }
  render: () => void
}
interface CamadaNaSonda {
  container: { children: Array<{ visible: boolean; children: Array<{ visible: boolean }> }> }
}
interface JanelaDoPrograma {
  __labSonda?: { appMestre?: AppNaSonda; vidaMestre?: CamadaNaSonda; appJogador?: AppNaSonda; vidaJogador?: CamadaNaSonda }
}
interface FiguranteDoPrototipo {
  x: number
  y: number
  cena: string
}
interface JanelaDoPrototipo {
  App?: { m?: { fig: FiguranteDoPrototipo[]; periodo: string } }
  Mestre?: { canvas: HTMLCanvasElement; cam: { x: number; y: number; e: number; ax: number | null }; cena: () => string; limparCache: () => void }
}

/** O recorte do meio do canvas, em PNG (base64). */
type Recorte = string

type Lado = 'appMestre' | 'appJogador'

async function noMeio(page: Page, k: Lado = 'appMestre'): Promise<{ x: number; y: number; escala: number; w: number; h: number }> {
  const meio = centroDoPatio()
  return page.evaluate(({ x, y, k }) => {
    const app = (window as unknown as JanelaDoPrograma).__labSonda?.[k] // as: a sonda pendura no window
    const mundo = app?.stage.children[0]
    if (app === undefined || mundo === undefined) throw new Error('sem ' + k + ' na sonda')
    const g = mundo.toGlobal({ x, y })
    const r = app.canvas.getBoundingClientRect()
    return { x: r.left + g.x, y: r.top + g.y, escala: mundo.scale.x, w: app.screen.width, h: app.screen.height }
  }, { ...meio, k })
}

/** Programa: o pátio no meio da tela (arrasto com o botão do meio) e a roda até a casa ter `CASA_ALVO_PX`. */
async function enquadrarOPatio(page: Page, k: Lado = 'appMestre'): Promise<number> {
  // A jogadora: a câmera segue a ficha dela, que nasce no pátio; só a roda.
  for (let i = 0; i < (k === 'appMestre' ? 8 : 0); i++) {
    const c = await noMeio(page)
    const dx = c.w / 2 - c.x
    const dy = c.h / 2 - c.y
    if (Math.hypot(dx, dy) < 30) break
    const de = { x: c.w / 2 - Math.max(-c.w * 0.4, Math.min(c.w * 0.4, dx)) / 2, y: c.h / 2 - Math.max(-c.h * 0.4, Math.min(c.h * 0.4, dy)) / 2 }
    await page.mouse.move(de.x, de.y)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(de.x + Math.max(-c.w * 0.4, Math.min(c.w * 0.4, dx)), de.y + Math.max(-c.h * 0.4, Math.min(c.h * 0.4, dy)), { steps: 12 })
    await page.mouse.up({ button: 'middle' })
    await page.waitForTimeout(150)
  }
  for (let i = 0; i < 60; i++) {
    const c = await noMeio(page, k)
    const px = GRADE_DA_ROTINA * c.escala
    if (Math.abs(px - CASA_ALVO_PX) < 3) break
    await page.mouse.move(c.w / 2, c.h / 2)
    await page.mouse.wheel(0, px < CASA_ALVO_PX ? -60 : 60)
    await page.waitForTimeout(80)
  }
  const c = await noMeio(page, k)
  return GRADE_DA_ROTINA * c.escala
}

/** O meio do canvas, sem os cones das 30 fichas com vida (o pior caso do R0 cobre o pátio inteiro e esconde a gente). */
async function recorteDoPrograma(page: Page, k: Lado = 'appMestre'): Promise<Recorte> {
  return page.evaluate(({ r, k }) => {
    const sonda = (window as unknown as JanelaDoPrograma).__labSonda // as: a sonda pendura no window
    const app = sonda?.[k]
    const cones = sonda?.[k === 'appMestre' ? 'vidaMestre' : 'vidaJogador']?.container.children[0]
    if (app === undefined) return ''
    if (cones !== undefined) cones.visible = false
    app.render()
    const res = app.canvas.width / app.screen.width
    const tela = document.createElement('canvas')
    tela.width = r.largura
    tela.height = r.altura
    const x = (app.screen.width - r.largura) / 2
    const y = (app.screen.height - r.altura) / 2
    tela.getContext('2d')?.drawImage(app.canvas, x * res, y * res, r.largura * res, r.altura * res, 0, 0, r.largura, r.altura)
    return tela.toDataURL('image/png').split(',')[1] ?? ''
  }, { r: RECORTE, k })
}

/** Programa: abre a mesa com o mapa da rotina no período dado e espera a gente andar. */
async function programa(page: Page, periodo: 'dia' | 'noite', baseURL: string): Promise<{ recorte: Recorte; casaPx: number; jogadora: Recorte | null }> {
  const { arquivos } = discoDaRotina(1)
  const chave = Object.keys(arquivos).find((k) => k.endsWith('/map.json'))
  if (chave === undefined) throw new Error('sem map.json no disco da rotina')
  const mapa = JSON.parse(arquivos[chave] ?? '{}') as Record<string, unknown> // as: o JSON do mapa, só o campo do período muda
  arquivos[chave] = JSON.stringify({ ...mapa, periodoFixo: periodo })
  const rede = await mestreAbreAMesa(page, { arquivos, aventura: AVENTURA_DA_ROTINA, codigo: 'GENT13', guardaAsGravacoes: false })
  await page.waitForFunction(() => {
    const camada = (window as unknown as JanelaDoPrograma).__labSonda?.vidaMestre // as: a sonda pendura no window
    return (camada?.container.children[2]?.children.filter((s) => s.visible).length ?? 0) > 20
  }, undefined, { timeout: 60_000 })
  const casaPx = await enquadrarOPatio(page)
  await page.waitForTimeout(1500)
  const recorte = await recorteDoPrograma(page)
  if (periodo === 'dia') return { recorte, casaPx, jogadora: null }
  // De noite, também a tela da Ana: a tinta da noite cheia (o mestre a vê pela metade) e a penumbra da beira da vista.
  const ana = jogadorasDaRotina(1).find((j) => j.medida)
  if (ana === undefined) throw new Error('sem jogadora medida no disco da rotina')
  const pagina = await jogadoraEntra(page.context().browser() ?? (() => { throw new Error('sem browser') })(), baseURL, rede, { clientId: ana.clientId, nome: ana.nome, viewport: TELA, espera: 20_000 })
  await mestreAtribui(page, ana.nome, ana.ficha)
  await pagina.waitForFunction(() => {
    const camada = (window as unknown as JanelaDoPrograma).__labSonda?.vidaJogador // as: a sonda pendura no window
    return (camada?.container.children[2]?.children.filter((s) => s.visible).length ?? 0) > 10
  }, undefined, { timeout: 60_000 })
  await enquadrarOPatio(pagina, 'appJogador')
  await pagina.waitForTimeout(1500)
  const jogadora = await recorteDoPrograma(pagina, 'appJogador')
  await fecharAsJogadoras()
  return { recorte, casaPx, jogadora }
}

/** Protótipo: a cena com mais gente, a câmera no meio dela com a mesma casa, no período dado. */
async function prototipo(page: Page, periodo: 'D' | 'N', casaPx: number): Promise<Recorte> {
  await page.goto(PROTOTIPO)
  await page.waitForFunction(() => ((window as unknown as JanelaDoPrototipo).App?.m?.fig.length ?? 0) > 10, undefined, { timeout: 30_000 }) // as: o protótipo pendura no window
  await page.waitForTimeout(4000)
  return page.evaluate(
    async ({ periodo, casaPx, r }) => {
      const w = window as unknown as JanelaDoPrototipo // as: o protótipo pendura no window
      const m = w.App?.m
      const mestre = w.Mestre
      if (m === undefined || mestre === undefined) return ''
      m.periodo = periodo
      mestre.limparCache()
      const cena = mestre.cena()
      const daCena = m.fig.filter((f) => f.cena === cena)
      const gente = daCena.length > 0 ? daCena : m.fig
      mestre.cam.ax = null
      mestre.cam.e = casaPx
      mestre.cam.x = gente.reduce((s, f) => s + f.x, 0) / gente.length
      mestre.cam.y = gente.reduce((s, f) => s + f.y, 0) / gente.length
      await new Promise((ok) => setTimeout(ok, 1200))
      const origem = mestre.canvas
      const res = origem.width / origem.getBoundingClientRect().width
      const tela = document.createElement('canvas')
      tela.width = r.largura
      tela.height = r.altura
      const x = (origem.width / res - r.largura) / 2
      const y = (origem.height / res - r.altura) / 2
      tela.getContext('2d')?.drawImage(origem, x * res, y * res, r.largura * res, r.altura * res, 0, 0, r.largura, r.altura)
      return tela.toDataURL('image/png').split(',')[1] ?? ''
    },
    { periodo, casaPx, r: RECORTE },
  )
}

/** A folha: 2 linhas (dia, noite) × 2 colunas (protótipo, programa), com o título de cada quadro. */
async function montarAFolha(page: Page, quadros: Array<{ titulo: string; png: Recorte }>, rodape: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ quadros, r, rodape }) => {
      const faixa = 30
      const folha = document.createElement('canvas')
      folha.width = 2 * r.largura + 30
      folha.height = Math.ceil(quadros.length / 2) * (r.altura + faixa) + 50
      const ctx = folha.getContext('2d')
      if (ctx === null) return ''
      ctx.fillStyle = '#151515'
      ctx.fillRect(0, 0, folha.width, folha.height)
      ctx.font = '16px sans-serif'
      for (let i = 0; i < quadros.length; i++) {
        const q = quadros[i]
        if (q === undefined) continue
        const img = new Image()
        img.src = `data:image/png;base64,${q.png}`
        await img.decode()
        const x = 10 + (i % 2) * (r.largura + 10)
        const y = 10 + Math.floor(i / 2) * (r.altura + faixa)
        ctx.fillStyle = '#f0f0f0'
        ctx.fillText(q.titulo, x, y + 16)
        ctx.drawImage(img, x, y + 24)
      }
      ctx.fillStyle = '#b8b8b8'
      ctx.fillText(rodape, 10, folha.height - 14)
      return folha.toDataURL('image/png').split(',')[1] ?? ''
    },
    { quadros, r: RECORTE, rodape },
  )
  return Buffer.from(base64, 'base64')
}

test('R1.3: a gente de fundo, protótipo × programa, de dia e de noite', async ({ browser, baseURL }) => {
  test.skip(!LIGADA, 'só com LAB_PROVA_GENTE=1')
  test.setTimeout(10 * 60_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const quadros: Array<{ titulo: string; png: Recorte }> = []
  let casa = CASA_ALVO_PX
  for (const [periodo, letra, nome] of [['dia', 'D', 'Dia'], ['noite', 'N', 'Noite']] as const) {
    const ctxProg = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
    const prog = await programa(await ctxProg.newPage(), periodo, baseURL)
    casa = prog.casaPx
    await ctxProg.close()
    const ctxProto = await browser.newContext({ viewport: TELA, deviceScaleFactor: 1 })
    const proto = await prototipo(await ctxProto.newPage(), letra, prog.casaPx)
    quadros.push({ titulo: `${nome}: protótipo aprovado`, png: proto }, { titulo: `${nome}: programa (R1.3), tela do mestre`, png: prog.recorte })
    if (prog.jogadora !== null) quadros.push({ titulo: 'Noite: programa (R1.3), tela da jogadora (tinta cheia e penumbra)', png: prog.jogadora })
    if (periodo === 'noite') {
      const png = await montarAFolha(ctxProto.pages()[0] as Page, quadros, `Mesmo zoom: ${casa.toFixed(1)} px por casa. Programa: mapa da medida da rotina (80 figurantes), período fixo da cena; cones das 30 fichas com vida escondidos na foto.`)
      mkdirSync(SAIDA, { recursive: true })
      writeFileSync(resolve(SAIDA, 'lado-a-lado.png'), png)
    }
    await ctxProto.close()
  }
})
