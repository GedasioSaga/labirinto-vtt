/// <reference types="vite/client" />
import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { easeInOutCubic, easeInOutSine, easeInQuad, easeOutCubic, span } from '../../transicoes/curvas'
import urlAlma0 from './mascara-caveira/alma-0.webp'
import urlAlma1 from './mascara-caveira/alma-1.webp'
import urlAlma2 from './mascara-caveira/alma-2.webp'
import urlAlma3 from './mascara-caveira/alma-3.webp'
import urlAlma4 from './mascara-caveira/alma-4.webp'
import urlAlma5 from './mascara-caveira/alma-5.webp'
import urlCaveiraFinal from './mascara-caveira/caveira-final.webp'
import urlCranio from './mascara-caveira/cranio.webp'
import urlMandibula from './mascara-caveira/mandibula.webp'
import urlMascara from './mascara-caveira/mascara.webp'
import urlNanquimFinal from './mascara-caveira/nanquim-final.webp'
import urlPa from './mascara-caveira/pa.webp'
import urlPainel0 from './mascara-caveira/painel-0.webp'
import urlPainel1 from './mascara-caveira/painel-1.webp'
import urlPainel2 from './mascara-caveira/painel-2.webp'
import urlPainel3 from './mascara-caveira/painel-3.webp'
import urlPainel4 from './mascara-caveira/painel-4.webp'
import urlPainel5 from './mascara-caveira/painel-5.webp'
import PECAS from './mascara-caveira/pecas.json'

/**
 * Máscara e caveira, v2 (06/11/2026; a v1, desenhada em código, foi
 * reprovada). TODAS as peças são ilustrações 2D geradas por IA de imagem local
 * (SDXL; prompts e brutos em docs/design/logo-mascara-caveira/ia/) e a cena só
 * as anima: a máscara (ilustração de traço da ref-01: silhueta e fendas recortadas
 * da foto, presas, bico e vinco medidos nela; preto arroxeado chapado, fio violeta
 * só na beira, fendas em breu; ia/mascara2d.py), a pá da v1 ("a pá está boa"), 6 almas violetas
 * de rosto gritando, o crânio e a mandíbula, os 6 painéis de mangá e a caveira
 * final. pecas.json (gerado junto com as .webp) diz o tamanho de cada imagem.
 *
 * Roteiro: a máscara (60% da altura do quadro, perto do meio) surge e vibra (a
 * pá, com a lâmina encostada no lado direito dela, fica firme); de 1,0 s, 18
 * almas saem de trás da máscara e giram em volta dela, rápidas, algumas fugindo
 * da tela; parte delas converge e a caveira (o desenho do painel 6, completado
 * com cúpula e queixo) se forma NA FRENTE e em volta da máscara, maior que ela,
 * de fumaça violeta translúcida (2,4 a 3,3 s; a máscara aparece através dela),
 * endurece em nanquim até ficar sólida (2,8 a 3,5 s), abre a mandíbula, avança
 * e ENGOLE máscara e pá (3,6 a 3,74 s); a tela vira tinta e vêm 6 impact frames
 * como painéis (4,0 a 6,4 s: branco com silhueta preta, depois o negativo);
 * a caveira final fica viva em loop exato de 3 s (7 a 10 s).
 *
 * Tudo é função pura de `t` (sementes fixas, nada criado por quadro). As
 * imagens chegam depois (`pronta`): até lá as malhas desenham vazio.
 */

// ── Roteiro ──────────────────────────────────────────────────────────────────

/** Roteiro em segundos. `loopInicio`, `loopPeriodo` e `fim` são os do .json (o teste confere). */
export const ROTEIRO_DA_MASCARA = {
  cortinaFim: 0.25,
  surgeFim: 0.6,
  vibraInicio: 0.6,
  vibraFim: 2.4,
  almasInicio: 1.0,
  almasFim: 2.6,
  convergeInicio: 2.4,
  formaFim: 3.3,
  // A caveira nasce de fumaça translúcida na frente da máscara e endurece em nanquim, sólida antes da mordida.
  endureceInicio: 2.95,
  endureceFim: 3.55,
  convergeFim: 3.6,
  abreInicio: 3.0,
  investida: 3.6,
  fechaInicio: 3.66,
  fecha: 3.74,
  // A tinta jorra no estalo da mordida (antes, em 3,70, ela tapava a boca ainda aberta e o fechar não se via).
  tintaInicio: 3.74,
  tintaFim: 3.98,
  paineisInicio: 4.0,
  paineisFim: 6.4,
  assentaFim: 7.0,
  loopInicio: 7.0,
  loopPeriodo: 3.0,
  fim: 10.0,
} as const
const R = ROTEIRO_DA_MASCARA

/** Origem do ciclo de 3 s (o pad do som liga aqui e o pulso da borda conta daqui). */
const ORIGEM_DO_CICLO = R.paineisFim
const INTERVALO_DOS_PAINEIS_S = 0.4
/** Os quadros caem em quadros inteiros a 60 fps (3 brancos + 4 negativos) e a 30 fps (1 + 2), longe das bordas. */
export const IMPACTO_BRANCO_S = 0.042
export const IMPACTO_NEGATIVO_S = 0.066
/** Painel 6 (caveira chapada) se desfaz na caveira final devagar: a luma média não pode saltar fora dos impactos. */
const PASSAGEM_PARA_O_FINAL_S = 0.5
/**
 * Ritmo da frente da queima na passagem (0 a 1): mais devagar quando ela come o papel branco dos lados. Em
 * ritmo linear a luma média caía até 8,95 por quadro em 6,62 s (limite 7,65 fora dos impactos). A derivada vai
 * de 1 + FREIO no começo e no fim (onde quase nada claro queima) a 1 - FREIO perto de 45% da passagem.
 */
const FREIO_DA_QUEIMA = 0.55
const DEFASAGEM_DA_QUEIMA = 0.05
function ritmoDaQueima(x: number): number {
  const onda = (u: number) => Math.sin(2 * Math.PI * (u + DEFASAGEM_DA_QUEIMA))
  return x + (FREIO_DA_QUEIMA / (2 * Math.PI)) * (onda(x) - onda(0))
}
/** No final: o poço violeta atrás da nuvem (a fumaça preta se lê contra ele) e a chuva diagonal das refs 3 e 5. */
const POCO_DO_FINAL = 0.55
/** A caveira final acende sobre a página do painel 6 nesse tempo (s), quando a página começa a queimar. */
const ACENDE_A_FINAL_S = 0.18
const CHUVA_DO_FINAL = 0.55

export type VistaDoPainel = 'orbita' | 'dentes' | 'nariz' | 'perfil' | 'orbitas' | 'caveira'
const VISTAS: readonly VistaDoPainel[] = ['orbita', 'dentes', 'nariz', 'perfil', 'orbitas', 'caveira']

/** Os 6 impact frames: um painel de mangá cada, a 0,4 s um do outro (no máximo 3 por segundo). */
export const IMPACTOS_DA_CAVEIRA: readonly { quando: number; branco: number; negativo: number; vista: VistaDoPainel }[] = VISTAS.map((vista, k) => ({
  quando: Math.round((R.paineisInicio + k * INTERVALO_DOS_PAINEIS_S) * 1000) / 1000,
  branco: IMPACTO_BRANCO_S,
  negativo: IMPACTO_NEGATIVO_S,
  vista,
}))

/** Fase do impact frame em `t`: 0 nenhum, 1 branco, 2 negativo; `indice` em IMPACTOS_DA_CAVEIRA (-1 fora). */
export function impactoEm(t: number, reduzir: boolean): { fase: 0 | 1 | 2; indice: number; desde: number } {
  if (!reduzir) {
    for (let k = 0; k < IMPACTOS_DA_CAVEIRA.length; k++) {
      const i = IMPACTOS_DA_CAVEIRA[k]
      const desde = t - i.quando
      if (desde < 0 || desde >= i.branco + i.negativo) continue
      return { fase: desde < i.branco ? 1 : 2, indice: k, desde }
    }
  }
  return { fase: 0, indice: -1, desde: 0 }
}

/** O painel à vista em `t` (-1 fora de 4,0 a 6,4 s + a passagem) e há quanto tempo. */
function painelEm(t: number): { indice: number; desde: number } {
  if (t < R.paineisInicio || t >= R.paineisFim + PASSAGEM_PARA_O_FINAL_S) return { indice: -1, desde: 0 }
  let indice = 0
  for (let k = 0; k < IMPACTOS_DA_CAVEIRA.length; k++) if (IMPACTOS_DA_CAVEIRA[k].quando <= t + 1e-9) indice = k
  return { indice, desde: t - IMPACTOS_DA_CAVEIRA[indice].quando }
}

/** Força da vibração: cresce de 0,6 a 2,4 s, sobe mais um pouco enquanto a caveira se forma e para na mordida. */
function vibracaoEm(t: number): number {
  if (t <= R.vibraInicio || t >= R.fecha) return 0
  if (t < R.vibraFim) return Math.pow(span(t, R.vibraInicio, R.vibraFim), 1.6)
  return 1 + 0.35 * span(t, R.vibraFim, R.investida)
}

/** Deslocamento máximo (mundo) e giro máximo (rad) da máscara na vibração cheia. */
const AMPLITUDE_DA_VIBRACAO = 0.034
const GIRO_DA_VIBRACAO = 0.02

/** O tremor da máscara: direção girando a 11 Hz e módulo que nunca zera enquanto vibra. */
function tremorDaMascara(t: number, forca: number): [number, number, number] {
  if (forca <= 0) return [0, 0, 0]
  const angulo = 2 * Math.PI * (11.3 * t + 0.37 * Math.sin(2 * Math.PI * 3.1 * t))
  const modulo = AMPLITUDE_DA_VIBRACAO * forca * (0.62 + 0.38 * Math.abs(Math.sin(2 * Math.PI * 7.7 * t + 0.9)))
  return [modulo * Math.cos(angulo), 0.8 * modulo * Math.sin(angulo), GIRO_DA_VIBRACAO * forca * Math.sin(2 * Math.PI * 9.3 * t + 0.4)]
}

/** Ângulo do ciclo de 3 s (contado de ORIGEM_DO_CICLO). */
const anguloDoCiclo = (t: number) => (2 * Math.PI * (t - ORIGEM_DO_CICLO)) / R.loopPeriodo

// ── Lugar das peças no mundo (16:9 mostra 8,71 x 4,9) ───────────────────────

const FOV = 34
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Altura e largura mínimas à vista: em tela estreita a câmera recua até a largura caber. */
const VISTA_ALTURA = 4.9
const VISTA_LARGURA = 3.5
const DISTANCIA_PADRAO = VISTA_ALTURA / 2 / TAN_MEIO_FOV
/** Meia largura e meia altura da vista em 16:9 (o quadro de referência dos testes). */
export const MEIA_VISTA_PADRAO: readonly [number, number] = [(VISTA_ALTURA / 2) * (16 / 9), VISTA_ALTURA / 2]

export const MASCARA_Z = 0
export const ALMAS_Z = -0.05

type Caixa = { x0: number; y0: number; x1: number; y1: number }
interface Peca {
  largura: number
  altura: number
}
const P = PECAS as unknown as {
  mascara: Peca & { conteudo: Caixa; oval: { cx: number; cy: number; rx: number; ry: number } }
  pa: Peca
  almas: (Peca & { cabeca: number; alinhar: number })[]
  cranio: Peca
  /** A mandíbula é um recorte da caveira: (x0, y0) é onde ele começa, em px da caveira. */
  mandibula: Peca & { x0: number; y0: number }
  /**
   * `dentes` (onde os dentes se encontram), `boca` (largura da mandíbula ali), `queixo` e `conteudo` (a caixa do
   * desenho, sem a margem do recorte), em fração da caveira (y para baixo).
   */
  caveira: { largura: number; altura: number; dentes: number; boca: { x0: number; x1: number }; queixo: number; conteudo: Caixa }
  /**
   * A caveira final: o bruto da mordida recortado pela silhueta (`conteudo`, a caixa dela em fração do recorte)
   * e o lugar do recorte na página do painel 6 (`caixa`, px da `pagina`, y para baixo), por cima da nuvem de
   * nanquim, que cobre a página inteira. `gotas`: [x, y, comprimento] em fração do recorte (y para baixo).
   */
  final: Peca & { pagina: Peca; caixa: Caixa; conteudo: Caixa; gotas: [number, number, number][] }
  paineis: { limiar: number }[]
}

/**
 * A máscara é a estrela da abertura: o desenho dela (pixels) ocupa ALTURA_DA_MASCARA no mundo, 60% da
 * altura do quadro (pedido de 06/11/2026: de 58 a 62%, antes eram 44%).
 */
const ALTURA_DA_MASCARA = 0.6 * VISTA_ALTURA
const MUNDO_POR_PX_DA_MASCARA = ALTURA_DA_MASCARA / (P.mascara.conteudo.y1 - P.mascara.conteudo.y0)
const MASCARA_QUADRO: readonly [number, number] = [P.mascara.largura * MUNDO_POR_PX_DA_MASCARA, P.mascara.altura * MUNDO_POR_PX_DA_MASCARA]
/**
 * Perto do meio (o centro do recorte fica a 53% da altura, de cima) e um pouco à esquerda, porque à direita
 * desce o cabo da pá. A caveira se forma na frente e em volta dela.
 */
export const CENTRO_DA_MASCARA: readonly [number, number] = [-0.45, -0.15]
/** Linha dos olhos da máscara (fração da altura da imagem): o centro da luz de trás (contraluz em volta da silhueta). */
const OLHOS_DA_MASCARA_V = 0.4

/** Plano (px da imagem, y para baixo) -> mundo, para o quadro da máscara parado. */
function daMascara(px: number, py: number): [number, number] {
  return [CENTRO_DA_MASCARA[0] + (px - P.mascara.largura / 2) * MUNDO_POR_PX_DA_MASCARA, CENTRO_DA_MASCARA[1] - (py - P.mascara.altura / 2) * MUNDO_POR_PX_DA_MASCARA]
}

/** Dentro da silhueta da máscara (o oval medido no alfa, um pouco por dentro). */
export function dentroDaMascara(x: number, y: number): boolean {
  const o = P.mascara.oval
  const [cx, cy] = daMascara(o.cx, o.cy)
  const rx = o.rx * MUNDO_POR_PX_DA_MASCARA * 0.92
  const ry = o.ry * MUNDO_POR_PX_DA_MASCARA * 0.92
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1
}

/**
 * A pá: a LÂMINA encosta na lateral direita da máscara (na altura dos olhos,
 * sobrepondo só a beira) e o cabo desce para baixo à direita até o T, que fica
 * dentro do quadro. No desenho (plano 1 x 1) a lâmina fica em v = -0,33 e o T
 * do cabo em v = +0,44; girando PA_GIRO, o vetor lâmina -> cabo aponta para
 * baixo e para a direita.
 */
