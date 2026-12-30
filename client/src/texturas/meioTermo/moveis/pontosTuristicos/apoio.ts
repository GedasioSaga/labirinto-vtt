/**
 * O QUE AS PEÇAS DE PASSEIO TÊM EM COMUM (30/12/2026): a lona em gomos de duas cores, a sanefa recortada, a fila de lâmpadas, a flâmula, o
 * cavalinho do carrossel e o trilho que dá a volta. Na obra em fatias das máquinas a vapor (`../vapor/apoio.ts`): px de 56 por casa, a origem
 * no meio da peça e o y para baixo.
 */
import { misturar, passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import { mais, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { porSombraEmCima } from '../vapor/apoio'

export const CREME: Rgb = [0xee, 0xe1, 0xc4]
export const OURO: Rgb = [0xd2, 0xa8, 0x52]
export const LAMPADA: Rgb = [0xff, 0xe2, 0x9a]
const LAMPADA_QUEIMADA: Rgb = [0x8e, 0x86, 0x74]
export const MADEIRA_ESCURA: Rgb = [0x5e, 0x42, 0x2e]
export const TERRA: Rgb = [0x8a, 0x6c, 0x4c]
export const MATO: Rgb = [0x6c, 0x84, 0x4c]
const BREU: Rgb = [0x1c, 0x1a, 0x20]
const LUZ: Rgb = [0xff, 0xf4, 0xd8]
/** As cores de feira, sem gritar: o que reveza nas cabines, nas bandeirinhas e nos prêmios. */
export const DE_FEIRA: readonly Rgb[] = [[0xb8, 0x4a, 0x42], [0xd8, 0xa4, 0x46], [0x4c, 0x82, 0x8e], [0x7e, 0x9a, 0x56], [0x8c, 0x62, 0x8e]]
export const daFeira = (n: number): Rgb => DE_FEIRA[((n % DE_FEIRA.length) + DE_FEIRA.length) % DE_FEIRA.length]

/** A estrutura pintada de ferro: a cor do Material puxada para o cinza, ou o próprio metal que o mestre escolheu. */
export const deFerro = (cor: Cor): Cor => ('classe' in cor && cor.classe === 'metal' ? cor : mais(cor, [0x70, 0x7a, 0x84], 0.74))
/** A cor que o sol comeu. */
export const desbotada = (cor: Cor, quanto = 0.4): Rgb => mais(cor, [0xa6, 0x9c, 0x8a], quanto)

/** A lona redonda em gomos de duas cores, com a costura e a barriga de cada gomo. */
export const emGomosDeLona = (cx: number, cy: number, quantos: number, outra: Rgb, giro = 0): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [dx, dy] = [x - cx, y - cy]
  const u = (((Math.atan2(dy, dx) - giro) / VOLTA) % 1 + 1) * quantos
  const i = Math.floor(u)
  if (i % 2 === 1) puxar(s, outra, 1)
  const borda = Math.min(u - i, i + 1 - u) * ((Math.hypot(dx, dy) * VOLTA) / quantos)
  s[3] -= 0.13 * dentro(borda - 1.2, 2) - 0.04 * passoSuave(0, 9, borda)
}

/** Listras de duas cores na reta: `passo` px cada uma, ao longo do x (ou do y). */
export const emListras = (passo: number, outra: Rgb, deitadas = false, desde = 0): Pincel => (x, y, s, _z, topo) => {
  const v = (deitadas ? y : x) - desde
  const i = Math.floor(v / passo)
  if (naRepeticao(i, 2) === 1) puxar(s, outra, 1)
  if (topo) s[3] -= 0.12 * dentro(Math.min(naRepeticao(v, passo), passo - naRepeticao(v, passo)) - 0.8, 1.2)
}

/** O assoalho: tábuas ao longo do x (ou do y), cada uma com o seu tom. */
export const emTabuas = (largura: number, n: number, dePe = false, comprimento = 96): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [v, u] = dePe ? [x, y] : [y, x]
  const i = Math.floor(v / largura)
  const emenda = naRepeticao(u + naRepeticao(i * 37 + n, 5) * (comprimento / 5), comprimento)
  const t = Math.floor((u + naRepeticao(i * 37 + n, 5) * (comprimento / 5)) / comprimento)
  s[3] += (((Math.imul(i * 57 + t * 13 + n, 0x9e3779b1) >>> 12) & 255) / 255 - 0.5) * 0.13
  s[3] -= 0.2 * dentro(Math.min(naRepeticao(v, largura), largura - naRepeticao(v, largura)) - 0.5, 1) + 0.16 * dentro(Math.min(emenda, comprimento - emenda) - 0.5, 1)
}

