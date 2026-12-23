/**
 * NEVE RALA (22/12/2026, refeita em 23/12/2026): neve velha derretendo em cima da terra gelada. O vento deitou os flocos todos
 * no mesmo rumo; eles se juntam em manchas de todo tamanho, de um palmo a três casas, e rareiam entre elas, sem linha de beira.
 *
 * Onde usar: a trilha pisada na neve, o pátio da aldeia, a encosta no degelo. A 35% de zoom lê como degelo: a neve toda furada,
 * áreas quase todas brancas e outras quase todas de chão, e a beira picotada. O floco solto some; a terra não vira cor chapada.
 *
 * A neve é uma CAMADA, e não uma pilha de desenhos: cada floco só soma altura, e a luz, a sombra e a beira rendada saem da
 * camada pronta. Floco por floco, o miolo da mancha virava escama (em gota), caco de vidro (em polígono) ou seixo (em pingo).
 *
 * O ladrilho cobre 16 casas, e não as 8 dos vizinhos. Em 8 só cabiam seis ou sete manchas por lado, todas de um tamanho, e um
 * campo de 24 x 24 casas virava pano de camuflagem em fileira. Apagar em zonas não bastava: a `vida` some com o desenho aos
 * poucos, e neve grande de beira macia lê como neblina. Em 16 cabem a mancha grande, com a renda dela, e uma área mais nevada
 * ao lado de uma mais limpa; e as zonas da `vida`, que se medem em lados do ladrilho, dobram junto. São 64 texels por casa: o
 * mais perto que o chão em pedaços chega, então de perto não se perde nada.
 */
import { fbm, rgb } from '../ruido'
import { espalhar, sorteador } from '../espalhar'
import type { DefinicaoDeTextura } from '../embutidas'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { Sorte } from './_chaoDeCaverna'
import { BLOCO, CASAS, chaoVelho, daTabela, formaDaPeca, LADO, limitar, LUZ_X, LUZ_Y, puxar, tabelaDeRuido, TEXEL, type ChaoVelho, type CorDoChao, type Peca } from './_pisosGastos'
import { caco, entre, escolher, largo, macio, manto, sombraDoCaco, subidaDe, VENTO, type Manto } from './_nevesDeChao'

interface Rala {
  readonly semente: number
  /** Quanto do ladrilho as manchas cobrem, de 0 a 1 (com os flocos soltos, mais uns quatro centésimos). */
  readonly neve: number
  /** Quanto pesa cada um dos `TAMANHOS`. */
  readonly pesos: readonly number[]
  /** Em quantos desvios do campo a terra limpa vira neve cheia: quanto maior, mais floco solto e menos mancha inteira. */
  readonly rampa: number
}

/** Quantas casas do mapa o ladrilho cobre, e quanto uma delas mede nas contas dos Pisos gastos, que são de 8 casas por lado. */
const NO_LADRILHO = 16
const CASA = CASAS / NO_LADRILHO

const TERRA: Omit<Manto, 'semente'> = {
  neve: rgb('#a5a1ac'),
  lavagens: [
    { cor: rgb('#9a95a2'), nuvens: 10, oitavas: 2, de: -0.05, ate: 0.25, forca: 0.8, rumo: 0 },
    { cor: rgb('#aba6a7'), nuvens: 12, oitavas: 2, de: 0.05, ate: 0.3, forca: 0.7, rumo: 0 },
  ],
  acesa: rgb('#b3b0ba'),
  sombra: rgb('#8f8a98'),
  lombos: 28,
  altura: 1.6,
  crosta: 0.05,
}
const NEVE = rgb('#c6d0dc')
const CLARA = rgb('#d5dde7')
const FUNDA = rgb('#afbacb')
const SOMBRA = rgb('#827d8d')
/** O farelo da terra, e o torrão com a cara dele virada para a luz. */
const FARELOS = ['#8f8997', '#96909c', '#b5b1bb', '#938c8a'].map(rgb)
const TORROES = ['#afabb5', '#b2adae', '#aaa6b2'].map(rgb)

