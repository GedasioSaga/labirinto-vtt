import { Color, Container, Sprite, Text, Texture } from 'pixi.js'
import type { Prop } from '../types/map'
import { rotationToRadians } from '../lib/itemTransform'
import { pegadaDeFabrica } from '../lib/doMobilia/tamanhoDaVersao'
import { forcaQueSeVe, lampadasDoTipo, luminosoEmVigor, versaoAcesa, type LampadasDoObjeto } from '../lib/mobilia/luminosos'
import { ehMovelDasSalas } from '../lib/mobilia/doMovelDeImagem/todos'
import { letreiroDoTipo, lugarDoLetreiro, lugarEsticado, lugarNaPeca, quebrarEmLinhas, type LetreiroDoTipo, type LugarDoLetreiro } from '../lib/mobilia/letreiros'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import { normalizarCorDoMovel } from '../lib/doMobilia/mudancasDoMovel'
import { giroDaImagem } from './moveis/chaveDoMovel'

/**
 * AS LUZES QUE ANDAM E O LETREIRO (26/12/2026, o Cassino; `lib/mobilia/luminosos.ts`). O móvel é a imagem parada de
 * sempre; aqui mora só o que acende por cima dela, um nó por objeto, no relógio e na camada das outras peças animadas
 * (`chamasDasFogueiras.ts` cuida do relógio, do "menos movimento", da névoa e da tela do jogador):
 *
 *   nó (posição = o meio do objeto, gira com ele)
 *     ├ luzes  (um sprite por lâmpada, todos da MESMA textura: saem num desenho só; alpha = a força do mestre)
 *     └ letra  (o texto do letreiro)
 *
 * AS PEÇAS MODERNAS (28/12/2026, `lib/mobilia/luzesDosModernos.ts`) usam o mesmo nó: o giroflex alterna as duas cores, a tela tem
 * um clarão parado ou que respira, a luzinha respira. A lâmpada delas tem altura, e sobe na tela com a peça em 3/4. O nome da placa
 * de rua e o do letreiro luminoso (`lib/mobilia/letreiros.ts`) sobem igual, em uma ou duas linhas. O letreiro e o freezer enchem a
 * pegada esticada, e a luz e a letra vão de ponta a ponta com eles.
 *
 * O QUE GIRA (28/12/2026; o ventilador, a centrífuga, a betoneira): as pás são clarões firmes presos pela ponta no miolo, que dão a volta
 * juntos; desligadas, param onde estão e ficam à vista. Mudar a velocidade vale dali em diante: o ângulo não pula.
 *
 * O RADAR (29/12/2026): o ponteiro é o que gira, com o rastro atrás, e cada ponto da tela acende quando ele passa e vai sumindo até a volta
 * seguinte. Os pontos são do desenho, iguais para todo mundo. Desligado, somem o ponteiro e os pontos: fica a tela escura do desenho.
 *
 * A GOTEIRA (29/12/2026): o pingo bate, o anel abre e some na água, com outro menor logo atrás, e a poça descansa até o pingo seguinte. A
 * força da ficha é a velocidade; desligada, fica a poça do desenho.
 *
 * O MONITOR CARDÍACO: a linha do batimento é só daqui, sempre à vista inteira, e um claro a percorre da esquerda para a direita.
 *
 * SEM PISCAR: o claro passeia de lâmpada em lâmpada em onda, e cada uma sobe e desce devagar, uma vez a cada
 * `CICLO_MS`, bem abaixo de três vezes por segundo; o giroflex dá menos de dois claros por segundo, contando as duas cores. Com
 * "menos movimento" todas ficam acesas por igual, paradas, e a bolinha da roleta fica onde começa.
 */

type PropLuminoso = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVersao' | 'mobiliaCor' | 'luminoso' | 'luz'>

