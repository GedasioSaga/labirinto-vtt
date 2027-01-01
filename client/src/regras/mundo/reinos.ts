/**
 * OS REINOS: cada um cresce da sua sede e cansa ao subir a serra, ao atravessar o rio e ao passar o mar. Onde dois se
 * encontram cansados nasce a fronteira, e por isso ela segue a crista e o leito, como num mapa de verdade.
 */
import type { EscolhasDoMundo, GestoDoMundo, IdDoBioma, TemaDoReino } from '../../types/mapa/mundo'
import type { Chao, ChaoPreso, Lembranca, Reino, Reinos, Sede } from './tipos'
import { Fila, GROSSA, acaso, borrar, contornos, cortarCantos, distancias, noTraco } from './base'
import { N } from './clima'

export const TEMAS: readonly { id: TemaDoReino; nome: string; cor: string }[] = [
  { id: 'neve', nome: 'Neve', cor: '#a9c8e0' }, { id: 'mata', nome: 'Mata', cor: '#7f9a45' }, { id: 'agua', nome: 'Água', cor: '#2f7fb4' }, { id: 'areia', nome: 'Deserto', cor: '#dca552' },
  { id: 'fogo', nome: 'Fogo', cor: '#b23a22' }, { id: 'tempestade', nome: 'Tempestade', cor: '#5a5f96' }, { id: 'pedra', nome: 'Pedra', cor: '#8b8178' }, { id: 'ar', nome: 'Ar', cor: '#cfc6b4' },
  { id: 'magia', nome: 'Magia', cor: '#8f5aa8' }, { id: 'luz', nome: 'Luz', cor: '#c9b558' }, { id: 'flor', nome: 'Flores', cor: '#cf7f8d' }, { id: 'lama', nome: 'Lama', cor: '#8a6242' },
]
/** Cores lisas do mapa político: distantes entre si e calmas o bastante para o nome escuro ler por cima. */
export const CORES_DE_REINO = ['#d98e73', '#b7c48a', '#a9a3c9', '#e3c576', '#86b3ae', '#d3a0b4', '#c9b79a', '#8faccb', '#b98f6a', '#9cc0a0', '#dba66a', '#b9a0bd', '#c7cf9d', '#cf8a86', '#94b8c4', '#d8ceb0']
const VX = [1, -1, 0, 0, 1, 1, -1, -1], VY = [0, 0, 1, -1, 1, -1, 1, -1]

export const vidaBoa = (m: Chao, k: number): number => {
  const b = m.bioma[k], base = [0, 0.05, 0.25, 0.5, 0.95, 1, 0.75, 0.22, 0.6, 0.35, 0.4, 0.15][b]
  return Math.max(0, base - m.serra[k] * 0.9) + Math.min(0.5, Math.sqrt(m.vazao[k]) * 0.03)
}

type ChaoDosReinos = Pick<Chao, 'terra' | 'lago' | 'serra' | 'vazao' | 'corte'>
/** De várias sedes ao mesmo tempo, com o cansaço de cada passo. `pode` limita a conta a um reino que vai se dividir. */
function crescer(m: ChaoDosReinos, sedes: readonly Sede[], de: Int16Array, pode?: (k: number) => boolean): void {
  const { w, h } = GROSSA
  const gasto = new Float64Array(w * h).fill(Infinity), fila = new Fila(w * h)
  sedes.forEach((s) => { gasto[s.k] = 0; de[s.k] = s.id; fila.por(s.k, 0) })
  const passo = Object.fromEntries(sedes.map((s) => [s.id, 1 / s.forca]))
  while (fila.n > 0) {
    const k = fila.tirar(), g = fila.valor
    if (g > gasto[k]) continue
    const x = k % w, y = (k - x) / w, id = de[k]
    for (let v = 0; v < 8; v += 1) {
      const nx = x + VX[v], ny = y + VY[v]
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const n = ny * w + nx
      if (pode && !pode(n)) continue
      const custo = m.terra[n] ? 1 + m.serra[n] * 13 + (m.vazao[n] > m.corte ? 3.2 : 0) + (m.lago[n] ? 2 : 0) : m.terra[k] ? 14 : 3.6
      const novo = g + custo * passo[id] * (v > 3 ? 1.414 : 1)
      if (novo < gasto[n]) { gasto[n] = novo; de[n] = id; fila.por(n, novo) }
    }
  }
}