const PA_ALTURA = 1.09 * ALTURA_DA_MASCARA
const PA_GIRO = (-132 * Math.PI) / 180
const LAMINA_V = -0.33
/** A lâmina, em fração da altura da máscara a partir do centro dela (a pá cresce junto com a máscara). */
const PA_LAMINA_EM: readonly [number, number] = [CENTRO_DA_MASCARA[0] + 0.391 * ALTURA_DA_MASCARA, CENTRO_DA_MASCARA[1] + 0.018 * ALTURA_DA_MASCARA]
const PA_CENTRO: readonly [number, number] = [
  PA_LAMINA_EM[0] + LAMINA_V * PA_ALTURA * Math.sin(PA_GIRO),
  PA_LAMINA_EM[1] - LAMINA_V * PA_ALTURA * Math.cos(PA_GIRO),
]

/**
 * A caveira, pelo DESENHO (o conteúdo: do alto do crânio ao queixo, de boca fechada): `y` é o centro dele e
 * `conteudo` a altura dele, no mundo. Formada, ela fica na frente e em volta da máscara, maior que ela, inteira
 * no quadro com folga (a cúpula sobra acima da testa da máscara e a mandíbula, abaixo do queixo dela); na
 * investida cresce um pouco, ainda inteira, com a boca sobre a máscara e a lâmina.
 */
interface PoseDaCaveira {
  x: number
  y: number
  conteudo: number
}
const CAVEIRA_FORMADA: PoseDaCaveira = { x: CENTRO_DA_MASCARA[0], y: 0.12, conteudo: 1.33 * ALTURA_DA_MASCARA }
// Cresce para cima (a mandíbula ainda está caída no começo da investida e o queixo não pode passar da folga de baixo).
const CAVEIRA_MORDENDO: PoseDaCaveira = { x: CENTRO_DA_MASCARA[0], y: 0.15, conteudo: 1.36 * ALTURA_DA_MASCARA }
/** O quadro (plano 1 x 1 escalado) da caveira numa pose: centro, largura, altura e a linha dos dentes (mundo). */
function quadroDaCaveira(pose: PoseDaCaveira): { x: number; y: number; largura: number; altura: number; dentesY: number } {
  const c = P.caveira.conteudo
  const altura = pose.conteudo / (c.y1 - c.y0)
  const largura = (altura * P.caveira.largura) / P.caveira.altura
  // O conteúdo não está no meio do recorte: o centro do quadro compensa (y da imagem cresce para baixo).
  const x = pose.x - ((c.x0 + c.x1) / 2 - 0.5) * largura
  const y = pose.y + ((c.y0 + c.y1) / 2 - 0.5) * altura
  return { x, y, largura, altura, dentesY: y + altura / 2 - P.caveira.dentes * altura }
}
const QUADRO_FORMADA = quadroDaCaveira(CAVEIRA_FORMADA)
const QUADRO_MORDENDO = quadroDaCaveira(CAVEIRA_MORDENDO)
/** Queda máxima da mandíbula (fração da altura da caveira). */
const QUEDA_DA_MANDIBULA = 0.08
/** Os painéis cobrem a vista com folga (a câmera treme): o quadro deles é a vista vezes isto. */
const FOLGA_DO_PAINEL = 1.04
/** A página dos painéis é 16:9; numa vista de outra proporção ela cobre a vista e corta o que sobra (uEscala). */
const PROPORCAO_DA_PAGINA = 16 / 9
function coberturaDaPagina(proporcaoDaVista: number, zoom = 1): [number, number] {
  return proporcaoDaVista > PROPORCAO_DA_PAGINA ? [1 / zoom, PROPORCAO_DA_PAGINA / proporcaoDaVista / zoom] : [proporcaoDaVista / PROPORCAO_DA_PAGINA / zoom, 1 / zoom]
}
/**
 * Um ponto da página do painel 6 (px, y para baixo) no mundo, com a página cobrindo a vista como o painel.
 * A caveira final fica onde ela está na página: a página queima e sobram a tinta e a caveira no lugar.
 */
function daPagina(px: number, py: number, meia: { x: number; y: number }, cobertura: readonly [number, number]): [number, number] {
  const u = px / P.final.pagina.largura - 0.5
  const v = 0.5 - py / P.final.pagina.altura
  return [(u / cobertura[0]) * 2 * meia.x * FOLGA_DO_PAINEL, (v / cobertura[1]) * 2 * meia.y * FOLGA_DO_PAINEL]
}
/** Altura do recorte da caveira final em 16:9 (a referência da largura das gotas). */
const ALTURA_DA_FINAL_16X9 = ((P.final.caixa.y1 - P.final.caixa.y0) / P.final.pagina.altura) * VISTA_ALTURA * FOLGA_DO_PAINEL
/** Largura de uma gota de tinta no mundo, com a caveira final em 16:9. */
const LARGURA_DA_GOTA = 0.085
/** Folga mínima do desenho da caveira final até a beira do quadro, em fração da vista (pedido de 06/11/2026: 6%). */
const FOLGA_DA_FINAL = 0.06
/** A caveira final respira: cresce até 0,8% no ciclo de 3 s. */
const RESPIRACAO_DA_FINAL = 0.008

// ── Almas ────────────────────────────────────────────────────────────────────

export type DestinoDaAlma = 'caveira' | 'foge' | 'orbita'
export interface Alma {
  /** Quando sai de trás da máscara. */
  nasce: number
  /** Onde nasce (atrás da máscara, dentro da silhueta). */
  x0: number
  y0: number
  /** Ângulo (em volta da máscara) por onde ela escapa. */
  escape: number
  rx: number
  ry: number
  /** rad/s (sinal = sentido do giro). */
  omega: number
  /** Inclinação da órbita: o lado de baixo passa na frente da máscara. */
  frente: number
  destino: DestinoDaAlma
  /** Caveira: quando começa a convergir e quando some dentro dela; foge: quando dispara para fora. */
  t1: number
  t2: number
  /** Ponto da caveira (mundo, na pose formada) para onde converge. */
  alvoX: number
  alvoY: number
  textura: number
  tamanho: number
  fase: number
}

export const N_ALMAS = 18
const ESCAPE_S = 0.38
const SURGE_DA_ALMA_S = 0.12
const SUGADA_DE = 3.56

/**
 * Pontos da caveira (em fração do quadro dela, x de -0,5 a 0,5 e y de -0,5 a 0,5, y para cima) onde as almas
 * que convergem entram: no anel em volta da máscara (cúpula, têmporas, maçãs e mandíbula), para a fumaça
 * brotar à vista e fechar por cima da máscara.
 */
const FOCOS_DA_CAVEIRA: readonly [number, number][] = [
  [0, 0.36],
  [-0.33, 0.16],
  [0.33, 0.16],
  [-0.38, -0.06],
  [0.38, -0.06],
  [-0.22, -0.33],
  [0.22, -0.33],
]

export const ALMAS: readonly Alma[] = (() => {
  const rnd = semente(918273)
  const lista: Alma[] = []
  const o = P.mascara.oval
  const [cx, cy] = daMascara(o.cx, o.cy)
  const rxM = o.rx * MUNDO_POR_PX_DA_MASCARA
  const ryM = o.ry * MUNDO_POR_PX_DA_MASCARA
  // 7 convergem, 4 fogem da tela, 7 rodam até a mordida (misturados ao longo do tempo).
  const destinos: DestinoDaAlma[] = ['orbita', 'caveira', 'foge', 'caveira', 'orbita', 'caveira', 'orbita', 'foge', 'caveira', 'orbita', 'caveira', 'foge', 'orbita', 'caveira', 'orbita', 'foge', 'caveira', 'orbita']
  let focos = 0
  let fugas = 0
  for (let i = 0; i < N_ALMAS; i++) {
    const escape = i * 2.39996 + 0.4 * rnd()
    const raio = 0.25 + 0.3 * rnd()
    const destino = destinos[i]
    // A primeira sai em 1,0 s cravado; as outras, a cada ~82 ms com um tremido.
    const tremido = 0.03 * rnd()
    const nasce = Math.round((R.almasInicio + i * 0.082 + (i > 0 ? tremido : 0)) * 1000) / 1000
    let t1 = 0
    let t2 = 0
    let alvoX = 0
    let alvoY = 0
    if (destino === 'caveira') {
      const f = FOCOS_DA_CAVEIRA[focos % FOCOS_DA_CAVEIRA.length]
      alvoX = QUADRO_FORMADA.x + f[0] * QUADRO_FORMADA.largura
      alvoY = QUADRO_FORMADA.y + f[1] * QUADRO_FORMADA.altura
      t1 = Math.max(nasce + ESCAPE_S + 0.25, R.convergeInicio + 0.07 * focos)
      t2 = Math.min(R.formaFim, t1 + 0.55)
      focos++
    } else if (destino === 'foge') {
      t1 = Math.max(nasce + ESCAPE_S + 0.3, 1.9 + 0.22 * fugas)
      t2 = t1 + 0.6
      fugas++
    }
    lista.push({
      nasce,
      x0: cx + Math.cos(escape) * rxM * raio,
      y0: cy + Math.sin(escape) * ryM * raio,
      escape,
      // A órbita passa por fora da máscara (agora com 1,47 de meia altura): o raio vertical cresce com ela.
      rx: 1.7 + 1.4 * rnd(),
      ry: 1.3 + 0.75 * rnd(),
      omega: (i % 4 === 3 ? -1 : 1) * (2.3 + 1.2 * rnd()),
      frente: 0.35 + 0.4 * rnd(),
      destino,
      t1,
      t2,
      alvoX,
      alvoY,
      textura: i % 6,
      tamanho: 1.12 + 0.5 * rnd(),
      fase: rnd() * 10,
    })
  }
  return lista
})()

/** Até quando as almas existem (as que rodam são sugadas na mordida). */
const FIM_DAS_ALMAS = R.fecha

/** Posição na órbita em volta da máscara (o centro da órbita é o da máscara parada). */
function naOrbita(a: Alma, t: number, saida: number[]): void {
  const fi = a.escape + a.omega * (t - a.nasce - ESCAPE_S * 0.5)
  saida[0] = CENTRO_DA_MASCARA[0] + a.rx * Math.cos(fi)
  saida[1] = CENTRO_DA_MASCARA[1] + 0.2 + a.ry * Math.sin(fi)
  saida[2] = -Math.sin(fi) * a.frente
}

export interface EstadoDaAlma {
  x: number
  y: number
  /** Profundidade: > 0 passa na frente da máscara. */
  z: number
  brilho: number
  escala: number
  /** Raio do desenho no mundo (para saber quando saiu inteira da tela). */
  raio: number
}

const tmpA = [0, 0, 0]

/** O estado da alma `i` em `t` (puro). */
export function estadoDaAlma(i: number, t: number, reduzir: boolean): EstadoDaAlma {
  const a = ALMAS[i]
  const raio = a.tamanho * 0.5
  if (t < a.nasce) return { x: a.x0, y: a.y0, z: -1, brilho: 0, escala: 0.6, raio }
  if (reduzir) {
    // Sem giro nem disparo: ela aparece já fora da borda, deriva devagar e esmaece.
    const s = span(t, a.nasce, a.nasce + 1.6)
    const d = 1.1 + 0.5 * s
    const x = CENTRO_DA_MASCARA[0] + Math.cos(a.escape) * d * 1.4
    const y = CENTRO_DA_MASCARA[1] + 0.3 + Math.sin(a.escape) * d
    const brilho = 0.85 * easeInOutSine(span(t, a.nasce, a.nasce + 0.5)) * (1 - span(t, 3.0, 3.5))
    return { x, y, z: -1, brilho, escala: 0.85, raio }
  }
  const sai = easeOutCubic(span(t, a.nasce, a.nasce + ESCAPE_S))
  naOrbita(a, t, tmpA)
  let x = a.x0 + (tmpA[0] - a.x0) * sai
  let y = a.y0 + (tmpA[1] - a.y0) * sai
  // Saindo de trás da máscara ela ainda está atrás (z < 0) até ganhar a órbita.
  let z = -1 + (tmpA[2] + 1) * sai
  let brilho = easeOutCubic(span(t, a.nasce, a.nasce + SURGE_DA_ALMA_S))
  let escala = 0.55 + 0.45 * sai
  if (a.destino === 'caveira' && t >= a.t1) {
    // Espiral fechando no foco: o raio cai e o ângulo gira mais rápido.
    const g = easeInOutCubic(span(t, a.t1, a.t2))
    const ang = a.escape + 5 * g + a.omega * (t - a.t1)
    const r = 0.9 * (1 - g)
    const ax = a.alvoX + r * Math.cos(ang)
    const ay = a.alvoY + r * 0.7 * Math.sin(ang)
    x = x + (ax - x) * g
    y = y + (ay - y) * g
    z = z * (1 - g) - g
    escala *= 1 - 0.45 * g
    brilho *= 1 - span(t, a.t2 - 0.12, a.t2)
  } else if (a.destino === 'foge' && t >= a.t1) {
    // Dispara para fora: o raio da órbita cresce com o quadrado do tempo (sem quina).
    const d = t - a.t1
    const k = 1 + 14 * d * d
    x = CENTRO_DA_MASCARA[0] + (x - CENTRO_DA_MASCARA[0]) * k
    y = CENTRO_DA_MASCARA[1] + (y - CENTRO_DA_MASCARA[1]) * k
    escala *= 1 + 0.6 * span(d, 0, 0.5)
    brilho *= 1 - span(t, a.t2 - 0.1, a.t2)
  } else if (a.destino === 'orbita' && t >= SUGADA_DE) {
    // Sugada pela boca que fecha.
    const g = easeInQuad(span(t, SUGADA_DE, R.fecha))
    const bx = CAVEIRA_MORDENDO.x
    const by = QUADRO_MORDENDO.dentesY
    x = x + (bx - x) * g
    y = y + (by - y) * g
    escala *= 1 - 0.6 * g
    brilho *= 1 - g
  }
  if (t >= FIM_DAS_ALMAS) brilho = 0
  return { x, y, z, brilho, escala, raio: raio * escala }
}

/** Posição (mundo) da alma `i` em `t`. */
export function posicaoDaAlma(i: number, t: number, reduzir: boolean): [number, number] {
  const e = estadoDaAlma(i, t, reduzir)
  return [e.x, e.y]
}

// ── Estado da cena ───────────────────────────────────────────────────────────

export interface EstadoDaMascara {
  fade: number
  aceso: number
  revela: number
  vibracao: number
  mascaraX: number
  mascaraY: number
  mascaraGiro: number
  deslocamentoDaMascara: number
  /** Sempre 0: a pá fica firme. */
  deslocamentoDaPa: number
  brilhoDoFio: number
  opacidadeMascara: number
  opacidadePa: number
  /** A mordida esfarela máscara e pá em tinta (0 a 1). */
  esfarela: number
  /** A luz violeta atrás da máscara (contraluz em volta da silhueta; as fendas são breu opaco): cresce com a vibração e com as almas. */
  luzDosOlhos: number
  almasVivas: number
  forma: number
  mandibula: number
  investida: number
  /**
   * A caveira da abertura fica na frente da máscara desde que aparece e endurece de fumaça violeta
   * translúcida (0: a máscara aparece através dela) em nanquim opaco (1), sólida antes da mordida.
   */
  solido: number
  caveira: number
  tinta: number
  tintaOpacidade: number
  painel: number
  painelDesde: number
  impacto: number
  /** Opacidade do painel à vista. */
  painelOpacidade: number
  /** Na passagem para o final, a página do painel 6 queima das beiradas para o meio (0 a 1). */
  queima: number
  final: number
  finalOpacidade: number
  escalaFinal: number
  bordaFinal: number
  gotas: number
  pulso: number
  cicloX: number
  cicloY: number
  tremorX: number
  tremorY: number
  poco: number
  moldura: number
  chuva: number
  respingos: number
  linhas: number
}