/** De um claro ao outro na mesma lâmpada: 0,6 vez por segundo. */
export const CICLO_MS = 1600
/** Quantas lâmpadas entre um claro e o seguinte. */
const LAMPADAS_POR_ONDA = 7
/** A lâmpada nunca apaga de todo: a que apaga e acende lê como defeito. */
const ALFA_MINIMO = 0.18
const ALFA_PARADO = 0.7
/** Uma volta do giroflex: cada cor clareia uma vez. */
export const GIROFLEX_MS = 1200
/** O giroflex fora do tempo dele quase apaga: é o contraste que o faz ler como giro. */
const ALFA_MINIMO_DO_GIROFLEX = 0.06
/** Uma respiração da luzinha e da televisão, e o mais fraco que ela fica. */
const RESPIRO_MS = 2600
const ALFA_MINIMO_DO_RESPIRO = 0.5
/** O atraso de uma luzinha para a seguinte, em respirações: as do rack não sobem juntas. */
const ATRASO_DO_RESPIRO = 0.37
/** Uma volta da bolinha na roleta. */
export const VOLTA_DA_BOLA_MS = 2600
/** Uma passada do claro pela linha do monitor cardíaco, e o pedaço dela que o rastro cobre. */
export const PASSADA_DO_PULSO_MS = 2000
const RASTRO_DO_PULSO = 0.55
/** O mais fraco que a linha fica: ela inteira se lê, e a passada é o pedaço mais forte. */
const ALFA_MINIMO_DO_PULSO = 0.3
/** Uma volta do ventilador na velocidade cheia. Mais depressa que isto, de quadro em quadro as três pás parecem andar para trás. */
export const VOLTA_DO_VENTILADOR_MS = 900
/** O vão entre o meio do ventilador e a raiz da pá, em comprimentos dela: o miolo. */
const VAO_DO_MIOLO = 0.24
/** O pedaço da volta em que o ponto do radar ainda se vê sumindo, e o mais fraco que ele fica: apaga antes de o ponteiro voltar. */
const RASTRO_DO_RADAR = 0.8
const ALFA_MINIMO_DO_RADAR = 0.12
/** O rastro do ponteiro na tela: um quarto de volta, em fatias finas que clareiam até ele. */
const ABERTURA_DO_RASTRO = Math.PI / 2
const FATIAS_DO_RASTRO = 40
const LADO_DO_PONTEIRO = 256
/** Do pingo: o pedaço da volta em que o anel abre e some, quanto o anel de trás demora a sair e o tamanho com que ele nasce. */
const ANEL_DO_PINGO = 0.62
const ATRASO_DO_ANEL = 0.14
const ANEL_NASCENDO = 0.12
/** Com "menos movimento" o anel fica aberto neste ponto da volta. */
const ANEL_PARADO = 0.2
const LADO_DO_ANEL = 128
/** O halo tem este tanto de raios da lâmpada. */
const HALO = 3.4
const HALO_DA_BOLA = 1.7
/** A luz muda devagar: vinte vezes por segundo bastam, e o quadro no meio não custa nada. */
const PASSO_DA_LUZ_MS = 50
const LADO_DA_TEXTURA = 32

/** A letra do letreiro: desenhada grande e reduzida, para ficar nítida de perto. As medidas são em casas, no tamanho de fábrica. */
const LETRA_PX = 72
const PLACA = { largura: 1.86, altura: 0.5 } as const
const FONTE_DO_LETREIRO = 'Bahnschrift, "Segoe UI", system-ui, sans-serif'
const LETRA_ACESA = { cor: '#fff1f6', tubo: '#ff4f93' } as const
const LETRA_APAGADA = { cor: '#4b4650', tubo: '#2c2930' } as const
/** A letra das peças de hoje. O contorno escuro da pintada é fino: na chapa clara é ele que a faz ler. */
const LETRA_PINTADA = { cor: '#f6f4ec', contorno: '#20262e', fio: 7 } as const
/** A letra na cor da peça: sempre clara, para se ler no painel escuro, e mais viva que a tinta, para se ver qual é. O cinza continua cinza. */
const LETRA_NA_COR = { luz: 0.76, aviva: 2.4, vivaNoMaximo: 0.55 } as const // as const: só números
/** A do visor é luz verde no vidro escuro; apagada, mal se lê. */
const LETRA_DO_VISOR = { acesa: '#b9f5bd', apagada: '#6f8078', clarao: '#4fd07a' } as const
const LETRA_DA_CAIXA = { acesa: '#a8281e', apagada: '#4b4650', clarao: '#fff3d6' } as const

