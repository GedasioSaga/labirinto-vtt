/**
 * MORTEIRO DE CERCO (14/12/2026, as peças de torre militar em ruína). O cano curto de boca larga que atira por cima das
 * muralhas: o CORPO em pote, de ferro fundido, com a culatra em degraus, o anel de base, o anel dos munhões e a BOCA que
 * se abre num lábio grosso; as duas ASAS (os munhões) presas em MANCAIS de ferro, cada um com a cinta por cima e dois
 * parafusos; tudo em cima da PLATAFORMA octogonal de vigas de 2 casas, com a moldura de oito vigas, o assoalho de
 * tábuas e uma CAVILHA de ferro em cada canto. No assoalho, à frente da boca, o ARCO graduado de latão com nove traços.
 * O cano sobe a 50 graus, como o morteiro de cerco de verdade: visto de cima ele se lê ao comprido (a culatra em degraus
 * atrás, a barriga com os munhões nos mancais e a boca oval à frente), e não como um buraco redondo virado para quem olha
 * (o dono achou estranho o canhão de cima do protótipo, 15/12/2026: corpo redondo e boca grande de frente).
 *
 * VERSÕES: `vazio` (a primeira, aqui) e `carregado` (`versoes/morteiroDeCercoVersoes.ts`: a bala de ferro com a cinta
 * roxa fosca enchendo a boca). As duas saem de `montarMorteiroCom`. MATERIAIS: `corpo` (o cano) e `base` (a plataforma).
 * Os mancais, a bala e as cavilhas são sempre de ferro; o arco, de latão.
 *
 * ESCALA: o desenho é feito em 112 x 112 (2 x 2 casas) e acompanha o menor lado, centrado.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`); cada parte entra na ordem da
 * distância a quem vê, para valer nos quatro giros. A peça lê `c.giro` e `c.vista`. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Peca, type Sombra } from './motor'
import { deslocada } from './pipaDeitada'
import {
  aparece, bola, deitada, lugar, NO_TORNO, novoEixo, olharOTronco, porAFace, porOFuro, porOParafuso, porOTorneado, projetada, rumo, secao, silhuetaDoCorpo,
  tonsDoMetal, type DeAte, type Eixo, type Gomo, type Metal, type PinturaDaChapa, type PinturaDaFace, type Planta, type Praca, type Vetor,
} from './torneadoEmDuasVistas'
import { LUZ, montarNasDuasVistas, naTela, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 112
/** A plataforma: o apótema de fora, o de dentro da moldura de vigas, a altura, a largura das tábuas e o raio da cavilha. */
const PLATAFORMA = { apotema: 54, dentro: 46, alto: 12, tabua: 9.2, cavilha: 1.9 } as const
/**
 * O eixo dos munhões: onde fica (ao comprido da peça e de altura) e quanto o cano sobe a partir do chão. A 50 graus a
 * culatra ainda passa por cima do assoalho, e de cima o cano mostra o comprimento até a boca.
 */
const PIVO = { ao: -8, z: 46 } as const
const ELEVA = (50 * Math.PI) / 180
const CE = Math.cos(ELEVA)
const SE = Math.sin(ELEVA)
/**
 * O cano em pote, ao comprido a partir do eixo dos munhões: o botão, o fundo redondo, o anel de base, a barriga com o anel
 * dos munhões, o pescoço e a boca que se abre no lábio. Dois torneados, cortados ao lado do anel de base.
 */
const CULATRA: readonly Gomo[] = [
  { de: -33, ate: -29.5, r0: 4, r1: 6 },
  { de: -30, ate: -26, r0: 13, r1: 22 },
  { de: -26.2, ate: -21, r0: 22, r1: 28 },
  { de: -21.2, ate: -16, r0: 28, r1: 29.4 },
  { de: -16.2, ate: -12.4, r0: 30.6, r1: 30.6, anel: true },
]
/**
 * Volta 2 do conselho (15/12/2026): o cano ficou mais comprido e afinando até a boca, e a boca menor que a barriga. Com a
 * boca de 36,4 maior que o corpo e o cano curto, de cima ele lia como um pote, não como canhão no tamanho do mapa.
 */
