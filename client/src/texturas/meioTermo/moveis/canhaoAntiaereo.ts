/**
 * CANHÃO ANTIAÉREO (14/12/2026, as peças de torre militar em ruína). O reparo de canos finos que aponta para o céu: o PRATO
 * giratório de 1,6 casa, com a coroa dentada de ferro na borda (faltam alguns dentes); no meio dele o MANCAL e o BERÇO em U
 * de chapa pintada, com o eixo dos munhões no alto; presos no eixo, dois (ou quatro) CANOS finos em paralelo, cada um com a
 * caixa da culatra, a camisa, o cano e o QUEBRA-CHAMAS em funil na boca, e o PENTE de balas de latão curvado em cima da
 * caixa. Dos dois lados, um ASSENTO de ferro para cada atirador; na frente do assento do lado `a` positivo, o VOLANTE de
 * girar, inclinado para quem senta; no alto, entre os canos, a MIRA de anel com a cruz.
 *
 * VERSÕES: `duplo` (a primeira, aqui) e `quadruplo` (`versoes/canhaoAntiaereoVersoes.ts`). As duas saem de
 * `montarAntiaereoCom`, que recebe onde ficam os canos e os assentos. MATERIAIS: `canos` (os canos, as caixas, os funis e a
 * mira) e `base` (o prato, o mancal e o berço: um tecido usado como cor de pintura). A coroa, o eixo, os assentos e o
 * volante são sempre de ferro; os pentes, de latão.
 *
 * ESCALA: o desenho é feito em 112 x 112 (2 x 2 casas) e acompanha o menor lado, centrado. Os canos sobem 50 graus: de
 * cima eles encurtam, e a boca de cada funil aparece como o furo escuro com o aro claro.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`); cada parte entra na ordem da
 * distância a quem vê, para valer nos quatro giros. A peça lê `c.giro` e `c.vista`. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, sujar, tingir, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { disco, paredeRedonda, por, tonsDaPintura } from './domoBlindado'
import { barra, elipse, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import {
  aparece, argola, bola, escalar, lugar, noEspaco, novoEixo, porAFace, porAFrente, porOFuro, porOParafuso, porOTampo, porOTorneado, projetada, rumo, silhuetaDoCorpo,
  sombraDoCorpo, sombraDoEixo, tonsDoMetal, type DeAte, type Eixo, type Gomo, type Metal, type PinturaDaChapa, type Planta, type Praca, type Vetor,
} from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 112
/** O prato: o raio até a ponta dos dentes, o do pé deles, o da chapa pintada, quantos dentes, meia largura de um e a altura. */
const PRATO = { raio: 44.8, pe: 42.9, chapa: 39.4, dentes: 62, meioDente: 1.15, alto: 7.5 } as const
/** O mancal em que o berço gira, em cima do prato. */
const MANCAL = { raio: 10.5, alto: 6 } as const
/** O fundo do U: a viga de través debaixo das caixas. */
const VIGA = { ao: [-19, 5] as DeAte, z: [13.5, 18.5] as DeAte }
/** A espessura de cada lado do U e o perfil dele (`ao`, `z`), em volta do eixo dos munhões: um trapézio de alto chato. */
const BOCHECHA = 3.5
const PERFIL_DA_BOCHECHA: readonly Ponto[] = [[-19, 18.5], [5, 18.5], [1.5, 42.5], [-15.5, 42.5]]
/** O eixo dos munhões (onde os canos giram para subir): na planta e a altura. */
const PIVO = { ao: -7, z: 37 } as const
const ELEVA = (50 * Math.PI) / 180
const [CE, SE] = [Math.cos(ELEVA), Math.sin(ELEVA)]
/** A caixa da culatra, ao comprido do cano a contar do eixo: de onde a onde, meia largura e meia altura. */
const CAIXA = { de: -16, ate: 8, meia: 4.6, alto: 4.8 } as const
/** O cano, a contar do eixo: a gola da caixa, a camisa, o anel, o cano fino, o anel do funil e o funil, que abre. */
const CANO: readonly Gomo[] = [
  { de: 7.5, ate: 10.5, r0: 4.4, r1: 4.4, anel: true },
  { de: 10, ate: 30, r0: 3.6, r1: 3.4, costura: 0.5 },
  { de: 29.5, ate: 32.5, r0: 4, r1: 4, anel: true },
  { de: 32, ate: 76, r0: 2.4, r1: 2.2 },
  { de: 75.5, ate: 78.5, r0: 3.3, r1: 3.3, anel: true },
  { de: 78, ate: 90, r0: 3, r1: 5.6 },
]
/** A boca do funil: onde ela fica e o raio do furo. */
const BOCA = { em: 90, alma: 4 } as const
/**
 * O pente em cima da caixa: quatro balas de latão empilhadas numa curva que vai para trás, presas pelo fundo numa lâmina de
 * ferro. Onde fica o fundo de cada bala (ao comprido do cano e para cima dele), de baixo para cima.
 */
