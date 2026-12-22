/**
 * REDEMOINHO (22/12/2026, família "Tentáculos e mar bravo" do item 16 do goal): a água que gira e desce por um buraco. É
 * grande e vira o centro do mapa: serve de 4 a 20 casas, no mar, no lago, no rio fundo e, na versão de lava, no vulcão.
 *
 * COMO LÊ DE LONGE (25%): três braços largos, claros na crista e fundos nas costas, que fecham em espiral num miolo quase
 * preto. O olho cai no miolo primeiro; por isso é a única coisa escura e firme da peça, com a espuma quebrando na beira.
 *
 * NÃO TEM CONTORNO E NÃO ACABA EM BORDA: os braços se desfazem em fiapos transparentes na água do mapa, seja ela qual for.
 *
 * COMO É FEITO, em duas camadas, porque uma delas pode girar (`ANIMACAO_DO_REDEMOINHO`, o mesmo animador do portal):
 * - a PARADA: a mancha de água funda, o buraco e a luz do funil. O funil é uma encosta que desce para o miolo: o lado de
 *   baixo à direita olha para a luz e clareia, o de cima à esquerda escurece. Luz não gira, então ela mora aqui;
 * - a que GIRA: os braços, os fios e a espuma, redondos em volta do miolo, sem luz nenhuma. A volta é no sentido do
 *   relógio, que é o que faz a espiral entrar, e não sair.
 * A imagem inteira é uma camada por cima da outra, numa peça só do motor: duas do tamanho do mapa dobrariam o tempo. O que é
 * liso (a mancha e os braços) sai de uma grade fina, e só os fios e a espuma são pintados pixel a pixel. A espuma do miolo
 * vai numa pecinha à parte: o registro dos móveis que mexem confere que a imagem inteira tem tantas peças do motor quanto a
 * parada e a que gira somadas.
 *
 * O miolo fica um pouco fora do meio da mancha: no meio exato a peça lia como alvo. A espiral é a logarítmica do portal,
 * mais fechada; aberta, os braços liam como pás de ventilador.
 *
 * A peça é redonda e cresce com o menor lado da pegada. As grossuras dos fios crescem menos que ela: em 20 casas entram
 * mais fios, e não fios mais grossos. Sem lugar de material.
 *
 * O raso (de rio), os três caracóis e o de lava estão em `versoes/redemoinhoVersoes.ts`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import {
  acertarGrade, CHEIA, cobrir, colunaNaGrade, ESPUMA, gradeVazia, limitar, linhaNaGrade, liso, MAR, porEspuma, tecerEspuma, VOLTA,
  type GradeDaImagem, type Pincelada, type TintaDaEspuma,
} from './apoioDoMarBravo'

// ---------- as medidas (px do desenho de 8 x 8 casas, meio da pegada em 0, 0) ----------

const RAIO = 224
/** Onde fica o miolo: fora do meio, para baixo e para a direita. */
const MIOLO = { x: 13, y: 9 } as const
/** O raio da camada que gira: girada em volta do miolo, ela nunca passa da pegada. */
const RAIO_QUE_GIRA = RAIO - Math.hypot(MIOLO.x, MIOLO.y) - 3
/** Quanto da pegada o disco ocupa: a beira dele é transparente, e chegar até a borda só custava tempo de pintar. */
const NA_PEGADA = 0.95

/** O giro da peça na tela: pivô no miolo, em fração da pegada quadrada. Devagar: uma volta a cada 26 s. */
export const ANIMACAO_DO_REDEMOINHO: AnimacaoDoMovel = {
  animador: 'girar',
  pivo: { x: 0.5 + (NA_PEGADA * MIOLO.x) / (2 * RAIO), y: 0.5 + (NA_PEGADA * MIOLO.y) / (2 * RAIO) },
  periodoMs: 26_000,
}

// ---------- o que muda de uma versão para outra ----------