/** O anel recortado da sanefa: `quantos` bicos redondos para fora do raio `r`. */
export function sanefa(cx: number, cy: number, r: number, quantos: number, bico: number): Forma {
  return {
    b: [cx - r - bico, cy - r - bico, cx + r + bico, cy + r + bico],
    d(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const u = (Math.atan2(dy, dx) / VOLTA) * quantos
      const t = u - Math.floor(u) - 0.5
      return Math.hypot(dx, dy) - r - bico * Math.sqrt(Math.max(0, 1 - 4 * t * t))
    },
  }
}

export function estrela(cx: number, cy: number, fora: number, dentroDela: number, pontas: number, giro = -Math.PI / 2): Forma {
  return poligono(Array.from({ length: pontas * 2 }, (_, i): Ponto => {
    const [a, r] = [giro + (i * Math.PI) / pontas, i % 2 === 0 ? fora : dentroDela]
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  }))
}

export const regular = (lados: number, r: number, giro = 0, cx = 0, cy = 0): Forma =>
  poligono(Array.from({ length: lados }, (_, i): Ponto => [cx + Math.cos(giro + (i / lados) * VOLTA) * r, cy + Math.sin(giro + (i / lados) * VOLTA) * r]))

/** As lâmpadas da fila, com o bocal. A que está em `queimadas` fica cinza. */
export function porLampadas(o: Obra, pontos: readonly Ponto[], r: number, z: number, n: number, camada: number, queimadas: (i: number) => boolean = () => false): void {
  for (const [i, [x, y]] of pontos.entries()) {
    o.chapa(elipse(x, y, r + 1.5, r + 1.5), z, mais(OURO, BREU, 0.34), n + i * 2, { camada, contorno: 0.4 })
    o.chapa(elipse(x, y, r, r), z + 0.6, queimadas(i) ? LAMPADA_QUEIMADA : LAMPADA, n + i * 2 + 1, { camada, contorno: 0.28, pincel: (px, py, s) => { s[3] += 0.12 * dentro(Math.hypot(px - x + r * 0.3, py - y + r * 0.3) - r * 0.4, 1) } })
  }
}

/** O lado da luz e o lado da sombra de uma coisa redonda que gira por baixo: ficam parados, por cima dela. */
export function porLuzParada(o: Obra, r: number, z: number, n: number, camada: number, cx = 0, cy = 0): void {
  const inteiro = elipse(cx, cy, r, r)
  o.chapa(menos(inteiro, elipse(cx - r * 0.2, cy - r * 0.17, r * 0.98, r * 0.98)), z, BREU, n, { camada, alfa: 0.26, contorno: 0, bisel: 0, suave: r * 0.1 })
  o.chapa(menos(inteiro, elipse(cx + r * 0.17, cy + r * 0.14, r * 0.99, r * 0.99)), z, LUZ, n + 1, { camada, alfa: 0.24, contorno: 0, bisel: 0, suave: r * 0.09 })
}

/** A flâmula do alto: o mastro visto de cima e o pano comprido de duas pontas, soprado para a direita. */
export function porFlamula(o: Obra, x: number, y: number, comprida: number, z: number, cor: Cor, n: number, camada: number): void {
  const meia = comprida * 0.26
  porSombraEmCima(o.em(x + 5, y + 7), poligono([[0, -meia], [comprida, -meia * 0.5], [comprida * 0.76, 0], [comprida, meia * 0.6], [0, meia]]), z - 2, n, camada, 0.26)
  o.bloco(poligono([[x, y - meia], [x + comprida * 0.5, y - meia * 0.4], [x + comprida, y - meia * 0.7], [x + comprida * 0.76, y + meia * 0.1], [x + comprida, y + meia * 0.8], [x + comprida * 0.5, y + meia], [x, y + meia]]), z, z + 1.4, cor, n + 1, {
    camada, bisel: 1, contorno: 0.48, pincel: (px, _py, s, _z, topo) => { if (topo) s[3] += 0.14 * Math.sin((px - x) / (comprida * 0.13)) },
  })
  o.bloco(elipse(x, y, 5.4, 5.4), z, z + 4, OURO, n + 2, { camada, bisel: 2.4, contorno: 0.48, metal: 0.36 })
}