const BALAS: readonly Ponto[] = [[-9.3, 6.3], [-9.8, 9.6], [-11, 12.9], [-12.8, 16.2]]
/** Uma bala, a partir do fundo: o aro, o estojo e a ponta, mais escura. */
const BALA: readonly Gomo[] = [
  { de: 0, ate: 0.9, r0: 1.75, r1: 1.75, anel: true },
  { de: 0.7, ate: 7, r0: 1.55, r1: 1.5 },
  { de: 6.8, ate: 10, r0: 1.45, r1: 0.45, tom: -0.14 },
]
const RAIO_DA_BALA = 1.75
/** Os assentos: de onde a onde ao comprido, meia largura, a altura do tampo e a grossura dele. */
const ASSENTO = { ao: [-25, -13] as DeAte, meia: 5, z: 21.5, grosso: 1.6, pe: -18.5 } as const
/** O volante: o centro (ao comprido e a altura), o raio e o fio do aro. Ele fica de frente para quem senta. */
const VOLANTE = { ao: -8.5, z: 28.5, raio: 5.4, fio: 0.95 } as const
/** A mira: a quantos px do eixo ao comprido, quanto acima dos canos, o raio do anel e o fio. */
const MIRA = { em: 27, sobe: 13.5, raio: 6.4, fio: 0.8 } as const

/** Onde ficam os canos (de través) e os assentos. */
export interface VersaoDoAntiaereo {
  readonly canos: readonly number[]
  readonly deLado: number
}
export const DUPLO: VersaoDoAntiaereo = { canos: [-6.2, 6.2], deLado: 33 }
export const QUADRUPLO: VersaoDoAntiaereo = { canos: [-19, -6.2, 6.2, 19], deLado: 36 }

// ---------- as cores ----------

const FERRO_GASTO: Rgb = [0x3d, 0x3a, 0x40]
const OLEO: Rgb = [0x2c, 0x29, 0x2a]

interface Cores {
  readonly cano: Metal
  readonly tinta: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly latao: EscalaDeTons
}

/** Um número de 0 a 1 que só depende de `i`: quais dentes da coroa quebraram. */
function sorteio(i: number): number {
  const h = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return h - Math.floor(h)
}

// ---------- a chapa de pé ----------

/** As pinturas das chapas: a do berço (a tinta que gasta e enferruja) e a do ferro. */
function chapaPintada(cores: Cores): PinturaDaChapa {
  return (ao, a, z, luz, s, p) => {
    tingir(s, cores.tinta, luz * 0.96 + batida(ao * 1.3, (z + a) * 1.3, p))
    sujar(s, FERRO_GASTO, 0.5 * passoSuave(0.32, 0.62, ruido(ao * 0.11 + p.su, (z + a) * 0.13 + p.sv)))
    sujar(s, FERRUGEM, 0.5 * escorrido(ao * 1.4 + a, 48 - z, 0.32, p))
  }
}
function chapaDeFerro(cores: Cores): PinturaDaChapa {
  return (ao, a, z, luz, s, p) => {
    tingir(s, cores.ferro, luz * 0.92 + batida(ao * 1.5, (z + a) * 1.5, p))
    sujar(s, FERRUGEM, 0.45 * escorrido(ao * 1.5 + a, 48 - z, 0.3, p))
  }
}

/**
 * Um corpo de chapa reto: o perfil (`ao`, `z`, sem reentrância) levado de través entre `a0` e `a1`. `quina` é o contorno
 * entre uma face e a vizinha (o de fora é sempre o da silhueta).
 */
