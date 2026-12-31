import { Container, Graphics } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { rotationToRadians } from '../lib/itemTransform'
import { anguloDoFacho, type FachoQueGira } from '../lib/fachoDoFarol'
import { fachoDoObjeto } from '../lib/luzDoFogo'
import { acesoNaAnimacao, andaDoLugar, anguloDaAnimacao, ehMovelComVapor, ehMovelQueMexe, claroDaTravessia, lugarDaPeca, pivoNoObjeto, reguaDoPivo, type AnimacaoDoMovel, type EscalaDoPivo } from '../lib/mobilia/animadores'
import { varianteDoDirigivel } from '../lib/mobilia/dirigivel'
import { corMudadaDaFumaca, parteDoEfeito, vezesDoGiro } from '../lib/mobilia/efeitosDaPeca'
import { FORCA_DAS_LUZES, lampadasDoTipo, luminosoEmVigor } from '../lib/mobilia/luminosos'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import { vistaDoDesenho } from '../lib/mobilia/vistaTresQuartos'
import { faseDoId } from '../lib/ritmoDaLuz'
import { saiComTextura } from '../lib/mobilia/desenhoDoMovel'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { rotatePointAround, rotationTrig } from '../lib/roomRotation'
import type { ModuloDoRaster } from './drawPropSilhouettes'
import { acertarACorrida, aindaCorre, aindaViaja, giroDoPonteiro, horaDaPeca, levarAHora, voltasNaTela, type CorridaNoPalco, type HoraNoMostrador } from './ponteirosECorredores'
import { criarBafos, posarBafos, TONS_DA_FUMACA, type Bafos } from './maquinas/fumaca'
import { tintaDoDesgaste } from './moveis/tintaDoDesgaste'
import type { ImagemDoMovel, MovelParaImagem } from './rasterDosMoveis'
import type { PecaQueMexe } from '../texturas/meioTermo/moveis/pecasQueMexem'

/**
 * AS PEÇAS QUE MEXEM e o VAPOR dos móveis (I0-e ligado na tela em 29/11/2026; plano de arte por tema,
 * `docs/design/arte-temas/PLANO.md`, regra 7): `girar` (engrenagem, ponteiros, planetário, redemoinho do portal),
 * `oscilar` (pêndulo do relógio, lâmina pendular), `piscar` (semáforo no Ciclo) e `vapor` (caldeira, respiradouro,
 * caldeirão verde). Moram no MESMO relógio e na mesma camada da chama (`chamasDasFogueiras.ts` cuida do relógio, do
 * "menos movimento", da névoa e da tela do jogador), como o fio de água e as pás do vento.
 *
 * O móvel sai no mapa como a PARTE PARADA (a imagem de baixo, `parteParadaDoMovel`) e, por cima, um nó por objeto:
 *
 *   nó (posição = o meio do objeto, sem giro)
 *     ├ plano (gira com o objeto)
 *     │   ├ pivô da SOMBRA de cada peça, logo antes do dela (29/11/2026: a sombra que a peça projeta na parte
 *     │   │   parada; o mesmo giro, em volta do pivô deslocado pelo desvio da sombra, que fica para baixo à direita)
 *     │   └ pivô de cada peça (no pivô dela; GIRA a peça: o ângulo da animação)
 *     │       └ corpo (volta o pivô e desfaz o quarto de volta pintado na imagem)
 *     │           └ desenho (Graphics com a imagem da peça em repouso, do raster dos móveis)
 *     └ vapor (no pivô já girado com o objeto; as nuvens sobem para cima da tela)
 *
 * Na 3/4 a imagem é a inteira, com as peças paradas nela: o nó só tem o vapor, com a boca levantada pela altura em
 * que o desenho a pinta (29/11/2026).
 *
 * Cada peça é uma imagem própria, do mesmo raster da parte parada (`DesenhoDoMovel.parte`), pintada uma vez por
 * tamanho e nível: por quadro só muda o giro do pivô (girar, oscilar), o alpha do desenho (piscar) ou a posição,
 * escala e alpha das nuvens (vapor). Com "menos movimento" a pose é o REPOUSO: o giro zero e o aceso, que é a imagem
 * inteira do catálogo; a fumaça e o vapor (`maquinas/fumaca.ts`) ficam parados no lugar.
 *
 * A ANTENA GIRATÓRIA (29/12/2026) é a peça com CHAVE E VELOCIDADE na ficha (`luminosos.ts`, o corre `peca`): o relógio dela é o tempo que ela
 * já andou, e não a hora. Desligada, para onde está; mudar a velocidade vale dali em diante, sem pulo. As outras seguem na hora de sempre.
 *
 * AS MÁQUINAS (29/12/2026, `lib/mobilia/efeitosDaPeca.ts`): o giro tem velocidade e sentido, e o vapor, chave e força. O vapor segue sempre a
 * hora: com a roda ao contrário ele não desce. Desligada, a peça não pede quadro. A peça que anda em linha reta (`vaiEVem`) e a haste do
 * motor (`biela`) levam o pivô junto, e a sombra anda igual. A cabeça do holofote gira pela conta do facho dele, e não pelo tempo andado.
 *
 * O RELÓGIO DA TORRE e a CORRIDA (31/12/2026, `ponteirosECorredores.ts`): o ponteiro vai à hora da cena e para; o corredor segue a largada do
 * mestre. Parados, não pedem quadro.
 *
 * As peças de um objeto andam no mesmo relógio (`atrasoMs`, um só por objeto): as rodas do Par engrenam e os
 * ponteiros do mostrador guardam a razão de 12 para 1. Dois objetos, cada um no seu atraso, não mexem juntos.
 */

