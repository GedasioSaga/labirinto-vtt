/**
 * ROSTO GIGANTE EM RELEVO NO PISO, visto de cima (22/12/2026, item 16 do goal): uma laje redonda de três casas com uma máscara
 * lisa esculpida: testa larga, dois olhos fechados em losango, nariz fino, queixo pontudo, as dobras do capuz em volta e um
 * friso de losangos na beira. Fica no centro da sala, e dá para andar em cima.
 *
 * Como lê a 25% de zoom: um rosto claro num aro. Quem carrega a leitura são quatro formas grandes: a testa sem nada, a sombra
 * das sobrancelhas que desce pelo nariz num T, os dois losangos e a ponta do queixo. Boca e vincos são só acabamento.
 *
 * O relevo não é uma peça por cima da outra: cada ponto sabe a que distância está da beira da máscara, e o tom sai de para
 * onde a pedra ali olha. A luz é a da tela em qualquer giro (`luzNaCoisa`); quem gira é o rosto.
 *
 * As linhas do desenho moram todas aqui em cima, na medida de três casas, porque a versão acesa (`versoes/`) as risca com luz
 * em vez de esculpir.
 */
import type { Rgb } from '../../ruido'
import { emGrade } from '../../../carimbos/pintados/_chaoSujo'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { distanciaAoTraco, luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { limitar } from './apoioDosArcosDePedra'
import { porTom, tonsDaRuina } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'
import { corDaJunta, naMalha, pintarFace, porGrao, porMusgo, ruidosDaPedra, sombrear, TERRA, tomDoChanfro, VOLTA } from './apoioDasPlataformasRedondas'

/** A altura do relevo, em casas (`alturaDaSombra`). */
export const ALTURA_DO_ROSTO = 0.1
/** Meia pegada de três casas (px): as medidas abaixo são dela e crescem com a peça. */
export const MEIA_PEGADA = 84

// ---------- o desenho ----------

/** A beira da laje, os dois filetes do friso e onde o campo do rosto começa (raios). */
export const RAIO = 80.6
export const FILETE_DE_FORA = 76
export const FILETE_DE_DENTRO = 66.4
export const CAMPO = 62.4
/** O friso: quantos losangos, e o meio lado de cada um ao longo da volta e de dentro para fora. */
export const LOSANGOS = 28
export const MEIO_LOSANGO: Ponto = [7, 4]
export const MEIO_DO_FRISO = (FILETE_DE_FORA + FILETE_DE_DENTRO) / 2

/** Meio contorno da máscara, do alto da testa à ponta do queixo. */
const PERFIL: readonly Ponto[] = [[0, -59], [13, -58], [25, -53.5], [34, -45], [39.4, -33], [41, -19], [40, -5], [37, 8], [32, 21], [25.4, 33], [17.6, 44], [8.8, 52.6], [0, 58]]
/** Onde as dobras do capuz se separam, contadas da beira da máscara. */
export const DOBRAS: readonly [number, number] = [9.6, 20]

/** O olho: o meio dele, os meios lados do losango e quanto o canto de fora levanta. */
const OLHO: Ponto = [18.6, -8.4]
export const MEIO_OLHO: Ponto = [13.4, 6.6]
const LEVANTA = 0.1

/** A sobrancelha, do nariz para fora: um arco. */
const SOBRANCELHA = { de: 4, ate: 35, alto: -25.5, meio: 19.5, abre: 8 } as const
/** O nariz: onde começa e acaba, e a meia largura em cima e embaixo. */
const NARIZ = { de: -17, ate: 25, fino: 2.7, largo: 7 } as const
/** A linha que desce da sobrancelha pelo lado do nariz e fecha embaixo. */
export const LINHA_DO_NARIZ: readonly Ponto[] = [[35, -17], [30, -22], [24, -25], [18, -25.4], [11.6, -23.4], [6.4, -19], [3.4, -13], [4.4, 0], [7, 21.4], [5.4, 25.4], [0, 26.6]]
export const BOCA: readonly Ponto[] = [[0, 37.2], [6, 36.9], [11.6, 36.4]]
/** O vinco ao lado do nariz: curto e raso. Descendo até a boca, ele fazia uma cara triste. */
export const VINCO: readonly Ponto[] = [[10.6, 23], [13.8, 27.6], [15.4, 32.6]]

// ---------- a planta ----------

export interface PlantaDoRosto {
  /** Px por px da pegada de partida, de lado e de alto, e o menor dos dois. */
  readonly sx: number
  readonly sy: number
  readonly k: number
  /** De onde vem a luz no referencial do rosto, em comprimento 1. */
  readonly lx: number
  readonly ly: number
  /** A distância até a beira da máscara (negativa nela), medida na metade direita. */
  readonly mascara: Forma
  readonly sem: number
}

/** O perfil em curva: quatro pedaços entre um ponto e outro. */
function curvaDoPerfil(): Ponto[] {
  const n = PERFIL.length
  // Antes do primeiro ponto vem o espelho dele: o alto da testa fica redondo, e o queixo, em ponta.
  const no = (i: number): Ponto => (i < 0 ? [-PERFIL[1][0], PERFIL[1][1]] : i >= n ? PERFIL[n - 1] : PERFIL[i])
  const pontos: Ponto[] = []
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const t = j / 4
      const em = (e: 0 | 1): number => {
        const [a, b, c, d] = [no(i - 1)[e], no(i)[e], no(i + 1)[e], no(i + 2)[e]]
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      }
      pontos.push([em(0), em(1)])
    }
  }
  return [...pontos, PERFIL[n - 1]]
}

