/**
 * SUJEIRA DE CANTO (22/12/2026): o que a vassoura não pegou, poeira, grão, palha e pedrinha no pé da parede. Serve na
 * sala habitada, onde o entulho não cabe. A irmã é a de barro, que o sapato trouxe e secou.
 *
 * Como lê a 25% de zoom: uma faixa de pó quase da cor do piso, cheia na parede e virando pontinhos para dentro da sala.
 *
 * Tem LADO CERTO: a parede fica reta no alto do desenho 0, a `LADO_DA_PAREDE` casas do meio do carimbo, e vira com o
 * giro; nada passa para trás dela. O monte é uma altura (cheia na parede, zero onde a sujeira acaba), e tudo sai dela: a
 * cobertura do pó, a chance de grão e a luz da duna. Tentado e largado: grão de um tamanho só num tabuleiro reto (lia
 * como retícula de jornal), palha grossa de contorno escuro (batata frita), pó cheio até a ponta (acabava em faca) e
 * barro rachado por inteiro (casco de tartaruga).
 *
 * Os oito desenhos: poeira e grão (0 e 5), com palha (1 e 6), com pedrinhas (2 e 7), mais cheia no meio (3) e rala (4).
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import type { TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { graoEm, pedaco, salto, vai } from './_chaoSujo'
import { girar, porCaco } from './_entulho'
import { sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.4

/** Onde fica o pé da parede: a esta distância do meio do carimbo, em casas, no alto do quadro (e virando com o giro). */
export const LADO_DA_PAREDE = 0.41
const PAREDE = -LADO_DA_PAREDE * 56

/** Até onde a sujeira vai para cada lado, em px: no canto do quadro virado ela ainda cabe. */
const PONTA = 29

/** Um montinho encostado na parede: onde fica ao longo dela, quanto ele se espalha e quanto entra na sala, em px. */
type Monte = readonly [onde: number, meio: number, alcance: number]

interface Sujeira {
  readonly montes: readonly Monte[]
  readonly palha: number
  readonly torroes: number
  readonly pedrinhas: number
  /** Quanto da poeira cobre o piso, de 0 a 1. */
  readonly forca: number
}

const SUJEIRAS: readonly Sujeira[] = [
  { montes: [[-17, 13, 15], [6, 14, 20], [25, 9, 11]], palha: 3, torroes: 12, pedrinhas: 3, forca: 0.68 },
  { montes: [[-20, 11, 12], [-3, 12, 17], [18, 14, 14]], palha: 17, torroes: 6, pedrinhas: 2, forca: 0.56 },
  { montes: [[-22, 9, 13], [2, 15, 15], [22, 10, 17]], palha: 4, torroes: 14, pedrinhas: 6, forca: 0.62 },
  { montes: [[-8, 13, 21], [7, 13, 25], [24, 9, 9], [-26, 7, 8]], palha: 6, torroes: 14, pedrinhas: 4, forca: 0.7 },
  { montes: [[-23, 10, 8], [-4, 9, 12], [16, 11, 8]], palha: 4, torroes: 8, pedrinhas: 3, forca: 0.44 },
  { montes: [[-14, 15, 19], [16, 13, 12], [29, 5, 9]], palha: 6, torroes: 16, pedrinhas: 3, forca: 0.68 },
  { montes: [[-24, 8, 10], [-6, 13, 14], [17, 12, 19]], palha: 20, torroes: 5, pedrinhas: 3, forca: 0.56 },
  { montes: [[-25, 8, 15], [-7, 11, 11], [11, 13, 20], [27, 7, 11]], palha: 3, torroes: 18, pedrinhas: 5, forca: 0.62 },
]

/** Quanto de sujeira cabe em (u ao longo da parede, v para dentro da sala): 1 no pé da parede, 0 onde o monte acaba. */
function cheio(montes: readonly Monte[], u: number, v: number): number {
  let alcance = 0
  for (const [onde, meio, longe] of montes) {
    const t = (u - onde) / meio
    alcance += longe * Math.exp(-t * t)
  }
  // Nas duas pontas ela rareia: cheia até o fim, a sujeira acabava em faca, encostada na parede.
  return Math.min(1, alcance / 9) * passoSuave(PONTA + 4, PONTA - 8, Math.abs(u)) - v / Math.max(2, alcance)
}

