/**
 * O MUNDO: junta as contas na ordem certa. Entra a receita (semente, escolhas, gestos do mestre e ajustes de nome e cor) e sai
 * tudo o que o pintor e a tela precisam. A mesma receita dá sempre o mesmo mundo.
 */
import type { EscolhasDoMundo, GestoDoMundo } from '../../types/mapa/mundo'
import type { Ruido } from './base'
import type { AjustesDoMundo, Canion, Chao, ChaoPreso, LagoDoSorteio, Lembranca, Mundo, ReceitaDoMundo, Rio, Vulcao } from './tipos'
import { GROSSA, LARG, acaso, celula, distancias } from './base'
import { type Fluxo, abrirLagos, acharLagos, cavarRios, fazerAltura, fazerRios, inundar, secarRios, terraDaMalha } from './agua'
import { fazerCaminhos } from './caminhos'
import { N, fazerClima, latitudes } from './clima'
import { fazerLugares } from './lugares'
import { arrumarPecas, nomear } from './nomear'
import { comAsIlhas, deOndeVemOClima, semOsPedacos } from './pedacos'
import { desenharFronteiras, donosDeAntes, fazerReinos } from './reinos'
import { soltosAVista } from './soltos'
import { costaDoCampo, fazerTerreno } from './terreno'

export const fazerMundo = (receita: ReceitaDoMundo): Mundo => vestirMundo(erguerMundo(receita, receita.gestos?.length ? mundoDeAntes(receita) : null), receita.ajustes)
/** O mesmo mundo sem o desenho à mão: é dele que vêm os nomes, as sedes e os lugares que já existiam. */
export const mundoDeAntes = ({ semente, escolhas }: Pick<ReceitaDoMundo, 'semente' | 'escolhas'>): Lembranca => lembrar(vestirMundo(erguerMundo({ semente, escolhas })))
export const lembrar = ({ reinos, lugares, terra, geografia, vulcoes, canion, nota, bioma }: Mundo): Lembranca => ({ reinos, lugares: lugares.map((l) => ({ ...l })), terra, geografia, vulcoes, canion, nota, bioma })

/** O chão antes dos lagos: a costa, a altura, o clima e os rios. `preso`: o que os recortes não podem mudar longe deles. */
function ateOsRios(semente: number, e: EscolhasDoMundo, gestos: readonly GestoDoMundo[], limpo: Lembranca | null, antes: Lembranca | null, preso: (SemPedacos & ChaoPreso) | null) {
  const t = fazerTerreno(semente, e, gestos, limpo?.nota), q = terraDaMalha(t.nota)
  const { altura, serra } = fazerAltura(q.terra, t.serras, t.ruido)
  const vezes: Int32Array[] = [], encher = (): Fluxo => { const f = inundar(q.terra, altura, preso?.vezes[vezes.length]); vezes.push(f.vez); return f }
  let fluxo = encher()
  const nascentes = cavarRios(gestos, q.terra, altura, fluxo)
  if (nascentes.length) fluxo = encher()
  // Os buracos do chão ficam cheios até a borda: assim o rio desce sempre, sem subir degrau nenhum.
  for (let k = 0; k < altura.length; k += 1) if (q.terra[k]) altura[k] = fluxo.cheio[k]
  const clima = fazerClima(semente, e, q.terra, altura, t.ruido, gestos, limpo, antes, preso)
  // A floresta que andou não seca nem enche o rio lá embaixo: a água é a de antes dela.
  const chuva = (agora: Float32Array, era: Float32Array | undefined): Float32Array => (preso && era ? agora.map((v, k) => (preso.de[k] === k ? era[k] : v)) : agora)
  return { t, q, altura, serra, nascentes, vezes, clima, agua: fazerRios(semente, e, q.terra, chuva(clima.U, preso?.U), chuva(clima.T, preso?.T), fluxo, nascentes, t.ruido) }
}
/** `vezes`: a ordem das casas em cada vez que a água encheu o chão. `casas`: quantas são de terra. */
interface SemPedacos extends Omit<ChaoPreso, 'de'> { vezes: readonly Int32Array[]; lagos: readonly LagoDoSorteio[]; casas: number }
const casasDeTerra = (terra: Float32Array): number => terra.reduce((s, v) => s + (v ? 1 : 0), 0)
/** Abre os lagos no campo fino e mede o chão de novo. O lago novo não muda para onde a água corre: a árvore dos rios é a mesma, com um pedaço dela debaixo do lago. */
function comOsLagos({ t: { nota, ruidoB }, q: semLagos }: ReturnType<typeof ateOsRios>, lagos: readonly LagoDoSorteio[], gestos: readonly GestoDoMundo[], limpo: Lembranca | null): ReturnType<typeof terraDaMalha> {
  abrirLagos(nota, lagos, ruidoB, gestos, limpo?.nota)
  const q = terraDaMalha(nota)
  for (let k = 0; k < q.terra.length; k += 1) if (semLagos.terra[k] && !q.terra[k]) { q.terra[k] = semLagos.terra[k]; q.lago[k] = 1 }
  return q
}
/** O desenho que muda o clima, a água ou a fronteira. */
const MUDAM_O_RESTO: readonly GestoDoMundo['tipo'][] = ['terra', 'mar', 'ilha', 'lago', 'serra', 'aplainar', 'tirar', 'rio', 'clima']
const semPedacos = new WeakMap<Lembranca, { chave: string; feito: SemPedacos }>()
/**
 * O vento e a chuva correm o mundo inteiro: levar uma ilha de lado secaria um rio e abriria um lago do outro lado do continente, com a cidade que
 * estava lá. Longe do recorte valem o clima, os rios, os lagos e os reinos do mesmo desenho com cada pedaço no lugar de origem. A conta é feita uma vez por desenho.
 */