/**
 * Os tamanhos de mancha, do maior ao menor: 3,6, 1,7, 0,9, 0,45 e 0,2 casa. O último não é mancha, é a onda de 11 casas que
 * junta as outras em áreas mais nevadas e mais limpas. Cada um gira a grade do ruído para um rumo só dele (o ponto vira
 * a·u + b·v e a·v - b·u; com inteiros, a volta do ladrilho fecha): com todas as grades retas a mancha tinha lado reto, e com
 * todas inclinadas para o mesmo lado, como era, as manchas saíam enfileiradas na diagonal.
 */
const TAMANHOS = [
  { a: 2, b: 1, celulas: 2 },
  { a: 3, b: -1, celulas: 3 },
  { a: 2, b: -3, celulas: 5 },
  { a: 3, b: 2, celulas: 10 },
  { a: 4, b: 1, celulas: 17 },
  { a: 1, b: 1, celulas: 1 },
]
/**
 * Quase o mesmo peso para os cinco tamanhos: é o que dá beira toda recortada, ilha solta e buraco no meio da neve. Com o
 * grande mandando nos outros, a neve saía em nuvens redondas de três casas, e de longe a mesma nuvem se achava de novo.
 */
const DE_TODO_TAMANHO = [1, 0.85, 0.65, 0.45, 0.3, 1]
/** Sem mancha grande: sozinha no meio da terra lisa, ela é a primeira coisa que se acha de novo 16 casas adiante. */
const SO_MIUDAS = [0.6, 0.9, 1, 0.6, 0.4, 0]
/** Quanto uma onda larga entorta o campo inteiro, em lados do ladrilho. */
const TORTO = 0.05
/** Em quantos pontos por lado o campo é feito. São 16 por casa: abaixo disso quem desenha é o floco. */
const PONTOS = 256
/**
 * De cada ponto se tira parte (`REPARTE`) da média da vizinhança, de `VIZINHANCA` pontos para cada lado. Sem isso um canto do
 * ladrilho nevava bem mais que o outro, e a volta aparecia; tirando tudo, as manchas ficavam outra vez de um tamanho só.
 */
const VIZINHANCA = 60
const REPARTE = 0.4

/** A média da vizinhança de cada ponto num sentido só; `passo` anda na linha e `volta` pula para a seguinte. */
function mediaEmLinha(campo: Float32Array, passo: number, volta: number): Float32Array {
  const saida = new Float32Array(campo.length)
  for (let linha = 0; linha < PONTOS; linha += 1) {
    const le = (t: number): number => campo[linha * volta + ((t + PONTOS) % PONTOS) * passo]
    let soma = 0
    for (let t = -VIZINHANCA; t <= VIZINHANCA; t += 1) soma += le(t)
    for (let t = 0; t < PONTOS; t += 1) {
      saida[linha * volta + t * passo] = soma / (2 * VIZINHANCA + 1)
      soma += le(t + VIZINHANCA + 1) - le(t - VIZINHANCA)
    }
  }
  return saida
}

/** Quanta neve há em cada ponto do ladrilho: de -0,3 em diante há floco solto, 0,8 é a beira da mancha e 1,2 é neve cheia. */
function fazerCampo(r: Rala): Float32Array {
  const cru = Float32Array.from({ length: PONTOS * PONTOS }, (_, i) => {
    const [u, v] = [(i % PONTOS) / PONTOS, Math.floor(i / PONTOS) / PONTOS]
    const x = u + fbm(u + 2 * v, v - 2 * u, 2, 2, r.semente + 31) * TORTO
    const y = v + fbm(u + 2 * v, v - 2 * u, 2, 2, r.semente + 32) * TORTO
    return TAMANHOS.reduce((s, t, k) => s + fbm(t.a * x + t.b * y, t.a * y - t.b * x, t.celulas, 1, r.semente + 20 + k) * r.pesos[k], 0)
  })
  const larga = mediaEmLinha(mediaEmLinha(cru, 1, PONTOS), PONTOS, 1)
  const campo = cru.map((c, i) => c - larga[i] * REPARTE)
  const beira = campo.slice().sort()[Math.floor((1 - r.neve) * campo.length)]
  const desvio = Math.sqrt(campo.reduce((s, c) => s + c * c, 0) / campo.length)
  return campo.map((c) => (c - beira) / desvio / r.rampa + 0.8)
}

