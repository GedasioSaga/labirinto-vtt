/**
 * TORREÃO COM CANHÃO (14/12/2026, as peças de torre militar em ruína). Uma torre redonda de pedra azulada em fiadas: o pé
 * aberto em talude, com uma seteira de luz âmbar; a cornija sobre mísulas; e doze merlões em volta do caminho de ronda.
 * No meio, sobre um tambor de frestas escuras, a calota de oito gomos pintados de vinho, com um cano grosso que sai por
 * uma fenda e passa entre dois merlões.
 *
 * VERSÕES: `cupulaVinho` (a primeira, aqui) e `ameias`, o topo aberto com um canhão pequeno em prato giratório
 * (`versoes/torreaoComCanhaoVersoes.ts`). As duas saem de `montarTorreao`, que recebe o que vai no alto. MATERIAIS:
 * `pedra` (a torre inteira) e `cupula` (um tecido usado como cor de pintura: a calota ou, nas ameias, a carreta e o prato
 * do canhão). O ferro é sempre ferro.
 *
 * SÓ O CANHÃO GIRA com o objeto: a torre é redonda e igual dos quatro lados, e a seteira fica sempre do lado de quem olha.
 *
 * ESCALA: o desenho é feito em 280 x 280 (5 x 5 casas) e acompanha o menor lado, centrado.
 *
 * AS DUAS VISTAS saem da mesma conta (`domoBlindado.ts` e `montarNasDuasVistas`): na 3/4 a torre sobe quase duas casas e
 * meia. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import { ESCURO_DA_FORJA, modulo, naEscala, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { disco, doDomoNaTela, paredeRedonda, porATampa, porOCasco, porOsParafusos, por, tonsDaPintura, trechoDaLuva, type Bancada, type CanoDoDomo, type Domo, type Mossa, type Rumo } from './domoBlindado'
import { capsula, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { tonsDaMuralha, type TonsDaMuralha } from './parapeitoComAmeias'
import { acharPedra, limitar, luzDaQuina, mancha, MEIA_JUNTA, PEDRA, pintarPedra, pisoDaCor, tingir, type TomDaPedra } from './pedraDeMuralha'
import { deslocada } from './pipaDeitada'
import { montarNasDuasVistas, naTela, sombraDaCorrente, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 280
/** Os raios: o pé do talude, o corpo, o parapeito e a beira de dentro dele. */
export const RAIO = { pe: 136, corpo: 118.6, parapeito: 123.2, ronda: 107.5 } as const
/** As alturas: onde o talude acaba, o pé da cornija, o piso do alto, o peitoril dos vãos e o alto dos merlões. */
export const ALTO = { talude: 34, cornija: 95, piso: 106, peitoril: 116, merlao: 134 } as const
/** Quanto o talude abre a cada px que desce. */
const ABRE = (RAIO.pe - RAIO.corpo) / ALTO.talude
const ALTURA_DA_FIADA = 14.6
const PASSO_DA_FIADA = 27
/** A luz que `luzDaQuina` tira no fundo da junta. */
const LUZ_DA_JUNTA = -0.3
/** Os merlões: quantos, a meia largura e a altura da laje de capa. */
const MERLOES = 12
const MEIO_MERLAO = 17.2
const CAPA = 4.6
const ABA_DA_CAPA = 1.1
/** A seteira: o rumo dela na tela (embaixo à esquerda), de que altura a que altura e a meia largura, ao longo da parede. */
const SETEIRA = { rumo: (122 * Math.PI) / 180, de: 8, ate: 47, meia: 4.95 } as const
/** Até onde (px ao longo da parede) a luz dela tinge a pedra. */
const ALCANCE_DA_SETEIRA = 30
const AMBAR_CLARO: Rgb = [0xf0, 0xc6, 0x86]
const AMBAR: Rgb = [0xcd, 0x8c, 0x52]
/** A pedra da ombreira, acesa por dentro. */
const AMBAR_NA_PEDRA: Rgb = [0x96, 0x62, 0x44]
/** O limo do pé da torre. */
const LIMO: Rgb = [0x4f, 0x59, 0x50]
/** As mísulas da cornija: o passo entre elas (rad), e a que caiu. */
const PASSO_DAS_MISULAS = 0.2
const MISULA_QUE_CAIU = 4

const VOLTA = Math.PI * 2

// ---------- a cantaria ----------

/** A falta de luz em que a pedra está a meio caminho do escuro dela, até onde ela vai nele e quanto ainda escurece. */
const FALTA_DO_MEIO = 0.3
const NO_ESCURO = 0.72
const SOBRA_DA_FALTA = 0.1
/** O risco fundo entre duas pedras (0 a 1), que a `cantaria` deixa para `porPedra`: ele se lê até na pedra em sombra. */
const JUNTA = new Float64Array(1)

/**
 * Põe uma peça de pedra. A sombra puxa para o escuro da pedra em vez de só tirar luz: com menos luz na mesma cor, a
 * ardósia saturava e virava azul-marinho, longe da muralha vizinha. Ela nunca chega ao fundo, para as pedras do lado
 * escuro não se fundirem numa mancha só.
 */
function porPedra(b: Bancada, forma: Forma, tons: TonsDaMuralha, pintura: Pintura, o: Parameters<typeof por>[3]): void {
  por(b, forma, (X, Y, s, p) => {
    JUNTA[0] = 0
    pintura(X, Y, s, p)
    if (s[3] < 0) {
      const fundo = 1 - Math.exp(s[3] / FALTA_DO_MEIO)
      tingir(s, tons.escuro, NO_ESCURO * fundo)
      s[3] = -SOBRA_DA_FALTA * fundo
    }
    if (JUNTA[0] > 0) {
      tingir(s, tons.escuro, 0.6 * JUNTA[0])
      s[3] -= (0.06 + 0.7 * Math.max(0, s[3])) * JUNTA[0]
    }
  }, o)
}

