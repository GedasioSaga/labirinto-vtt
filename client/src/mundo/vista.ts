/**
 * A VISTA: mostra o mapa em azulejos que os pintores fazem e deixa andar e aproximar sem esperar por eles. Trocar de mundo ou
 * de estilo prepara a folha nova por trás e só vira quando o que está à vista já está pronto. É a mesma na tela do mestre e na
 * da jogadora.
 */
import { movimentoReduzido } from '../lib/movimento'
import { ALT, GROSSA, LARG, entre } from '../regras/mundo/base'
import { type BeiraDoConhecido, opacidade } from '../regras/mundo/conhecido'
import { DETALHE, NIVEIS, type Rotulo, nivelPara } from '../regras/mundo/rotulos'
import type { Pintores } from './operarios'
import { fazerGrao } from './pintor/chao'
import { novaTela, pincelDe } from './pintor/cores'
import type { CenaDoPintor } from './trabalho'

const LADO = 512, VIRADA = 180, PERTO = 6.5
/** A folha das peças da jogadora, em pixels por `u`. */
const ESCALA_DAS_PECAS = 1.5
const NITIDEZ_MAXIMA = 2
const PEDIDOS_POR_PINTOR = 2

/** O que as barras tomam de cada lado, em px. A folha inteira cabe entre elas, sem nada por cima. */
export interface Beirada { esq: number; dir: number; cima: number; baixo: number }
export interface QuadroDaVista { z: number; agora: number; um: number }
/** Desenha por cima do mapa, em `u`. Devolver `true` pede outro quadro. */
export type Camada = (g: CanvasRenderingContext2D, q: QuadroDaVista) => boolean

/** `papel`: a folha da jogadora, com o papel em branco por cima do que ela não conhece e as peças por cima dele. */
export interface CenaNova extends Omit<CenaDoPintor, 'cena'> { papel: boolean }
interface CenaNaTela extends CenaNova {
  numero: number
  azulejos: Map<string, ImageBitmap>
  pedidos: Set<string>
  rotulos: Rotulo[][]
  pecas: ImageBitmap | null
}
interface Falta { k: string; nivel: number; i: number; j: number }
export interface OpcoesDaVista {
  canvas: HTMLCanvasElement
  pintores: Pintores
  /** Quantos azulejos ficam na memória. */
  teto: number
  beirada: () => Beirada
  aoVirar: () => void
  aoFalhar: (erro: Error) => void
  aoMexer: () => void
}
export type Vista = ReturnType<typeof criarVista>