const CORPO: readonly Gomo[] = [
  { de: -12.6, ate: -2.6, r0: 30.2, r1: 29.8 },
  { de: -2.8, ate: 2.8, r0: 30.8, r1: 30.8, anel: true },
  { de: 2.6, ate: 18, r0: 29.6, r1: 25 },
  { de: 17.8, ate: 34, r0: 25, r1: 20.5 },
  { de: 33.8, ate: 44.4, r0: 20.5, r1: 22.4 },
  { de: 44.2, ate: 48, r0: 24, r1: 24, anel: true },
]
/** A boca: onde fica a face do lábio, o raio dela e o raio da alma. */
const BOCA = { em: 48, labio: 24, alma: 14 } as const
/**
 * A bala do `carregado`: onde fica o centro (ao comprido do cano), o raio e a meia largura da cinta (fração do raio). O
 * centro fica abaixo do lábio: a bala enche a boca, sobra um anel escuro entre ela e a alma, e a calota sai um pouco.
 */
const BALA = { em: 40, raio: 13.4, cinta: 0.2 } as const
/**
 * O mancal de cada lado: a bochecha de ferro em trapézio, de pé no assoalho (o perfil em `ao` e altura), de través (de
 * dentro para fora), e a cinta que prende o munhão por cima (raio e de onde a onde de través).
 */
const MANCAL = {
  perfil: [[-25, 12], [9, 12], [0, 41], [-16, 41]] as readonly Ponto[],
  a: [35, 42] as DeAte,
  cinta: 10.2,
  cintaEm: [35.6, 41.4] as DeAte,
} as const
/** O munhão: de onde a onde de través (nasce rente ao anel dos munhões), o raio e a tampa da ponta. */
const MUNHAO = { de: 30.2, ate: 46.5, raio: 7.2, tampa: 8.4 } as const
/**
 * O arco graduado no assoalho, ao lado da boca: o raio a contar do eixo, a meia largura da faixa, o rumo do meio dele (um
 * nada para o lado de `a` negativo, fora do eixo de tiro), a meia abertura e os traços.
 */
const ARCO = { raio: 50, meia: 1.9, meio: -0.22, abre: (27 * Math.PI) / 180, tracos: 9 } as const

// ---------- as cores ----------

const TINTA_DA_MADEIRA: Rgb = [0.94, 0.84, 0.8]
/** Quanto a madeira velha perde da cor para o cinza da própria luz. */
const CINZA_DA_MADEIRA = 0.22
/** A cinta da bala: roxo fosco. */
const ROXO_DA_CINTA: Rgb = [0x5b, 0x3a, 0x72]
/** A fuligem dos tiros, no assoalho à frente da boca. */
const FULIGEM: Rgb = [0x2e, 0x29, 0x2d]
/** O latão do arco: a tinta quente que o tira do rosado do ferro e o deixa dourado velho. */
const TINTA_DO_LATAO: Rgb = [1, 0.96, 0.8]

interface Cores {
  readonly corpo: Metal
  readonly ferro: EscalaDeTons
  readonly madeira: EscalaDeTons
  readonly latao: EscalaDeTons
}

function tonsDaMadeira(cor: Rgb): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velha = (i: 0 | 1 | 2): number => cor[i] + (cinza - cor[i]) * CINZA_DA_MADEIRA
  return tonsDe([velha(0), velha(1), velha(2)], TINTA_DA_MADEIRA, 0.3)
}

/** O veio da madeira: `ao` ao comprido da tábua, `v` de través; a racha sai do mesmo ruído. */
function veio(tons: EscalaDeTons, ao: number, v: number, tom: number, s: Float32Array, p: Peca): void {
  const racha = ruido(ao * 0.034 + p.sv, v * 0.62 + p.su)
  tingir(s, tons, tom + pincelada(ao * 1.2, v * 2.1, p) * 0.95 + ruido(ao * 0.07 + p.su, v * 1.5 + p.sv) * 0.09 - 0.2 * passoSuave(0.27, 0.34, racha))
}