/** Daqui para dentro (px) a pedra já não sente a junta: a `luzDaQuina` acaba antes, e a conta nem começa. */
const FIM_DA_QUINA = MEIA_JUNTA + 2.2

/** A beira de uma pedra, a `dentro` px dela: devolve a luz da quina e guarda o risco da junta (`forca` de 0 a 1). */
function riscar(dentro: number, ganho: number, forca = 1): number {
  if (dentro > FIM_DA_QUINA) return 0
  const luz = luzDaQuina(dentro, ganho) * forca
  if (dentro >= MEIA_JUNTA) return luz
  if (luz / LUZ_DA_JUNTA > JUNTA[0]) JUNTA[0] = luz / LUZ_DA_JUNTA
  return 0
}

/**
 * A pedra aparelhada de uma face de pé: `a` ao longo da fiada (para a direita na tela) e `z` para cima. Cada fiada tem as
 * suas juntas, cada pedra o seu tom, a quina da esquerda e a de cima acesas. `deFrente` (0 a 1) = quanto a parede olha
 * para quem vê ali: as juntas de pé somem onde ela foge. Soma em `s` a cor e a luz.
 */
function cantaria(s: Float32Array, tom: TomDaPedra, a: number, z: number, passo: number, sal: number, deFrente = 1): void {
  const zw = z + ruido(a * 0.045 + 3.1, sal * 0.7) * 2.2
  const fiada = Math.floor(zw / ALTURA_DA_FIADA)
  const daBase = zw - fiada * ALTURA_DA_FIADA
  const aw = a + ruido(z * 0.15 + fiada * 5.3, a * 0.02) * 1.5
  acharPedra(aw, passo * (0.86 + 0.34 * hash(fiada + 40, 2, sal)), sal + fiada)
  pintarPedra(s, tom, mancha(a, z * 1.15 + fiada * 37, sal) * 0.95)
  s[3] += (hash(PEDRA[2], fiada + 40, sal) - 0.5) * 0.18
  s[3] += riscar(PEDRA[0], 0.11, deFrente) + riscar(PEDRA[1], -0.07, deFrente) + riscar(daBase, -0.09) + riscar(ALTURA_DA_FIADA - daBase, 0.13)
}

/** A luz de uma parede redonda de frente, por `t` (-1 na beira esquerda, 1 na direita): acesa no terço da esquerda. */
function luzDaParede(t: number): number {
  const acesa = (t + 0.48) / 0.4
  return 0.3 * Math.exp(-acesa * acesa) - 0.13 * t - 0.1 * passoSuave(0.15, 0.7, t) + 0.09 * passoSuave(0.82, 0.97, t) - 0.04
}

/** O ponto da parede de fora da torre, no rumo `rumo` e à altura `z`, na tela. */
function naParede(rumo: number, z: number, olhar: Olhar): Ponto {
  const r = z < ALTO.talude ? RAIO.pe - ABRE * z : RAIO.corpo
  return [Math.cos(rumo) * r, Math.sin(rumo) * r - olhar * z]
}

/** Quanto o rumo `rumo` está longe da seteira, em px ao longo da parede. */
function atrasDaSeteira(rumo: number): number {
  let d = rumo - SETEIRA.rumo
  d -= Math.round(d / VOLTA) * VOLTA
  return d * RAIO.corpo
}

/** O corpo da torre: de cima, só o talude em volta; na 3/4, a parede inteira. */
function pinturaDoCorpo(olhar: Olhar, tons: TonsDaMuralha): Pintura {
  const q = 1 - ABRE * ABRE
  return (X, Y, s, p) => {
    let y = Y
    let z: number
    if (olhar === 0) z = limitar((RAIO.pe - modulo(X, Y)) / ABRE, 0, ALTO.talude)
    else {
      const meia = RAIO.corpo * RAIO.corpo - X * X
      y = meia > 0 ? Math.sqrt(meia) : 0
      z = y - Y
      if (z < ALTO.talude || meia <= 0) {
        const h = Y + ABRE * RAIO.pe
        z = limitar((Math.sqrt(Math.max(0, h * h - q * (X * X + Y * Y - RAIO.pe * RAIO.pe))) - h) / q, 0, ALTO.talude)
        y = Y + z
      }
    }
    const r = Math.max(1, modulo(X, y))
    const rumo = Math.atan2(y, X)
    const a = -rumo * RAIO.corpo
    cantaria(s, tons.face, a, z, PASSO_DA_FIADA, 11, olhar === 0 ? 1 : passoSuave(0.1, 0.42, y / r))
    let luz = olhar === 1 ? luzDaParede(X / RAIO.corpo) : -0.02 - 0.21 * ((X / r) * 0.79 + (y / r) * 0.61)
    // O talude pega mais céu que a parede; o pé dele, encostado no chão, menos.
    if (z < ALTO.talude) luz += 0.07 * passoSuave(0, 9, z) - 0.15 * (1 - passoSuave(0, 9, z))
    luz -= (0.13 - 0.07 * (X / RAIO.corpo)) * passoSuave(ALTO.cornija - 24, ALTO.cornija - 5, z)
    // A água que desce da cornija: riscos largos, tortos e poucos.
    if (olhar === 1) {
      const agua = ruido(a * 0.085 + p.su, z * 0.011 + 2.3) * 1.15
      if (agua > 0.16) luz -= Math.min(0.14, (agua - 0.16) * 0.7) * passoSuave(0, 40, z)
    }
    s[3] += luz
    if (z < 30) tingir(s, LIMO, 0.3 * (1 - passoSuave(4, 30, z)) * passoSuave(0, 0.3, ruido(a * 0.05 + p.sv, z * 0.07 + p.su) + 0.12))
    // A luz da seteira nas pedras em volta dela.
    const da = atrasDaSeteira(rumo)
    if (da > ALCANCE_DA_SETEIRA || da < -ALCANCE_DA_SETEIRA) return
    const dz = z < SETEIRA.de ? SETEIRA.de - z : z > SETEIRA.ate ? z - SETEIRA.ate : 0
    const perto = Math.exp(-(da * da + dz * dz) / 210)
    if (perto > 0.02) {
      tingir(s, AMBAR, 0.34 * perto)
      s[3] += 0.1 * perto
    }
  }
}

