/**
 * Versões do TORREÃO COM CANHÃO: `ameias`, o topo aberto. No lugar da cúpula ficam o piso de lajes, um prato giratório de
 * chapa pintada com um canhão pequeno na carreta, as balas empilhadas numa armação e o soquete deitado no chão. A
 * primeira, `cupulaVinho`, é a de `../torreaoComCanhao.ts`, e as duas saem da mesma `montarTorreao`.
 *
 * Com o giro do objeto viram o prato, a carreta e o canhão; as balas e o soquete ficam nos cantos por onde ele não passa.
 */
import { passoSuave, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, modulo, sujar, tingir, tonsDe, type EscalaDeTons } from '../canhaoColossal'
import { disco, doDomoNaTela, paredeRedonda, por, porASombra, porOCano, silhuetaDoCano, trechoDaLuva, type Bancada, type CanoDoDomo, type Rumo } from '../domoBlindado'
import { anel, caixa, capsula, elipse, type Forma, type Ponto } from '../formas'
import { ALTO, montarTorreao, type AltoDaTorre, type TonsDoTorreao } from '../torreaoComCanhao'
import { secaoNaTela, uniaoDe, type Olhar } from '../tubosEmDuasVistas'
import type { VersoesDesenhadas } from '.'

/** A tinta gasta: o tom `t` da pintura com `q` (0 a 1) do ferro de baixo aparecendo. */
function tingirGasto(s: Float32Array, { pintura, ferro }: TonsDoTorreao, t: number, q: number): void {
  tingir(s, pintura, t)
  const r = s[0]
  const g = s[1]
  const b = s[2]
  tingir(s, ferro, t)
  s[0] = r + (s[0] - r) * q
  s[1] = g + (s[1] - g) * q
  s[2] = b + (s[2] - b) * q
}

// ---------- o prato giratório ----------

/** O prato: o raio, quanto sobe do piso, a cinta de ferro da beira e o trilho chumbado nas lajes. */
const PRATO = { raio: 44, alto: 5, cinta: 38, rebites: 12, trilho: 49.5 } as const
const TAMPO = ALTO.piso + PRATO.alto
/** Quanto da tinta do prato e da carreta já foi embora por igual. */
const TINTA_RALA = 0.3
/** As duas emendas da chapa do prato, no rumo do canhão, e onde os pés da guarnição gastaram a tinta. */
const EMENDAS: readonly number[] = [-25, 23]
const PEGADAS: readonly (readonly [ao: number, a: number, raio: number])[] = [[-17, -25, 12], [-13, 27, 13], [-34, 2, 8]]