const POEIRA = rgb('#7c6c50')
const POEIRA_ESCURA = rgb('#574b39')
const POEIRA_CLARA = rgb('#a99a79')
const PALHAS: readonly Rgb[] = ['#887650', '#a08a58', '#b59d68', '#6f5f40'].map(rgb)
/** Os pontos do arco da palha, de uma ponta (-1) à outra (1). */
const PASSOS_DA_PALHA = [-1, -0.5, 0, 0.5, 1] as const
const TORRAO: TonsDaPedra = [rgb('#5c4e3a'), rgb('#7c6a50'), rgb('#9b8867')]
const PEDRA: TonsDaPedra = [rgb('#69645b'), rgb('#8a857a'), rgb('#aaa598')]

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const j = SUJEIRAS[c.semente % SUJEIRAS.length]
  const sorte = sorteioDaPeca(c.semente, 5900)
  const s = salto(c.semente, 9)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const meio = (CASAS * 56) / 2
  const chao: Forma = { b: [-meio, -meio, meio, meio], d: (x, y) => PAREDE - (y * co - x * si) }
  const altura = (x: number, y: number): number => {
    const u = x * co + y * si
    const v = y * co - x * si - PAREDE
    return cheio(j.montes, u, v) + vai(x, y, 7, s) * 0.2 + vai(x, y, 2.6, s + 3) * 0.12
  }
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const k = altura(x, y)
    // A luz da poeira: o monte sobe para o lado da parede, e o grão miúdo faz a duna.
    const rampa = (altura(x + 1, y + 0.8) - altura(x - 1, y - 0.8)) * 0.9
    const v = y * co - x * si - PAREDE
    const chance = Math.min(0.8, Math.max(0, 0.18 + 0.46 * (k + 0.35)))
    const escuro = Math.max(graoEm(x, y, 2.3, 620, chance), graoEm(x + 11, y + 5, 3.4, 640, chance * 0.4))
    const claro = graoEm(x + 31, y + 17, 2.5, 630, chance * 0.9)
    const po = passoSuave(0.02, 0.6, k) * j.forca
    const longe = passoSuave(-1.5, -0.4, k)
    const forca = Math.max(po + (escuro + claro) * 0.14 * po, escuro * 0.7 * longe, claro * 0.55 * longe)
    const canto = passoSuave(3.5, 0, v) * 0.35
    for (let i = 0; i < 3; i += 1) q[i] = POEIRA[i] + (POEIRA_ESCURA[i] - POEIRA[i]) * Math.max(escuro, canto) + (POEIRA_CLARA[i] - POEIRA[i]) * claro * (1 - escuro)
    q[3] -= Math.max(-0.2, Math.min(0.2, rampa))
    q[5] = forca * passoSuave(0, 0.8, v)
  }
  cena.partes.push(c.peca(chao, { classe: 'liso', rgb: POEIRA }, { bisel: 0, contorno: 0, semente: 1, textura }))

  /** Um lugar sorteado na sujeira: `fundo` = até onde ele pode sair dela. */
  const lugar = (i: number, k: number, fundo: number): readonly [number, number] | undefined => {
    const m = j.montes[Math.floor(sorte(i, k) * j.montes.length)]
    const u = m[0] + (sorte(i, k + 1) - 0.5) * 2 * m[1]
    const v = 1.5 + sorte(i, k + 2) ** 1.3 * m[2] * fundo
    return Math.abs(u) > meio - 5 ? undefined : [u, v]
  }
  for (let i = 0; i < j.torroes; i += 1) {
    const l = lugar(i, 1, 1.25)
    if (l === undefined) continue
    const [x, y] = girar(c.giro, l[0], PAREDE + l[1])
    porCaco(c, cena, { x, y, raio: 0.7 + 1.3 * sorte(i, 4) ** 2, rumo: sorte(i, 5) * VOLTA, comprido: 0.2, numero: 100 + i }, TORRAO, sorte)
  }
  for (let i = 0; i < j.palha; i += 1) {
    const l = lugar(i, 11, 1.2)
    if (l === undefined) continue
    const m = 1.8 + 4.2 * sorte(i, 14) ** 1.4
    // A vassoura deita a palha: quase toda ao longo da parede.
    const rumo = (sorte(i, 15) - 0.5) * (sorte(i, 16) > 0.7 ? 3 : 1.2)
    const v = Math.max(l[1], Math.abs(Math.sin(rumo)) * m + 1)
    const dobra = (sorte(i, 19) - 0.5) * m * 0.7
    const linha = PASSOS_DA_PALHA.map((t): Ponto => {
      const fora = dobra * (1 - t * t)
      return girar(c.giro, l[0] + Math.cos(rumo) * m * t - Math.sin(rumo) * fora, PAREDE + v + Math.sin(rumo) * m * t + Math.cos(rumo) * fora)
    })
    const forma = cadeia(linha, 0.26 + 0.16 * sorte(i, 17))
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: PALHAS[Math.floor(sorte(i, 18) * PALHAS.length)] }, { bisel: 0, contorno: 0, alfa: 0.86, semente: 200 + i, projeta: { dist: 0.8, forca: 0.3, suave: 0.6 } }))
  }
  for (let i = 0; i < j.pedrinhas; i += 1) {
    const l = lugar(i, 21, 1.05)
    if (l === undefined) continue
    const raio = 1.5 + 1.6 * sorte(i, 24)
    const [x, y] = girar(c.giro, l[0], PAREDE + Math.max(raio + 0.6, l[1]))
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 25) * VOLTA, comprido: 0.15, numero: 300 + i }, PEDRA, sorte, { z: 0.9 })
  }
}