/** A silhueta do corpo na 3/4: o disco do pé, o talude que fecha até a parede e a parede. */
function formaDoCorpo(olhar: Olhar): Forma {
  if (olhar === 0) return disco(0, 0, RAIO.pe)
  // A tangente entre o círculo do pé e o do alto do talude, e a parede reta que sobe dali.
  const ny = -ABRE
  const nx = Math.sqrt(1 - ny * ny)
  const teto = ALTO.cornija + 4
  return {
    b: [-RAIO.pe, -teto, RAIO.pe, RAIO.pe],
    d(x, y) {
      const r = modulo(x, y)
      if (y > ny * r) return r - RAIO.pe
      const deLado = x < 0 ? -x : x
      const noTalude = deLado * nx + y * ny - RAIO.pe
      const naParede = deLado - RAIO.corpo
      return noTalude < naParede ? noTalude : naParede
    },
  }
}

// ---------- a seteira ----------

/** O ponto da tela no quadro da seteira, achado por `QuadroDaSeteira.achar`: px para cima desde o pé, px de través. */
const NA_SETEIRA = new Float64Array(2)

/** O quadro da seteira na tela: reto de uma ponta à outra, com o pé e o alto no rumo das fiadas. */
interface QuadroDaSeteira {
  readonly comprido: number
  /** O quadro com tantos px de meia largura e de sobra embaixo e em cima. */
  forma(meia: number, embaixo: number, emCima: number): Forma
  achar(X: number, Y: number): void
}

/**
 * Do ponto da parede em que a seteira começa ao ponto em que ela acaba, em linha reta. A parede dobra no alto do talude, e
 * a fenda que dobrava junto com ela parecia uma vela torta.
 */
function quadroDaSeteira(olhar: Olhar): QuadroDaSeteira {
  const [ax, ay] = naParede(SETEIRA.rumo, SETEIRA.de, olhar)
  const [bx, by] = naParede(SETEIRA.rumo, olhar === 1 ? SETEIRA.ate : ALTO.talude, olhar)
  const comprido = modulo(bx - ax, by - ay)
  const [ux, uy] = [(bx - ax) / comprido, (by - ay) / comprido]
  const [tx, ty] = [-Math.sin(SETEIRA.rumo), Math.cos(SETEIRA.rumo)]
  const det = ux * ty - uy * tx
  return {
    comprido,
    forma(meia, embaixo, emCima) {
      const canto = (lado: number, ao: number): Ponto => [ax + ux * ao + tx * lado * meia, ay + uy * ao + ty * lado * meia]
      return poligono([canto(1, -embaixo), canto(1, comprido + emCima), canto(-1, comprido + emCima), canto(-1, -embaixo)])
    },
    achar(X, Y) {
      const [x, y] = [X - ax, Y - ay]
      NA_SETEIRA[0] = (x * ty - y * tx) / det
      NA_SETEIRA[1] = (y * ux - x * uy) / det
    },
  }
}

/** As juntas da guarnição, em fração da altura: o peitoril, as pedras de cada ombreira (desencontradas) e a verga. */
const JUNTAS_DA_ESQUERDA: readonly number[] = [0, 0.34, 0.7, 1]
const JUNTAS_DA_DIREITA: readonly number[] = [0, 0.52, 1]
/** A largura da guarnição (px ao longo da parede). */
const GUARNICAO = 4.4

/** A seteira acesa no pé da torre: a guarnição de pedra mais clara, o rasgo escuro e a luz lá dentro. */
function porASeteira(b: Bancada, olhar: Olhar, tons: TonsDaMuralha): void {
  const quadro = quadroDaSeteira(olhar)
  const { comprido } = quadro
  porPedra(b, quadro.forma(SETEIRA.meia + GUARNICAO, 5, olhar === 1 ? 5.5 : 0), tons, (X, Y, s, p) => {
    quadro.achar(X, Y)
    const [ao, a] = NA_SETEIRA
    pintarPedra(s, tons.faceDaCapa, mancha(X + p.su, Y * 1.3, 5))
    tingir(s, AMBAR, 0.1 + 0.2 * passoSuave(GUARNICAO, 0, Math.abs(a) - SETEIRA.meia))
    s[3] += 0.07 + ruido(X * 0.3, Y * 0.3 + p.su) * 0.12
    for (const junta of a > 0 ? JUNTAS_DA_ESQUERDA : JUNTAS_DA_DIREITA) {
      const daJunta = ao - junta * comprido
      s[3] += daJunta < 0 ? riscar(-daJunta, 0.12) : riscar(daJunta, -0.07)
    }
  }, { bisel: 1.3, contorno: 0.34, semente: 63050, projeta: { dist: 1.6, forca: 0.32, suave: 1 } })
  por(b, quadro.forma(SETEIRA.meia, 0, 0), (_X, _Y, s) => {
    s[0] = tons.escuro[0]
    s[1] = tons.escuro[1]
    s[2] = tons.escuro[2]
  }, { contorno: 0.2, semente: 63051 })
  por(b, quadro.forma(SETEIRA.meia - 1.05, -1.2, -1.2), (X, Y, s) => {
    quadro.achar(X, Y)
    const [ao, a] = NA_SETEIRA
    // Mais clara abaixo do meio: lá dentro há um lampião. À esquerda, a ombreira que se vê por dentro.
    const longe = limitar(modulo((a + 1.2) / 4.6, (ao - comprido * 0.4) / (comprido * 0.62)), 0, 1)
    const ombreira = 0.62 * passoSuave(1.1, 2.3, a)
    for (let i = 0; i < 3; i += 1) {
      const luz = AMBAR_CLARO[i] + (AMBAR[i] - AMBAR_CLARO[i]) * longe
      s[i] = luz + (AMBAR_NA_PEDRA[i] - luz) * ombreira
    }
    s[4] = 1
  }, { contorno: 0, semente: 63052 })
}