/** O estado da cena em `t` (puro: o mesmo `t` dá sempre o mesmo estado). */
export function estadoDaMascara(t: number, reduzir: boolean): EstadoDaMascara {
  const tt = Math.max(0, t)
  const aceso = easeOutCubic(span(tt, 0, R.surgeFim))
  const vibracao = reduzir ? 0 : vibracaoEm(tt)
  const [dx, dy, giro] = tremorDaMascara(tt, vibracao)
  // Na mordida (ou no esmaecer do movimento reduzido) máscara e pá somem até 3,74 s.
  const esfarela = reduzir ? 0 : easeInQuad(span(tt, R.fechaInicio - 0.02, R.fecha))
  const some = reduzir ? 1 - span(tt, R.investida, R.fecha + 0.2) : 1 - esfarela
  const presente = tt < R.fecha + (reduzir ? 0.2 : 0) ? some : 0
  let almasVivas = 0
  for (let i = 0; i < ALMAS.length; i++) if (ALMAS[i].nasce <= tt && tt < FIM_DAS_ALMAS) almasVivas++
  const forma = easeInOutSine(span(tt, R.convergeInicio, R.formaFim))
  const abre = easeInOutCubic(span(tt, R.abreInicio, R.investida - 0.02))
  const fecha = easeInQuad(span(tt, R.fechaInicio, R.fecha))
  const imp = impactoEm(tt, reduzir)
  const p = painelEm(tt)
  const final = tt >= R.paineisFim ? 1 : 0
  const ang = anguloDoCiclo(tt)
  const pulso = final ? 0.5 - 0.5 * Math.cos(ang) : 0
  const ciclo = reduzir ? [1, 0] : [Math.cos(ang), Math.sin(ang)]
  let tremor = 0
  if (!reduzir) {
    if (tt >= R.fecha && tt < R.paineisInicio) tremor = 0.05 * Math.exp(-(tt - R.fecha) * 9) * Math.sin((tt - R.fecha) * 74)
    else if (p.indice >= 0 && p.desde < 0.25 && tt < R.paineisFim) tremor = 0.022 * Math.exp(-p.desde * 15) * Math.sin(p.desde * 82 + p.indice)
  }
  const naPassagem = tt >= R.paineisFim && p.indice >= 0
  const linhas = p.indice >= 0 && !reduzir && !naPassagem ? (imp.fase === 2 ? 1 : 1 - span(p.desde, IMPACTO_BRANCO_S + IMPACTO_NEGATIVO_S, 0.3)) * (imp.fase === 1 ? 0 : 1) : 0
  const passagem = span(tt, R.paineisFim, R.paineisFim + PASSAGEM_PARA_O_FINAL_S)
  const noPainel = p.indice >= 0 ? 1 : 0
  const assenta = span(tt, R.paineisFim, R.assentaFim - 0.05)
  const caveira = tt >= R.convergeInicio && tt < R.paineisInicio ? 1 : 0
  const comAlmas = easeOutCubic(span(tt, R.almasInicio - 0.15, R.almasInicio + 0.35))
  const tremeLuz = reduzir ? 1 : 1 - 0.18 * Math.min(1, vibracao) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 13.7 * tt))
  // Já acesa no surgir: de 0,4 s em diante a máscara tem de se ler (fendas, fio e presas), antes das almas.
  const luzDosOlhos = aceso * presente * (0.55 + 0.35 * Math.min(1, vibracao) + (reduzir ? 0.25 : 0.45) * comAlmas) * tremeLuz
  return {
    fade: 1 - easeOutCubic(span(tt, 0, R.cortinaFim)),
    aceso,
    // O fio acende de baixo para cima e fecha a volta toda até ~0,4 s (a máscara inteira legível cedo).
    revela: easeOutCubic(span(tt, 0.05, R.surgeFim - 0.05)),
    vibracao,
    mascaraX: dx,
    mascaraY: dy,
    mascaraGiro: giro,
    deslocamentoDaMascara: Math.hypot(dx, dy) + Math.abs(giro) * 0.5,
    deslocamentoDaPa: 0,
    brilhoDoFio: 0.9 + 0.5 * aceso + 0.45 * Math.min(1, vibracao) + (reduzir ? 0.3 * span(tt, R.vibraInicio, R.vibraFim) : 0),
    opacidadeMascara: aceso * presente,
    opacidadePa: aceso * presente,
    esfarela,
    luzDosOlhos,
    almasVivas,
    forma,
    // Movimento reduzido: a caveira esmaece de boca entreaberta e não morde.
    mandibula: reduzir ? 0.35 : abre * (1 - fecha),
    investida: reduzir ? 0 : easeInOutCubic(span(tt, R.investida, R.fecha - 0.02)),
    // Endurecer é cor e opacidade, sem movimento: igual no movimento reduzido. Em rampa reta: cada mancha
    // já endurece suave no shader, e assim a condensação se espalha por igual até ficar sólida.
    solido: span(tt, R.endureceInicio, R.endureceFim),
    caveira,
    tinta: tt >= R.tintaInicio && tt < R.paineisInicio ? (reduzir ? 1.6 : 1.25 * easeOutCubic(span(tt, R.tintaInicio, R.tintaFim))) : 0,
    tintaOpacidade: reduzir ? easeInOutSine(span(tt, R.tintaInicio, R.tintaFim)) : 1,
    painel: p.indice,
    painelDesde: p.desde,
    impacto: imp.fase,
    painelOpacidade: noPainel ? (reduzir ? 1 - passagem : 1) : 0,
    queima: naPassagem && !reduzir ? ritmoDaQueima(passagem) : 0,
    final,
    // A caveira final acende por cima do mesmo desenho da página (0,18 s): sem degrau na luma.
    // No movimento reduzido, o mesmo acender, mais lento (junto com a página que esmaece): nada surge num quadro só.
    finalOpacidade: final * easeOutCubic(span(tt, R.paineisFim, R.paineisFim + (reduzir ? 0.8 * PASSAGEM_PARA_O_FINAL_S : ACENDE_A_FINAL_S))),
    // A escala começa em 1 (o desenho bate com o do painel 6 enquanto a página queima); a respiração de 0,8% entra até 7,0 s.
    escalaFinal: reduzir || !final ? 1 : 1 + RESPIRACAO_DA_FINAL * (ciclo[1] * 0.5 + 0.5) * span(tt, R.paineisFim, R.loopInicio),
    bordaFinal: final ? 1 + 1.6 * (1 - easeOutCubic(assenta)) : 1,
    gotas: final,
    pulso,
    cicloX: ciclo[0],
    cicloY: ciclo[1],
    tremorX: tremor,
    tremorY: tremor * 0.7,
    // O poço violeta acende com a máscara (o preto dela precisa de um fundo para se destacar) e cresce sem degrau quando as almas saem.
    poco: 0.25 + 0.75 * Math.max(0.6 * aceso, 0.6 * Math.min(1, vibracao), tt < FIM_DAS_ALMAS ? comAlmas : 0, forma),
    // Na passagem (6,4 a 6,9 s) nada do painel 6 some num quadro: a calha escura da moldura apaga junto com a
    // queima (sem ela, a beira branca da página aparecia até a borda da tela), a chuva desce até a do final e os
    // respingos da tela se apagam.
    moldura: noPainel ? (naPassagem ? 1 - easeInOutSine(span(passagem, 0, 0.7)) : 1) : 0,
    chuva: noPainel && !naPassagem ? (imp.fase === 0 ? 1 : 0) : final ? 1 + ((reduzir ? 0 : CHUVA_DO_FINAL) - 1) * passagem : 0,
    // No final, os respingos são os da nuvem de nanquim (mexem com ela); os da tela parariam no loop.
    respingos: noPainel ? (naPassagem ? 1 - passagem : imp.fase === 0 ? 1 : 0) : 0,
    linhas,
  }
}

/** Pose da caveira (crânio + mandíbula) em `t`: centro, altura e abertura da boca (mundo). */
function poseDaCaveira(e: EstadoDaMascara): { x: number; y: number; altura: number; queda: number } {
  const k = e.investida
  const q = quadroDaCaveira({
    x: CAVEIRA_FORMADA.x + (CAVEIRA_MORDENDO.x - CAVEIRA_FORMADA.x) * k,
    y: CAVEIRA_FORMADA.y + (CAVEIRA_MORDENDO.y - CAVEIRA_FORMADA.y) * k,
    conteudo: CAVEIRA_FORMADA.conteudo + (CAVEIRA_MORDENDO.conteudo - CAVEIRA_FORMADA.conteudo) * k,
  })
  return { x: q.x, y: q.y, altura: q.altura, queda: QUEDA_DA_MANDIBULA * q.altura * e.mandibula }
}

// ── Cores e shaders ──────────────────────────────────────────────────────────

type Cor = readonly [number, number, number]
const VIOLETA: Cor = [0.56, 0.25, 1.0]
const VIOLETA_CLARO: Cor = [0.8, 0.62, 1.0]
const TINTA: Cor = [0.008, 0.005, 0.012]
const PAPEL: Cor = [0.93, 0.91, 0.94]
/** O branco-gelo do quadro A (#f4f2ee), o mesmo da forja-bandana. */
const BRANCO_DO_IMPACTO: Cor = [0xf4 / 255, 0xf2 / 255, 0xee / 255]
const glsl = (c: Cor) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`

const VERTICE = /* glsl */ `
varying vec2 vUv;
varying vec3 vMundo;
void main() {
  vUv = uv;
  vec4 m = modelMatrix * vec4(position, 1.0);
  vMundo = m.xyz;
  gl_Position = projectionMatrix * viewMatrix * m;
}`

const RUIDO = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * ruido(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}`

/** Fundo: quase preto arroxeado, poço violeta atrás das peças, fumaça girando no ciclo de 3 s. Impact frame: A branco, B preto. */
const FRAG_FUNDO = /* glsl */ `
uniform vec2 uCiclo;
uniform float uAceso;
uniform float uPoco;
uniform vec2 uCentroDoPoco;
uniform float uImpacto;
uniform float uPagina;
uniform float uFinal;
uniform float uPulso;
varying vec3 vMundo;
${RUIDO}
void main() {
  if (uImpacto > 1.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  if (uImpacto > 0.5) { gl_FragColor = vec4(${glsl(BRANCO_DO_IMPACTO)}, 1.0); return; }
  vec2 p = vMundo.xy;
  vec2 giro = uCiclo * 0.32;
  float n = fbm(p * vec2(0.5, 0.4) + giro);
  float n2 = fbm(p * 1.05 - giro * 1.6 + vec2(5.2, 1.3));
  float fumaca = smoothstep(0.32, 0.9, 0.65 * n + 0.5 * n2);
  float r = length((p - uCentroDoPoco) / vec2(3.4, 2.7));
  float poco = exp(-r * r * 1.5);
  vec3 cor = vec3(0.014, 0.008, 0.022) + vec3(0.17, 0.06, 0.33) * poco * uPoco * (0.5 + 0.7 * fumaca) * (0.85 + 0.3 * uPulso * uFinal);
  cor *= 0.3 + 0.7 * uAceso;
  cor = mix(cor, vec3(0.006, 0.004, 0.01) + vec3(0.03, 0.01, 0.05) * fumaca, uPagina);
  cor += (hash(floor(p * 160.0)) - 0.5) * 0.006;
  gl_FragColor = vec4(max(cor, 0.0), 1.0);
}`

/**
 * Máscara e pá (imagem com alfa, pré-multiplicada). O corpo fica escuro; só o
 * que já é fio violeta na imagem ganha brilho (uBrilho, a vibração). O fio
 * acende de baixo para cima (uRevela). Na mordida, a peça esfarela em tinta
 * (uEsfarela): grãos somem pelo ruído, com a beira acesa.
 */
const FRAG_PECA = /* glsl */ `
uniform sampler2D uTex;
uniform float uOpacidade;
uniform float uBrilho;
uniform float uRevela;
uniform float uEsfarela;
varying vec2 vUv;
${RUIDO}
void main() {
  vec4 c = texture2D(uTex, vUv);
  float luz = max(c.r, max(c.g, c.b));
  float fio = smoothstep(0.16, 0.5, luz);
  float revela = 1.0 - smoothstep(uRevela - 0.12, uRevela, vUv.y);
  vec3 cor = c.rgb * mix(0.45 + 0.55 * revela, uBrilho * revela, fio);
  float a = c.a;
  if (uEsfarela > 0.0) {
    float n = fbm(vUv * 11.0 + 3.7);
    float limiar = 1.0 - uEsfarela * 1.2;
    float vivo = smoothstep(limiar - 0.04, limiar, n);
    float brasa = exp(-abs(n - limiar) * 30.0) * step(0.001, uEsfarela);
    cor = cor * (1.0 - vivo) + ${glsl(VIOLETA_CLARO)} * brasa * a * (1.0 - vivo);
    a *= 1.0 - vivo;
  }
  gl_FragColor = vec4(cor, a) * uOpacidade;
}`

/** Alma: a ilustração (fundo preto = nada), somada; a fumaça ondula um pouco no uv. */
const FRAG_ALMA = /* glsl */ `
uniform sampler2D uTex;
uniform float uBrilho;
uniform float uTempo;
uniform float uSemente;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 onda = vec2(ruido(vUv * 5.0 + vec2(uTempo * 2.6, uSemente)), ruido(vUv * 5.0 + vec2(uSemente * 1.7, uTempo * 2.6))) - 0.5;
  vec2 uv = vUv + onda * 0.022 * smoothstep(0.15, 0.6, length(vUv - 0.5));
  vec3 c = texture2D(uTex, uv).rgb;
  vec2 d = abs(vUv - 0.5) * 2.0;
  float borda = (1.0 - smoothstep(0.78, 1.0, d.x)) * (1.0 - smoothstep(0.78, 1.0, d.y));
  gl_FragColor = vec4(c * uBrilho * borda, 1.0);
}`

/**
 * Crânio e mandíbula, na frente da máscara. A caveira nasce de FUMAÇA: a mesma
 * ilustração em violeta translúcido (o osso brilha, o nanquim fica escuro, então
 * o rosto já se lê e a máscara aparece através dela), subindo e ondulando, que
 * brota dos focos onde as almas chegam (uFocos), com a frente acesa. Depois
 * endurece em nanquim (uSolido): a tinta condensa em manchas, o preto antes do
 * osso, até a caveira ficar opaca. Um aro violeta fora da silhueta (o alfa
 * borrado de um mip baixo: uma amostra só) a contorna nas duas fases.
 */