function porOPrisma(q: Praca, perfil: readonly Ponto[], [a0, a1]: DeAte, tons: EscalaDeTons, pintura: PinturaDaChapa, semente: number, cai: number, quina = 0.3): void {
  const n = perfil.length
  const meio = perfil.reduce<Ponto>(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0])
  const dentro: Vetor = [meio[0], (a0 + a1) / 2, meio[1]]
  const noLado = (a: number): Vetor[] => perfil.map(([ao, z]): Vetor => [ao, a, z])
  por(q, silhuetaDoCorpo(q, [...noLado(a0), ...noLado(a1)]), (_X, _Y, s) => tingir(s, tons, 0.08), { contorno: 0.34, semente, projeta: projetada(cai, 0.34, 1.6) })
  const beiras = perfil.map((de, i): Vetor[] => {
    const para = perfil[(i + 1) % n]
    return [[de[0], a0, de[1]], [para[0], a0, para[1]], [para[0], a1, para[1]], [de[0], a1, de[1]]]
  })
  ;[noLado(a0), noLado(a1), ...beiras].forEach((face, i) => porAFace(q, face, dentro, pintura, { bisel: 0.7, contorno: quina, semente: semente + 1 + i }))
}

// ---------- o pente ----------

/**
 * O pente de um cano: a lâmina de ferro que prende o fundo das balas e as quatro balas. A lâmina, atrás dos fundos, vai
 * antes quando a boca olha para quem vê; as balas de cima vão depois das de baixo quando o alto do pente olha para quem vê.
 */
function porOPente(q: Praca, a: number, cores: Cores, semente: number): void {
  const visto: Vetor = [0, q.olhar, 1]
  const noMundo = (s: number, u: number): Vetor => {
    const [ao, z] = noPerfil(s, u)
    return lugar(q, ao, a, z)
  }
  const lamina = (): void => {
    const fundos = BALAS.map(([s, u]) => noMundo(s - 0.6, u))
    const naTelaDela = fundos.map((p) => aparece(q.olhar, p))
    const forma = naTelaDela.slice(1).reduce<Forma>((f, [x, y], i) => uniao(f, barra(naTelaDela[i][0], naTelaDela[i][1], x, y, 1.05)), bola(q.olhar, fundos[0], 1.05))
    por(q, forma, (X, Y, s, p) => tingir(s, cores.ferro, 0.16 + batida(X * 2, Y * 2, p) * 0.5), { contorno: 0.3, semente })
  }
  const latao: Metal = { tons: cores.latao, brilho: 0.95, ferrugem: 0.04 }
  const balas = BALAS.map(([s, u], i) => (): void => {
    porOTorneado(q, novoEixo(q.olhar, noMundo(s, u), rumo(q, CE, 0, SE)), BALA, latao, semente + 2 + i * 3, { altura: 3, forca: 0.3 })
  })
  if (escalar(rumo(q, -SE, 0, CE), visto) < 0) balas.reverse()
  const fila = escalar(rumo(q, CE, 0, SE), visto) > 0 ? [lamina, ...balas] : [...balas, lamina]
  fila.forEach((pintar) => pintar())
}

// ---------- o prato ----------

/** A coroa dentada vista de cima (ou deitada na 3/4), com o centro em (`cx`, `cy`). */
function coroaDentada(cx: number, cy: number): Forma {
  const passo = (Math.PI * 2) / PRATO.dentes
  return {
    b: [cx - PRATO.raio, cy - PRATO.raio, cx + PRATO.raio, cy + PRATO.raio],
    d(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const r = modulo(dx, dy)
      const corpo = r - PRATO.pe
      if (r < PRATO.pe - 3) return corpo
      const angulo = Math.atan2(dy, dx)
      const i = Math.round(angulo / passo)
      if (sorteio(((i % PRATO.dentes) + PRATO.dentes) % PRATO.dentes) < 0.09) return corpo
      return Math.min(corpo, Math.max(r - PRATO.raio, Math.abs(angulo - i * passo) * r - PRATO.meioDente))
    },
  }
}