interface LuzNoPalco {
  readonly no: Container
  readonly luzes: Container
  readonly sprites: Sprite[]
  letra: Text | null
  /** Onde a letra cai na peça de hoje; `null` = no meio da placa, como a do néon. */
  lugar: LugarDoLetreiro | null
  /** O que pede montar de novo: o tipo, a versão acesa e o texto. */
  chave: string
  lampadas: LampadasDoObjeto | null
  /** Px de mundo por casa de fábrica, nos dois eixos (o mestre pode ter esticado). */
  escalaX: number
  escalaY: number
  /** Quantas vezes a pegada do móvel de código passou da escala dele, em cada eixo; 1 = não esticou. */
  esticouX: number
  esticouY: number
  /** Cada objeto no seu atraso: dois lado a lado não andam juntos. */
  readonly fase: number
  desenhado: number
  /** A bolinha desligada fica parada na pista, e as pás, na grade: sem elas, a roleta e o ventilador ficariam sem uma peça. */
  presa: boolean
  forca: number
  /** Do que gira: quantas voltas já deu, e até que instante a conta foi feita (`null` = parado). */
  girado: number
  giradoAte: number | null
}

export interface LuzesQueAndam {
  /** `null` = o objeto não tem luz acesa nem letreiro (o nó que havia sai). */
  colocar: (prop: PropLuminoso, tempoMs: number, parada: boolean, sobe?: boolean) => Container | null
  remover: (id: string) => void
  podar: (presentes: ReadonlySet<string>) => void
  /** Um quadro. `false` = nada aqui anda. */
  passo: (tempoMs: number) => boolean
  parar: () => void
  anda: () => boolean
  quantas: () => number
  destruir: () => void
}

/** O claro de cada lâmpada no instante: uma onda suave que anda pela volta. */
export function claroDaLampada(indice: number, quantas: number, tempoMs: number): number {
  const ondas = Math.max(1, Math.round(quantas / LAMPADAS_POR_ONDA))
  const volta = (indice * ondas) / quantas - tempoMs / CICLO_MS
  const onda = 0.5 + 0.5 * Math.cos(2 * Math.PI * volta)
  return ALFA_MINIMO + (1 - ALFA_MINIMO) * onda * onda
}

/**
 * O claro de uma lâmpada do giroflex: as pares num tempo, as ímpares na folga delas. Sem atraso por objeto: duas viaturas
 * paradas juntas batem no mesmo compasso, e a rua não vira um pisca-pisca.
 */
export function claroDoGiroflex(indice: number, tempoMs: number): number {
  const onda = 0.5 + 0.5 * Math.cos(2 * Math.PI * (tempoMs / GIROFLEX_MS + (indice % 2) / 2))
  return ALFA_MINIMO_DO_GIROFLEX + (1 - ALFA_MINIMO_DO_GIROFLEX) * onda * onda
}

function claroQueRespira(indice: number, tempoMs: number): number {
  const onda = 0.5 + 0.5 * Math.cos(2 * Math.PI * (tempoMs / RESPIRO_MS + indice * ATRASO_DO_RESPIRO))
  return ALFA_MINIMO_DO_RESPIRO + (1 - ALFA_MINIMO_DO_RESPIRO) * onda
}

/** O claro do ponto `indice` da linha do monitor: cheio onde a passada está, descendo no rastro até o mínimo da linha. */
export function claroDoPulso(indice: number, quantos: number, tempoMs: number): number {
  const atras = (((tempoMs / PASSADA_DO_PULSO_MS - indice / quantos) % 1) + 1) % 1
  const doRastro = atras > RASTRO_DO_PULSO ? 0 : (1 - atras / RASTRO_DO_PULSO) ** 1.5
  return ALFA_MINIMO_DO_PULSO + (1 - ALFA_MINIMO_DO_PULSO) * doRastro
}

/**
 * O claro de um ponto do radar: cheio logo depois que o ponteiro passa por ele, descendo até o mínimo antes da volta seguinte.
 * `anguloDoPonto` = onde o ponto está em volta do meio da tela, em radianos; `giro` = quantas voltas o ponteiro já deu.
 */
export function claroDoRadar(anguloDoPonto: number, giro: number): number {
  const atras = (((giro - anguloDoPonto / (2 * Math.PI)) % 1) + 1) % 1
  const doRastro = atras > RASTRO_DO_RADAR ? 0 : (1 - atras / RASTRO_DO_RADAR) ** 1.5
  return ALFA_MINIMO_DO_RADAR + (1 - ALFA_MINIMO_DO_RADAR) * doRastro
}

/**
 * O anel `i` do pingo quando a volta está em `volta` (de 0 a 1): `abre` = o tamanho dele, `claro` = quanto ele se vê. Ele nasce pequeno e
 * claro, abre depressa e vai parando, e some antes do pingo seguinte: a volta recomeça sem pulo.
 */