/** O cordão de bandeirinhas de um ponto a outro, com a barriga da corda. */
export function porBandeirinhas(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, z: number, n: number, camada: number, tamanho = 11, cor: (i: number) => Cor = daFeira): void {
  const longo = Math.hypot(bx - ax, by - ay)
  const quantas = Math.max(2, Math.round(longo / (tamanho * 1.5)))
  const ang = Math.atan2(by - ay, bx - ax)
  const barriga = longo * 0.05
  o.em(ax, ay, ang).chapa(barra(0, 0, longo, 0, 1.4), z, MADEIRA_ESCURA, n, { camada, contorno: 0.24 })
  for (let i = 0; i < quantas; i += 1) {
    const t = (i + 0.5) / quantas
    const q = o.em(ax + (bx - ax) * t, ay + (by - ay) * t + barriga * Math.sin(t * Math.PI), ang)
    q.chapa(poligono([[-tamanho * 0.5, 0], [tamanho * 0.5, 0], [0, tamanho * 1.1]]), z + 0.6, cor(i), n + 1 + i, { camada, bisel: 0.7, contorno: 0.42 })
  }
}

/** O telhado de quatro águas visto de cima, em listras do pano, com as quinas marcadas. */
export function porTelhadinho(o: Obra, hx: number, hy: number, z: number, alto: number, cor: Cor, outra: Rgb, n: number, camada: number, passo = 16): void {
  o.bloco(caixa(-hx, -hy, hx, hy, 3), z, z + alto, cor, n, {
    camada, bisel: 2.4, contorno: 0.52,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const deLado = Math.abs(x) - hx > Math.abs(y) - hy
      const v = deLado ? y : x
      if (naRepeticao(Math.floor(v / passo + 0.5), 2) === 1) puxar(s, outra, 1)
      s[3] += deLado ? (x > 0 ? -0.24 : 0.14) : y > 0 ? -0.12 : 0.2
      s[3] -= 0.16 * dentro(Math.abs(Math.abs(x) - hx - (Math.abs(y) - hy)) - 1.4, 1.2) + 0.1 * dentro(Math.min(naRepeticao(v + passo / 2, passo), passo - naRepeticao(v + passo / 2, passo)) - 0.7, 1)
    },
  })
}

/** O cavalinho do carrossel visto de cima, virado para a direita: o corpo, a cabeça com a crina, a sela da cor do pano e o varão dourado. */
export function porCavalinho(o: Obra, x: number, y: number, ang: number, k: number, z: number, pelo: Rgb, sela: Cor, n: number, camada: number): void {
  const q = o.em(x, y, ang)
  porSombraEmCima(q.em(3 * k, 4 * k), elipse(0, 0, 19 * k, 8 * k), z - 1, n, camada, 0.24)
  q.chapa(poligono([[-17 * k, -2 * k], [-29 * k, -5 * k], [-31 * k, 3 * k], [-17 * k, 3 * k]]), z, misturar(pelo, MADEIRA_ESCURA, 0.62), n + 1, { camada, bisel: 0.9, contorno: 0.44 })
  q.bloco(uniao(elipse(-2 * k, 0, 17 * k, 7.6 * k), elipse(15 * k, 0, 7 * k, 4.6 * k)), z, z + 5, pelo, n + 2, { camada, bisel: 2.6, contorno: 0.48 })
  q.bloco(uniao(elipse(24 * k, 0, 7.4 * k, 4 * k), barra(17 * k, 0, 24 * k, 0, 6 * k)), z + 5, z + 8, pelo, n + 3, { camada, bisel: 1.6, contorno: 0.46 })
  q.chapa(barra(8 * k, 0, 25 * k, 0, 2.6 * k), z + 8.4, misturar(pelo, MADEIRA_ESCURA, 0.7), n + 4, { camada, contorno: 0.3 })
  q.bloco(caixa(-8 * k, -8.4 * k, 5 * k, 8.4 * k, 3 * k), z + 5, z + 7, sela, n + 5, { camada, bisel: 1.2, contorno: 0.46, pincel: (_x, py, s, _z, topo) => { if (topo) puxar(s, OURO, 0.8 * dentro(6.2 * k - Math.abs(py), 1)) } })
  q.bloco(elipse(-1 * k, 0, 3 * k, 3 * k), z + 7, z + 12, OURO, n + 6, { camada, bisel: 1.2, contorno: 0.46, metal: 0.4 })
}

