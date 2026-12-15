/**
 * O RASGO DO TUBULÃO (14/12/2026): o cano estourou de dentro para fora. Um buraco de uma casa perto do lombo, as chapas
 * abertas em pétalas retorcidas, e a borra roxa que desce pela chapa, pinga da barriga e faz poça no chão.
 *
 * O buraco e a borra são descritos na chapa desenrolada (px ao longo do cano e em volta dele); cada pétala é uma chapa
 * dobrada em dois, com lugar, altura e inclinação, e a luz dela sai de para onde está virada. Assim o mesmo rasgo
 * aparece certo de cima, na 3/4 e nos quatro giros.
 */
import { poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { contornoDaCorrente, luzDoTrecho, noTrecho, novoPontoVisto, olharADentro, olharOTubo, type Olhar, type PecaNaVista, type Trecho } from '../tubosEmDuasVistas'
import { distanciaDosFios, pintarBorra, pocaDeBorra, type DesenhoDaPoca, type FioDeBorra, type PontoDaBorra } from './borra'
import { sombraDoCanoNaPoca } from './boca'
import type { Acrescimo, CanoPronto } from './cano'
import { assentar, clarear, degrau, enferrujar, PISO_DE_AMEIXA, pintarTom, puxar } from './chapa'

/** Em que ponto da volta fica o meio do rasgo: radianos do lombo para a frente. */
const LADO_DO_RASGO = 0.4
/** Onde ele fica ao longo do cano (fração): fora do meio. */
export const LUGAR_DO_RASGO = 0.53
/** A beira do buraco, em volta do meio dele: px ao longo do cano e px em volta (positivo = para a frente). */
const BEIRA: readonly Ponto[] = [[-30, -3], [-19, -20], [-3, -16], [9, -25], [28, -11], [22, 5], [28, 17], [10, 22], [-6, 16], [-19, 22], [-22, 7]]
/** A espessura da chapa rasgada, à mostra em volta do buraco (px). */
const ESPESSURA_DA_CHAPA = 2.2

/** Uma pétala: a aresta da beira em que se prende, o comprimento, quanto abriu (graus; 180 = virada do avesso) e a torção. */
interface Petala {
  readonly aresta: number
  readonly comprimento: number
  readonly abertura: number
  readonly torcao: number
}
const PETALAS: readonly Petala[] = [
  { aresta: 0, comprimento: 25, abertura: 112, torcao: 0.1 },
  { aresta: 1, comprimento: 17, abertura: 96, torcao: -0.2 },
  { aresta: 2, comprimento: 20, abertura: 118, torcao: 0.25 },
  { aresta: 3, comprimento: 27, abertura: 106, torcao: -0.15 },
  { aresta: 4, comprimento: 18, abertura: 122, torcao: 0.2 },
  { aresta: 6, comprimento: 22, abertura: 116, torcao: -0.25 },
  { aresta: 8, comprimento: 19, abertura: 110, torcao: 0.2 },
  { aresta: 10, comprimento: 19, abertura: 124, torcao: -0.1 },
]
/** Onde a pétala dobra (fração do comprimento) e quantos graus a ponta se enrola a mais. */
const DOBRA_DA_PETALA = 0.58
const ENROLA_A_PONTA = 46

/** Os fios de borra que descem do rasgo (px, a partir do meio dele). */
const FIOS: readonly FioDeBorra[] = [
  { de: [-9, -2], ate: [-16, 70], r0: 7, r1: 2.8 },
  { de: [1, -2], ate: [3, 126], r0: 8, r1: 3.8 },
  { de: [8, -2], ate: [15, 98], r0: 7, r1: 3.2 },
]
/** A gota inchada na ponta de cada fio que parou no meio do caminho. */
const GOTAS: readonly FioDeBorra[] = [
  { de: [-16, 68], ate: [-16, 72], r0: 4, r1: 4.2 },
  { de: [15, 94], ate: [15, 99], r0: 4.2, r1: 4.6 },
]
/** Quanto dois fios vizinhos se fundem. */
const LIGA = 8
/** Entre que pontos (px em volta) a borra sai do escuro do buraco e aparece inteira. */
const SAI_DO_ESCURO = [1, 17] as const
/** Onde os fios mais longos largam a barriga do cano (px a partir do meio do rasgo). */
const PINGOS: readonly { readonly ao: number; readonly volta: number; readonly r: number }[] = [
  { ao: 3, volta: 121, r: 2.7 },
  { ao: 13, volta: 112, r: 1.7 },
]

const LUZ = [-0.62, -0.48, 0.62] as const

type Vetor = readonly [number, number, number]

function somar(a: Vetor, b: Vetor, k: number): Vetor {
  return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
}

function interno(a: Vetor, b: Vetor): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/** O lugar do rasgo no cano da tela, e a conta que leva um ponto da chapa ao espaço (planta + altura). */
interface LugarDoRasgo {
  readonly t: Trecho
  readonly ao: number
  readonly volta: number
  readonly frente: 1 | -1
  /** O ponto a `da` px ao longo e `dv` px para a frente do meio do rasgo, o rumo para fora do cano e o rumo em volta. */
  ponto(da: number, dv: number): { p: Vetor; fora: Vetor; emVolta: Vetor }
}

function lugarDoRasgo(cano: CanoPronto): LugarDoRasgo {
  const t = cano.trechos[0]
  const frente = cano.frente(0)
  const ao = t.comprimento * LUGAR_DO_RASGO
  const volta = LADO_DO_RASGO * t.raio
  return {
    t,
    ao,
    volta,
    frente,
    ponto(da, dv) {
      const a = (frente * (volta + dv)) / t.raio
      const [sen, cos] = [Math.sin(a), Math.cos(a)]
      const fora: Vetor = [-t.uy * sen, t.ux * sen, cos]
      const emVolta: Vetor = [-t.uy * cos * frente, t.ux * cos * frente, -sen * frente]
      const eixo: Vetor = [t.ax + t.ux * (ao + da), t.ay + t.uy * (ao + da), t.altura]
      return { p: somar(eixo, fora, t.raio), fora, emVolta }
    },
  }
}

/** O ponto do espaço na tela. */
function projetado(p: Vetor, olhar: Olhar): Ponto {
  return [p[0], p[1] - olhar * p[2]]
}

/** A beira do buraco na tela, `folga` px para fora dela: cada aresta em pedaços, para acompanhar a curva do cano. */
function beiraNaTela(lugar: LugarDoRasgo, olhar: Olhar, k: number, folga: number): Forma {
  const larga = (p: Ponto): Ponto => {
    const l = Math.hypot(p[0], p[1])
    return [p[0] * (1 + folga / l), p[1] * (1 + folga / l)]
  }
  const pontos: Ponto[] = []
  BEIRA.forEach((b, i) => {
    const c = BEIRA[(i + 1) % BEIRA.length]
    for (const f of [0, 0.5]) {
      const [da, dv] = larga([b[0] + (c[0] - b[0]) * f, b[1] + (c[1] - b[1]) * f])
      pontos.push(projetado(lugar.ponto(da * k, dv * k).p, olhar))
    }
  })
  return poligono(pontos)
}

/** O buraco: a espessura da chapa rasgada e, dentro dela, o escuro com a borra parada no fundo do cano. */
function buraco(cano: CanoPronto, lugar: LugarDoRasgo, olhar: Olhar): PecaNaVista[] {
  const { m, cores } = cano
  const { k } = m
  const { t } = lugar
  const r = t.raio - 3 * k
  const visto = novoPontoVisto()
  const olharAqui = olharADentro(t, r, olhar, visto)
  const beira = beiraNaTela(lugar, olhar, k, ESPESSURA_DA_CHAPA)
  const fundo = beiraNaTela(lugar, olhar, k, 0)
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  return [
    {
      forma: beira,
      mat: cano.corpo,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: 61600,
        textura: (_u, _v, X, Y, peca, s) => {
          // A chapa rasgada é metal vivo do lado que olha para a luz: o de baixo e o da direita.
          const passo = 2 * k
          const olha = (beira.d(X + passo * 0.79, Y + passo * 0.61) - beira.d(X - passo * 0.79, Y - passo * 0.61)) / (2 * passo)
          const mancha = ruido(X * 0.16 + peca.su, Y * 0.16)
          pintarTom(cores.corpo, 0.3 + olha * 0.6, s)
          puxar(s, cores.corpo.faixa, degrau(0.2, 0.8, olha) * (0.75 + mancha))
          enferrujar(s, degrau(0, 0.3, mancha) * 0.4, 0.6, 0.4)
          assentar(s)
        },
      },
    },
    {
      forma: fundo,
      mat: cano.corpo,
      o: {
        bisel: 0,
        contorno: 0,
        metal: 0,
        semente: 61601,
        textura: (_u, _v, X, Y, _p, s) => {
          olharAqui(X, Y)
          puxar(s, PISO_DE_AMEIXA, 1)
          const daBarriga = Math.atan2(visto.a, -visto.w) * r
          const parada = (26 + ruido((visto.ao * 0.05) / k, 2.2) * 16) * k - Math.abs(daBarriga)
          // Do fundo até o lábio ela subiu pela parede da frente: sem esse rastro, a borra de fora nasceria do nada.
          const subiu = (13 + ruido((daBarriga * 0.06) / k, 5.1) * 7) * k - Math.abs(visto.ao - lugar.ao - 1.5 * k)
          const dentro = daBarriga * lugar.frente > 0 ? Math.max(parada, subiu) : parada
          if (dentro <= 0) return
          ponto.dentro = dentro
          ponto.encosta = -0.2
          ponto.base = -0.1
          ponto.onda = ruido((visto.ao * 0.06) / k + 4, (daBarriga * 0.09) / k) * 1.5
          // Só a parte do fundo debaixo do buraco pega alguma claridade.
          const claro = degrau(34 * k, 8 * k, Math.abs(visto.ao - lugar.ao)) * 0.75
          pintarBorra(s, ponto, k, claro)
        },
      },
    },
  ]
}

