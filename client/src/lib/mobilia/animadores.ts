/**
 * OS ANIMADORES (I0-e do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`, Decisão 7): toda
 * peça que mexe usa um destes, ou a chama que já existe. Nenhum lote inventa motor de animação.
 *
 * Este arquivo é o CONTRATO com o desenhista: a peça que mexe exporta `montar<Tipo>` (a parte parada),
 * `montar<Tipo>QueMexe` (só a peça que gira ou balança, desenhada no próprio quadro, em repouso) e
 * `ANIMACAO_DO_<TIPO>: AnimacaoDoMovel`. O integrador liga isso ao animador na tela (`pixi/`), no molde das pás do
 * vento (`pixi/pasDoVento.ts`), da água do chafariz (`pixi/aguaDosChafarizes.ts`) e dos fios de fumaça
 * (`lib/mobilia/fogo.ts`). Todos respeitam "menos movimento" e os efeitos desligados; sem peça na tela, não pedem
 * quadro.
 *
 * Sem import nenhum: tipo e conta pura, sem ciclo.
 */

/**
 * - `girar`: a peça gira em volta do pivô, uma volta por período (engrenagem, ponteiros, planetário, portal);
 * - `oscilar`: a peça balança em volta do pivô, ida e volta por período (pêndulo, lâmina);
 * - `vapor`: fios que sobem do pivô e somem (caldeira, respiradouro, bolhas);
 * - `fioDeAgua`: a água que cai do pivô (saída de esgoto, fonte de parede);
 * - `piscar`: a peça acende e apaga, um ciclo por período (semáforo);
 * - `vaiEVem` (29/12/2026): a peça anda em linha reta, ida e volta por período (os pistões, a prensa);
 * - `passa` (30/12/2026): a peça atravessa o curso sempre no mesmo rumo, aparece no começo, some no fim e recomeça (a nuvem, os fios da cascata);
 * - `biela` (29/12/2026): a haste presa no pino da roda e, na outra ponta, na cruzeta que só anda em linha reta (o motor a vapor);
 * - `percurso` (30/12/2026): a peça anda numa volta fechada de pontos, uma volta por período (a cabine da roda-gigante, o carrinho da montanha-russa).
 */
export type Animador = 'girar' | 'oscilar' | 'vapor' | 'fioDeAgua' | 'piscar' | 'vaiEVem' | 'passa' | 'biela' | 'percurso'

export const ANIMADORES: readonly Animador[] = ['girar', 'oscilar', 'vapor', 'fioDeAgua', 'piscar', 'vaiEVem', 'passa', 'biela', 'percurso']

export interface AnimacaoDoMovel {
  readonly animador: Animador
  /** O ponto em volta do qual a peça mexe (ou de onde o vapor e a água saem), em fração da pegada: 0..1, de cima à esquerda. */
  readonly pivo: { readonly x: number; readonly y: number }
  /** Um ciclo inteiro, em ms (uma volta, uma ida e volta, um acender e apagar). */
  readonly periodoMs: number
  /** Só no `oscilar`: a abertura de cada lado, em graus (ausente = 25). */
  readonly amplitudeGraus?: number
  /**
   * No `vaiEVem`, até onde ela anda e de que ponto do ciclo ela parte (0 a 1); `[0, 0]` = a tampa, que fica por cima de quem anda. No `passa`, o
   * caminho inteiro da travessia, com o desenho em repouso no meio dele.
   */
  readonly curso?: {
    readonly x: number
    readonly y: number
    readonly parte?: number
    /** Só no `passa` (31/12/2026): a peça não clareia nas pontas nem parte do meio. Em repouso está no ponto `parte` do caminho, e uma tampa a esconde no fim. */
    readonly inteira?: true
    /** Só no `vaiEVem` (31/12/2026): a pancada da prensa. Desce de uma vez, segura embaixo, sobe devagar e descansa em cima. */
    readonly batida?: true
  }
  /**
   * Só na `biela`, tudo em fração da LARGURA da pegada: o raio do pino em volta do eixo da roda, o comprimento da haste e quem é a peça. Em repouso
   * o pino está à direita do eixo. O pivô da haste é o pino em repouso; o da cruzeta, a ponta da haste.
   */
  readonly biela?: { readonly raio: number; readonly haste: number; readonly peca: 'haste' | 'cruzeta' }
  /**
   * Só no `percurso`: a volta fechada, de pontos à mesma distância um do outro, em fração da pegada, e o ponto dela (0 a 1) em que a peça repousa, que é
   * o pivô. `vira` = ela olha para onde anda; sem ele, segue em pé.
   */
  readonly percurso?: { readonly pontos: readonly { readonly x: number; readonly y: number }[]; readonly parte: number; readonly vira: boolean }
  /** Só no `girar` (31/12/2026): a peça é um ponteiro, e o ângulo dela é o da hora que o relógio marca. `repouso` = os graus em que ele foi desenhado. */
  readonly ponteiro?: { readonly qual: 'horas' | 'minutos'; readonly repouso: number }
  /** Só no `percurso` (31/12/2026): a peça é o animal desta raia, e quem diz onde ele está é a corrida (`regras/corrida/corrida.ts`), e não a hora. */
  readonly corredor?: number
}