function porOPrato(b: Bancada, rumo: Rumo, tons: TonsDoTorreao): void {
  const { olhar, ux, uy } = rumo
  const { ferro } = tons
  const noPiso = -olhar * ALTO.piso
  const noTampo = -olhar * TAMPO
  por(b, anel(0, noPiso, PRATO.trilho + 1.8, PRATO.trilho + 1.8, PRATO.trilho - 1.8, PRATO.trilho - 1.8), (X, Y, s, p) => {
    const y = Y - noPiso
    tingir(s, ferro, 0.22 - (0.14 * (X * 0.79 + y * 0.61)) / PRATO.trilho + batida(X, y, p))
    sujar(s, FERRUGEM, 0.5 * escorrido(Math.atan2(y, X) * 50, 0, 0.5, p))
  }, { bisel: 1.2, contorno: 0.3, semente: 64000, projeta: { dist: 1.2, forca: 0.34, suave: 0.8 } })
  if (olhar === 1) {
    por(b, paredeRedonda(0, noTampo, noPiso, PRATO.raio), (X, Y, s, p) => {
      tingir(s, ferro, 0.12 - (0.1 * X) / PRATO.raio + batida(X, Y * 2, p) * 0.6)
      sujar(s, FERRUGEM, 0.4 * escorrido(X, Y, 0.5, p))
    }, { contorno: 0.3, semente: 64001, projeta: { dist: 3.4, forca: 0.34, suave: 1.4 } })
  }
  por(b, disco(0, noTampo, PRATO.raio), (X, Y, s, p) => {
    const y = Y - noTampo
    const r = modulo(X, y)
    const ao = X * ux + y * uy
    const a = y * ux - X * uy
    const paraALuz = -(X * 0.79 + y * 0.61) / Math.max(r, 1)
    const b0 = batida(ao, a, p)
    if (r > PRATO.cinta) {
      // A cinta de ferro da beira, um dente mais alta que a chapa.
      tingir(s, ferro, 0.27 + 0.07 * paraALuz + b0 - 0.16 * paraALuz * passoSuave(PRATO.cinta + 2, PRATO.cinta, r))
      sujar(s, FERRUGEM, 0.4 * escorrido(Math.atan2(y, X) * 42, (r - PRATO.cinta) * 4, 0.4, p))
      return
    }
    let t = 0.36 + b0 - (0.05 * (X * 0.79 + y * 0.61)) / PRATO.raio - 0.16 * passoSuave(PRATO.cinta - 2.6, PRATO.cinta, r) * (0.5 + 0.5 * paraALuz)
    for (const onde of EMENDAS) {
      const longe = Math.abs(ao - onde)
      if (longe < 1.1) t -= 0.15 * (1 - longe / 1.1)
      else if (longe < 2.6) t += 0.05 * (1 - (longe - 1.1) / 1.5)
    }
    // Debaixo dos pés a tinta foi toda embora: aparece o ferro liso.
    let gasta = TINTA_RALA
    for (const [pao, pa, raio] of PEGADAS) gasta = Math.max(gasta, 0.76 * passoSuave(1.15, 0.55, modulo(ao - pao, a - pa) / raio + batida(ao * 2.1, a * 2.1, p) * 1.6))
    tingirGasto(s, tons, t, gasta)
    sujar(s, FERRUGEM, 0.34 * escorrido(X, y, 0.22 + 0.3 * passoSuave(PRATO.cinta - 8, PRATO.cinta, r), p))
  }, { bisel: 1.3, contorno: 0.3, semente: 64002, projeta: olhar === 0 ? { dist: 3.4, forca: 0.34, suave: 1.4 } : undefined })
  for (let i = 0; i < PRATO.rebites; i += 1) {
    const onde = ((i + 0.5) / PRATO.rebites) * Math.PI * 2
    const r = (PRATO.cinta + PRATO.raio) / 2
    por(b, elipse(Math.cos(onde) * r, noTampo + Math.sin(onde) * r, 1.6, 1.6), (_X, _Y, s) => tingir(s, ferro, 0.36), { bisel: 1.5, contorno: 0.28, semente: 64010 + i, projeta: { dist: 1, forca: 0.36, suave: 0.7 } })
  }
}

// ---------- a carreta ----------

/** Um caixote no referencial do canhão: de onde a onde para a frente, de través e para cima. */
interface Caixote {
  readonly ao: readonly [number, number]
  readonly a: readonly [number, number]
  readonly z: readonly [number, number]
  readonly tons: 'pintura' | 'ferro'
}

/** As faces da carreta (a parte baixa de trás e a alta da frente), as braçadeiras do munhão e a travessa da frente. */
const CARRETA: readonly Caixote[] = [
  ...[-1, 1].flatMap((lado): Caixote[] => {
    const a: readonly [number, number] = lado < 0 ? [-16.4, -11] : [11, 16.4]
    return [
      { ao: [-27, -8], a, z: [TAMPO, TAMPO + 9], tons: 'pintura' },
      { ao: [-8, 21], a, z: [TAMPO, TAMPO + 16], tons: 'pintura' },
      { ao: [1, 9.5], a: [a[0] + 0.6, a[1] - 0.6], z: [TAMPO + 16, TAMPO + 19], tons: 'ferro' },
    ]
  }),
  { ao: [14, 20], a: [-11, 11], z: [TAMPO, TAMPO + 8], tons: 'pintura' },
  { ao: [-25, -19], a: [-11, 11], z: [TAMPO, TAMPO + 6], tons: 'pintura' },
]