/** O que o nó lê do objeto: o lugar, a vista e o que a imagem da peça precisa (o tamanho, os materiais, a versão). */
export type PropQueMexe = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVersao' | 'mobiliaTresQuartos' | 'mobiliaDesenho' | 'desgaste' | 'luminoso' | 'efeitos' | 'relogio' | 'corrida' | 'largada' | 'corridaNaTela'> & MovelParaImagem

export { escreverPoseDoVapor, novaPoseDoVapor } from './maquinas/fumaca'

export interface TelaDasPecas {
  cameraScale: number
  /** Pixels de tela por px CSS (o nível da imagem da peça, como o da parte parada). Ausente = 1. */
  rendererResolution?: number
  vistaDosMoveis?: MapData['vistaDosMoveis']
}

/**
 * O objeto pode ter peça que mexe ou vapor NESTA tela? Tipo que mexe em alguma versão, com textura (o desenho em
 * linhas não tem peça) e com tamanho e lugar desenháveis. Na 3/4 a imagem é a inteira, com as peças paradas nela: só
 * o tipo com vapor ganha o nó, e só o vapor (29/11/2026); o que sai igual nas duas vistas anda nas duas (`vistaDoDesenho`). A versão que mexe é o registro do raster quem diz.
 */
export function podeMexer(prop: PropQueMexe, vistaDosMoveis: TelaDasPecas['vistaDosMoveis']): boolean {
  if (!ehMovelQueMexe(prop.mobilia)) return false
  if (!(prop.width > 0) || !(prop.height > 0) || !Number.isFinite(prop.x) || !Number.isFinite(prop.y)) return false
  if (!saiComTextura(prop, meioTermoLigado())) return false
  return vistaDoDesenho(prop, vistaDosMoveis) === undefined || ehMovelComVapor(prop.mobilia)
}

// ---------- a pose (conta pura) ----------

/** O giro da peça no instante `tempoMs`, em radianos (`parada` = o repouso, 0). Piscar e vapor não giram. */
export function giroDaPeca(animacao: AnimacaoDoMovel, sentido: 1 | -1, tempoMs: number, parada: boolean): number {
  if (parada) return 0
  return (sentido * anguloDaAnimacao(animacao, tempoMs) * Math.PI) / 180
}