/** Uma chapa plana no espaço: os cantos, a cara que se vê e a luz que ela pega. */
interface Placa {
  readonly cantos: readonly Vetor[]
  readonly direta: number
  readonly avesso: boolean
  /** Do pé à ponta, no espaço: a luz muda um pouco ao longo dela. */
  readonly pe: Vetor
  readonly ponta: Vetor
}

/** As duas metades de uma pétala: a que sai da beira e a ponta, que se enrola mais. */
function placasDaPetala(q: Petala, i: number, lugar: LugarDoRasgo, olhar: Olhar, k: number): Placa[] {
  const { t } = lugar
  const [b, c] = [BEIRA[q.aresta], BEIRA[(q.aresta + 1) % BEIRA.length]]
  const meio: Ponto = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]
  const longe = Math.hypot(meio[0], meio[1])
  // O rumo para longe do buraco, torcido: nenhuma chapa abriu reto.
  const [ds, dv] = [meio[0] / longe - (meio[1] / longe) * q.torcao, meio[1] / longe + (meio[0] / longe) * q.torcao]
  const aqui = lugar.ponto(meio[0] * k, meio[1] * k)
  const rumo = somar(somar([0, 0, 0], [t.ux, t.uy, 0], ds), aqui.emVolta, dv)
  const virada = (graus: number): { haste: Vetor; direta: number; avesso: boolean } => {
    const abre = (graus * Math.PI) / 180
    const haste = somar(somar([0, 0, 0], rumo, -Math.cos(abre)), aqui.fora, Math.sin(abre))
    const deFora = somar(somar([0, 0, 0], aqui.fora, Math.cos(abre)), rumo, Math.sin(abre))
    // Qual das duas caras da chapa se vê: a de fora, pintada, ou a de dentro, crua e enferrujada.
    const avesso = interno(deFora, [0, olhar, 1]) < 0
    return { haste, avesso, direta: interno(deFora, LUZ) * (avesso ? -1 : 1) }
  }
  const [pb, pc] = [lugar.ponto(b[0] * k, b[1] * k).p, lugar.ponto(c[0] * k, c[1] * k).p]
  const l = q.comprimento * k
  const paraOMeio = (v: Vetor, f: number): Vetor => [v[0] + (aqui.p[0] - v[0]) * f, v[1] + (aqui.p[1] - v[1]) * f, v[2] + (aqui.p[2] - v[2]) * f]
  const g = (j: number): number => ruido(i * 2.3 + 0.7, j * 1.9 + 1.1)
  const pe = virada(q.abertura)
  const ponta = virada(q.abertura + ENROLA_A_PONTA)
  const sobe = l * DOBRA_DA_PETALA
  const [m0, m1] = [somar(paraOMeio(pb, 0.16 + 0.2 * g(1)), pe.haste, sobe * (0.9 + 0.3 * g(2))), somar(paraOMeio(pc, 0.16 + 0.2 * g(3)), pe.haste, sobe * (1.02 + 0.3 * g(4)))]
  const resto = l * (1 - DOBRA_DA_PETALA)
  const [n0, n1] = [somar(paraOMeio(m0, 0), ponta.haste, resto * (0.7 + 0.6 * g(5))), somar(m1, ponta.haste, resto * (0.5 + 0.6 * g(6)))]
  const entre = (v: Vetor, w: Vetor, f: number): Vetor => [v[0] + (w[0] - v[0]) * f, v[1] + (w[1] - v[1]) * f, v[2] + (w[2] - v[2]) * f]
  // A ponta rasgou em dentes: dois bicos e o vão entre eles.
  const bicos = [entre(n0, n1, 0.12), somar(entre(n0, n1, 0.42), ponta.haste, resto * 0.36), entre(m0, n0, 0.72), somar(entre(n0, n1, 0.86), ponta.haste, resto * 0.16)]
  const vao = entre(entre(m0, m1, 0.6), entre(n0, n1, 0.6), 0.74)
  const [dobra, fim] = [entre(m0, m1, 0.5), entre(n0, n1, 0.5)]
  return [
    { cantos: [pb, m0, m1, pc], direta: pe.direta, avesso: pe.avesso, pe: aqui.p, ponta: dobra },
    { cantos: [m0, bicos[0], bicos[1], vao, bicos[3], m1], direta: ponta.direta, avesso: ponta.avesso, pe: dobra, ponta: fim },
  ]
}