export function claroDoPingo(i: number, volta: number): { abre: number; claro: number } {
  const andou = (volta - i * ATRASO_DO_ANEL) / ANEL_DO_PINGO
  if (andou <= 0 || andou >= 1) return { abre: ANEL_NASCENDO, claro: 0 }
  return { abre: ANEL_NASCENDO + (1 - ANEL_NASCENDO) * (1 - (1 - andou) ** 2.2), claro: Math.min(1, andou / 0.06) * (1 - andou) ** 1.4 }
}

/** O claro da lâmpada `i` agora, de 0 a 1, antes da força do mestre. `fase` = o atraso do objeto, de 0 a 1. */
function claroDeAgora({ corre, pontos }: LampadasDoObjeto, i: number, tempoMs: number, fase: number, parada: boolean): number {
  const noAuge = pontos[i][3]?.claro ?? 1
  if (corre === 'fixa' || corre === 'gira') return noAuge
  if (corre === 'pulso') return i === 0 ? noAuge : noAuge * (parada ? ALFA_PARADO : claroDoPulso(i - 1, pontos.length - 1, tempoMs + fase * PASSADA_DO_PULSO_MS))
  if (corre === 'respira') return noAuge * (parada ? 1 : claroQueRespira(i, tempoMs + fase * RESPIRO_MS))
  if (parada) return noAuge * ALFA_PARADO
  return noAuge * (corre === 'alterna' ? claroDoGiroflex(i, tempoMs) : claroDaLampada(i, pontos.length, tempoMs + fase * CICLO_MS))
}

/** Onde a bolinha está, em casas: anda por igual entre os pontos da pista. */
export function lugarDaBola(pontos: LampadasDoObjeto['pontos'], tempoMs: number): { x: number; y: number } {
  const andado = (((tempoMs / VOLTA_DA_BOLA_MS) % 1) + 1) % 1
  const onde = andado * pontos.length
  const i = Math.floor(onde) % pontos.length
  const [ax, ay] = pontos[i]
  const [bx, by] = pontos[(i + 1) % pontos.length]
  const t = onde - Math.floor(onde)
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t }
}

type Parada = readonly [number, number]
/** O halo da lâmpada: miolo cheio e borda que some, branco, tingido em cada sprite. */
export const HALO_DA_LAMPADA: readonly Parada[] = [[0, 1], [0.26, 0.95], [0.42, 0.42], [1, 0]]
/** O clarão não tem miolo: some do meio para fora sem nenhum degrau. */
export const CLARAO: readonly Parada[] = [[0, 0.8], [0.35, 0.6], [0.7, 0.18], [1, 0]]
/** A pá do ventilador é uma peça, não uma luz: cheia quase até a beira. */
const PA: readonly Parada[] = [[0, 0.92], [0.66, 0.86], [0.88, 0.6], [1, 0]]

export function texturaRedonda(paradas: readonly Parada[]): Texture {
  const tela = document.createElement('canvas')
  tela.width = LADO_DA_TEXTURA
  tela.height = LADO_DA_TEXTURA
  const c = tela.getContext('2d')
  // Sem canvas (o teste no Node) a lâmpada sai quadrada: só o lugar e o claro dela interessam ali.
  if (c === null) return Texture.WHITE
  const meio = LADO_DA_TEXTURA / 2
  const luz = c.createRadialGradient(meio, meio, 0, meio, meio, meio)
  for (const [onde, alfa] of paradas) luz.addColorStop(onde, `rgba(255,255,255,${alfa})`)
  c.fillStyle = luz
  c.fillRect(0, 0, LADO_DA_TEXTURA, LADO_DA_TEXTURA)
  return Texture.from(tela, true)
}

/** O anel da goteira: uma onda fina, mais clara na crista, com a beira macia dos dois lados. */
function texturaDoAnel(): Texture {
  const tela = document.createElement('canvas')
  tela.width = LADO_DO_ANEL
  tela.height = LADO_DO_ANEL
  const c = tela.getContext('2d')
  if (c === null) return Texture.WHITE
  const meio = LADO_DO_ANEL / 2
  const onda = c.createRadialGradient(meio, meio, 0, meio, meio, meio)
  for (const [onde, alfa] of [[0, 0.1], [0.62, 0.06], [0.78, 0.9], [0.86, 0.95], [1, 0]] as const) onda.addColorStop(onde, `rgba(255,255,255,${alfa})`)
  c.fillStyle = onda
  c.fillRect(0, 0, LADO_DO_ANEL, LADO_DO_ANEL)
  return Texture.from(tela, true)
}