/** De quem é cada casa, antes do que ele riscou nas fronteiras. */
function repartir(m: ChaoDosReinos, sedes: readonly Sede[]): Int16Array {
  const de = new Int16Array(GROSSA.w * GROSSA.h).fill(-1)
  if (sedes.length) { crescer(m, sedes, de); alisar(de); juntarPedacos(m, de) }
  return de
}
const sedesDeAntes = (m: ChaoDosReinos, antes: Lembranca): Sede[] => antes.reinos.sedes.flatMap((s) => { const k = terraPerto(m, s.k); return k >= 0 ? [{ ...s, k }] : [] })
export const donosDeAntes = (m: ChaoDosReinos, antes: Lembranca): Int16Array => repartir(m, sedesDeAntes(m, antes))

/**
 * `antes` é o mundo sem o desenho dele: as sedes, os temas e as cores vêm de lá, senão uma ilha nova embaralharia todos os reinos. `preso`: a ilha que
 * anda ou sai não mexe na fronteira dos outros, e continua do reino em que nasceu.
 */
export function fazerReinos(semente: number, e: EscolhasDoMundo, m: Chao, gestos: readonly GestoDoMundo[], antes: Lembranca | null, preso: ChaoPreso | null): Reinos {
  const { w, h, passo } = GROSSA
  const sedes: Sede[] = antes ? sedesDeAntes(m, antes) : []
  if (!antes && e.reinos > 0) {
    const c: { k: number; x: number; y: number; v: number; d: number }[] = []
    for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) { const k = y * w + x; if (m.terra[k] > 24 && !m.lago[k]) c.push({ k, x, y, v: vidaBoa(m, k) * (0.7 + acaso(semente, k, 31) * 0.6), d: 1e9 }) }
    for (let i = 0; i < e.reinos && c.length; i += 1) {
      const melhor = c.reduce((a, b) => (Math.min(b.d, 95) * (0.35 + b.v) > Math.min(a.d, 95) * (0.35 + a.v) ? b : a))
      if (melhor.d < 9) break
      sedes.push({ id: i, k: melhor.k, forca: 0.8 + acaso(semente, i, 32) * 0.5 })
      for (const p of c) p.d = Math.min(p.d, Math.hypot(p.x - melhor.x, p.y - melhor.y))
    }
  }
  const deSaida = sedes.slice()
  const de = repartir(m, sedes)
  if (preso) for (let k = 0; k < de.length; k += 1) { const era = preso.de[k]; if (era >= 0 && m.terra[k] > 0 === preso.bioma[era] > 0) de[k] = preso.dono[era] }
  let proximo = Math.max(e.reinos, sedes.length)
  for (const g of gestos) {
    if (g.tipo === 'fronteira') noTraco(g.pts, g.raio, GROSSA, (k) => { if (de[k] >= 0 || m.terra[k]) de[k] = g.reino })
    else if (g.tipo === 'unir') { for (let k = 0; k < de.length; k += 1) if (de[k] === g.b) de[k] = g.a }
    else if (g.tipo === 'separar') {
      const id = proximo
      proximo += 1
      const aqui = Math.floor(g.y / passo) * w + Math.floor(g.x / passo), dono = de[aqui]
      if (dono < 0) continue
      // A outra metade fica com o ponto do reino mais longe de onde ele clicou.
      let outro = aqui, longe = -1
      for (let k = 0; k < de.length; k += 1) if (de[k] === dono && m.terra[k]) { const d = Math.hypot(k % w - aqui % w, Math.floor(k / w) - Math.floor(aqui / w)); if (d > longe) { longe = d; outro = k } }
      const novo = de.slice()
      crescer(m, [{ id, k: aqui, forca: 1 }, { id: dono, k: outro, forca: 1 }], novo, (k) => de[k] === dono)
      de.set(novo)
      sedes.push({ id, k: aqui, forca: 1 })
    }
  }
  return { de, lista: contarReinos(semente, m, de, antes), sedes: deSaida, linhas: [], areas: [] }
}
/** A sede cujo chão virou mar muda para a terra mais perto; se não há nenhuma por ali, o reino some. */
function terraPerto(m: ChaoDosReinos, k0: number): number {
  const { w, h } = GROSSA, x = k0 % w, y = Math.floor(k0 / w)
  let melhor = -1, d = Infinity
  for (let j = -14; j <= 14; j += 1) for (let i = -14; i <= 14; i += 1) { const a = x + i, b = y + j, q = i * i + j * j; if (q < d && a >= 0 && b >= 0 && a < w && b < h && m.terra[b * w + a] && !m.lago[b * w + a]) { d = q; melhor = b * w + a } }
  return melhor
}