/** O alpha do desenho da peça: no `piscar`, aceso (1) ou apagado (0); `parada` = aceso, a imagem inteira. */
export function alphaDaPeca(animacao: AnimacaoDoMovel, tempoMs: number, parada: boolean): number {
  if (parada) return 1
  return acesoNaAnimacao(animacao, tempoMs) ? 1 : 0
}

// ---------- a peça com chave e velocidade ----------

/** O tempo que a peça já andou, e até que instante a conta foi feita (`null` = ainda não começou). */
export interface TempoDaPeca {
  andadoMs: number
  ateMs: number | null
}

/** Quantas vezes a velocidade de fábrica a peça anda agora (0 = desligada, negativa ao contrário); `null` = o tipo não tem chave: segue na hora de sempre. */
export function vezesDaPeca(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'luminoso' | 'efeitos'>): number | null {
  const doGiro = vezesDoGiro(prop)
  if (doGiro !== null) return doGiro
  if (lampadasDoTipo(prop.mobilia, prop.mobiliaVersao)?.corre !== 'peca') return null
  const { forca, ligado } = luminosoEmVigor(prop)
  return ligado ? forca / FORCA_DAS_LUZES.padrao : 0
}

/** Leva o tempo da peça até `agora`, na velocidade `vezes`. Na primeira vez ele parte da hora: dois objetos montados juntos saem iguais. */
export function andarAPeca(tempo: TempoDaPeca, agora: number, vezes: number): number {
  tempo.andadoMs = tempo.ateMs === null ? agora * vezes : tempo.andadoMs + Math.max(0, agora - tempo.ateMs) * vezes
  tempo.ateMs = agora
  return tempo.andadoMs
}

// ---------- o nó no palco ----------

/** Um pivô com o corpo e o desenho dentro: a peça e a sombra que ela projeta têm o mesmo molde. */
interface Camada {
  readonly pivo: Container
  readonly corpo: Container
  readonly desenho: Graphics
  /** A imagem colada da última vez e no tamanho de quem: a mesma não repinta. */
  colada: ImagemDoMovel | null
  coladaEm: string
}

interface PecaNoPalco extends Camada {
  /** Quanto ela aparece pela chave da ficha (os arcos da coluna); 1 = como nasce. */
  aparece: number
  readonly efeito: PecaQueMexe['efeito']
  /** O pivô dela e o da sombra em repouso: a peça que anda soma o passo dela aos dois. */
  base: { x: number; y: number }
  baseDaSombra: { x: number; y: number }
  /** Quanto vale 1 na régua da animação, em px de mundo. */
  regua: { x: number; y: number }
  readonly animacao: AnimacaoDoMovel
  readonly sentido: 1 | -1
  readonly escala: EscalaDoPivo
  /**
   * A SOMBRA que a peça projeta na parte parada (29/11/2026), embaixo dela: a mesma volta, em volta do pivô deslocado
   * pelo `desvio` (o plano da imagem, px de mundo), e assim fica sempre para baixo à direita da peça.
   */
  readonly sombra: Camada
  desvio: { x: number; y: number } | null
  desvioEm: string
}

interface VaporNoNo extends Bafos {
  readonly animacao: AnimacaoDoMovel
  readonly escala: EscalaDoPivo
  /** A cor de fábrica: a que o desenho da versão diz, se a ficha não escolheu outra. */
  readonly cor: number
  /** Quanto a boca sobe na tela na 3/4 (px de mundo, `subidaDoVaporNaTresQuartos`); fora dela, 0. */
  subida: number
  /** A pegada em que a subida foi medida: outra pegada, outra conta. */
  subidaEm: string
  readonly efeito: 'vapor' | 'fumaca' | undefined
  readonly densa: number
  /** A coluna é de vapor, e não de fumaça escura. */
  readonly clara: boolean
  /** A força da ficha em partes da de fábrica, vezes o quanto ela é densa: 0 = desligado. */
  parte: number
}

