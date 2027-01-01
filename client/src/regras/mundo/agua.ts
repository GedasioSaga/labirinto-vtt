/**
 * A ÁGUA QUE CORRE: cada gota de chuva desce para o mar. A conta enche o terreno do mar para dentro (inundação por
 * prioridade): a célula nova é sempre igual ou mais alta que aquela para onde ela escoa, então nenhum rio sobe; cada célula
 * escoa para uma só, então eles se juntam em árvore; e duas diagonais nunca usam o mesmo quadrado, então nenhum cruza outro.
 */
import type { EscolhasDoMundo, GestoDoMundo } from '../../types/mapa/mundo'
import type { Ruido } from './base'
import type { LagoDoSorteio, Rio, Serra } from './tipos'
import { FINA, Fila, GROSSA, acaso, celula, cortarCantos, distancias, entre, noTraco, suave } from './base'
import { AREA_DO_LAGO, lagosComAsIlhas, mudarPedacos, pedacos } from './pedacos'

/** `vez`: quando a conta passou por cada célula. */
export interface Fluxo { cheio: Float32Array; para: Int32Array; ordem: number[]; vez: Int32Array }
interface Nascente { k: number; topo: number; x: number; chave: string }
/** O rio que ele riscou, pelo lugar da nascente: o traço não tem número, e o nome vai por ela. */
export const chaveDoRio = (pts: ArrayLike<number>): string => `rio-da-mao-${Math.round(pts[0])}-${Math.round(pts[1])}`

const VX = [1, -1, 0, 0, 1, 1, -1, -1], VY = [0, 0, 1, -1, 1, -1, 1, -1]

/** 0 no mar; na terra (e no lago), a distância até o mar em `u`. `lago` marca as águas fechadas menores que um mar. */
export function terraDaMalha(nota: Float32Array): { terra: Float32Array; lago: Uint8Array } {
  const { w, h } = GROSSA
  const { de, lista } = pedacos(nota, FINA.w, FINA.h)
  const ehLago = lista.map((p) => !p.terra && !p.borda && p.area < AREA_DO_LAGO), ehMar = lista.map((p, i) => !p.terra && !ehLago[i])
  const marFino = new Uint8Array(nota.length)
  for (let i = 0; i < nota.length; i += 1) marFino[i] = ehMar[de[i]] ? 1 : 0
  const d = distancias(marFino, FINA.w, FINA.h)
  const terra = new Float32Array(w * h), lago = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const f = (y * 3 + 1) * FINA.w + x * 3 + 1, k = y * w + x
    if (ehMar[de[f]]) continue
    terra[k] = Math.max(1, d[f] * FINA.passo); lago[k] = ehLago[de[f]] ? 1 : 0
  }
  return { terra, lago }
}

/** A altura em metros: planície que sobe devagar para dentro, com calombos, e as serras por cima. `serra` vai de 0 a 1. */
export function fazerAltura(terra: Float32Array, serras: readonly Serra[], ruido: Ruido): { altura: Float32Array; serra: Float32Array } {
  const { w, h, passo } = GROSSA
  const altura = new Float32Array(w * h), serra = new Float32Array(w * h)
  for (const r of serras) {
    const minha = new Float32Array(w * h)
    noTraco(r.pts, r.largura * 1.75, GROSSA, (k, d, onde) => {
      const px = (k % w) * passo, py = Math.floor(k / w) * passo
      const larg = r.largura * (0.8 + 0.42 * ruido.fbm(px / 90, py / 90 + 20, 2)), ponta = suave(0, 0.07, onde) * (1 - suave(0.9, 1, onde))
      minha[k] = Math.exp(-((d / larg) ** 2) * 1.5) * r.altura * (0.82 + 0.36 * ruido.n(px / 70 + 9, py / 70)) * (r.propria ? 0.25 + 0.75 * ponta : 1)
    })
    for (const g of r.cortes || []) noTraco(g.pts, g.raio, GROSSA, (k, d) => { minha[k] *= suave(0.55, 1, d / g.raio) })
    for (let k = 0; k < serra.length; k += 1) if (minha[k] > serra[k]) serra[k] = minha[k]
  }
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const k = y * w + x
    if (!terra[k]) { serra[k] = 0; continue }
    const px = (x + 0.5) * passo, py = (y + 0.5) * passo, dentro = 1 - Math.exp(-terra[k] / 190)
    const beira = suave(4, 26, terra[k])
    serra[k] = entre(serra[k] * (0.35 + 0.65 * beira), 0, 1.15)
    altura[k] = 12 + 420 * dentro * (0.75 + ruido.fbm(px / 210, py / 210 + 4, 3) * 0.8) + 130 * dentro * ruido.fbm(px / 46, py / 46, 3) + serra[k] ** 1.35 * 4300 * (0.85 + 0.3 * ruido.crista(px / 38, py / 38, 3))
  }
  return { altura, serra }
}