/** A leitura do campo em qualquer (u, v), macia entre os pontos. Ele só é feito quando alguém pinta. */
function campoDaNeve(r: Rala): (u: number, v: number) => number {
  let pronto: Float32Array | null = null
  return (u, v) => {
    const campo = (pronto ??= fazerCampo(r))
    const [x, y] = [(u - Math.floor(u)) * PONTOS, (v - Math.floor(v)) * PONTOS]
    const [ix, iy] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - ix, y - iy]
    const [x0, x1] = [ix % PONTOS, (ix + 1) % PONTOS]
    const [cima, baixo] = [(iy % PONTOS) * PONTOS, ((iy + 1) % PONTOS) * PONTOS]
    return (campo[cima + x0] * (1 - fx) + campo[cima + x1] * fx) * (1 - fy) + (campo[baixo + x0] * (1 - fx) + campo[baixo + x1] * fx) * fy
  }
}

/** Folga em volta do bloco, em texels: a luz e a sombra de um texel olham os vizinhos dele. */
const FOLGA = 4
const LARGO = BLOCO + FOLGA * 2
/** A altura da neve em cada texel do bloco que está sendo pintado: 0 = terra, 1 = neve cheia. */
const camada = new Float32Array(LARGO * LARGO)

/** Um pingo de neve: onde ele cai (do meio do desenho), o meio comprimento, a meia largura, o rumo e a altura. */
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
 * Um floco em vírgula, do `tamanho` em casas do mapa: três pingos tortos deitados no vento, que emagrecem para a ponta. Quanto
 * menor, mais ralo: miúdo e gordo ao mesmo tempo, lia como arroz.
 */
function floco(sorte: Sorte, x: number, y: number, tamanho: number): Peca {
  const rumo = VENTO + entre(sorte, -0.6, 0.6)
  const vira = (sorte() < 0.7 ? 1 : -1) * entre(sorte, 0.1, 0.7)
  const alto = Math.min(0.95, 0.5 + tamanho * 6) * entre(sorte, 0.85, 1.05)
  let [a, b, r] = [0, 0, tamanho * CASA]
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
  const largas = tabelaDeRuido(18, 18, 6112)
  const miudas = tabelaDeRuido(64, 64, 6111)
  return { roida: largas.map((l, i) => l * 0.5 + miudas[i] * 0.75), fofo: subidaDe(largas, 2).map((s) => s * 1.4) }
}
/** Quantos texels a sombra anda, e para onde olhar para saber se há neve entre o texel e a luz. */
const LONGE_DA_SOMBRA = 2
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
        const sobe = limitar((camada[i + LARGO + 1] - camada[i - LARGO - 1]) * 1.1 + daTabela(fofo, x0 + x, y0 + y), -1, 1)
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
  const farelos = Array.from({ length: 5000 }, () => {
    const raio = entre(sorte, 0.01, 0.026) * CASA
    return caco(sorte() * CASAS, sorte() * CASAS, largo(sorte, 4, raio, raio * 0.75, sorte() * 3), { cor: escolher(sorte, FARELOS), alfa: entre(sorte, 0.45, 0.85), some: 0.3, para: 0.8 })
  })
  const torroes = Array.from({ length: 3400 }, () => {
    const [x, y, raio] = [sorte() * CASAS, sorte() * CASAS, entre(sorte, 0.024, 0.054) * CASA]
    const forma = largo(sorte, 5, raio, raio * entre(sorte, 0.6, 0.9), sorte() * 3)
    const tinta = { cor: escolher(sorte, TORROES), alfa: entre(sorte, 0.7, 1), some: 0.7, para: 0.66 }
    return fbm(x / CASAS, y / CASAS, 16, 2, semente + 1) < entre(sorte, 0.02, 0.2) ? [] : [sombraDoCaco(x, y, forma, SOMBRA, 0.45, 0.012 * CASA), caco(x, y, forma, tinta)]
  })
  return [...farelos, ...torroes.flat()]
}