export interface JeitoDoRedemoinho {
  readonly sem: number
  readonly bracos: number
  /** Quantos radianos a espiral anda cada vez que o raio cresce `e` vezes: maior = mais fechada. */
  readonly torce: number
  /** O raio do buraco (px do desenho). 0 = sem buraco. */
  readonly buraco: number
  /** A mancha parada: a cor de fora, a de perto do miolo, a do miolo e a força dela. */
  readonly fora: Rgb
  readonly dentro: Rgb
  readonly miolo: Rgb
  readonly mancha: number
  /** As três faixas de um braço, da crista às costas, com a força de cada uma. */
  readonly faixas: readonly [readonly [Rgb, number], readonly [Rgb, number], readonly [Rgb, number]]
  readonly espuma: TintaDaEspuma
  /** Quantos fios, e a força deles. */
  readonly fios: number
  readonly forcaDosFios: number
  /** De 0 a 1: as placas de crosta que boiam nas costas dos braços (a lava). */
  readonly crosta?: Rgb
  /** De 0 a 1: quanto a cor brilha sozinha. */
  readonly acesa?: number
}

/** O mais escuro que o motor deixa um pixel ser (`PISO_DE_LUZ`): abaixo disto ele chapava o buraco numa cor só. */
const MIOLO_ESCURO: Rgb = rgb('#1b4151')

const DE_MAR: JeitoDoRedemoinho = {
  sem: 11,
  bracos: 3,
  torce: 3.05,
  buraco: 29,
  fora: MAR.meio,
  dentro: misturar(MAR.vulto, MAR.meio, 0.25),
  miolo: MIOLO_ESCURO,
  mancha: 0.8,
  faixas: [[MAR.claro, 0.78], [MAR.meio, 0.5], [MAR.vulto, 0.62]],
  espuma: ESPUMA,
  fios: 104,
  forcaDosFios: 0.6,
}

// ---------- a tinta que corre com a água ----------

/** Um ruído comprido ao longo da corrente e fino de través, que dá a volta sem emenda. */
const COLUNAS_DA_CORRENTE = 512
const LINHAS_DA_CORRENTE = 32
/** Quantas ondas de tinta cabem numa volta (grossas e finas) e quantas ao longo do braço. */
const RISCAS = [[26, 2.1, 0.62], [71, 3.4, 0.38]] as const

function tecerCorrente(sem: number): Float32Array {
  const T = new Float32Array(COLUNAS_DA_CORRENTE * LINHAS_DA_CORRENTE)
  RISCAS.forEach(([naVolta, aoLongo, peso], q) => {
    const altura = Math.ceil((LINHAS_DA_CORRENTE / 8) * aoLongo) + 2
    const nos = Float32Array.from({ length: altura * naVolta }, (_, o) => hash(o % naVolta, Math.floor(o / naVolta), sem * 31 + q) - 0.5)
    for (let l = 0, o = 0; l < LINHAS_DA_CORRENTE; l += 1) {
      const v = (l / 8) * aoLongo
      const j = Math.floor(v)
      const fv = passoSuave(0, 1, v - j)
      const [cima, baixo] = [j * naVolta, (j + 1) * naVolta]
      for (let k = 0; k < COLUNAS_DA_CORRENTE; k += 1, o += 1) {
        const u = (k / COLUNAS_DA_CORRENTE) * naVolta
        const i = Math.floor(u)
        const n = (i + 1) % naVolta
        const fu = passoSuave(0, 1, u - i)
        const emCima = nos[cima + i] + (nos[cima + n] - nos[cima + i]) * fu
        const embaixo = nos[baixo + i] + (nos[baixo + n] - nos[baixo + i]) * fu
        T[o] += (emCima + (embaixo - emCima) * fv) * peso
      }
    }
  })
  return T
}

/** Lê a corrente em `volta` (0 a 1) e `longe` (o logaritmo do raio, em oitavos por linha da tabela). */
function lerCorrente(T: Float32Array, volta: number, longe: number): number {
  const u = volta * COLUNAS_DA_CORRENTE
  const i = u | 0
  const fu = u - i
  const a = i & (COLUNAS_DA_CORRENTE - 1)
  const b = (i + 1) & (COLUNAS_DA_CORRENTE - 1)
  let v = longe * 8 + 8
  v = v < 0 ? 0 : v > LINHAS_DA_CORRENTE - 1.001 ? LINHAS_DA_CORRENTE - 1.001 : v
  const j = v | 0
  const o = j * COLUNAS_DA_CORRENTE
  const emCima = T[o + a] + (T[o + b] - T[o + a]) * fu
  const n = o + COLUNAS_DA_CORRENTE
  return emCima + (T[n + a] + (T[n + b] - T[n + a]) * fu - emCima) * (v - j)
}