// ---------- a plataforma ----------

/** O rumo de fora de cada lado do octógono (os lados olham para os eixos e para as diagonais). */
const LADOS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const)
/** A distância do meio às cavilhas: no meio da largura das vigas, em cada junta. */
const RAIO_DAS_CAVILHAS = (PLATAFORMA.apotema + PLATAFORMA.dentro) / 2 / Math.cos(Math.PI / 8)

/** Os cantos do octógono de apótema `ap`, em (`ao`, `a`). */
function octogono(ap: number): Ponto[] {
  const r = ap / Math.cos(Math.PI / 8)
  return Array.from({ length: 8 }, (_, i): Ponto => [Math.cos(((i + 0.5) * Math.PI) / 4) * r, Math.sin(((i + 0.5) * Math.PI) / 4) * r])
}

/** O tampo: a moldura de oito vigas (o veio ao comprido de cada uma) e o assoalho de tábuas, com as frestas. */
function pinturaDoTampo(cores: Cores, semente: number): PinturaDaFace {
  return (ao, a, _z, s, p) => {
    let qual = 0
    let maior = -Infinity
    let segundo = -Infinity
    for (let i = 0; i < 8; i += 1) {
      const v = ao * LADOS[i][0] + a * LADOS[i][1]
      if (v > maior) {
        segundo = maior
        maior = v
        qual = i
      } else if (v > segundo) segundo = v
    }
    let tom: number
    if (maior > PLATAFORMA.dentro) {
      // A viga: a quina de fora olha para a luz ou não, e a fresta na junta com a vizinha e na beira do assoalho.
      const [cx, cy] = LADOS[qual]
      const paraALuz = -(cx * 0.79 + cy * 0.61)
      tom = 0.27 + (hash(qual, 1, semente) - 0.5) * 0.1 + 0.08 * paraALuz * passoSuave(PLATAFORMA.apotema - 2.5, PLATAFORMA.apotema - 0.6, maior)
      const fresta = Math.min(maior - PLATAFORMA.dentro, (maior - segundo) * 1.3)
      tom -= 0.22 * passoSuave(1.1, 0.2, fresta)
      veio(cores.madeira, -ao * cy + a * cx + qual * 37, maior * 0.9 + qual * 11, tom, s, p)
      // A cavilha da junta mais perto sangra ferrugem na madeira em volta dela.
      const canto = Math.round(Math.atan2(a, ao) / (Math.PI / 4) - 0.5) + 0.5
      const longe = modulo(ao - Math.cos((canto * Math.PI) / 4) * RAIO_DAS_CAVILHAS, a - Math.sin((canto * Math.PI) / 4) * RAIO_DAS_CAVILHAS)
      if (longe < 6) sujar(s, FERRUGEM, 0.4 * passoSuave(6, 1.5, longe + ruido(ao * 0.5 + p.su, a * 0.5 + p.sv) * 2))
    } else {
      // A tábua: o veio ao comprido de `ao`, a fresta entre elas e uma emenda em cada tábua, fora de compasso.
      const n = (a + PLATAFORMA.dentro) / PLATAFORMA.tabua
      const i = Math.floor(n)
      const deLado = (n - i) * PLATAFORMA.tabua
      const emenda = -30 + hash(i, 2, semente) * 60
      tom = 0.31 + (hash(i, 3, semente) - 0.5) * 0.12
      tom -= 0.2 * passoSuave(0.9, 0.15, Math.min(deLado, PLATAFORMA.tabua - deLado)) + 0.2 * passoSuave(0.7, 0.1, Math.abs(ao - emenda))
      // As botas da guarnição gastaram o assoalho atrás do cano.
      tom += 0.05 * passoSuave(26, 6, modulo(ao + 38, a * 0.6))
      veio(cores.madeira, ao + i * 53 + (ao > emenda ? 29 : 0), a, tom, s, p)
      // A fuligem dos tiros, no assoalho à frente da boca.
      const fuligem = passoSuave(30, 8, modulo(ao - 44, a * 0.8))
      if (fuligem > 0) sujar(s, FULIGEM, 0.32 * fuligem * (0.6 + ruido(ao * 0.2 + p.su, a * 0.2 + p.sv)))
    }
  }
}

