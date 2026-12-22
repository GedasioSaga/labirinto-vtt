/**
 * PORTAL MONUMENTAL (22/12/2026, item 16 do goal, família "Arcos e bocas de pedra"): a entrada de um templo ou de uma
 * fortaleza, para encostar na parede ou na beira do mapa. O ponto de vista é o da boca de caverna: o arco abraça a boca por
 * trás e a entrada é embaixo. O frontão que já existe é a fachada inteira, de frente; este é o que se vê de cima.
 *
 * Como lê a 25% de zoom: uma meia-lua quase preta dentro de um aro grosso e claro, com um disco (ou um quadrado) de pedra de
 * cada lado.
 *
 * Do chão para o alto: as LAJES, que somem no escuro; o ESCURO que sai da boca; os AROS, do mais fundo ao de fora, cada um
 * mais claro e com pedras maiores (as de fora têm 0,6 casa); e as COLUNAS, que de cima são anéis dentro de anéis sobre um
 * plinto. As outras versões estão em `versoes/portalMonumentalVersoes.ts`: com torres em degraus, em ruína e selado.
 *
 * As medidas foram escritas para a pegada de 6 x 3 casas e acompanham a que vier; as colunas continuam redondas. Material:
 * `pedra`. A luz é a da tela em qualquer giro.
 */
