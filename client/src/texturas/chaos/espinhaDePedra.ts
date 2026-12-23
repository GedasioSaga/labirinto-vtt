/**
 * ESPINHA DE PEIXE DE PEDRA (23/12/2026): blocos de 0,51 por 0,22 casa assentados em espinha de peixe, na diagonal da grade:
 * masmorra (cinza-fria), pátio (parda), salão (mármore), calçada de barro (tijolo) e a masmorra velha, com bloco faltando.
 * A espinha que o programa já tinha é de taco de madeira, e a rua de tijolos é grande, reta na grade e só vermelha.
 *
 * COMO LÊ A 25% DE ZOOM: um tecido miúdo em ziguezague; de longe vira um tom só, sem faixa e sem mancha que o olho ache duas
 * vezes.
 *
 * A CONTA DA ESPINHA. Girada 45 graus, a espinha é uma escada de blocos deitados e outra de blocos em pé, e repete andando
 * (LARGURA, LARGURA) ou (COMPRIMENTO, -COMPRIMENTO). Isso vale para qualquer comprimento e largura: por isso 26 passos por
 * 11 colunas fecham as 8 casas do ladrilho sem deformar o bloco.
 */
import { hash, rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { salteadas, volta, type Ponto } from './_lajesDeInterior'
import { entre, noRuido, olhar, porLuz, porMistura, riscar, ruidos, type Risco, type Sorte } from './_pisosDePedra'
import { BLOCO, CASAS, chaoVelho, formaDaPeca, limitar, LUZ_X, LUZ_Y, POR_CASA, puxar, TEXEL, type ChaoVelho, type CorDoChao } from './_pisosGastos'

/** Quantos passos da escada cabem na altura do ladrilho e quantas colunas na largura: daí sai o tamanho do bloco. */
const PASSOS = 26
const COLUNAS = 11
const LARGURA = (CASAS / PASSOS) * Math.SQRT1_2
const COMPRIMENTO = (CASAS / COLUNAS) * Math.SQRT1_2
/** Os que descem para a direita, e depois os que sobem. */
const FAMILIA = PASSOS * COLUNAS
const TOTAL = FAMILIA * 2
/** A borda do bloco: firme de perto, sem serrilhar. */
const MACIO = TEXEL * 1.2

/** Quanto a racha, que corta o bloco de través, olha para a luz: no que desce para a direita e no que sobe. */
const RACHA_OLHA = { desce: olhar(Math.SQRT1_2, Math.SQRT1_2), sobe: olhar(-Math.SQRT1_2, Math.SQRT1_2) } as const

/** Uma reta no tampo: para onde olha, a que distância do meio passa e quanto muda a luz do lado de lá. */
interface Talho {
  readonly na: number
  readonly nb: number
  readonly longe: number
  readonly forca: number
}

interface Bloco {
  readonly cor: Rgb
  /** Quanto o bloco inteiro puxa para a cor clara ou para a escura, e quanto ele pende para cada lado. */
  readonly tom: number
  readonly pende: Ponto
  /** Quanto recua cada lado: a ponta do começo e a do fim, e os dois compridos. A junta tem a soma de dois. */
  readonly recuos: readonly number[]
  /** O redondo de cada quina e quanto ela lascou, em casas. */
  readonly raios: readonly number[]
  readonly lascas: readonly number[]
  /** O bloco nunca assenta esquadrado: um nada de giro. */
  readonly giro: number
  /** De onde ele lê o ruído do tampo. */
  readonly deX: number
  readonly deY: number
  readonly fio: number
  /** As talhadas do ponteiro: dali em diante o tampo muda de tom, de uma vez. */
  readonly talhos: readonly Talho[]
  /** O bloco que afundou: as vizinhas jogam sombra nele. */
  readonly fundo: number
  /** A racha que o atravessa: onde ela corta o comprimento e quanto anda de viés. */
  readonly racha: { readonly onde: number; readonly vies: number; readonly risco: Risco } | null
  readonly falta: boolean
}

/** Do fundo ao torrão mais claro, e a cor da sombra em cima. */
interface Terra {
  readonly funda: Rgb
  readonly clara: Rgb
  readonly sombra: Rgb
}

interface Versao {
  readonly semente: number
  readonly tons: readonly Rgb[]
  /** Um bloco em cada vinte é bem mais escuro; e um em cada dez, nas que pedem, é de outra queima. */
  readonly escuro: Rgb
  readonly outros?: readonly Rgb[]
  readonly clara: Rgb
  readonly escura: Rgb
  /** A junta, do lado que a luz alcança e do lado de sombra. */
  readonly junta: { readonly clara: Rgb; readonly funda: Rgb }
  /** Do menor ao maior recuo de um lado e do menor ao maior redondo de uma quina, em casas. */
  readonly recuo: Ponto
  readonly raio: Ponto
  /** De cada cem quinas, quantas lascaram; de cada cem blocos, quantos afundaram e quantos racharam. */
  readonly lascadas: number
  readonly fundos: number
  readonly rachados: number
  readonly pincel: number
  /** Quanto o tom muda, no máximo, de um lado para o outro de um talho. */
  readonly talho: number
  readonly aspero: number
  /** O veio do mármore: quanto ele escurece. */
  readonly veio: number
  /** Em quantos lugares do ladrilho faltam blocos, e a terra que aparece no lugar deles. */
  readonly buracos: number
  readonly terra?: Terra
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

const resto = (n: number, m: number): number => ((n % m) + m) % m

/** O meio de cada bloco no ladrilho, em casas. */
function meioDoBloco(i: number): Ponto {
  const [k, m] = [Math.floor((i % FAMILIA) / COLUNAS), i % COLUNAS]
  const [s, t] = i < FAMILIA ? [(m + 0.5) * COMPRIMENTO + k * LARGURA, (k + 0.5) * LARGURA - m * COMPRIMENTO] : [(m + 1) * COMPRIMENTO + (k + 0.5) * LARGURA, (k + 1) * LARGURA - (m + 0.5) * COMPRIMENTO]
  return [resto((s - t) * Math.SQRT1_2, CASAS), resto((s + t) * Math.SQRT1_2, CASAS)]
}

/** Os blocos que saíram: em cada lugar, de um a cinco que se tocam. */
function tirar(v: Versao, meios: readonly Ponto[], sorte: Sorte): ReadonlySet<number> {
  const saiu = new Set<number>()
  for (const centro of salteadas(meios, v.buracos, v.semente + 5)) {
    const longe = (i: number): number => Math.hypot(volta(meios[i][0] - meios[centro][0]), volta(meios[i][1] - meios[centro][1]))
    const fila = meios.map((_, i) => i).sort((a, b) => longe(a) - longe(b))
    for (const i of fila.slice(0, 1 + Math.floor(sorte() * sorte() * 5))) saiu.add(i)
  }
  return saiu
}

/** Um ou dois talhos, cada um passando perto do meio do bloco: dão os dois ou três tons do tampo, de beira firme. */
function talhar(v: Versao, sorte: Sorte): readonly Talho[] {
  return Array.from({ length: sorte() < 0.45 ? 2 : 1 }, () => {
    const rumo = entre(sorte, 0, Math.PI * 2)
    const [na, nb] = [Math.cos(rumo), Math.sin(rumo)]
    return { na, nb, longe: na * entre(sorte, -0.17, 0.17) + nb * entre(sorte, -0.05, 0.05), forca: entre(sorte, 0.4, 1) * v.talho * (sorte() < 0.5 ? -1 : 1) }
  })
}

function assentar(v: Versao): readonly Bloco[] {
  const sorte = sorteador(v.semente)
  const meios = Array.from({ length: TOTAL }, (_, i) => meioDoBloco(i))
  const saiu = tirar(v, meios, sorte)
  const escuros = salteadas(meios, Math.round(TOTAL / 20), v.semente + 1)
  const outros = salteadas(meios, v.outros === undefined ? 0 : Math.round(TOTAL / 10), v.semente + 2)
  const fundos = salteadas(meios, Math.round((TOTAL * v.fundos) / 100), v.semente + 3)
  const rachados = salteadas(meios, Math.round((TOTAL * v.rachados) / 100), v.semente + 4)
  return meios.map((_, i): Bloco => {
    const tons = outros.has(i) && v.outros !== undefined ? v.outros : v.tons
    const fundo = fundos.has(i) ? entre(sorte, 0.5, 1) : 0
    return {
      cor: escuros.has(i) ? v.escuro : tons[Math.floor(sorte() * tons.length)],
      tom: entre(sorte, -0.1, 0.1) - fundo * 0.16,
      pende: [entre(sorte, -0.3, 0.1), entre(sorte, -0.5, 0.2)],
      recuos: [0, 1, 2, 3].map(() => entre(sorte, v.recuo[0], v.recuo[1])),
      raios: [0, 1, 2, 3].map(() => entre(sorte, v.raio[0], v.raio[1])),
      lascas: [0, 1, 2, 3].map(() => (sorte() * 100 < v.lascadas ? entre(sorte, 0.016, 0.05) : 0)),
      giro: entre(sorte, -0.02, 0.02),
      deX: Math.floor(hash(i, 1, v.semente) * 256),
      deY: Math.floor(hash(i, 2, v.semente) * 256),
      fio: entre(sorte, 0.4, 1),
      talhos: talhar(v, sorte),
      fundo,
      racha: rachados.has(i) ? { onde: entre(sorte, -0.17, 0.17), vies: entre(sorte, -0.7, 0.7), risco: { meia: entre(sorte, 0.004, 0.007), macio: MACIO, olha: i < FAMILIA ? RACHA_OLHA.desce : RACHA_OLHA.sobe, clara: v.clara, escura: v.junta.funda } } : null,
      falta: saiu.has(i),
    }
  })
}

/** Quanto a borda serpenteia junto com a da vizinha e quanto ela é roída sozinha, em casas. */
const TREME = 0.022
const ROIDO = 0.012
/** A largura do chanfro e a força dele na luz e na sombra. */
const CHANFRO = { largura: 0.026, claro: 0.08, escuro: 0.34 } as const
/** O fio de luz, da beira para dentro, em casas: dá quase 1 px a 64 por casa. */
const FIO = { cheio: 0.006, some: 0.018, forca: 0.9 } as const
/** Quanto o bloco sobe do chão do buraco: a sombra das vizinhas anda isto, em casas. */
const DEGRAU = 0.07

/**
 * O último ponto medido: onde ele cai no bloco, a partir do meio, ao comprido (0) e de través (1), e quanto a beira mais
 * perto olha para a luz (2) e para onde ela olha no chão (3 e 4). É uma lista fixa porque isto roda um milhão de vezes por
 * ladrilho.
 */
const ponto = new Float64Array(5)

/** O número do bloco que está no ponto, em casas. */
function achar(x: number, y: number): number {
  const s = (x + y) * Math.SQRT1_2
  const t = (y - x) * Math.SQRT1_2
  let m = Math.floor((s - t) / (2 * COMPRIMENTO))
  const anda = m * COMPRIMENTO
  let k = Math.floor((t + anda) / LARGURA)
  let ao = s - k * LARGURA - anda
  let de = t + anda - k * LARGURA
  let sobe = 0
  if (ao >= COMPRIMENTO) {
    const j = Math.floor((s - COMPRIMENTO - anda) / LARGURA)
    ao = t + COMPRIMENTO + anda - (j + 1) * LARGURA
    if (ao >= 0) {
      // O bloco que sobe, encostado na ponta dos que descem.
      k = j
      de = s - COMPRIMENTO - anda - k * LARGURA
      sobe = FAMILIA
    } else {
      m += 1
      k = Math.floor((t + anda + COMPRIMENTO) / LARGURA)
      ao = s - k * LARGURA - anda - COMPRIMENTO
      de = t + anda + COMPRIMENTO - k * LARGURA
    }
  }
  ponto[0] = ao - COMPRIMENTO / 2
  ponto[1] = de - LARGURA / 2
  return sobe + resto(k, PASSOS) * COLUNAS + resto(m, COLUNAS)
}

/** A distância do ponto até a beira do bloco: positiva em cima da pedra, negativa na junta. */
function dentro(p: Bloco, desce: boolean): number {
  const a = ponto[0] + ponto[1] * p.giro
  const b = ponto[1] - ponto[0] * p.giro
  const fim = a < 0 ? 0 : 1
  const baixo = b < 0 ? 0 : 1
  const quina = fim * 2 + baixo
  const qa = (a < 0 ? -a : a) - COMPRIMENTO / 2 + p.recuos[fim]
  const qb = (b < 0 ? -b : b) - LARGURA / 2 + p.recuos[2 + baixo]
  const raio = p.raios[quina]
  let na = 0
  let nb = 0
  let fora = 0
  if (qa > -raio && qb > -raio) {
    const h = Math.sqrt((qa + raio) * (qa + raio) + (qb + raio) * (qb + raio))
    fora = h - raio
    na = (qa + raio) / h
    nb = (qb + raio) / h
  } else if (qa > qb) {
    fora = qa
    na = 1
  } else {
    fora = qb
    nb = 1
  }
  const lasca = p.lascas[quina]
  if (lasca > 0 && qa * 0.8 + qb * 0.6 + lasca > fora) {
    fora = qa * 0.8 + qb * 0.6 + lasca
    na = 0.8
    nb = 0.6
  }
  const ao = a < 0 ? -na : na
  const de = b < 0 ? -nb : nb
  // Os dois eixos do bloco descem; no que sobe, o comprido vai para a esquerda.
  ponto[3] = (desce ? ao - de : de - ao) * Math.SQRT1_2
  ponto[4] = (ao + de) * Math.SQRT1_2
  ponto[2] = olhar(ponto[3], ponto[4])
  return -fora
}

function espinha(v: Versao): CorDoChao {
  let blocos: readonly Bloco[] = []
  const temPedra = (x: number, y: number): number => {
    const qual = achar(x, y)
    return blocos[qual].falta ? 0 : limitar(0.5 + dentro(blocos[qual], qual < FAMILIA) / 0.02, 0, 1)
  }

  /** A terra solta no lugar do bloco que saiu: os torrões e a sombra das vizinhas de cima. */
  const porTerra = (tela: Float32Array, i: number, t: Terra, x: number, y: number, X: number, Y: number): void => {
    const { onda, quebra, relevo } = ruidos()
    const cai = Math.max(temPedra(x + LUZ_X * DEGRAU, y + LUZ_Y * DEGRAU) * 0.7, temPedra(x + LUZ_X * DEGRAU * 0.45, y + LUZ_Y * DEGRAU * 0.45))
    porMistura(tela, i, t.funda, t.clara, limitar(0.45 + noRuido(onda, X + 60, Y + 20) * 1.1 + noRuido(quebra, X * 3 + 50, Y * 3) * 1.2, 0, 1), 1 + noRuido(relevo, X, Y) * 0.16)
    puxar(tela, i, t.sombra[0], t.sombra[1], t.sombra[2], cai * 0.85)
  }

  const fundo: ChaoVelho['fundo'] = ({ tela }, x0, y0) => {
    if (blocos.length === 0) blocos = assentar(v)
    const { pincel, onda, quebra, relevo } = ruidos()
    const { junta, terra } = v
    for (let q = 0; q < BLOCO * BLOCO; q += 1) {
      const X = x0 + (q & (BLOCO - 1))
      const Y = y0 + (q >> 6)
      const x = (X + 0.5) * TEXEL + noRuido(onda, X, Y) * TREME
      const y = (Y + 0.5) * TEXEL + noRuido(onda, X + 37, Y + 101) * TREME
      const qual = achar(x, y)
      const p = blocos[qual]
      const i = q * 3
      const grao = noRuido(relevo, X, Y)
      if (p.falta && terra !== undefined) {
        porTerra(tela, i, terra, x, y, X, Y)
        continue
      }
      const a = ponto[0]
      const b = ponto[1]
      const borda = dentro(p, qual < FAMILIA) + noRuido(onda, X + p.deX, Y + p.deY) * ROIDO
      const olha = ponto[2]
      const cobre = limitar(0.5 + borda / MACIO, 0, 1)
      if (cobre < 1) {
        // Na beira do buraco a terra chega até a pedra: com a junta em volta, ele lia como um bloco de madeira.
        if (terra !== undefined && blocos[achar(x + ponto[3] * 0.03, y + ponto[4] * 0.03)].falta) porTerra(tela, i, terra, x, y, X, Y)
        // A junta é mais funda na quina gasta, longe das duas beiras.
        else porMistura(tela, i, junta.funda, junta.clara, limitar(0.6 + olha * 0.35 + borda * 26 + noRuido(onda, X + 90, Y + 13) * 0.7, 0, 1), 1 + grao * 0.1)
      }
      if (cobre === 0) continue
      const u = (a * POR_CASA + p.deX) | 0
      const w = (b * POR_CASA + p.deY) | 0
      const risca = noRuido(pincel, u, w)
      let luz = p.tom + p.pende[0] * a + p.pende[1] * b + risca * v.pincel + grao * v.aspero
      const torto = noRuido(quebra, X * 2 + p.deX, Y * 2 + p.deY) * 0.06
      for (let k = 0; k < p.talhos.length; k += 1) {
        const t = p.talhos[k]
        luz += limitar(0.5 + (t.na * a + t.nb * b - t.longe + torto) / MACIO, 0, 1) * t.forca
      }
      if (v.veio > 0) {
        const linha = noRuido(onda, u + 70, w + (u >> 1))
        luz -= limitar(1 - (linha < 0 ? -linha : linha) / 0.035, 0, 1) * limitar(0.4 + risca * 2.4, 0, 1) * v.veio
      }
      if (borda < CHANFRO.largura) {
        const k = 1 - Math.max(0, borda) / CHANFRO.largura
        luz += olha * k * k * (olha > 0 ? CHANFRO.claro * (1 - p.fundo) : CHANFRO.escuro)
      }
      if (olha > 0) {
        if (p.fundo > 0) luz -= limitar(1 - borda / (DEGRAU * 0.7 * olha), 0, 1) * p.fundo * 0.6
        else if (borda < FIO.some) luz += FIO.forca * p.fio * olha * limitar(borda / FIO.cheio, 0, 1) * limitar((FIO.some - borda) / (FIO.some - FIO.cheio), 0, 1) * limitar(0.75 + noRuido(onda, u + 11, w + 5) * 2, 0, 1)
      }
      porLuz(tela, i, p.cor, v.clara, v.escura, luz, cobre)
      if (p.racha !== null) riscar(tela, i, a - p.racha.onde + b * p.racha.vies + noRuido(onda, X + p.deY, Y + p.deX) * 0.05, p.racha.risco, cobre)
    }
  }
  return chaoVelho({ semente: v.semente, grao: 0.01, fundo, pecas: () => [] })
}

const FRIA: Versao = {
  semente: 9311,
  tons: ['#76737f', '#6e6b78', '#7d7a86', '#878490'].map(rgb),
  escuro: rgb('#5b5865'),
  clara: rgb('#aaa7b4'),
  escura: rgb('#464350'),
  junta: { clara: rgb('#605d67'), funda: rgb('#413e47') },
  recuo: [0, 0.007],
  raio: [0.016, 0.042],
  lascadas: 12,
  fundos: 5,
  rachados: 3,
  pincel: 0.08,
  talho: 0.12,
  aspero: 0.03,
  veio: 0,
  buracos: 0,
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-5, -5, -4], broto: [5, 5, 4], meio: rgb('#75727e'), ralo: 1 },
}