function rala(r: Rala): CorDoChao {
  const neveEm = campoDaNeve(r)
  /** O corpo da mancha, que os flocos picotam. */
  const corpo = (x0: number, y0: number): void => {
    for (let i = 0; i < camada.length; i += 1) {
      const neve = neveEm((x0 - FOLGA + (i % LARGO)) / LADO, (y0 - FOLGA + Math.floor(i / LARGO)) / LADO)
      camada[i] = macio(limitar((neve - 0.45) / 0.7, 0, 1)) * 0.8
    }
  }
  /** Os flocos que o vento soltou das manchas. */
  const nevar = (): Peca[] => {
    const espaco = (0.13 * CASA) / CASAS
    const { pontos } = espalhar({ semente: r.semente + 10, dardos: Math.round(4 / (espaco * espaco)), grade: Math.floor(1 / espaco), raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
    const sorte = sorteador(r.semente + 11)
    return pontos.flatMap((p) => {
      const neve = neveEm(p.x, p.y)
      // O sorteio é o que tira a linha de beira: a neve acaba em flocos cada vez mais soltos. Na neve cheia eles não se veem.
      if (neve > 1.2 || neve + 0.3 < p.a) return []
      // Muito floco miúdo para cada grumo, e o grumo só perto da mancha.
      return [floco(sorte, p.x * CASAS, p.y * CASAS, 0.02 + 0.15 * limitar(neve * 1.2, 0.1, 0.8) * sorte() ** 1.6)]
    })
  }
  const chao = manto({ ...TERRA, semente: r.semente })
  const fundo: ChaoVelho['fundo'] = (bloco, x0, y0) => {
    corpo(x0, y0)
    chao(bloco, x0, y0)
  }
  return chaoVelho({ semente: r.semente, grao: 0.02, fundo, pecas: () => [...terraSolta(r.semente + 9), ...nevar(), assentar] })
}

/**
 * O que muda de um lugar do mapa para outro. Onde o desenho aparece inteiro, o chão escurece um pouco (`moita`); onde ele se
 * apaga até o `ralo`, clareia (`broto`) e vai para o `meio` da forma: neve nas duas primeiras, terra na última. O `tom` anda
 * no rumo da terra para a neve, para a passagem ler como geada. Nada disso é forte: quem tira a fileira é o ladrilho, e com a
 * `vida` fazendo tudo sobrava um borrão de sombra em volta das manchas.
 */
const daNeve = (id: string, forma: string, r: Rala, vida: Pick<VidaDoChao, 'moita' | 'meio' | 'ralo'>): DefinicaoDeTextura => ({
  ...formaDaPeca('neve-rala', 'Neve rala', id, forma, rala(r), { tom: [6, 9, 10], luz: 0.012, broto: [4, 6, 7], ...vida }),
  casas: NO_LADRILHO,
})

/**
 * As sementes saíram de uma busca por tamanhos bem misturados, sem rumo, e com o canto que a miniatura mostra (2 x 2 casas)
 * parecido com o todo. A meio a meio e a quase toda neve dividem a mesma: é a mesma neve, mais ou menos derretida, e as
 * manchas de uma casam com as da outra onde as duas se encostam.
 */
export const textura = daNeve('neve-rala', 'Meio a meio', { semente: 9049, neve: 0.37, pesos: DE_TODO_TAMANHO, rampa: 1.3 }, { moita: [-7, -9, -9], meio: rgb('#bec7d3'), ralo: 0.58 })
export const cheia = daNeve('neve-rala-cheia', 'Quase toda neve', { semente: 9049, neve: 0.68, pesos: DE_TODO_TAMANHO, rampa: 1.3 }, { moita: [-7, -9, -9], meio: NEVE, ralo: 0.36 })
export const terra = daNeve('neve-rala-terra', 'Quase toda terra', { semente: 11710, neve: 0.13, pesos: SO_MIUDAS, rampa: 1.5 }, { moita: [-11, -14, -14], meio: rgb('#a4a0ab'), ralo: 0.4 })