import { hash } from '../../ruido'
import { caixa, capsula, elipse, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, texturaDaClasse, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { inclinacaoDoRolo, luzNaCoisa, type Risco } from './apoioDosLivrosEPapeis'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import type { TonsDaPedra } from './pedraPartida'
import { noObjeto } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'
import { bloco, porPedraCaida, porPedraTalhada, porTom, racha, tomDoPlano, tonsDaRuina } from './apoioDaRuinaDePedra'
import { ESCURO_DA_BOCA, gastoDaPedra, limitar, pontosDaLinha, porAro, porCalcada, porEscuroDaBoca, sombraComprida, type Aro, type Fileira, type Linha } from './apoioDosArcosDePedra'

/** A altura do portal, em casas: é dela que sai a sombra comprida. */
export const ALTURA_DO_PORTAL_MONUMENTAL = 2
/** A pegada para a qual os lugares foram escritos, em px: 6 x 3 casas. */
const LARGA = 336
const FUNDA = 168
/** Onde os aros assentam (px, para baixo do meio). */
export const BASE = 22

/** Quanto cada medida escrita estica na pegada que veio: na largura, na fundura e, para grossura e altura, a menor. */
export interface Escala {
  readonly x: number
  readonly y: number
  readonly k: number
}

export function escalaDoPortal(c: ContextoDoMovel): Escala {
  const [x, y] = [c.w / LARGA, c.h / FUNDA]
  return { x, y, k: Math.min(x, y) }
}

export const linhaDoPortal = (e: Escala, rx: number, ry: number): Linha => ({ y: BASE * e.y, rx: rx * e.x, ry: ry * e.y })

// ---------- os aros ----------

/** O aro de fora: nove pedras grandes, a chave maior que as outras. */
export const aroDeFora = (e: Escala): Aro => ({
  fora: linhaDoPortal(e, 118, 100),
  dentro: linhaDoPortal(e, 87, 71),
  pesos: [1.04, 0.94, 1.1, 0.88, 1.3, 0.96, 1.06, 0.9, 1.04],
  sem: 2100,
  tom: 0.985,
  chanfro: 2.8 * e.k,
  desce: 6 * e.k,
  sombra: 8 * e.k,
  irregular: 3.2 * e.k,
  chave: 5.5 * e.k,
})
export const aroDoMeio = (e: Escala): Aro => ({
  fora: linhaDoPortal(e, 88, 68),
  dentro: linhaDoPortal(e, 74, 53),
  pesos: [1, 1.12, 0.9, 1.05, 0.95, 1.1, 0.92, 1.08, 0.96, 1.06, 1],
  sem: 2300,
  tom: 0.84,
  chanfro: 1.9 * e.k,
  desce: 4.5 * e.k,
  sombra: 6 * e.k,
  irregular: 2.2 * e.k,
  chave: 0,
  miudo: true,
})
export const aroDeDentro = (e: Escala): Aro => ({
  fora: linhaDoPortal(e, 75, 51),
  dentro: linhaDoPortal(e, 62, 40),
  pesos: [1, 0.9, 1.1, 1, 0.92, 1.08, 1, 1.1, 0.9, 1.04, 0.96, 1.1, 1],
  sem: 2500,
  tom: 0.66,
  chanfro: 1.4 * e.k,
  desce: 3.5 * e.k,
  sombra: 5 * e.k,
  irregular: 1.6 * e.k,
  chave: 0,
  miudo: true,
})

/** A sombra da massa do arco no chão. */
export function porSombraDoArco(c: ContextoDoMovel, cena: Cena, e: Escala, fora: Linha): void {
  const alto = ALTURA_DO_PORTAL_MONUMENTAL * c.g * e.k
  cena.sombras.push(sombraComprida(c, pontosDaLinha(fora, 8), alto * 0.8, 0.3, 3.2 * e.k))
}

// ---------- o chão ----------

/** As fileiras de lajes, da que some no escuro à da beira: y e as juntas de lado, em px da pegada escrita. */
const LAJES: readonly Fileira[] = [
  { y0: 13, y1: 37, xs: [-69, -41, -12, 15, 43, 69] },
  { y0: 37, y1: 61, xs: [-88, -58, -31, 3, 29, 60, 85] },
  { y0: 61, y1: 81.5, xs: [-62, -29, -3, 28, 55] },
]

/** As fileiras escritas para 6 x 3 casas, na pegada que veio; `espelha` troca os lados, para uma versão não repetir a outra. */
export const lajesNaEscala = (e: Escala, lajes: readonly Fileira[], espelha = false): Fileira[] => lajes.map(({ y0, y1, xs }) => ({ y0: y0 * e.y, y1: y1 * e.y, xs: (espelha ? xs.map((x) => -x).reverse() : xs).map((x) => x * e.x) }))

export function porChaoDoPortal(c: ContextoDoMovel, cena: Cena, e: Escala, tons: TonsDaPedra, vao: Linha, sem: number): void {
  const luz = luzNaCoisa(c.giro, 0)
  const lado = sem % 2 === 0 ? 1 : -1
  const rachas = [racha([[-34 * lado * e.x, 61 * e.y], [-40 * lado * e.x, 53 * e.y], [-37 * lado * e.x, 47 * e.y], [-48 * lado * e.x, 38 * e.y]], luz, tons, 0.46), racha([[28 * lado * e.x, 70 * e.y], [18 * lado * e.x, 73 * e.y], [12 * lado * e.x, 81 * e.y]], luz, tons, 0.42)]
  porCalcada(c, cena, lajesNaEscala(e, LAJES, lado < 0), tons, sem, rachas)
  porEscuroDaBoca(c, cena, { vao, desde: (BASE - 7) * e.y, some: 78 * e.y, abre: 0.3 })
}

// ---------- as colunas de anéis ----------

/** Um anel do torno: de que raio a que raio (px), quanto é abaulado (0 = chato) e quanto o tom muda. `gomos` = as caneluras. */
export interface Anel {
  readonly de: number
  readonly ate: number
  readonly barriga: number
  readonly tom?: number
  readonly gomos?: number
  /** O plano que desce para fora, reto (px por px): a água de um telhado. */
  readonly cai?: number
}

/** O que muda de um torno para outro: o que se risca nele e se os anéis são quadrados (a torre em degraus). */
export interface JeitoDoTorno {
  readonly riscos?: readonly Risco[]
  readonly quadrado?: boolean
}

/** A pedra torneada: o tom de cada anel sai de para onde ele olha, e entre dois anéis fica o sulco. */
function texturaDoTorno(c: ContextoDoMovel, x0: number, y0: number, aneis: readonly Anel[], tons: TonsDaPedra, sem: number, { riscos = [], quadrado = false }: JeitoDoTorno): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const grao = texturaDaClasse('pedra')
  return (u, v, x, y, p, s, escala) => {
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= 0.5
    s[6] *= 0.28
    const [dx, dy] = [x - x0, y - y0]
    const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
    const r = (quadrado ? Math.max(ax, ay) : Math.sqrt(dx * dx + dy * dy)) || 1e-6
    // Para onde o anel olha no ponto: no quadrado, o lado de que ele está mais perto.
    const [ox, oy] = quadrado ? (ax > ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)]) : [dx / r, dy / r]
    const torto = r + 0.6 * ruido(x * 0.17 + sem, y * 0.17)
    let t = -1
    for (const a of aneis) {
      if (torto < a.de || torto > a.ate) continue
      const inclina = a.barriga * inclinacaoDoRolo(((torto - a.de) / (a.ate - a.de)) * 2 - 1) - (a.cai ?? 0)
      let doAnel = tomDoPlano(luz, inclina * ox, inclina * oy) + (a.tom ?? 0)
      if (a.gomos !== undefined) doAnel += 0.55 * Math.cos(Math.atan2(dy, dx) * a.gomos)
      const naBeira = a.de === 0 ? a.ate - torto : Math.min(torto - a.de, a.ate - torto)
      t += (doAnel - t) * limitar(naBeira * escala + 0.35, 0, 1)
    }
    porTom(s, tons, limitar(t, -1, 1.1) + 0.4 * ruido(x * 0.09 + sem, y * 0.09) + 0.2 * ruido(x * 0.3, y * 0.3 + sem), 1)
    for (const risco of riscos) risco(dx, dy, s, escala)
    semEstourar(s)
  }
}