/** A planta do caixote, na tela. */
function plantaDoCaixote(rumo: Rumo, o: Caixote): { x0: number; y0: number; x1: number; y1: number } {
  const dePlanta = { ...rumo, olhar: 0 as Olhar }
  const [xa, ya] = doDomoNaTela(dePlanta, o.ao[0], o.a[0], 0)
  const [xb, yb] = doDomoNaTela(dePlanta, o.ao[1], o.a[1], 0)
  return { x0: Math.min(xa, xb), y0: Math.min(ya, yb), x1: Math.max(xa, xb), y1: Math.max(ya, yb) }
}

function silhuetaDoCaixote(rumo: Rumo, o: Caixote): Forma {
  const { x0, y0, x1, y1 } = plantaDoCaixote(rumo, o)
  return caixa(x0, y0 - rumo.olhar * o.z[1], x1, y1 - rumo.olhar * o.z[0])
}

/** `encosta` = o caixote passa na frente do canhão: um escuro macio em volta dele faz o cano parecer metido na carreta. */
function porOCaixote(b: Bancada, rumo: Rumo, o: Caixote, tons: TonsDoTorreao, semente: number, encosta = false): void {
  const { olhar } = rumo
  const { x0, y0, x1, y1 } = plantaDoCaixote(rumo, o)
  const [z0, z1] = o.z
  const gasta = o.tons === 'ferro' ? 1 : TINTA_RALA
  const sombra = encosta && o.tons === 'pintura' ? { dist: 0, forca: 0.4, suave: 2.8 } : { dist: 1.6, forca: 0.28, suave: 1 }
  if (olhar === 1) {
    por(b, caixa(x0, y1 - z1, x1, y1 - z0), (X, Y, s, p) => {
      tingirGasto(s, tons, 0.18 + 0.13 * passoSuave(y1 - z0, y1 - z1, Y) + batida(X, Y, p) * 0.8, gasta)
      sujar(s, FERRUGEM, 0.42 * escorrido(X, Y, 0.16 + 0.4 * passoSuave(y1 - z0 - 6, y1 - z0, Y), p))
    }, { contorno: 0.3, semente, projeta: sombra })
  }
  por(b, caixa(x0, y0 - olhar * z1, x1, y1 - olhar * z1), (X, Y, s, p) => {
    tingirGasto(s, tons, 0.43 + batida(X * 1.3, Y * 1.3, p), gasta)
    sujar(s, FERRUGEM, 0.36 * escorrido(X * 1.4, Y * 0.8, 0.28, p))
  }, { bisel: 1.5, contorno: 0.3, semente: semente + 1, projeta: olhar === 0 ? sombra : undefined })
}

// ---------- o canhão ----------

/** O canhão: 1,9 casa de ponta a ponta, com a culatra reforçada, o cano mais fino e o anel da boca. */
const COMPRIMENTO = 108
/** O eixo fica abaixo do alto das faces da carreta: na 3/4 a do lado de cá cobre o terço de baixo dele. */
const EIXO = TAMPO + 10
const CANHAO: CanoDoDomo = {
  de: -28,
  a: 0,
  z: EIXO,
  luvas: [
    { de: 0, ate: 7, raio: 10.9 },
    { de: 6.5, ate: 42, raio: 9.7 },
    { de: 41.5, ate: 46, raio: 10.6 },
    { de: 45.5, ate: COMPRIMENTO - 10, raio: 7.9 },
    { de: COMPRIMENTO - 10.5, ate: COMPRIMENTO, raio: 9.7 },
  ],
  alma: 6,
  boca: 2.75,
}

/** O botão de trás da culatra: a haste e a bola. */
function formasDoBotao(rumo: Rumo): readonly [Forma, Forma] {
  const [x0, y0] = doDomoNaTela(rumo, CANHAO.de + 1, 0, CANHAO.z)
  const [x1, y1] = doDomoNaTela(rumo, CANHAO.de - 7.5, 0, CANHAO.z)
  return [capsula(x0, y0, x1, y1, 2.6), elipse(x1, y1, 4.5, 4.5)]
}

function porOBotao(b: Bancada, rumo: Rumo, ferro: EscalaDeTons): void {
  const [haste, bola] = formasDoBotao(rumo)
  por(b, haste, (X, Y, s, p) => tingir(s, ferro, 0.26 + batida(X, Y, p)), { bisel: 2.3, contorno: 0.3, semente: 64190 })
  por(b, bola, (X, Y, s, p) => tingir(s, ferro, 0.4 + batida(X * 2, Y * 2, p)), { bisel: 4.2, contorno: 0.32, semente: 64191, projeta: { dist: 1.4, forca: 0.3, suave: 1 } })
}

