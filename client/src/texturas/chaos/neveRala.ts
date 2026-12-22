/**
 * NEVE RALA (22/12/2026): neve velha, meio a meio com a terra gelada. O vento deitou os flocos todos no mesmo rumo; eles se
 * juntam em manchas e rareiam entre elas, sem nenhuma linha de beira.
 *
 * A neve é uma CAMADA, e não uma pilha de desenhos: cada floco só soma altura, e a luz, a sombra e a beira rendada saem da
 * camada pronta. Floco por floco, o miolo da mancha virava escama (em gota), caco de vidro (em polígono) ou seixo (em pingo).
 */
import { fbm, rgb } from '../ruido'
import { espalhar, sorteador } from '../espalhar'
import type { Sorte } from './_chaoDeCaverna'
import { BLOCO, CASAS, chaoVelho, daTabela, formaDaPeca, LADO, limitar, LUZ_X, LUZ_Y, puxar, tabelaDeRuido, TEXEL, type ChaoVelho, type CorDoChao, type Peca } from './_pisosGastos'
import { caco, entre, escolher, largo, macio, manto, sombraDoCaco, subidaDe, VENTO, type Manto } from './_nevesDeChao'

interface Rala {
  readonly semente: number
  /** Quantas manchas cabem no lado do ladrilho. */
  readonly manchas: number
  /** De quanto o ruído precisa passar para ter floco: quanto menor, mais neve. */
  readonly de: number
}

const TERRA: Omit<Manto, 'semente'> = {
  neve: rgb('#a5a1ac'),
  lavagens: [
    { cor: rgb('#9a95a2'), nuvens: 5, oitavas: 2, de: -0.05, ate: 0.25, forca: 0.8, rumo: 0 },
    { cor: rgb('#aba6a7'), nuvens: 6, oitavas: 2, de: 0.05, ate: 0.3, forca: 0.7, rumo: 0 },
  ],
  acesa: rgb('#b3b0ba'),
  sombra: rgb('#8f8a98'),
  lombos: 14,
  altura: 3,
  crosta: 0.06,
}
const NEVE = rgb('#c6d0dc')
const CLARA = rgb('#d5dde7')
const FUNDA = rgb('#afbacb')
const SOMBRA = rgb('#827d8d')
/** O farelo da terra, e o torrão com a cara dele virada para a luz. */
const FARELOS = ['#8f8997', '#96909c', '#b5b1bb', '#938c8a'].map(rgb)
const TORROES = ['#afabb5', '#b2adae', '#aaa6b2'].map(rgb)

/**
 * Quanta neve há no ponto: de 0 em diante há floco, e perto de 1 é neve cheia. São duas nuvens esticadas em rumos cruzados, a
 * do vento um pouco mais forte. Uma só virava listra; redonda, a mancha saía com os lados retos da grade do ruído.
 */
const cheio = (r: Rala, u: number, v: number): number => ((fbm(u - v, v, r.manchas, 4, r.semente + 20) * 0.6 + fbm(u, v + u, r.manchas, 4, r.semente + 23) * 0.4) * 1.4 - r.de) / 0.3

/** Folga em volta do bloco, em texels: a luz e a sombra de um texel olham os vizinhos dele. */
const FOLGA = 4
const LARGO = BLOCO + FOLGA * 2
/** A altura da neve em cada texel do bloco que está sendo pintado: 0 = terra, 1 = neve cheia. */
const camada = new Float32Array(LARGO * LARGO)
/** De quantos em quantos texels o corpo da mancha é medido: ele é macio, e o meio sai dos cantos. */
const PASSO = 12
const CANTOS = LARGO / PASSO + 1
const cantos = new Float32Array(CANTOS * CANTOS)

