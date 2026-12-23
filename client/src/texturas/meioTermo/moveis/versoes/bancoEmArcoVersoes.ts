/**
 * VERSÕES DO BANCO EM ARCO (22/12/2026): o curto, de jardim, com tabuinhas em leque num quadro curvo; o de pedra, de uma peça só; o de tronco, a tora
 * torta rachada ao meio; e o de pedra rachado, com musgo. O de três tábuas é o `bancoEmArco.ts`, com a conta da curva. O
 * id de cada uma é o que o mapa grava.
 */
import { misturar, type Rgb } from '../../../ruido'
import { caixa, capsula, dentroDe, elipse, menos, type Forma, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { PREGO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { levada } from '../apoioDosCaixotes'
import { luzNaCoisa, tingir, traco, type Risco } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_GASTO, mioloDe } from '../apoioDosMoveisGastos'
import { semEstourar } from '../apoioDosFardosSacosEVasos'
import { bloco, porPedraTalhada, porPedrisco, porTom, racha, TOM_DO_TAMPO, tomDoPlano, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { musgo } from '../apoioDosArcosDePedra'
import type { TonsDaPedra } from '../pedraPartida'
import { aoLongoDaRoda, ateAQuebra, comFolga, madeiraEscura, pedacoDeRoda, tomDe, veioNoArco, type PedacoDeRoda } from '../apoioDasCadeirasEBancos'
import { arcada, contatoDosPes, fatia, MADEIRA_DO_ARCO, noBanco, sombraDoArco, type Arcada } from '../bancoEmArco'

// ---------- o curto ----------

/** O quanto do arco ele ocupa: 1,3 casa das 2,2 da pegada, na mesma roda do comprido. */
const DO_CURTO = 0.56
const TABUINHAS = 8
const TONS: readonly number[] = [0.9, 1.02, 0.86, 0.97, 1.04, 0.88, 1, 0.92]
/** As duas travessas curvas que fecham a frente e as costas, em parte do fundo; as tabuinhas ficam entre elas. */
const MOLDURAS: readonly (readonly [number, number])[] = [[0.04, 0.26], [0.74, 0.96]]

/** O CURTO, de jardim: um quadro curvo de quatro peças e, dentro dele, mais fundas, as tabuinhas em leque. */
const curto: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_GASTO
  const a = arcada(c)
  const { k } = a
  const mat = madeiraEscura(c.m.madeira, MADEIRA_DO_ARCO)
  const quadro = pedacoDeRoda(fatia(a, [0.04, 0.96], [-DO_CURTO, DO_CURTO]), 2 * k)
  sombraDoArco(cena, quadro, a)
  for (const lado of [-0.5, 0.5]) cena.sombras.push(contato(pedacoDeRoda(fatia(a, [0.04, 0.96], [lado - 0.07, lado + 0.07])), 0.36))
  // O escuro de baixo, pela fresta das tabuinhas.
  cena.partes.push(c.peca(comFolga(quadro, -1.4 * k), madeiraEscura(c.m.madeira, 0.9), { tabua: 0, bisel: 0, contorno: 0, tom: 0.72, semente: 340 }))
  const passo = (2 * DO_CURTO - 0.12) / TABUINHAS
  for (let i = 0; i < TABUINHAS; i += 1) {
    const de = -DO_CURTO + 0.06 + passo * i
    const roda = fatia(a, [0.22, 0.78], [de + passo * 0.06, de + passo * 0.94])
    cena.partes.push(c.peca(pedacoDeRoda(roda, 0.6 * k), mat, { eixo: roda.meio, tabua: 0, bisel: 1.1 * k, contorno: 0.16, tom: TONS[i], semente: 341 + i }))
  }
  const sombra = { dist: 1.8 * k, forca: 0.38, suave: 1 * k }
  for (const [i, fundo] of MOLDURAS.entries()) {
    const roda = fatia(a, fundo, [-DO_CURTO, DO_CURTO])
    cena.partes.push(c.peca(pedacoDeRoda(roda, 1.6 * k), mat, { tabua: 0, arco: veioNoArco(roda), bisel: 1.7 * k, contorno: 0.18, tom: 1.14, semente: 355 + i, projeta: sombra }))
  }
  // As duas cabeceiras: passam da frente e das costas, e são elas que mostram o prego.
  for (const lado of [-DO_CURTO, DO_CURTO]) {
    const lugar = noBanco(a, lado, 0.5)
    const meio = (a.ate - a.de) / 2
    cena.partes.push(c.peca(levada(caixa(-meio + 0.4 * k, -3 * k, meio - 0.4 * k, 3 * k, 1.8 * k), lugar), madeiraEscura(c.m.madeira, 0.3), { eixo: lugar.ang, tabua: 0, bisel: 1.6 * k, contorno: 0.2, tom: 1.08, semente: 357, projeta: sombra }))
    for (const [de, ate] of MOLDURAS) {
      const { x, y } = noBanco(a, lado, (de + ate) / 2)
      cena.partes.push(c.peca(elipse(x, y, 1 * k, 1 * k), PREGO, { bisel: 0.8 * k, contorno: 0 }))
    }
  }
}

// ---------- de pedra ----------

const ESCURO_DA_PEDRA: Rgb = [0x45, 0x43, 0x40]
/** Quanto do grão e do pontilhado do motor fica, e o tremido da quina: os da pedra talhada da ruína. */
const GRAO = 0.5
const PONTILHADO = 0.28
const TREME = 0.7
/** A inclinação do chanfro e da parede do rebaixo (px por px), e a largura de cada um (px). */
const QUEDA = 0.85
const CHANFRO = 2.6
const PAREDE = 1.9
/** O fundo do rebaixo pega menos luz, e o meio dele é liso de tanto uso. */
const FUNDO_DO_REBAIXO = -0.2
const POLIDO = 0.3
const FIO = 0.8

interface Laje {
  readonly roda: PedacoDeRoda
  readonly rebaixo: PedacoDeRoda
  readonly tons: TonsDaPedra
  readonly luz: Ponto
  readonly k: number
  readonly sem: number
  readonly riscos?: readonly Risco[]
}

/** A distância (px) até a beira da roda, para dentro, e qual beira é: 0 fora, 1 dentro, 2 a ponta. */
function ateABeira({ de, ate, abre }: PedacoDeRoda, r: number, ang: number): readonly [number, 0 | 1 | 2] {
  const [fora, dentro, ponta] = [ate - r, r - de, (abre - Math.abs(ang)) * r]
  if (ponta < fora && ponta < dentro) return [ponta, 2]
  return fora < dentro ? [fora, 0] : [dentro, 1]
}

/**
 * A laje curva de uma peça só: um tampo quase de nível, um chanfro em cada beira e o rebaixo ao comprido. Cada plano tem
 * o tom de quanto olha para a luz; numa curva esse rumo muda de pixel em pixel, então ele sai do raio e não de uma lista
 * de lados.
 */
function texDaLaje({ roda, rebaixo, tons, luz, k, sem, riscos = [] }: Laje): Textura {
  const grao = texturaDaClasse('pedra')
  const onde = aoLongoDaRoda(roda)
  const raio = (roda.de + roda.ate) / 2
  /** O tom do plano que cai para a beira `qual` (0 fora, 1 dentro, 2 a ponta) quando `sinal` = 1; -1 = sobe para ela. */
  const tomDaQueda = (qual: 0 | 1 | 2, nx: number, ny: number, ang: number, sinal: number): number => {
    const s = sinal * QUEDA
    if (qual === 2) return tomDoPlano(luz, (ang > 0 ? ny : -ny) * s, (ang > 0 ? -nx : nx) * s)
    return qual === 0 ? tomDoPlano(luz, -nx * s, -ny * s) : tomDoPlano(luz, nx * s, ny * s)
  }
  return (u, v, x, y, p, s, escala) => {
    grao?.(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    const wx = x + TREME * ruido(x * 0.24 + sem * 3.1, y * 0.24 + 11)
    const wy = y + TREME * ruido(x * 0.24 + 47, y * 0.24 + sem * 2.3)
    const [ao, r] = onde(wx, wy)
    const ang = ao / raio
    const [nx, ny] = [(wx - roda.cx) / r, (wy - roda.cy) / r]
    const mancha = ruido(x * 0.07 + sem * 1.7, y * 0.07) + 0.5 * ruido(x * 0.19, y * 0.19 + sem)
    let t = TOM_DO_TAMPO + 0.12 + 0.42 * mancha
    const [beira, qual] = ateABeira(roda, r, ang)
    const [vala, daVala] = ateABeira(rebaixo, r, ang)
    let fio = 0
    if (vala > -FIO) {
      const naParede = Math.min(1, Math.max(0, (PAREDE * k - vala) * escala + 0.5))
      const fundo = t + FUNDO_DO_REBAIXO + POLIDO * Math.min(1, Math.max(0, (vala - PAREDE * k) / (5 * k)))
      const parede = tomDaQueda(daVala, nx, ny, ang, -1)
      if (vala > 0) t += (fundo + (parede - fundo) * naParede - t) * Math.min(1, vala * escala)
      else fio = 0.1 * (1 + vala / FIO)
    }
    if (beira < CHANFRO * k) {
      const doLado = tomDaQueda(qual, nx, ny, ang, 1)
      t += (doLado - t) * Math.min(1, (CHANFRO * k - beira) * escala + 0.5)
      if (doLado < TOM_DO_TAMPO) fio = 0
    } else if (beira < CHANFRO * k + FIO) fio = 0.11 * (1 - (beira - CHANFRO * k) / FIO)
    porTom(s, tons, t, 1)
    s[3] += fio
    for (const risco of riscos) risco(x, y, s, escala)
    semEstourar(s)
  }
}

const pedraDoBanco = (c: ContextoDoMovel, laje: Omit<Laje, 'luz' | 'tons' | 'k'>, k: number): { readonly mat: MaterialDaPeca; readonly textura: Textura } => ({
  mat: c.m.pedra,
  textura: texDaLaje({ ...laje, tons: tonsDaRuina(c.m.pedra), luz: luzNaCoisa(c.giro, 0), k }),
})

/** Onde fica o corpo da laje e o rebaixo dela, no fundo e no comprimento; os pés passam dos dois lados. */
const CORPO = { fundo: [0.07, 0.93], lado: [-0.965, 0.965] } as const
const REBAIXO = { fundo: [0.31, 0.71], lado: [-0.8, 0.8] } as const
const PE = { fundo: [0, 1], lado: [0.72, 1] } as const

/** Os dois pés: um bloco embaixo de cada ponta, mais fundo que a laje. */
function porPesDePedra(c: ContextoDoMovel, cena: Cena, a: Arcada, riscos: readonly Risco[] = []): void {
  for (const lado of [-1, 1]) {
    const roda = fatia(a, PE.fundo, lado < 0 ? [-PE.lado[1], -PE.lado[0]] : PE.lado)
    const forma = pedacoDeRoda(roda, 2 * a.k)
    // O bloco não tem rebaixo: o dele fica do lado de fora do desenho, a uma distância que não conta.
    const { mat, textura } = pedraDoBanco(c, { roda, rebaixo: { ...roda, de: -9, ate: -8 }, sem: 360 + lado, riscos }, a.k)
    cena.sombras.push(contato(forma, 0.4), { forma, z: 9 * a.k })
    cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.6, contorno: 0.18, tom: 1, semente: 361 + lado, textura }))
  }
}

