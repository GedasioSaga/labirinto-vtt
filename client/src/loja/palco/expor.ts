/**
 * COMO CADA IMAGEM VAI PARA A VITRINE. O mestre traz imagem de qualquer lugar: recorte com margem, foto com fundo, miúda, escura, comprida.
 * Primeiro se olha a imagem (só conta, sobre os pontos dela); depois ela é exposta do jeito que combina: em pé na tábua, numa moldura ou,
 * quando não há imagem, num cartão escrito. Roda no pintor de fundo, nunca na página.
 */
import type { Ctx, Pontos } from '../arte/pena'
import type { JeitoDeExpor, ModoDaFoto } from './pedidos'

interface ImagemOlhada {
  tipo: 'recorte' | 'foto'
  caixa: [number, number, number, number]
  luz: number
  quadradinhos: boolean
}
export interface Imagem extends ImagemOlhada {
  inteira: OffscreenCanvas
  limpa: OffscreenCanvas
}
interface ComoExpor {
  nome: string
  jeito: JeitoDeExpor
  modo: ModoDaFoto
  /** Pontos por unidade da régua do palco. */
  e: number
}
/** Pinta o desenho da categoria numa caixa quadrada. */
type Desenhar = (ctx: Ctx, x: number, y: number, lado: number) => void

/** Quanto uma imagem pode crescer antes de ficar borrada. */
const CRESCE_MAX = 2.6
/** Imagem até deste tamanho e com poucas cores é desenho em quadradinhos: cresce sem borrar. */
const MIUDA = 128
const CORES_DE_QUADRADINHO = 48
const ESCURA = 0.24
const CLARA = 0.84

const claridade = (d: ArrayLike<number>, i: number): number => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255

/** A cor da beirada, se ela for uma cor só e clara: papel branco, fundo de estúdio. Senão, nada. */
function corDaBeirada(d: Uint8ClampedArray, w: number, h: number): number[] | null {
  const beira: number[] = []
  for (let x = 0; x < w; x++) beira.push(x, x + (h - 1) * w)
  for (let y = 1; y < h - 1; y++) beira.push(y * w, y * w + w - 1)
  const meio = [0, 1, 2].map((c) => beira.map((p) => d[p * 4 + c]).sort((a, b) => a - b)[beira.length >> 1])
  const iguais = beira.filter((p) => [0, 1, 2].every((c) => Math.abs(d[p * 4 + c] - meio[c]) <= 14)).length
  return iguais / beira.length > 0.93 && claridade(meio, 0) > 0.72 ? meio : null
}

/**
 * Apaga o fundo liso a partir das beiradas, junto com a sombra mole que a coisa deita nele. Para onde a cor muda de repente: é a borda
 * da coisa. Devolve se deu certo.
 */
function apagarFundo(d: Uint8ClampedArray, w: number, h: number, cor: readonly number[]): boolean {
  /** 0: ainda não; 1: fundo; 2: sombra em cima do fundo. */
  const visto = new Uint8Array(w * h)
  /** O mais escuro que já se viu no caminho até cada ponto. */
  const piso = new Float32Array(w * h).fill(1)
  const fila: number[] = []
  const entra = (p: number, de: number): void => {
    if (visto[p]) return
    const i = p * 4
    const longe = Math.max(Math.abs(d[i] - cor[0]), Math.abs(d[i + 1] - cor[1]), Math.abs(d[i + 2] - cor[2]))
    // De dentro da sombra só se vai para mais escuro. Clarear outra vez é a coisa começando: louça branca, papel.
    const luz = claridade(d, i)
    if (de >= 0 && visto[de] === 2 && luz > piso[de] + 0.012) return
    if (longe > 16) {
      if (de < 0) return
      const j = de * 4
      const salto = Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2]))
      const partes = [0, 1, 2].map((c) => d[i + c] / Math.max(1, cor[c]))
      const sombra = Math.max(...partes) <= 1.02 && Math.min(...partes) > 0.42 && Math.max(...partes) - Math.min(...partes) < 0.3
      if (salto > 7 || !sombra) return
    }
    visto[p] = longe > 16 ? 2 : 1
    if (longe > 16) piso[p] = Math.min(luz, visto[de] === 2 ? piso[de] : 1)
    fila.push(p)
  }
  for (let x = 0; x < w; x++) { entra(x, -1); entra(x + (h - 1) * w, -1) }
  for (let y = 0; y < h; y++) { entra(y * w, -1); entra(y * w + w - 1, -1) }
  for (let p = fila.pop(); p !== undefined; p = fila.pop()) {
    const x = p % w
    if (x > 0) entra(p - 1, p)
    if (x < w - 1) entra(p + 1, p)
    if (p >= w) entra(p - w, p)
    if (p < w * (h - 1)) entra(p + w, p)
  }
  let sobra = 0
  let [x0, y0, x1, y1] = [w, h, 0, 0]
  for (let p = 0; p < w * h; p++) if (!visto[p]) { sobra++; const [x, y] = [p % w, Math.floor(p / w)]; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
  const parte = sobra / (w * h)
  // Sobrou um retângulo cheio, quase do tamanho da imagem: não era fundo, era a margem de uma carta ou de uma página, e ela faz parte.
  const caixa = Math.max(1, (x1 - x0) * (y1 - y0))
  const cheio = sobra / caixa > 0.93 && caixa / (w * h) > 0.6
  if (parte < 0.06 || parte > 0.95 || cheio) return false
  for (let p = 0; p < w * h; p++) {
    if (visto[p]) { d[p * 4 + 3] = 0; continue }
    // A borda fica macia: sem isto o recorte mostra um serrilhado branco.
    const x = p % w
    const vizinhos = Number(x > 0 && visto[p - 1] > 0) + Number(x < w - 1 && visto[p + 1] > 0) + Number(p >= w && visto[p - w] > 0) + Number(p < w * (h - 1) && visto[p + w] > 0)
    if (vizinhos) d[p * 4 + 3] = vizinhos > 1 ? 90 : 170
  }
  return true
}

