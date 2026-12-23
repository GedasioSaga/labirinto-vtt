/**
 * SUJEIRA DE CANTO (22/12/2026): o que a vassoura não pegou, poeira, grão, palha e pedrinha na quina e no pé da parede.
 * Serve na sala habitada, onde o entulho não cabe. A irmã é a de barro, que o sapato trouxe e secou.
 *
 * Como lê a 25% de zoom: na quina, um L de pó quase da cor do piso, cheio no encontro das duas paredes; na parede reta, uma
 * faixa. Dos dois jeitos ela vira pontinhos para dentro da sala.
 *
 * Tem LADO CERTO, a receita da teia de canto: nos giros retos (0, 90...) a parede fica no alto do desenho 0 e vira com o
 * giro; nos do meio (45, 135...) o carimbo cai numa QUINA, a de cima à direita no de 45. As paredes ficam sempre a
 * `LADO_DA_PAREDE` casas do meio, então o meio da casa encostada serve nos oito, e nada passa para trás delas. Com a faixa
 * reta virada em 45 graus, a quina saía em cunha cortada a faca, com um triângulo de piso limpo atrás.
 *
 * O monte é uma altura (cheia na parede, zero onde a sujeira acaba), e tudo sai dela: a cobertura do pó, a chance de grão e
 * a luz da duna. Tentado e largado: grão de um tamanho só num tabuleiro reto (lia como retícula de jornal), palha grossa de
 * contorno escuro (batata frita), pó cheio até a ponta (acabava em faca) e barro rachado por inteiro (casco de tartaruga).
 *
 * Os oito desenhos. Parede reta: poeira e grão (0), com pedrinhas (2), rala (4) e com palha (6). Quina: com palha (1), a mais
 * cheia (3), poeira e grão (5) e com pedrinhas (7).
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import type { TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { graoEm, pedaco, salto, vai, type Campo } from './_chaoSujo'
import { girar, porCaco } from './_entulho'
import { sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.4
const MEIO = (CASAS * 56) / 2

/** Onde fica o pé da parede: a esta distância do meio do carimbo, em casas. Na quina, as duas paredes ficam a ela. */
export const LADO_DA_PAREDE = 0.41
const PAREDE = -LADO_DA_PAREDE * 56

/** Até onde a sujeira vai para cada lado na parede reta, em px: no canto do quadro virado ela ainda cabe. */
const PONTA = 29
/** Na quina, até onde ela vai ao longo de cada parede, a partir do encontro das duas, e em quantos px ela some. */
const PONTA_DA_QUINA = 58
const SOME_EM = 20
/** Quanto os montes das duas paredes se puxam no encontro: sem isto a frente fazia um bico para dentro. */
const PUXA = 1.3

/**
 * Um montinho encostado na parede: onde fica ao longo dela, quanto ele se espalha e quanto entra na sala, em px. Na parede
 * reta, `onde` conta do meio do carimbo; na quina, do encontro das duas.
 */
type Monte = readonly [onde: number, meio: number, alcance: number]

interface Sujeira {
  /** Os montes de cada parede: uma lista na reta, duas na quina. */
  readonly paredes: readonly [uma: readonly Monte[], outra?: readonly Monte[]]
  readonly palha: number
  readonly torroes: number
  readonly pedrinhas: number
  /** Quanto da poeira cobre o piso, de 0 a 1. */
  readonly forca: number
}