/** Os animadores que levam o pivô junto: a peça sai do lugar, e a sombra dela também. */
export const andaDoLugar = (animador: Animador): boolean => animador === 'vaiEVem' || animador === 'passa' || animador === 'biela' || animador === 'percurso'

/** O período mais curto aceito: abaixo disso a peça treme em vez de mexer, e o quadro paga. */
export const PERIODO_MINIMO_MS = 400
const AMPLITUDE_PADRAO_GRAUS = 25

/** A animação é usável? O pivô dentro da pegada, o período finito e não curto demais. */
export function animacaoValida(a: AnimacaoDoMovel): boolean {
  const dentro = (v: number): boolean => Number.isFinite(v) && v >= 0 && v <= 1
  return ANIMADORES.includes(a.animador) && dentro(a.pivo.x) && dentro(a.pivo.y) && Number.isFinite(a.periodoMs) && a.periodoMs >= PERIODO_MINIMO_MS
}

/** A fase do ciclo no instante `ms`, de 0 (início) a 1 (exclusivo). */
export function faseDaAnimacao(a: AnimacaoDoMovel, ms: number): number {
  const fase = (ms % a.periodoMs) / a.periodoMs
  return fase < 0 ? fase + 1 : fase
}

/**
 * O ângulo da peça no instante `ms`, em graus: `girar` dá a volta (0 a 360), `oscilar` vai e volta suave entre
 * `-amplitude` e `+amplitude`; os outros não giram (0). Com "menos movimento", quem chama passa `ms = 0`: a peça fica
 * no repouso, desenhada como no quadro.
 */
export function anguloDaAnimacao(a: AnimacaoDoMovel, ms: number): number {
  const fase = faseDaAnimacao(a, ms)
  if (a.animador === 'girar') return fase * 360
  if (a.animador === 'oscilar') return Math.sin(fase * 2 * Math.PI) * (a.amplitudeGraus ?? AMPLITUDE_PADRAO_GRAUS)
  return 0
}

/** Onde a peça está no instante: o giro em volta do pivô, em radianos, e quanto o pivô andou, na régua dele. */
export interface LugarDaPeca {
  readonly giro: number
  readonly dx: number
  readonly dy: number
}

const EM_REPOUSO: LugarDaPeca = { giro: 0, dx: 0, dy: 0 }

/** O pino e a cruzeta no ângulo `a` da roda, contados do eixo dela: a cruzeta fica na linha do eixo, sempre a uma haste do pino. */
export function pinoECruzeta(raio: number, haste: number, a: number): { pino: { x: number; y: number }; cruzeta: { x: number; y: number } } {
  const pino = { x: raio * Math.cos(a), y: raio * Math.sin(a) }
  return { pino, cruzeta: { x: pino.x + Math.sqrt(haste * haste - pino.y * pino.y), y: 0 } }
}