/** A distância até a beira da máscara numa malha: a conta inteira é feita uma vez, e só na metade direita. */
function medirMascara(): Forma {
  const curva = curvaDoPerfil()
  const larguraEm = (y: number): number => {
    for (let i = 1; i < curva.length; i += 1) {
      const [x0, y0] = curva[i - 1]
      const [x1, y1] = curva[i]
      if (y >= y0 && y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1)
    }
    return -1
  }
  return emGrade([-3, -MEIA_PEGADA, MEIA_PEGADA, MEIA_PEGADA], 1.5, (x, y) => {
    const d = distanciaAoTraco(Math.abs(x), y, curva)
    return Math.abs(x) < larguraEm(y) ? -d : d
  })
}

export function plantaDoRosto(c: ContextoDoMovel, sem: number): PlantaDoRosto {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const l = Math.hypot(lx, ly)
  const [sx, sy] = [c.hw / MEIA_PEGADA, c.hh / MEIA_PEGADA]
  return { sx, sy, k: Math.min(sx, sy), lx: lx / l, ly: ly / l, mascara: medirMascara(), sem }
}

/** O ponto no losango do olho: 1 na beira dele; `u` ao longo e `v` de través, com o canto levantado desfeito. */
export const NO_OLHO = { q: 0, u: 0, v: 0 }

export function medirOlho(a: number, y: number): void {
  NO_OLHO.u = a - OLHO[0]
  NO_OLHO.v = y - OLHO[1] + LEVANTA * NO_OLHO.u
  NO_OLHO.q = Math.abs(NO_OLHO.u) / MEIO_OLHO[0] + Math.abs(NO_OLHO.v) / MEIO_OLHO[1]
}

/** O ponto no losango do friso mais perto: 1 na beira dele; `u` ao longo da volta e `v` para fora. */
export const NO_FRISO = { q: 0, u: 0, v: 0 }

export function medirFriso(x: number, y: number, r: number): void {
  const volta = (Math.atan2(y, x) / VOLTA) * LOSANGOS + 0.5
  NO_FRISO.u = ((volta - Math.floor(volta) - 0.5) * VOLTA * r) / LOSANGOS
  NO_FRISO.v = r - MEIO_DO_FRISO
  NO_FRISO.q = Math.abs(NO_FRISO.u) / MEIO_LOSANGO[0] + Math.abs(NO_FRISO.v) / MEIO_LOSANGO[1]
}

// ---------- o relevo ----------

/** O que cada zona do relevo devolve: o tom, quanto há de vinco e de fio claro, e se ali é o metal. */
const SAI = { t: 0, vinco: 0, fio: 0, metal: false }

const TOM_DA_MASCARA = 0.62
const TOM_DO_CAPUZ = -0.26
const TOM_DO_FRISO = -0.62
/** A largura da quina da máscara, e até onde a pedra se curva dela para o plano (px). */
const QUINA = 2.6
const CURVA = 17
/** A sombra que a máscara faz no capuz (px). */
const SOMBRA_DA_MASCARA = 3.6