/**
 * Do mar para dentro, sempre pela célula mais baixa. Devolve o nível cheio, para onde cada uma escoa e a ordem. Muitas células empatam, e quem passa
 * primeiro decide o curso da água: com a `vez` de antes, uma ilha a menos não muda rios que ela nem toca.
 */
export function inundar(terra: Float32Array, altura: Float32Array, antes?: Int32Array): Fluxo {
  const { w, h } = GROSSA
  const cheio = new Float32Array(w * h), para = new Int32Array(w * h).fill(-1), visto = new Uint8Array(w * h), ordem: number[] = [], vez = new Int32Array(w * h)
  const fila = new Fila(w * h, antes)
  for (let k = 0; k < terra.length; k += 1) if (!terra[k]) { visto[k] = 1; fila.por(k, 0) }
  for (let n = 0; fila.n > 0; n += 1) {
    const k = fila.tirar(), x = k % w, y = (k - x) / w
    vez[k] = n
    if (terra[k]) ordem.push(k)
    for (let v = 0; v < 8; v += 1) {
      const nx = x + VX[v], ny = y + VY[v]
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const n = ny * w + nx
      if (visto[n]) continue
      if (v > 3) { const a = y * w + nx, b = ny * w + x; if (para[a] === b || para[b] === a) continue }
      visto[n] = 1; para[n] = k; cheio[n] = Math.max(altura[n], cheio[k] + 0.02); fila.por(n, cheio[n])
    }
  }
  return { cheio, para, ordem, vez }
}

/** Afunda o leito dos rios traçados à mão, da nascente até o mar: a água seguinte escolhe esse caminho sozinha. */
export function cavarRios(gestos: readonly GestoDoMundo[], terra: Float32Array, altura: Float32Array, antes: Fluxo): Nascente[] {
  const { w } = GROSSA
  const nascentes: Nascente[] = []
  for (const g of gestos) {
    if (g.tipo !== 'rio') continue
    let celulas: number[] = []
    for (let i = 2; i < g.pts.length; i += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(g.pts[i] - g.pts[i - 2], g.pts[i + 1] - g.pts[i - 1]) / 3))
      for (let j = 0; j <= n; j += 1) { const k = celula(GROSSA, g.pts[i - 2] + (g.pts[i] - g.pts[i - 2]) * j / n, g.pts[i - 1] + (g.pts[i + 1] - g.pts[i - 1]) * j / n); if (terra[k] && celulas[celulas.length - 1] !== k) celulas.push(k) }
    }
    if (celulas.length < 3) continue
    if (antes.cheio[celulas[0]] < antes.cheio[celulas[celulas.length - 1]]) celulas.reverse()
    celulas = [...new Set(celulas)]
    let k = antes.para[celulas[celulas.length - 1]]
    while (k >= 0 && terra[k]) { if (!celulas.includes(k)) celulas.push(k); k = antes.para[k] }
    const n = celulas.length, topo = altura[celulas[0]]
    celulas.forEach((c, i) => { const alvo = 1 + (n - i) * 0.15; altura[c] = Math.min(altura[c], alvo) })
    nascentes.push({ k: celulas[0], topo, x: celulas[0] % w, chave: chaveDoRio(g.pts) })
  }
  return nascentes
}