/** O clarão da seteira no chão, encostado no pé: forte junto da pedra e some em meia casa. */
const CLARAO = { alcance: 30, largura: 26, alfa: 0.36 } as const

function porOClarao(b: Bancada): void {
  const cos = Math.cos(SETEIRA.rumo)
  const sen = Math.sin(SETEIRA.rumo)
  const [x, y] = [cos * RAIO.pe, sen * RAIO.pe]
  por(b, elipseGirada(x, y, CLARAO.alcance, CLARAO.largura, SETEIRA.rumo), (X, Y, s) => {
    const paraFora = ((X - x) * cos + (Y - y) * sen) / CLARAO.alcance
    const deLado = ((Y - y) * cos - (X - x) * sen) / CLARAO.largura
    const perto = 1 - Math.min(1, modulo(paraFora, deLado))
    for (let i = 0; i < 3; i += 1) s[i] = AMBAR[i]
    s[5] = CLARAO.alfa * perto * perto
  }, { contorno: 0, semente: 63053 })
}

// ---------- a cornija e as mísulas (3/4) ----------

/** As mísulas: os blocos que seguram a cornija, na meia-volta que se vê. Uma caiu. */
function porAsMisulas(b: Bancada, tons: TonsDaMuralha): void {
  const n = Math.floor(1.42 / PASSO_DAS_MISULAS)
  for (let i = -n; i <= n; i += 1) {
    if (i === MISULA_QUE_CAIU) continue
    const rumo = Math.PI / 2 - i * PASSO_DAS_MISULAS + (hash(i + 20, 1, 631) - 0.5) * 0.02
    const meia = (5 + hash(i + 20, 2, 631) * 0.9) / RAIO.corpo
    const ponto = (da: number, r: number, z: number): Ponto => [Math.cos(rumo + da) * r, Math.sin(rumo + da) * r - z]
    const alto = ALTO.cornija + 1.5
    const desce = 20 + hash(i + 20, 3, 631) * 2.5
    const forma = poligono([ponto(meia, RAIO.parapeito, alto), ponto(meia, RAIO.parapeito - 0.6, alto - desce * 0.42), ponto(meia, RAIO.corpo, alto - desce), ponto(-meia, RAIO.corpo, alto - desce), ponto(-meia, RAIO.parapeito - 0.6, alto - desce * 0.42), ponto(-meia, RAIO.parapeito, alto)])
    const t = Math.cos(rumo)
    porPedra(b, forma, tons, (X, Y, s, p) => {
      pintarPedra(s, tons.faceDaCapa, mancha(X * 1.4 + p.su, Y * 1.4, i + 50))
      // No alto, a sombra da cornija; embaixo o bloco volta para a parede.
      s[3] += luzDaParede(t) + 0.06 - 0.16 * passoSuave(forma.b[1] + 10, forma.b[1] + 3, Y) - 0.12 * passoSuave(forma.b[3] - 7, forma.b[3] - 1, Y)
    }, { bisel: 1.3, contorno: 0.32, semente: 63100 + i, projeta: { dist: 3.2, forca: 0.24 - 0.14 * t, suave: 1.4 } })
  }
}

/** A parede do parapeito por fora (3/4): a cornija, que é uma fiada saliente, e a fiada de cima dela. */
function porOParapeito(b: Bancada, tons: TonsDaMuralha): void {
  const cordao = ALTO.cornija + 7.5
  porPedra(b, paredeRedonda(0, -ALTO.peitoril, -ALTO.cornija, RAIO.parapeito), tons, (X, Y, s) => {
    const y = Math.sqrt(Math.max(0, RAIO.parapeito * RAIO.parapeito - X * X))
    const z = y - Y
    const a = -Math.atan2(y, X) * RAIO.parapeito
    const naCornija = z < cordao
    cantaria(s, naCornija ? tons.faceDaCapa : tons.face, a, naCornija ? 3 + ((z - ALTO.cornija) * (ALTURA_DA_FIADA - 4)) / 7.5 : z - cordao + 1.2, naCornija ? 40 : 30, naCornija ? 71 : 72)
    let luz = luzDaParede(X / RAIO.parapeito) + 0.03
    if (naCornija) luz += 0.05 + 0.12 * passoSuave(cordao - 2.4, cordao - 0.8, z)
    else luz -= 0.2 * (1 - passoSuave(cordao, cordao + 2.6, z))
    s[3] += luz
  }, { contorno: 0.3, semente: 63200, projeta: { dist: 7, forca: 0.34, suave: 3 } })
}

// ---------- o alto ----------