// ---------- as camadas ----------

/** Pinta por cima do que o ponto já tem. */
type Camada = (x: number, y: number, s: Float32Array) => void

/** De que ponto do raio em diante tudo some, haja o que houver: sem isso, a beira do disco cortava a cor num arco. */
const ANTES_DA_BEIRA = 0.86
/** Quanto a encosta do funil clareia de um lado e escurece do outro. */
const LUZ_DO_FUNIL = 0.34

/** A mancha de água funda, a luz do funil e o buraco. */
function camadaParada(c: ContextoDoMovel, q: JeitoDoRedemoinho, k: number): Camada {
  const R = RAIO * k
  const luz = luzNaCoisa(c.giro, 0)
  const [mx, my] = [MIOLO.x * k, MIOLO.y * k]
  const rb = q.buraco * k
  const tinta: [number, number, number] = [0, 0, 0]
  return (x, y, s) => {
    const doMeio = Math.sqrt(x * x + y * y) / R
    const longe = doMeio + ruido((x * 0.013) / k + q.sem, (y * 0.013) / k) * 0.34
    const a = q.mancha * passoSuave(1.02, 0.46, longe) * passoSuave(1, ANTES_DA_BEIRA, doMeio)
    const [dx, dy] = [x - mx, y - my]
    const r = Math.sqrt(dx * dx + dy * dy) || 1
    const perto = passoSuave(0.62, 0.1, r / R)
    // O lado de lá da luz é o que olha para ela.
    const encosta = (-(dx * luz[0] + dy * luz[1]) / r) * passoSuave(0.7, 0.14, r / R) * LUZ_DO_FUNIL
    const alvo = encosta > 0 ? q.faixas[0][0] : q.miolo
    const forca = encosta < 0 ? -encosta * 1.5 : encosta
    for (let i = 0; i < 3; i += 1) {
      const base = q.fora[i] + (q.dentro[i] - q.fora[i]) * perto
      tinta[i] = base + (alvo[i] - base) * forca
    }
    cobrir(s, tinta, a)
    // O buraco não tem beira: a água vai escurecendo enquanto desce, mais depressa do lado que dá as costas para a luz.
    if (rb > 0 && r < rb * 2.2) cobrir(s, q.miolo, 0.97 * passoSuave(1.75, 0.72, r / rb + encosta * 1.1 + ruido((dx * 0.05) / k + q.sem, (dy * 0.05) / k) * 0.35))
  }
}

/** Onde cada faixa do braço acaba, em fração dele: a crista clara é a mais estreita. */
const FAIXA_CLARA = 0.27
const FAIXA_MEDIA = 0.56
/** A meia largura da passagem de uma faixa para a outra, na mesma medida. */
const BEIRA_DA_FAIXA = 0.018
/** De que ponto do raio em diante o braço afina e se desfia. */
const COMECA_A_DESFIAR = 0.42