/** O prato: na 3/4 a parede da coroa com os sulcos dos dentes; a coroa deitada; a chapa pintada e os parafusos dela. */
function porOPrato(q: Praca, cores: Cores, v: VersaoDoAntiaereo): void {
  const sobe = q.olhar * PRATO.alto
  const passo = (Math.PI * 2) / PRATO.dentes
  if (q.olhar === 1) {
    por(q, paredeRedonda(0, -sobe, 0, PRATO.raio), (X, Y, s, p) => {
      const de = Math.sqrt(Math.max(0, PRATO.raio * PRATO.raio - X * X))
      const z = de - Y
      const angulo = Math.atan2(de, X)
      const i = Math.round(angulo / passo)
      const vao = sorteio(i) < 0.09 ? 1 : passoSuave(PRATO.meioDente - 0.5, PRATO.meioDente + 0.4, Math.abs(angulo - i * passo) * PRATO.raio)
      let t = 0.1 + 0.12 * passoSuave(PRATO.raio * 0.4, -PRATO.raio * 0.8, X) + 0.08 * passoSuave(PRATO.alto - 2, PRATO.alto, z) - 0.05 * passoSuave(2, 0, z)
      t -= 0.07 * vao
      tingir(s, cores.ferro, t + batida(X, z * 2, p) * 0.6)
      sujar(s, FERRUGEM, 0.45 * escorrido(X * 1.3, z, 0.4, p))
    }, { contorno: 0.3, semente: 66001 })
  }
  por(q, coroaDentada(0, -sobe), (X, Y, s, p) => {
    const [x, y] = [X, Y + sobe]
    const r = modulo(x, y)
    const rumoDaLuz = -(x * 0.79 + y * 0.61) / Math.max(r, 1)
    tingir(s, cores.ferro, 0.2 + 0.12 * rumoDaLuz * passoSuave(PRATO.pe - 3, PRATO.raio, r) + batida(x * 1.4, y * 1.4, p) * 0.7)
    sujar(s, FERRUGEM, 0.4 * escorrido(Math.atan2(y, x) * 70, r * 2.5, 0.3, p))
  }, { bisel: 0.8, contorno: 0.3, semente: 66002 })
  // Onde as botas pisam e o óleo do mancal: os pés dos dois assentos, na planta.
  const pes = [-1, 1].map((lado) => lugar(q, ASSENTO.pe, lado * v.deLado, 0))
  por(q, disco(0, -sobe, PRATO.chapa), (X, Y, s, p) => {
    const [x, y] = [X, Y + sobe]
    const r = modulo(x, y)
    const rumoDaLuz = -(x * 0.79 + y * 0.61) / Math.max(r, 1)
    let t = 0.24 + 0.05 * rumoDaLuz * (r / PRATO.chapa) + batida(x * 1.1, y * 1.1, p) * 0.9
    t -= 0.09 * passoSuave(PRATO.chapa - 3.2, PRATO.chapa, r)
    tingir(s, cores.tinta, t)
    const pisado = Math.max(...pes.map(([px, py]) => passoSuave(15, 4, modulo(x - px, y - py))))
    const gasto = passoSuave(0.18, 0.5, ruido(x * 0.085 + p.su, y * 0.085 + p.sv) + 0.3 * passoSuave(24, 37, r) + 0.45 * pisado - 0.22)
    sujar(s, FERRO_GASTO, 0.6 * gasto)
    sujar(s, OLEO, 0.42 * passoSuave(MANCAL.raio + 8, MANCAL.raio + 1, r + ruido(x * 0.2 + p.sv, y * 0.2 + p.su) * 3))
    sujar(s, FERRUGEM, 0.45 * escorrido(x * 1.2, y * 1.2, 0.35 * passoSuave(28, 38, r), p))
  }, { bisel: 0.6, contorno: 0.26, semente: 66003 })
  // Os parafusos do mancal, fora de compasso, e um que caiu.
  ;[0.35, 1.55, 2.7, 4.05, 5.2].forEach((angulo, i) => {
    if (i === 3) return
    const r = MANCAL.raio + 4.2
    porOParafuso(q, [Math.cos(angulo) * r, Math.sin(angulo) * r, PRATO.alto], [0, 0, 1], 1.5, cores.ferro, 66010 + i)
  })
}

/** O mancal: o anel baixo de ferro em que o berço gira, em cima do prato. */
function porOMancal(q: Praca, cores: Cores): void {
  const e = novoEixo(q.olhar, lugar(q, 0, 0, PRATO.alto - 0.5), [0, 0, 1])
  porOTorneado(q, e, [{ de: 0, ate: MANCAL.alto + 0.5, r0: MANCAL.raio, r1: MANCAL.raio - 1, anel: true }], { tons: cores.ferro, brilho: 0.7, ferrugem: 0.4 }, 66020, { altura: 3, forca: 0.32 })
}

// ---------- o berço ----------