/** O ponteiro do radar apontado para a direita, com o rastro atrás dele: gira em volta do meio da textura. */
function texturaDoPonteiro(): Texture {
  const tela = document.createElement('canvas')
  tela.width = LADO_DO_PONTEIRO
  tela.height = LADO_DO_PONTEIRO
  const c = tela.getContext('2d')
  if (c === null) return Texture.WHITE
  const meio = LADO_DO_PONTEIRO / 2
  const fatia = ABERTURA_DO_RASTRO / FATIAS_DO_RASTRO
  for (let i = 0; i < FATIAS_DO_RASTRO; i += 1) {
    c.fillStyle = `rgba(255,255,255,${0.5 * (1 - i / FATIAS_DO_RASTRO) ** 1.8})`
    c.beginPath()
    c.moveTo(meio, meio)
    c.arc(meio, meio, meio - 1, -(i + 1) * fatia, -i * fatia)
    c.fill()
  }
  c.strokeStyle = 'rgba(255,255,255,0.95)'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(meio, meio)
  c.lineTo(LADO_DO_PONTEIRO - 2, meio)
  c.stroke()
  return Texture.from(tela, true)
}

/** A cor da letra pintada: branca, ou o tom claro da cor da peça em que o nome vai na cor dela. */
function corDaLetraPintada({ mobilia, mobiliaCor }: Pick<Prop, 'mobilia' | 'mobiliaCor'>): string {
  const cor = letreiroDoTipo(mobilia)?.naCorDaPeca === true ? normalizarCorDoMovel(mobiliaCor) : undefined
  if (cor === undefined) return LETRA_PINTADA.cor
  const canais = new Color(cor).toRgbArray()
  const [forte, fraco] = [Math.max(...canais), Math.min(...canais)]
  const luz = (forte + fraco) / 2
  /** O que cada canal ainda pode se afastar do meio com esta luz. */
  const folga = (l: number): number => 1 - Math.abs(2 * l - 1)
  const viva = forte === fraco ? 0 : Math.min(LETRA_NA_COR.vivaNoMaximo, ((forte - fraco) / folga(luz)) * LETRA_NA_COR.aviva)
  const vezes = forte === fraco ? 0 : (viva * folga(LETRA_NA_COR.luz)) / (forte - fraco)
  return new Color(canais.map((canal) => LETRA_NA_COR.luz + (canal - luz) * vezes)).toHex()
}

/** A letra da placa de rua, do letreiro luminoso e do visor do rádio, no meio do lugar dela. */
function criarLetraDeHoje(texto: string, estilo: LetreiroDoTipo['estilo'], acesa: boolean, cor: string): Text {
  const daCaixa = { fill: acesa ? LETRA_DA_CAIXA.acesa : LETRA_DA_CAIXA.apagada, ...(acesa ? { dropShadow: { color: LETRA_DA_CAIXA.clarao, alpha: 0.9, blur: 14, distance: 0, angle: 0 } } : {}) }
  const doVisor = { fill: acesa ? LETRA_DO_VISOR.acesa : LETRA_DO_VISOR.apagada, ...(acesa ? { dropShadow: { color: LETRA_DO_VISOR.clarao, alpha: 0.9, blur: 12, distance: 0, angle: 0 } } : {}) }
  const pintada = { fill: cor, stroke: { color: LETRA_PINTADA.contorno, width: LETRA_PINTADA.fio, join: 'round' as const } }
  const doEstilo = { caixa: daCaixa, visor: doVisor, pintada }[estilo]
  const letra = new Text({
    text: texto,
    style: { fontFamily: FONTE_DO_LETREIRO, fontSize: LETRA_PX, fontWeight: '700', letterSpacing: 2, lineHeight: LETRA_PX, align: 'center', padding: 16, ...doEstilo },
  })
  letra.anchor.set(0.5)
  return letra
}

function criarLetra(texto: string, acesa: boolean): Text {
  const tons = acesa ? LETRA_ACESA : LETRA_APAGADA
  const letra = new Text({
    text: texto,
    style: {
      fontFamily: FONTE_DO_LETREIRO,
      fontSize: LETRA_PX,
      fontWeight: '700',
      letterSpacing: 5,
      fill: tons.cor,
      stroke: { color: tons.tubo, width: 9, join: 'round' },
      padding: 26,
      ...(acesa ? { dropShadow: { color: tons.tubo, alpha: 0.95, blur: 20, distance: 0, angle: 0 } } : {}),
    },
  })
  letra.anchor.set(0.5)
  return letra
}