/** Os braços, em três faixas, que afinam em fiapos por fora e escurecem descendo no buraco. */
function camadaQueGira(q: JeitoDoRedemoinho, k: number): Camada {
  const R = RAIO_QUE_GIRA * k
  const [mx, my] = [MIOLO.x * k, MIOLO.y * k]
  const corrente = tecerCorrente(q.sem)
  const zero = Math.max(14, q.buraco) * k
  const rb = q.buraco * k
  const [[clara, a1], [media, a2], [funda, a3]] = q.faixas
  const crosta = q.crosta
  const tinta: [number, number, number] = [0, 0, 0]
  return (x, y, s) => {
    const [dx, dy] = [x - mx, y - my]
    const r2 = dx * dx + dy * dy
    if (r2 >= R * R) return
    const r = Math.sqrt(r2)
    const longe = Math.log(r / zero + 1e-6)
    let volta = (Math.atan2(dy, dx) - q.torce * longe) / VOLTA
    volta -= Math.floor(volta)
    const risca = lerCorrente(corrente, volta, longe)
    const ro = r / R
    const ponta = passoSuave(COMECA_A_DESFIAR, 1, ro)
    let u = volta * q.bracos + ruido((x * 0.011) / k + q.sem * 3.3, (y * 0.011) / k + q.sem) * 0.34 + ruido((x * 0.031) / k, (y * 0.031) / k + q.sem) * 0.1 + risca * (0.1 + 0.16 * ponta)
    u -= Math.floor(u)
    // Longe, o braço se desfaz primeiro nas costas e por último na crista, aos fiapos.
    const fiapo = ro + risca * (0.2 + 0.75 * ponta)
    const entra = (rb > 0 ? passoSuave(rb * 0.4, rb * 1.25, r + risca * rb * 0.7) : passoSuave(0, 12 * k, r)) * passoSuave(1, ANTES_DA_BEIRA, ro)
    const desce = rb > 0 ? 0.74 * passoSuave(rb * 1.9, rb * 0.7, r) : 0
    const por = (cor: Rgb, a: number): void => {
      for (let i = 0; i < 3; i += 1) tinta[i] = cor[i] + (q.miolo[i] - cor[i]) * desce
      cobrir(s, tinta, a * entra)
    }
    // Uma faixa entra na outra macia: cortadas a seco, a grade as mostrava em serrilha.
    const larga = FAIXA_CLARA * (1 - 0.6 * ponta)
    const daFunda = passoSuave(FAIXA_MEDIA - BEIRA_DA_FAIXA, FAIXA_MEDIA + 0.07, u) * passoSuave(1, 1 - 2 * BEIRA_DA_FAIXA, u)
    if (daFunda > 0) {
      const some = passoSuave(0.97, 0.46, fiapo)
      por(funda, a3 * daFunda * some)
      // A crosta mora no meio da faixa funda, em placas compridas com a beira acesa.
      if (crosta !== undefined) por(crosta, 0.92 * passoSuave(0, 0.05, risca * 1.9 + 0.14 - Math.abs(u - 0.78) * 2) * some)
    }
    const daMedia = passoSuave(larga - BEIRA_DA_FAIXA, larga + BEIRA_DA_FAIXA, u) * passoSuave(FAIXA_MEDIA + 2 * BEIRA_DA_FAIXA, FAIXA_MEDIA - BEIRA_DA_FAIXA, u)
    if (daMedia > 0) por(media, a2 * daMedia * passoSuave(1, 0.5, fiapo))
    const daCrista = u / larga
    if (daCrista < 1.1) por(clara, a1 * (1 - 0.62 * daCrista) * passoSuave(0, 0.12 + 0.75 * ponta, daCrista) * passoSuave(1.1, 0.95, daCrista) * passoSuave(1.08, 0.58, fiapo))
  }
}

/** De quantos em quantos px do desenho a pintura lisa é medida. */
const PASSO_DA_GRADE = 1.75
/** Entre dois nós a conta é em inteiros, com 16 bits de fração: passar cada número quebrado para byte custava mais que somar. */
const FRACAO = 16

/** Prepara a pintura de uma imagem e devolve quem pinta cada linha dela, com quatro bytes por pixel: a cor e a cobertura. */
type Pintura = (g: GradeDaImagem) => (linha: Uint8Array, l: number) => void

/**
 * As camadas lisas medidas numa grade, um nó a cada tantos pixels, com a passagem reta de um nó ao outro: o milhão de pixels
 * só soma, em vez de fazer a conta da espiral. Cada linha da grade sai quando o motor chega nela, para a conta não prender a
 * fila.
 */