/** Junta a chuva rio abaixo e tira os rios: cada um vai da nascente até a foz ou até o rio maior em que deságua. */
export function fazerRios(semente: number, e: EscolhasDoMundo, terra: Float32Array, U: Float32Array, T: Float32Array, fluxo: Fluxo, nascentes: readonly Nascente[], ruido: Ruido): { vazao: Float32Array; corte: number; rios: Rio[] } {
  const { w, passo } = GROSSA
  const { cheio, para, ordem } = fluxo
  const vazao = new Float32Array(terra.length)
  for (const k of ordem) vazao[k] += (0.06 + U[k] ** 1.4 * 1.15) * (T[k] < -7 ? 0.12 : 1)
  const corte = 13 + (1 - e.rios) ** 1.6 * 190
  for (const n of nascentes) vazao[n.k] += corte * 1.6
  for (let i = ordem.length - 1; i >= 0; i -= 1) { const k = ordem[i]; if (terra[para[k]]) vazao[para[k]] += vazao[k] }
  if (e.rios <= 0 && nascentes.length === 0) return { vazao, rios: [], corte }
  const maior = new Int32Array(terra.length).fill(-1), filhos = new Map<number, number[]>(), fozes: number[] = []
  for (const k of ordem) {
    if (vazao[k] < corte) continue
    const p = para[k]
    if (!terra[p]) fozes.push(k)
    else { if (!filhos.has(p)) filhos.set(p, []); filhos.get(p)?.push(k); if (maior[p] < 0 || vazao[k] > vazao[maior[p]]) maior[p] = k }
  }
  // Todo ponto anda pelo mesmo ruído contínuo: os rios serpenteiam juntos, e dois vizinhos não se atravessam.
  const lugar = (k: number): [number, number] => {
    const x = k % w, y = (k - x) / w
    const px = (x + 0.5 + (acaso(semente, k, 3) - 0.5) * 0.56) * passo, py = (y + 0.5 + (acaso(semente, k, 4) - 0.5) * 0.56) * passo
    return [px + ruido.n(px / 27, py / 27 + 80) * 3.6, py + ruido.n(px / 27 + 40, py / 27) * 3.6]
  }
  const rios: { nos: number[]; vazao: number; foz: boolean }[] = []
  const pilha = fozes.map((k): [number, number] => [k, para[k]])
  for (let topo = pilha.pop(); topo; topo = pilha.pop()) {
    const [inicio, fim] = topo
    const nos = [fim]
    let k = inicio
    while (k >= 0) { nos.push(k); for (const f of filhos.get(k) || []) if (f !== maior[k]) pilha.push([f, k]); k = maior[k] }
    nos.reverse()
    if (nos.length < 5) continue
    rios.push({ nos, vazao: vazao[inicio], foz: !terra[fim] })
  }
  rios.sort((a, b) => b.vazao - a.vazao)
  return {
    vazao, corte,
    rios: rios.map((r, id) => {
      const pts = new Float32Array(r.nos.length * 2), larg = new Float32Array(r.nos.length), alt = new Float32Array(r.nos.length)
      r.nos.forEach((k, i) => {
        const [x, y] = lugar(k)
        pts[2 * i] = x; pts[2 * i + 1] = y; alt[i] = terra[k] ? cheio[k] : 0
        larg[i] = entre(0.75 + Math.sqrt(Math.max(0, vazao[r.nos[Math.min(i, r.nos.length - 2)]] - corte * 0.7)) * 0.105, 0.7, 6.2) * suave(-1, 5, i)
      })
      return { id, pts: cortarCantos(pts, 2, false), nosPts: pts, larg, alt, vazao: r.vazao, foz: r.foz, nos: r.nos }
    }),
  }
}