const FRAG_CAVEIRA = /* glsl */ `
uniform sampler2D uTex;
uniform float uOpacidade;
uniform float uForma;
uniform vec3 uFocos[7];
uniform float uAro;
uniform vec4 uSemAro;
uniform float uOsso;
uniform float uSolido;
uniform float uTempo;
varying vec2 vUv;
${RUIDO}
void main() {
  vec4 c = texture2D(uTex, vUv);
  float campo = uForma * 1.3 - 0.3;
  for (int i = 0; i < 7; i++) campo = max(campo, uFocos[i].z - length(vUv - uFocos[i].xy));
  float n = fbm(vUv * 6.0 + 1.3) * 0.45;
  float dentro = smoothstep(n - 0.03, n + 0.03, campo);
  float frente = exp(-abs(campo - n) * 26.0) * (1.0 - step(0.999, uForma));
  // O buraco da boca no crânio (uSemAro, retângulo em uv) não ganha aro: lá dentro é breu, não beira.
  float buraco = step(uSemAro.x, vUv.x) * step(vUv.x, uSemAro.z) * step(uSemAro.y, vUv.y) * step(vUv.y, uSemAro.w);
  float aro = max(texture2D(uTex, vUv, 3.0).a, 0.7 * texture2D(uTex, vUv, 4.5).a) * (1.0 - c.a) * (1.0 - buraco);
  // Fumaça (cor somada além do alfa: brilha sem tapar a máscara de trás).
  float claro = max(c.r, max(c.g, c.b)) / max(c.a, 0.001);
  vec2 torce = vec2(ruido(vUv * 3.0 + vec2(0.0, uTempo * 0.6)), ruido(vUv * 3.0 + vec2(4.1, -uTempo * 0.6))) - 0.5;
  float fumo = fbm(vUv * vec2(7.0, 5.0) + torce * 1.4 + vec2(0.0, -uTempo * 0.4));
  float denso = fumo * fumo;
  vec3 fumaca = ${glsl(VIOLETA)} * c.a * (0.05 + 0.6 * claro) * (0.3 + 1.6 * denso);
  float aFumaca = c.a * (0.12 + 0.55 * denso) * (1.0 + 0.4 * (1.0 - claro));
  // Endurece em manchas, o nanquim antes do osso: uSolido 0 é só fumaça, 1 é só nanquim.
  // A vez de cada mancha vem do ruído espalhado em 0 a 1 (o fbm cru se junta no meio e tudo endurecia de uma vez).
  float s = clamp(uSolido * (1.0 + 0.45 * (1.0 - claro)), 0.0, 1.0);
  float vez = clamp((fbm(vUv * 4.0 + 7.3) - 0.2) / 0.55, 0.0, 1.0);
  float solido = smoothstep(vez - 0.2, vez + 0.2, s * 1.4 - 0.2);
  vec3 corDentro = mix(fumaca, c.rgb * uOsso, solido);
  float aDentro = mix(aFumaca, c.a, solido);
  vec3 cor = corDentro * dentro + ${glsl(VIOLETA)} * frente * c.a * 1.8 + ${glsl(VIOLETA)} * aro * uAro * dentro;
  float a = max(aDentro * dentro, aro * uAro * 0.55 * dentro);
  gl_FragColor = vec4(cor, a) * uOpacidade;
}`

/**
 * A boca por dentro: atrás do crânio, que tem um buraco onde estava a mandíbula;
 * quando ela cai, o buraco mostra este breu com as almas brilhando lá no fundo.
 */
const FRAG_BOCA = /* glsl */ `
uniform float uOpacidade;
uniform float uTempo;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 d = (vUv - 0.5) * vec2(2.0, 2.0);
  float lados = 1.0 - smoothstep(0.86, 1.0, abs(d.x));
  float fundo = exp(-dot(d * vec2(1.3, 2.2), d * vec2(1.3, 2.2))) * (0.6 + 0.8 * fbm(vUv * vec2(5.0, 3.0) + vec2(uTempo * 1.7, 0.0)));
  vec3 cor = ${glsl(TINTA)} + ${glsl(VIOLETA)} * fundo * 0.22;
  gl_FragColor = vec4(cor * lados, lados) * uOpacidade;
}`

/**
 * A luz atrás da máscara: violeta, aparece só em volta da silhueta (contraluz). As fendas
 * da máscara são breu opaco no desenho: o juiz reprovou as fendas cheias de violeta.
 */
const FRAG_LUZ = /* glsl */ `
uniform float uLuz;
uniform float uTempo;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 d = (vUv - 0.5) * 2.0;
  float n = fbm(vUv * 4.0 + vec2(uTempo * 1.3, -uTempo * 0.9));
  float luz = exp(-dot(d, d) * 2.4) * (0.7 + 0.6 * n);
  vec3 cor = ${glsl(VIOLETA)} * luz * 1.5 + ${glsl(VIOLETA_CLARO)} * luz * luz * luz * 0.9;
  gl_FragColor = vec4(cor * uLuz, 1.0);
}`

/**
 * Painel de mangá (a ilustração cobrindo a tela). Impact frame: fase 1 = quadro
 * branco com a silhueta preta (o painel em duas cores, cortado na mediana da
 * luma: metade tinta, metade papel); fase 2 = o negativo do painel. Cortar na
 * mediana e ter o painel com média 0,5 deixa as três fases com a mesma luma
 * média: o impacto bate pela forma, não por clarão.
 */
const FRAG_PAINEL_IMG = /* glsl */ `
uniform sampler2D uTex;
uniform float uOpacidade;
uniform float uImpacto;
uniform float uLimiar;
uniform vec2 uEscala;
uniform vec2 uDesloca;
uniform float uQueima;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 uv = (vUv - 0.5) * uEscala + 0.5 + uDesloca;
  vec3 c = texture2D(uTex, uv).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 cor = c;
  if (uImpacto > 1.5) cor = vec3(1.0) - c;
  else if (uImpacto > 0.5) cor = mix(${glsl(TINTA)}, ${glsl(BRANCO_DO_IMPACTO)}, step(uLimiar, l));
  float a = 1.0;
  if (uQueima > 0.0) {
    // A página queima das beiradas para o meio (a caveira do painel some por último) com a beira acesa.
    float r = length((vUv - 0.5) * vec2(1.0, 0.5625)) / 0.574;
    float campo = 0.62 * (1.0 - r) + 0.38 * smoothstep(0.2, 0.8, fbm(vUv * vec2(7.0, 4.0) + 2.7));
    float limiar = uQueima * 1.08 - 0.04;
    float vivo = smoothstep(limiar - 0.015, limiar + 0.015, campo);
    float beira = exp(-abs(campo - limiar) * 55.0) * (1.0 - vivo);
    cor = cor * vivo + ${glsl(VIOLETA)} * beira * 1.4;
    a = max(vivo, beira * 0.9);
  }
  gl_FragColor = vec4(cor * uOpacidade, uOpacidade * a);
}`

/** Linhas de velocidade, chuva diagonal, respingos e a moldura do painel (calha escura, linha e brilho violeta). */
const FRAG_SOBRE_PAINEL = /* glsl */ `
uniform float uImpacto;
uniform float uLinhas;
uniform vec2 uCentro;
uniform float uSemente;
uniform float uChuva;
uniform float uRespingos;
uniform float uMoldura;
uniform float uInclina;
uniform vec2 uMeiaVista;
uniform vec2 uCiclo;
varying vec3 vMundo;
${RUIDO}
float agulhas(vec2 d) {
  float r = length(d);
  float N = 110.0;
  float x = (atan(d.y, d.x) / 6.2831853 + 0.5) * N;
  float i = floor(x);
  float h1 = hash(vec2(i, uSemente));
  float h2 = hash(vec2(i + 17.0, uSemente));
  float h3 = hash(vec2(i + 41.0, uSemente));
  float h4 = hash(vec2(i + 73.0, uSemente));
  float dist = abs(x - (i + 0.3 + 0.4 * h1)) * (6.2831853 / N) * r;
  float inicio = 0.55 * uMeiaVista.y * (0.8 + 0.9 * h2);
  float meia = r * (0.0025 + 0.0075 * h3) * smoothstep(inicio, inicio + 0.7, r);
  float aa = max(fwidth(dist), 1e-5);
  return (1.0 - smoothstep(meia - aa, meia + aa, dist)) * step(0.4, h4) * step(inicio, r);
}
void main() {
  vec2 p = vMundo.xy;
  float px = max(fwidth(p.x), 1e-5);
  float fase = atan(uCiclo.y, uCiclo.x) / 6.2831853 + 0.5;
  vec3 cor = vec3(0.0);
  float alfa = 0.0;
  if (uLinhas > 0.0) {
    float l = agulhas(p - uCentro) * uLinhas;
    vec3 corDaLinha = uImpacto > 1.5 ? vec3(1.0) : vec3(0.0);
    cor = mix(cor, corDaLinha, l);
    alfa = max(alfa, l);
  }
  if (uChuva > 0.0) {
    vec2 q = mat2(0.94, 0.342, -0.342, 0.94) * p;
    float coluna = floor(q.x / 0.05);
    float hc = hash(vec2(coluna, 3.7));
    float y = q.y + fase * 6.0 + hc * 7.0;
    float celula = fract(y / 1.5);
    float risco = (1.0 - smoothstep(0.0, 0.18 + 0.2 * hc, celula)) * step(0.55, hash(vec2(coluna, floor(y / 1.5))));
    float fino = 1.0 - smoothstep(0.4 * px, 1.3 * px, abs(fract(q.x / 0.05) - 0.5) * 0.05);
    float chuva = risco * fino * uChuva * (0.25 + 0.3 * hc);
    cor = mix(cor, vec3(1.0), chuva);
    alfa = max(alfa, chuva);
  }
  if (uRespingos > 0.0) {
    vec2 c = p / 0.026;
    vec2 ci = floor(c);
    float h = hash(ci + uSemente * 7.0);
    float mancha = smoothstep(0.62, 0.74, fbm(p * 0.9 + vec2(uSemente * 1.3, 2.1)));
    float r = 0.14 + 0.3 * hash(ci + 11.0);
    float ponto = (1.0 - smoothstep(r - 0.1, r + 0.05, length(fract(c) - 0.5))) * step(0.955, h) * mancha * uRespingos;
    cor = mix(cor, vec3(0.95), ponto);
    alfa = max(alfa, ponto * 0.9);
  }
  if (uMoldura > 0.0) {
    float m = 0.035 * uMeiaVista.y;
    float topo = uMeiaVista.y - m - uInclina * p.x;
    float pe = -uMeiaVista.y + m + uInclina * 0.6 * p.x;
    float lado = uMeiaVista.x - m;
    float dentro = min(min(topo - p.y, p.y - pe), lado - abs(p.x));
    float linha = 1.0 - smoothstep(1.0 * px, 2.2 * px, abs(dentro));
    float calha = 1.0 - smoothstep(-0.5 * px, 0.5 * px, dentro);
    float brilho = exp(-abs(dentro) / 0.06);
    vec3 corDaLinha = uImpacto > 0.5 && uImpacto < 1.5 ? vec3(0.0) : ${glsl(VIOLETA_CLARO)};
    vec3 corDaCalha = uImpacto > 0.5 && uImpacto < 1.5 ? ${glsl(BRANCO_DO_IMPACTO)} : vec3(0.004, 0.002, 0.008) + ${glsl(VIOLETA)} * brilho * 0.6;
    cor = mix(cor, corDaCalha, calha * uMoldura);
    alfa = max(alfa * (1.0 - calha * uMoldura), calha * uMoldura);
    float halo = brilho * (1.0 - calha) * uMoldura * (uImpacto > 0.5 ? 0.0 : 0.5);
    cor = mix(cor, ${glsl(VIOLETA)}, halo);
    alfa = max(alfa, halo);
    cor = mix(cor, corDaLinha, linha * uMoldura);
    alfa = max(alfa, linha * uMoldura);
  }
  gl_FragColor = vec4(cor * alfa, alfa);
}`

/** A tela vira tinta: mancha preta de borda rasgada que se abre da boca, com respingos brancos e fio violeta na frente. */
const FRAG_TINTA = /* glsl */ `
uniform float uCobre;
uniform float uOpacidade;
uniform vec2 uCentro;
uniform vec2 uMeiaVista;
varying vec3 vMundo;
${RUIDO}
void main() {
  vec2 d = vMundo.xy - uCentro;
  float r = length(d) / uMeiaVista.y;
  float ang = atan(d.y, d.x);
  float borda = uCobre * 1.75 + 0.22 * (fbm(vec2(ang * 2.2, 1.7)) - 0.5) + 0.08 * (ruido(vec2(ang * 13.0, 4.0)) - 0.5);
  float px = max(fwidth(r), 1e-5);
  float dentro = 1.0 - smoothstep(borda - px, borda + px, r);
  float alem = clamp((r - borda) / 0.25, 0.0, 1.0);
  vec2 c = vMundo.xy / 0.022;
  float gota = step(0.93, hash(floor(c) + 3.0)) * (1.0 - smoothstep(0.2, 0.45, length(fract(c) - 0.5))) * (1.0 - alem) * step(borda, r);
  float frente = exp(-abs(r - borda) * 34.0) * (1.0 - dentro);
  float salpico = step(0.965, hash(floor(c * 1.3) + 9.0)) * dentro * (1.0 - smoothstep(0.0, 0.3, borda - r));
  vec3 cor = ${glsl(TINTA)} + ${glsl(VIOLETA)} * frente * 1.2 + ${glsl(PAPEL)} * salpico * 0.8;
  float alfa = max(max(dentro, gota), frente * 0.8);
  gl_FragColor = vec4(cor * alfa, alfa) * uOpacidade;
}`

/**
 * A caveira final, viva: a MESMA caveira da mordida (osso claro, nanquim preto
 * nas órbitas, no nariz, entre os dentes e nas rachaduras), recortada pela
 * silhueta. A borda violeta é o alfa borrado (dois mips) do lado de fora: um fio
 * colado no contorno e um halo largo e fraco, que pulsam no ciclo de 3 s
 * (uPulso) e acendem mais na chegada (uBorda). Por dentro, nada de brilho: o
 * preto continua preto e o branco só onde o desenho tem luz.
 */
const FRAG_FINAL = /* glsl */ `
uniform sampler2D uTex;
uniform float uOpacidade;
uniform float uBorda;
uniform float uPulso;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uTex, vUv);
  float perto = texture2D(uTex, vUv, 1.6).a;
  float longe = texture2D(uTex, vUv, 3.8).a;
  float fora = 1.0 - c.a;
  float forca = uBorda * (0.62 + 0.76 * uPulso);
  float fio = smoothstep(0.04, 0.5, perto) * fora;
  float halo = longe * fora;
  float aro = (0.85 * fio + 0.5 * halo) * forca;
  // O osso escurece um pouco perto da beira (volume de nanquim): o branco fica onde o desenho tem luz.
  vec3 osso = c.rgb * mix(0.8, 1.0, smoothstep(0.62, 0.99, longe));
  vec3 cor = osso + ${glsl(VIOLETA)} * aro * 1.15 + ${glsl(VIOLETA_CLARO)} * fio * fio * 0.35 * forca;
  float a = max(c.a, min(1.0, aro * 0.9));
  gl_FragColor = vec4(cor, a) * uOpacidade;
}`