function emGrade(R: number, passo: number, camadas: readonly Camada[]): Pintura {
  return (g) => {
    const { S, W, H } = g
    const P = Math.max(1, Math.round(passo * S))
    const nos = Math.ceil(W / P) + 1
    const T = new Float32Array(nos * (Math.ceil(H / P) + 1) * 4)
    const medidas = new Uint8Array(Math.ceil(H / P) + 1)
    const p = new Float32Array(7)
    /** Além do disco, só os nós que o último pixel dele ainda lê. */
    const alcance = R + (2 * P) / S
    const [x0, y0] = [(g.coluna0 + g.faseX) / S, (g.linha0 + g.faseY) / S]
    const medir = (j: number): void => {
      if (medidas[j] === 1) return
      medidas[j] = 1
      const y = y0 + (j * P) / S
      for (let i = 0, o = j * nos * 4; i < nos; i += 1, o += 4) {
        const x = x0 + (i * P) / S
        // Onde nada pinta fica a cor do nó anterior, transparente: preto ali sujaria a passagem de um nó ao outro.
        p[5] = 0
        if (x * x + y * y < alcance * alcance) for (const camada of camadas) camada(x, y, p)
        T[o] = p[0]
        T[o + 1] = p[1]
        T[o + 2] = p[2]
        T[o + 3] = p[5] * CHEIA
      }
    }
    // A linha já entre as duas da grade: o pixel só anda de um nó ao seguinte.
    const L = new Int32Array(nos * 4)
    return (linha, l) => {
      const j = Math.floor(l / P)
      medir(j)
      medir(j + 1)
      const f = l / P - j
      // O meio a mais arredonda: o byte corta a fração.
      for (let i = 0, cima = j * nos * 4, baixo = cima + nos * 4; i < L.length; i += 1) L[i] = (T[cima + i] + (T[baixo + i] - T[cima + i]) * f + 0.5) * (1 << FRACAO)
      const y = y0 + l / S
      const meia = Math.sqrt(Math.max(0, alcance * alcance - y * y))
      const ate = Math.min(nos - 2, Math.ceil(((meia - x0) * S) / P))
      for (let i = Math.max(0, Math.floor(((-meia - x0) * S) / P)); i <= ate; i += 1) {
        const n = i * 4
        let r = L[n]
        let v = L[n + 1]
        let b = L[n + 2]
        let a = L[n + 3]
        const andaR = ((L[n + 4] - r) / P) | 0
        const andaV = ((L[n + 5] - v) / P) | 0
        const andaB = ((L[n + 6] - b) / P) | 0
        const andaA = ((L[n + 7] - a) / P) | 0
        for (let o = i * P * 4, fim = Math.min(o + P * 4, linha.length); o < fim; o += 4) {
          linha[o] = r >> FRACAO
          linha[o + 1] = v >> FRACAO
          linha[o + 2] = b >> FRACAO
          linha[o + 3] = a >> FRACAO
          r += andaR
          v += andaV
          b += andaB
          a += andaA
        }
      }
    }
  }
}

/** Do byte para a cobertura de 0 a 1. */
const POR_BYTE = 1 / CHEIA

/**
 * A imagem da peça, pintada uma linha por vez quando o motor chega nela: camada por camada em cada pixel, só chamar custava
 * mais que a conta. Fica guardada inteira porque a peça girada um quarto de volta é lida de través, e em bytes, como a tela:
 * em número quebrado eram 16 MB por peça.
 */
function porLinhas(b: Caixa, pintura: Pintura): (s: Float32Array, x: number, y: number, escala: number) => void {
  const g = gradeVazia()
  let pintar: ReturnType<Pintura> = () => undefined
  let imagem = new Uint8Array(0)
  let feitas = imagem
  let [naLinha, inicio] = [NaN, 0]
  return (s, x, y, escala) => {
    if (y !== naLinha || escala !== g.S) {
      naLinha = y
      if (acertarGrade(g, b, x, y, escala)) {
        pintar = pintura(g)
        imagem = new Uint8Array(g.W * g.H * 4)
        feitas = new Uint8Array(g.H)
      }
      const l = limitar(linhaNaGrade(g, y), 0, g.H - 1)
      inicio = l * g.W
      if (feitas[l] === 0) {
        feitas[l] = 1
        pintar(imagem.subarray(inicio * 4, (inicio + g.W) * 4), l)
      }
    }
    const o = (inicio + colunaNaGrade(g, x)) * 4
    s[0] = imagem[o]
    s[1] = imagem[o + 1]
    s[2] = imagem[o + 2]
    s[5] = imagem[o + 3] * POR_BYTE
  }
}