/** A sombra que a laje faz nos pés: é ela que os põe por baixo. */
const SOMBRA_DA_LAJE = { dist: 2.6, forca: 0.4, suave: 1.1 } as const

const dePedra: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const a = arcada(c)
  const roda = fatia(a, CORPO.fundo, CORPO.lado)
  const forma = pedacoDeRoda(roda, 3 * a.k)
  sombraDoArco(cena, forma, a)
  porPesDePedra(c, cena, a)
  const { mat, textura } = pedraDoBanco(c, { roda, rebaixo: fatia(a, REBAIXO.fundo, REBAIXO.lado), sem: 3 }, a.k)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7, contorno: 0.16, tom: 0.97, semente: 364, textura, projeta: SOMBRA_DA_LAJE }))
}

// ---------- de pedra, rachado e com musgo ----------

/** Onde a laje partiu (parte da abertura) e para onde foi a metade da direita: afundou e girou um nada. */
const QUEBROU = 0.16
const ANDOU = { x: 1.7, y: 1.5 } as const

/** Só o que está do lado de lá (ou de cá) da quebra. */
function metade(a: Arcada, inteira: Forma, lado: 1 | -1): Forma {
  const { x, y, ang } = noBanco(a, QUEBROU, 0.5)
  const deCa = ateAQuebra([x, y], ang + Math.PI / 2, ((a.ate - a.de) / 2) * 1.1, 4.4 * a.k, 4, 17)
  if (lado < 0) return dentroDe(inteira, deCa)
  // A caixa da metade começa na quebra: a da laje inteira fazia o motor varrer o outro lado à toa.
  const [, y0, x1, y1] = inteira.b
  return { ...menos(inteira, comFolga(deCa, 0.5 * a.k)), b: [x - 11 * a.k, y0, x1, y1] }
}