/** O peitoril, o anel dos vãos: mais baixo e mais escuro que a capa dos merlões, com uma emenda por vão. */
function porOPeitoril(b: Bancada, olhar: Olhar, tons: TonsDaMuralha): void {
  const cy = -olhar * ALTO.peitoril
  const [meio, meia] = [(RAIO.parapeito + RAIO.ronda) / 2, (RAIO.parapeito - RAIO.ronda) / 2]
  const aro: Forma = { b: [-RAIO.parapeito, cy - RAIO.parapeito, RAIO.parapeito, cy + RAIO.parapeito], d: (x, y) => Math.abs(modulo(x, y - cy) - meio) - meia }
  porPedra(b, aro, tons, (X, Y, s, p) => {
    const y = Y - cy
    const a = -Math.atan2(y, X) * RAIO.parapeito
    pintarPedra(s, tons.peitoril, mancha(X + p.su, y, 23))
    acharPedra(a + ruido(a * 0.11, 4.4) * 1.5, 31, 57)
    s[3] += -0.05 + riscar(PEDRA[0], 0.09) + riscar(PEDRA[1], -0.07) - 0.06 * ((X * 0.79 + y * 0.61) / RAIO.parapeito)
  }, { bisel: 1.3, contorno: 0.3, semente: 63210 })
}

/** Os anéis de lajes do piso (o raio de fora de cada um) e o passo das juntas. */
const ANEIS_DO_PISO: readonly number[] = [36, 60, 84, 112]
const PASSO_DAS_LAJES = 29

/** O piso do alto: lajes em anéis, com as juntas desencontradas, e a parede de dentro do parapeito na 3/4. */
function porOPiso(b: Bancada, olhar: Olhar, tons: TonsDaMuralha): void {
  const cy = -olhar * ALTO.piso
  if (olhar === 1) {
    // Só a meia-volta do norte aparece: a outra está de costas.
    const boca = disco(0, -ALTO.peitoril, RAIO.ronda)
    porPedra(b, { b: [boca.b[0], boca.b[1], boca.b[2], cy + 1], d: boca.d }, tons, (X, Y, s) => {
      const y = -Math.sqrt(Math.max(0, RAIO.ronda * RAIO.ronda - X * X))
      cantaria(s, tons.face, Math.atan2(y, X) * RAIO.ronda, y - Y - ALTO.piso + 2, 30, 81)
      s[3] -= 0.1 + (0.08 * X) / RAIO.ronda
    }, { contorno: 0, semente: 63220 })
  }
  // O que se vê do piso pela boca do parapeito: os dois discos têm o mesmo raio, e manda o centro mais longe.
  const meioDosDois = -(ALTO.piso + ALTO.peitoril) / 2
  const pelaBoca: Forma = {
    b: [-RAIO.ronda, cy - RAIO.ronda, RAIO.ronda, -ALTO.peitoril + RAIO.ronda],
    d: (x, y) => modulo(x, y + (y > meioDosDois ? ALTO.peitoril : ALTO.piso)) - RAIO.ronda,
  }
  porPedra(b, olhar === 1 ? pelaBoca : disco(0, cy, RAIO.ronda), tons, (X, Y, s, p) => {
    const y = Y - cy
    const r = modulo(X, y) + ruido(X * 0.06, y * 0.06) * 2
    let i = 0
    while (i < ANEIS_DO_PISO.length - 1 && r > ANEIS_DO_PISO[i]) i += 1
    const deDentro = i === 0 ? 0 : ANEIS_DO_PISO[i - 1]
    const meio = (deDentro + ANEIS_DO_PISO[i]) / 2
    const a = Math.atan2(y, X) * meio
    pintarPedra(s, tons.peitoril, mancha(X + p.su, y + p.sv, 31 + i) * 1.1)
    // As lajes de cada anel cabem inteiras na volta: a última acaba onde a primeira começa.
    const n = Math.max(3, Math.round((VOLTA * meio) / PASSO_DAS_LAJES))
    const passo = (VOLTA * meio) / n
    const u = (a + Math.PI * meio) / passo + 0.31 * i
    const j = Math.round(u)
    const lugar = (k: number): number => k + (hash(((k % n) + n) % n, i, 633) - 0.5) * 0.5
    const daJunta = (u - lugar(j)) * passo
    const qual = daJunta >= 0 ? j : j - 1
    const outra = daJunta >= 0 ? (lugar(j + 1) - u) * passo : (u - lugar(j - 1)) * passo
    const [deTras, daFrente] = daJunta >= 0 ? [daJunta, outra] : [outra, -daJunta]
    // As quinas das lajes olham para os lados da tela: a luz de cada uma pelo rumo dela.
    const deTraves = (X * -0.61 + y * 0.79) / Math.max(r, 1)
    const paraFora = -(X * 0.79 + y * 0.61) / Math.max(r, 1)
    let luz = (hash(((qual % n) + n) % n, i + 9, 634) - 0.5) * 0.15 - 0.03
    luz += riscar(deTras, 0.1 * deTraves) + riscar(daFrente, -0.1 * deTraves)
    if (i > 0) luz += riscar(r - deDentro, -0.1 * paraFora)
    if (i < ANEIS_DO_PISO.length - 1) luz += riscar(ANEIS_DO_PISO[i] - r, 0.1 * paraFora)
    // O encosto do parapeito.
    luz -= 0.16 * passoSuave(RAIO.ronda - 9, RAIO.ronda, r)
    s[3] += luz
  }, { contorno: 0, recesso: olhar === 0 ? { k: 5, forca: 0.3 } : undefined, semente: 63221 })
}

// ---------- os merlões ----------

/** Um merlão: o rumo do meio dele na tela, a meia largura e as lascas que faltam no alto ([para fora, de través, raio]). */
interface Merlao {
  readonly cos: number
  readonly sen: number
  readonly meia: number
  readonly sal: number
  readonly lascas: readonly (readonly [number, number, number])[]
}

/** As lascas, pelo número do merlão. */
const LASCAS: Readonly<Record<number, Merlao['lascas']>> = {
  2: [[121, -17, 9.5], [124, -9, 5]],
  5: [[108, 16, 7]],
  9: [[123, 12, 8], [119, 18, 7.5]],
}