// ---------- barro ----------

const BARRO: TonsDaPedra = [rgb('#564533'), rgb('#7a634a'), rgb('#a08767')]

function montarBarro(c: ContextoDoCarimbo, cena: Cena): void {
  const j = SUJEIRAS[c.semente % SUJEIRAS.length]
  const sorte = sorteioDaPeca(c.semente, 5950)
  const s = salto(c.semente, 11)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const meio = (CASAS * 56) / 2
  const chao: Forma = { b: [-meio, -meio, meio, meio], d: (x, y) => PAREDE - (y * co - x * si) }
  const altura = (x: number, y: number): number => {
    const u = x * co + y * si
    const v = y * co - x * si - PAREDE
    return cheio(j.montes, u, v) + vai(x, y, 9, s) * 0.3 + vai(x, y, 3.4, s + 3) * 0.14
  }
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const k = altura(x, y) - 0.12
    const v = y * co - x * si - PAREDE
    const naParede = passoSuave(0, 0.8, v)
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
    const seco = passoSuave(0.8, 0.1, k + vai(x, y, 8, s + 13) * 0.35)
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
  cena.partes.push(c.peca(chao, { classe: 'liso', rgb: BARRO[1] }, { bisel: 0, contorno: 0, semente: 1, textura }))
  for (let i = 0; i < 9; i += 1) {
    const m = j.montes[Math.floor(sorte(i, 1) * j.montes.length)]
    const u = m[0] + (sorte(i, 2) - 0.5) * 2 * m[1]
    if (Math.abs(u) > meio - 5) continue
    const raio = 0.8 + 1.8 * sorte(i, 4) ** 2
    const [x, y] = girar(c.giro, u, PAREDE + raio + 0.8 + sorte(i, 3) * m[2] * 1.2)
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 5) * VOLTA, comprido: 0.2, numero: 100 + i }, [BARRO[0], BARRO[1], misturar(BARRO[2], [0xd8, 0xc0, 0x9c], 0.2)], sorte, { z: 0.8 })
  }
}

export const carimbo = carimboPintado({ id: 'sujeira-de-canto', nome: 'Sujeira de canto', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
export const barro = carimboPintado({ id: 'sujeira-de-canto-barro', nome: 'Barro de canto', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: montarBarro })

export const paleta: readonly Rgb[] = [POEIRA, POEIRA_ESCURA, POEIRA_CLARA, ...PALHAS, ...TORRAO, ...PEDRA, ...BARRO]