/** O que muda de lugar com a metade que andou. */
const andado = (f: Forma, dx: number, dy: number): Forma => ({ b: [f.b[0] + dx, f.b[1] + dy, f.b[2] + dx, f.b[3] + dy], d: (x, y) => f.d(x - dx, y - dy) })

const pedraRachada: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const a = arcada(c)
  const { k } = a
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const roda = fatia(a, CORPO.fundo, CORPO.lado)
  const rebaixo = fatia(a, REBAIXO.fundo, REBAIXO.lado)
  // As lascas da beira: mordidas redondas na forma, com o entulho no chão embaixo delas.
  const mordida = (lado: number, deFora: number, r: number): Forma => {
    const { x, y } = noBanco(a, lado, deFora)
    return elipse(x, y, r * k * 1.3, r * k)
  }
  const inteira = menos(menos(menos(pedacoDeRoda(roda, 3 * k), mordida(-0.42, 0, 4.6)), mordida(0.62, 1.01, 4.8)), mordida(-0.97, 0.97, 5))
  const em = (lado: number, deFora: number): Ponto => {
    const { x, y } = noBanco(a, lado, deFora)
    return [x, y]
  }
  const verde = (lado: number, deFora: number, r: number, sem: number, forca = 0.86): Risco => musgo(...em(lado, deFora), r * k, sem, forca)
  const riscos: readonly Risco[] = [
    racha([em(-0.5, 0.95), em(-0.47, 0.74), em(-0.52, 0.55), em(-0.46, 0.36)], luz, tons, 0.5 * k),
    racha([em(0.52, 0.04), em(0.5, 0.24), em(0.55, 0.38)], luz, tons, 0.44 * k),
    verde(-0.72, 0.52, 9, 3), verde(-0.9, 0.86, 8, 7), verde(QUEBROU + 0.03, 0.46, 7, 11), verde(0.78, 0.4, 8.5, 5), verde(0.36, 0.95, 6, 9), verde(-0.2, 0.05, 6, 13),
  ]
  porPesDePedra(c, cena, a, [verde(-0.96, 0.02, 7, 21), verde(0.98, 0.98, 7, 23)])
  const { mat, textura } = pedraDoBanco(c, { roda, rebaixo, sem: 5, riscos }, k)
  const [de, ate] = CORPO.lado
  const pecas: readonly { readonly lado: 1 | -1; readonly dx: number; readonly dy: number; readonly vai: readonly [number, number] }[] = [
    { lado: -1, dx: 0, dy: 0, vai: [de, QUEBROU] },
    { lado: 1, dx: ANDOU.x * k, dy: ANDOU.y * k, vai: [QUEBROU + 0.02, ate] },
  ]
  for (const { lado, dx, dy, vai } of pecas) {
    const forma = andado(metade(a, inteira, lado), dx, dy)
    // A sombra é a da metade lisa: ninguém vê os dentes nela, e com eles ela custava mais que a pedra.
    sombraDoArco(cena, andado(pedacoDeRoda(fatia(a, CORPO.fundo, vai), 1.5 * k), dx, dy), a)
    const daqui: Textura = (u, v, x, y, p, s, escala) => textura(u, v, x - dx, y - dy, p, s, escala)
    cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7, contorno: 0.18, tom: 1, semente: 366 + lado, textura: daqui, projeta: SOMBRA_DA_LAJE }))
  }
  const [bx, by] = em(-0.4, -0.05)
  porPedrisco(c, cena, [[bx, by, 6 * k, 5], [...em(QUEBROU + 0.02, -0.08), 6 * k, 5], [...em(0.6, 1), 3 * k, 3]], tons, 41)
}