/** A meia largura de dentro do U e a de fora dele. */
function larguraDoBerco(v: VersaoDoAntiaereo): { readonly meia: number; readonly fora: number } {
  const meia = Math.max(...v.canos.map(Math.abs)) + CAIXA.meia + 1
  return { meia, fora: meia + BOCHECHA }
}

/** O fundo do U. */
function porAViga(q: Praca, fora: number, cores: Cores): void {
  const [de, ate] = VIGA.ao
  const [z0, z1] = VIGA.z
  porOPrisma(q, [[de, z0], [ate, z0], [ate, z1], [de, z1]], [-fora, fora], cores.tinta, chapaPintada(cores), 66030, 3)
}

/** Um lado do U, com dois parafusos na face de fora. */
function porABochecha(q: Praca, lado: 1 | -1, meia: number, fora: number, cores: Cores, semente: number): void {
  porOPrisma(q, PERFIL_DA_BOCHECHA, lado > 0 ? [meia, fora] : [-fora, -meia], cores.tinta, chapaPintada(cores), semente, 5, 0.18)
  for (const [ao, z] of [[-14.5, 24], [1.2, 23]] as const) porOParafuso(q, [ao, lado * fora, z], [0, lado, 0], 1.4, cores.ferro, semente + 12)
}

/** O eixo dos munhões, de um lado do U ao outro (o que se vê dele é entre as caixas). */
function porOEixo(q: Praca, fora: number, cores: Cores): void {
  const e = novoEixo(q.olhar, lugar(q, PIVO.ao, -fora - 1, PIVO.z), rumo(q, 0, 1, 0))
  porOTorneado(q, e, [{ de: 0, ate: 2 * fora + 2, r0: 2.6, r1: 2.6 }], { tons: cores.ferro, brilho: 0.8, ferrugem: 0.2 }, 66040, { altura: 6, forca: 0.3 })
}

/** O cubo do munhão do lado de fora do U, com a porca. */
function porOCubo(q: Praca, lado: 1 | -1, fora: number, cores: Cores, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, PIVO.ao, lado * (fora - 0.3), PIVO.z), rumo(q, 0, lado, 0))
  porOTorneado(q, e, [{ de: 0, ate: 3.5, r0: 5.2, r1: 5.2, anel: true }, { de: 3.1, ate: 4.8, r0: 2.9, r1: 2.5 }], { tons: cores.ferro, brilho: 0.86, ferrugem: 0.3 }, semente, { altura: 4, forca: 0.32 })
}

// ---------- um cano ----------

/** O eixo do cano que fica a `a` de través. */
function eixoDoCano(p: Planta, olhar: 0 | 1, a: number): Eixo {
  return novoEixo(olhar, lugar(p, PIVO.ao, a, PIVO.z), rumo(p, CE, 0, SE))
}

/** Um ponto (ao comprido do cano, para cima dele) no perfil da planta (`ao`, `z`). */
function noPerfil(s: number, u: number): Ponto {
  return [PIVO.ao + s * CE - u * SE, PIVO.z + s * SE + u * CE]
}

/**
 * Um cano inteiro: a caixa da culatra, o pente em cima dela e o cano com o funil. O pente vai antes da caixa quando o tampo
 * dela olha para longe de quem vê; o cano vai depois dela quando a boca está virada para quem vê.
 */
function porOCano(q: Praca, a: number, cores: Cores, semente: number): void {
  const e = eixoDoCano(q, q.olhar, a)
  const visto: Vetor = [0, q.olhar, 1]
  const caixa = (): void => {
    const perfil = [noPerfil(CAIXA.de, -CAIXA.alto), noPerfil(CAIXA.ate, -CAIXA.alto), noPerfil(CAIXA.ate, CAIXA.alto), noPerfil(CAIXA.de, CAIXA.alto)]
    porOPrisma(q, perfil, [a - CAIXA.meia, a + CAIXA.meia], cores.cano.tons, chapaDeFerroDoCano(cores), semente + 10, 6)
  }
  const pente = (): void => porOPente(q, a, cores, semente + 20)
  const cano = (): void => {
    porOTorneado(q, e, CANO, cores.cano, semente, { altura: 12, forca: 0.34 })
    porOFuro(q, e, BOCA.em, BOCA.alma, cores.cano.tons, semente + 40)
  }
  const fila = escalar(rumo(q, -SE, 0, CE), visto) < 0 ? [pente, caixa] : [caixa, pente]
  if (escalar(e.F, visto) < 0) fila.unshift(cano)
  else fila.push(cano)
  fila.forEach((pintar) => pintar())
}