const SUJEIRAS: readonly Sujeira[] = [
  { paredes: [[[-17, 13, 15], [6, 14, 20], [25, 9, 11]]], palha: 3, torroes: 12, pedrinhas: 3, forca: 0.68 },
  { paredes: [[[0, 20, 30], [28, 12, 12], [46, 9, 9]], [[0, 18, 28], [24, 11, 12], [41, 8, 7]]], palha: 26, torroes: 10, pedrinhas: 2, forca: 0.58 },
  { paredes: [[[-22, 9, 13], [2, 15, 15], [22, 10, 17]]], palha: 4, torroes: 14, pedrinhas: 6, forca: 0.62 },
  { paredes: [[[0, 24, 35], [33, 12, 12], [48, 8, 7]], [[0, 22, 33], [29, 12, 14], [46, 9, 9]]], palha: 7, torroes: 24, pedrinhas: 5, forca: 0.7 },
  { paredes: [[[-23, 10, 8], [-4, 9, 12], [16, 11, 8]]], palha: 4, torroes: 8, pedrinhas: 3, forca: 0.44 },
  { paredes: [[[0, 19, 30], [22, 10, 13], [40, 10, 10]], [[0, 22, 31], [33, 11, 10], [48, 7, 6]]], palha: 6, torroes: 22, pedrinhas: 3, forca: 0.68 },
  { paredes: [[[-24, 8, 10], [-6, 13, 14], [17, 12, 19]]], palha: 20, torroes: 5, pedrinhas: 3, forca: 0.56 },
  { paredes: [[[0, 20, 31], [27, 11, 11], [43, 8, 7]], [[0, 21, 30], [26, 11, 13], [45, 9, 9]]], palha: 4, torroes: 20, pedrinhas: 8, forca: 0.64 },
]

/** Uma parede em volta da sujeira, já no giro do carimbo. */
interface Parede {
  /** Para onde ela fica, em radianos: 0 = no alto do quadro. */
  readonly rumo: number
  readonly co: number
  readonly si: number
  /** Em que ponta dela fica a outra parede da quina, para quem a olha de dentro da sala: 1 = direita; 0 = não há outra. */
  readonly quina: -1 | 0 | 1
  readonly montes: readonly Monte[]
}

const parede = (rumo: number, quina: Parede['quina'], montes: readonly Monte[]): Parede => ({ rumo, co: Math.cos(rumo), si: Math.sin(rumo), quina, montes })

/** Quanto de sujeira cabe em (x, y) por causa desta parede: 1 no pé dela, 0 onde o monte acaba. */
function cheio({ co, si, quina, montes }: Parede, x: number, y: number): number {
  const u = x * co + y * si
  const v = y * co - x * si - PAREDE
  const ao = quina === 0 ? u : -PAREDE - quina * u
  let alcance = 0
  for (const [onde, meio, longe] of montes) {
    const t = (ao - onde) / meio
    alcance += longe * Math.exp(-t * t)
  }
  // Nas pontas ela rareia: cheia até o fim, a sujeira acabava em faca, encostada na parede.
  const rareia = quina === 0 ? passoSuave(PONTA + 4, PONTA - 8, Math.abs(ao)) : passoSuave(PONTA_DA_QUINA, PONTA_DA_QUINA - SOME_EM, ao)
  return Math.min(1, alcance / 9) * rareia - v / Math.max(2, alcance)
}

/** A sujeira no lugar dela: uma parede reta, ou as duas da quina. */
interface Encosto {
  readonly paredes: readonly Parede[]
  /** A altura da sujeira, sem o ruído. */
  readonly monte: Campo
  /** A distância até a parede mais perto, em px; negativa atrás dela. */
  readonly daParede: Campo
  /** 1 no encontro das duas paredes, 0 longe dele; na parede reta, sempre 0. */
  readonly noFundo: Campo
}

const daqui = ({ co, si }: Parede): Campo => (x, y) => y * co - x * si - PAREDE

function encostar(c: ContextoDoCarimbo, j: Sujeira): Encosto {
  const [uma, outra] = j.paredes
  if (outra === undefined) {
    const p = parede(c.giro, 0, uma)
    return { paredes: [p], monte: (x, y) => cheio(p, x, y), daParede: daqui(p), noFundo: () => 0 }
  }
  // As duas paredes são a do quarto de volta de antes e a do de depois: no mapa, sempre retas.
  const a = parede(c.giro - Math.PI / 4, 1, uma)
  const b = parede(c.giro + Math.PI / 4, -1, outra)
  const [deA, deB] = [daqui(a), daqui(b)]
  return {
    paredes: [a, b],
    monte: (x, y) => {
      const [ka, kb] = [cheio(a, x, y), cheio(b, x, y)]
      const h = Math.max(0, PUXA - Math.abs(ka - kb)) / PUXA
      // A quina vai quase até a beira do quadro: passada a ponta, nem o grão solto fica, ou ele saía cortado.
      const some = passoSuave(PONTA_DA_QUINA - 8, PONTA_DA_QUINA + 3, Math.max(deA(x, y), deB(x, y)))
      return Math.max(ka, kb) + (h * h * PUXA) / 4 - some * 1.6
    },
    daParede: (x, y) => Math.min(deA(x, y), deB(x, y)),
    noFundo: (x, y) => passoSuave(20, 2, Math.hypot(deA(x, y), deB(x, y))),
  }
}