/** A sombra da carreta e do canhão no prato e nas lajes. */
function porASombraDeTudo(b: Bancada, rumo: Rumo): void {
  const inteiro = uniaoDe([silhuetaDoCano(rumo, CANHAO), formasDoBotao(rumo)[1], ...CARRETA.map((o) => silhuetaDoCaixote(rumo, o))])
  porASombra(b, inteiro, { dist: EIXO - TAMPO, forca: 0.28, suave: 3.2 }, 64090)
}

function porOCanhao(b: Bancada, rumo: Rumo, tons: TonsDoTorreao): void {
  const deCostas = rumo.olhar === 1 && rumo.uy < -0.5
  if (!deCostas) porOBotao(b, rumo, tons.ferro)
  porOCano(b, rumo, CANHAO, tons.ferro, 64200, {})
  if (!deCostas) return
  // De costas para quem olha, a culatra mostra a tampa redonda, e o botão sai do meio dela.
  const face = secaoNaTela(trechoDaLuva(rumo, CANHAO, CANHAO.luvas[0]), false, CANHAO.luvas[0].raio - 0.3, rumo.olhar)
  if (face !== null) por(b, face, (X, Y, s, p) => tingir(s, tons.ferro, 0.3 + batida(X, Y, p)), { bisel: 3.4, contorno: 0.3, semente: 64220 })
  porOBotao(b, rumo, tons.ferro)
}

// ---------- as balas e o soquete ----------

const BALA = 6.3
/** O meio da pilha, no canto de cima à esquerda do piso: o canhão nunca passa por ali. */
const PILHA: Ponto = [-60, -51]
const FILAS_DA_PILHA = 3
/** Quanto cada andar sobe, em raios de bala: um nada menos que na conta, porque na 3/4 a pilha abria frestas. */
const SOBE_O_ANDAR = 1.25

/** Dez balas em três andares, presas por uma armação de ferro em triângulo. */
function porAsBalas(b: Bancada, olhar: Olhar, ferro: EscalaDeTons): void {
  const [px, py] = PILHA
  const noPiso = py - olhar * (ALTO.piso + 1.5)
  const canto = BALA * 3.5
  const cantos: Ponto[] = [[px, noPiso - canto], [px + canto * 0.866, noPiso + canto / 2], [px - canto * 0.866, noPiso + canto / 2]]
  cantos.forEach(([x0, y0], i) => {
    const [x1, y1] = cantos[(i + 1) % cantos.length]
    por(b, capsula(x0, y0, x1, y1, 1.7), (X, Y, s, p) => {
      tingir(s, ferro, 0.24 + batida(X, Y, p))
      sujar(s, FERRUGEM, 0.5 * escorrido(X, Y, 0.5, p))
    }, { bisel: 1.5, contorno: 0.3, semente: 64300 + i, projeta: { dist: 1.6, forca: 0.34, suave: 0.9 } })
  })
  const balas: (readonly [x: number, y: number, z: number])[] = []
  for (let andar = 0; andar < FILAS_DA_PILHA; andar += 1) {
    const filas = FILAS_DA_PILHA - andar
    for (let i = 0; i < filas; i += 1) {
      for (let j = 0; j <= i; j += 1) balas.push([px + (j - i / 2) * 2 * BALA, py + (i - ((filas - 1) * 2) / 3) * BALA * Math.sqrt(3), ALTO.piso + BALA + andar * BALA * SOBE_O_ANDAR])
    }
  }
  balas.sort((p, q) => p[2] + olhar * p[1] - q[2] - olhar * q[1])
  balas.forEach(([x, y, z], i) => {
    const cy = y - olhar * z
    por(b, elipse(x, cy, BALA, BALA), (X, Y, s, p) => {
      tingir(s, ferro, 0.2 + 0.28 * passoSuave(1.1, 0.1, modulo(X - x + BALA * 0.34, Y - cy + BALA * 0.3) / BALA) + batida(X * 1.7 + i * 9, Y * 1.7, p) * 0.8)
      sujar(s, FERRUGEM, 0.42 * escorrido(X + i * 13, Y - cy, 0.2 + 0.3 * passoSuave(-2, BALA, Y - cy), p))
    }, { bisel: BALA * 0.8, contorno: 0.34, semente: 64320 + i, projeta: { dist: 2.2, forca: 0.24, suave: 1.6 } })
  })
}