/** O disco (ou o quadrado) torneado: os anéis e a sombra que ele faz no de baixo. */
export function porTorno(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, raio: number, aneis: readonly Anel[], tons: TonsDaPedra, sem: number, dist: number, jeito: JeitoDoTorno = {}): void {
  const forma = jeito.quadrado === true ? caixa(x - raio, y - raio, x + raio, y + raio, 0.8) : elipse(x, y, raio, raio)
  cena.partes.push(c.peca(forma, c.m.pedra, { bisel: 0.6, contorno: 0.18, semente: 1 + (sem % 997), textura: texturaDoTorno(c, x, y, aneis, tons, sem, jeito), projeta: { dist, forca: 0.42, suave: 1.6 } }))
}

/** Onde as colunas ficam (px da pegada escrita) e o meio lado do plinto. */
export const COLUNAS = { x: 142, y: 31 } as const
const PLINTO = 24.5

/** O plinto quadrado, com um canto gasto. */
export function porPlinto(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, k: number, tons: TonsDaPedra, sem: number, riscos: readonly Risco[] = []): void {
  const lado = PLINTO * k
  const forma = caixa(x - lado, y - lado, x + lado, y + lado, 1)
  cena.sombras.push(contato(forma), { forma, z: 7 * k })
  const gasto = gastoDaPedra(lado, lado, sem, luzNaCoisa(c.giro, 0), tons, 1.6)
  porPedraTalhada(c, cena, { x, y, ang: 0, pontos: bloco(lado, lado, sem, 0.8), tons, mat: c.m.pedra, sem, tom: 0.92, chanfro: 3.2 * k, canto: 1.4, roida: 0.6, lascas: gasto.lascas, riscos: [...gasto.riscos, ...riscos] })
}