/** A plataforma: as faces de pé (só na 3/4), o tampo e as oito cavilhas. */
function porAPlataforma(q: Praca, cores: Cores): void {
  const cantos = octogono(PLATAFORMA.apotema)
  const alto = PLATAFORMA.alto
  cantos.forEach(([ao0, a0], i) => {
    const [ao1, a1] = cantos[(i + 1) % 8]
    const largura = modulo(ao1 - ao0, a1 - a0)
    const [dx, dy] = [(ao1 - ao0) / largura, (a1 - a0) / largura]
    porAFace(q, [[ao0, a0, 0], [ao1, a1, 0], [ao1, a1, alto], [ao0, a0, alto]], [0, 0, alto / 2], (ao, a, z, luz, s, p) => {
      // A viga vista de lado: o veio ao comprido dela, o pé no escuro e a quina de cima gasta.
      const aoLongo = (ao - ao0) * dx + (a - a0) * dy
      const t = luz * 0.86 - 0.06 * passoSuave(3, 0, z) - 0.05 * passoSuave(alto - 1.6, alto, z)
      veio(cores.madeira, aoLongo + i * 41, z * 1.6, t, s, p)
    }, { contorno: 0.28, semente: 67000 + i })
  })
  const naTela = cantos.map(([ao, a]) => aparece(q.olhar, lugar(q, ao, a, alto)))
  por(q, poligono(naTela), deitada(q, alto, pinturaDoTampo(cores, 67010)), { bisel: 0.9, contorno: 0.28, semente: 67010 })
  const r = RAIO_DAS_CAVILHAS
  for (let i = 0; i < 8; i += 1) {
    const angulo = ((i + 0.5) * Math.PI) / 4
    const [x, y] = aparece(q.olhar, lugar(q, Math.cos(angulo) * r, Math.sin(angulo) * r, alto + 0.7))
    const raio = PLATAFORMA.cavilha * (0.9 + 0.2 * hash(i, 4, 67020))
    por(q, elipse(x, y, raio, raio), (_X, _Y, s) => tingir(s, cores.ferro, 0.3 + 0.08 * hash(i, 5, 67020)), {
      bisel: raio * 0.9,
      contorno: 0.28,
      semente: 67020 + i,
      projeta: projetada(1.2, 0.38, 0.8),
    })
  }
}

// ---------- o arco graduado ----------

/** O ponto da tela de volta na planta, à altura `z`: (`ao`, `a`) a contar do eixo dos munhões. */
function naPlantaDoEixo(q: Praca, X: number, Y: number, z: number): Ponto {
  const y = Y + q.olhar * z
  return [X * q.ux + y * q.uy - q.anda - PIVO.ao, y * q.ux - X * q.uy]
}