function merloes(): Merlao[] {
  return Array.from({ length: MERLOES }, (_, i) => {
    // Meio passo fora dos quatro rumos: o cano passa sempre por um vão.
    const rumo = ((i + 0.5) * VOLTA) / MERLOES + (hash(i, 1, 641) - 0.5) * 0.018
    return { cos: Math.cos(rumo), sen: Math.sin(rumo), meia: MEIO_MERLAO * (0.97 + 0.08 * hash(i, 2, 641)), sal: 300 + i * 7, lascas: LASCAS[i] ?? [] }
  })
}

/** A planta do merlão, com a aba da capa; `lascado` tira dela as lascas. */
function plantaDoMerlao(m: Merlao, aba: number, lascado: boolean): Forma {
  const r0 = RAIO.ronda + 0.4 - aba
  const r1 = RAIO.parapeito - 0.5 + aba
  const meia = m.meia + aba
  const cantos = [[r0 - 4, -meia], [r0 - 4, meia], [r1, -meia], [r1, meia], [r1, 0]].map(([u, v]): Ponto => [u * m.cos - v * m.sen, u * m.sen + v * m.cos])
  return {
    b: [Math.min(...cantos.map((c) => c[0])) - 1, Math.min(...cantos.map((c) => c[1])) - 1, Math.max(...cantos.map((c) => c[0])) + 1, Math.max(...cantos.map((c) => c[1])) + 1],
    d(x, y) {
      const u = x * m.cos + y * m.sen
      if (u < 0) return RAIO.ronda
      const v = y * m.cos - x * m.sen
      const r = modulo(x, y)
      let d = Math.max(r - r1, r0 - r, (v < 0 ? -v : v) - meia)
      if (lascado && d < 2) for (const [lu, lv, raio] of m.lascas) d = Math.max(d, raio + ruido(x * 0.24 + m.sal, y * 0.24) * 5 - modulo(u - lu, v - lv))
      return d
    },
  }
}

/** O menor passo (px) da busca na forma erguida: longe da beira ela anda de uma vez a folga que a planta garante. */
const PASSO_DA_ERGUIDA = 0.3

/** A planta erguida da altura `z0` à `z1`, na 3/4: tudo o que ela cobre da tela. */
function erguida(planta: Forma, z0: number, z1: number): Forma {
  const [x0, y0, x1, y1] = planta.b
  return {
    b: [x0, y0 - z1, x1, y1 - z0],
    d(X, Y) {
      let menor = Infinity
      for (let z = z0; ; ) {
        const d = planta.d(X, Y + z)
        if (d < menor) menor = d
        if (menor < -2 || z >= z1) return menor
        z = Math.min(z1, z + Math.max(PASSO_DA_ERGUIDA, Math.abs(d)))
      }
    },
  }
}

/** A altura em que o olhar que passa por (X, Y) entra na planta erguida, descendo de `z1` a `z0`. */
function alturaDaEntrada(planta: Forma, X: number, Y: number, z0: number, z1: number): number {
  let z = z1
  while (z > z0) {
    const d = planta.d(X, Y + z)
    if (d <= 0.02) return z
    z -= Math.max(PASSO_DA_ERGUIDA * 0.5, d)
  }
  return z0
}

function porOMerlao(b: Bancada, olhar: Olhar, m: Merlao, tons: TonsDaMuralha, semente: number): void {
  const planta = plantaDoMerlao(m, 0, false)
  const { peitoril, merlao } = ALTO
  if (olhar === 1) {
    porPedra(b, erguida(planta, peitoril, merlao), tons, (X, Y, s) => {
      const z = alturaDaEntrada(planta, X, Y, peitoril, merlao)
      const y = Y + z
      const u = X * m.cos + y * m.sen
      const v = y * m.cos - X * m.sen
      const r = Math.max(1, modulo(X, y))
      const deFora = RAIO.parapeito - 0.5 - r
      const deDentro = r - RAIO.ronda - 0.4
      const deLado = m.meia - Math.abs(v)
      // A face em que o olhar entrou e para onde ela olha.
      const noLado = deLado < deFora && deLado < deDentro
      const sinal = noLado ? (v < 0 ? -1 : 1) : deFora < deDentro ? 1 : -1
      const nx = noLado ? -m.sen * sinal : (X / r) * sinal
      const ny = noLado ? m.cos * sinal : (y / r) * sinal
      const naCapa = z > merlao - CAPA
      pintarPedra(s, naCapa ? tons.faceDaCapa : tons.face, mancha(noLado ? u : v, z * 1.2, m.sal) * 0.95)
      let luz = -0.33 * (nx * 0.79 + ny * 0.61) + 0.03 + (0.1 * (z - peitoril)) / (merlao - peitoril)
      luz -= 0.16 * (1 - passoSuave(peitoril, peitoril + 3, z))
      if (!naCapa) luz -= 0.2 * passoSuave(merlao - CAPA - 3, merlao - CAPA, z)
      // Uma junta de pé, fora do meio.
      if (!noLado) luz += riscar(Math.abs(v - (hash(m.sal, 5, 642) - 0.5) * m.meia), 0.04)
      s[3] += luz
    }, { contorno: 0.28, semente })
  }
  const deCima = (z: number, forma: Forma): Forma => (olhar === 0 ? forma : deslocada(forma, 0, -z))
  if (m.lascas.length > 0) {
    // Onde a capa quebrou aparece a pedra fresca, um degrau abaixo.
    porPedra(b, deCima(merlao - CAPA, planta), tons, (X, Y, s, p) => {
      pintarPedra(s, tons.fratura, mancha(X * 1.9 + p.su, Y * 1.9, m.sal) * 0.8)
      s[3] += ruido(X * 0.34 + m.sal, Y * 0.34) * 0.34 - 0.05
    }, { bisel: 1.2, contorno: 0.28, semente: semente + 1 })
  }
  const [mx, my] = [m.cos * 115, m.sen * 115 - olhar * merlao]
  const corte = (hash(m.sal, 11, 643) - 0.5) * m.meia * 1.1
  const racha = hash(m.sal, 12, 643) < 0.3
  porPedra(b, deCima(merlao, plantaDoMerlao(m, ABA_DA_CAPA, true)), tons, (X, Y, s, p) => {
    const y = Y + olhar * merlao
    const v = y * m.cos - X * m.sen
    pintarPedra(s, tons.capa, mancha(X + p.su, y, m.sal + 3) * 1.05 + 0.06)
    // A laje é um nada abaulada: o lado da luz mais claro, o outro mais escuro.
    let luz = 0.07 + (hash(m.sal, 2, 644) - 0.5) * 0.09 - (0.055 * (X - mx) + 0.045 * (Y - my)) / 15
    const torto = ruido(X * 0.12 + m.sal, y * 0.12) * (racha ? 7 : 1.6)
    const daJunta = Math.abs(v - corte + torto)
    luz += racha ? -0.24 * Math.max(0, 1 - daJunta / 0.9) : riscar(daJunta, (v > corte ? 1 : -1) * -0.12 * Math.sign(m.cos * 0.61 - m.sen * 0.79 || 1))
    s[3] += luz
  }, { bisel: 2, contorno: 0.3, semente: semente + 2, projeta: { dist: 8, forca: 0.34, suave: 2.4 } })
}