/** O mato que cresce na peça largada: um tufo de folhas pontudas, abertas em leque, com a do meio por cima. */
export function porMato(o: Obra, pontos: readonly Ponto[], r: number, z: number, n: number, camada: number): void {
  for (const [i, [x, y]] of pontos.entries()) {
    const q = o.em(x, y, i * 1.9)
    porSombraEmCima(q.em(2, 3), elipse(0, 0, r * 0.8, r * 0.7), z - 1, n + i * 10, camada, 0.24)
    for (let k = 0; k < 8; k += 1) {
      const [a, longa] = [(k / 8) * VOLTA + (k % 3) * 0.18, r * (k % 2 === 0 ? 1.1 : 0.78)]
      const [co, si, meia] = [Math.cos(a), Math.sin(a), r * 0.24]
      const folha = poligono([[co * longa * 0.1 - si * meia * 0.5, si * longa * 0.1 + co * meia * 0.5], [co * longa * 0.5 - si * meia, si * longa * 0.5 + co * meia], [co * longa, si * longa], [co * longa * 0.5 + si * meia, si * longa * 0.5 - co * meia], [co * longa * 0.1 + si * meia * 0.5, si * longa * 0.1 - co * meia * 0.5]])
      q.chapa(folha, z + k * 0.1, k % 3 === 1 ? mais(MATO, TERRA, 0.34) : k % 2 === 0 ? MATO : mais(MATO, [0xc8, 0xd0, 0x7c], 0.3), n + i * 10 + 1 + k, { camada, bisel: 1.6, contorno: 0.4 })
    }
  }
}

// ---------- o trilho que dá a volta ----------

/** O traçado fechado que passa liso pelos pontos dados, em `porTrecho` pedaços cada trecho. */
export function voltaLisa(pontos: readonly Ponto[], porTrecho: number): Ponto[] {
  const n = pontos.length
  return pontos.flatMap((p1, i) => {
    const [p0, p2, p3] = [pontos[(i + n - 1) % n], pontos[(i + 1) % n], pontos[(i + 2) % n]]
    return Array.from({ length: porTrecho }, (_, j): Ponto => {
      const t = j / porTrecho
      const eixo = (e: 0 | 1): number => 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t * t + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t * t * t)
      return [eixo(0), eixo(1)]
    })
  })
}

/** O traçado fechado com os pontos de tanto em tanto: na tela, a velocidade é a mesma na volta toda. */
export function emPassosIguais(pontos: readonly Ponto[], quantos: number): Ponto[] {
  const n = pontos.length
  const somas = [0]
  for (let i = 0; i < n; i += 1) somas.push(somas[i] + Math.hypot(pontos[(i + 1) % n][0] - pontos[i][0], pontos[(i + 1) % n][1] - pontos[i][1]))
  let i = 0
  return Array.from({ length: quantos }, (_, k): Ponto => {
    const alvo = (k / quantos) * somas[n]
    while (somas[i + 1] < alvo) i += 1
    const [a, b] = [pontos[i], pontos[(i + 1) % n]]
    const t = (alvo - somas[i]) / (somas[i + 1] - somas[i] || 1)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  })
}

const LADO_DO_BALDE = 12
const LONGE = 90

/** Onde um ponto está no traçado: a distância do meio, o quanto já se andou nele e de que lado (positivo = à direita de quem anda). */
export interface NoTracado {
  d: number
  u: number
  lado: number
}

export interface Tracado {
  readonly comprimento: number
  perto(x: number, y: number): NoTracado
  /** A faixa de meia largura `r` em volta do traçado. */
  faixa(r: number): Forma
}

/** O traçado com os trechos em baldes: perguntar a distância custa os trechos de perto, e não a volta inteira. */
export function tracado(pontos: readonly Ponto[], fechado = true): Tracado {
  const trechos = pontos.slice(0, fechado ? undefined : -1).map((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    return { a, dx: b[0] - a[0], dy: b[1] - a[1], longo: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, desde: 0 }
  })
  let comprimento = 0
  for (const t of trechos) {
    t.desde = comprimento
    comprimento += t.longo
  }
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  const ateOTrecho = ({ a, dx, dy, longo }: (typeof trechos)[number], x: number, y: number): number => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (longo * longo)))
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)
  }
  // Em cada balde ficam só os trechos que podem ser o mais perto de algum ponto dele: os que passam do mais perto do meio por mais que a diagonal, não.
  const baldes = new Map<number, typeof trechos>()
  const doBalde = (x: number, y: number): typeof trechos => {
    const [i, j] = [Math.floor(x / LADO_DO_BALDE), Math.floor(y / LADO_DO_BALDE)]
    const k = i * 4096 + j
    const pronto = baldes.get(k)
    if (pronto !== undefined) return pronto
    const longes = trechos.map((t) => ateOTrecho(t, (i + 0.5) * LADO_DO_BALDE, (j + 0.5) * LADO_DO_BALDE))
    const teto = Math.min(...longes) + LADO_DO_BALDE * Math.SQRT2
    const lista = trechos.filter((_, n) => longes[n] <= teto)
    baldes.set(k, lista)
    return lista
  }
  // A forma e o pincel perguntam o mesmo ponto, um depois do outro.
  const ultimo = { x: NaN, y: NaN, no: { d: LONGE, u: 0, lado: 0 } }
  const perto = (x: number, y: number): NoTracado => {
    if (x === ultimo.x && y === ultimo.y) return ultimo.no
    const no = { d: LONGE, u: 0, lado: 0 }
    for (const { a, dx, dy, longo, desde } of doBalde(x, y)) {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (longo * longo)))
      const [px, py] = [x - a[0] - dx * t, y - a[1] - dy * t]
      const d = Math.hypot(px, py)
      if (d >= no.d) continue
      no.d = d
      no.u = desde + t * longo
      no.lado = dx * py - dy * px >= 0 ? d : -d
    }
    ultimo.x = x
    ultimo.y = y
    ultimo.no = no
    return no
  }
  return { comprimento, perto, faixa: (r) => ({ b: [x0 - r, y0 - r, x1 + r, y1 + r], d: (x, y) => perto(x, y).d - r }) }
}