// ---------- de tronco ----------

const CASCA: Rgb = [0x5c, 0x42, 0x34]
const CORTE: Rgb = [0xea, 0xd9, 0xb4]
const ANEL: Rgb = [0xb4, 0x8a, 0x58]
const RACHA_DO_CORTE: Rgb = [0x5e, 0x45, 0x30]
/** A beira da casca: quanto ela incha e encolhe ao longo da tora (px). */
const TORTO = 2.6

/** A beira torta da tora: a mesma roda, inchada aqui e comida ali. */
function beiraDeTora(f: Forma, torto: number, sem: number): Forma {
  const [x0, y0, x1, y1] = f.b
  return { b: [x0, y0, x1, y1], d: (x, y) => f.d(x, y) + torto * (0.5 + ruido(x * 0.1 + sem, y * 0.1)) + 0.34 * torto * ruido(x * 0.34, y * 0.34 + sem) }
}

/** Um nó do corte: onde fica (parte da abertura e do fundo) e o tamanho (px). */
const NOS: readonly (readonly [number, number, number])[] = [[-0.34, 0.6, 3.1], [0.52, 0.36, 2.4]]

/**
 * O corte da tora rachada ao meio: os anéis correm ao comprido, apertados na beira e largos no miolo, desviam dos nós, e
 * as rachas entram pelas pontas.
 */