/** O corpo da mancha, que os flocos picotam. */
function corpo(r: Rala, x0: number, y0: number): void {
  for (let i = 0; i < cantos.length; i += 1) {
    const neve = cheio(r, (x0 - FOLGA + (i % CANTOS) * PASSO) / LADO, (y0 - FOLGA + Math.floor(i / CANTOS) * PASSO) / LADO)
    cantos[i] = macio(limitar((neve - 0.45) / 0.7, 0, 1)) * 0.8
  }
  for (let y = 0; y < LARGO; y += 1) {
    const linha = Math.floor(y / PASSO) * CANTOS
    const fy = (y % PASSO) / PASSO
    for (let x = 0; x < LARGO; x += 1) {
      const a = linha + Math.floor(x / PASSO)
      const fx = (x % PASSO) / PASSO
      const cima = cantos[a] + (cantos[a + 1] - cantos[a]) * fx
      const baixo = cantos[a + CANTOS] + (cantos[a + CANTOS + 1] - cantos[a + CANTOS]) * fx
      camada[y * LARGO + x] = cima + (baixo - cima) * fy
    }
  }
}

/** Um pingo de neve, em casas: onde ele cai (do meio do desenho), o meio comprimento, a meia largura, o rumo e a altura. */
type Pingo = readonly [a: number, b: number, longo: number, curto: number, rumo: number, alto: number]

/** Pingos que só levantam a camada. Eles se fundem sem vinco: um por cima do outro nunca passa da neve cheia. */
function pingar(x: number, y: number, pingos: readonly Pingo[]): Peca {
  const contas = pingos.map(([a, b, longo, curto, rumo, alto]) => {
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const [l, c] = [1 / longo ** 2, 1 / curto ** 2]
    return { a, b, alto, w: Math.hypot(longo * co, curto * si), h: Math.hypot(longo * si, curto * co), xx: co * co * l + si * si * c, yy: si * si * l + co * co * c, xy: 2 * co * si * (l - c) }
  })
  const ultimo = BLOCO + FOLGA - 1
  const pintar: Peca['pintar'] = (_bloco, ox, oy) => {
    for (const p of contas) {
      const x0 = Math.max(-FOLGA, Math.ceil((p.a - p.w - ox) / TEXEL))
      const x1 = Math.min(ultimo, Math.floor((p.a + p.w - ox) / TEXEL))
      const y1 = Math.min(ultimo, Math.floor((p.b + p.h - oy) / TEXEL))
      for (let py = Math.max(-FOLGA, Math.ceil((p.b - p.h - oy) / TEXEL)); py <= y1; py += 1) {
        const dy = oy + py * TEXEL - p.b
        for (let px = x0; px <= x1; px += 1) {
          const dx = ox + px * TEXEL - p.a
          const q = 1 - p.xx * dx * dx - p.xy * dx * dy - p.yy * dy * dy
          if (q <= 0) continue
          const i = (py + FOLGA) * LARGO + px + FOLGA
          camada[i] += p.alto * q * q * (1 - camada[i])
        }
      }
    }
  }
  return { x, y, w: Math.max(...contas.map((p) => Math.abs(p.a) + p.w)) + FOLGA * TEXEL, h: Math.max(...contas.map((p) => Math.abs(p.b) + p.h)) + FOLGA * TEXEL, pintar }
}

/**
 * Um floco em vírgula: três pingos tortos deitados no vento, que emagrecem para a ponta. Quanto menor, mais ralo: miúdo e
 * gordo ao mesmo tempo, lia como arroz.
 */
function floco(sorte: Sorte, x: number, y: number, tamanho: number): Peca {
  const rumo = VENTO + entre(sorte, -0.6, 0.6)
  const vira = (sorte() < 0.7 ? 1 : -1) * entre(sorte, 0.1, 0.7)
  const alto = Math.min(0.95, 0.5 + tamanho * 6) * entre(sorte, 0.85, 1.05)
  let [a, b, r] = [0, 0, tamanho]
  const pingos = [0, 1, 2].map((k): Pingo => {
    const giro = rumo + vira * k
    const pingo: Pingo = [a, b, r, r * entre(sorte, 0.4, 0.8), giro, alto]
    const [anda, foge] = [r * entre(sorte, 0.7, 1.4), r * entre(sorte, -0.5, 0.5)]
    a += Math.cos(giro) * anda - Math.sin(giro) * foge
    b += Math.sin(giro) * anda + Math.cos(giro) * foge
    r *= entre(sorte, 0.5, 1)
    return pingo
  })
  return pingar(x, y, pingos)
}