/** As chapas abertas para fora, das de trás para as da frente na tela; `y` diz onde cada uma se prende. */
function petalas(cano: CanoPronto, lugar: LugarDoRasgo, olhar: Olhar): { peca: PecaNaVista; y: number }[] {
  const { m, cores } = cano
  const { k } = m
  const prontas = PETALAS.flatMap((q, i) =>
    placasDaPetala(q, i, lugar, olhar, k).map((placa, j) => {
      const [ex, ey] = projetado(placa.pe, olhar)
      const [fx, fy] = projetado(placa.ponta, olhar)
      const [hx, hy] = [fx - ex, fy - ey]
      const h2 = Math.max(1, hx * hx + hy * hy)
      const peca: PecaNaVista = {
        forma: poligono(placa.cantos.map((v) => projetado(v, olhar))),
        mat: cano.corpo,
        o: {
          bisel: 1.5 * k,
          contorno: 0.34,
          metal: 0,
          semente: 61620 + i * 2 + j,
          projeta: { dist: 4 * k, forca: 0.3, suave: 1.4 * k },
          textura: (_u, _v, X, Y, p, s) => {
            const ao = limitado(((X - ex) * hx + (Y - ey) * hy) / h2)
            const mancha = ruido(X * 0.1 + p.su, Y * 0.1)
            const direta = 0.12 + placa.direta * 0.95 + 0.22 * (ao - 0.5)
            pintarTom(cores.corpo, direta + mancha * 0.16, s)
            if (placa.avesso) enferrujar(s, degrau(-0.2, 0.36, mancha) * 0.6, 0.4 + mancha, Math.max(0.15, direta))
            clarear(s, (1 + mancha * 0.14) * (j === 0 ? 0.86 + 0.14 * ao : 1.06))
            if (j === 1) puxar(s, cores.corpo.faixa, degrau(0.5, 1, ao) * degrau(0.1, 0.6, direta) * 0.55)
            assentar(s)
          },
        },
      }
      const [, by] = projetado(lugar.ponto(...noMeioDaAresta(q.aresta, k)).p, olhar)
      return { peca, y: by + j * 0.01 }
    }),
  )
  return prontas.sort((a, b) => a.y - b.y)
}