function noFriso(q: PlantaDoRosto, x: number, y: number, r: number, escala: number): void {
  const [ux, uy] = [x / r, y / r]
  const daLuz = ux * q.lx + uy * q.ly
  if (r > FILETE_DE_FORA || r < FILETE_DE_DENTRO) {
    // Um filete é meia cana: a metade que olha para a luz clareia, a outra escurece.
    const [de, ate] = r > FILETE_DE_FORA ? [FILETE_DE_FORA, RAIO] : [CAMPO, FILETE_DE_DENTRO]
    const p = ((r - de) / (ate - de)) * 2 - 1
    SAI.t = 0.42 + 0.85 * p * daLuz
    SAI.metal = true
  } else {
    medirFriso(x, y, r)
    const { q: no, u, v } = NO_FRISO
    if (no < 1) {
      // Cada losango é uma ponta de quatro faces.
      const [nu, nv] = [Math.sign(u) / MEIO_LOSANGO[0], Math.sign(v) / MEIO_LOSANGO[1]]
      const l = Math.hypot(nu, nv)
      SAI.t = 0.34 + 0.95 * ((-uy * nu + ux * nv) * q.lx + (ux * nu + uy * nv) * q.ly) / l
      SAI.fio = 0.5 * limitar(1 - Math.min(Math.abs(u) / MEIO_LOSANGO[0], Math.abs(v) / MEIO_LOSANGO[1]) * 7, 0, 1) * Math.max(0, SAI.t)
      SAI.metal = true
    } else {
      SAI.t = TOM_DO_FRISO
      // O filete do lado da luz faz sombra no fundo do friso.
      const doFilete = daLuz > 0 ? FILETE_DE_FORA - r : r - FILETE_DE_DENTRO
      SAI.t -= 0.5 * limitar(1 - doFilete / (0.8 + 3.2 * Math.abs(daLuz)), 0, 1)
    }
    SAI.vinco = 0.5 * traco(no < 1 ? 9 : (no - 1) * 3.2, 0.7, escala)
  }
  const naLinha = Math.min(Math.abs(r - FILETE_DE_FORA), Math.abs(r - FILETE_DE_DENTRO), Math.abs(r - CAMPO))
  SAI.vinco = Math.max(SAI.vinco, 0.78 * traco(naLinha, 0.55, escala))
}

/** As dobras do capuz: cada uma sobe do vinco de dentro e cai para o de fora. */
function noCapuz(q: PlantaDoRosto, x: number, y: number, d: number, nx: number, ny: number, treme: number, escala: number): void {
  const daLuz = nx * q.lx + ny * q.ly
  const longe = d + 1.4 * treme
  const [de, ate] = longe < DOBRAS[0] ? [0, DOBRAS[0]] : longe < DOBRAS[1] ? DOBRAS : [DOBRAS[1], DOBRAS[1] + 15]
  const p = limitar(((longe - de) / (ate - de)) * 2 - 1, -1, 1)
  SAI.t = TOM_DO_CAPUZ + 0.7 * p * daLuz - 0.5 * limitar(1 - (longe - de) / 4, 0, 1)
  const naLinha = Math.min(Math.abs(longe - DOBRAS[0]), Math.abs(longe - DOBRAS[1]))
  SAI.vinco = Math.max(0.8 * traco(d, 0.8, escala), 0.74 * traco(naLinha, 0.75, escala))
  // A máscara é mais alta: do lado contrário ao da luz, a sombra dela cai no capuz.
  const naSombra = q.mascara.d(Math.abs(x + q.lx * SOMBRA_DA_MASCARA), y + q.ly * SOMBRA_DA_MASCARA)
  SAI.t -= 0.62 * limitar(0.5 - naSombra * 0.7, 0, 1)
}

/** Quanto a sobrancelha está acima do ponto (px; negativo = o ponto está na testa), e se ela passa por ali. */
function daSobrancelha(a: number, y: number): number {
  const z = (a - SOBRANCELHA.meio) / (SOBRANCELHA.ate - SOBRANCELHA.meio)
  return y - (SOBRANCELHA.alto + SOBRANCELHA.abre * z * z)
}