export interface MovelQueMexeNoPalco {
  readonly no: Container
  readonly plano: Container
  pecas: PecaNoPalco[]
  vapor: VaporNoNo | null
  /** Tipo e versão das peças montadas: outra versão, outras peças. `''` = nada montado ainda (o módulo não chegou). */
  montado: string
  /** A fração [0, 1) do objeto; o atraso do relógio dele sai dela e do maior período das peças. */
  readonly fase: number
  atrasoMs: number
  /** Quanto anda a peça que tem chave na ficha (`null` = não tem), e o tempo que ela já andou. */
  vezes: number | null
  /** A velocidade em que ela veio até agora: a mudança da ficha só vale do instante em que chega. */
  vezesAteAqui: number | null
  /** O facho do holofote: a cabeça gira pela conta dele. */
  facho: FachoQueGira | undefined
  /** A hora do mostrador (`null` = não é relógio) e se os ponteiros ainda vão até ela. */
  hora: HoraNoMostrador | null
  /** A corrida da pista (`null` = não é pista) e se alguém ainda corre. */
  corrida: CorridaNoPalco | null
  viajando: boolean
  readonly tempo: TempoDaPeca
  prop: PropQueMexe
  tela: TelaDasPecas
}

/** O nó de um objeto, ainda sem peças (elas entram com o módulo dos móveis, `montarPecas`). */
export function criarMovelQueMexe(prop: PropQueMexe, tela: TelaDasPecas, fase: number): MovelQueMexeNoPalco {
  const no = new Container()
  no.label = `mexe:${prop.id}`
  no.eventMode = 'none'
  const plano = new Container()
  plano.label = 'plano'
  no.addChild(plano)
  return { no, plano, pecas: [], vapor: null, montado: '', fase, atrasoMs: 0, vezes: null, vezesAteAqui: null, facho: undefined, hora: null, corrida: null, viajando: false, tempo: { andadoMs: 0, ateMs: null }, prop, tela }
}

/** Tem algo que pede quadro (uma peça ou o vapor)? */
export function mexeAlgo(movel: MovelQueMexeNoPalco): boolean {
  return movel.pecas.length > 0 || movel.vapor !== null
}

/** A água e a nuvem somem pela chave delas e param pela do giro ("Correnteza", "Passa"). */
const comAsDuasChaves = (efeito: PecaQueMexe['efeito']): boolean => efeito === 'agua' || efeito === 'nuvem'

/** O ponteiro e o corredor só andam quando a hora muda ou a largada é dada. */
const soQuandoMandam = ({ ponteiro, corredor }: AnimacaoDoMovel): boolean => ponteiro !== undefined || corredor !== undefined

/** Tem algo andando agora? A peça desligada na ficha fica à vista, parada, e não segura o relógio. */
export function andaAlgo(movel: MovelQueMexeNoPalco): boolean {
  const { pecas, vapor, vezes, viajando } = movel
  if (viajando || (vapor !== null && vapor.parte > 0)) return true
  return pecas.some(({ animacao, efeito, aparece }) => (soQuandoMandam(animacao) ? false : efeito === undefined ? vezes !== 0 : aparece > 0 && (!comAsDuasChaves(efeito) || vezes !== 0)))
}

function desmontar(movel: MovelQueMexeNoPalco): void {
  // O destroy do desenho avisa o raster (`soltarDono`): a imagem da peça deixa de contar como colada.
  for (const peca of movel.pecas) {
    if (!peca.sombra.pivo.destroyed) peca.sombra.pivo.destroy({ children: true })
    if (!peca.pivo.destroyed) peca.pivo.destroy({ children: true })
  }
  movel.pecas = []
  if (movel.vapor !== null && !movel.vapor.no.destroyed) movel.vapor.no.destroy({ children: true })
  movel.vapor = null
  movel.montado = ''
}