export function criarVista({ canvas, pintores, teto, beirada, aoVirar, aoFalhar, aoMexer }: OpcoesDaVista) {
  const g = pincelDaPagina(canvas), camadas: Camada[] = []
  let dpr = 1, L = 1, A = 1, z = 0.5, cx = LARG / 2, cy = ALT / 2, virou = 0, quadro = 0, numero = 0, inteira = true, fechada = false
  let cena: CenaNaTela | null = null, nova: CenaNaTela | null = null, antiga: CenaNaTela | null = null
  let voo: { t0: number; dura: number; de: [number, number, number]; para: [number, number, number] } | null = null
  let nevoa: { tela: OffscreenCanvas; linha: Path2D; alfa: number } | null = null
  let folhaDaNevoa: OffscreenCanvas | null = null, papel: OffscreenCanvas | null = null, falha = ''

  const minimo = (): number => { const b = beirada(); return Math.max(0.05, Math.min((L - b.esq - b.dir) / (LARG + 8), (A - b.cima - b.baixo) / (ALT + 30))) }
  const nivelAtual = (): number => nivelPara(z * dpr)

  const pedirQuadro = (): void => { if (!quadro && !fechada) quadro = requestAnimationFrame(desenhar) }
  function medir(): void {
    const c = canvas.getBoundingClientRect(), estava = inteira
    dpr = Math.min(NITIDEZ_MAXIMA, window.devicePixelRatio || 1); L = Math.max(50, c.width); A = Math.max(50, c.height)
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr)
    if (estava) z = minimo()
    prender(); pedirQuadro(); bombear()
  }
  /** Um eixo: a folha que cabe fica no meio do que sobra entre as barras; a que não cabe não foge da tela. */
  const noEixo = (c: number, meia: number, tamanho: number, antes: number, depois: number): number => (meia * 2 - antes - depois >= tamanho ? tamanho / 2 + (depois - antes) / 2 : entre(c, meia - 30 - antes, tamanho - meia + 30 + depois))
  function prender(): void {
    z = entre(z, minimo(), PERTO); inteira = z <= minimo() * 1.002
    const b = beirada()
    cx = noEixo(cx, L / z / 2, LARG, b.esq / z, b.dir / z); cy = noEixo(cy, A / z / 2, ALT, b.cima / z, b.baixo / z)
  }
  const paraTela = (x: number, y: number): [number, number] => [(x - cx) * z + L / 2, (y - cy) * z + A / 2]
  const paraMundo = (px: number, py: number): [number, number] => { const c = canvas.getBoundingClientRect(); return [(px - c.left - L / 2) / z + cx, (py - c.top - A / 2) / z + cy] }

  /** O que falta pintar, do mais importante para o menos: o que se vê, a folha de longe e a volta do que se vê. */
  function* faltam(c: CenaNaTela): Generator<Falta, undefined> {
    const n = nivelAtual(), lado = LADO / NIVEIS[n], x0 = Math.floor((cx - L / z / 2) / lado), x1 = Math.floor((cx + L / z / 2) / lado), y0 = Math.floor((cy - A / z / 2) / lado), y1 = Math.floor((cy + A / z / 2) / lado), mi = (x0 + x1) / 2, mj = (y0 + y1) / 2, l: [number, number, number, number][] = []
    for (let j = y0 - 1; j <= y1 + 1; j += 1) for (let i = x0 - 1; i <= x1 + 1; i += 1) if (i >= 0 && j >= 0 && i * lado < LARG && j * lado < ALT) l.push([i < x0 || i > x1 || j < y0 || j > y1 ? 1 : 0, Math.hypot(i - mi, j - mj), i, j])
    l.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const pede = (nivel: number, i: number, j: number): Falta | null => { const k = `${nivel},${i},${j}`; return c.azulejos.has(k) || c.pedidos.has(k) ? null : { k, nivel, i, j } }
    for (const [fora, , i, j] of l) if (!fora) { const p = pede(n, i, j); if (p) yield p }
    const l0 = LADO / NIVEIS[0]
    for (let j = 0; j * l0 < ALT; j += 1) for (let i = 0; i * l0 < LARG; i += 1) { const p = pede(0, i, j); if (p) yield p }
    for (const [fora, , i, j] of l) if (fora) { const p = pede(n, i, j); if (p) yield p }
  }
  function aVista(c: CenaNaTela): boolean {
    const n = nivelAtual(), lado = LADO / NIVEIS[n]
    for (let j = Math.max(0, Math.floor((cy - A / z / 2) / lado)); j * lado < Math.min(ALT, cy + A / z / 2); j += 1) for (let i = Math.max(0, Math.floor((cx - L / z / 2) / lado)); i * lado < Math.min(LARG, cx + L / z / 2); i += 1) if (!c.azulejos.has(`${n},${i},${j}`)) return false
    return !c.papel || c.pecas !== null
  }
  function bombear(): void {
    const c = nova ?? cena
    if (!c || fechada) return
    const fila = faltam(c)
    for (const p of [...pintores.lista].sort((a, b) => a.ocupado - b.ocupado)) while (p.ocupado < PEDIDOS_POR_PINTOR) {
      const q = fila.next().value
      if (!q) return
      c.pedidos.add(q.k)
      const lado = LADO / NIVEIS[q.nivel]
      p.pedir('azulejo', { cena: c.numero, x: q.i * lado, y: q.j * lado, lado: LADO, nivel: q.nivel }).then((r) => {
        c.pedidos.delete(q.k)
        if (!r) return
        if (fechada || (c !== nova && c !== cena)) { r.imagem.close(); return }
        c.azulejos.set(q.k, r.imagem)
        podar(c)
        virar(); pedirQuadro(); bombear()
      }).catch(falhou)
    }
  }
  const falhou = (e: unknown): void => { const erro = e instanceof Error ? e : new Error(String(e)); if (fechada || falha === erro.message) return; falha = erro.message; aoFalhar(erro) }
  /** O teto de memória: primeiro sai o que é de outra aproximação; a folha de longe é a última, porque é ela que tapa buraco. */
  function podar(c: CenaNaTela): void {
    if (c.azulejos.size <= teto) return
    const n = nivelAtual(), folga = Math.max(4, Math.round(teto * 0.12))
    for (const so of [(v: number) => v !== 0 && v !== n, (v: number) => v !== 0]) for (const [k, b] of c.azulejos) {
      if (!so(Number(k[0]))) continue
      b.close(); c.azulejos.delete(k)
      if (c.azulejos.size <= teto - folga) return
    }
  }
  function virar(): void {
    if (!nova || !aVista(nova)) return
    if (antiga) largar(antiga)
    antiga = cena; cena = nova; nova = null; virou = movimentoReduzido() || !antiga ? 0 : performance.now()
    if (!virou && antiga) { largar(antiga); antiga = null }
    aoVirar()
  }
  const largar = (c: CenaNaTela): void => { for (const b of c.azulejos.values()) b.close(); c.pecas?.close(); c.pecas = null; c.azulejos.clear() }

  /** Só o último pedido vale. */
  function trocarCena(dados: CenaNova): void {
    numero += 1
    // O mundo que ia na folha que não chegou a virar ainda não está nos pintores que não o leram; quem chama manda sempre o que mudou.
    if (nova) largar(nova)
    const c: CenaNaTela = { ...dados, numero, azulejos: new Map(), pedidos: new Set(), rotulos: [], pecas: null }
    nova = c
    const { estilo, ligas, fotos, soNomes, mundo } = dados, qual = numero
    for (const p of pintores.lista) p.pedir('cena', { cena: qual, mundo, estilo, ligas: dados.papel ? { ...ligas, semPecas: true } : ligas, fotos, soNomes }).then(bombear).catch(falhou)
    if (dados.papel) pintores.lista[0].pedir('pecas', { cena: qual, escala: ESCALA_DAS_PECAS, noPapel: true }).then((r) => { if (!r) return; if (fechada || c !== nova && c !== cena) { r.imagem.close(); return } c.pecas = r.imagem; virar(); pedirQuadro() }).catch(falhou)
  }
  /** Os nomes que estão à vista, para o clique saber qual foi. */
  async function rotulos(): Promise<readonly Rotulo[]> {
    const c = cena, n = nivelAtual()
    if (!c) return []
    c.rotulos[n] ??= (await pintores.lista[0].pedir('rotulos', { cena: c.numero, nivel: n })) ?? []
    return c.rotulos[n]
  }

  function pintarCena(c: CenaNaTela, alfa: number): void {
    const n = nivelAtual(), e = z * dpr, ox = canvas.width / 2 - cx * e, oy = canvas.height / 2 - cy * e
    // O azulejo da ponta passa da folha: o recorte segura a sobra.
    g.save(); g.beginPath(); g.rect(ox, oy, LARG * e, ALT * e); g.clip()
    g.globalAlpha = alfa
    for (let v = c.azulejos.size && aVista(c) ? n : 0; v <= n; v += 1) {
      const lado = LADO / NIVEIS[v] * e
      for (let j = Math.max(0, Math.floor(-oy / lado)); j * lado + oy < canvas.height && j * lado < ALT * e; j += 1) for (let i = Math.max(0, Math.floor(-ox / lado)); i * lado + ox < canvas.width && i * lado < LARG * e; i += 1) {
        const b = c.azulejos.get(`${v},${i},${j}`)
        if (!b) continue
        const x = Math.round(ox + i * lado), y = Math.round(oy + j * lado)
        g.drawImage(b, x, y, Math.round(ox + (i + 1) * lado) - x, Math.round(oy + (j + 1) * lado) - y)
      }
    }
    g.restore()
  }
  function pintarNevoa(n: NonNullable<typeof nevoa>): void {
    if (!folhaDaNevoa || folhaDaNevoa.width !== canvas.width || folhaDaNevoa.height !== canvas.height) folhaDaNevoa = new OffscreenCanvas(canvas.width, canvas.height)
    const q = folhaDaNevoa.getContext('2d'), e = z * dpr, ox = canvas.width / 2 - cx * e, oy = canvas.height / 2 - cy * e
    if (!q) return
    papel ??= papelEmBranco()
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'
    const p = q.createPattern(papel, 'repeat')
    p?.setTransform(new DOMMatrix([1, 0, 0, 1, ox % 256, oy % 256])); q.fillStyle = p ?? '#e4cda0'; q.fillRect(0, 0, canvas.width, canvas.height)
    q.globalCompositeOperation = 'destination-in'; q.imageSmoothingQuality = 'high'; q.drawImage(n.tela, ox, oy, LARG * e, ALT * e)
    g.globalAlpha = n.alfa; g.drawImage(folhaDaNevoa, 0, 0)
    g.setTransform(e, 0, 0, e, ox, oy); g.lineJoin = 'round'
    const riscar = (cor: string, w: number, traco: number[]): void => { g.strokeStyle = cor; g.lineWidth = w; g.setLineDash(traco); g.stroke(n.linha) }
    riscar('rgba(92,58,28,0.16)', 14, []); riscar('rgba(92,58,28,0.3)', 5, []); riscar('rgba(58,36,18,0.75)', 1.4 / z + 0.5, [7 / z, 4 / z])
    g.setLineDash([]); g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0)
  }
  function desenhar(agora: number): void {
    quadro = 0
    if (voo) {
      const t = entre((agora - voo.t0) / voo.dura, 0, 1), s = 1 - (1 - t) ** 3
      z = voo.de[2] * (voo.para[2] / voo.de[2]) ** s; cx = voo.de[0] + (voo.para[0] - voo.de[0]) * s; cy = voo.de[1] + (voo.para[1] - voo.de[1]) * s
      prender()
      if (t >= 1) voo = null; else pedirQuadro()
      bombear(); aoMexer()
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, canvas.width, canvas.height)
    if (cena) {
      const t = virou ? entre((agora - virou) / VIRADA, 0, 1) : 1
      if (t < 1 && antiga) { pintarCena(antiga, 1); pintarCena(cena, t); pedirQuadro() } else { if (antiga) { largar(antiga); antiga = null; virou = 0 } pintarCena(cena, 1) }
      if (nevoa) pintarNevoa(nevoa)
      if (cena.pecas) { const e = z * dpr; g.drawImage(cena.pecas, canvas.width / 2 - cx * e, canvas.height / 2 - cy * e, LARG * e, ALT * e) }
    }
    const e = z * dpr
    g.setTransform(e, 0, 0, e, canvas.width / 2 - cx * e, canvas.height / 2 - cy * e)
    let anda = false
    for (const c of camadas) if (c(g, { z, agora, um: 1 / z })) anda = true
    if (anda) pedirQuadro()
  }
  const medidor = new ResizeObserver(medir)
  medidor.observe(canvas)
  const mexeu = (): void => { prender(); pedirQuadro(); bombear(); aoMexer() }
  const irPara = (x: number, y: number, quanto = z, dura = 420): void => { voo = { t0: performance.now(), dura: movimentoReduzido() ? 1 : dura, de: [cx, cy, z], para: [x, y, entre(quanto, minimo(), PERTO)] }; pedirQuadro() }
  return {
    trocarCena, rotulos, paraTela, paraMundo, pedirQuadro, camadas, irPara,
    ver: () => ({ z, L, A, detalhe: DETALHE[nivelAtual()], inteira: z <= minimo() * 1.01 }),
    /** A cena que está na tela, e se já não há outra a caminho. */
    numeroDaCena: () => cena?.numero ?? null, pronta: () => cena !== null && nova === null && aVista(cena), esperando: () => nova !== null,
    mover(dx: number, dy: number): void { voo = null; cx -= dx / z; cy -= dy / z; mexeu() },
    aproximar(f: number, px?: number, py?: number): void {
      const c = canvas.getBoundingClientRect(), a = px === undefined ? L / 2 : px - c.left, b = py === undefined ? A / 2 : py - c.top, x = (a - L / 2) / z + cx, y = (b - A / 2) / z + cy
      voo = null; z = entre(z * f, minimo(), PERTO); cx = x - (a - L / 2) / z; cy = y - (b - A / 2) / z; mexeu()
    },
    folhaInteira(): void { irPara(LARG / 2, ALT / 2, minimo(), 300) },
    /** Sem beira, o papel em branco sai. */
    trocarNevoa(beira: BeiraDoConhecido | null, alfa = 1): void {
      nevoa = beira && { ...papelDaBeira(beira), alfa }
      pedirQuadro()
    },
    fechar(): void {
      fechada = true
      cancelAnimationFrame(quadro); medidor.disconnect()
      for (const c of [cena, nova, antiga]) if (c) largar(c)
      cena = nova = antiga = null
    },
  }
}

function pincelDaPagina(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = canvas.getContext('2d', { alpha: false })
  if (!g) throw new Error('Este computador não abriu a tela de desenho do mapa do mundo.')
  return g
}
function papelEmBranco(): OffscreenCanvas {
  const t = novaTela(256, 256), c = pincelDe(t)
  c.fillStyle = '#e4cda0'; c.fillRect(0, 0, 256, 256); c.drawImage(fazerGrao('papel'), 0, 0)
  return t
}
function papelDaBeira(beira: BeiraDoConhecido): { tela: OffscreenCanvas; linha: Path2D } {
  const { w, h } = GROSSA, tela = novaTela(w, h), c = pincelDe(tela), img = c.createImageData(w, h), linha = new Path2D()
  for (let k = 0; k < w * h; k += 1) img.data[k * 4 + 3] = opacidade(beira.campo[k]) * 255
  c.putImageData(img, 0, 0)
  for (const a of beira.linha) { linha.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) linha.lineTo(a[i], a[i + 1]); linha.closePath() }
  return { tela, linha }
}