const POEIRA = rgb('#7c6c50')
const POEIRA_ESCURA = rgb('#574b39')
const POEIRA_CLARA = rgb('#a99a79')
const PALHAS: readonly Rgb[] = ['#887650', '#a08a58', '#b59d68', '#6f5f40'].map(rgb)
/** Os pontos do arco da palha, de uma ponta (-1) à outra (1). */
const PASSOS_DA_PALHA = [-1, -0.5, 0, 0.5, 1] as const
const TORRAO: TonsDaPedra = [rgb('#5c4e3a'), rgb('#7c6a50'), rgb('#9b8867')]
const PEDRA: TonsDaPedra = [rgb('#69645b'), rgb('#8a857a'), rgb('#aaa598')]

/** O chão que a sujeira pode sujar: o quadro inteiro, menos o que fica atrás da parede. */
function chaoDo(e: Encosto): Forma {
  return { b: [-MEIO, -MEIO, MEIO, MEIO], d: (x, y) => -e.daParede(x, y) }
}

type Sorte = (i: number, k: number) => number

/** Um lugar sorteado no pé da parede: a parede, onde fica ao longo dela e quanto o monte dali entra na sala, em px. */
interface Lugar {
  readonly de: Parede
  readonly u: number
  readonly alcance: number
}

/** Sorteia um dos montes e um lugar nele; `folga` = o que o pedaço precisa até a outra parede da quina. */
function lugarNoMonte(e: Encosto, sorte: Sorte, i: number, k: number, folga: number): Lugar | undefined {
  const montes = e.paredes.flatMap((de) => de.montes.map((m) => ({ de, m })))
  const { de, m } = montes[Math.floor(sorte(i, k) * montes.length)]
  const ao = m[0] + (sorte(i, k + 1) - 0.5) * 2 * m[1]
  // Na quina, o que cairia atrás da outra parede volta para dentro.
  const u = de.quina === 0 ? ao : de.quina * (-PAREDE - Math.max(folga, Math.abs(ao)))
  return Math.abs(u) > MEIO - 5 ? undefined : { de, u, alcance: m[2] }
}