/**
 * A nuvem de nanquim em volta da caveira final (textura de densidade da tinta,
 * desenhada pela IA na mesma página do painel 6). Preto arroxeado por dentro e
 * violeta só na beira: o mip borrado passa do nítido logo fora da mancha (halo)
 * e a meia tinta do pincel seco vira franja acesa; o papel que sobrou dentro de
 * uma mancha densa vira respingo claro (o spray das refs 4 e 5). O uv ondula
 * num círculo do ciclo (uCiclo), então a fumaça e os respingos mexem de leve e
 * fecham a volta de 3 s iguais. A beira da página já vem rasgada no desenho.
 */
const FRAG_NANQUIM = /* glsl */ `
uniform sampler2D uTex;
uniform float uOpacidade;
uniform float uPulso;
uniform vec2 uCiclo;
uniform vec2 uEscala;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 uv = (vUv - 0.5) * uEscala + 0.5;
  vec2 giro = uCiclo * 0.42;
  vec2 onda = vec2(fbm(uv * vec2(3.2, 2.4) + giro), fbm(uv * vec2(3.2, 2.4) - giro + 3.7)) - 0.5;
  uv += onda * vec2(0.006, 0.009);
  float d = texture2D(uTex, uv).r;
  float perto = texture2D(uTex, uv, 2.2).r;
  float longe = texture2D(uTex, uv, 4.2).r;
  float tinta = smoothstep(0.1, 0.5, d);
  // A névoa do pincel seco (meia tinta) é fumaça escura: tapa o poço violeta atrás, não brilha.
  float nevoa = smoothstep(0.03, 0.3, d) * 0.8;
  float halo = clamp(perto - d, 0.0, 1.0) * 1.9 + clamp(longe - perto, 0.0, 1.0) * 0.2;
  float franja = smoothstep(0.05, 0.2, d) * (1.0 - smoothstep(0.2, 0.45, d));
  float brilho = (halo + franja * 0.2) * (0.7 + 0.55 * uPulso);
  float spray = (1.0 - smoothstep(0.1, 0.35, d)) * smoothstep(0.62, 0.88, perto);
  vec3 cor = ${glsl(TINTA)} * max(tinta, nevoa) + ${glsl(VIOLETA)} * brilho * 0.9 + ${glsl(VIOLETA_CLARO)} * spray * 0.85;
  float a = clamp(max(max(tinta, nevoa), max(brilho * 0.75, spray * 0.9)), 0.0, 1.0);
  gl_FragColor = vec4(cor, a) * uOpacidade;
}`

/** Uma gota de tinta escorrendo: risco fino que desce com a cabeça redonda, preto com beira violeta. */
const FRAG_GOTA = /* glsl */ `
uniform float uComprimento;
uniform float uOpacidade;
varying vec2 vUv;
void main() {
  float y = 1.0 - vUv.y;
  float x = abs(vUv.x - 0.5) * 2.0;
  float L = max(uComprimento, 0.001);
  float largura = 0.22 + 0.3 * smoothstep(0.0, 1.0, y / L);
  float corpo = step(y, L) * (1.0 - smoothstep(largura, largura + 0.12, x));
  float cabeca = 1.0 - smoothstep(0.5, 0.62, length(vec2(x * 0.5, (y - L) * 4.0)));
  float tinta = max(corpo, cabeca);
  float beira = max(step(y, L + 0.12) * (1.0 - smoothstep(largura + 0.12, largura + 0.4, x)), 1.0 - smoothstep(0.62, 0.9, length(vec2(x * 0.5, (y - L) * 4.0))));
  float aro = max(beira - tinta, 0.0);
  vec3 cor = ${glsl(TINTA)} * tinta + ${glsl(VIOLETA)} * aro * 0.8;
  float a = max(tinta, aro * 0.7);
  gl_FragColor = vec4(cor * a, a) * uOpacidade;
}`

// ── A cena ───────────────────────────────────────────────────────────────────

interface Descartavel {
  dispose: () => void
}

/** Rastro de cada alma: cópias atrás dela no tempo, cada vez mais fracas (borrão de movimento). */
const RASTROS: readonly { atraso: number; brilho: number; escala: number }[] = [
  { atraso: 0, brilho: 1, escala: 1 },
  { atraso: 0.035, brilho: 0.42, escala: 1.07 },
  { atraso: 0.07, brilho: 0.18, escala: 1.14 },
]
/** Ordem de render: atrás e na frente da máscara. */
const ORDEM = {
  fundo: 0,
  almaAtras: 1,
  luzDosOlhos: 4,
  mascara: 5,
  pa: 6,
  /**
   * A caveira da abertura fica na frente da máscara e da pá do começo ao fim, sem trocar de lugar (a troca
   * em 3,6 s era um corte seco de 1 quadro); a boca por dentro, atrás do osso. As almas da frente passam
   * por cima dela.
   */
  boca: 6.4,
  caveira: 6.5,
  almaFrente: 7,
  /** A nuvem do final fica ATRÁS da página do painel 6: a página queima e mostra a tinta onde estava. */
  nanquim: 10,
  painel: 12,
  /** A caveira final fica NA FRENTE da página: acende sobre o desenho igual dela e a queima nunca passa pelo rosto. */
  final: 12.4,
  gotas: 12.5,
  sobrePainel: 13,
  tinta: 14,
} as const
/** Passo da derivada (s) para alinhar a alma com o voo. */
const PASSO_DA_DIRECAO = 0.004

const URL_DAS_ALMAS = [urlAlma0, urlAlma1, urlAlma2, urlAlma3, urlAlma4, urlAlma5]
const URL_DOS_PAINEIS = [urlPainel0, urlPainel1, urlPainel2, urlPainel3, urlPainel4, urlPainel5]