/**
 * Monta (ou remonta, se a versão mudou) as peças e o vapor do objeto pelo registro do módulo dos móveis, e põe tudo
 * no lugar e no tamanho de agora.
 */
export function montarPecas(movel: MovelQueMexeNoPalco, modulo: ModuloDoRaster): void {
  const { prop } = movel
  if (prop.mobilia === undefined) return
  const versao = normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)
  movel.vezes = vezesDaPeca(prop)
  movel.facho = fachoDoObjeto(prop)
  // Na 3/4 as peças ficam paradas na imagem inteira: o nó só tem o vapor (`podeMexer`).
  const tresQuartos = vistaDoDesenho(prop, movel.tela.vistaDosMoveis) !== undefined
  // As escolhas do dirigível (as hélices, os gomos) mudam as peças, e não só a pintura delas.
  const variante = varianteDoDirigivel(prop)
  const chave = `${prop.mobilia}|${versao ?? ''}|${tresQuartos ? '3/4' : 'cima'}${variante === 0 ? '' : `|${variante}`}`
  if (movel.montado !== chave) {
    desmontar(movel)
    movel.montado = chave
    const mexe = tresQuartos ? null : modulo.movelQueMexe(prop.mobilia, versao, variante)
    const camada = (nome: string, plano: Container): Camada => {
      const pivo = new Container()
      pivo.label = `pivo:${nome}`
      const corpo = new Container()
      corpo.label = 'corpo'
      const desenho = new Graphics()
      desenho.label = nome
      desenho.once('destroyed', () => modulo.rasterDosMoveis().soltarDono(desenho))
      corpo.addChild(desenho)
      pivo.addChild(corpo)
      plano.addChild(pivo)
      return { pivo, corpo, desenho, colada: null, coladaEm: '' }
    }
    for (const peca of mexe?.pecas ?? []) {
      // A sombra antes da peça: a de cima escurece a de baixo, como na imagem inteira.
      const sombra = camada('sombra', movel.plano)
      movel.pecas.push({ ...camada('peca', movel.plano), animacao: peca.animacao, sentido: peca.sentido, escala: peca.escala, efeito: peca.efeito, aparece: 1, base: { x: 0, y: 0 }, baseDaSombra: { x: 0, y: 0 }, regua: { x: 1, y: 1 }, sombra, desvio: null, desvioEm: '' })
    }
    const vapor = modulo.vaporDoMovel(prop.mobilia, versao, variante)
    if (vapor !== null) {
      const bafos = criarBafos(vapor.coluna === true, vapor.coluna === true && vapor.clara !== true ? 'escuro' : 'claro')
      movel.no.addChild(bafos.no)
      movel.vapor = { ...bafos, animacao: vapor.animacao, escala: vapor.escala, cor: vapor.cor, subida: 0, subidaEm: '', efeito: vapor.efeito, densa: vapor.densa ?? 1, clara: vapor.clara === true, parte: 1 }
    }
    const periodos = [...movel.pecas.map((p) => p.animacao.periodoMs), ...(movel.vapor === null ? [] : [movel.vapor.animacao.periodoMs])]
    movel.atrasoMs = movel.fase * Math.max(0, ...periodos)
  }
  if (movel.vapor !== null) movel.vapor.parte = movel.vapor.densa * (movel.vapor.efeito === undefined ? 1 : parteDoEfeito(prop, movel.vapor.efeito))
  for (const peca of movel.pecas) if (peca.efeito !== undefined) peca.aparece = parteDoEfeito(prop, peca.efeito)
  // Na 3/4 a boca sobe pela altura em que o desenho a pinta (medida uma vez por pegada).
  if (movel.vapor !== null && tresQuartos) {
    const em = `${prop.width}x${prop.height}`
    if (movel.vapor.subidaEm !== em) {
      movel.vapor.subida = modulo.subidaDoVaporNaTresQuartos(prop)
      movel.vapor.subidaEm = em
    }
  }
  posicionar(movel)
  movel.pecas.forEach((peca, i) => pintarPeca(movel, peca, i, modulo))
}