const PARDA: Versao = {
  ...FRIA,
  semente: 9321,
  tons: ['#8a8272', '#968d79', '#7d7565', '#857e71'].map(rgb),
  escuro: rgb('#6c6556'),
  clara: rgb('#bbb29b'),
  escura: rgb('#575042'),
  junta: { clara: rgb('#706959'), funda: rgb('#4c463a') },
  vida: { tom: [5, 3, -4], luz: 0.02, moita: [-6, -5, -5], broto: [5, 5, 3], meio: rgb('#857d6d'), ralo: 1 },
}

const MARMORE: Versao = {
  ...FRIA,
  semente: 9331,
  tons: ['#cac6be', '#c0bbb1', '#d2cec7', '#c5c3bd'].map(rgb),
  escuro: rgb('#b0aaa0'),
  clara: rgb('#e6e3dc'),
  escura: rgb('#9a948a'),
  junta: { clara: rgb('#a8a297'), funda: rgb('#7b756a') },
  recuo: [-0.001, 0.0045],
  raio: [0.01, 0.028],
  lascadas: 6,
  fundos: 0,
  rachados: 2,
  talho: 0.08,
  aspero: 0.015,
  veio: 0.36,
  vida: { tom: [4, 3, -3], luz: 0.015, moita: [-5, -5, -5], broto: [4, 4, 3], meio: rgb('#c5c1b9'), ralo: 1 },
}