/** Quanto o pedaço solto entra na sala: quase sempre perto da parede, às vezes um pouco além do monte. */
const entra = (l: Lugar, sorteado: number, fundo: number): number => 1.5 + sorteado ** 1.3 * l.alcance * fundo

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const j = SUJEIRAS[c.semente % SUJEIRAS.length]
  const sorte = sorteioDaPeca(c.semente, 5900)
  const s = salto(c.semente, 9)
  const e = encostar(c, j)
  const altura: Campo = (x, y) => e.monte(x, y) + vai(x, y, 7, s) * 0.2 + vai(x, y, 2.6, s + 3) * 0.12
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const k = altura(x, y)
    // A luz da poeira: o monte sobe para o lado da parede, e o grão miúdo faz a duna.
    const rampa = (altura(x + 1, y + 0.8) - altura(x - 1, y - 0.8)) * 0.9
    const v = e.daParede(x, y)
    const noFundo = e.noFundo(x, y)
    const chance = Math.min(0.8, Math.max(0, 0.18 + 0.46 * (k + 0.35)))
    const escuro = Math.max(graoEm(x, y, 2.3, 620, chance), graoEm(x + 11, y + 5, 3.4, 640, chance * 0.4))
    const claro = graoEm(x + 31, y + 17, 2.5, 630, chance * 0.9)
    // No fundo da quina o pó é mais grosso, e a junta do piso some.
    const po = passoSuave(0.02, 0.6, k) * (j.forca + 0.16 * noFundo)
    const longe = passoSuave(-1.5, -0.4, k)
    const forca = Math.max(po + (escuro + claro) * 0.14 * po, escuro * 0.7 * longe, claro * 0.55 * longe)
    const canto = passoSuave(3.5, 0, v) * 0.35 + 0.25 * noFundo
    for (let i = 0; i < 3; i += 1) q[i] = POEIRA[i] + (POEIRA_ESCURA[i] - POEIRA[i]) * Math.max(escuro, canto) + (POEIRA_CLARA[i] - POEIRA[i]) * claro * (1 - escuro)
    q[3] -= Math.max(-0.2, Math.min(0.2, rampa))
    q[5] = forca * passoSuave(0, 0.8, v)
  }
  cena.partes.push(c.peca(chaoDo(e), { classe: 'liso', rgb: POEIRA }, { bisel: 0, contorno: 0, semente: 1, textura }))

  for (let i = 0; i < j.torroes; i += 1) {
    const l = lugarNoMonte(e, sorte, i, 1, 2)
    if (l === undefined) continue
    const [x, y] = girar(l.de.rumo, l.u, PAREDE + entra(l, sorte(i, 3), 1.25))
    porCaco(c, cena, { x, y, raio: (0.7 + 1.3 * sorte(i, 4) ** 2) * (1 + 0.5 * e.noFundo(x, y)), rumo: sorte(i, 5) * VOLTA, comprido: 0.2, numero: 100 + i }, TORRAO, sorte)
  }
  for (let i = 0; i < j.palha; i += 1) porPalha(c, cena, e, sorte, i)
  for (let i = 0; i < j.pedrinhas; i += 1) {
    const raio = 1.5 + 1.6 * sorte(i, 24)
    const l = lugarNoMonte(e, sorte, i, 21, raio + 0.8)
    if (l === undefined) continue
    const [x, y] = girar(l.de.rumo, l.u, PAREDE + Math.max(raio + 0.6, entra(l, sorte(i, 23), 1.05)))
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 25) * VOLTA, comprido: 0.15, numero: 300 + i }, PEDRA, sorte, { z: 0.9 })
  }
}

/** A chance de a palha do fundo da quina ficar atravessada, de uma parede à outra. */
const ATRAVESSADA = 0.6
/** A que distância do encontro das paredes ela ainda atravessa, em px. */
const FUNDO_DA_QUINA = 24

function porPalha(c: ContextoDoCarimbo, cena: Cena, e: Encosto, sorte: Sorte, i: number): void {
  const m = 1.8 + 4.2 * sorte(i, 14) ** 1.4
  const l = lugarNoMonte(e, sorte, i, 11, 2)
  if (l === undefined) return
  const doEncontro = -PAREDE - l.de.quina * l.u
  const atravessa = l.de.quina !== 0 && doEncontro < FUNDO_DA_QUINA && sorte(i, 20) < ATRAVESSADA
  // A vassoura deita a palha: quase toda ao longo da parede.
  const solta = (sorte(i, 15) - 0.5) * (sorte(i, 16) > 0.7 ? 3 : 1.2)
  const rumo = atravessa ? l.de.quina * (Math.PI / 4) + solta * 0.5 : solta
  const v = Math.max(entra(l, sorte(i, 13), 1.2), Math.abs(Math.sin(rumo)) * m + 1)
  const u = l.de.quina === 0 ? l.u : l.de.quina * (-PAREDE - Math.max(doEncontro, Math.abs(Math.cos(rumo)) * m + 1))
  const dobra = (sorte(i, 19) - 0.5) * m * 0.7
  const linha = PASSOS_DA_PALHA.map((t): Ponto => {
    const fora = dobra * (1 - t * t)
    return girar(l.de.rumo, u + Math.cos(rumo) * m * t - Math.sin(rumo) * fora, PAREDE + v + Math.sin(rumo) * m * t + Math.cos(rumo) * fora)
  })
  const forma = cadeia(linha, 0.26 + 0.16 * sorte(i, 17))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: PALHAS[Math.floor(sorte(i, 18) * PALHAS.length)] }, { bisel: 0, contorno: 0, alfa: 0.86, semente: 200 + i, projeta: { dist: 0.8, forca: 0.3, suave: 0.6 } }))
}

// ---------- barro ----------

const BARRO: TonsDaPedra = [rgb('#564533'), rgb('#7a634a'), rgb('#a08767')]

