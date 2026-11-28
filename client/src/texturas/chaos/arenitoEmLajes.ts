import { empacotar, fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * ARENITO EM LAJES (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Deserto;
 * cartão Pisos de pedra): o chão de pátio e de rua das cidades do deserto. Lajes de arenito cor de mel, compridas e
 * de tamanhos variados, assentadas em FIADAS DESENCONTRADAS de alturas diferentes (o que a separa da Laje de templo,
 * de lajes iguais de 2 x 2 casas em grade reta e cor bege). As JUNTAS são largas e cheias de AREIA clara, não de
 * terra escura; o vento gastou as bordas, abriu os POROS do arenito (as covinhas, mais fundas num lado da laje que
 * no outro) e deixou MONTINHOS DE AREIA soltos em cima das lajes, com a ondinha do vento.
 *
 * O desenho das fiadas sai de uma tabela feita uma vez, ao carregar: por ponto é só achar a fiada e a laje (poucas
 * comparações), a borda da laje e três ruídos, como na Laje de templo.
 */

const CASAS = 8
/** As fiadas: a altura de cada uma, em casas (somam as 8 do ladrilho). */
const ALTURAS_DAS_FIADAS: readonly number[] = [1.1, 0.8, 1.05, 1.2, 0.85, 1, 0.9, 1.1]
/** O comprimento de cada laje, em casas: do menor ao maior. */
const COMPRIMENTO = [0.95, 2.3] as const
/** Meia junta de cada laje, em casas: larga, cheia de areia. */
const MEIA_JUNTA = [0.045, 0.065] as const
/** O raio do canto gasto, em casas. */
const CANTO = [0.07, 0.2] as const
/** O quanto a borda serpenteia (gasta e lascada), em casas: abaixo da meia junta, para a laje não passar da fiada. */
const TORCAO = { larga: 0.02, miuda: 0.006 } as const
/** O ombro gasto: da borda até `largura` casas para dentro a laje desce; a inclinação na borda. */
const OMBRO = { largura: 0.12, inclinacao: 0.34 } as const
const TORTO = 0.03
const LUZ_DO_RELEVO = 0.26
/** A passagem macia da laje para a junta, em casas a partir da borda. */
const PASSAGEM = { dentro: -0.014, fora: 0.012 } as const
/** As camadas do arenito: faixas por casa (deitadas, ao longo da fiada) e a força, fraca para não listrar. */
const CAMADAS = { porCasa: 2.2, forca: 0.022 } as const
/** Os poros que o vento abriu: a densidade (células por lado do ladrilho), o limiar do ruído e o quanto escurecem. */
const POROS = { celulas: 160, limiar: 0.83, forca: 0.32 } as const
/** Os montinhos de areia em cima das lajes: o limiar do ruído largo (mais alto = menos areia) e a ondinha. */
const AREIA = { limiar: 0.42, macio: 0.18, onda: 0.022, cobre: 0.8 } as const
/** As ondinhas do vento: quantas cabem no ladrilho de lado e de alto (inteiras, para emendar). */
const ONDAS = { u: 20, v: 14 } as const

/** Arenito cor de mel, contido (o mais forte fica longe do teto de croma, mesmo na luz). */
const TONS: readonly Rgb[] = [rgb('#c2a585'), rgb('#bda07f'), rgb('#c6ab8b'), rgb('#b99c7c'), rgb('#c0a381'), rgb('#b69b7d')]
/** A areia da junta: mais clara e mais amarela que a pedra; a dos montinhos, um nada mais funda (não acende). */
const COR_DA_AREIA = rgb('#cdb690')
const COR_DO_MONTE = rgb('#c6ab84')
/** O fundo da junta, onde a areia é rasa e faz sombra na beira da laje. */
const COR_DO_FUNDO = rgb('#9c8466')
/** O escuro dos poros. */
const COR_DO_PORO = rgb('#8e7458')

/** Ruído de valor sem período (período enorme): para o que é medido dentro da laje e não no ladrilho. */
const SEM_PERIODO = 1 << 20

interface Fiada {
  /** Onde começa e onde acaba (casas, de cima para baixo). */
  readonly y0: number
  readonly y1: number
  /** O quanto a fiada corre para o lado (casas), e onde começa cada laje a partir dele (o fim é o começo da próxima). */
  readonly desloca: number
  readonly cortes: readonly number[]
}

/**
 * As fiadas do ladrilho: em cada uma, lajes de comprimento sorteado que somam as 8 casas (a última leva o resto; se o
 * resto é curto, ela junta com a de antes), começando num ponto sorteado: o ladrilho emenda sem costura.
 */
const FIADAS: readonly Fiada[] = (() => {
  const fiadas: Fiada[] = []
  let y = 0
  ALTURAS_DAS_FIADAS.forEach((altura, j) => {
    const cortes = [0]
    let x = 0
    for (let i = 0; i < 12; i += 1) {
      const comprimento = COMPRIMENTO[0] + (COMPRIMENTO[1] - COMPRIMENTO[0]) * hash(j, i, 3101)
      if (x + comprimento > CASAS - COMPRIMENTO[0]) break
      x += comprimento
      cortes.push(x)
    }
    cortes.push(CASAS)
    fiadas.push({ y0: y, y1: y + altura, desloca: hash(j, 99, 3102) * CASAS, cortes })
    y += altura
  })
  return fiadas
})()

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** A fiada do y (casas, 0 a 8). */
function fiadaDo(y: number): number {
  for (let j = 0; j < FIADAS.length - 1; j += 1) if (y < FIADAS[j].y1) return j
  return FIADAS.length - 1
}

/**
 * A cor do arenito em lajes no ponto (u, v) do ladrilho.
 */
export function texturaArenitoEmLajes(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const X = uu * CASAS
  const Y = vv * CASAS
  const j = fiadaDo(Y)
  const f = FIADAS[j]
  const xx = naVolta((X - f.desloca) / CASAS) * CASAS
  let i = 0
  while (i < f.cortes.length - 2 && xx >= f.cortes[i + 1]) i += 1
  const comprimento = f.cortes[i + 1] - f.cortes[i]
  const altura = f.y1 - f.y0
  const laje = j * 16 + i
  // O ponto na laje, em casas a partir do meio, com a borda gasta e lascada.
  const px = xx - (f.cortes[i] + comprimento / 2)
  const py = Y - (f.y0 + altura / 2)
  const torceX = fbm(uu, vv, 16, 2, 3104) * TORCAO.larga + fbm(uu, vv, 64, 1, 3105) * TORCAO.miuda
  const torceY = fbm(uu, vv, 16, 2, 3106) * TORCAO.larga + fbm(uu, vv, 64, 1, 3107) * TORCAO.miuda
  const meiaJunta = MEIA_JUNTA[0] + (MEIA_JUNTA[1] - MEIA_JUNTA[0]) * hash(laje, 0, 3101)
  const ax = comprimento / 2 - meiaJunta
  const ay = altura / 2 - meiaJunta
  const r = Math.min(CANTO[0] + (CANTO[1] - CANTO[0]) * hash(laje, 1, 3101), ay * 0.8)
  const dx = px + torceX
  const dy = py + torceY
  const qx = Math.abs(dx) - (ax - r)
  const qy = Math.abs(dy) - (ay - r)
  const ox = Math.max(qx, 0)
  const oy = Math.max(qy, 0)
  const fora = Math.sqrt(ox * ox + oy * oy)
  // Distância assinada à borda (negativa dentro) e o rumo para fora dela.
  const borda = fora + Math.min(Math.max(qx, qy), 0) - r
  let nx = 0
  let ny = 0
  if (fora > 0) {
    nx = (Math.sign(dx) * ox) / fora
    ny = (Math.sign(dy) * oy) / fora
  } else if (qx > qy) nx = Math.sign(dx)
  else ny = Math.sign(dy)

  let c = TONS[Math.floor(hash(laje, 2, 3101) * TONS.length) % TONS.length]
  // As camadas do arenito, fracas e tortas, ao longo da fiada; as manchas largas e o grão.
  const camada = py * CAMADAS.porCasa + fbm(uu, vv, 8, 2, 3108) * 0.8
  const faixa = valor(camada, laje, SEM_PERIODO, 3109) - 0.5
  const grao = valor(uu * 256, vv * 256, 256, 3110)
  c = luz(c, faixa * CAMADAS.forca + fbm(uu, vv, 8, 2, 3111) * 0.035 + (hash(laje, 4, 3101) - 0.5) * 0.06 + (grao - 0.5) * 0.04)
  // Os poros que o vento abriu: covinhas escuras com a beira de cima clara, mais num lado da laje que no outro.
  const ladoGasto = hash(laje, 7, 3101) < 0.5 ? px : -px
  const poro = valor(uu * POROS.celulas, vv * POROS.celulas, POROS.celulas, 3112)
  const fundoDoPoro = passoSuave(POROS.limiar, POROS.limiar + 0.08, poro) * passoSuave(-comprimento * 0.5, comprimento * 0.3, ladoGasto)
  if (fundoDoPoro > 0) c = misturar(c, COR_DO_PORO, fundoDoPoro * POROS.forca)
  // O ombro gasto pega a luz de cima à esquerda; a laje inteira um nada torta.
  const ombro = OMBRO.inclinacao * (1 - passoSuave(0, OMBRO.largura, -borda))
  const dhx = -nx * ombro + (hash(laje, 5, 3101) - 0.5) * 2 * TORTO
  const dhy = -ny * ombro + (hash(laje, 6, 3101) - 0.5) * 2 * TORTO
  c = luz(c, (luzNaInclinacao(dhx, dhy) - LUZ_NO_PLANO) * LUZ_DO_RELEVO)
  // A junta: o fundo escuro rente à beira da laje e a areia clara no meio dela.
  const naJunta = passoSuave(PASSAGEM.dentro, PASSAGEM.fora, borda)
  if (naJunta > 0) {
    const noMeio = passoSuave(0.005, meiaJunta * 0.9, borda)
    const junta = misturar(COR_DO_FUNDO, COR_DA_AREIA, noMeio)
    c = misturar(c, luz(junta, (grao - 0.5) * 0.06), naJunta)
  }
  // Os montinhos de areia soltos por cima de tudo, de beira macia, com a ondinha do vento.
  const monte = fbm(uu, vv, 4, 3, 3113) + fbm(uu, vv, 16, 1, 3114) * 0.25
  const naAreia = passoSuave(AREIA.limiar, AREIA.limiar + AREIA.macio, monte)
  if (naAreia <= 0) return empacotar(c)
  const onda = Math.sin(2 * Math.PI * (ONDAS.u * uu + ONDAS.v * vv) + fbm(uu, vv, 8, 1, 3115) * 4) * AREIA.onda
  return empacotar(misturar(c, luz(COR_DO_MONTE, onda + (grao - 0.5) * 0.05), naAreia * AREIA.cobre))
}