/** O nó no meio do objeto, o plano no giro dele, cada pivô no lugar e o vapor no pivô já girado. */
function posicionar(movel: MovelQueMexeNoPalco): void {
  const { prop } = movel
  movel.no.position.set(prop.x, prop.y)
  movel.plano.rotation = rotationToRadians(prop.rotation)
  for (const peca of movel.pecas) {
    const pv = pivoNoObjeto(peca.animacao, peca.escala, prop.width, prop.height)
    peca.base = pv
    peca.regua = reguaDoPivo(peca.escala, prop.width, prop.height)
    peca.pivo.position.set(pv.x, pv.y)
    peca.corpo.position.set(-pv.x, -pv.y)
    posicionarSombra(peca, pv)
  }
  if (movel.vapor !== null) {
    const pv = pivoNoObjeto(movel.vapor.animacao, movel.vapor.escala, prop.width, prop.height)
    const girado = rotatePointAround({ x: pv.x, y: pv.y }, { x: 0, y: 0 }, rotationTrig(prop.rotation ?? 0))
    // Na 3/4 a boca sobe na tela pela altura em que o desenho a pinta (para cima em qualquer giro, como a chama).
    movel.vapor.no.position.set(girado.x, girado.y - movel.vapor.subida)
  }
}

/**
 * A sombra gira em volta do pivô deslocado pelo desvio (no plano do objeto: o da imagem, desfeito o quarto pintado),
 * e o corpo dela volta os dois: parada, ela cai onde a imagem inteira a pinta; girada, continua para baixo à direita.
 */
function posicionarSombra(peca: PecaNoPalco, pv: { x: number; y: number }): void {
  const giro = peca.corpo.rotation
  const d = peca.desvio ?? { x: 0, y: 0 }
  const cos = Math.cos(giro)
  const sin = Math.sin(giro)
  const dx = d.x * cos - d.y * sin
  const dy = d.x * sin + d.y * cos
  peca.baseDaSombra = { x: pv.x + dx, y: pv.y + dy }
  peca.sombra.pivo.position.copyFrom(peca.baseDaSombra)
  peca.sombra.corpo.position.set(-pv.x - dx, -pv.y - dy)
  peca.sombra.corpo.rotation = giro
}

/**
 * A imagem da peça `i` do raster dos móveis, colada no desenho dela (no mesmo lugar em que a imagem inteira a
 * pinta). O desenho é um dono do raster como a silhueta: quando a imagem fica pronta, ele se repinta sozinho.
 */
function pintarPeca(movel: MovelQueMexeNoPalco, peca: PecaNoPalco, i: number, modulo: ModuloDoRaster): void {
  if (peca.desenho.destroyed) return
  const { prop } = movel
  const repintar = (): void => {
    if (!peca.desenho.destroyed && movel.pecas[i] === peca) pintarPeca(movel, peca, i, modulo)
  }
  const mostrar = colar(movel, peca, `peca:${i}`, modulo, repintar)
  // A imagem traz pintado o quarto de volta do objeto (os móveis derivados da 3/4): o corpo o desfaz, e o plano
  // gira o objeto inteiro. Assim o pivô fica no plano do objeto, sem saber do quarto pintado.
  if (mostrar !== null) peca.corpo.rotation = -rotationToRadians(mostrar.giroPintado)
  // A sombra que a peça projeta na parte parada (29/11/2026): sem ela, a peça parecia colada por cima do desenho.
  const em = `${prop.width}x${prop.height}`
  if (peca.desvioEm !== em) {
    peca.desvio = modulo.desvioDaSombraDaPeca(prop, i)
    peca.desvioEm = em
  }
  if (peca.desvio !== null) colar(movel, peca.sombra, `sombra:${i}`, modulo, repintar)
  else if (peca.sombra.colada !== null) {
    peca.sombra.desenho.clear()
    peca.sombra.colada = null
  }
  posicionarSombra(peca, pivoNoObjeto(peca.animacao, peca.escala, prop.width, prop.height))
}