/** O ponto da volta fechada na parte `t` dela (0 a 1), e o rumo de quem anda ali, em radianos. */
export function noPercurso(pontos: readonly { readonly x: number; readonly y: number }[], t: number): { x: number; y: number; rumo: number } {
  const n = pontos.length
  const onde = (((t % 1) + 1) % 1) * n
  const i = Math.floor(onde) % n
  const [antes, a, b, depois] = [pontos[(i + n - 1) % n], pontos[i], pontos[(i + 1) % n], pontos[(i + 2) % n]]
  const f = onde - Math.floor(onde)
  // O rumo em cada ponto é o de quem vem do anterior e vai para o seguinte: entre os dois ele muda aos poucos, sem tranco.
  const [dx, dy] = [(b.x - antes.x) * (1 - f) + (depois.x - a.x) * f, (b.y - antes.y) * (1 - f) + (depois.y - a.y) * f]
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, rumo: Math.atan2(dy, dx) }
}

/** O lugar da peça que anda (`vaiEVem`, `biela`, `percurso`) ou gira, no instante `ms`; `parada` = o repouso, como no desenho. */
export function lugarDaPeca(a: AnimacaoDoMovel, sentido: 1 | -1, ms: number, parada: boolean): LugarDaPeca {
  if (parada) return EM_REPOUSO
  if (a.animador === 'vaiEVem') {
    const { x, y, parte = 0, batida } = a.curso ?? { x: 0, y: 0 }
    const fase = (faseDaAnimacao(a, ms) + parte) % 1
    const onde = batida === true ? naBatida(fase) : (1 - Math.cos(2 * Math.PI * fase)) / 2
    return { giro: 0, dx: x * onde, dy: y * onde }
  }
  if (a.animador === 'passa') {
    const { x, y, parte = 0, inteira } = a.curso ?? { x: 0, y: 0 }
    const onde = travessia(a, ms) - (inteira === true ? parte : 0.5)
    return { giro: 0, dx: x * onde, dy: y * onde }
  }
  if (a.animador === 'biela' && a.biela !== undefined) {
    const { raio, haste, peca } = a.biela
    const { pino, cruzeta } = pinoECruzeta(raio, haste, sentido * faseDaAnimacao(a, ms) * 2 * Math.PI)
    if (peca === 'cruzeta') return { giro: 0, dx: cruzeta.x - (raio + haste), dy: 0 }
    return { giro: Math.atan2(-pino.y, cruzeta.x - pino.x), dx: pino.x - raio, dy: pino.y }
  }
  if (a.animador === 'percurso' && a.percurso !== undefined) {
    const { pontos, parte, vira } = a.percurso
    const repouso = noPercurso(pontos, parte)
    const agora = noPercurso(pontos, parte + sentido * faseDaAnimacao(a, ms))
    return { giro: vira ? agora.rumo - repouso.rumo : 0, dx: agora.x - repouso.x, dy: agora.y - repouso.y }
  }
  return { giro: (sentido * anguloDaAnimacao(a, ms) * Math.PI) / 180, dx: 0, dy: 0 }
}

/** Os quatro tempos da batida, em parte do ciclo: até quando desce, segura, sobe; o resto é o descanso em cima. */
const BATIDA = { desce: 0.12, segura: 0.3, sobe: 0.86 } as const

/** Quanto a prensa está embaixo, de 0 a 1: a descida acelera e bate, a subida parte e chega sem tranco. */
function naBatida(fase: number): number {
  if (fase < BATIDA.desce) return (fase / BATIDA.desce) ** 2
  if (fase < BATIDA.segura) return 1
  if (fase >= BATIDA.sobe) return 0
  return (1 + Math.cos((Math.PI * (fase - BATIDA.segura)) / (BATIDA.sobe - BATIDA.segura))) / 2
}

/** Em que ponto da travessia a peça do `passa` está, de 0 a 1. */
function travessia(a: AnimacaoDoMovel, ms: number): number {
  return (faseDaAnimacao(a, ms) + (a.curso?.parte ?? 0)) % 1
}

/** Quanto a peça do `passa` aparece: nasce e some nas pontas do caminho. Nos outros animadores, sempre inteira. */
export function claroDaTravessia(a: AnimacaoDoMovel, ms: number, parada: boolean): number {
  return a.animador !== 'passa' || a.curso?.inteira === true || parada ? 1 : Math.sin(Math.PI * travessia(a, ms))
}

/** `piscar`: aceso na primeira metade do ciclo. Os outros animadores ficam sempre acesos. */
export function acesoNaAnimacao(a: AnimacaoDoMovel, ms: number): boolean {
  return a.animador !== 'piscar' || faseDaAnimacao(a, ms) < 0.5
}