function naMascara(q: PlantaDoRosto, x: number, y: number, d: number, nx: number, ny: number, escala: number): void {
  const a = Math.abs(x)
  const lado = x < 0 ? -1 : 1
  const daBeira = -d
  const daLuz = nx * q.lx + ny * q.ly
  // A máscara é um domo raso: a quina, a curva que vai perdendo a inclinação e o plano.
  const curva = limitar(1 - (daBeira - QUINA) / CURVA, 0, 1)
  let t = TOM_DA_MASCARA + 0.62 * curva * curva * daLuz
  let vinco = 0.8 * traco(daBeira, 0.8, escala)
  let fio = 0
  if (daBeira < QUINA) {
    const naQuina = limitar((QUINA - daBeira) * escala + 0.5, 0, 1)
    t += (tomDoChanfro(daLuz) - t) * naQuina
  } else if (daBeira < QUINA + 1) fio = Math.max(0.25, daLuz) * (QUINA + 1 - daBeira)

  // A cova do olho: a sombra que a sobrancelha deixa cair, e a quina dela que pega luz.
  if (a > SOBRANCELHA.de - 1.5 && a < SOBRANCELHA.ate + 2) {
    const abaixo = daSobrancelha(a, y)
    const nasPontas = limitar((SOBRANCELHA.ate + 2 - a) / 6, 0, 1) * limitar((a - SOBRANCELHA.de + 2.5) / 3, 0, 1)
    if (abaixo > 0 && abaixo < 12) {
      t -= 0.78 * nasPontas * (1 - abaixo / 12) ** 1.4
      vinco = Math.max(vinco, 0.5 * nasPontas * traco(abaixo - 0.4, 0.7, escala))
    } else if (abaixo <= 0 && abaixo > -2.4) t += 0.34 * nasPontas * limitar((2.4 + abaixo) * 0.8, 0, 1)
  }

  // O nariz: duas faces compridas, a da luz e a da sombra, com a sombra dele na face do lado de lá.
  if (y > NARIZ.de - 6 && y < NARIZ.ate + 7 && a < 17) {
    const meia = NARIZ.fino + (NARIZ.largo - NARIZ.fino) * limitar((y - NARIZ.de) / (NARIZ.ate - NARIZ.de), 0, 1) ** 1.25
    const some = limitar((y - NARIZ.de + 6) / 7, 0, 1)
    const longe = a - meia
    if (y < NARIZ.ate) {
      if (longe < 0) {
        const doLado = 0.42 + 0.95 * lado * q.lx
        const naBase = limitar((y - NARIZ.ate + 5) / 5, 0, 1)
        const face = doLado + (0.42 + 0.95 * q.ly - doLado) * naBase * 0.6
        t += (face - t) * some * limitar(0.5 + (a - 0.4) * escala, 0.35, 1)
        fio = Math.max(fio, 0.9 * some * limitar(1.1 - Math.abs(a - 0.5), 0, 1))
      } else {
        const naSombra = Math.max(0, -lado * q.lx)
        t -= some * (0.2 + 0.62 * naSombra) * limitar(1 - longe / (1.6 + 4.6 * naSombra), 0, 1)
      }
    } else if (a < NARIZ.largo + 1) t -= 0.7 * limitar(1 - (y - NARIZ.ate) / 5.4, 0, 1) * limitar((NARIZ.largo + 1 - a) / 2, 0, 1)
  }

  // O olho fechado: o losango é uma ponta de quatro faces, e o risco do meio é onde as pálpebras se encontram.
  medirOlho(a, y)
  if (NO_OLHO.q < 1.45) {
    const { q: no, u, v } = NO_OLHO
    if (no < 1) {
      const [nu, nv] = [(Math.sign(u) * lado) / MEIO_OLHO[0], Math.sign(v) / MEIO_OLHO[1]]
      t = 0.36 + (0.98 * (nu * q.lx + nv * q.ly)) / Math.hypot(nu, nv)
      vinco = Math.max(vinco, 0.86 * traco(v, 0.72, escala))
    } else {
      t -= 0.5 * limitar(1 - (no - 1) / 0.45, 0, 1)
      vinco = Math.max(vinco, 0.6 * traco((no - 1) * 5.9 - 0.4, 0.7, escala))
      if (Math.abs(u) < MEIO_OLHO[0] + 3.4) vinco = Math.max(vinco, 0.7 * traco(v, 0.55, escala))
    }
  }

  // A boca pequena, o lábio de baixo e o vinco que desce do nariz.
  if (y > 18 && y < 48 && a < 19) {
    vinco = Math.max(vinco, 0.82 * traco(distanciaAoTraco(a, y, BOCA), 0.8, escala), 0.4 * traco(distanciaAoTraco(a, y, VINCO), 0.6, escala))
    const doLabio = limitar(1 - a / 9, 0, 1)
    if (y > 37.6 && y < 42.4) t += 0.34 * limitar(doLabio * 3, 0, 1)
    else if (y >= 42.4 && y < 47) t -= 0.46 * limitar(doLabio * 2, 0, 1) * (1 - (y - 42.4) / 4.6)
  }
  SAI.t = t
  SAI.vinco = vinco
  SAI.fio = fio
  SAI.metal = true
}