/**
 * Cola na camada a imagem da `parte` (a peça ou a sombra dela), no mesmo lugar em que a imagem inteira a pinta. O
 * desenho é um dono do raster como a silhueta: quando a imagem fica pronta, `repintar` cola de novo. A mesma imagem
 * no mesmo tamanho não repinta.
 */
function colar(movel: MovelQueMexeNoPalco, camada: Camada, parte: `peca:${number}` | `sombra:${number}`, modulo: ModuloDoRaster, repintar: () => void): ImagemDoMovel | null {
  const raster = modulo.rasterDosMoveis()
  const { prop, tela } = movel
  raster.abrirPassada(camada.desenho, repintar)
  try {
    const imagem = raster.imagemParaDesenhar(prop, tela.cameraScale, tela.rendererResolution ?? 1, undefined, undefined, parte)
    const mostrar = imagem?.mostrar ?? null
    if (mostrar === null) {
      if (camada.colada !== null) camada.desenho.clear()
      camada.colada = null
      return null
    }
    raster.marcarColada(mostrar)
    // A tinta entra na conta do que está colado: mudar o desgaste recola a mesma imagem com a tinta nova.
    const tinta = tintaDoDesgaste(prop)
    const em = `${prop.width}x${prop.height}|${tinta}`
    if (camada.colada === mostrar && camada.coladaEm === em) return mostrar
    camada.colada = mostrar
    camada.coladaEm = em
    camada.desenho.clear()
    for (const ladrilho of mostrar.ladrilhos) {
      const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
      camada.desenho.texture(ladrilho.textura, tinta, r.x, r.y, r.w, r.h)
    }
    return mostrar
  } finally {
    raster.fecharPassada()
  }
}

/** A hora da cena e a largada, lidas no instante `tempoMs`: o que mudou nelas põe os ponteiros e os corredores para andar. */
function acertarPelaMesa(movel: MovelQueMexeNoPalco, tempoMs: number, parada: boolean): void {
  const { prop, pecas } = movel
  if (pecas.some(({ animacao }) => animacao.ponteiro !== undefined)) movel.hora = levarAHora(movel.hora, horaDaPeca(prop), tempoMs)
  if (pecas.some(({ animacao }) => animacao.corredor !== undefined)) movel.corrida = acertarACorrida(movel.corrida, prop, tempoMs, parada)
  movel.viajando = !parada && ((movel.hora !== null && aindaViaja(movel.hora, tempoMs)) || (movel.corrida !== null && aindaCorre(movel.corrida, tempoMs)))
}

/** O corredor no ponto da pista em que a corrida o deixou; o que não foi inscrito não aparece. */
function porOCorredor(peca: PecaNoPalco, i: number, corrida: CorridaNoPalco, tempoMs: number, parada: boolean): void {
  const alpha = i < corrida.animais ? 1 : 0
  peca.desenho.alpha = alpha
  peca.sombra.desenho.alpha = alpha
  const { giro, dx, dy } = lugarDaPeca(peca.animacao, 1, voltasNaTela(corrida, i, tempoMs, parada) * peca.animacao.periodoMs, false)
  peca.pivo.rotation = giro
  peca.sombra.pivo.rotation = giro
  peca.pivo.position.set(peca.base.x + dx * peca.regua.x, peca.base.y + dy * peca.regua.y)
  peca.sombra.pivo.position.set(peca.baseDaSombra.x + dx * peca.regua.x, peca.baseDaSombra.y + dy * peca.regua.y)
}