const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function criarCenaMascaraCaveira(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const reduzir = opcoes.reduzirMovimento
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 120)
  scene.add(camera)
  let distancia = DISTANCIA_PADRAO
  let aspecto = 16 / 9
  const meiaVista = new THREE.Vector2(VISTA_ALTURA * 0.5 * aspecto, VISTA_ALTURA * 0.5)

  // As imagens carregam fora do relógio; `pronta` resolve quando todas chegaram e rejeita se uma falhar.
  const carregador = new THREE.TextureLoader()
  const esperas: Promise<void>[] = []
  const textura = (url: string, comAlfa: boolean): Three.Texture => {
    let tex: Three.Texture | null = null
    esperas.push(
      new Promise<void>((ok, falha) => {
        tex = carregador.load(
          url,
          () => ok(),
          undefined,
          () => falha(new Error(`imagem da máscara e caveira não carregou: ${url.slice(0, 60)}`)),
        )
      }),
    )
    const pronta = tex as unknown as Three.Texture
    pronta.premultiplyAlpha = comAlfa
    return guardar(pronta)
  }
  const texMascara = textura(urlMascara, true)
  const texPa = textura(urlPa, true)
  const texAlmas = URL_DAS_ALMAS.map((u) => textura(u, false))
  const texCranio = textura(urlCranio, true)
  const texMandibula = textura(urlMandibula, true)
  const texFinal = textura(urlCaveiraFinal, true)
  const texNanquim = textura(urlNanquimFinal, false)
  const texPaineis = URL_DOS_PAINEIS.map((u) => textura(u, false))
  const pronta = Promise.all(esperas).then(() => undefined)
  // Ninguém esperando (o som do gravador monta uma cena só para tocar): a falha não vira rejeição solta.
  pronta.catch(() => undefined)

  const plano = guardar(new THREE.PlaneGeometry(1, 1))
  const telaCheia = guardar(new THREE.PlaneGeometry(80, 50))
  const material = (fragmentShader: string, uniforms: Record<string, Three.IUniform>, aditivo = false) =>
    guardar(
      new THREE.ShaderMaterial({
        vertexShader: VERTICE,
        fragmentShader,
        uniforms,
        transparent: true,
        premultipliedAlpha: !aditivo,
        blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        depthTest: false,
      }),
    )
  const pendurar = (malha: Three.Mesh, nome: string, ordem: number) => {
    malha.name = nome
    malha.renderOrder = ordem
    malha.frustumCulled = false
    scene.add(malha)
    return malha
  }

  // Fundo.
  const uFundo = {
    uCiclo: { value: new THREE.Vector2(1, 0) },
    uAceso: { value: 0 },
    uPoco: { value: 0 },
    uCentroDoPoco: { value: new THREE.Vector2(CENTRO_DA_MASCARA[0], 0.2) },
    uImpacto: { value: 0 },
    uPagina: { value: 0 },
    uFinal: { value: 0 },
    uPulso: { value: 0 },
  }
  const fundoMat = guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_FUNDO, uniforms: uFundo, depthWrite: false, depthTest: false }))
  const fundo = pendurar(new THREE.Mesh(telaCheia, fundoMat), 'fundo', ORDEM.fundo)
  fundo.position.z = -0.5

  // Almas: 3 malhas cada (a alma e dois rastros), cada uma com a ilustração dela.
  const almas = ALMAS.map((a, i) =>
    RASTROS.map((r, k) => {
      const u = { uTex: { value: texAlmas[a.textura] }, uBrilho: { value: 0 }, uTempo: { value: 0 }, uSemente: { value: a.fase + k * 0.37 } }
      const malha = pendurar(new THREE.Mesh(plano, material(FRAG_ALMA, u, true)), k === 0 ? `alma-${i}` : `alma-${i}-rastro-${k}`, ORDEM.almaAtras)
      malha.position.z = ALMAS_Z
      return { malha, u, r }
    }),
  )

  // Máscara e pá.
  const uniformsDaPeca = (tex: Three.Texture) => ({ uTex: { value: tex }, uOpacidade: { value: 0 }, uBrilho: { value: 1 }, uRevela: { value: 0 }, uEsfarela: { value: 0 } })
  const uMascara = uniformsDaPeca(texMascara)
  const uPa = uniformsDaPeca(texPa)
  const mascara = pendurar(new THREE.Mesh(plano, material(FRAG_PECA, uMascara)), 'mascara', ORDEM.mascara)
  mascara.scale.set(MASCARA_QUADRO[0], MASCARA_QUADRO[1], 1)
  mascara.position.set(CENTRO_DA_MASCARA[0], CENTRO_DA_MASCARA[1], MASCARA_Z)
  const pa = pendurar(new THREE.Mesh(plano, material(FRAG_PECA, uPa)), 'pa', ORDEM.pa)
  pa.scale.set((PA_ALTURA * P.pa.largura) / P.pa.altura, PA_ALTURA, 1)
  pa.position.set(PA_CENTRO[0], PA_CENTRO[1], MASCARA_Z + 0.01)
  pa.rotation.z = PA_GIRO

  // A luz atrás da máscara: contraluz em volta da silhueta (as fendas são breu opaco).
  const uLuz = { uLuz: { value: 0 }, uTempo: { value: 0 } }
  const luzDosOlhos = pendurar(new THREE.Mesh(plano, material(FRAG_LUZ, uLuz, true)), 'luzDosOlhos', ORDEM.luzDosOlhos)
  const olhos = daMascara(P.mascara.largura / 2, OLHOS_DA_MASCARA_V * P.mascara.altura)
  luzDosOlhos.scale.set(MASCARA_QUADRO[0] * 0.78, MASCARA_QUADRO[1] * 0.3, 1)

  // Caveira que as almas formam: boca (breu), crânio e mandíbula.
  const uBoca = { uOpacidade: { value: 0 }, uTempo: { value: 0 } }
  const boca = pendurar(new THREE.Mesh(plano, material(FRAG_BOCA, uBoca)), 'boca', ORDEM.boca)
  const uniformsDaCaveira = (tex: Three.Texture, semAro: Three.Vector4) => ({
    uTex: { value: tex },
    uOpacidade: { value: 0 },
    uForma: { value: 0 },
    uFocos: { value: FOCOS_DA_CAVEIRA.map(() => new THREE.Vector3(0, 0, -1)) },
    uAro: { value: 1 },
    uSemAro: { value: semAro },
    uOsso: { value: 1 },
    uSolido: { value: 0 },
    uTempo: { value: 0 },
  })
  // O buraco da boca no uv do crânio (v para cima), um pouco maior que o recorte por causa do borrão do mip.
  const buracoDaBoca = new THREE.Vector4(P.caveira.boca.x0 - 0.01, 1 - P.caveira.queixo - 0.01, P.caveira.boca.x1 + 0.01, 1 - P.caveira.dentes + 0.012)
  const uCranio = uniformsDaCaveira(texCranio, buracoDaBoca)
  // A mandíbula não tem aro próprio: o do crânio contorna a caveira inteira.
  const uMandibula = uniformsDaCaveira(texMandibula, new THREE.Vector4(-1, -1, 2, 2))
  const cranio = pendurar(new THREE.Mesh(plano, material(FRAG_CAVEIRA, uCranio)), 'cranio', ORDEM.caveira)
  const mandibula = pendurar(new THREE.Mesh(plano, material(FRAG_CAVEIRA, uMandibula)), 'mandibula', ORDEM.caveira)
  const almasQueFormam = ALMAS.map((a, i) => ({ a, i })).filter(({ a }) => a.destino === 'caveira')

  // Caveira final, a nuvem de nanquim atrás dela e as gotas que escorrem dela.
  const uNanquim = {
    uTex: { value: texNanquim },
    uOpacidade: { value: 0 },
    uPulso: { value: 0 },
    uCiclo: { value: new THREE.Vector2(1, 0) },
    uEscala: { value: new THREE.Vector2(1, 1) },
  }
  const nanquimFinal = pendurar(new THREE.Mesh(plano, material(FRAG_NANQUIM, uNanquim)), 'nanquimFinal', ORDEM.nanquim)
  const uFinal = {
    uTex: { value: texFinal },
    uOpacidade: { value: 0 },
    uBorda: { value: 1 },
    uPulso: { value: 0 },
  }
  const caveiraFinal = pendurar(new THREE.Mesh(plano, material(FRAG_FINAL, uFinal)), 'caveiraFinal', ORDEM.final)
  const gotas = P.final.gotas.map((g, j) => {
    const u = { uComprimento: { value: 0 }, uOpacidade: { value: 0 } }
    const malha = pendurar(new THREE.Mesh(plano, material(FRAG_GOTA, u)), `gota-${j}`, ORDEM.gotas)
    return { malha, u, g, fase: (j * 0.618) % 1 }
  })

  // Painéis: um por ilustração, cobrindo a vista.
  const paineis = texPaineis.map((tex, k) => {
    const u = {
      uTex: { value: tex },
      uOpacidade: { value: 0 },
      uImpacto: { value: 0 },
      uLimiar: { value: P.paineis[k].limiar },
      uEscala: { value: new THREE.Vector2(1, 1) },
      uDesloca: { value: new THREE.Vector2(0, 0) },
      uQueima: { value: 0 },
    }
    const malha = pendurar(new THREE.Mesh(plano, material(FRAG_PAINEL_IMG, u)), `painel-${k}`, ORDEM.painel)
    malha.position.z = 0.015
    return { malha, u }
  })

  // Por cima: linhas, chuva, respingos e moldura; e a tinta da mordida.
  const uSobre = {
    uImpacto: { value: 0 },
    uLinhas: { value: 0 },
    uCentro: { value: new THREE.Vector2() },
    uSemente: { value: 0 },
    uChuva: { value: 0 },
    uRespingos: { value: 0 },
    uMoldura: { value: 0 },
    uInclina: { value: 0 },
    uMeiaVista: { value: meiaVista },
    uCiclo: { value: new THREE.Vector2(1, 0) },
  }
  const sobrePainel = pendurar(new THREE.Mesh(telaCheia, material(FRAG_SOBRE_PAINEL, uSobre)), 'sobrePainel', ORDEM.sobrePainel)
  sobrePainel.position.z = 0.02
  // A tinta jorra da boca fechada, um pouco acima dela (a base do nariz): assim alcança a cúpula da caveira grande a tempo.
  const bocaNaMordida: readonly [number, number] = [CAVEIRA_MORDENDO.x, QUADRO_MORDENDO.dentesY + 0.35]
  const uTinta = { uCobre: { value: 0 }, uOpacidade: { value: 1 }, uCentro: { value: new THREE.Vector2(bocaNaMordida[0], bocaNaMordida[1]) }, uMeiaVista: { value: meiaVista } }
  const tinta = pendurar(new THREE.Mesh(telaCheia, material(FRAG_TINTA, uTinta)), 'tinta', ORDEM.tinta)
  tinta.position.z = 0.03

  function atualizarAlmas(t: number) {
    for (let i = 0; i < ALMAS.length; i++) {
      const a = ALMAS[i]
      const forma = P.almas[a.textura]
      const proporcao = forma.largura / forma.altura
      for (const { malha, u, r } of almas[i]) {
        const tr = Math.max(a.nasce, t - r.atraso)
        const e = estadoDaAlma(i, tr, reduzir)
        const brilho = e.brilho * r.brilho * (t >= a.nasce ? 1 : 0)
        malha.visible = brilho > 0
        u.uBrilho.value = brilho
        u.uTempo.value = reduzir ? 0 : Math.min(t, R.fecha)
        if (!malha.visible) {
          // Apagada, ela volta ao mesmo repouso: o quadro não pode lembrar de onde a cena veio.
          malha.position.set(a.x0, a.y0, ALMAS_Z)
          malha.scale.set(1, 1, 1)
          malha.rotation.z = 0
          malha.renderOrder = ORDEM.almaAtras
          continue
        }
        const naFrente = e.z > 0
        malha.renderOrder = naFrente ? ORDEM.almaFrente : ORDEM.almaAtras
        malha.position.set(e.x, e.y, naFrente ? MASCARA_Z + 0.02 : ALMAS_Z)
        const s = a.tamanho * e.escala * r.escala * (1 + 0.12 * Math.max(-1, Math.min(1, e.z)))
        malha.scale.set(s * Math.sqrt(proporcao), s / Math.sqrt(proporcao), 1)
        if (reduzir) {
          malha.rotation.z = 0
          continue
        }
        const antes = estadoDaAlma(i, Math.max(a.nasce, tr - PASSO_DA_DIRECAO), false)
        const depois = estadoDaAlma(i, tr + PASSO_DA_DIRECAO, false)
        const vx = depois.x - antes.x
        const vy = depois.y - antes.y
        malha.rotation.z = forma.alinhar >= 0.5 ? angulo(Math.atan2(vy, vx) - forma.cabeca) : -0.35 * Math.max(-1, Math.min(1, vx / (2 * PASSO_DA_DIRECAO * 6)))
      }
    }
  }

  const vetor = new THREE.Vector3()
  function atualizarCaveira(e: EstadoDaMascara, t: number) {
    const visivel = e.caveira > 0
    cranio.visible = mandibula.visible = visivel
    boca.visible = visivel && e.mandibula > 0.001
    const pose = poseDaCaveira(e)
    // k: mundo por px da caveira; o crânio é a caveira inteira (com o buraco da boca) e a mandíbula, um recorte dela.
    const k = pose.altura / P.caveira.altura
    const esquerda = pose.x - (P.caveira.largura * k) / 2
    const topo = pose.y + pose.altura / 2
    cranio.scale.set(P.cranio.largura * k, P.cranio.altura * k, 1)
    cranio.position.set(pose.x, pose.y, 0)
    const m = P.mandibula
    mandibula.scale.set(m.largura * k, m.altura * k, 1)
    mandibula.position.set(esquerda + (m.x0 + m.largura / 2) * k, topo - (m.y0 + m.altura / 2) * k - pose.queda, 0)
    // O breu da boca: na largura da mandíbula, da linha dos dentes até onde ela caiu (o resto fica atrás do osso).
    const bocaY = topo - P.caveira.dentes * pose.altura
    const larguraDaBoca = (P.caveira.boca.x1 - P.caveira.boca.x0) * P.caveira.largura * k
    boca.scale.set(larguraDaBoca, pose.queda + 0.06 * pose.altura, 1)
    boca.position.set(esquerda + ((P.caveira.boca.x0 + P.caveira.boca.x1) / 2) * P.caveira.largura * k, bocaY - pose.queda / 2, 0)
    const tempo = reduzir ? 0 : Math.min(t, R.fecha)
    uBoca.uTempo.value = tempo
    const opacidade = reduzir ? e.forma : 1
    // O breu da boca condensa com o nanquim e cresce com a abertura: não aparece através da caveira de
    // fumaça nem surge de uma vez quando a mandíbula começa a cair.
    uBoca.uOpacidade.value = visivel ? opacidade * e.solido * span(e.mandibula, 0, 0.2) : 0
    for (const [malha, u] of [
      [cranio, uCranio],
      [mandibula, uMandibula],
    ] as const) {
      u.uOpacidade.value = visivel ? opacidade : 0
      u.uForma.value = reduzir ? 1 : e.forma
      u.uSolido.value = e.solido
      u.uTempo.value = tempo
      u.uAro.value = 1 + 0.5 * e.investida
      // Endurecido, o osso fica um pouco abaixo do branco; acende inteiro quando a caveira avança.
      u.uOsso.value = reduzir ? 0.85 : 0.8 + 0.2 * e.investida
      // Os focos: onde cada alma que converge entra, no uv desta malha (raio em fração da altura).
      for (let j = 0; j < u.uFocos.value.length; j++) {
        const foco = u.uFocos.value[j]
        const alma = almasQueFormam[j]
        if (!alma || reduzir) {
          foco.set(0, 0, -1)
          continue
        }
        vetor.set(alma.a.alvoX, alma.a.alvoY, 0)
        const raio = 0.6 * easeOutCubic(span(t, alma.a.t2 - 0.3, alma.a.t2 + 0.45))
        foco.set((vetor.x - malha.position.x) / malha.scale.x + 0.5, (vetor.y - malha.position.y) / malha.scale.y + 0.5, (raio * QUADRO_FORMADA.altura) / malha.scale.y)
      }
    }
  }

  function atualizarFinal(e: EstadoDaMascara, t: number) {
    // A página cobre a vista como o painel 6 (sem o zoom dele, que fica parado): a caveira e a nuvem caem
    // exatamente onde a página as mostrava.
    const cobertura = coberturaDaPagina(meiaVista.x / meiaVista.y)
    const c = P.final.caixa
    const [x0, y1] = daPagina(c.x0, c.y0, meiaVista, cobertura)
    const [x1, y0] = daPagina(c.x1, c.y1, meiaVista, cobertura)
    // Em tela estreita (celular em pé) a página corta os lados: caveira e nuvem encolhem juntas, em volta do
    // centro, até o desenho caber com a folga. Em 16:9 cabe = 1 e nada muda.
    // O alcance do desenho a partir do centro da vista: centro do recorte + desvio do desenho nele + meia caixa,
    // na maior respiração.
    const d = P.final.conteudo
    const alcanceX = Math.abs((x0 + x1) / 2) + Math.abs(((d.x0 + d.x1) / 2 - 0.5) * (x1 - x0)) + ((x1 - x0) * (d.x1 - d.x0)) / 2
    const alcanceY = Math.abs((y0 + y1) / 2) + Math.abs(((d.y0 + d.y1) / 2 - 0.5) * (y1 - y0)) + ((y1 - y0) * (d.y1 - d.y0)) / 2
    const respira = 1 + RESPIRACAO_DA_FINAL
    const cabe = Math.min(1, (meiaVista.x * (1 - 2 * FOLGA_DA_FINAL)) / (alcanceX * respira), (meiaVista.y * (1 - 2 * FOLGA_DA_FINAL)) / (alcanceY * respira))
    const altura = (y1 - y0) * e.escalaFinal * cabe
    const largura = (x1 - x0) * e.escalaFinal * cabe
    const cx = ((x0 + x1) / 2) * cabe
    const cy = ((y0 + y1) / 2) * cabe
    caveiraFinal.visible = e.final > 0
    caveiraFinal.scale.set(largura, altura, 1)
    caveiraFinal.position.set(cx, cy, 0.005)
    uFinal.uOpacidade.value = e.finalOpacidade
    uFinal.uBorda.value = e.bordaFinal
    uFinal.uPulso.value = e.pulso
    nanquimFinal.visible = e.final > 0
    nanquimFinal.scale.set(2 * meiaVista.x * FOLGA_DO_PAINEL * cabe, 2 * meiaVista.y * FOLGA_DO_PAINEL * cabe, 1)
    nanquimFinal.position.set(0, 0, 0.004)
    uNanquim.uOpacidade.value = e.finalOpacidade
    uNanquim.uPulso.value = e.pulso
    uNanquim.uCiclo.value.set(e.cicloX, e.cicloY)
    uNanquim.uEscala.value.set(cobertura[0], cobertura[1])
    const entra = span(t, R.paineisFim, R.paineisFim + 0.5)
    const ciclo = (t - ORIGEM_DO_CICLO) / R.loopPeriodo
    for (const { malha, u, g, fase } of gotas) {
      malha.visible = e.final > 0
      // Gota: escorre num ciclo inteiro por volta (fecha o loop), some no fim e recomeça do alto.
      const f = reduzir ? 0.7 : ciclo + fase - Math.floor(ciclo + fase)
      const comprimento = reduzir ? 0.75 : 0.12 + 0.88 * easeInOutSine(f)
      const vida = reduzir ? 1 : (1 - span(f, 0.86, 1)) * span(f, 0, 0.06)
      u.uComprimento.value = comprimento
      u.uOpacidade.value = e.final * entra * vida
      const alturaDaGota = g[2] * altura
      malha.scale.set(LARGURA_DA_GOTA * (altura / ALTURA_DA_FINAL_16X9), alturaDaGota, 1)
      malha.position.set(cx + (g[0] - 0.5) * largura, cy + (0.5 - g[1]) * altura - alturaDaGota / 2, 0.006)
    }
  }

  function atualizarPaineis(e: EstadoDaMascara) {
    const larguraDaVista = meiaVista.x * 2
    const alturaDaVista = meiaVista.y * 2
    const proporcaoDaVista = larguraDaVista / alturaDaVista
    const proporcaoDaImagem = 16 / 9
    for (let k = 0; k < paineis.length; k++) {
      const { malha, u } = paineis[k]
      const aqui = e.painel === k
      malha.visible = aqui
      u.uOpacidade.value = aqui ? e.painelOpacidade : 0
      u.uImpacto.value = aqui ? e.impacto : 0
      u.uQueima.value = aqui ? e.queima : 0
      malha.scale.set(larguraDaVista * FOLGA_DO_PAINEL, alturaDaVista * FOLGA_DO_PAINEL, 1)
      // Cobre a vista sem esticar e aproxima devagar. O painel 6 fica parado: o desenho dele tem de bater
      // com o da caveira final quando a página queimar.
      const parado = reduzir || !aqui || k === 5
      const zoom = parado ? 1 : 1.07 - 0.06 * easeOutCubic(span(e.painelDesde, 0, 0.4))
      if (proporcaoDaVista > proporcaoDaImagem) u.uEscala.value.set(1 / zoom, proporcaoDaImagem / proporcaoDaVista / zoom)
      else u.uEscala.value.set(proporcaoDaVista / proporcaoDaImagem / zoom, 1 / zoom)
      const lado = k % 2 === 0 ? 1 : -1
      const anda = parado ? 0 : 0.012 * lado * easeOutCubic(span(e.painelDesde, 0, 0.4))
      u.uDesloca.value.set(anda, -0.5 * anda)
    }
  }

  function atualizar(t: number) {
    const e = estadoDaMascara(t, reduzir)
    const final = e.final > 0
    const noPainel = e.painel >= 0

    uFundo.uCiclo.value.set(e.cicloX, e.cicloY)
    uFundo.uAceso.value = noPainel || final ? 1 : 0.25 + 0.75 * e.aceso
    uFundo.uPoco.value = final ? POCO_DO_FINAL : e.poco
    uFundo.uCentroDoPoco.value.set(final ? 0 : CENTRO_DA_MASCARA[0], final ? 0.05 : CENTRO_DA_MASCARA[1] + 0.3)
    uFundo.uImpacto.value = 0
    uFundo.uPagina.value = noPainel && !final ? 1 : 0
    uFundo.uFinal.value = e.final
    uFundo.uPulso.value = e.pulso

    atualizarAlmas(e.almasVivas > 0 || t < R.almasInicio ? t : R.fecha)

    uMascara.uOpacidade.value = e.opacidadeMascara
    uMascara.uRevela.value = e.revela * 1.2
    uMascara.uBrilho.value = e.brilhoDoFio
    uMascara.uEsfarela.value = e.esfarela
    mascara.visible = e.opacidadeMascara > 0
    mascara.position.set(CENTRO_DA_MASCARA[0] + e.mascaraX, CENTRO_DA_MASCARA[1] + e.mascaraY, MASCARA_Z)
    mascara.rotation.z = e.mascaraGiro
    // A luz acompanha a máscara (o tremor também): a contraluz fica centrada na silhueta.
    uLuz.uLuz.value = e.luzDosOlhos
    uLuz.uTempo.value = reduzir ? 0 : Math.min(t, R.fecha)
    luzDosOlhos.visible = e.luzDosOlhos > 0
    luzDosOlhos.position.set(olhos[0] + e.mascaraX, olhos[1] + e.mascaraY, MASCARA_Z - 0.01)
    luzDosOlhos.rotation.z = e.mascaraGiro
    uPa.uOpacidade.value = e.opacidadePa
    uPa.uRevela.value = e.revela * 1.2
    uPa.uBrilho.value = 0.9 + 0.4 * e.aceso + 0.3 * Math.min(1, e.vibracao)
    uPa.uEsfarela.value = e.esfarela
    pa.visible = e.opacidadePa > 0

    atualizarCaveira(e, t)
    atualizarFinal(e, t)
    atualizarPaineis(e)

    const naPassagem = noPainel && t >= R.paineisFim
    uSobre.uImpacto.value = e.impacto
    uSobre.uLinhas.value = e.linhas
    uSobre.uSemente.value = noPainel ? 1.7 * (e.painel + 1) : 0.0
    uSobre.uCentro.value.set(0, 0.1)
    uSobre.uChuva.value = e.chuva
    uSobre.uRespingos.value = e.respingos
    uSobre.uMoldura.value = e.moldura
    uSobre.uInclina.value = noPainel ? (e.painel % 2 === 0 ? 0.05 : -0.04) : 0.05
    uSobre.uCiclo.value.set(e.cicloX, e.cicloY)
    sobrePainel.visible = (noPainel && !naPassagem) || final

    uTinta.uCobre.value = e.tinta
    uTinta.uOpacidade.value = e.tintaOpacidade
    tinta.visible = e.tinta > 0

    const alturaDaVista = 2 * distancia * TAN_MEIO_FOV
    meiaVista.set((alturaDaVista / 2) * aspecto, alturaDaVista / 2)
    camera.position.set(e.tremorX, e.tremorY, distancia)
    return { fade: e.fade }
  }

  function ajustarTela(novo: number) {
    aspecto = Math.max(0.2, novo)
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * aspecto))
    camera.aspect = aspecto
    camera.updateProjectionMatrix()
    camera.position.z = distancia
    const alturaDaVista = 2 * distancia * TAN_MEIO_FOV
    meiaVista.set((alturaDaVista / 2) * aspecto, alturaDaVista / 2)
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, pronta, criarSom: (kit: KitDeSom) => criarSomDaMascara(kit, reduzir), descartar }
}