function texDoCorte(a: Arcada, roda: PedacoDeRoda): Textura {
  const veio = texturaDaClasse('madeira')
  const onde = aoLongoDaRoda(roda)
  const raio = (roda.de + roda.ate) / 2
  const meia = (roda.ate - roda.de) / 2
  const ponta = roda.abre * raio
  const nos = NOS.map(([lado, fundo, r]) => ({ ao: a.abre * lado * raio, atraves: a.de + (a.ate - a.de) * fundo - raio, r: r * a.k }))
  /** As rachas: de que ponta, em que altura e até onde entram (px). */
  const rachas: readonly (readonly [1 | -1, number, number])[] = [[-1, -2.4 * a.k, 24 * a.k], [1, 3 * a.k, 19 * a.k], [1, -5.6 * a.k, 9 * a.k], [-1, 6 * a.k, 8 * a.k]]
  return (u, v, x, y, p, s, escala) => {
    veio?.(u, v, x, y, p, s, escala)
    s[3] *= 0.5
    const [ao, r] = onde(x, y)
    const atraves = r - raio
    let desvio = 0
    let noNo = 0
    for (const n of nos) {
      const [dx, dy] = [(ao - n.ao) / 2.2, atraves - n.atraves]
      const longe = Math.sqrt(dx * dx + dy * dy) / n.r
      if (longe > 3) continue
      desvio += Math.sign(dy) * n.r * 0.9 * Math.exp(-longe * longe * 0.5)
      noNo = Math.max(noNo, 1.25 - longe)
    }
    // O miolo da tora não fica no meio exato, e ondula: régua reta lia como tábua.
    const doMiolo = Math.abs(atraves - desvio + 1.2 + 5 * ruido(ao * 0.024, 3.1) + 1.4 * ruido(ao * 0.09, atraves * 0.09))
    const t = Math.pow(doMiolo / meia, 0.82) * 4.6
    const anel = (t - Math.round(t)) * (meia / 4.6)
    tingir(s, ANEL, 0.62 * traco(anel, 0.55, escala) * (0.55 + 0.9 * (0.5 + ruido(ao * 0.12, atraves * 0.5))))
    if (noNo > 0) tingir(s, ANEL, Math.min(1, noNo * 2.4) * 0.8)
    if (noNo > 0.85) tingir(s, RACHA_DO_CORTE, Math.min(1, (noNo - 0.85) * 6) * 0.7)
    s[3] += 0.16 * ruido(ao * 0.03 + 9, atraves * 0.16) + 0.05
    for (const [lado, em, l] of rachas) {
      const entra = ponta - ao * lado
      if (entra > l) continue
      const d = atraves - em - 1.6 * ruido(ao * 0.12, em)
      tingir(s, RACHA_DO_CORTE, 0.82 * traco(d, 0.8 * a.k * (1 - entra / l), escala))
    }
    semEstourar(s)
  }
}