function mundoSemPedacos(semente: number, e: EscolhasDoMundo, gestos: readonly GestoDoMundo[], limpo: Lembranca): SemPedacos {
  const dele = semOsPedacos(gestos, limpo.nota).filter((g) => MUDAM_O_RESTO.includes(g.tipo)), chave = JSON.stringify(dele), ja = semPedacos.get(limpo)
  if (ja?.chave === chave) return ja.feito
  const chao = ateOsRios(semente, e, dele, limpo, limpo, null), { q, serra, vezes, clima, agua } = chao, lagos = acharLagos(semente, e, q.terra, serra, agua.vazao, agua.corte)
  const dono = dele.length ? donosDeAntes({ ...comOsLagos(chao, lagos, dele, limpo), serra, vazao: agua.vazao, corte: agua.corte }, limpo) : limpo.reinos.de
  const feito = { ...clima, vezes, lagos, casas: casasDeTerra(q.terra), dono }
  semPedacos.set(limpo, { chave, feito })
  return feito
}

/** Tudo o que depende de semente, escolhas e desenho: é a parte demorada. */
export function erguerMundo({ semente, escolhas: e, gestos = [] }: ReceitaDoMundo, limpo: Lembranca | null = null): Mundo {
  const antes = limpo && comAsIlhas(limpo, gestos), fixo = limpo && gestos.some((g) => g.tipo === 'pedaco' || g.tipo === 'mata') ? mundoSemPedacos(semente, e, gestos, limpo) : null
  const preso = limpo && fixo && { ...fixo, de: deOndeVemOClima(limpo.nota, gestos, (k) => fixo.bioma[k] > 0) }
  const chao = ateOsRios(semente, e, gestos, limpo, antes, preso), { t, altura, serra, nascentes, clima, agua } = chao, { nota, ruido, ruidoB, lugares: especiais } = t
  const q = comOsLagos(chao, fixo?.lagos ?? acharLagos(semente, e, chao.q.terra, serra, agua.vazao, agua.corte), gestos, limpo)
  // Depois dos lagos: eles nascem no caminho dos rios, e tirar um rio não muda os lagos de lugar.
  const rios = secarRios(gestos, agua.rios, nascentes, agua.vazao)
  const mar = distancias(q.terra.map((v) => (v ? 1 : 0)), GROSSA.w, GROSSA.h).map((d) => d * GROSSA.passo)
  const m: Chao = { ...q, ilha: terrasFirmes(q.terra, q.lago), nota, altura, serra, ...clima, vazao: agua.vazao, corte: agua.corte, mar, vulcoes: [] }
  m.vulcoes = fazerVulcoes(semente, e, m, gestos, antes)
  for (const v of m.vulcoes) queimar(m, v, ruido)
  brejos(m, agua.vazao, ruidoB)
  const km = e.largura / LARG
  const reinos = fazerReinos(semente, e, m, gestos, antes, preso)
  const lugares = fazerLugares(semente, e, m, reinos, gestos, antes, limpo, fixo?.casas ?? casasDeTerra(m.terra))
  const caminhos = fazerCaminhos(e, m, lugares, km, gestos)
  Object.assign(reinos, desenharFronteiras(m, reinos))
  const vazia = { x: 0, y: 0, w: 0, h: 0 }
  const mundo: Mundo = {
    semente, escolhas: e, km, latitudes: latitudes(e), nota, terra: m.terra, lago: m.lago, mar: m.mar, ilha: m.ilha, altura, serra, T: m.T, U: m.U, bioma: m.bioma, vazao: m.vazao, corte: m.corte,
    costa: costaDoCampo(nota, semente), rios, serras: t.serras, reinos, lugares, ...caminhos, vulcoes: m.vulcoes, crateras: especiais.crateras, redemoinho: especiais.redemoinho, furacao: especiais.furacao,
    canion: !e.canion ? null : antes ? mesmoCanion(antes.canion, m) : acharCanion(semente, m, rios), batismo: antes?.geografia, limpa: limpo?.nota, matas: gestos.filter((g) => g.tipo === 'mata'), soltos: [],
    titulo: '', subtitulo: '', geografia: { mares: [], serras: [], regioes: [], regiaoDe: new Int16Array(0), rios: [] }, pecas: { titulo: vazia, legenda: vazia, rosa: vazia, escala: vazia },
  }
  for (const r of reinos.lista) r.deFabrica = { cor: r.cor, tema: r.tema }
  return mundo
}
/** Nomes, cores e lugar das peças da folha: troca sem erguer o mundo de novo. */
export function vestirMundo(mundo: Mundo, ajustes: AjustesDoMundo = {}): Mundo {
  nomear(mundo, ajustes)
  mundo.pecas = arrumarPecas(mundo, ajustes)
  mundo.soltos = soltosAVista(mundo, ajustes.soltos)
  mundo.soltosDele = ajustes.soltos !== undefined
  return mundo
}