// ---------- a pintura ----------

/** O canal mais claro que a pedra e o metal levam, no meio e na beira da laje, onde o motor ainda soma a luz do chanfro dele. */
const CANAL_DA_PEDRA = { meio: 233, beira: 186 } as const
const CANAL_DO_METAL = { meio: 220, beira: 172 } as const
/** O fio claro da quina: na pedra, luz; no metal, a cor dele polido. */
const LUZ_DO_FIO = 0.13

export interface Metal {
  readonly tons: TonsDaPedra
  readonly fio: Rgb
}

export interface ExtrasDoRosto {
  /** O metal da máscara e do friso; sem ele, é tudo pedra. */
  readonly metal?: Metal
  /** O pedaço que falta (negativo dentro), na medida de partida. */
  readonly falta?: Forma
  /** O que se risca por cima, na medida de partida. */
  readonly riscos?: readonly Risco[]
  readonly musgo?: number
}

/** A altura da pedra que se vê na beira do pedaço que falta (px). */
const FACE = 3.4

function texturaEsculpida(q: PlantaDoRosto, tons: TonsDaPedra, e: ExtrasDoRosto): Textura {
  const { sx, sy, k, mascara, sem } = q
  const { metal, falta, musgo = 0 } = e
  const riscos = e.riscos ?? []
  const junta = corDaJunta(tons)
  const doMetal: Rgb = metal === undefined ? junta : corDaJunta(metal.tons)
  const noDisco: Caixa = [-RAIO, -RAIO, RAIO, RAIO]
  const ruidos = ruidosDaPedra(noDisco, sem)
  const buraco = falta === undefined ? undefined : emGrade(noDisco, 1.25, (x, y) => falta.d(x, y))
  return (_u, _v, xx, yy, _p, s, escala) => {
    const daTela = escala * k
    const px = xx / sx
    const py = yy / sy
    porGrao(s, px, py, sem)
    const treme = ruidos.treme(px, py)
    let quebra = Infinity
    if (buraco !== undefined) {
      quebra = buraco.d(px, py)
      if (quebra < 6) quebra += 1.5 * treme + 1.6 * ruido(px * 0.45, py * 0.45 + sem)
      if (quebra < 0) {
        pintarLeito(s, q, buraco, tons, quebra, px, py)
        return
      }
    }
    // O tremido da mão, igual para a forma toda: a linha treme, o rosto não entorta.
    const x = px + 0.8 * treme
    const y = py - 0.8 * treme
    const r = Math.sqrt(x * x + y * y) || 1e-6
    SAI.vinco = 0
    SAI.fio = 0
    SAI.metal = false
    let noRosto = false
    if (r > CAMPO) noFriso(q, x, y, r, daTela)
    else {
      const a = Math.abs(x)
      const d = mascara.d(a, y)
      noRosto = d < 0
      // Para onde a pedra olha: no meio da máscara, que é plano, ninguém pergunta.
      let [nx, ny] = [0, 0]
      if (d > -QUINA - CURVA) {
        const gx = mascara.d(a + 2.4, y) - mascara.d(a - 2.4, y)
        const gy = mascara.d(a, y + 2.4) - mascara.d(a, y - 2.4)
        const l = Math.sqrt(gx * gx + gy * gy) || 1
        nx = (x < 0 ? -gx : gx) / l
        ny = gy / l
      }
      if (noRosto) naMascara(q, x, y, d, nx, ny, daTela)
      else noCapuz(q, x, y, d, nx, ny, treme, daTela)
    }
    const larga = ruidos.nuvem(px, py)
    const nuvem = larga + 0.5 * treme
    const deMetal = metal !== undefined && SAI.metal
    porTom(s, deMetal ? metal.tons : tons, SAI.t + (deMetal ? 0.24 : 0.36) * nuvem, 1)
    if (deMetal) {
      s[6] = 0
      tingir(s, metal.fio, 0.85 * SAI.fio)
      tingir(s, metal.fio, 0.7 * limitar((SAI.t - 0.86) * 3, 0, 1))
    } else s[3] += LUZ_DO_FIO * SAI.fio
    for (const risco of riscos) risco(px, py, s, daTela)
    tingir(s, deMetal ? doMetal : junta, SAI.vinco)
    if (musgo > 0 && !noRosto) porMusgo(s, px, py, limitar(2.4 * (musgo - 0.5 - 1.6 * larga) + 0.9 * SAI.vinco - 0.5 + 0.8 * treme, 0, 1))
    if (quebra < 3) {
      const nx = (buraco as Forma).d(px + 1.5, py) - (buraco as Forma).d(px - 1.5, py)
      const ny = (buraco as Forma).d(px, py + 1.5) - (buraco as Forma).d(px, py - 1.5)
      const l = Math.sqrt(nx * nx + ny * ny) || 1
      const naBeira = limitar((3 - quebra) * 0.6, 0, 1)
      s[3] += naBeira * (0.12 * tomDoChanfro(-(nx * q.lx + ny * q.ly) / l) + 0.5 * ruido(px * 0.4, py * 0.4 + sem))
    }
    const { meio, beira } = deMetal ? CANAL_DO_METAL : CANAL_DA_PEDRA
    segurar(s, beira + (meio - beira) * limitar((RAIO - r - 1.7) / 1.2, 0, 1))
  }
}