/** O arco de latão deitado no assoalho, à frente da boca, com os nove traços (o do meio mais comprido). */
function porOArco(q: Praca, cores: Cores, semente: number): void {
  const z = PLATAFORMA.alto + 0.6
  const pontos: Ponto[] = []
  for (let i = 0; i <= 12; i += 1) {
    const angulo = ARCO.meio - ARCO.abre + (2 * ARCO.abre * i) / 12
    for (const r of [ARCO.raio - ARCO.meia, ARCO.raio + ARCO.meia]) pontos.push(aparece(q.olhar, lugar(q, PIVO.ao + Math.cos(angulo) * r, Math.sin(angulo) * r, z)))
  }
  const b: Caixa = [Math.min(...pontos.map((p) => p[0])) - 1, Math.min(...pontos.map((p) => p[1])) - 1, Math.max(...pontos.map((p) => p[0])) + 1, Math.max(...pontos.map((p) => p[1])) + 1]
  // O ângulo a contar do meio do arco, no referencial do eixo dos munhões.
  const doMeio = (ao: number, a: number): number => Math.atan2(a * Math.cos(ARCO.meio) - ao * Math.sin(ARCO.meio), ao * Math.cos(ARCO.meio) + a * Math.sin(ARCO.meio))
  const forma: Forma = {
    b,
    d(X, Y) {
      const [ao, a] = naPlantaDoEixo(q, X, Y, z)
      const r = modulo(ao, a)
      return Math.max(Math.abs(r - ARCO.raio) - ARCO.meia, (Math.abs(doMeio(ao, a)) - ARCO.abre) * r)
    },
  }
  const passo = (2 * ARCO.abre * 0.92) / (ARCO.tracos - 1)
  por(q, forma, (X, Y, s, p) => {
    const [ao, a] = naPlantaDoEixo(q, X, Y, z)
    const r = modulo(ao, a)
    const angulo = doMeio(ao, a)
    const i = Math.round((angulo + ARCO.abre * 0.92) / passo)
    const doTraco = Math.abs(angulo + ARCO.abre * 0.92 - i * passo) * r
    const comprido = i === (ARCO.tracos - 1) / 2 ? ARCO.meia * 2 : ARCO.meia * 1.1
    // A faixa é abaulada: a beira do lado da luz acende, a outra apaga.
    const paraALuz = -((ao * 0.79 + a * 0.61) / Math.max(r, 1)) * Math.sign(r - ARCO.raio)
    let t = 0.34 + 0.16 * paraALuz * passoSuave(ARCO.meia * 0.3, ARCO.meia, Math.abs(r - ARCO.raio)) + batida(ao * 2, a * 2, p) * 0.5
    if (i >= 0 && i < ARCO.tracos && doTraco < 0.5 && r > ARCO.raio + ARCO.meia - comprido) t = 0.1
    tingir(s, cores.latao, t)
    sujar(s, FERRUGEM, 0.25 * escorrido(angulo * 60, r * 3, 0.2, p))
  }, { bisel: 0.7, contorno: 0.26, semente, projeta: projetada(0.8, 0.32, 0.6) })
}

// ---------- os mancais e os munhões ----------

/** Um prisma de chapa: o perfil (`ao`, altura) levado de `a0` a `a1`. A silhueta vai por baixo e faz a sombra. */
function porOPrisma(q: Praca, perfil: readonly Ponto[], [a0, a1]: DeAte, tons: EscalaDeTons, pintura: PinturaDaChapa, semente: number, cai: number): void {
  const n = perfil.length
  const meio = perfil.reduce<Ponto>(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0])
  const dentro: Vetor = [meio[0], (a0 + a1) / 2, meio[1]]
  const noLado = (a: number): Vetor[] => perfil.map(([ao, z]): Vetor => [ao, a, z])
  por(q, silhuetaDoCorpo(q, [...noLado(a0), ...noLado(a1)]), (_X, _Y, s) => tingir(s, tons, 0.06), { contorno: 0.34, semente, projeta: projetada(cai, 0.34, 1.6) })
  const beiras = perfil.map((de, i): Vetor[] => {
    const para = perfil[(i + 1) % n]
    return [[de[0], a0, de[1]], [para[0], a0, para[1]], [para[0], a1, para[1]], [de[0], a1, de[1]]]
  })
  ;[noLado(a0), noLado(a1), ...beiras].forEach((face, i) => porAFace(q, face, dentro, pintura, { bisel: 0.8, contorno: 0.3, semente: semente + 1 + i }))
}

/** A chapa de ferro fundido da bochecha: o tom do lado, a pancada do martelo, o pé escuro e a ferrugem descendo. */
function chapaDoMancal(cores: Cores): PinturaDaChapa {
  return (ao, a, z, luz, s, p) => {
    const t = luz * 0.9 + 0.04 - 0.07 * passoSuave(PLATAFORMA.alto + 4, PLATAFORMA.alto, z) + batida(ao * 1.5, (a + z) * 1.5, p)
    tingir(s, cores.ferro, t)
    sujar(s, FERRUGEM, 0.45 * escorrido(ao * 1.6 + a, 60 - z, 0.32, p))
  }
}