/** Leva o que gira até `agora`, na velocidade em que ele vinha. Parado, não anda, e a conta recomeça de onde ele está. */
function girarAte(luz: LuzNoPalco, agora: number, parada: boolean): void {
  if (!daVolta(luz.lampadas)) return
  const andou = parada || luz.presa || luz.giradoAte === null ? 0 : (Math.max(0, agora - luz.giradoAte) * luz.forca) / voltaDe(luz.lampadas)
  luz.girado = (luz.girado + andou) % 1
  luz.giradoAte = parada || luz.presa ? null : agora
}

/** A pá, o ponteiro do radar e o pingo andam pela volta que o nó guarda: mudar a velocidade não os faz pular. */
const daVolta = (lampadas: LampadasDoObjeto | null): boolean => lampadas?.corre === 'gira' || lampadas?.corre === 'radar' || lampadas?.corre === 'pinga'

const voltaDe = (lampadas: LampadasDoObjeto | null): number => lampadas?.voltaMs ?? VOLTA_DO_VENTILADOR_MS

/** Tem o que mover a cada quadro? A tela acesa e a bolinha presa não seguram o relógio. */
const luzAnda = (luz: LuzNoPalco): boolean => luz.sprites.length > 0 && !luz.presa && luz.lampadas?.corre !== 'fixa'