// ---------- a torre ----------

export interface TonsDoTorreao {
  readonly pedra: TonsDaMuralha
  readonly pintura: EscalaDeTons
  readonly ferro: EscalaDeTons
}

/** O que vai no alto da torre: as peças dele, já na tela, de baixo para cima, e a sombra que ele põe no chão. */
export interface AltoDaTorre {
  pecas(b: Bancada, rumo: Rumo, tons: TonsDoTorreao): void
  /** O cano que passa por cima do parapeito, se houver. */
  cano?(rumo: Rumo): Sombra
}

/** A torre de pedra inteira, do pé aos merlões; o alto é posto depois dela. */
function porATorre(b: Bancada, olhar: Olhar, tons: TonsDaMuralha): void {
  porOClarao(b)
  porPedra(b, formaDoCorpo(olhar), tons, pinturaDoCorpo(olhar, tons), { bisel: olhar === 0 ? 1.6 : 0, contorno: 0.3, semente: 63000 })
  porASeteira(b, olhar, tons)
  if (olhar === 1) {
    porAsMisulas(b, tons)
    porOParapeito(b, tons)
  }
  porOPeitoril(b, olhar, tons)
  porOPiso(b, olhar, tons)
  // Do norte para o sul: o merlão de perto passa na frente do de longe.
  const emFila = merloes().sort((p, q) => p.sen - q.sen)
  emFila.forEach((m, i) => porOMerlao(b, olhar, m, tons, 63300 + i * 4))
}

/** A esta distância da coroa a sombra dela já acabou. */
const FOLGA_DA_COROA = 12

/** A sombra no chão: o encosto do pé, o corpo comprido e os dentes dos merlões na ponta. */
function sombrasDaTorre(k: number): Sombra[] {
  const pe = disco(0, 0, RAIO.pe)
  const [sx, sy] = [SOMBRA_X * ALTO.peitoril, SOMBRA_Y * ALTO.peitoril]
  const ate = ALTO.merlao * 1.12
  const passo = VOLTA / MERLOES
  const coroa: Forma = {
    b: [-RAIO.parapeito, -RAIO.parapeito, RAIO.parapeito, RAIO.parapeito],
    d(x, y) {
      const r = modulo(x, y)
      if (r > RAIO.parapeito + FOLGA_DA_COROA || r < RAIO.ronda - FOLGA_DA_COROA) return FOLGA_DA_COROA
      const t = Math.atan2(y, x) / passo - 0.5
      return Math.max(r - RAIO.parapeito, RAIO.ronda - r, Math.abs(t - Math.round(t)) * passo * r - MEIO_MERLAO)
    },
  }
  return [
    { ...contato(naEscala(pe, k), 0.42) },
    { forma: naEscala(deslocada(pe, 3.4, 2.7), k), z: 0, suave: 3 * k, forca: 0.34 },
    { forma: naEscala(capsula(0, 0, sx, sy, RAIO.parapeito), k), z: 0, suave: 4 * k, forca: 0.3 },
    { forma: naEscala(deslocada(coroa, SOMBRA_X * ate, SOMBRA_Y * ate), k), z: 0, suave: 3 * k, forca: 0.3 },
  ]
}

/** A tinta da torre é mais funda que a da torreta: a calota é quase duas vezes maior, e clara ela tomava a cena. */
const FUNDURA_DA_TINTA = 0.85

/** O escuro da cena, entre o da pedra e o do ferro: só o da pedra deixava sombra azul na chapa vinho. */
const escuroDaCena = (pedra: Rgb): Rgb => pisoDaCor([0, 1, 2].map((i) => pedra[i] * 0.55 + ESCURO_DA_FORJA[i] * 0.45) as unknown as Rgb)