/**
 * Um mancal: a bochecha de ferro, o munhão por cima dela (a ponta com a tampa sai do lado de fora), a cinta que o prende e
 * os dois parafusos da face de fora.
 */
function porOMancal(q: Praca, lado: 1 | -1, cores: Cores, semente: number): void {
  const a: DeAte = lado > 0 ? MANCAL.a : [-MANCAL.a[1], -MANCAL.a[0]]
  const ferro: Metal = { tons: cores.ferro, brilho: 0.8, ferrugem: 0.35 }
  porOPrisma(q, MANCAL.perfil, a, cores.ferro, chapaDoMancal(cores), semente, 5)
  const munhao = novoEixo(q.olhar, lugar(q, PIVO.ao, lado * MUNHAO.de, PIVO.z), rumo(q, 0, lado, 0))
  const comprido = MUNHAO.ate - MUNHAO.de
  porOTorneado(q, munhao, [
    { de: 0, ate: comprido, r0: MUNHAO.raio, r1: MUNHAO.raio },
    { de: comprido - 0.2, ate: comprido + 1.8, r0: MUNHAO.tampa, r1: MUNHAO.tampa, anel: true },
  ], cores.corpo, semente + 10, { altura: 6, forca: 0.3 })
  const [de, ate] = MANCAL.cintaEm
  const cinta = novoEixo(q.olhar, lugar(q, PIVO.ao, lado * de, PIVO.z), rumo(q, 0, lado, 0))
  porOTorneado(q, cinta, [{ de: 0, ate: ate - de, r0: MANCAL.cinta, r1: MANCAL.cinta, anel: true }], ferro, semente + 14, { altura: 5, forca: 0.32 })
  for (const [ao, z] of [[-17.5, 17.5], [1.5, 17.5]] as const) porOParafuso(q, [ao, lado * MANCAL.a[1], z], [0, lado, 0], 1.7, cores.ferro, semente + 18)
}

// ---------- o cano ----------

function eixoDoCano(p: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(p, PIVO.ao, 0, PIVO.z), rumo(p, CE, 0, SE))
}

/** O cano: a culatra (de longe), o corpo com a boca, o lábio, a alma escura e, no `carregado`, a bala. */
function porOCano(q: Praca, carregado: boolean, cores: Cores, semente: number): void {
  const e = eixoDoCano(q, q.olhar)
  porOTorneado(q, e, CULATRA, cores.corpo, semente, { altura: 10, forca: 0.32 })
  porOTorneado(q, e, CORPO, cores.corpo, semente + 20, { altura: 14, forca: 0.34 })
  porOLabio(q, e, cores, semente + 30)
  porOFuro(q, e, BOCA.em, BOCA.alma, cores.corpo.tons, semente + 40)
  if (carregado) porABala(q, e, cores, semente + 50)
}

/**
 * A face do lábio, que de cima é quase tudo o que se vê: o ferro gasto e claro rente à alma (onde o soquete raspa), a quina
 * de fora boleada (acesa do lado da luz, apagada do outro), a fuligem que sai da boca e a pancada do martelo.
 */