/**
 * Como o pivô (em fração 0..1) vira distância na pegada do objeto:
 * - `quadrada`: o desenho é um quadrado que escala com o MENOR lado e fica no meio (engrenagem, relógios, esfera,
 *   portal, respiradouro, caldeirão): o pivô anda o menor lado nos dois eixos;
 * - `pegada`: o desenho estica com a pegada (a lâmina, o semáforo, a caldeira): cada eixo anda o seu lado;
 * - a pegada de fábrica em casas (29/12/2026, as máquinas): o desenho cresce por igual dentro da pegada, e o pivô é fração da de fábrica.
 *   Esticada só para um lado, a máquina e a peça que gira continuam do mesmo tamanho.
 */
export type EscalaDoPivo = 'quadrada' | 'pegada' | { readonly largura: number; readonly altura: number }

/** Quanto vale 1 na régua do pivô, em cada eixo, em px de mundo. */
export function reguaDoPivo(escala: EscalaDoPivo, largura: number, altura: number): { x: number; y: number } {
  if (escala === 'pegada') return { x: largura, y: altura }
  if (escala === 'quadrada') return { x: Math.min(largura, altura), y: Math.min(largura, altura) }
  const porCasa = Math.min(largura / escala.largura, altura / escala.altura)
  return { x: escala.largura * porCasa, y: escala.altura * porCasa }
}

/** O pivô em px de mundo a partir do meio do objeto, no plano dele (antes do giro). */
export function pivoNoObjeto(a: AnimacaoDoMovel, escala: EscalaDoPivo, largura: number, altura: number): { x: number; y: number } {
  const regua = reguaDoPivo(escala, largura, altura)
  return { x: (a.pivo.x - 0.5) * regua.x, y: (a.pivo.y - 0.5) * regua.y }
}

/**
 * Os tipos com peça que mexe (girar, oscilar, piscar) ou vapor em ALGUMA versão, ligados na tela em 29/11/2026
 * (`pixi/pecasQueMexem.ts`, `pixi/vaporDosMoveis.ts`). Quem diz QUAL versão mexe é o registro do lado do raster
 * (`texturas/meioTermo/moveis/pecasQueMexem.ts`); um teste confere que as duas listas batem.
 */