// ── Som (sintetizado) ────────────────────────────────────────────────────────
/** O pad do loop: frequências múltiplas de 1/3 Hz (f · 3 inteiro), então fecha a cada 3 s. */
export const FREQUENCIAS_DO_PAD: readonly number[] = [165 / 3, 247 / 3, 330 / 3, 331 / 3, 392 / 3, 494 / 3]
const VOLUMES_DO_PAD: readonly number[] = [0.3, 0.13, 0.1, 0.1, 0.06, 0.035]
/** Pulso do pad (o mesmo da borda violeta): 0,78 + 0,22 · pulso. */
const PAD_BASE = 0.78
const PAD_PULSO = 0.22
const RESPIRO_DO_PAD = 0.06

/** Os parâmetros contínuos do som em `t` (o motor agenda as rampas a partir daqui; no loop, todos periódicos em 3 s). */
export function estadoDoSom(t: number, reduzir: boolean): { zumbido: number; corte: number; tremolo: number; sussurros: number; convergencia: number; pad: number; respiro: number } {
  const tt = Math.max(0, t)
  const forca = reduzir ? 0.6 : 1
  const vib = vibracaoEm(tt)
  const subida = tt <= R.vibraInicio ? 0 : tt < R.vibraFim ? 0.2 + 0.8 * Math.pow(span(tt, R.vibraInicio, R.vibraFim), 1.3) : 1
  const zumbido = tt < R.investida ? subida : tt < R.fecha ? 1 - span(tt, R.investida, R.fecha) : 0
  const sussurros = tt >= R.almasInicio && tt < FIM_DAS_ALMAS ? easeInOutSine(span(tt, R.almasInicio, R.almasInicio + 0.5)) * (1 - span(tt, 3.3, FIM_DAS_ALMAS)) : 0
  const convergencia = tt >= R.convergeInicio && tt < R.fecha ? easeInQuad(span(tt, R.convergeInicio, R.investida)) : 0
  const liga = span(tt, ORIGEM_DO_CICLO, R.loopInicio)
  const pulso = tt >= ORIGEM_DO_CICLO ? 0.5 - 0.5 * Math.cos(anguloDoCiclo(tt)) : 0
  return {
    zumbido: zumbido * forca,
    corte: 180 + 820 * Math.min(1.35, vib),
    tremolo: 12 + 14 * Math.min(1.35, vib),
    sussurros: sussurros * forca,
    convergencia: convergencia * forca,
    pad: liga * (PAD_BASE + PAD_PULSO * pulso),
    respiro: liga * RESPIRO_DO_PAD * pulso,
  }
}

function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, frequencia: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = frequencia
  f.Q.value = q
  return f
}

/** Ataque e queda exponenciais a partir de quase zero (o ganho nunca salta). */
function envelope(g: GainNode, a: number, pico: number, ataque: number, queda: number) {
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), a + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, a + ataque + queda)
}

/**
 * Corta o que vem depois de `t` sem apagar a rampa que termina exatamente em
 * `t` (a cautela das outras logos: cancelScheduledValues apagava essa rampa e
 * o som caía de uma vez, com clique).
 */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/** Sala de pedra curta (a cauda acaba antes do loop) feita de ruído que cai. */
function respostaDaSala(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 41 : 43)
    const dados = buffer.getChannelData(canal)
    for (let i = 0; i < n; i++) dados[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 4)
  }
  return buffer
}

interface Rodada {
  saida: GainNode
  seco: GainNode
  sala: ConvolverNode
  pad: GainNode
  fontes: AudioScheduledSourceNode[]
}

interface Som {
  ctx: BaseAudioContext
  r: Rodada
  ruido: (segundos: number) => AudioBuffer
}

function comecar(s: Som, fonte: AudioScheduledSourceNode, a: number, ate: number) {
  fonte.start(a)
  if (Number.isFinite(ate)) fonte.stop(ate)
  s.r.fontes.push(fonte)
}

function ruidoFiltrado(s: Som, a: number, duracao: number, filtros: BiquadFilterNode[], ganho: AudioNode, segundos = 1) {
  const fonte = s.ctx.createBufferSource()
  fonte.buffer = s.ruido(segundos)
  fonte.loop = true
  let elo: AudioNode = fonte
  for (const f of filtros) {
    elo.connect(f)
    elo = f
  }
  elo.connect(ganho)
  comecar(s, fonte, a, a + duracao)
}

function oscilador(s: Som, frequencia: number, tipo: OscillatorType = 'sine'): OscillatorNode {
  const osc = s.ctx.createOscillator()
  osc.type = tipo
  osc.frequency.value = frequencia
  return osc
}

function panorama(s: Som, pan: number, sala = true): StereoPannerNode {
  const p = s.ctx.createStereoPanner()
  p.pan.value = Math.max(-1, Math.min(1, pan))
  p.connect(s.r.seco)
  if (sala) p.connect(s.r.sala)
  return p
}

/** Agenda num parâmetro a curva de `valor(t)` de `de` a `ate` (tempo da cena), em rampas lineares a cada `passo`. */
function seguir(p: AudioParam, a: number, t: number, de: number, ate: number, passo: number, valor: (x: number) => number) {
  const inicio = Math.max(de, t)
  p.setValueAtTime(valor(inicio), a)
  for (let x = inicio + passo; x < ate + passo / 2; x += passo) p.linearRampToValueAtTime(valor(Math.min(x, ate)), a + (Math.min(x, ate) - t))
}

/** A máscara surgindo: sopro grave que sobe do nada e um tinido seco da pá. */
function surgir(s: Som, a: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.16 * forca, a + 0.45)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 1.3)
  g.connect(s.r.seco)
  ruidoFiltrado(s, a, 1.35, [filtro(ctx, 'lowpass', 260, 0.8)], g)
  const sub = oscilador(s, 41)
  const gs = ctx.createGain()
  envelope(gs, a, 0.22 * forca, 0.5, 0.8)
  sub.connect(gs)
  gs.connect(s.r.seco)
  comecar(s, sub, a, a + 1.4)
  const tinido = ctx.createGain()
  envelope(tinido, a + 0.32, 0.05 * forca, 0.003, 0.5)
  tinido.connect(panorama(s, 0.45))
  for (const [f, v] of [
    [1830, 1],
    [2710, 0.6],
    [4120, 0.35],
  ] as const) {
    const o = oscilador(s, f)
    const gv = ctx.createGain()
    gv.gain.value = v
    o.connect(gv)
    gv.connect(tinido)
    comecar(s, o, a + 0.32, a + 0.9)
  }
}

/** O zumbido grave da máscara vibrando: serras em quinta, passa-baixa que abre e um tremor (o chacoalhar). */
function zumbido(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const fim = R.fecha + 0.06
  const nivel = ctx.createGain()
  seguir(nivel.gain, a, t, R.vibraInicio, fim, 0.1, (x) => 0.0001 + 0.34 * estadoDoSom(x, reduzir).zumbido)
  const corte = filtro(ctx, 'lowpass', 200, 1.6)
  seguir(corte.frequency, a, t, R.vibraInicio, fim, 0.1, (x) => estadoDoSom(x, reduzir).corte)
  const trem = ctx.createGain()
  trem.gain.value = 0.62
  const lfo = oscilador(s, 14)
  seguir(lfo.frequency, a, t, R.vibraInicio, fim, 0.1, (x) => estadoDoSom(x, reduzir).tremolo)
  const fundoDoLfo = ctx.createGain()
  fundoDoLfo.gain.value = 0.38
  lfo.connect(fundoDoLfo)
  fundoDoLfo.connect(trem.gain)
  trem.connect(corte)
  corte.connect(nivel)
  nivel.connect(s.r.seco)
  const fimNaAgenda = a + (fim - t) + 0.05
  comecar(s, lfo, a, fimNaAgenda)
  for (const [f, v, tipo] of [
    [49, 0.5, 'sawtooth'],
    [73.5, 0.32, 'sawtooth'],
    [98.4, 0.2, 'square'],
    [36.7, 0.5, 'sine'],
  ] as const) {
    const o = oscilador(s, f, tipo)
    const gv = ctx.createGain()
    gv.gain.value = v
    o.connect(gv)
    gv.connect(trem)
    comecar(s, o, a, fimNaAgenda)
  }
}

/** Cama de sussurros: ruído em duas formantes, picado num tremor de sílaba. */
function sussurros(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const fim = FIM_DAS_ALMAS + 0.05
  const nivel = ctx.createGain()
  seguir(nivel.gain, a, t, R.almasInicio, fim, 0.1, (x) => 0.0001 + 0.2 * estadoDoSom(x, reduzir).sussurros)
  nivel.connect(s.r.seco)
  nivel.connect(s.r.sala)
  const silabas = ctx.createGain()
  silabas.gain.value = 0.55
  const lfo = oscilador(s, 6.3)
  const prof = ctx.createGain()
  prof.gain.value = 0.45
  lfo.connect(prof)
  prof.connect(silabas.gain)
  silabas.connect(nivel)
  const fimNaAgenda = a + (fim - t) + 0.05
  comecar(s, lfo, a, fimNaAgenda)
  for (const [f, q, pan] of [
    [2600, 2.2, -0.5],
    [1150, 5, 0.45],
    [720, 6, 0],
  ] as const) {
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    p.connect(silabas)
    ruidoFiltrado(s, a, fim - t + 0.05, [filtro(ctx, 'bandpass', f, q)], p, 2)
  }
}

/** O grito de cada alma: nasce com ela (o som acompanha o que se vê) e acaba antes de ela sumir. */
export interface GritoDaAlma {
  alma: number
  quando: number
  duracao: number
  /** Tom de partida (Hz): cada alma grita numa altura. */
  f0: number
  forca: number
}
export const GRITOS_DAS_ALMAS: readonly GritoDaAlma[] = ALMAS.map((a, i) => {
  const rnd = semente(5003 + i * 31)
  const some = a.destino === 'orbita' ? R.fecha : a.t2
  return {
    alma: i,
    quando: Math.round((a.nasce + 0.01) * 1000) / 1000,
    duracao: Math.max(0.35, Math.min(0.7 + 0.45 * rnd(), some - a.nasce - 0.02)),
    f0: 300 + 280 * rnd(),
    forca: a.destino === 'foge' ? 1.2 : 0.85 + 0.3 * rnd(),
  }
})

/** Distorção de válvula (tanh), feita uma vez: rasga a voz do grito. */
const CURVA_DO_GRITO = (() => {
  const n = 1024
  const k = 5
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) c[i] = Math.tanh(k * ((i / (n - 1)) * 2 - 1)) / Math.tanh(k)
  return c
})()

/**
 * Grito distorcido de uma alma: serras desafinadas que saltam de tom no
 * susto e caem enquanto ela foge, vibrato e aspereza, tanh, formantes de
 * "aaa" e um sopro rasgado. O pan segue a alma na tela.
 */
function grito(s: Som, a: number, t: number, g: GritoDaAlma, forca: number) {
  const { ctx } = s
  const dur = g.duracao
  const fim = a + dur + 0.05
  const voz = ctx.createGain()
  voz.gain.value = 0.7
  const vibrato = oscilador(s, 6.4 + (g.alma % 3) * 0.5)
  const fundoDoVibrato = ctx.createGain()
  fundoDoVibrato.gain.value = g.f0 * 0.035
  vibrato.connect(fundoDoVibrato)
  const aspereza = oscilador(s, 29 + (g.alma % 4) * 3, 'square')
  const fundoDaAspereza = ctx.createGain()
  fundoDaAspereza.gain.value = g.f0 * 0.022
  aspereza.connect(fundoDaAspereza)
  comecar(s, vibrato, a, fim)
  comecar(s, aspereza, a, fim)
  for (const [mult, tipo, v] of [
    [1, 'sawtooth', 0.6],
    [1.009, 'sawtooth', 0.35],
    [0.5, 'square', 0.22],
  ] as const) {
    const f = g.f0 * mult
    const o = oscilador(s, f, tipo)
    o.frequency.setValueAtTime(f * 0.7, a)
    o.frequency.exponentialRampToValueAtTime(f * 1.34, a + 0.08)
    o.frequency.exponentialRampToValueAtTime(f * 1.12, a + dur * 0.55)
    o.frequency.exponentialRampToValueAtTime(f * 0.6, a + dur)
    fundoDoVibrato.connect(o.frequency)
    fundoDaAspereza.connect(o.frequency)
    const gv = ctx.createGain()
    gv.gain.value = v
    o.connect(gv)
    gv.connect(voz)
    comecar(s, o, a, fim)
  }
  const rasgo = ctx.createWaveShaper()
  rasgo.curve = CURVA_DO_GRITO
  rasgo.oversample = '2x'
  voz.connect(rasgo)
  const formantes = ctx.createGain()
  for (const [f, q, v] of [
    [820, 6, 1],
    [1260, 7, 0.75],
    [2800, 8, 0.4],
  ] as const) {
    const bp = filtro(ctx, 'bandpass', f * (0.94 + 0.03 * (g.alma % 5)), q)
    const gv = ctx.createGain()
    gv.gain.value = v
    rasgo.connect(bp)
    bp.connect(gv)
    gv.connect(formantes)
  }
  const nivel = ctx.createGain()
  nivel.gain.setValueAtTime(0.0001, a)
  nivel.gain.exponentialRampToValueAtTime(0.075 * forca * g.forca, a + 0.05)
  nivel.gain.exponentialRampToValueAtTime(0.045 * forca * g.forca, a + dur * 0.6)
  nivel.gain.exponentialRampToValueAtTime(0.0001, a + dur)
  formantes.connect(nivel)
  const lado = ctx.createStereoPanner()
  lado.connect(s.r.seco)
  lado.connect(s.r.sala)
  seguir(lado.pan, a, t, g.quando, g.quando + dur, 0.05, (x) => Math.max(-0.9, Math.min(0.9, estadoDaAlma(g.alma, x, false).x / 4.4)))
  nivel.connect(lado)
  const sopro = ctx.createGain()
  envelope(sopro, a, 0.03 * forca * g.forca, 0.04, dur)
  sopro.connect(lado)
  ruidoFiltrado(s, a, dur, [filtro(ctx, 'bandpass', 2300 + 150 * (g.alma % 4), 2)], sopro)
}