/** O caminho de um risco que segue a corrente: entra de `r1` para `r2` px do miolo na volta `volta` (0 a 1). */
function naCorrente(q: JeitoDoRedemoinho, k: number, volta: number, r1: number, r2: number, foge: number): Ponto[] {
  const zero = Math.max(14, q.buraco)
  const estica = Math.sqrt(1 + q.torce * q.torce)
  const [l1, l2] = [Math.log(r1 / zero), Math.log(r2 / zero)]
  const passos = Math.max(4, Math.min(40, Math.ceil(((r1 - r2) * estica) / 8)))
  return Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const t = i / passos
    const l = l1 + (l2 - l1) * t
    const r = zero * Math.exp(l)
    const a = volta * VOLTA + q.torce * l + foge * t
    return [(MIOLO.x + Math.cos(a) * r) * k, (MIOLO.y + Math.sin(a) * r) * k]
  })
}

/** Os fios da corrente, a espuma das cristas e os flocos (`giro`), e a espuma que quebra no miolo. */
function espumaDoGiro(q: JeitoDoRedemoinho, k: number): { readonly giro: Pincelada[]; readonly miolo: Pincelada[] } {
  const { sem, buraco } = q
  const h = (i: number, s: number): number => hash(i, sem, s)
  // Os traços crescem menos que a peça; no lugar disso entram mais fios.
  const grosso = Math.pow(k, 0.45)
  const quantos = Math.round(q.fios * limitar(Math.pow(k, 0.75), 0.5, 2))
  const riscos: Pincelada[] = []
  const miolo: Pincelada[] = []
  const de = Math.max(10, buraco * 1.1)
  for (let i = 0; i < quantos; i += 1) {
    // Raiz do sorteio: a mesma quantidade de fios por área.
    const r1 = de + (RAIO_QUE_GIRA - 6 - de) * Math.pow(h(i, 3501), 0.62)
    const anda = 26 + 62 * h(i, 3502) * (0.4 + r1 / RAIO)
    const r2 = Math.max(de, r1 - anda)
    if (r1 - r2 < 6) continue
    const fraco = 1 - 0.55 * passoSuave(0.55, 1, r1 / RAIO_QUE_GIRA)
    const pontos = naCorrente(q, k, h(i, 3503), r1, r2, (h(i, 3504) - 0.5) * 0.16)
    const forca = q.forcaDosFios * fraco * (0.55 + 0.6 * h(i, 3506))
    riscos.push({ pontos, meia: (0.5 + 0.55 * h(i, 3505)) * grosso, forca, nasce: 0.45, morre: 0.35, sem: i + 1 })
  }
  // A crista de cada braço: lances de espuma grossa, com falhas, do meio do braço ao buraco.
  for (let b = 0; b < q.bracos; b += 1) {
    let r = RAIO_QUE_GIRA * (0.8 - 0.1 * h(b, 3511))
    for (let j = 0; r > de + 8 && j < 12; j += 1) {
      const i = b * 13 + j
      const anda = Math.min(r - de, r * (0.16 + 0.2 * h(i, 3512)))
      const cheia = passoSuave(RAIO_QUE_GIRA, RAIO_QUE_GIRA * 0.45, r)
      const pontos = naCorrente(q, k, (b - 0.158 + 0.05 * (h(i, 3513) - 0.5)) / q.bracos, r, r - anda, 0)
      riscos.push({ pontos, meia: (1.1 + 1.5 * cheia * h(i, 3514)) * grosso, forca: 0.55 + 0.4 * cheia, nasce: 0.3, morre: 0.3, sem: 300 + b * 20 + j })
      r -= anda * (1.04 + 0.35 * h(i, 3515))
    }
  }
  if (buraco > 0) {
    // A beira do buraco: a espuma quebra em volta, em lances desiguais, e escorrega para dentro.
    for (let i = 0; i < 12; i += 1) {
      const r1 = buraco * (1.2 + 0.5 * h(i, 3521))
      const pontos = naCorrente(q, k, (i + 0.7 * h(i, 3522)) / 12, r1, r1 * (0.62 + 0.14 * h(i, 3523)), 0)
      miolo.push({ pontos, meia: (0.9 + 2 * h(i, 3524) * h(i, 3525)) * grosso, forca: 0.62 + 0.33 * h(i, 3526), nasce: 0.35, morre: 0.55, sem: 400 + i })
    }
  } else {
    // Sem buraco, os braços se fecham numa vírgula de espuma.
    for (let b = 0; b < q.bracos; b += 1) {
      const pontos = naCorrente(q, k, (b - 0.12) / q.bracos, 46 - 9 * b, 5 + 2 * b, 0)
      miolo.push({ pontos, meia: (2.5 - 0.7 * b) * grosso, forca: 0.92, nasce: 0.5, morre: 0.12, sem: 400 + b })
    }
  }
  // Os flocos, em ninhos junto das cristas.
  const flocos = Math.round(46 * limitar(k, 0.5, 2))
  for (let i = 0; i < flocos; i += 1) {
    const ninho = Math.floor(i / 5)
    const r = de + (RAIO_QUE_GIRA * 0.78 - de) * h(ninho, 3531) + (h(i, 3532) - 0.5) * 20
    const daCrista = (Math.floor(h(ninho, 3533) * q.bracos) - 0.15 + 0.13 * h(i, 3534)) / q.bracos
    const pontos = naCorrente(q, k, daCrista, Math.max(de + 2, r), Math.max(de, r - 1.6), 0)
    riscos.push({ pontos: [pontos[0], pontos[pontos.length - 1]], meia: (0.7 + 1.1 * h(i, 3535)) * grosso, forca: 0.8, nasce: 0.01, morre: 0.01, sem: 500 + i })
  }
  return { giro: riscos, miolo }
}