export const TIPOS_QUE_MEXEM: readonly string[] = [
  'engrenagem', 'mostradorDeRelogio', 'esferaArmilar', 'portalMagico', 'relogioDePe', 'laminaPendular', 'semaforo',
  'caldeiraAVapor', 'respiradouroVulcanico', 'caldeirao',
  // A leva de 14/12/2026, só vapor.
  'chamineIndustrial', 'caldeiraColossal', 'respiroBlindado',
  // A leva de 15/12/2026: girar (a bússola, o dínamo), piscar (a coluna de descarga) e vapor (o destilador). A bomba, o
  // relógio de fachada, a roda e o ventilador ficam parados por ora (a sombra da peça, em `texturas/meioTermo/moveis/pecasQueMexem.ts`).
  'bussolaDePedestal', 'colunaDeDescarga', 'destiladorIndustrial', 'dinamoGigante',
  // O prato da antena (29/12/2026), com chave e velocidade na ficha.
  'antenaGiratoria',
  // O tambor do guincho e a cuba do britador (29/12/2026), com a mesma chave.
  'guinchoDeMina', 'britador',
  // As máquinas a vapor e as engrenagens de parede (29/12/2026), e as versões que vazam das peças de antes.
  'motorAVapor', 'turbinaAVapor', 'geradorDeCobre', 'compressorDeAr', 'prensaAVapor', 'pistoesEmFila', 'ventiladorDeChao', 'holofoteGiratorio', 'relogioDeEngrenagens', 'engrenagemDeParede',
  'caldeiraDeFornalha', 'tanqueDeVapor', 'torreDeResfriamento', 'condensador', 'canoGrosso', 'cano', 'bombaDePistao', 'painelDeValvulas',
  // Os que voam, a hélice e o motor lateral (30/12/2026).
  'dirigivelDeGomos', 'dirigivelPequeno', 'dirigivelDeCarga', 'dirigivelDeGuerra', 'balaoDeCesto', 'planadorAVapor', 'heliceDeAeronave', 'motorDeAeronave',
  // As bases no céu (30/12/2026): o sino, a turbina, a água que cai, a nuvem e os pássaros.
  'campanario', 'turbinaDeSustentacao', 'cascataDoCeu', 'nuvemSolta', 'passarosLonge',
  // A base de transmissão por fora (30/12/2026): a lente, a ventoinha, a cabeça do holofote, a hélice, e o cano que vaza.
  'torreFarol', 'geradorDeFora', 'holofoteDeVigia', 'heliceDeVento', 'canosDeParede',
  // Os pontos turísticos (30/12/2026): a roda, o carrossel, o barco, o trenzinho e os jatos da fonte. A roda e o carrossel de madeira de antes ficam parados.
  'rodaGigante', 'carrossel', 'barcoQueBalanca', 'montanhaRussa', 'fonteDancante',
  // O vulcão (30/12/2026): o vapor do gêiser e a crosta que desce o canal.
  'geiserDeVapor', 'canalDeLava',
  // O dieselpunk (31/12/2026): o que gira, bate, anda e bombeia, e a fumaça preta. A torre de concreto é versão da de antes.
  'chamineDeFabrica', 'turbogerador', 'motorADiesel', 'esteiraDeCarga', 'prensaHidraulica', 'fornoDeFundicao', 'ponteRolante', 'sirene', 'relogioDePonto', 'bombaDePetroleo',
  'tanqueDeGuerra', 'aviaoAHelice',
  // A Marinha de guerra (31/12/2026): a vela do radar no alto da torre de comando.
  'torreDeComando',
  // A 2ª parte (31/12/2026): os ponteiros da torre, a água e o vapor das termas, os bichos, as lanternas e a corrida.
  'torreDoRelogio', 'piscinaDeTermas', 'bichoDoZoologico', 'arcoDeLanternas', 'corridaDeAnimais',
  // O frostpunk (31/12/2026): a engrenagem do gerador, a serra, o sino e as patas; o vapor da torre, do tubo e do trenó, e a chaminé da casa.
  'geradorCentral', 'torreDeCalor', 'tuboGigante', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata', 'panelaoDoRefeitorio', 'sinoDeTurno', 'automatoDeQuatroPatas',
  // As megaestruturas (31/12/2026): a boca do rosto de colosso, que respira, e a engrenagem e a chaminé da cidade que anda.
  'rostoDoColosso', 'cidadeQueAnda',
]

export function ehMovelQueMexe(tipo: string | undefined): boolean {
  return tipo !== undefined && TIPOS_QUE_MEXEM.includes(tipo)
}

/**
 * Os tipos com VAPOR em alguma versão (29/11/2026). Na 3/4 a imagem é a inteira, com as peças paradas nela: dos
 * móveis que mexem, só o vapor sobe por cima, da boca levantada pela altura dela. O teste confere com o registro.
 */
export const TIPOS_COM_VAPOR_NA_TELA: readonly string[] = [
  'caldeiraAVapor', 'respiradouroVulcanico', 'caldeirao', 'chamineIndustrial', 'caldeiraColossal', 'respiroBlindado', 'destiladorIndustrial',
  'caldeiraDeFornalha', 'motorAVapor', 'turbinaAVapor', 'compressorDeAr', 'prensaAVapor', 'pistoesEmFila', 'tanqueDeVapor', 'torreDeResfriamento', 'condensador', 'canoGrosso', 'cano', 'bombaDePistao', 'painelDeValvulas',
  'dirigivelDeGomos', 'dirigivelPequeno', 'dirigivelDeCarga', 'dirigivelDeGuerra', 'balaoDeCesto', 'planadorAVapor', 'motorDeAeronave',
  'geradorDeFora', 'canosDeParede', 'geiserDeVapor',
  'chamineDeFabrica', 'turbogerador', 'motorADiesel', 'fornoDeFundicao', 'piscinaDeTermas',
  'geradorCentral', 'torreDeCalor', 'tuboGigante', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata', 'panelaoDoRefeitorio', 'automatoDeQuatroPatas',
  'rostoDoColosso', 'cidadeQueAnda',
]

export function ehMovelComVapor(tipo: string | undefined): boolean {
  return tipo !== undefined && TIPOS_COM_VAPOR_NA_TELA.includes(tipo)
}