/** Segura a luz antes de o canal mais claro passar de `maximo`: solto, o filete aceso virava branco, e o ouro, amarelo berrante. */
function segurar(s: Float32Array, maximo: number): void {
  const maior = Math.max(s[0], s[1], s[2])
  const teto = (maximo - maior) / (maior + 22)
  if (s[3] > teto) s[3] = teto
}

/** O chão que aparece onde a pedra saiu: a face da quebra em cima, a sombra dela e a terra. */
function pintarLeito(s: Float32Array, q: PlantaDoRosto, falta: Forma, tons: TonsDaPedra, quebra: number, px: number, py: number): void {
  const nx = falta.d(px + 1.5, py) - falta.d(px - 1.5, py)
  const ny = falta.d(px, py + 1.5) - falta.d(px, py - 1.5)
  const l = Math.sqrt(nx * nx + ny * ny) || 1
  const paraLuz = (nx * q.lx + ny * q.ly) / l
  for (let i = 0; i < 3; i += 1) s[i] = TERRA[i]
  s[3] = 0.3 * ruido(px * 0.1 + 4, py * 0.1) + 0.24 * ruido(px * 0.6, py * 0.6 + 7)
  s[6] = 0
  porMusgo(s, px, py, limitar(2.6 * (ruido(px * 0.09 + 8, py * 0.09) - 0.08), 0, 1))
  const cai = 1 + quebra / (2 + 5 * Math.max(0, paraLuz))
  if (cai > 0) sombrear(s, 0.5 * cai)
  // A face da quebra só se vê onde a pedra está para o alto da tela.
  if (-quebra < FACE * Math.max(0, paraLuz)) pintarFace(s, tons, 0.4, -paraLuz, 0.9)
}

// ---------- a peça ----------

/** A laje redonda, com o pedaço que falta comido da beira dela. */
export function formaDoRosto({ sx, sy, k, sem }: PlantaDoRosto, falta?: Forma): Forma {
  return {
    b: [-RAIO * sx, -RAIO * sy, RAIO * sx, RAIO * sy],
    d(x, y) {
      const [px, py] = [x / sx, y / sy]
      const d = Math.sqrt(px * px + py * py) - RAIO
      if (d < -12) return d * k
      const roida = 0.8 * (0.5 + ruido(px * 0.14 + sem, py * 0.14))
      if (falta !== undefined && falta.d(px, py) < 0) return (d + 4.5 + 9 * ruido(px * 0.11 + 6, py * 0.11)) * k
      return (d + roida) * k
    },
  }
}

export function levantarRosto(c: ContextoDoMovel, cena: Cena, q: PlantaDoRosto, e: ExtrasDoRosto = {}): void {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const forma = naMalha(formaDoRosto(q, e.falta))
  cena.sombras.push(contato(forma, 0.26), { forma, z: ALTURA_DO_ROSTO * c.g })
  cena.partes.push(c.peca(forma, c.m.pedra, { tabua: 0, bisel: 1.5, contorno: 0.15, semente: 1 + (q.sem % 997), textura: texturaEsculpida(q, tonsDaRuina(c.m.pedra), e) }))
}

export const montarRostoEmRelevo: MontarMovel = (c, cena) => levantarRosto(c, cena, plantaDoRosto(c, 120))