function chapaDeFerroDoCano(cores: Cores): PinturaDaChapa {
  return (ao, a, z, luz, s, p) => {
    tingir(s, cores.cano.tons, luz * 0.95 + batida(ao * 1.6, (z + a) * 1.6, p))
    sujar(s, FERRUGEM, 0.38 * escorrido(ao * 1.6 + a, 60 - z, 0.28, p))
  }
}

// ---------- os assentos, o volante e a mira ----------

/** Um assento de ferro: o pé com a sapata, o tampo de bacia (gasto e claro no meio) e o encosto baixo. */
function porOAssento(q: Praca, a: number, cores: Cores, semente: number): void {
  const ferro: Metal = { tons: cores.ferro, brilho: 0.8, ferrugem: 0.4 }
  const pe = novoEixo(q.olhar, lugar(q, ASSENTO.pe, a, PRATO.alto - 0.5), [0, 0, 1])
  const alto = ASSENTO.z - ASSENTO.grosso - PRATO.alto + 0.8
  porOTorneado(q, pe, [{ de: 0, ate: 2, r0: 3.6, r1: 3.3, anel: true }, { de: 1.6, ate: alto, r0: 1.9, r1: 1.7 }], ferro, semente, { altura: 6, forca: 0.32 })
  const faixa: DeAte = [a - ASSENTO.meia, a + ASSENTO.meia]
  const [de, ate] = ASSENTO.ao
  const meioAo = (de + ate) / 2
  porAFrente(q, ASSENTO.ao, faixa, [ASSENTO.z - ASSENTO.grosso, ASSENTO.z], (x, _y, z, s, p) => tingir(s, cores.ferro, 0.12 + batida(x * 1.5, z * 2, p) * 0.7), { contorno: 0.32, semente: semente + 3 })
  porOTampo(q, ASSENTO.ao, faixa, ASSENTO.z, (x, y, _z, s, p) => {
    const beira = Math.min(x - de, ate - x, y - faixa[0], faixa[1] - y)
    const liso = passoSuave(1.2, 4, beira) * passoSuave(6.5, 1.5, modulo(x - meioAo, y - a))
    tingir(s, cores.ferro, 0.2 - 0.07 * passoSuave(2, 0.4, beira) + 0.13 * liso + batida(x * 1.6, y * 1.6, p) * 0.7)
    sujar(s, FERRUGEM, 0.5 * passoSuave(2.5, 0.6, beira) * passoSuave(-0.2, 0.4, ruido(x * 0.4 + p.su, y * 0.4 + p.sv)))
  }, { bisel: 1, contorno: 0.32, semente: semente + 4, projeta: projetada(6, 0.34, 1.6) }, 3.4)
  porOPrisma(q, [[de - 1.2, ASSENTO.z - 0.8], [de + 1, ASSENTO.z - 0.8], [de + 0.6, ASSENTO.z + 5.5], [de - 1.6, ASSENTO.z + 5.2]], [a - 4.3, a + 4.3], cores.ferro, chapaDeFerro(cores), semente + 6, 4)
}