function porOLabio(q: Praca, e: Eixo, cores: Cores, semente: number): void {
  const face = e.D[0] > 0.02 ? secao(e, BOCA.em, BOCA.labio - 0.3) : null
  if (face === null) return
  const ver = olharOTronco(e, BOCA.em - 1, BOCA.em, BOCA.labio, BOCA.labio)
  const [ls, ll, lu] = e.luz
  // O lábio é o aro claro em volta do buraco: com ele no tom do corpo, a alma (já no piso de luz do motor) lia como tampa.
  const daFace = 0.24 + 0.14 * ls
  por(q, face, (X, Y, s, p) => {
    ver(X, Y)
    const { l, u } = NO_TORNO
    const r = modulo(l, u)
    const paraALuz = (l * ll + u * lu) / Math.max(r, 0.5)
    // A meia-cana de fora do lábio é larga e leva a luz de cima à esquerda; o martelo fica por baixo dela (com o peso de
    // antes ele competia com a luz, e o lado claro do aro não se lia).
    const fora = passoSuave(BOCA.labio - 5, BOCA.labio - 0.4, r)
    const raspado = passoSuave(BOCA.alma + 4.5, BOCA.alma + 1.2, r + ruido(l * 0.3 + p.su, u * 0.3 + p.sv) * 2.4)
    let t = daFace + 0.28 * paraALuz * fora - 0.05 * fora + 0.24 * raspado * (0.6 + 0.4 * paraALuz)
    // A face inteira desce do lado da luz para o outro: sem isso o meio do lábio só tinha o martelo e a fuligem.
    t += 0.12 * paraALuz * (1 - fora) * (1 - raspado)
    t += batida(l * 1.5, u * 1.5, p) * 0.42
    // A fuligem fica no meio do lábio: rente à alma o soquete raspa, e a beira clara separa o buraco do aro.
    const fuligem = passoSuave(BOCA.alma + 8, BOCA.alma + 3.5, r + ruido(l * 0.12 + p.sv, u * 0.12 + p.su) * 3.5) * (1 - raspado)
    tingir(s, cores.corpo.tons, t - 0.08 * fuligem)
    sujar(s, FERRUGEM, 0.3 * escorrido(l * 1.4, u * 1.4, 0.18 * fora, p))
  }, { contorno: 0.3, semente })
}

/** A normal do ponto da bala achado por `olharABala`, e quanto ele está ao comprido do cano. */
const NA_BALA = { nx: 0, ny: 0, nz: 0 }
function olharABala(olhar: Olhar, [cx, cy, cz]: Vetor, raio: number): (X: number, Y: number) => void {
  const a = 1 + olhar
  return (X, Y) => {
    const dx = X - cx
    const ey = Y - cy
    const b = olhar * ey - cz
    const c = dx * dx + ey * ey + cz * cz - raio * raio
    const z = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a
    NA_BALA.nx = dx / raio
    NA_BALA.ny = (ey + olhar * z) / raio
    NA_BALA.nz = (z - cz) / raio
  }
}

/**
 * A bala de ferro enchendo a boca, com a cinta roxa fosca. Só aparece pelo furo da alma: o que fica de fora dele está
 * dentro do cano. O que está fundo no cano fica no escuro.
 */
function porABala(q: Praca, e: Eixo, cores: Cores, semente: number): void {
  const centro = lugar(q, PIVO.ao + BALA.em * CE, 0, PIVO.z + BALA.em * SE)
  const furo = secao(e, BOCA.em, BOCA.alma + 0.6)
  if (furo === null) return
  const esfera = bola(q.olhar, centro, BALA.raio)
  const ver = olharABala(q.olhar, centro, BALA.raio)
  const [fx, fy, fz] = e.F
  // Quanto o ponto achado por `ver` está ao comprido do cano.
  const aoComprido = (): number => BALA.em + BALA.raio * (NA_BALA.nx * fx + NA_BALA.ny * fy + NA_BALA.nz * fz)
  // Vê-se a calota que sai da boca e, pela alma, o resto dela lá dentro; o que fica fora da alma está atrás do lábio.
  const forma: Forma = {
    b: esfera.b,
    d(X, Y) {
      const fora = esfera.d(X, Y)
      if (fora > 0) return fora
      ver(X, Y)
      return Math.max(fora, Math.min(furo.d(X, Y), BOCA.em - aoComprido()))
    },
  }
  // A cinta dá a volta num plano torto, que não é o da boca.
  const cinta = rumo(q, 0.35, 0.8, 0.49)
  const nc = 1 / Math.hypot(...cinta)
  const brilho: Vetor = q.olhar === 1 ? [-0.418, 0.153, 0.895] : [-0.344, -0.267, 0.9]
  por(q, forma, (X, Y, s, p) => {
    ver(X, Y)
    const { nx, ny, nz } = NA_BALA
    const direta = nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]
    // Abaixo do lábio, dentro do cano, a luz não chega inteira.
    const fundo = passoSuave(BOCA.em, BOCA.em - 9, aoComprido())
    if (Math.abs((nx * cinta[0] + ny * cinta[1] + nz * cinta[2]) * nc) < BALA.cinta) {
      const f = (0.76 + 0.24 * passoSuave(-0.3, 1, direta)) * (1 - 0.25 * fundo)
      s[0] = ROXO_DA_CINTA[0] * f
      s[1] = ROXO_DA_CINTA[1] * f
      s[2] = ROXO_DA_CINTA[2] * f
      return
    }
    const noBrilho = nx * brilho[0] + ny * brilho[1] + nz * brilho[2]
    const t = 0.04 + 0.36 * passoSuave(-0.3, 1, direta) + 0.22 * passoSuave(0.9, 0.99, noBrilho) + batida(nx * 40, ny * 40 + nz * 20, p) * 0.4
    tingir(s, cores.ferro, t * (1 - 0.7 * fundo))
  }, { contorno: 0.3, semente })
}