function montarBarro(c: ContextoDoCarimbo, cena: Cena): void {
  const j = SUJEIRAS[c.semente % SUJEIRAS.length]
  const sorte = sorteioDaPeca(c.semente, 5950)
  const s = salto(c.semente, 11)
  const e = encostar(c, j)
  const altura: Campo = (x, y) => e.monte(x, y) + vai(x, y, 9, s) * 0.3 + vai(x, y, 3.4, s + 3) * 0.14
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const k = altura(x, y) - 0.12
    const naParede = passoSuave(0, 0.8, e.daParede(x, y))
    const barro = passoSuave(0, 0.07, k)
    // Em volta do barro, a água suja que ele soltou e os pingos do sapato.
    const pingo = Math.max(graoEm(x, y, 5, 650, 0.36), graoEm(x, y, 2.6, 655, 0.26)) * passoSuave(-1.5, -0.4, k)
    if (barro === 0) {
      const agua = passoSuave(-0.4, 0, k) * 0.2
      for (let i = 0; i < 3; i += 1) q[i] = BARRO[0][i] + (BARRO[1][i] - BARRO[0][i]) * (pingo > agua ? 0.7 : 0)
      q[5] = Math.max(agua, pingo * 0.7) * naParede
      return
    }
    const p = pedaco(x + vai(x, y, 4, s + 5) * 1.6, y + vai(x, y, 4, s + 7) * 1.6, 7.6, 980 + c.semente)
    // No fundo da quina o barro é grosso e demora a secar: escuro e liso ali, claro e rachado na frente.
    const seco = passoSuave(0.8, 0.1, k + 0.5 * e.noFundo(x, y) + vai(x, y, 8, s + 13) * 0.35)
    // Só o que já secou racha, e nem toda racha abre: rachado inteiro, o barro virava casco de tartaruga.
    const par = (p.numero + p.vizinho) * 5.7
    const racha = passoSuave(0.7, 0.15, p.beira) * seco * (par - Math.floor(par) > 0.3 ? 1 : 0)
    const rampa = altura(x + 1, y + 0.8) - altura(x - 1, y - 0.8)
    const grao = graoEm(x, y, 2.4, 656, 0.3) * 0.5 - graoEm(x + 7, y, 2.6, 657, 0.26) * 0.6
    const t = Math.max(-1, Math.min(1, seco * 1.1 - 0.45 + (p.numero - 0.5) * 0.45 * seco + vai(x, y, 2, s + 9) * 0.2 + grao - racha * 1.3))
    const para = t > 0 ? BARRO[2] : BARRO[0]
    for (let i = 0; i < 3; i += 1) q[i] = BARRO[1][i] + (para[i] - BARRO[1][i]) * Math.abs(t)
    // Só a beira tem grossura: com a luz no meio também, o barro virava couro amassado.
    q[3] -= Math.max(-0.2, Math.min(0.2, rampa * 1.2)) * passoSuave(0.3, 0.05, k)
    q[5] = Math.max(barro * 0.86, 0.2) * naParede
  }
  cena.partes.push(c.peca(chaoDo(e), { classe: 'liso', rgb: BARRO[1] }, { bisel: 0, contorno: 0, semente: 1, textura }))
  const claro = misturar(BARRO[2], [0xd8, 0xc0, 0x9c], 0.2)
  for (let i = 0; i < TORROES_DE_BARRO; i += 1) {
    const raio = 0.8 + 1.8 * sorte(i, 4) ** 2
    const l = lugarNoMonte(e, sorte, i, 1, raio + 0.8)
    if (l === undefined) continue
    const [x, y] = girar(l.de.rumo, l.u, PAREDE + raio + 0.8 + sorte(i, 3) * l.alcance * 1.2)
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 5) * VOLTA, comprido: 0.2, numero: 100 + i }, [BARRO[0], BARRO[1], claro], sorte, { z: 0.8 })
  }
}

const TORROES_DE_BARRO = 9

export const carimbo = carimboPintado({ id: 'sujeira-de-canto', nome: 'Sujeira de canto', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
export const barro = carimboPintado({ id: 'sujeira-de-canto-barro', nome: 'Barro de canto', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: montarBarro })

export const paleta: readonly Rgb[] = [POEIRA, POEIRA_ESCURA, POEIRA_CLARA, ...PALHAS, ...TORRAO, ...PEDRA, ...BARRO]