/** O volante de girar, inclinado para quem senta: o poste com a caixa das engrenagens, a haste, o aro, os raios e o punho. */
function porOVolante(q: Praca, a: number, cores: Cores, semente: number): void {
  const ferro: Metal = { tons: cores.ferro, brilho: 0.84, ferrugem: 0.35 }
  const poste = novoEixo(q.olhar, lugar(q, -2.6, a, PRATO.alto - 0.5), [0, 0, 1])
  porOTorneado(q, poste, [{ de: 0, ate: 2, r0: 3.1, r1: 2.9, anel: true }, { de: 1.6, ate: 15.5, r0: 1.7, r1: 1.7 }], ferro, semente, { altura: 5, forca: 0.3 })
  porOPrisma(q, [[-5.2, 21.5], [0, 21.5], [0, 26.8], [-5.2, 26.8]], [a - 2.3, a + 2.3], cores.ferro, chapaDeFerro(cores), semente + 4, 4)
  const centro = lugar(q, VOLANTE.ao, a, VOLANTE.z)
  porOTorneado(q, novoEixo(q.olhar, centro, rumo(q, 0.6, 0, -0.8)), [{ de: 0, ate: 4.6, r0: 0.9, r1: 0.9 }], ferro, semente + 12, { altura: 4, forca: 0.3 })
  // O plano do volante: `ladoA` de través e `ladoB` na inclinação; o eixo olha para trás e para cima.
  const [ladoA, ladoB] = [rumo(q, 0, 1, 0), rumo(q, -0.8, 0, -0.6)]
  const naRoda = (angulo: number, r: number): Vetor => [0, 1, 2].map((i) => centro[i] + (Math.cos(angulo) * ladoA[i] + Math.sin(angulo) * ladoB[i]) * r) as unknown as Vetor
  const [cx, cy] = aparece(q.olhar, centro)
  let raios: Forma = bola(q.olhar, centro, 1.5)
  for (let i = 0; i < 3; i += 1) {
    const [x, y] = aparece(q.olhar, naRoda(0.5 + (i * Math.PI * 2) / 3, VOLANTE.raio))
    raios = uniao(raios, barra(cx, cy, x, y, 0.9))
  }
  const aro = argola(q.olhar, centro, rumo(q, -0.6, 0, 0.8), VOLANTE.raio, VOLANTE.fio)
  const brilho = (X: number, Y: number): number => -((X - cx) * 0.7 + (Y - cy) * 0.55) / VOLANTE.raio
  por(q, uniao(aro, raios), (X, Y, s, p) => tingir(s, cores.ferro, 0.22 + 0.12 * brilho(X, Y) + batida(X * 2, Y * 2, p) * 0.6), { bisel: 0.5, contorno: 0.32, semente: semente + 14, projeta: projetada(5, 0.32, 1.2) })
  const [px, py] = aparece(q.olhar, naRoda(2.9, VOLANTE.raio))
  por(q, bola(q.olhar, naRoda(2.9, VOLANTE.raio), 1.3), (X, Y, s) => tingir(s, cores.ferro, 0.3 - ((X - px) * 0.5 + (Y - py) * 0.4) * 0.12), { bisel: 1, contorno: 0.3, semente: semente + 16 })
}

/** A mira de anel com a cruz, no alto, entre os canos: a régua que vem do berço e o anel de frente para quem aponta. */
function porAMira(q: Praca, cores: Cores, semente: number): void {
  const e = eixoDoCano(q, q.olhar, 0)
  porOTorneado(q, novoEixo(q.olhar, noEspaco(e, -1, 0, 6.2), e.F), [{ de: 0, ate: MIRA.em + 0.8, r0: 0.95, r1: 0.95 }], { ...cores.cano, mossas: undefined }, semente, { altura: 6, forca: 0.3 })
  const centro = noEspaco(e, MIRA.em, 0, MIRA.sobe)
  const ponto = (l: number, u: number): Ponto => aparece(q.olhar, noEspaco(e, MIRA.em, l, MIRA.sobe + u))
  const [h0, h1, v0, v1] = [ponto(-MIRA.raio, 0), ponto(MIRA.raio, 0), ponto(0, -MIRA.raio), ponto(0, MIRA.raio)]
  const cruz = uniao(barra(h0[0], h0[1], h1[0], h1[1], 0.55), barra(v0[0], v0[1], v1[0], v1[1], 0.55))
  const [cx, cy] = aparece(q.olhar, centro)
  por(q, uniao(argola(q.olhar, centro, e.F, MIRA.raio, MIRA.fio), cruz), (X, Y, s, p) => tingir(s, cores.cano.tons, 0.24 - ((X - cx) * 0.7 + (Y - cy) * 0.55) * 0.02 + batida(X * 2, Y * 2, p) * 0.5), { bisel: 0.4, contorno: 0.32, semente: semente + 4, projeta: projetada(8, 0.3, 1.6) })
}

// ---------- a peça ----------

/** Uma parte do reparo e o ponto dela (`ao`, `a`, `z`) que diz a que distância de quem vê ela fica. */
interface Parte {
  readonly em: Vetor
  readonly pintar: () => void
}