const MADEIRA_DO_SOQUETE: Rgb = [0x68, 0x5a, 0x50]
/** O soquete: de onde a onde no piso, e a cabeça na ponta. */
const SOQUETE: readonly [Ponto, Ponto] = [[36, -76], [78, -40]]

function porOSoquete(b: Bancada, olhar: Olhar, ferro: EscalaDeTons): void {
  const madeira = tonsDe(MADEIRA_DO_SOQUETE)
  const noPiso = (p: Ponto, t: number, q: Ponto): Ponto => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - olhar * (ALTO.piso + 2)]
  const [de, ate] = SOQUETE
  const inteiro = modulo(ate[0] - de[0], ate[1] - de[1])
  const [ex, ey] = [(ate[0] - de[0]) / inteiro, (ate[1] - de[1]) / inteiro]
  const pedaco = (t0: number, t1: number, r: number, tons: EscalaDeTons, tom: number, n: number): void => {
    const [x0, y0] = noPiso(de, t0, ate)
    const [x1, y1] = noPiso(de, t1, ate)
    // As pontas retas: o soquete é um pau torneado, não um osso.
    const [mx, my, meio] = [(x0 + x1) / 2, (y0 + y1) / 2, ((t1 - t0) * inteiro) / 2]
    const folga = meio + r + 1
    const forma: Forma = {
      b: [mx - folga, my - folga, mx + folga, my + folga],
      d: (x, y) => Math.max(Math.abs((x - mx) * ex + (y - my) * ey) - meio, Math.abs((y - my) * ex - (x - mx) * ey) - r),
    }
    por(b, forma, (X, Y, s, p) => tingir(s, tons, tom - (0.12 * ((Y - my) * ex - (X - mx) * ey)) / r + batida(X * 2, Y * 2, p)), { bisel: r * 0.9, contorno: 0.32, semente: 64400 + n, projeta: { dist: 2.8, forca: 0.36, suave: 1 } })
  }
  pedaco(0.05, 0.9, 1.8, madeira, 0.38, 0)
  pedaco(0.85, 1, 4.2, madeira, 0.36, 1)
  pedaco(0.835, 0.87, 4.6, ferro, 0.34, 2)
  pedaco(0, 0.13, 3.3, ferro, 0.3, 3)
}

// ---------- o alto ----------

const ameias: AltoDaTorre = {
  pecas(b, rumo, tons) {
    const { olhar, ux, uy } = rumo
    porAsBalas(b, olhar, tons.ferro)
    porOSoquete(b, olhar, tons.ferro)
    porOPrato(b, rumo, tons)
    // Do norte para o sul; de lado, as faces da carreta do lado de cá ficam na frente do canhão.
    const meioDaTela = (o: Caixote): number => ((o.ao[0] + o.ao[1]) * uy + (o.a[0] + o.a[1]) * ux) / 2
    const emFila = CARRETA.map((o, i) => ({ o, i })).sort((p, q) => meioDaTela(p.o) - meioDaTela(q.o) || p.o.z[1] - q.o.z[1])
    const naFrente = ({ o }: { o: Caixote }): boolean => olhar === 1 && Math.abs(uy) < 0.5 && (o.a[0] + o.a[1]) * ux > 1
    porASombraDeTudo(b, rumo)
    for (const c of emFila) if (!naFrente(c)) porOCaixote(b, rumo, c.o, tons, 64100 + c.i * 3)
    porOCanhao(b, rumo, tons)
    for (const c of emFila) if (naFrente(c)) porOCaixote(b, rumo, c.o, tons, 64100 + c.i * 3, true)
  },
}

export const versoesDoTorreaoComCanhao: VersoesDesenhadas = {
  ameias: montarTorreao(ameias),
}