/** Olha a imagem. Muda `d` quando tira o fundo. `caixa`: onde a coisa está de verdade; `luz`: a claridade média dela, de 0 a 1. */
export function olharImagem(d: Uint8ClampedArray, w: number, h: number): ImagemOlhada {
  let vazios = 0
  let naBeira = 0
  const cores = new Set<number>()
  for (let p = 0; p < w * h; p++) {
    const x = p % w
    if (d[p * 4 + 3] < 24) { vazios++; if (x === 0 || x === w - 1 || p < w || p >= w * (h - 1)) naBeira++ } else if (cores.size <= CORES_DE_QUADRADINHO) cores.add((d[p * 4] << 16) | (d[p * 4 + 1] << 8) | d[p * 4 + 2])
  }
  let tipo: ImagemOlhada['tipo'] = vazios > w * h * 0.03 && naBeira > (w + h) * 0.4 ? 'recorte' : 'foto'
  if (tipo === 'foto') {
    const cor = corDaBeirada(d, w, h)
    if (cor && apagarFundo(d, w, h, cor)) tipo = 'recorte'
  }
  let [x0, y0, x1, y1] = [w, h, 0, 0]
  let soma = 0
  let peso = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (d[i + 3] < 40) continue
    if (x < x0) x0 = x
    if (x >= x1) x1 = x + 1
    if (y < y0) y0 = y
    if (y >= y1) y1 = y + 1
    soma += claridade(d, i) * d[i + 3]
    peso += d[i + 3]
  }
  if (x1 <= x0) [x0, y0, x1, y1] = [0, 0, w, h]
  return { tipo, caixa: [x0, y0, x1 - x0, y1 - y0], luz: peso ? soma / peso : 0.5, quadradinhos: Math.max(w, h) <= MIUDA && cores.size <= CORES_DE_QUADRADINHO }
}

/** O giro que deixa uma coisa comprida maior dentro do espaço. Coisa de proporção comum não gira. */
function giroBom(w: number, h: number, W: number, H: number): { giro: number; escala: number } {
  const cabe = (g: number): number => { const [c, s] = [Math.abs(Math.cos(g)), Math.abs(Math.sin(g))]; return Math.min(W / (w * c + h * s), H / (w * s + h * c)) }
  if (Math.max(w / h, h / w) < 2.2) return { giro: 0, escala: cabe(0) }
  let melhor = { giro: 0, escala: cabe(0), nota: cabe(0) }
  for (let graus = 5; graus <= 65; graus += 5) {
    const g = ((w > h ? -graus : graus) * Math.PI) / 180
    const nota = cabe(g) * (1 - graus * 0.0015)
    if (nota > melhor.nota) melhor = { giro: g, escala: cabe(g), nota }
  }
  return melhor
}