// ---------- a peça ----------

/** Uma parte da peça e o ponto que diz a vez dela (`ao`, `a`, `z`): na 3/4, de longe para perto. */
interface Parte {
  readonly em: Vetor
  readonly pintar: () => void
}

function porOMorteiro(q: Praca, carregado: boolean, cores: Cores): void {
  porAPlataforma(q, cores)
  porOArco(q, cores, 67100)
  const partes: Parte[] = [
    { em: [PIVO.ao, 0, PIVO.z], pintar: () => porOCano(q, carregado, cores, 67200) },
    ...([-1, 1] as const).map((lado): Parte => ({ em: [PIVO.ao, lado * 39, 26], pintar: () => porOMancal(q, lado, cores, 67300 + (lado + 1) * 10) })),
  ]
  const distancia = ([ao, a, z]: Vetor): number => {
    const [, y, alto] = lugar(q, ao, a, z)
    return q.olhar * y + alto
  }
  partes.sort((x, y) => distancia(x.em) - distancia(y.em)).forEach((parte) => parte.pintar())
}

/**
 * As sombras no chão: o encosto da plataforma e ela mesma um nada deslocada. O cano e os mancais fazem sombra no assoalho
 * (pela projeção de cada peça); a deles no chão cairia toda debaixo da plataforma.
 */
function sombrasDoMorteiro(p: Planta, k: number): Sombra[] {
  const chao = poligono(octogono(PLATAFORMA.apotema).map(([ao, a]): Ponto => {
    const [x, y] = lugar(p, ao, a, 0)
    return [x, y]
  }))
  return [
    contato(naEscala(chao, k), 0.42),
    { forma: naEscala(deslocada(chao, SOMBRA_X * PLATAFORMA.alto, SOMBRA_Y * PLATAFORMA.alto), k), z: 0, suave: 2 * k, forca: 0.3 },
  ]
}

/** O morteiro vazio ou com a bala na boca. */
export function montarMorteiroCom(carregado: boolean): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const cores: Cores = {
      corpo: { tons: tonsDoMetal(c.m.corpo.rgb), brilho: 0.76, ferrugem: 0.34, fogo: { em: BOCA.em, alcance: 11, forca: 0.5 }, mossas: [[18, 0.9, 3.4], [-6, -2.2, 2.8]] },
      ferro: tonsDe(materialDaPeca('ferro').rgb),
      madeira: tonsDaMadeira(c.m.base.rgb),
      latao: tonsDe(materialDaPeca('latao').rgb, TINTA_DO_LATAO, 0.3),
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: 0 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porOMorteiro({ ...planta, k, pecas, olhar }, carregado, cores)
          return pecas
        },
        sombras: sombrasDoMorteiro(planta, k),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarMorteiroDeCerco: MontarMovel = montarMorteiroCom(false)