// ---------- a peça ----------

const disco = (x: number, y: number, r: number): Forma => ({
  b: [x - r, y - r, x + r, y + r],
  d: (px, py) => Math.sqrt((px - x) * (px - x) + (py - y) * (py - y)) - r,
})

function porCamadas(c: ContextoDoMovel, cena: Cena, q: JeitoDoRedemoinho, k: number, forma: Forma, camadas: readonly Camada[], pinceladas: readonly Pincelada[]): void {
  const acesa = q.acesa ?? 0
  const lisas = emGrade(RAIO * k, PASSO_DA_GRADE * k, camadas)
  const espuma = pinceladas.length > 0 ? tecerEspuma(pinceladas, forma.b, q.espuma) : null
  const pintada = porLinhas(forma.b, (g) => {
    const lisa = lisas(g)
    return (linha, l) => {
      lisa(linha, l)
      espuma?.pintarLinha(linha, (g.coluna0 + g.faseX) / g.S, (g.linha0 + l + g.faseY) / g.S, g.S)
    }
  })
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    pintada(s, x, y, escala)
    s[4] = acesa
  }
  cena.partes.push(c.peca(forma, liso(q.fora), { bisel: 0, contorno: 0, semente: q.sem, textura }))
  cena.corDoPiso = q.miolo
}

export interface RedemoinhoMontado {
  /** A imagem inteira: a parada com a que gira por cima, no repouso. */
  readonly inteiro: MontarMovel
  readonly parado: MontarMovel
  readonly queGira: MontarMovel
}

/** Quantas vezes a pegada é maior que a do desenho: a peça é redonda e segue o menor lado. */
export const crescido = (c: ContextoDoMovel): number => (NA_PEGADA * Math.min(c.w, c.h)) / (2 * RAIO)

export function redemoinhoCom(q: JeitoDoRedemoinho): RedemoinhoMontado {
  return {
    inteiro: (c, cena) => {
      const k = crescido(c)
      const { giro, miolo } = espumaDoGiro(q, k)
      const tudo = disco(0, 0, RAIO * k)
      porCamadas(c, cena, q, k, tudo, [camadaParada(c, q, k), camadaQueGira(q, k)], giro)
      porEspuma(c, cena, miolo, tudo.b, q.sem + 1, q.espuma)
    },
    parado: (c, cena) => {
      const k = crescido(c)
      porCamadas(c, cena, q, k, disco(0, 0, RAIO * k), [camadaParada(c, q, k)], [])
    },
    queGira: (c, cena) => {
      const k = crescido(c)
      const { giro, miolo } = espumaDoGiro(q, k)
      porCamadas(c, cena, q, k, disco(MIOLO.x * k, MIOLO.y * k, RAIO_QUE_GIRA * k), [camadaQueGira(q, k)], [...giro, ...miolo])
    },
  }
}

export const REDEMOINHO_DE_MAR = redemoinhoCom(DE_MAR)

/** De mar, com o buraco. */
export const montarRedemoinho: MontarMovel = REDEMOINHO_DE_MAR.inteiro