function limitado(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

function noMeioDaAresta(aresta: number, k: number): [number, number] {
  const [b, c] = [BEIRA[aresta], BEIRA[(aresta + 1) % BEIRA.length]]
  return [((b[0] + c[0]) / 2) * k, ((b[1] + c[1]) / 2) * k]
}

/** A borra que desce do rasgo pela chapa: fios que se juntam em cima e se separam embaixo. */
function borraQueDesce(cano: CanoPronto, lugar: LugarDoRasgo, olhar: Olhar): PecaNaVista {
  const { k } = cano.m
  const { t, frente } = lugar
  const aqui = [...FIOS, ...GOTAS].map((f): FioDeBorra => ({ de: [f.de[0] * k, f.de[1] * k], ate: [f.ate[0] * k, f.ate[1] * k], r0: f.r0 * k, r1: f.r1 * k }))
  const visto = novoPontoVisto()
  const olharAqui = olharOTubo([t], olhar, visto)
  const doCano = contornoDaCorrente([t], olhar)
  const luz = luzDoTrecho(t, olhar)
  const distancia = (X: number, Y: number): number => {
    olharAqui(X, Y)
    return distanciaDosFios(aqui, LIGA * k, visto.ao - lugar.ao, Math.atan2(visto.a, visto.w) * t.raio * frente - lugar.volta)
  }
  const cantos = aqui.flatMap((f) => Array.from({ length: 9 }, (_, i) => projetado(lugar.ponto(f.de[0] + ((f.ate[0] - f.de[0]) * i) / 8, f.de[1] + ((f.ate[1] - f.de[1]) * i) / 8).p, olhar)))
  const folga = 12 * k
  const b: Caixa = [Math.min(...cantos.map((p) => p[0])) - folga, Math.min(...cantos.map((p) => p[1])) - folga, Math.max(...cantos.map((p) => p[0])) + folga, Math.max(...cantos.map((p) => p[1])) + folga]
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  const passo = 1.5 * k
  return {
    forma: { b, d: (x, y) => Math.max(doCano.d(x, y), distancia(x, y)) },
    mat: cano.corpo,
    o: {
      bisel: 0,
      contorno: 0.14,
      metal: 0,
      semente: 61640,
      // De cima, o pedaço ainda transparente cairia como sombra em cima da borra de dentro do cano.
      ...(olhar === 1 ? { projeta: { dist: 2.4 * k, forca: 0.3, suave: 1.2 * k } } : {}),
      textura: (_u, _v, X, Y, _p, s) => {
        const d = distancia(X, Y)
        const [sen, cos] = [visto.a / t.raio, visto.w / t.raio]
        const emVolta = Math.atan2(visto.a, visto.w) * t.raio * frente - lugar.volta
        const lv = (cos * luz.a - sen * luz.w) * frente
        ponto.dentro = -d
        ponto.encosta = (distanciaDosFios(aqui, LIGA * k, visto.ao - lugar.ao + luz.s * passo, emVolta + lv * passo) - d) / passo
        ponto.base = sen * luz.a + cos * luz.w
        ponto.onda = ruido((visto.ao * 0.13) / k, (emVolta * 0.03) / k + 7) * 1.2
        pintarBorra(s, ponto, k, 1)
        s[5] *= degrau(SAI_DO_ESCURO[0] * k, SAI_DO_ESCURO[1] * k, emVolta)
      },
    },
  }
}

/** Os fios que pingam da barriga até o chão, com a gota na ponta: só se veem na 3/4. */
function pingos(cano: CanoPronto, lugar: LugarDoRasgo, olhar: Olhar): PecaNaVista[] {
  if (olhar === 0) return []
  const { k } = cano.m
  return PINGOS.map((g, i): PecaNaVista => {
    const { p } = lugar.ponto(g.ao * k, g.volta * k)
    const [x, y] = projetado(p, olhar)
    const r = g.r * k
    const [alto, chao] = [y - 4 * k, p[1] + 2 * k]
    const queda = chao - alto
    const fios: FioDeBorra[] = [
      { de: [x, alto], ate: [x + 0.3 * k, alto + queda * 0.45], r0: r, r1: r * 0.5 },
      { de: [x + 0.3 * k, alto + queda * 0.45], ate: [x, alto + queda * (0.72 + 0.2 * i)], r0: r * 0.5, r1: r * 0.9 },
    ]
    const d = (X: number, Y: number): number => distanciaDosFios(fios, k, X, Y)
    return {
      forma: { b: [x - 2 * r, alto - r, x + 2 * r, chao + r], d },
      mat: cano.corpo,
      o: {
        bisel: 0,
        contorno: 0.14,
        metal: 0,
        semente: 61680 + i,
        textura: (_u, _v, X, Y, _p, s) => pintarBorra(s, { dentro: -d(X, Y) * 2.2, encosta: -((X - x) / r) * 0.9, base: 0.2, onda: 0.1 }, k, 1),
      },
    }
  })
}

/** O meio da poça, de través do cano: metade debaixo dele, metade à frente. */
const POCA_DE_TRAVES = 56
/** A poça do rasgo: o y dela vai para a frente do cano. */
const POCA_DO_RASGO: DesenhoDaPoca = {
  barrigas: [
    { de: [-19, 4], ate: [11, 3], r0: 10, r1: 16 },
    { de: [-4, -2], ate: [2, -15], r0: 8, r1: 5 },
    { de: [14, 6], ate: [33, 12], r0: 9, r1: 6 },
    { de: [-16, 6], ate: [-32, 13], r0: 8, r1: 5 },
    { de: [2, 8], ate: [-3, 19], r0: 10, r1: 8 },
  ],
  gotas: [
    { x: 46, y: 13, r: 2.4 },
    { x: 24, y: 23, r: 1.8 },
    { x: -44, y: 11, r: 2 },
  ],
}

/** O rasgo perto do lombo do cano, virado para a frente. */
export const rasgoNaFrente: Acrescimo = {
  pecas(cano, olhar) {
    const { k } = cano.m
    const lugar = lugarDoRasgo(cano)
    const { t } = lugar
    const [px, py] = noTrecho(t, lugar.ao + 5 * k, lugar.frente * POCA_DE_TRAVES * k, -t.altura, 0)
    const f = lugar.frente
    const rumo = (x: number, y: number): Ponto => [t.ux * x - t.uy * y * f, t.uy * x + t.ux * y * f]
    const poca = pocaDeBorra(POCA_DO_RASGO, px, py, rumo, k, cano.corpo, sombraDoCanoNaPoca(cano))
    const abertas = petalas(cano, lugar, olhar)
    // As pétalas do lado de lá ficam atrás da borra que desce; as do lado de cá, na frente dela.
    const [, meio] = projetado(lugar.ponto(0, 4 * k).p, olhar)
    return {
      chao: [...poca, ...pingos(cano, lugar, olhar)],
      emCima: [
        ...buraco(cano, lugar, olhar),
        ...abertas.filter((q) => q.y < meio).map((q) => q.peca),
        borraQueDesce(cano, lugar, olhar),
        ...abertas.filter((q) => q.y >= meio).map((q) => q.peca),
      ],
    }
  },
  naChapa(cano) {
    const { k } = cano.m
    const lugar = lugarDoRasgo(cano)
    return (visto, volta, _luz, s) => {
      // A chapa em volta do rasgo empenou: um escurecido fraco, só rente a ele.
      const perto = Math.hypot((visto.ao - lugar.ao) / 36, (volta * lugar.frente - lugar.volta) / 28) / k
      if (perto < 1.5) clarear(s, 1 - 0.14 * degrau(1.5, 0.95, perto))
    }
  },
}