function porOAntiaereo(q: Praca, v: VersaoDoAntiaereo, cores: Cores): void {
  porOPrato(q, cores, v)
  porOMancal(q, cores)
  const { meia, fora } = larguraDoBerco(v)
  const partes: Parte[] = [
    { em: [-6, 0, 13], pintar: () => porAViga(q, fora, cores) },
    { em: [PIVO.ao, 0, 20], pintar: () => porOEixo(q, fora, cores) },
    { em: [-5, v.deLado, 30], pintar: () => porOVolante(q, v.deLado, cores, 66200) },
    { em: [0, 0, 66], pintar: () => porAMira(q, cores, 66300) },
    ...v.canos.map((a, i): Parte => ({ em: [PIVO.ao - 2.6, a, 34], pintar: () => porOCano(q, a, cores, 66400 + i * 60) })),
  ]
  for (const lado of [-1, 1] as const) {
    partes.push(
      { em: [-6, lado * (meia + BOCHECHA / 2), 39.5], pintar: () => porABochecha(q, lado, meia, fora, cores, 66100 + (lado + 1) * 20) },
      { em: [PIVO.ao, lado * (fora + 1.75), PIVO.z], pintar: () => porOCubo(q, lado, fora, cores, 66150 + (lado + 1) * 5) },
      { em: [ASSENTO.pe, lado * v.deLado, 32], pintar: () => porOAssento(q, lado * v.deLado, cores, 66500 + (lado + 1) * 10) },
    )
  }
  const distancia = ([ao, a, z]: Vetor): number => {
    const [, y, alto] = lugar(q, ao, a, z)
    return q.olhar * y + alto
  }
  partes.sort((x, y) => distancia(x.em) - distancia(y.em)).forEach((parte) => parte.pintar())
}

/** As sombras no chão: o contato do prato, o corpo do reparo, cada cano e cada assento. */
function sombrasDoAntiaereo(p: Planta, v: VersaoDoAntiaereo, k: number): Sombra[] {
  const { fora } = larguraDoBerco(v)
  const largura = Math.max(fora, ...v.canos.map((a) => Math.abs(a) + RAIO_DA_BALA))
  const corpo = sombraDoCorpo(p, [[-19, -fora, 18.5], [-19, fora, 18.5], [5, -fora, 18.5], [5, fora, 18.5], [-13, -fora, 44], [-13, fora, 44], [0, -fora, 44], [0, fora, 44], [-24, -largura, 46], [-24, largura, 46]])
  const sombras: Sombra[] = [
    contato(naEscala(elipse(0, 0, PRATO.raio, PRATO.raio), k), 0.42),
    { forma: naEscala(elipse(SOMBRA_X * 4, SOMBRA_Y * 4, PRATO.raio, PRATO.raio), k), z: 0, suave: 2 * k, forca: 0.3 },
    { forma: naEscala(corpo, k), z: 0, suave: 4 * k, forca: 0.3 },
  ]
  for (const a of v.canos) {
    const perfil: Ponto[] = [[8, 4.6], [30, 4.2], [32.5, 3], [76, 2.8], [78.5, 3.6], [90, 6]]
    sombras.push({ forma: naEscala(sombraDoEixo(eixoDoCano(p, 0, a), perfil), k), z: 0, suave: 2.5 * k, forca: 0.26 })
  }
  for (const lado of [-1, 1]) {
    const a = lado * v.deLado
    const [de, ate] = ASSENTO.ao
    const assento = sombraDoCorpo(p, [[de, a - ASSENTO.meia, ASSENTO.z], [ate, a - ASSENTO.meia, ASSENTO.z], [de, a + ASSENTO.meia, ASSENTO.z], [ate, a + ASSENTO.meia, ASSENTO.z], [ASSENTO.pe, a, 0]])
    sombras.push({ forma: naEscala(assento, k), z: 0, suave: 2.5 * k, forca: 0.26 })
  }
  return sombras
}

/** O reparo com os canos e os assentos da versão. */
export function montarAntiaereoCom(v: VersaoDoAntiaereo): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const cores: Cores = {
      cano: { tons: tonsDoMetal(c.m.canos.rgb), brilho: 0.86, ferrugem: 0.32 },
      tinta: tonsDaPintura(c.m.base.rgb),
      ferro: tonsDe(materialDaPeca('ferro').rgb),
      latao: tonsDoMetal(materialDaPeca('latao').rgb),
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: 0 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porOAntiaereo({ ...planta, k, pecas, olhar }, v, cores)
          return pecas
        },
        sombras: sombrasDoAntiaereo(planta, v, k),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarCanhaoAntiaereo: MontarMovel = montarAntiaereoCom(DUPLO)