const TIJOLO: Versao = {
  ...FRIA,
  semente: 9341,
  tons: ['#a8654a', '#98583f', '#b56e52', '#9f5d49'].map(rgb),
  escuro: rgb('#7b4637'),
  outros: ['#7d4a4a', '#71606a', '#85504b'].map(rgb),
  clara: rgb('#cd9172'),
  escura: rgb('#6a3b2d'),
  junta: { clara: rgb('#6f4c3e'), funda: rgb('#432c26') },
  fundos: 4,
  vida: { tom: [6, 1, -3], luz: 0.02, moita: [-6, -5, -4], broto: [5, 4, 3], meio: rgb('#9a5e48'), ralo: 1 },
}

const GASTA: Versao = {
  ...FRIA,
  semente: 9351,
  recuo: [0, 0.0055],
  raio: [0.018, 0.05],
  lascadas: 20,
  fundos: 8,
  rachados: 8,
  buracos: 22,
  terra: { funda: rgb('#55463a'), clara: rgb('#7a6551'), sombra: rgb('#382e28') },
}

const forma = (id: string, nome: string, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('espinha-de-pedra', 'Espinha de peixe de pedra', id, nome, espinha(v), v.vida)

export const textura = forma('espinha-de-pedra', 'Cinza-fria', FRIA)
export const parda = forma('espinha-de-pedra-parda', 'Parda', PARDA)
export const marmore = forma('espinha-de-pedra-marmore', 'Mármore', MARMORE)
export const tijolo = forma('espinha-de-pedra-tijolo', 'Tijolo de barro', TIJOLO)
export const gasta = forma('espinha-de-pedra-gasta', 'Gasta', GASTA)