/** As pedras que calçam a tora: onde (parte da abertura e do fundo), os meios lados e o giro. */
const CALCOS: readonly (readonly [number, number, number, number, number])[] = [[-0.7, 0.06, 5.4, 4.4, 0.5], [0.66, 0.07, 5, 4.6, -0.4], [-0.6, 0.93, 5, 4.6, 0.3], [0.7, 0.92, 5.2, 4.4, 0.9]]

const deTronco: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_GASTO
  const a = arcada(c)
  const { k } = a
  const tons = tonsDaRuina(c.m.pedra)
  CALCOS.forEach(([lado, fundo, l, h, ang], i) => {
    const { x, y, ang: rumo } = noBanco(a, lado, fundo)
    const lugar = { x, y, ang: rumo + ang }
    const pontos = bloco(l * k, h * k, 51 + i, 1.4)
    cena.sombras.push(contato(levada(elipse(0, 0, l * k, h * k), lugar), 0.36))
    porPedraTalhada(c, cena, { ...lugar, pontos, tons, mat: c.m.pedra, sem: 51 + i, tom: 0.9, chanfro: 2.4 * k, canto: 1.6, roida: 0.8, partidos: [1] })
  })
  const casca: MaterialDaPeca = { classe: 'casca', rgb: misturar(c.m.madeira.rgb, CASCA, 0.78) }
  const inteira = fatia(a, [0.05, 0.96], [-0.985, 0.985])
  const tora = beiraDeTora(pedacoDeRoda(inteira, 5 * k), TORTO * k, 3)
  sombraDoArco(cena, tora, a)
  contatoDosPes(cena, a, 0.3)
  // O toco do galho que saía das costas: a casca em volta e o corte claro no meio.
  const galho = noBanco(a, -0.36, 0.9)
  const fora = (d: number): Ponto => [galho.x + Math.cos(galho.ang - 0.5) * d * k, galho.y + Math.sin(galho.ang - 0.5) * d * k]
  const toco = capsula(...fora(-4), ...fora(1.4), 3.4 * k)
  cena.partes.push(c.peca(tora, casca, { tabua: 0, arco: veioNoArco(inteira), bisel: 4.4 * k, contorno: 0.2, tom: 1.02, semente: 371 }))
  cena.partes.push(c.peca(toco, casca, { tabua: 0, eixo: galho.ang, bisel: 1.6 * k, contorno: 0.18, tom: 1.1, semente: 372 }))
  cena.partes.push(c.peca(elipse(...fora(1.8), 2.1 * k, 2.1 * k), mioloDe(c.m.madeira), { bisel: 0.6 * k, contorno: 0.2, tom: 0.92 }))
  const corte = fatia(a, [0.165, 0.855], [-0.955, 0.955])
  const claro = tomDe({ ...c.m.madeira, classe: 'madeira' }, CORTE, 0.74)
  cena.partes.push(c.peca(beiraDeTora(pedacoDeRoda(corte, 4 * k), 1.7 * k, 9), claro, { tabua: 0, arco: veioNoArco(corte), bisel: 1 * k, contorno: 0.2, tom: 0.92, semente: 373, textura: texDoCorte(a, corte) }))
}

export const versoesDoBancoEmArco: Readonly<Record<string, MontarMovel>> = { curto, dePedra, deTronco, pedraRachada }