// ---------------------------------------------------------------- expor
const sombra = (ctx: Ctx, cor: string, borrao: number, x = 0, y = 0): void => { ctx.shadowColor = cor; ctx.shadowBlur = borrao; ctx.shadowOffsetX = x; ctx.shadowOffsetY = y }
const semSombra = (ctx: Ctx): void => sombra(ctx, 'transparent', 0)
function manchaNoChao(ctx: Ctx, cx: number, y: number, rx: number, ry: number, op: number): void {
  ctx.save()
  ctx.translate(cx, y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, `rgba(28,16,10,${op})`); g.addColorStop(0.6, `rgba(28,16,10,${op * 0.55})`); g.addColorStop(1, 'rgba(28,16,10,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}
/** Desenha a parte útil da imagem com o centro em (cx, cy). */
function por(ctx: Ctx, img: Imagem, cx: number, cy: number, giro: number, escala: number): void {
  const [x, y, w, h] = img.caixa
  ctx.save()
  ctx.translate(cx, cy)
  if (giro) ctx.rotate(giro)
  ctx.imageSmoothingEnabled = !img.quadradinhos
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.limpa, x, y, w, h, (-w * escala) / 2, (-h * escala) / 2, w * escala, h * escala)
  ctx.restore()
}

/** Em pé na tábua, com a sombra dela. Coisa escura ganha um fio de luz em volta; coisa clara, um de sombra. */
function emPe(ctx: Ctx, img: Imagem, W: number, H: number, pe: number, e: number, solta: boolean): void {
  const [, , w, h] = img.caixa
  const [cabeW, cabeH] = [W * 0.93, pe - H * 0.035]
  const { giro, escala: cheia } = giroBom(w, h, cabeW, cabeH)
  const teto = img.quadradinhos ? Infinity : CRESCE_MAX * Math.max(1, e)
  let escala = Math.min(cheia, teto)
  if (img.quadradinhos && giro === 0 && escala >= 1) escala = Math.floor(escala)
  const [c, s] = [Math.abs(Math.cos(giro)), Math.abs(Math.sin(giro))]
  const alto = (w * s + h * c) * escala
  const largo = (w * c + h * s) * escala
  const [cx, cy] = [W / 2, pe - alto / 2]
  manchaNoChao(ctx, cx + largo * 0.04, pe - 1, largo * (giro ? 0.36 : 0.5), Math.max(4 * e, largo * 0.055), 0.6)
  if (img.luz < ESCURA) { sombra(ctx, 'rgba(255,230,184,0.95)', H * 0.06); por(ctx, img, cx, cy, giro, escala); por(ctx, img, cx, cy, giro, escala) }
  if (img.luz > CLARA) { sombra(ctx, 'rgba(58,32,16,0.9)', 3.5 * e); por(ctx, img, cx, cy, giro, escala) }
  sombra(ctx, 'rgba(30,16,8,0.5)', H * 0.045, H * 0.02, H * 0.022)
  por(ctx, img, cx, cy, giro, escala)
  semSombra(ctx)
  if (solta) { ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = 2 * e; ctx.strokeRect(cx - largo / 2, cy - alto / 2, largo, alto) }
}

const MADEIRA = ['#a87848', '#8d6039', '#6d472a', '#563620']
/** Numa moldura de madeira, com fio de latão e uma folga de papel. A proporção muito fora do comum completa com a própria imagem borrada. */
function naMoldura(ctx: Ctx, img: Imagem, W: number, H: number, pe: number, e: number): void {
  const { inteira } = img
  const proporcao = Math.min(2.1, Math.max(0.56, inteira.width / inteira.height))
  const t = Math.min(15 * e, Math.max(5 * e, Math.min(W, H) * 0.052))
  const papel = t * 0.6
  const [cabeW, cabeH] = [W * 0.94 - 2 * (t + papel), pe - H * 0.03 - 2 * (t + papel)]
  // O tamanho natural da janela é o da imagem: miúda, ela não cresce até borrar, e o papel em volta é que cresce.
  const natural = inteira.width / inteira.height > proporcao ? { w: inteira.width, h: inteira.width / proporcao } : { w: inteira.height * proporcao, h: inteira.height }
  const cheia = Math.min(cabeW / natural.w, cabeH / natural.h)
  const escala = Math.min(cheia, CRESCE_MAX * Math.max(1, e))
  const [jw, jh] = [natural.w * escala, natural.h * escala]
  const mais = Math.min(((cheia - escala) * Math.min(natural.w, natural.h)) / 2, Math.min(jw, jh) * 0.42)
  const [fw, fh] = [jw + 2 * (papel + mais + t), jh + 2 * (papel + mais + t)]
  const [x, y] = [(W - fw) / 2, pe - fh]
  manchaNoChao(ctx, W / 2 + fw * 0.03, pe - 1, fw * 0.54, Math.max(4 * e, fw * 0.05), 0.6)
  sombra(ctx, 'rgba(30,16,8,0.55)', H * 0.05, H * 0.022, H * 0.026)
  ctx.fillStyle = MADEIRA[1]
  ctx.fillRect(x, y, fw, fh)
  semSombra(ctx)
  const lado = (pontos: Pontos, cor: string): void => { ctx.fillStyle = cor; ctx.beginPath(); pontos.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill() }
  const [x1, y1] = [x + fw, y + fh]
  lado([[x, y], [x1, y], [x1 - t, y + t], [x + t, y + t]], MADEIRA[0])
  lado([[x, y], [x + t, y + t], [x + t, y1 - t], [x, y1]], MADEIRA[1])
  lado([[x1, y], [x1, y1], [x1 - t, y1 - t], [x1 - t, y + t]], MADEIRA[2])
  lado([[x, y1], [x + t, y1 - t], [x1 - t, y1 - t], [x1, y1]], MADEIRA[3])
  ctx.strokeStyle = 'rgba(255,224,170,0.4)'; ctx.lineWidth = 1.2 * e
  ctx.beginPath(); ctx.moveTo(x + 1.5 * e, y1 - t); ctx.lineTo(x + 1.5 * e, y + 1.5 * e); ctx.lineTo(x1 - t, y + 1.5 * e); ctx.stroke()
  ctx.strokeStyle = '#3f2817'; ctx.lineWidth = 1.4 * e; ctx.strokeRect(x, y, fw, fh)
  ctx.fillStyle = '#eadfc6'
  ctx.fillRect(x + t, y + t, fw - 2 * t, fh - 2 * t)
  ctx.strokeStyle = '#d9ab53'; ctx.lineWidth = Math.max(1.4 * e, t * 0.2); ctx.strokeRect(x + t, y + t, fw - 2 * t, fh - 2 * t)
  const [jx, jy] = [x + t + papel + mais, y + t + papel + mais]
  ctx.save()
  ctx.beginPath(); ctx.rect(jx, jy, jw, jh); ctx.clip()
  ctx.imageSmoothingEnabled = !img.quadradinhos
  ctx.imageSmoothingQuality = 'high'
  const [iw, ih] = [inteira.width * escala, inteira.height * escala]
  if (iw < jw - 1 || ih < jh - 1) {
    const c = Math.max(jw / inteira.width, jh / inteira.height) * 1.15
    ctx.filter = `blur(${Math.max(3, jh * 0.05)}px) brightness(0.62)`
    ctx.drawImage(inteira, jx + (jw - inteira.width * c) / 2, jy + (jh - inteira.height * c) / 2, inteira.width * c, inteira.height * c)
    ctx.filter = 'none'
  }
  // Foto quase sem luz: a lampadinha da moldura clareia o bastante para se ver o que é.
  if (img.luz < ESCURA / 2) ctx.filter = 'brightness(1.7)'
  ctx.drawImage(inteira, jx + (jw - iw) / 2, jy + (jh - ih) / 2, iw, ih)
  ctx.filter = 'none'
  const brilho = ctx.createLinearGradient(jx, jy, jx + jw * 0.8, jy + jh)
  brilho.addColorStop(0, 'rgba(255,248,226,0.24)'); brilho.addColorStop(0.42, 'rgba(255,248,226,0.03)'); brilho.addColorStop(1, 'rgba(24,12,8,0.14)')
  ctx.fillStyle = brilho
  ctx.fillRect(jx, jy, jw, jh)
  ctx.restore()
  ctx.strokeStyle = 'rgba(50,30,16,0.55)'; ctx.lineWidth = 1.2 * e; ctx.strokeRect(jx, jy, jw, jh)
}

/** Parte o nome em linhas que cabem. */
function linhasDe(ctx: Ctx, texto: string, largura: number): string[] {
  const linhas = ['']
  for (const palavra of texto.split(' ')) {
    const junto = linhas.at(-1) ? `${linhas.at(-1)} ${palavra}` : palavra
    if (ctx.measureText(junto).width <= largura || !linhas.at(-1)) linhas[linhas.length - 1] = junto
    else linhas.push(palavra)
  }
  return linhas
}
/** Sem imagem: um cartão de papel com o desenho da categoria, a tinta, e o nome escrito. `desenhar` pinta esse desenho numa caixa. */
function noCartao(ctx: Ctx, nome: string, desenhar: Desenhar, W: number, H: number, pe: number, e: number): void {
  const alto = pe - H * 0.05
  const largo = Math.min(W * 0.9, alto * 0.86)
  const [x, y] = [(W - largo) / 2, pe - alto]
  manchaNoChao(ctx, W / 2, pe - 1, largo * 0.52, Math.max(4 * e, largo * 0.05), 0.55)
  ctx.save()
  ctx.translate(W / 2, pe); ctx.rotate(-0.022); ctx.translate(-W / 2, -pe)
  sombra(ctx, 'rgba(30,16,8,0.5)', H * 0.045, H * 0.02, H * 0.022)
  const papel = ctx.createLinearGradient(x, y, x + largo * 0.6, y + alto)
  papel.addColorStop(0, '#fbf2dc'); papel.addColorStop(0.55, '#efdfba'); papel.addColorStop(1, '#dcc594')
  ctx.fillStyle = papel
  ctx.beginPath(); ctx.roundRect(x, y, largo, alto, 5 * e); ctx.fill()
  semSombra(ctx)
  const m = largo * 0.055
  ctx.strokeStyle = 'rgba(104,66,34,0.75)'; ctx.lineWidth = 1.6 * e
  ctx.beginPath(); ctx.roundRect(x + m, y + m, largo - 2 * m, alto - 2 * m, 3 * e); ctx.stroke()
  // Primeiro a letra: o desenho fica com o que sobrar.
  const dentro = largo - 4 * m
  let tam = Math.min(largo * 0.155, 30 * e)
  let linhas: string[]
  do { ctx.font = `400 ${tam}px "Sitka Display", Sitka, Constantia, Georgia, serif`; linhas = linhasDe(ctx, nome, dentro); tam *= 0.92 } while ((linhas.length > 3 || linhas.some((l) => ctx.measureText(l).width > dentro)) && tam > 7 * e)
  const altoDaLinha = tam * 1.2
  ctx.fillStyle = '#4a2f1c'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  const base = pe - 2.1 * m - (linhas.length - 1) * altoDaLinha
  linhas.forEach((l, i) => ctx.fillText(l, W / 2, base + i * altoDaLinha))
  const lado = Math.min(dentro, base - tam - (y + 1.6 * m))
  if (lado > 14 * e) { ctx.globalAlpha = 0.82; ctx.filter = 'sepia(0.9) saturate(0.75) contrast(0.92)'; desenhar(ctx, (W - lado) / 2, y + 1.7 * m, lado); ctx.filter = 'none'; ctx.globalAlpha = 1 }
  ctx.restore()
}

/** Bem pequena, na lista e na mochila: a coisa recortada inteira, ou a foto cortada no quadrado. */
function miudinha(ctx: Ctx, img: Imagem, W: number, H: number, e: number): void {
  if (img.tipo === 'recorte') {
    const [, , w, h] = img.caixa
    const { giro, escala } = giroBom(w, h, W * 0.94, H * 0.94)
    if (img.luz < ESCURA) sombra(ctx, 'rgba(255,230,184,0.9)', 5 * e)
    por(ctx, img, W / 2, H / 2, giro, img.quadradinhos && escala >= 1 && !giro ? Math.floor(escala) : escala)
    semSombra(ctx)
    return
  }
  const { inteira } = img
  const c = Math.max(W / inteira.width, H / inteira.height)
  ctx.save()
  ctx.beginPath(); ctx.roundRect(W * 0.04, H * 0.04, W * 0.92, H * 0.92, W * 0.1); ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  if (img.luz < ESCURA / 2) ctx.filter = 'brightness(1.6)'
  ctx.drawImage(inteira, (W - inteira.width * c) / 2, (H - inteira.height * c) / 2, inteira.width * c, inteira.height * c)
  ctx.restore()
}

/**
 * Expõe uma coisa em `W` x `H` pontos. `img`: a imagem já olhada, ou nada. `desenhar(ctx, x, y, lado)`: o desenho da categoria.
 * `modo`: 'vitrine' (com tábua embaixo), 'livre' (sem tábua: bandeja, prato da balança) ou 'mini'. `e`: pontos por unidade do palco.
 */
export function expor(ctx: Ctx, img: Imagem | null, { nome, jeito, modo, e }: ComoExpor, desenhar: Desenhar, W: number, H: number): void {
  if (modo === 'mini') { if (img) miudinha(ctx, img, W, H, e); else desenhar(ctx, W * 0.06, H * 0.03, Math.min(W, H) * 0.9); return }
  const pe = H - Math.max(5 * e, H * 0.045)
  if (!img) noCartao(ctx, nome, desenhar, W, H, pe, e)
  else if (jeito === 'moldura' || (jeito === 'sozinho' && img.tipo === 'foto')) naMoldura(ctx, img, W, H, pe, e)
  else emPe(ctx, img.tipo === 'foto' ? { ...img, limpa: img.inteira, caixa: [0, 0, img.inteira.width, img.inteira.height] } : img, W, H, pe, e, img.tipo === 'foto')
}