/** Só números: o giro de cada pivô, o alpha das peças que piscam e as nuvens do vapor, no instante `tempoMs`. */
export function aplicarPoseDoMovel(movel: MovelQueMexeNoPalco, tempoMs: number, parada: boolean): void {
  // Parada (o "menos movimento"), a peça vai para o repouso, e o tempo dela não anda.
  const hora = movel.atrasoMs + tempoMs
  // Até aqui ela veio na velocidade de antes: ligar, desligar e mudar a barra valem do lugar em que ela está.
  const t = movel.vezes === null || parada ? hora : movel.atrasoMs + andarAPeca(movel.tempo, tempoMs, movel.vezesAteAqui ?? movel.vezes)
  movel.vezesAteAqui = movel.vezes
  acertarPelaMesa(movel, tempoMs, parada)
  for (const peca of movel.pecas) {
    const { ponteiro, corredor } = peca.animacao
    if (ponteiro !== undefined && movel.hora !== null) {
      const giro = giroDoPonteiro(movel.hora, ponteiro, tempoMs, parada)
      peca.pivo.rotation = giro
      peca.sombra.pivo.rotation = giro
      continue
    }
    if (corredor !== undefined && movel.corrida !== null) {
      porOCorredor(peca, corredor, movel.corrida, tempoMs, parada)
      continue
    }
    // A sombra anda junto: o mesmo giro (em volta do pivô dela) e o mesmo aceso.
    if (peca.animacao.animador === 'piscar') {
      const alpha = alphaDaPeca(peca.animacao, t, parada) * Math.min(1, peca.aparece)
      peca.desenho.alpha = alpha
      peca.sombra.desenho.alpha = alpha
    } else if ((peca.animacao.animador === 'girar' || movel.facho?.varre !== undefined) && movel.facho?.rumo !== undefined) {
      const giro = anguloDoFacho(parada ? null : tempoMs, movel.facho, faseDoId(movel.prop.id)) - movel.facho.rumo
      peca.pivo.rotation = giro
      peca.sombra.pivo.rotation = giro
    } else {
      // A bandeira tremula com o vento, e não com o motor: segue a hora, e a força dela é o tanto que ela abre.
      const daBandeira = peca.efeito === 'bandeira'
      const { giro: aberto, dx, dy } = lugarDaPeca(peca.animacao, peca.sentido, daBandeira ? hora : t, parada)
      const giro = daBandeira ? aberto * peca.aparece : aberto
      peca.pivo.rotation = giro
      peca.sombra.pivo.rotation = giro
      if (comAsDuasChaves(peca.efeito)) peca.desenho.alpha = claroDaTravessia(peca.animacao, t, parada) * Math.min(1, peca.aparece)
      if (!andaDoLugar(peca.animacao.animador)) continue
      // A biela conta tudo pela largura: o pino dá a volta em círculo, e não em oval.
      const [andouX, andouY] = [dx * peca.regua.x, dy * (peca.animacao.animador === 'biela' ? peca.regua.x : peca.regua.y)]
      peca.pivo.position.set(peca.base.x + andouX, peca.base.y + andouY)
      peca.sombra.pivo.position.set(peca.baseDaSombra.x + andouX, peca.baseDaSombra.y + andouY)
    }
  }
  const vapor = movel.vapor
  if (vapor === null) return
  const cor = (vapor.efeito === undefined ? null : corMudadaDaFumaca(movel.prop, vapor.efeito)) ?? (vapor.coluna && !vapor.clara ? 'escura' : null)
  posarBafos(vapor, hora, {
    animacao: vapor.animacao,
    menor: Math.min(movel.prop.width, movel.prop.height),
    parada,
    parte: vapor.parte,
    ...(cor === null ? { nasce: vapor.cor, acaba: vapor.cor, tom: 'claro' } : TONS_DA_FUMACA[cor]),
    vento: vapor.efeito === undefined ? undefined : movel.prop.efeitos?.[vapor.efeito]?.vento,
  })
}
