/**
 * O QUE DA CAPITAL A JOGADORA VÊ. O corpo alto segura olho e passo como uma casa, e só entra no pacote depois que ela o
 * viu; o que fica em cima dele (a cúpula, o andar de cima) vai junto. Vai só forma e lugar: nada diz o que é, de quem é
 * nem quantos há, e toda lista vai em ordem de lugar.
 */
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, medirLinha, varrerContorno } from '../contas.js'
import { tracosDaMuralha } from '../muralha.js'
import { linhaDaRua } from '../ruas.js'
import { imperioDe } from './estilos.js'
import { cenaDoImperio, tintasDaCena } from './vidaDoImperio.js'

/** Começa no chão e passa da cabeça dela: segura o olho. */
const ehParede = (c) => c.z0 < 1 && c.z1 > 1.6 && c.topo !== 'bandeira'
const LADOS_DA_RODA = 16
/** A quantos quadrados do primeiro muro ela chega pela estrada. */
const ANTES_DO_MURO = 14

export function cantosDoCorpo({ f, x, y, giro, w, d }) {
  if (!f) return cantosDoRetangulo(x, y, giro, w, d)
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  return Array.from({ length: LADOS_DA_RODA }, (_, k) => {
    const a = (k / LADOS_DA_RODA) * Math.PI * 2
    const [u, v] = [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2]
    return [x + u * co - v * si, y + u * si + v * co]
  })
}
const dentroDoCorpo = (c, x, y) => {
  const [dx, dy] = [x - c.x, y - c.y]
  const [u, v] = [dx * Math.cos(c.giro) + dy * Math.sin(c.giro), dy * Math.cos(c.giro) - dx * Math.sin(c.giro)]
  return c.f ? Math.hypot(u / (c.w / 2), v / (c.d / 2)) <= 1 : Math.abs(u) <= c.w / 2 && Math.abs(v) <= c.d / 2
}

/** Risca na malha do passo os corpos que são parede, contando a partir de `primeiro`, e diz em cima de qual cada um está. */
export function marcarCorpos(estado, M, primeiro) {
  const { corpos, pisos } = cenaDoImperio(estado)
  const area = (c) => c.w * c.d
  const paredes = new Blocos(24)
  corpos.forEach((c, i) => { if (ehParede(c)) paredes.por(caixaDosPontos(cantosDoCorpo(c)), i) })
  const emCima = corpos.map((c, i) => {
    let dono = -1
    for (const k of paredes.perto([c.x, c.y, c.x, c.y])) {
      if (k === i || !dentroDoCorpo(corpos[k], c.x, c.y) || (ehParede(c) && !(area(corpos[k]) > area(c)))) continue
      if (dono < 0 || area(corpos[k]) > area(corpos[dono])) dono = k
    }
    return dono
  })
  corpos.forEach((c, i) => { if (ehParede(c) && emCima[i] < 0) varrerContorno(M, cantosDoCorpo(c), (q) => { M.m[q] = primeiro + i }) })
  return { corpos, pisos, emCima }
}

const chaveDoCorpo = (c) => `corpo|${c.x}|${c.y}|${c.w}|${c.d}|${c.z1}|${c.topo}`
const chaveDoPiso = (p) => `piso|${p.x}|${p.y}|${p.w}|${p.d}|${p.piso}`
const porLugar = (a, b) => a.x - b.x || a.y - b.y || a.w - b.w || a.d - b.d || (a.z1 || 0) - (b.z1 || 0)

/** O que entra no pacote. `tocados` são os corpos em que um raio dela bateu; `vistos`, a memória, já aberta para anotar. */
export function imperioConhecido(estado, { corpos, pisos, emCima }, tocados, vistos, ve) {
  const conhece = (i) => {
    const chave = chaveDoCorpo(corpos[i])
    if (vistos.has(chave)) return true
    const viu = emCima[i] >= 0 ? conhece(emCima[i]) : ehParede(corpos[i]) ? tocados.has(i) : ve(corpos[i].x, corpos[i].y, 0.6)
    if (viu) vistos.add(chave)
    return viu
  }
  const conhecePiso = (p) => {
    const chave = chaveDoPiso(p)
    if (vistos.has(chave)) return true
    const viu = [p, ...cantosDoRetangulo(p.x, p.y, p.giro, p.w * 0.6, p.d * 0.6).map(([x, y]) => ({ x, y }))].some(({ x, y }) => ve(x, y, 0))
    if (viu) vistos.add(chave)
    return viu
  }
  return {
    corpos: corpos.filter((_, i) => conhece(i)).sort(porLugar),
    pisos: pisos.filter(conhecePiso).sort((a, b) => a.camada - b.camada || porLugar(a, b)),
    imperio: tintasDaCena(imperioDe(estado)),
  }
}

/** Os corpos que ela conhece no jeito dos telhados: `aberto` é o que passa por cima da cabeça dela. */
export const corposComoTelhados = (corpos) => corpos.filter((c) => c.z1 > 1.6 && c.topo !== 'bandeira').map((c) => ({ cantos: cantosDoCorpo(c), aberto: !ehParede(c), x: c.x, y: c.y, raio: comprimento(c.w, c.d) / 2 }))

/** A jogadora chega pela estrada, diante do portão principal; sem muro nenhum, pela ponta da avenida. */
export function ondeElaChega(estado) {
  const medida = medirLinha(linhaDaRua(estado.ruas[0]))
  const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m).flatMap((l) => l.slice(1).map((b, i) => cantosDoTrecho(l[i], b, m.largura))))
  let s = 0
  while (s < medida.total && !muros.some((P) => dentroDoCorpo(P, ...medida.em(s)))) s += 0.5
  return medida.em(s < medida.total ? Math.max(2, s - ANTES_DO_MURO) : Math.min(8, medida.total / 2))
}
const cantosDoTrecho = (a, b, largura) => ({ f: 0, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, giro: Math.atan2(b[1] - a[1], b[0] - a[0]), w: comprimento(b[0] - a[0], b[1] - a[1]), d: largura })