/** De que pedaço de terra é cada célula: dois lugares do mesmo pedaço têm caminho a pé entre eles. */
function terrasFirmes(terra: Float32Array, lago: Uint8Array): Int32Array {
  const { w } = GROSSA, ilha = new Int32Array(terra.length).fill(-1), pilha: number[] = []
  let n = 0
  for (let k0 = 0; k0 < terra.length; k0 += 1) {
    if (!terra[k0] || lago[k0] || ilha[k0] >= 0) continue
    ilha[k0] = n; pilha.push(k0)
    for (let k = pilha.pop(); k !== undefined; k = pilha.pop()) { const x = k % w; for (const v of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (v >= 0 && v < terra.length && terra[v] && !lago[v] && ilha[v] < 0) { ilha[v] = n; pilha.push(v) } }
    n += 1
  }
  return ilha
}
/** Vulcão mora na serra alta ou na ilha do arco. */
function fazerVulcoes(semente: number, e: EscolhasDoMundo, m: Chao, gestos: readonly GestoDoMundo[], antes: Lembranca | null): Vulcao[] {
  const { w, h, passo } = GROSSA, lista: Vulcao[] = [], c: [number, number][] = []
  // Os que já queimavam antes do traço dele continuam no lugar; nenhum outro acende sozinho.
  if (antes) lista.push(...antes.vulcoes.filter((v) => { const k = celula(GROSSA, v.x, v.y); return m.terra[k] && !m.lago[k] }))
  else for (let k = 0; k < m.terra.length; k += 1) {
    if (!m.terra[k] || m.lago[k]) continue
    const naSerra = m.serra[k] > 0.45 && m.serra[k] < 0.95 && m.terra[k] > 26
    if ((naSerra || (m.terra[k] > 15 && m.terra[k] < 30 && m.serra[k] < 0.1 && m.vazao[k] < 3)) && acaso(semente, k, 61) < 0.2) c.push([acaso(semente, k, 62) * (naSerra ? 1 : 0.5) + m.T[k] * 0.008, k])
  }
  c.sort((a, b) => b[0] - a[0])
  for (const [, k] of c) {
    if (lista.length >= e.vulcoes) break
    const x = (k % w + 0.5) * passo, y = (Math.floor(k / w) + 0.5) * passo
    if (y < 130 || y > h * passo - 90 || lista.some((v) => Math.hypot(v.x - x, v.y - y) < 330)) continue
    lista.push({ id: `vulcao-${k}`, x, y, r: m.serra[k] > 0.4 ? 78 : 44, semente: k })
  }
  for (const g of gestos) { if (g.tipo === 'vulcao') lista.push({ id: g.id, x: g.x, y: g.y, r: g.raio || 70, semente: Math.round(g.x * 7 + g.y), dele: true }); if (g.tipo === 'tirar') { const i = lista.findIndex((v) => v.id === g.id); if (i >= 0) lista.splice(i, 1) } }
  return lista
}
function queimar(m: Chao, v: Vulcao, ruido: Ruido): void {
  const { w, h, passo } = GROSSA, R = Math.ceil(v.r * 1.3 / passo), cx = Math.floor(v.x / passo), cy = Math.floor(v.y / passo)
  for (let y = Math.max(0, cy - R); y <= Math.min(h - 1, cy + R); y += 1) for (let x = Math.max(0, cx - R); x <= Math.min(w - 1, cx + R); x += 1) {
    const k = y * w + x, d = Math.hypot((x - cx) * passo, (y - cy) * passo * 1.15) / v.r
    if (m.terra[k] && d < 0.86 + ruido.fbm(x / 7, y / 7, 3) * 0.7) { m.bioma[k] = N.cinzas; m.U[k] = 0.2 }
  }
}
/** Brejo: chão baixo e molhado, perto da foz dos rios grandes. */
function brejos(m: Chao, vazao: Float32Array, ruido: Ruido): void {
  const { w, h } = GROSSA
  const rio = distancias(vazao.map((v, k) => (v > m.corte * 2.4 && m.terra[k] ? 1 : 0)), w, h)
  for (let k = 0; k < m.bioma.length; k += 1) if (m.terra[k] && m.T[k] > 7 && m.U[k] > 0.4 && m.serra[k] < 0.06 && rio[k] < 9 && m.terra[k] < 170 && ruido.fbm((k % w) / 17, Math.floor(k / w) / 17 + 9, 3) > 0.16) m.bioma[k] = N.pantano
}
/** O cânion fica onde estava enquanto o chão dele for terra. */
function mesmoCanion(c: Canion | null, m: Chao): Canion | null { if (!c) return null; for (let i = 0; i < c.pts.length; i += 2) { const k = celula(GROSSA, c.pts[i], c.pts[i + 1]); if (!m.terra[k] || m.lago[k]) return null } return c }
/** O cânion acompanha o trecho mais seco do maior rio, longe da foz. */
function acharCanion(semente: number, m: Chao, rios: readonly Rio[]): Canion | null {
  let melhor: { peso: number; nos: number[]; r: Rio; ini: number } | null = null
  for (const r of rios) {
    let ini = -1
    for (let i = 0; i <= r.nos.length; i += 1) {
      const k = r.nos[i], seco = i < r.nos.length && m.terra[k] && !m.lago[k] && [N.deserto, N.savana, N.pradaria].includes(m.bioma[k]) && m.serra[k] < 0.5
      if (seco && ini < 0) ini = i
      if (!seco && ini >= 0) { const n = i - ini, peso = n * (m.bioma[r.nos[ini]] === N.pradaria ? 0.4 : 1); if (n > 9 && (!melhor || peso > melhor.peso)) melhor = { peso, nos: r.nos.slice(ini, Math.min(i, ini + 34)), r, ini }; ini = -1 }
    }
  }
  if (!melhor) return null
  const pts: number[] = [], { r, ini } = melhor
  melhor.nos.forEach((_, i) => { const j = ini + i; pts.push(r.nosPts[2 * j], r.nosPts[2 * j + 1]) })
  return { pts: new Float32Array(pts), largura: 15 + acaso(semente, 5, 71) * 7 }
}