/** Duas passadas de "a maioria dos vizinhos manda": a fronteira perde os dentes da malha. */
function alisar(de: Int16Array): void {
  const { w, h } = GROSSA
  for (let v = 0; v < 2; v += 1) {
    const a = de.slice()
    for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
      const k = y * w + x, c = a[k]
      let iguais = 0, outro = -1, n = 0
      for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) { const q = a[k + j * w + i]; if (q === c) iguais += 1; else if (q === outro) n += 1; else if (outro < 0) { outro = q; n = 1 } }
      if (iguais < 5 && n > iguais) de[k] = outro
    }
  }
}

/** Pedaço pequeno que ficou do outro lado da baía passa para o vizinho de terra. Ilha sozinha continua com o seu dono. */
function juntarPedacos(m: ChaoDosReinos, de: Int16Array): void {
  const { w, h } = GROSSA, visto = new Uint8Array(w * h), pedacos: { dono: number; cel: number[]; vizinhos: Map<number, number> }[] = [], maior = new Map<number, number>()
  for (let k0 = 0; k0 < de.length; k0 += 1) {
    if (visto[k0] || de[k0] < 0 || !m.terra[k0]) continue
    const pilha = [k0], cel: number[] = [], vizinhos = new Map<number, number>()
    visto[k0] = 1
    for (let k = pilha.pop(); k !== undefined; k = pilha.pop()) {
      const x = k % w
      cel.push(k)
      for (const q of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) { if (q < 0 || q >= w * h || !m.terra[q]) continue; if (de[q] === de[k0]) { if (!visto[q]) { visto[q] = 1; pilha.push(q) } } else if (de[q] >= 0) vizinhos.set(de[q], (vizinhos.get(de[q]) || 0) + 1) }
    }
    pedacos.push({ dono: de[k0], cel, vizinhos })
    maior.set(de[k0], Math.max(maior.get(de[k0]) || 0, cel.length))
  }
  for (const p of pedacos) if (p.vizinhos.size && p.cel.length < (maior.get(p.dono) ?? 0) * 0.2) { const novo = [...p.vizinhos].sort((a, b) => b[1] - a[1])[0][0]; for (const k of p.cel) de[k] = novo }
}

type Contado = Omit<Reino, 'cor' | 'deFabrica' | 'nome'>
function contarReinos(semente: number, m: Chao, de: Int16Array, antes: Lembranca | null): Reino[] {
  const { w, h, passo } = GROSSA
  const mapa = new Map<number, Contado>()
  for (let k = 0; k < de.length; k += 1) {
    if (de[k] < 0 || !m.terra[k] || m.lago[k]) continue
    let r = mapa.get(de[k])
    if (!r) { r = { id: de[k], area: 0, bio: new Float32Array(12), serra: 0, costa: 0, folga: 0, k: 0, x: 0, y: 0, tema: 'mata' }; mapa.set(de[k], r) }
    r.area += 1; r.bio[m.bioma[k]] += 1; r.serra += m.serra[k]; if (m.terra[k] < 9) r.costa += 1
  }
  const lista = [...mapa.values()].filter((r) => r.area > 6).sort((a, b) => a.id - b.id)
  // O meio do reino é o ponto de terra mais longe de qualquer fronteira: ali cabem o nome, o ícone e o brasão.
  const fora = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; fora[k] = !m.terra[k] || (x > 0 && de[k - 1] !== de[k]) || (y > 0 && de[k - w] !== de[k]) ? 1 : 0 }
  const folga = distancias(fora, w, h)
  for (const r of lista) { r.folga = -1; for (let k = 0; k < de.length; k += 1) if (de[k] === r.id && folga[k] > r.folga) { r.folga = folga[k]; r.k = k } r.x = (r.k % w + 0.5) * passo; r.y = (Math.floor(r.k / w) + 0.5) * passo; r.folga *= passo }
  darTemas(semente, m, lista, de)
  const velho = new Map((antes?.reinos.lista || []).map((r) => [r.id, r.deFabrica.tema]))
  return lista.map((r) => { const cor = CORES_DE_REINO[(r.id * 5 + (semente % 7)) % CORES_DE_REINO.length], tema = velho.get(r.id) || r.tema; return { ...r, cor, tema, deFabrica: { cor, tema }, nome: '' } })
}