const RIO_TIRADO = 'rio-do-sorteio-'
/** O rio sorteado se conhece por onde passa, no curso de baixo: a nascente anda um pouco a cada desenho, e o leito fica. */
export const idDoRio = ({ nos }: Pick<Rio, 'nos'>): string => `${RIO_TIRADO}${nos[Math.floor(nos.length * 0.6)]}`
/** Até onde o leito pode ter andado, em células. */
const LEITO_PERTO = 3
export function rioDoId(rios: readonly Rio[], id: string): Rio | undefined {
  const k = id.startsWith(RIO_TIRADO) ? Number(id.slice(RIO_TIRADO.length)) : Number.NaN, { w } = GROSSA
  if (!Number.isInteger(k)) return undefined
  let melhor: Rio | undefined, d = LEITO_PERTO + 0.01
  for (const r of rios) if (!r.dele) for (const n of r.nos) { const q = Math.hypot(n % w - k % w, Math.floor(n / w) - Math.floor(k / w)); if (q < d) { d = q; melhor = r } }
  return melhor
}
/** Marca os rios que nasceram da mão e seca os que ele tirou. O afluente vai junto: sem onde desaguar, ele pararia no meio do chão. */
export function secarRios(gestos: readonly GestoDoMundo[], rios: readonly Rio[], nascentes: readonly Nascente[], vazao: Float32Array): Rio[] {
  for (const n of nascentes) { const r = rios.find((q) => !q.dele && q.nos.includes(n.k)); if (r) r.dele = n.chave }
  const saem = new Set<Rio>()
  for (const g of gestos) { const r = g.tipo === 'tirar' ? rioDoId(rios, g.id) : undefined; if (r) saem.add(r) }
  // O `Set` cresce durante a volta, e ela passa também por quem entrou: o afluente do afluente sai.
  for (const r of saem) { const leito = new Set(r.nos.slice(0, -1)); for (const q of rios) if (!q.dele && !q.foz && leito.has(q.nos[q.nos.length - 1])) saem.add(q); for (const k of leito) vazao[k] = 0 }
  return saem.size ? rios.filter((r) => !saem.has(r)) : [...rios]
}

/** Largura do rio num ponto `i` do traço já suavizado. */
export const larguraEm = (r: { pts: ArrayLike<number>; larg: ArrayLike<number> }, i: number): number => { const n = r.pts.length / 2 - 1, f = (i / n) * (r.larg.length - 1), a = Math.floor(f), b = Math.min(r.larg.length - 1, a + 1); return r.larg[a] + (r.larg[b] - r.larg[a]) * (f - a) }

/** Lagos novos nascem no caminho dos rios, no chão plano e longe do mar: sempre com água que entra e água que sai. */
export function acharLagos(semente: number, e: EscolhasDoMundo, terra: Float32Array, serra: Float32Array, vazao: Float32Array, corte: number): LagoDoSorteio[] {
  const { w, passo } = GROSSA
  const achados: LagoDoSorteio[] = []
  const quer = Math.round(e.lagos * 9)
  if (quer > 0) {
    const c: [number, number][] = []
    for (let k = 0; k < terra.length; k += 1) if (terra[k] > 62 && serra[k] < 0.2 && vazao[k] > corte * 1.15) c.push([acaso(semente, k, 12) + serra[k], k])
    c.sort((a, b) => a[0] - b[0])
    for (const [, k] of c) {
      if (achados.length >= quer) break
      const x = (k % w + 0.5) * passo, y = (Math.floor(k / w) + 0.5) * passo
      if (achados.some((a) => Math.hypot(a.x - x, a.y - y) < 190)) continue
      achados.push({ x, y, r: 11 + acaso(semente, k, 13) ** 2 * 26, a: acaso(semente, k, 14) * 3.14 })
    }
  }
  return achados
}
export function abrirLagos(nota: Float32Array, achados: readonly LagoDoSorteio[], ruidoB: Ruido, gestos: readonly GestoDoMundo[], limpa?: Float32Array): void {
  const abrir = (l: LagoDoSorteio): void => noTraco([l.x, l.y], l.r * 2, FINA, (i) => {
    const px = ((i % FINA.w) + 0.5) * FINA.passo, py = (Math.floor(i / FINA.w) + 0.5) * FINA.passo
    const c = Math.cos(l.a), n = Math.sin(l.a), dx = px - l.x, dy = py - l.y, u = (dx * c + dy * n) / 1.5, v = -dx * n + dy * c
    const d = Math.hypot(u, v) / l.r + ruidoB.fbm(px / 30, py / 30, 4, 0.55) * 0.7
    if (d < 1) nota[i] = Math.min(nota[i], (d - 1) * 0.5)
  })
  lagosComAsIlhas(achados, gestos, limpa).forEach(abrir)
  // Os do sorteio andam depois de abertos, e antes dos que ele pôs.
  mudarPedacos(nota, limpa, gestos, 'lago')
  for (const g of gestos) if (g.tipo === 'lago') abrir({ x: g.x, y: g.y, r: g.raio, a: g.a || 0.4 })
}