/** A beira roída duas vezes, em mordida larga e em renda miúda, e o fofo da neve funda virado para a luz. */
interface Beira {
  readonly roida: Float32Array
  readonly fofo: Float32Array
}
let beiraPronta: Beira | null = null
function fazerBeira(): Beira {
  const largas = tabelaDeRuido(9, 9, 6112)
  const miudas = tabelaDeRuido(36, 36, 6111)
  return { roida: largas.map((l, i) => l * 0.5 + miudas[i] * 0.75), fofo: subidaDe(largas, 3).map((s) => s * 1.6) }
}
/** Quantos texels a sombra anda, e para onde olhar para saber se há neve entre o texel e a luz. */
const LONGE_DA_SOMBRA = 3
const PARA_A_LUZ = Math.round(LUZ_Y * LONGE_DA_SOMBRA) * LARGO + Math.round(LUZ_X * LONGE_DA_SOMBRA)

/** A camada pronta em cima da terra: a sombra curta, a beira roída e a luz de cima, à esquerda. */
const assentar: Peca = {
  x: CASAS / 2,
  y: CASAS / 2,
  // Um fio a menos que o ladrilho inteiro: a peça entra uma vez só em cada bloco.
  w: CASAS / 2 - TEXEL,
  h: CASAS / 2 - TEXEL,
  pintar: ({ tela }, ox, oy) => {
    const { roida, fofo } = (beiraPronta ??= fazerBeira())
    const [x0, y0] = [Math.round(ox / TEXEL) + LADO, Math.round(oy / TEXEL) + LADO]
    for (let y = 0; y < BLOCO; y += 1) {
      for (let x = 0; x < BLOCO; x += 1) {
        const i = (y + FOLGA) * LARGO + x + FOLGA
        const alto = camada[i]
        const cai = camada[i + PARA_A_LUZ] - alto
        if (alto <= 0 && cai <= 0) continue
        const o = (y * BLOCO + x) * 3
        // Só rói onde há neve para roer.
        const cheia = alto + daTabela(roida, x0 + x, y0 + y) * limitar(alto * 4, 0, 1)
        // O véu ralo primeiro e a neve de verdade depois: a mancha não tem uma beira só.
        const cobre = 0.3 * limitar((cheia - 0.12) * 5, 0, 1) + 0.7 * limitar((cheia - 0.34) * 6, 0, 1)
        if (cobre < 1 && cai > 0) puxar(tela, o, SOMBRA[0], SOMBRA[1], SOMBRA[2], limitar(cai * 1.5, 0, 1) * 0.4)
        if (cobre <= 0) continue
        const sobe = limitar((camada[i + LARGO + 1] - camada[i - LARGO - 1]) * 1.3 + daTabela(fofo, x0 + x, y0 + y), -1, 1)
        const para = sobe > 0 ? CLARA : FUNDA
        const k = Math.abs(sobe) * 0.85
        puxar(tela, o, NEVE[0] + (para[0] - NEVE[0]) * k, NEVE[1] + (para[1] - NEVE[1]) * k, NEVE[2] + (para[2] - NEVE[2]) * k, cobre)
      }
    }
  },
}