/** As almas convergindo: ruído que gira e sobe de tom, e o rosnado grave da caveira se formando. */
function convergir(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const fim = R.fecha
  const nivel = ctx.createGain()
  seguir(nivel.gain, a, t, R.convergeInicio, fim, 0.08, (x) => 0.0001 + 0.16 * estadoDoSom(x, reduzir).convergencia)
  const bp = filtro(ctx, 'bandpass', 300, 1.4)
  seguir(bp.frequency, a, t, R.convergeInicio, fim, 0.08, (x) => 300 + 2200 * span(x, R.convergeInicio, R.investida) ** 1.5)
  const giro = ctx.createStereoPanner()
  const lfo = oscilador(s, 1.6)
  const prof = ctx.createGain()
  prof.gain.value = 0.7
  lfo.connect(prof)
  prof.connect(giro.pan)
  bp.connect(nivel)
  nivel.connect(giro)
  giro.connect(s.r.seco)
  giro.connect(s.r.sala)
  ruidoFiltrado(s, a, fim - t + 0.05, [bp], nivel, 2)
  comecar(s, lfo, a, a + fim - t + 0.05)
  const rosnado = oscilador(s, 38, 'sawtooth')
  rosnado.frequency.setValueAtTime(38, a)
  rosnado.frequency.linearRampToValueAtTime(46, a + Math.max(0.05, R.investida - t))
  const lp = filtro(ctx, 'lowpass', 150, 2)
  const gr = ctx.createGain()
  seguir(gr.gain, a, t, R.convergeInicio, fim, 0.08, (x) => 0.0001 + 0.24 * estadoDoSom(x, reduzir).convergencia)
  rosnado.connect(lp)
  lp.connect(gr)
  gr.connect(s.r.seco)
  comecar(s, rosnado, a, a + fim - t + 0.05)
}

/** A mandíbula abrindo: rangido grave de osso. */
function rangido(s: Som, a: number, forca: number) {
  const { ctx } = s
  const o = oscilador(s, 31, 'sawtooth')
  o.frequency.setValueAtTime(31, a)
  o.frequency.linearRampToValueAtTime(22, a + 0.5)
  const bp = filtro(ctx, 'bandpass', 420, 5)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.12 * forca, a + 0.12)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 0.55)
  o.connect(bp)
  bp.connect(g)
  g.connect(panorama(s, 0))
  comecar(s, o, a, a + 0.6)
}

/** A mordida: baque grave que despenca, estalo de osso abafado e o choque dos dentes (todos com ataque de milissegundos). */
function mordida(s: Som, a: number, forca: number) {
  const { ctx } = s
  const baque = oscilador(s, 150)
  baque.frequency.setValueAtTime(150, a)
  baque.frequency.exponentialRampToValueAtTime(40, a + 0.26)
  const gb = ctx.createGain()
  envelope(gb, a, 0.95 * forca, 0.004, 0.38)
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.45)
  const osso = ctx.createGain()
  envelope(osso, a, 0.5 * forca, 0.003, 0.15)
  osso.connect(panorama(s, 0))
  ruidoFiltrado(s, a, 0.2, [filtro(ctx, 'lowpass', 1500), filtro(ctx, 'peaking', 620, 1.2)], osso)
  const dentes = ctx.createGain()
  envelope(dentes, a + 0.002, 0.3 * forca, 0.002, 0.05)
  dentes.connect(panorama(s, 0))
  ruidoFiltrado(s, a + 0.002, 0.08, [filtro(ctx, 'bandpass', 2400, 3)], dentes)
}

/** A tinta tomando a tela: sopro que varre do grave ao agudo. */
function jorro(s: Som, a: number, forca: number) {
  const { ctx } = s
  const lp = filtro(ctx, 'lowpass', 400, 0.9)
  lp.frequency.setValueAtTime(400, a)
  lp.frequency.exponentialRampToValueAtTime(3200, a + 0.26)
  const g = ctx.createGain()
  envelope(g, a, 0.22 * forca, 0.05, 0.28)
  g.connect(panorama(s, 0))
  ruidoFiltrado(s, a, 0.36, [lp], g)
}

/** Seis pancadas secas e curtas, cada uma de um jeito (painéis de 1 a 6). */
function pancada(s: Som, a: number, k: number, forca: number) {
  const { ctx } = s
  const seno = (f0: number, f1: number, desce: number, pico: number, queda: number, pan = 0, quando = a) => {
    const o = oscilador(s, f0)
    o.frequency.setValueAtTime(f0, quando)
    o.frequency.exponentialRampToValueAtTime(f1, quando + desce)
    const g = ctx.createGain()
    envelope(g, quando, pico * forca, 0.003, queda)
    o.connect(g)
    g.connect(pan === 0 ? s.r.seco : panorama(s, pan, false))
    comecar(s, o, quando, quando + queda + 0.05)
  }
  const chiado = (filtros: BiquadFilterNode[], pico: number, queda: number, pan = 0, quando = a) => {
    const g = ctx.createGain()
    envelope(g, quando, pico * forca, 0.002, queda)
    g.connect(panorama(s, pan))
    ruidoFiltrado(s, quando, queda + 0.05, filtros, g)
  }
  switch (k) {
    case 0:
      seno(95, 45, 0.18, 0.85, 0.24)
      seno(330, 250, 0.05, 0.25, 0.08, -0.2)
      chiado([filtro(ctx, 'lowpass', 900)], 0.3, 0.08)
      break
    case 1:
      chiado([filtro(ctx, 'bandpass', 1800, 4)], 0.42, 0.04, 0.25)
      chiado([filtro(ctx, 'bandpass', 2600, 4)], 0.36, 0.04, -0.25, a + 0.03)
      seno(170, 80, 0.12, 0.6, 0.16)
      break
    case 2:
      seno(60, 33, 0.3, 0.95, 0.3)
      chiado([filtro(ctx, 'lowpass', 600)], 0.4, 0.12)
      break
    case 3:
      chiado([filtro(ctx, 'highpass', 3000)], 0.34, 0.03, 0.4)
      seno(120, 60, 0.12, 0.7, 0.15)
      break
    case 4:
      seno(610, 600, 0.12, 0.16, 0.14, -0.3)
      seno(923, 910, 0.12, 0.11, 0.11, 0.3)
      seno(90, 46, 0.16, 0.75, 0.2)
      break
    default:
      seno(70, 38, 0.18, 0.85, 0.2)
      seno(54, 30, 0.2, 0.75, 0.24, 0, a + 0.065)
      chiado([filtro(ctx, 'bandpass', 1300, 1.5)], 0.32, 0.05)
  }
}

/** O baque final da caveira assentando: sub grave e seco (sem sala), que acaba antes do loop. */
function baqueFinal(s: Som, a: number, forca: number) {
  const { ctx } = s
  const o = oscilador(s, 58)
  o.frequency.setValueAtTime(58, a)
  o.frequency.exponentialRampToValueAtTime(33, a + 0.38)
  const g = ctx.createGain()
  envelope(g, a, 1.0 * forca, 0.006, 0.46)
  o.connect(g)
  g.connect(s.r.seco)
  comecar(s, o, a, a + 0.5)
  const gr = ctx.createGain()
  envelope(gr, a, 0.4 * forca, 0.004, 0.15)
  gr.connect(s.r.seco)
  ruidoFiltrado(s, a, 0.2, [filtro(ctx, 'lowpass', 180)], gr)
}

/**
 * O pad sombrio do loop, que segue sozinho: senos em FREQUENCIAS_DO_PAD (f · 3
 * inteiro) e um sopro de ruído de buffer de 3 s em laço, com o volume pulsando
 * por um oscilador de 1/3 Hz em cosseno (o pulso da borda violeta). Liga em
 * ORIGEM_DO_CICLO, sobe até loopInicio e dali é exatamente periódico.
 */
function pad(s: Som, a: number, t: number) {
  const { ctx } = s
  const atraso = Math.max(0, ORIGEM_DO_CICLO - t)
  const inicio = a + atraso
  const liga = ctx.createGain()
  liga.gain.setValueAtTime(0, inicio)
  liga.gain.linearRampToValueAtTime(1, inicio + (R.loopInicio - ORIGEM_DO_CICLO))
  liga.connect(s.r.pad)
  // Pulso: ganho = base + pulso·(0,5 − 0,5·cos) = (base + pulso/2) − (pulso/2)·cos.
  const pulso = ctx.createGain()
  pulso.gain.value = PAD_BASE + PAD_PULSO / 2
  pulso.connect(liga)
  const cosseno = ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]), { disableNormalization: true })
  const lfo = s.ctx.createOscillator()
  lfo.setPeriodicWave(cosseno)
  lfo.frequency.value = 1 / R.loopPeriodo
  const prof = ctx.createGain()
  prof.gain.value = -PAD_PULSO / 2
  lfo.connect(prof)
  prof.connect(pulso.gain)
  comecar(s, lfo, inicio, Number.POSITIVE_INFINITY)
  const lp = filtro(ctx, 'lowpass', 760, 0.6)
  lp.connect(pulso)
  FREQUENCIAS_DO_PAD.forEach((f, i) => {
    const o = oscilador(s, f, i === 0 ? 'triangle' : 'sine')
    const g = ctx.createGain()
    g.gain.value = VOLUMES_DO_PAD[i]
    o.connect(g)
    g.connect(lp)
    comecar(s, o, inicio, Number.POSITIVE_INFINITY)
  })
  // O sopro: ruído de 3 s em laço (repete igual a cada volta), com o mesmo pulso.
  const respiro = ctx.createGain()
  respiro.gain.value = RESPIRO_DO_PAD / 2
  const prof2 = ctx.createGain()
  prof2.gain.value = -RESPIRO_DO_PAD / 2
  lfo.connect(prof2)
  prof2.connect(respiro.gain)
  respiro.connect(liga)
  const fonte = ctx.createBufferSource()
  fonte.buffer = s.ruido(R.loopPeriodo)
  fonte.loop = true
  fonte.connect(filtro(ctx, 'bandpass', 420, 0.9)).connect(respiro)
  comecar(s, fonte, inicio, Number.POSITIVE_INFINITY)
}

interface Pista {
  nome: string
  quando: number
  /** Passado disso (salto no tempo, som ligado no meio), a pista é dada como tocada, sem tocar. */
  ate: number
  tocar: (agora: number, t: number) => void
}

const JANELA_DA_PISTA_S = 0.25
/** Volumes de saída: a ação passa pelo limitador; o pad vai direto (sem compressor, o loop fecha igual). */
const VOLUME_DA_ACAO = 0.42
const VOLUME_DO_PAD = 0.5

function criarSomDaMascara(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -10
  limitador.knee.value = 3
  limitador.ratio.value = 16
  limitador.attack.value = 0.002
  limitador.release.value = 0.15
  limitador.connect(kitDoMotor.destino)
  const mestre = ctx.createGain()
  mestre.gain.value = VOLUME_DA_ACAO
  mestre.connect(limitador)
  const sala = respostaDaSala(ctx, 0.5)

  function novaRodada(): Rodada {
    const saida = ctx.createGain()
    saida.connect(mestre)
    const seco = ctx.createGain()
    seco.connect(saida)
    const convolver = ctx.createConvolver()
    convolver.buffer = sala
    const volta = ctx.createGain()
    volta.gain.value = 0.22
    convolver.connect(volta)
    volta.connect(saida)
    const padSaida = ctx.createGain()
    padSaida.gain.value = VOLUME_DO_PAD
    padSaida.connect(kitDoMotor.destino)
    return { saida, seco, sala: convolver, pad: padSaida, fontes: [] }
  }
  const s: Som = { ctx, r: novaRodada(), ruido: kitDoMotor.ruido }
  const forca = reduzir ? 0.6 : 1
  const pista = (nome: string, quando: number, tocar: Pista['tocar'], ate = quando + JANELA_DA_PISTA_S): Pista => ({ nome, quando, ate, tocar })
  const pistas: Pista[] = [
    pista('surge', 0, (a) => surgir(s, a, forca)),
    pista('zumbido', R.vibraInicio, (a, t) => zumbido(s, a, t, reduzir), R.investida),
    pista('sussurros', R.almasInicio, (a, t) => sussurros(s, a, t, reduzir), 3.2),
    ...GRITOS_DAS_ALMAS.map((g) => pista(`grito-${g.alma}`, g.quando, (a, t) => grito(s, a, t, g, forca))),
    pista('converge', R.convergeInicio, (a, t) => convergir(s, a, t, reduzir), R.investida),
    pista('rangido', R.abreInicio, (a) => rangido(s, a, forca)),
    pista('mordida', R.fecha, (a) => mordida(s, a, forca)),
    pista('tinta', R.tintaInicio, (a) => jorro(s, a, forca)),
    ...IMPACTOS_DA_CAVEIRA.map((imp, k) => pista(`pancada-${k}`, imp.quando, (a) => pancada(s, a, k, forca))),
    pista('baque', R.paineisFim, (a) => baqueFinal(s, a, forca)),
    // O pad sempre toca (mesmo atrasado): é ele que segura o loop.
    pista('pad', ORIGEM_DO_CICLO - 0.001, (a, t) => pad(s, a, t), Number.POSITIVE_INFINITY),
  ]

  const tocadas = new Set<string>()
  return {
    atualizar(t: number) {
      const agora = ctx.currentTime
      for (const p of pistas) {
        if (p.quando > t || tocadas.has(p.nome)) continue
        tocadas.add(p.nome)
        if (t <= p.ate) p.tocar(agora, t)
      }
    },
    reiniciar() {
      // Cala a rodada que estava tocando em 0,12 s e começa outra, limpa.
      const agora = ctx.currentTime
      for (const g of [s.r.saida.gain, s.r.pad.gain]) {
        segurarEm(g, agora)
        g.setValueAtTime(g.value, agora)
        g.linearRampToValueAtTime(0.0001, agora + 0.12)
      }
      for (const fonte of s.r.fontes) {
        try {
          fonte.stop(agora + 0.15)
        } catch {
          // Já parada: nada a fazer.
        }
      }
      s.r = novaRodada()
      tocadas.clear()
    },
  }
}

const criar: CriarCena = criarCenaMascaraCaveira
export default criar