/** A torre com o que for pedido no alto. */
export function montarTorreao(alto: AltoDaTorre): MontarMovel {
  return (c: ContextoDoMovel, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const tons: TonsDoTorreao = { pedra: tonsDaMuralha(c.m.pedra), pintura: tonsDaPintura(c.m.cupula.rgb, FUNDURA_DA_TINTA), ferro: tonsDe(materialDaPeca('ferro').rgb) }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const rumoEm = (olhar: Olhar): Rumo => ({ olhar, cx: 0, cy: 0, ux, uy })
      const doCano = alto.cano?.(rumoEm(0))
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          const b: Bancada = { k, pecas }
          porATorre(b, olhar, tons.pedra)
          alto.pecas(b, rumoEm(olhar), tons)
          return pecas
        },
        sombras: [...sombrasDaTorre(k), ...(doCano === undefined ? [] : [{ ...doCano, forma: naEscala(doCano.forma, k), suave: (doCano.suave ?? 2) * k }])],
        corDoPiso: escuroDaCena(tons.pedra.escuro),
      }
    })
  }
}

// ---------- a cúpula vinho ----------

/** O tambor em que a calota assenta: o raio, quanto sobe do piso e as frestas. */
const TAMBOR = { raio: 83, alto: 15, frestas: 0.36 } as const
const BASE_DA_CALOTA = ALTO.piso + TAMBOR.alto
const CALOTA = { raio: 78.4, alto: 44 } as const
const FENDA = { de: 36, soleira: 66, meia: 19, zFundo: BASE_DA_CALOTA + 4, zSoleira: BASE_DA_CALOTA + 8 } as const
/** O cano: 1,8 casa de comprido por 0,4 de grossura. */
const COMPRIMENTO_DO_CANO = 100.8
const CANO: CanoDoDomo = {
  de: FENDA.de,
  a: 0,
  z: BASE_DA_CALOTA + 20,
  luvas: [
    { de: 0, ate: 7, raio: 14.6 },
    { de: 7, ate: 42, raio: 12.8 },
    { de: 42, ate: COMPRIMENTO_DO_CANO - 11, raio: 11.2 },
    { de: COMPRIMENTO_DO_CANO - 11.5, ate: COMPRIMENTO_DO_CANO, raio: 13.8 },
  ],
  alma: 8.6,
  boca: 2.9,
}
const RAIO_DA_TAMPA = 11
const MOSSAS: readonly Mossa[] = [[-44, -22, 5.5], [-37, 44, 4.2], [-30, 49, 2.6], [12, -54, 3.6]]

const cupulaVinho: AltoDaTorre = {
  pecas(b, rumo, { pedra, pintura, ferro }) {
    const d: Domo = { ...rumo, base: BASE_DA_CALOTA, raio: CALOTA.raio, alto: CALOTA.alto, fenda: FENDA }
    const { olhar } = rumo
    const [x, deBaixo] = doDomoNaTela(d, 0, 0, ALTO.piso)
    const [, deCima] = doDomoNaTela(d, 0, 0, BASE_DA_CALOTA)
    if (olhar === 1) {
      // A parede do tambor, com as frestas escuras debaixo da calota.
      porPedra(b, paredeRedonda(x, deCima, deBaixo, TAMBOR.raio), pedra, (X, Y, s) => {
        const y = Math.sqrt(Math.max(0, TAMBOR.raio * TAMBOR.raio - X * X))
        const z = y - Y - ALTO.piso
        cantaria(s, pedra.faceDaCapa, -Math.atan2(y, X) * TAMBOR.raio, z + 0.4, 25, 91)
        s[3] += luzDaParede(X / TAMBOR.raio) + 0.02 - 0.18 * (1 - passoSuave(0, 4, z))
      }, { contorno: 0.3, semente: 63400, projeta: { dist: 11, forca: 0.34, suave: 4 } })
      for (let i = -3; i <= 3; i += 1) {
        const meio = Math.PI / 2 - i * TAMBOR.frestas + (hash(i + 9, 1, 651) - 0.5) * 0.03
        const meia = 3.9 / TAMBOR.raio
        const canto = (da: number, z: number): Ponto => [Math.cos(meio + da) * TAMBOR.raio, Math.sin(meio + da) * TAMBOR.raio - ALTO.piso - z]
        por(b, poligono([canto(meia, 3.4), canto(meia, 11.4), canto(-meia, 11.4), canto(-meia, 3.4)]), (_X, _Y, s) => {
          for (let j = 0; j < 3; j += 1) s[j] = pedra.escuro[j]
        }, { contorno: 0.1, recesso: { k: 2, forca: 0.3 }, semente: 63410 + i })
      }
    }
    // O alto do tambor: a tira de pedra em volta da calota.
    porPedra(b, disco(x, deCima, TAMBOR.raio), pedra, (X, Y, s, p) => {
      pintarPedra(s, pedra.capa, mancha(X + p.su, Y, 93))
      const y = Y - deCima
      acharPedra(Math.atan2(y, X) * TAMBOR.raio, 22, 95)
      s[3] += 0.02 - 0.12 * ((X * 0.79 + y * 0.61) / TAMBOR.raio) + riscar(PEDRA[0], 0.06) + riscar(PEDRA[1], -0.05)
    }, { bisel: 1.3, contorno: 0.3, semente: 63420, projeta: olhar === 0 ? { dist: 11, forca: 0.34, suave: 4 } : undefined })
    porOCasco(b, d, { tons: pintura, gomos: 8, semente: 63500, mossas: MOSSAS, tampa: RAIO_DA_TAMPA, sombra: { dist: 4, forca: 0.3 }, brilho: 0.62 }, ferro, [CANO])
    porOsParafusos(b, d, ferro, 63680)
    porATampa(b, d, RAIO_DA_TAMPA, ferro, 63700)
  },
  cano: (rumo) => sombraDaCorrente([trechoDaLuva(rumo, CANO, { de: 40, ate: COMPRIMENTO_DO_CANO, raio: 12 })], CANO.z, 3, 0.3),
}

export const montarTorreaoComCanhao: MontarMovel = montarTorreao(cupulaVinho)