/** A terra gelada: farelo por toda parte e torrão em ninhos. */
function terraSolta(semente: number): Peca[] {
  const sorte = sorteador(semente)
  const farelos = Array.from({ length: 1300 }, () => {
    const raio = entre(sorte, 0.008, 0.024)
    return caco(sorte() * CASAS, sorte() * CASAS, largo(sorte, 4, raio, raio * 0.75, sorte() * 3), { cor: escolher(sorte, FARELOS), alfa: entre(sorte, 0.45, 0.85), some: 0.3, para: 0.8 })
  })
  const torroes = Array.from({ length: 900 }, () => {
    const [x, y, raio] = [sorte() * CASAS, sorte() * CASAS, entre(sorte, 0.022, 0.052)]
    const forma = largo(sorte, 5, raio, raio * entre(sorte, 0.6, 0.9), sorte() * 3)
    const tinta = { cor: escolher(sorte, TORROES), alfa: entre(sorte, 0.7, 1), some: 0.7, para: 0.66 }
    return fbm(x / CASAS, y / CASAS, 8, 2, semente + 1) < entre(sorte, 0.02, 0.2) ? [] : [sombraDoCaco(x, y, forma, SOMBRA, 0.45, 0.012), caco(x, y, forma, tinta)]
  })
  return [...farelos, ...torroes.flat()]
}

/** Os flocos que o vento soltou das manchas. */
function nevar(r: Rala): Peca[] {
  const espaco = 0.13 / CASAS
  const { pontos } = espalhar({ semente: r.semente + 10, dardos: Math.round(4 / (espaco * espaco)), grade: Math.floor(1 / espaco), raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
  const sorte = sorteador(r.semente + 11)
  return pontos.flatMap((p) => {
    const neve = cheio(r, p.x, p.y)
    // O sorteio é o que tira a linha de beira: a neve acaba em flocos cada vez mais soltos. Na neve cheia eles não se veem.
    if (neve > 1.2 || (neve + 0.1) * 1.3 < p.a) return []
    // Muito floco miúdo para cada grumo, e o grumo só perto da mancha.
    return [floco(sorte, p.x * CASAS, p.y * CASAS, 0.02 + 0.15 * limitar(neve * 1.2, 0.1, 0.8) * sorte() ** 1.6)]
  })
}

function rala(r: Rala): CorDoChao {
  const terra = manto({ ...TERRA, semente: r.semente })
  const fundo: ChaoVelho['fundo'] = (bloco, x0, y0) => {
    corpo(r, x0, y0)
    terra(bloco, x0, y0)
  }
  return chaoVelho({ semente: r.semente, grao: 0.02, fundo, pecas: () => [...terraSolta(r.semente + 9), ...nevar(r), assentar] })
}

const NOME = 'Neve rala'
const GRUPO = 'neve-rala'
/**
 * O que tira a repetição de longe é o `ralo`: onde ele apaga o desenho, sobra o `meio` de cada forma. Nas duas primeiras é
 * neve, e a mancha de terra some debaixo dela; na última é terra, e o floco derrete.
 */
const VIDA = { tom: [3, 0, -2], luz: 0.012, moita: [-12, -13, -13], broto: [10, 13, 16] } as const

/** Cada semente foi escolhida entre 3.000: é a que reparte melhor as manchas, sem faixa nem ilha grande que se ache de novo a cada 8 casas. */
export const textura = formaDaPeca(GRUPO, NOME, 'neve-rala', 'Meio a meio', rala({ semente: 6847, manchas: 6, de: -0.18 }), { ...VIDA, meio: rgb('#bdc4d0'), ralo: 0.42 })
export const cheia = formaDaPeca(GRUPO, NOME, 'neve-rala-cheia', 'Quase toda neve', rala({ semente: 8089, manchas: 6, de: -0.37 }), { ...VIDA, meio: rgb('#c4cdd9'), ralo: 0.3 })
export const terra = formaDaPeca(GRUPO, NOME, 'neve-rala-terra', 'Quase toda terra', rala({ semente: 6653, manchas: 7, de: 0.01 }), { ...VIDA, meio: rgb('#a6a3ae'), ralo: 0.3 })
