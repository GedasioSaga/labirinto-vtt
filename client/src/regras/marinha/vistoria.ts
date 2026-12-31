/** A VISTORIA DA PLANTA: saindo do portão a pé, chega-se a cada porta, a cada escada e ao cais? Pura. */
import type { TipoMobilia } from '../../types/map'
import { cantosDoRetangulo, dentroDoContorno, distanciaAoTrecho, type Ponto } from '../cidade/contas'
import type { PlantaDaBase } from './obra'

const PASSO = 0.5
/** O corpo de quem anda, em casas. */
const CORPO = 0.34
/** Quanto a parede do prédio e o muro fino tomam para cada lado, com o corpo. */
const DA_PAREDE = 0.14 + CORPO
const DO_MURO = 0.45 + CORPO

/** O que não barra o caminho: o que é chão, o que passa por cima da cabeça e o que se abre. */
const DE_PASSAGEM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['circuloDePouso', 'tapeteComBarra', 'portaoDaBase', 'muralhaPortao', 'ponteLevadica', 'porticoDeEntrada', 'bateriaEmArco'])
/** A muralha barra pela face; o alto dela é outro caminho, e a escada fica na torre. */
const DA_MURALHA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['muralhaReta', 'muralhaQuina', 'muralhaTorre'])

/** As visitas que não têm caminho a pé da entrada. */
export function semCaminho(planta: PlantaDaBase): Ponto[] {
  const { largura, altura, predios, muros, objetos, terra, entrada, visitas } = planta
  const [L, A] = [Math.ceil(largura / PASSO), Math.ceil(altura / PASSO)]
  const livre = new Uint8Array(L * A)
  const pontes = objetos.filter((o) => o.tipo === 'ponteLevadica' && o.andar === undefined).map((o) => cantosDoRetangulo(o.em[0], o.em[1], (o.giro * Math.PI) / 180, o.lados[0], o.lados[1]))
  const em = (q: number): Ponto => [((q % L) + 0.5) * PASSO, (Math.floor(q / L) + 0.5) * PASSO]
  for (let q = 0; q < L * A; q += 1) {
    const [x, y] = em(q)
    livre[q] = terra === null || terra.some((t) => dentroDoContorno(t, x, y)) || pontes.some((p) => dentroDoContorno(p, x, y)) ? 1 : 0
  }
  const cada = (x0: number, y0: number, x1: number, y1: number, f: (q: number, x: number, y: number) => void): void => {
    for (let l = Math.max(0, Math.floor(y0 / PASSO)); l <= Math.min(A - 1, Math.floor(y1 / PASSO)); l += 1) for (let c = Math.max(0, Math.floor(x0 / PASSO)); c <= Math.min(L - 1, Math.floor(x1 / PASSO)); c += 1) f(l * L + c, (c + 0.5) * PASSO, (l + 0.5) * PASSO)
  }
  const fechar = ([ax, ay]: Ponto, [bx, by]: Ponto, meia: number): void => cada(Math.min(ax, bx) - meia, Math.min(ay, by) - meia, Math.max(ax, bx) + meia, Math.max(ay, by) + meia, (q, x, y) => {
    if (distanciaAoTrecho(x, y, ax, ay, bx, by) < meia) livre[q] = 0
  })
  for (const m of muros) fechar(m.de, m.ate, DO_MURO)
  for (const o of objetos) {
    if (o.andar !== undefined || o.canhao === true || DE_PASSAGEM.has(o.tipo)) continue
    const daMuralha = DA_MURALHA.has(o.tipo)
    // A torre é redonda e tem o vão da escada na frente: vale o miolo dela.
    const folga = daMuralha ? 0 : CORPO * 2
    const [w, h] = o.tipo === 'muralhaTorre' ? [6, 6] : [o.lados[0] + folga, o.lados[1] + folga]
    const cantos = cantosDoRetangulo(o.em[0], o.em[1], (o.giro * Math.PI) / 180, w, h)
    const r = Math.hypot(w, h) / 2
    cada(o.em[0] - r, o.em[1] - r, o.em[0] + r, o.em[1] + r, (q, x, y) => {
      if (o.tipo === 'muralhaTorre' ? Math.hypot(x - o.em[0], y - o.em[1]) < 3.1 : dentroDoContorno(cantos, x, y)) livre[q] = 0
    })
  }
  for (const p of predios) {
    if (p.andar !== undefined) continue
    const [[x0, y0], [x1, y1]] = [p.de, p.ate]
    for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]], ...p.divisorias] as const) fechar(a, b, DA_PAREDE)
    // A porta abre o vão dela na parede, para os dois lados.
    for (const { em: [x, y], vao } of p.portas) {
      const deitada = [[[x0, y0], [x1, y0]] as const, [[x0, y1], [x1, y1]] as const, ...p.divisorias.filter(([a, b]) => a[1] === b[1])].some(([a, b]) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) < 0.05) // as const: dois pontos
      const [mx, my] = deitada ? [Math.max(0.3, vao / 2 - CORPO + 0.1), DA_PAREDE + 0.05] : [DA_PAREDE + 0.05, Math.max(0.3, vao / 2 - CORPO + 0.1)]
      cada(x - mx, y - my, x + mx, y + my, (q) => void (livre[q] = 1))
    }
  }
  const casa = ([x, y]: Ponto): number => Math.min(A - 1, Math.max(0, Math.floor(y / PASSO))) * L + Math.min(L - 1, Math.max(0, Math.floor(x / PASSO)))
  const visto = new Uint8Array(L * A)
  const fila = new Int32Array(L * A)
  let [topo, fim] = [0, 0]
  // A entrada pode cair na beira de uma caixa: começa em volta dela.
  cada(entrada[0] - 0.8, entrada[1] - 0.8, entrada[0] + 0.8, entrada[1] + 0.8, (q) => {
    if (livre[q] === 0 || visto[q] === 1) return
    visto[q] = 1
    fila[fim] = q
    fim += 1
  })
  while (topo < fim) {
    const q = fila[topo]
    topo += 1
    const c = q % L
    for (const v of [c > 0 ? q - 1 : -1, c < L - 1 ? q + 1 : -1, q - L, q + L]) {
      if (v < 0 || v >= L * A || visto[v] === 1 || livre[v] === 0) continue
      visto[v] = 1
      fila[fim] = v
      fim += 1
    }
  }
  const torres = objetos.filter((o) => o.tipo === 'muralhaTorre')
  return visitas.filter((p) => {
    // O alto da torre se alcança pela escada dela, que a visita do pé já confere.
    if (torres.some((t) => Math.hypot(t.em[0] - p[0], t.em[1] - p[1]) < 3.2)) return false
    let chega = visto[casa(p)] === 1
    cada(p[0] - 0.5, p[1] - 0.5, p[0] + 0.5, p[1] + 0.5, (q) => void (chega ||= visto[q] === 1))
    return !chega
  })
}