export function criarLuzesQueAndam(faseDe: (id: string) => number): LuzesQueAndam {
  const luzes = new Map<string, LuzNoPalco>()
  let halo: Texture | null = null
  let clarao: Texture | null = null
  let pa: Texture | null = null
  let ponteiro: Texture | null = null
  let anel: Texture | null = null

  function remover(id: string): void {
    const luz = luzes.get(id)
    if (luz === undefined) return
    luzes.delete(id)
    if (!luz.no.destroyed) luz.no.destroy({ children: true })
  }

  function acender(luz: LuzNoPalco, tempoMs: number, parada: boolean): void {
    const { lampadas, sprites } = luz
    if (lampadas === null || sprites.length === 0) return
    if (lampadas.corre === 'bola') {
      const { x, y } = lugarDaBola(lampadas.pontos, parada || luz.presa ? 0 : tempoMs + luz.fase * VOLTA_DA_BOLA_MS)
      sprites[0].position.set(x * luz.escalaX, y * luz.escalaY)
      return
    }
    if (lampadas.corre === 'gira') {
      girarAte(luz, tempoMs, parada)
      sprites.forEach((sprite, i) => {
        sprite.alpha = claroDeAgora(lampadas, i, tempoMs, luz.fase, parada)
        sprite.rotation = 2 * Math.PI * (luz.girado + i / sprites.length)
      })
      return
    }
    if (lampadas.corre === 'pinga') {
      girarAte(luz, tempoMs, parada)
      const casa = Math.min(luz.escalaX, luz.escalaY)
      sprites.forEach((sprite, i) => {
        const { abre, claro } = claroDoPingo(i, parada ? ANEL_PARADO : luz.girado)
        sprite.alpha = claro
        sprite.setSize(2 * lampadas.pontos[i][2] * abre * casa)
      })
      return
    }
    if (lampadas.corre === 'radar') {
      girarAte(luz, tempoMs, parada)
      const [cx, cy] = lampadas.pontos[0]
      sprites.forEach((sprite, i) => {
        const [x, y, , jeito] = lampadas.pontos[i]
        const noAuge = jeito?.claro ?? 1
        if (i === 0) {
          sprite.alpha = noAuge
          sprite.rotation = 2 * Math.PI * luz.girado
        } else sprite.alpha = noAuge * (parada ? ALFA_PARADO : claroDoRadar(Math.atan2(y - cy, x - cx), luz.girado))
      })
      return
    }
    const passo = Math.floor(tempoMs / PASSO_DA_LUZ_MS)
    if (!parada && passo === luz.desenhado) return
    luz.desenhado = parada ? -1 : passo
    sprites.forEach((sprite, i) => {
      sprite.alpha = claroDeAgora(lampadas, i, tempoMs, luz.fase, parada)
    })
  }

  /** Monta as lâmpadas e a letra deste estado do objeto. */
  function montar(luz: LuzNoPalco, lampadas: LampadasDoObjeto | null, escrito: string, acesa: boolean, cor: string, estilo: LetreiroDoTipo['estilo'] | undefined): void {
    for (const sprite of luz.sprites) sprite.destroy()
    luz.sprites.length = 0
    luz.letra?.destroy()
    luz.letra = null
    luz.lampadas = lampadas
    luz.desenhado = -1
    if (lampadas !== null) {
      halo ??= texturaRedonda(HALO_DA_LAMPADA)
      const gira = lampadas.corre === 'gira'
      if (gira) pa ??= texturaRedonda(PA)
      else if (lampadas.corre === 'radar') ponteiro ??= texturaDoPonteiro()
      else if (lampadas.corre === 'pinga') anel ??= texturaDoAnel()
      else if (lampadas.pontos.some(([, , , jeito]) => jeito?.clarao !== undefined)) clarao ??= texturaRedonda(CLARAO)
      const larga = gira ? pa : lampadas.corre === 'radar' ? ponteiro : clarao
      const pontos = lampadas.corre === 'bola' ? lampadas.pontos.slice(0, 1) : lampadas.pontos
      for (const [, , , jeito] of pontos) {
        const daLampada = jeito?.clarao === undefined || larga === null ? halo : larga
        const sprite = new Sprite({ texture: lampadas.corre === 'pinga' && anel !== null ? anel : daLampada, anchor: gira ? { x: -VAO_DO_MIOLO, y: 0.5 } : 0.5, tint: jeito?.cor ?? lampadas.cor })
        luz.sprites.push(sprite)
        luz.luzes.addChild(sprite)
      }
    }
    if (escrito === '') return
    luz.letra = estilo === undefined || luz.lugar === null ? criarLetra(escrito, acesa) : criarLetraDeHoje(escrito, estilo, lampadas !== null, cor)
    luz.no.addChild(luz.letra)
  }

  /**
   * `sobe` = a peça está em 3/4: a lâmpada vai para o alto dela. A arte é pintada no quarto de volta mais perto (`pintado`, em
   * graus), com o alto para cima na tela, e gira inteira pelo resto: a lâmpada faz igual.
   */
  function posicionar(luz: LuzNoPalco, pintado: number, sobe: boolean): void {
    const { escalaX, escalaY, lampadas, letra, lugar } = luz
    const casa = Math.min(escalaX, escalaY)
    const [vezesX, vezesY] = lampadas?.estica === true ? [luz.esticouX, luz.esticouY] : [1, 1]
    luz.sprites.forEach((sprite, i) => {
      if (lampadas === null) return
      const [x, y, raio, jeito] = lampadas.pontos[i]
      sprite.position.copyFrom(lugarNaPeca([x * vezesX, y * vezesY, sobe ? (jeito?.alto ?? 0) : 0], escalaX, escalaY, pintado))
      if (jeito?.clarao !== undefined) sprite.setSize(2 * raio * jeito.clarao * casa * vezesX, 2 * raio * casa * vezesY)
      else sprite.setSize(2 * raio * (lampadas.corre === 'bola' ? HALO_DA_BOLA : HALO) * casa)
    })
    if (letra === null) return
    letra.scale.set(1)
    // O texto comprido encolhe inteiro para caber na placa; o curto para na altura dela.
    const { largura, altura } = lugar ?? PLACA
    letra.scale.set(Math.min((largura * escalaX) / letra.width, (altura * escalaY) / letra.height))
    if (lugar === null) return
    letra.position.copyFrom(lugarNaPeca([lugar.x, lugar.y, sobe ? lugar.alto : 0], escalaX, escalaY, pintado))
    letra.rotation = lugar.giro
  }

  return {
    colocar(prop, tempoMs, parada, sobe = false) {
      const { mobilia: tipo } = prop
      const { texto, forca, ligado } = luminosoEmVigor(prop)
      const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
      const acesa = versaoAcesa(tipo, versao)
      const daFicha = acesa ? lampadasDoTipo(tipo, versao) : null
      // A peça que gira é do desenho: quem a move é `pecasQueMexem.ts`, e aqui não há lâmpada dela.
      const doTipo = daFicha?.corre === 'peca' ? null : daFicha
      const presa = !ligado && (doTipo?.corre === 'bola' || doTipo?.corre === 'gira')
      const lampadas = ligado || presa ? doTipo : null
      const temTamanho = prop.width > 0 && prop.height > 0 && Number.isFinite(prop.x) && Number.isFinite(prop.y)
      if (tipo === undefined || !temTamanho || (lampadas === null && (texto ?? '') === '')) {
        remover(prop.id)
        return null
      }
      let luz = luzes.get(prop.id)
      if (luz !== undefined && luz.no.destroyed) {
        luzes.delete(prop.id)
        luz = undefined
      }
      if (luz === undefined) {
        const no = new Container({ label: 'luzesQueAndam' })
        const camada = new Container()
        no.addChild(camada)
        no.eventMode = 'none'
        luz = { no, luzes: camada, sprites: [], letra: null, lugar: null, chave: '', lampadas: null, escalaX: 1, escalaY: 1, esticouX: 1, esticouY: 1, fase: faseDe(prop.id), desenhado: -1, forca, presa, girado: 0, giradoAte: null }
        // O ângulo de partida sai do relógio: dois montados na mesma hora saem iguais, e cada um tem o seu atraso.
        luz.girado = luz.fase + (parada || presa ? 0 : ((tempoMs * forca) / voltaDe(lampadas)) % 1)
        luzes.set(prop.id, luz)
      }
      // Até aqui ele veio na velocidade de antes: a nova vale do ângulo em que ele está.
      girarAte(luz, tempoMs, parada)
      const deFabrica = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
      luz.escalaX = prop.width / deFabrica.width
      luz.escalaY = prop.height / deFabrica.height
      // O móvel de imagem estica; o de código cresce por igual dentro da pegada, e a lâmpada vai com ele. O que sobra da pegada só
      // interessa a quem a enche (`estica`).
      if (!ehMovelDasSalas(tipo)) {
        const casa = Math.min(luz.escalaX, luz.escalaY)
        luz.esticouX = luz.escalaX / casa
        luz.esticouY = luz.escalaY / casa
        luz.escalaX = luz.escalaY = casa
      }
      const lugar = lugarDoLetreiro(tipo, versao)
      luz.lugar = lugar === undefined ? null : lugarEsticado(lugar, ((luz.esticouX - 1) * deFabrica.width) / 2, ((luz.esticouY - 1) * deFabrica.height) / 2)
      const escrito = luz.lugar === null ? (texto ?? '') : quebrarEmLinhas(texto ?? '', luz.lugar.largura / luz.lugar.altura)
      const cor = corDaLetraPintada(prop)
      const chave = [tipo, versao, acesa, lampadas === null, cor, escrito].join('|')
      if (luz.chave !== chave) {
        montar(luz, lampadas, escrito, acesa, cor, letreiroDoTipo(tipo)?.estilo)
        luz.chave = chave
      }
      // A cor que o mestre deu à luz da peça (`Prop.luz`) é também a do brilho em cima dela. O que gira é coisa, e não luz.
      if (lampadas !== null && lampadas.corre !== 'bola' && !daVolta(lampadas)) {
        luz.sprites.forEach((sprite, i) => {
          sprite.tint = prop.luz?.cor ?? lampadas.pontos[i][3]?.cor ?? lampadas.cor
        })
      }
      luz.no.position.set(prop.x, prop.y)
      luz.no.rotation = rotationToRadians(prop.rotation ?? 0)
      // A bolinha da roleta e a pá do ventilador são coisas, não luzes: a força é só das lâmpadas (e a velocidade das pás, do radar e do pingo).
      luz.luzes.alpha = lampadas?.corre === 'bola' || daVolta(lampadas) ? 1 : forcaQueSeVe(forca)
      luz.forca = forca
      posicionar(luz, giroDaImagem(prop), sobe)
      luz.desenhado = -1
      luz.presa = presa
      acender(luz, tempoMs, parada)
      return luz.no
    },
    remover,
    podar(presentes) {
      for (const id of [...luzes.keys()]) if (!presentes.has(id)) remover(id)
    },
    passo(tempoMs) {
      let anda = false
      for (const [id, luz] of luzes) {
        if (luz.no.destroyed) {
          luzes.delete(id)
          continue
        }
        if (!luzAnda(luz)) continue
        anda = true
        acender(luz, tempoMs, false)
      }
      return anda
    },
    parar() {
      for (const luz of luzes.values()) if (!luz.no.destroyed) acender(luz, 0, true)
    },
    anda() {
      for (const luz of luzes.values()) if (luzAnda(luz)) return true
      return false
    },
    quantas: () => luzes.size,
    destruir() {
      for (const id of [...luzes.keys()]) remover(id)
      for (const textura of [halo, clarao, pa, ponteiro, anel]) if (textura !== null && textura !== Texture.WHITE) textura.destroy(true)
      halo = null
      clarao = null
      pa = null
      ponteiro = null
      anel = null
    },
  }
}