/** Uma coluna inteira vista de cima: o plinto, o toro, o fuste canelado e o capitel, um dentro do outro. */
export function porColuna(c: ContextoDoMovel, cena: Cena, centro: Ponto, k: number, tons: TonsDaPedra, sem: number, riscos: readonly Risco[] = []): void {
  const [x, y] = centro
  const alto = ALTURA_DO_PORTAL_MONUMENTAL * c.g * k
  const [dx, dy] = noObjeto(SOMBRA_X * alto, SOMBRA_Y * alto, quartosDoGiro(c.giro))
  porPlinto(c, cena, centro, k, tons, sem, riscos)
  cena.sombras.push({ forma: capsula(x, y, x + dx, y + dy, 17 * k), z: 0, solta: true, forca: 0.3, suave: 2.8 * k })
  porTorno(c, cena, centro, 21.8 * k, [{ de: 16 * k, ate: 21.4 * k, barriga: 0.6 }], tons, sem + 1, 3 * k)
  porTorno(c, cena, centro, 16.6 * k, [{ de: 11 * k, ate: 16.2 * k, barriga: 0.62, tom: 0.05, gomos: 16 }], tons, sem + 2, 4.4 * k)
  porTorno(c, cena, centro, 12.2 * k, [{ de: 8.4 * k, ate: 11.8 * k, barriga: 0.5, tom: 0.1 }, { de: 0, ate: 7.6 * k, barriga: 0, tom: 0.32 }], tons, sem + 3, 3 * k, { riscos: [(px, py, s) => { const furo = Math.max(Math.abs(px), Math.abs(py)) - 1.5 * k; if (furo < 0) s[3] -= 0.42 }] })
}

// ---------- o que caiu ----------

/** Uma pedra do arco no chão: onde (px da pegada escrita), o giro, os meios lados e a altura. */
export type Caida = readonly [x: number, y: number, ang: number, a: number, b: number, alto: number]

/** As pedras que caíram, das de trás às da frente: em cunha, como estavam no arco. */
export function porCaidas(c: ContextoDoMovel, cena: Cena, e: Escala, lista: readonly Caida[], tons: TonsDaPedra, sem: number): void {
  lista.forEach(([x, y, ang, a, b, alto], i) => {
    const numero = sem + i * 9
    const [ka, kb] = [a * e.k, b * e.k]
    const gasto = gastoDaPedra(ka, kb, numero, luzNaCoisa(c.giro, ang), tons, 1.5)
    const pontos = bloco(ka, kb, numero, 1).map(([px, py]): Ponto => [py > 0 ? px * 0.8 : px, py])
    porPedraCaida(c, cena, { x: x * e.x, y: y * e.y, ang, pontos, tons, mat: c.m.pedra, sem: numero, alto: alto * e.k, tom: 0.92 + 0.12 * hash(i, sem, 4731), chanfro: Math.min(2.4, kb * 0.28), canto: 1, roida: 0.6, ...gasto })
  })
}

// ---------- o portal com duas colunas ----------

/** Prepara a cena do portal: o piso de luz e os tons da pedra. */
export function comecarPortal(c: ContextoDoMovel, cena: Cena): { readonly e: Escala; readonly tons: TonsDaPedra } {
  cena.corDoPiso = ESCURO_DA_BOCA
  return { e: escalaDoPortal(c), tons: tonsDaRuina(c.m.pedra) }
}

export const montarPortalMonumental: MontarMovel = (c, cena) => {
  const { e, tons } = comecarPortal(c, cena)
  const [fora, meio, dentro] = [aroDeFora(e), aroDoMeio(e), aroDeDentro(e)]
  porSombraDoArco(c, cena, e, fora.fora)
  porChaoDoPortal(c, cena, e, tons, dentro.dentro, 2700)
  for (const aro of [dentro, meio, fora]) porAro(c, cena, aro, tons)
  for (const lado of [-1, 1]) porColuna(c, cena, [lado * COLUNAS.x * e.x, COLUNAS.y * e.y], e.k, tons, 2900 + lado * 11)
}