// ---------- o que se repete em roda, numa forma só ----------

/** Os raios da roda, do raio `r0` ao `r1`: a conta é a do raio mais perto, e não a soma de todos. */
export function raiosEmRoda(cx: number, cy: number, r0: number, r1: number, quantos: number, meia: number, giro = 0): Forma {
  const passo = VOLTA / quantos
  return {
    b: [cx - r1, cy - r1, cx + r1, cy + r1],
    d(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const a = Math.round((Math.atan2(dy, dx) - giro) / passo) * passo + giro
      const [co, si] = [Math.cos(a), Math.sin(a)]
      const aoLongo = dx * co + dy * si
      return Math.max(Math.abs(dy * co - dx * si) - meia, r0 - aoLongo, aoLongo - r1)
    },
  }
}

/** A treliça em zigue-zague entre dois aros. */
export function trelicaEmRoda(cx: number, cy: number, r0: number, r1: number, quantos: number, meia: number): Forma {
  const inclina = Math.hypot(1, (2 * (r1 - r0) * quantos) / (VOLTA * ((r0 + r1) / 2)))
  return {
    b: [cx - r1, cy - r1, cx + r1, cy + r1],
    d(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const [r, u] = [Math.hypot(dx, dy), (Math.atan2(dy, dx) / VOLTA) * quantos]
      const doDente = r0 + (r1 - r0) * Math.abs(2 * (u - Math.floor(u)) - 1)
      return Math.max(Math.abs(r - doDente) / inclina - meia, r0 - r, r - r1)
    },
  }
}

/** `quantos` pontos numa volta de raio `r`. */
export const emRoda = (quantos: number, r: number, giro = 0, cx = 0, cy = 0): Ponto[] =>
  Array.from({ length: quantos }, (_, i): Ponto => [cx + Math.cos(giro + (i / quantos) * VOLTA) * r, cy + Math.sin(giro + (i / quantos) * VOLTA) * r])

/**
 * A mesma forma, lida de uma folha de pontos a cada px e guardada: a conta de verdade corre uma vez por ponto, e o pintor, que pergunta a
 * distância muitas vezes em volta de cada pixel, lê o meio-termo dos quatro vizinhos. Só para forma cara e que não muda (o trilho).
 */
export function guardada({ b, d }: Forma): Forma {
  const [x0, y0] = [Math.floor(b[0]) - 2, Math.floor(b[1]) - 2]
  const [colunas, linhas] = [Math.ceil(b[2]) - x0 + 4, Math.ceil(b[3]) - y0 + 4]
  const folha = new Float32Array(colunas * linhas).fill(NaN)
  const em = (i: number, j: number): number => {
    const k = j * colunas + i
    const lido = folha[k]
    if (lido === lido) return lido
    folha[k] = d(x0 + i, y0 + j)
    return folha[k]
  }
  return {
    b,
    d: (x, y) => {
      const [fx, fy] = [x - x0, y - y0]
      const [i, j] = [Math.floor(fx), Math.floor(fy)]
      if (i < 0 || j < 0 || i >= colunas - 1 || j >= linhas - 1) return d(x, y)
      const [u, v] = [fx - i, fy - j]
      const [a, c] = [em(i, j) + (em(i + 1, j) - em(i, j)) * u, em(i, j + 1) + (em(i + 1, j + 1) - em(i, j + 1)) * u]
      return a + (c - a) * v
    },
  }
}