/** O tema sai do chão que o reino tem; cada tema só se repete quando todos já foram usados. */
function darTemas(semente: number, m: Chao, lista: Contado[], de: Int16Array): void {
  const vulcoes = new Set(m.vulcoes.map((v) => de[Math.floor(v.y / GROSSA.passo) * GROSSA.w + Math.floor(v.x / GROSSA.passo)]))
  const usados = new Map<TemaDoReino, number>()
  const nota = (r: Contado, t: TemaDoReino) => {
    const p = (b: IdDoBioma) => r.bio[N[b]] / r.area, sorteio = acaso(semente, r.id, 200 + TEMAS.findIndex((x) => x.id === t)) * 0.22, serra = r.serra / r.area, costa = r.costa / Math.sqrt(r.area)
    const v = {
      neve: (p('gelo') + p('tundra')) * 1.6 + p('taiga') * 0.4, mata: p('mata') + p('selva') * 0.8 + p('taiga') * 0.7, agua: costa * 0.13 + (r.area < 700 ? 0.35 : 0), areia: p('deserto') * 1.5 + p('savana') * 0.2,
      fogo: (vulcoes.has(r.id) ? 1.5 : 0.1) + p('cinzas'), tempestade: serra * 0.7 + costa * 0.04 + 0.2, pedra: serra * 2.2, ar: p('pradaria') * 0.4 + p('savana') * 0.35 + 0.2, magia: p('magica') * 3 + 0.2, luz: p('pradaria') * 0.6 + 0.24, flor: p('mata') * 0.5 + p('pradaria') * 0.4, lama: p('savana') * 0.7 + p('pantano') * 1.4,
    }[t]
    return v + sorteio - (usados.get(t) || 0) * 1.4
  }
  for (const r of [...lista].sort((a, b) => b.area - a.area)) {
    const melhor = TEMAS.reduce((a, b) => (nota(r, b.id) > nota(r, a.id) ? b : a))
    r.tema = melhor.id; usados.set(melhor.id, (usados.get(melhor.id) || 0) + 1)
  }
}

/** O contorno de cada reino e as linhas de fronteira, uma só vez cada, só onde há terra dos dois lados. */
export function desenharFronteiras(m: Chao, reinos: Reinos): Pick<Reinos, 'linhas' | 'areas'> {
  const { w, h, passo } = GROSSA
  const { de, lista } = reinos
  const linhas: Reinos['linhas'] = [], areas: Reinos['areas'] = []
  for (const r of lista) {
    const campo = new Float32Array(w * h)
    for (let k = 0; k < de.length; k += 1) campo[k] = de[k] === r.id ? 1 : 0
    const aneis = contornos(borrar(campo, w, h, 1, 2), w, h, 0.5, passo).map((a) => cortarCantos(a, 2, true))
    areas.push({ id: r.id, aneis })
    for (const a of aneis) {
      const n = a.length / 2
      let atual: number[] = [], vizinho = -1
      const fechar = () => { if (atual.length > 8) linhas.push({ a: r.id, b: vizinho, pts: new Float32Array(atual) }); atual = [] }
      for (let i = 0; i <= n; i += 1) {
        const j = i % n, q = (i + 1) % n, x = a[2 * j], y = a[2 * j + 1], dx = a[2 * q] - x, dy = a[2 * q + 1] - y, d = Math.hypot(dx, dy) || 1
        let outro = -1
        for (const s of [1, -1]) { const k = Math.floor((y + (dx / d) * s * 7) / passo) * w + Math.floor((x - (dy / d) * s * 7) / passo); if (k >= 0 && k < de.length && de[k] !== r.id && de[k] >= 0) outro = de[k] }
        const c = Math.floor(y / passo) * w + Math.floor(x / passo)
        if (outro > r.id && m.terra[c]) { if (outro !== vizinho) { fechar(); vizinho = outro } atual.push(x, y) } else fechar()
      }
      fechar()
    }
  }
  return { linhas, areas }
}
