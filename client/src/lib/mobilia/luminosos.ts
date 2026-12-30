/**
 * AS LUZES QUE ANDAM E O LETREIRO (26/12/2026, o Cassino): o caça-níquel jogando, a roda girando, o painel sorteando e o
 * letreiro de néon têm lâmpadas pequenas no desenho. O lugar delas vem do estúdio, e quem as acende é
 * `pixi/luzesQueAndam.ts`, no relógio das peças animadas, igual para o mestre e o jogador. Desde 28/12/2026 as peças modernas
 * (o giroflex, a tela, a luzinha) usam o mesmo caminho, com o lugar das lâmpadas em `luzesDosModernos.ts`, e a placa de rua e o
 * letreiro luminoso, com o lugar da letra em `letreiros.ts`.
 *
 * `Prop.luminoso` guarda só o que o mestre mudou: o texto do letreiro, a força e o desligado. Ausente = como nasce. Pura.
 */
import type { LuminosoDoObjeto, Prop, TipoMobilia } from '../../types/mapa/objetos'
import { grafemas, PONTOS_POR_CARACTERE_MAX } from '../camadas/arquivo'
import { ehMovelDasSalas, MOVEIS_DAS_SALAS } from './doMovelDeImagem/todos'
import { letreiroDoTipo } from './letreiros'
import { LUZES_DOS_MODERNOS, LUZES_DOS_MOVEIS_DE_IMAGEM } from './luzesDosModernos'
import { versaoEmVigor } from './versoes'

/** O que uma lâmpada tem de diferente das outras da peça. */
export interface JeitoDaLampada {
  /** Outra cor que não a da peça (o azul do giroflex). */
  readonly cor?: string
  /** A altura dela, em casas: é quanto sobe na tela na vista 3/4. */
  readonly alto?: number
  /** O claro no auge, de 0 a 1. Ausente = 1. */
  readonly claro?: number
  /** É um clarão sem miolo, em volta da tela ou no chão, tantas vezes mais largo que alto. O raio é a meia altura dele. */
  readonly clarao?: number
}

/** `[x, y, raio]` em casas a partir do meio do objeto, y para baixo, no tamanho de fábrica. */
export type PontoDeLuz = readonly [number, number, number, JeitoDaLampada?]

export interface LampadasDoObjeto {
  /** Como o liga e desliga da ficha a chama. Ausente = "Luzes andando". */
  readonly nome?: string
  readonly cor: string
  /**
   * `volta`: um claro passeia de lâmpada em lâmpada. `bola`: um ponto só corre a volta (a bolinha da roleta). `alterna`: as pares
   * num tempo, as ímpares no outro (o giroflex). `respira`: cada uma sobe e desce devagar. `fixa`: acesa e parada. `pulso`: o 1º
   * ponto é o brilho parado da tela, os outros são a linha, sempre à vista, e um claro corre por eles, na ordem (o monitor cardíaco).
   * `radar` (29/12/2026): o 1º ponto é o ponteiro, que dá a volta no meio da tela; os outros são enfeite fixo do desenho, iguais para todos, e
   * cada um acende quando o ponteiro passa; a força é a velocidade. `peca`: quem gira é uma peça do desenho (`pixi/pecasQueMexem.ts`), sem
   * lâmpada nenhuma, e daqui saem só o liga e desliga e a velocidade dela.
   * `pinga` (29/12/2026): cada ponto é um anel que abre e some na água, o 2º logo atrás do 1º, uma vez por volta; a força é a velocidade.
   * `gira`: cada ponto é uma pá presa pela ponta no meio `x, y`, todas dando a volta juntas (o ventilador, a centrífuga, a betoneira); a força é a velocidade.
   */
  readonly corre: 'volta' | 'bola' | 'alterna' | 'respira' | 'fixa' | 'pulso' | 'gira' | 'radar' | 'peca' | 'pinga'
  /** O que a força muda, quando não é o claro. Ausente = "Força das luzes". */
  readonly rotuloDaForca?: string
  /** Do `gira`, do `radar` e do `pinga`: quanto leva uma volta na velocidade cheia, em ms. Ausente = a do ventilador. */
  readonly voltaMs?: number
  readonly pontos: readonly PontoDeLuz[]
  /** O desenho enche a pegada esticada (o letreiro, o freezer), e a luz vai de ponta a ponta com ele. Ausente = cresce por igual. */
  readonly estica?: true
  /** A versão já estava em mapa salvo antes de ter luz: ela nasce desligada, o mapa abre como era, e o mestre a liga na ficha. */
  readonly nasceDesligada?: true
}

export const FORCA_DAS_LUZES = { minima: 0.1, maxima: 1, padrao: 0.8 } as const
/** Letras que a pessoa vê, no letreiro de néon: a família de emoji é uma só. O teto da placa e do letreiro de hoje está na tabela deles. */
const LETRAS_DO_NEON = 24
const letrasDoLetreiro = (tipo: string | undefined): number => letreiroDoTipo(tipo)?.letras ?? LETRAS_DO_NEON

/** O teto do campo, que o navegador conta em meias letras: larga para emojis de várias peças. Quem corta é `limparTexto`. */
export const tetoDoCampoDoLetreiro = (tipo: string | undefined): number => letrasDoLetreiro(tipo) * PONTOS_POR_CARACTERE_MAX * 2

const EMOJI = /\p{Extended_Pictographic}/u
const INVISIVEIS = /[\p{Cc}\p{Cf}]+/gu

/** As versões em que as lâmpadas andam; as outras (parada, apagado) ficam escuras. */
const VERSOES_ACESAS: ReadonlySet<string> = new Set(['jogando', 'girando', 'aceso'])

/** As lâmpadas do tipo. A peça moderna tem uma lista por versão (sem versão gravada vale a 1ª); a do Cassino, uma só. */
export function lampadasDoTipo(tipo: TipoMobilia | undefined, versao?: string): LampadasDoObjeto | null {
  if (ehMovelDasSalas(tipo)) return MOVEIS_DAS_SALAS[tipo].lampadas ?? LUZES_DOS_MOVEIS_DE_IMAGEM[tipo] ?? null
  const emVigor = versaoEmVigor(tipo, versao)
  return tipo === undefined || emVigor === undefined ? null : (LUZES_DOS_MODERNOS[tipo]?.[emVigor] ?? null)
}

/** O texto de fábrica do letreiro; `null` = o tipo não tem letreiro. */
export function textoDeFabrica(tipo: string | undefined): string | null {
  return (ehMovelDasSalas(tipo) ? MOVEIS_DAS_SALAS[tipo].texto : letreiroDoTipo(tipo)?.deFabrica) ?? null
}

/** Os desenhos que andam: neles a força da ficha é a velocidade, e o claro da peça não muda com ela. */
const ANDAM: ReadonlySet<LampadasDoObjeto['corre']> = new Set(['radar', 'gira', 'pinga', 'peca'])

/** A força da ficha é a velocidade do desenho (o ponteiro do radar, as pás), e não o quanto ele clareia? */
export function forcaEVelocidade(tipo: TipoMobilia | undefined, versao: string | undefined): boolean {
  const lampadas = lampadasDoTipo(tipo, versao)
  return lampadas !== null && ANDAM.has(lampadas.corre)
}

/** O tipo tem luz ou letreiro em alguma versão. */
export function ehLuminoso(tipo: TipoMobilia | undefined): boolean {
  return tipo !== undefined && (LUZES_DOS_MODERNOS[tipo] !== undefined || lampadasDoTipo(tipo) !== null || textoDeFabrica(tipo) !== null)
}

/** A versão gravada acende as lâmpadas? Sem versão gravada vale a 1ª da tabela. */
export function versaoAcesa(tipo: TipoMobilia | undefined, versao: string | undefined): boolean {
  if (!ehMovelDasSalas(tipo) || LUZES_DOS_MOVEIS_DE_IMAGEM[tipo] !== undefined) return lampadasDoTipo(tipo, versao) !== null
  const emVigor = versao ?? MOVEIS_DAS_SALAS[tipo].versoes?.[0].id
  return emVigor !== undefined && VERSOES_ACESAS.has(emVigor)
}

/** Daqui para cima a luz tem a força que o mestre pôs; daqui para baixo ela desce mais devagar, até o mínimo que ainda se vê. */
const FORCA_FIEL_DESDE = 0.5
const FORCA_MINIMA_A_VISTA = 0.3

/**
 * D33 (29/12/2026): a força como o olho a vê. Em 10% a luminária parecia apagada: no chão claro, um décimo do brilho some.
 * Só o brilho e a luz do mapa passam por aqui; o número gravado, o alcance e a velocidade do que gira são os de sempre.
 */
export function forcaQueSeVe(forca: number): number {
  if (forca >= FORCA_FIEL_DESDE) return forca
  const daqui = (forca - FORCA_DAS_LUZES.minima) / (FORCA_FIEL_DESDE - FORCA_DAS_LUZES.minima)
  return FORCA_MINIMA_A_VISTA + Math.max(0, daqui) * (FORCA_FIEL_DESDE - FORCA_MINIMA_A_VISTA)
}

function limitarForca(valor: unknown): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  const forca = Math.round(Math.min(FORCA_DAS_LUZES.maxima, Math.max(FORCA_DAS_LUZES.minima, valor)) * 100) / 100
  return forca === FORCA_DAS_LUZES.padrao ? undefined : forca
}

/**
 * O texto do mestre em uma linha só, sem caractere invisível e no teto; igual ao de fábrica não se grava. Letra a letra como
 * se vê: o invisível que cola as peças de um emoji fica, e a letra com acento sem fim sai inteira.
 */
function limparTexto(tipo: TipoMobilia | undefined, valor: unknown): string | undefined {
  const deFabrica = textoDeFabrica(tipo)
  if (deFabrica === null || typeof valor !== 'string') return undefined
  const texto = grafemas(valor)
    .filter((letra) => Array.from(letra).length <= PONTOS_POR_CARACTERE_MAX)
    .map((letra) => (EMOJI.test(letra) ? letra : letra.replace(INVISIVEIS, ' ')))
    .slice(0, letrasDoLetreiro(tipo))
    .join('')
  // Só espaços é nada escrito: a placa que nasce lisa volta a ser lisa.
  return texto === deFabrica || (deFabrica === '' && texto.trim() === '') ? undefined : texto
}

/**
 * O interruptor. O `false` só se grava no tipo em que alguma versão nasce desligada: é a escolha do mestre de acendê-la, e ela
 * fica enquanto a versão muda (o celular que toca, apaga e toca de novo).
 */
function lerDesligado(tipo: TipoMobilia | undefined, valor: unknown): boolean | undefined {
  if (valor === true) return true
  if (valor !== false || tipo === undefined) return undefined
  const doTipo = [...Object.values(LUZES_DOS_MODERNOS[tipo] ?? {}), LUZES_DOS_MOVEIS_DE_IMAGEM[tipo]]
  return doTipo.some((lampadas) => lampadas?.nasceDesligada === true) ? false : undefined
}

/** O que vale do campo lido do disco, da rede ou do painel; nada diferente de como nasce = `undefined`. */
export function lerLuminoso(tipo: TipoMobilia | undefined, valor: unknown): LuminosoDoObjeto | undefined {
  if (!ehLuminoso(tipo) || typeof valor !== 'object' || valor === null) return undefined
  const texto = 'texto' in valor ? limparTexto(tipo, valor.texto) : undefined
  const forca = 'forca' in valor ? limitarForca(valor.forca) : undefined
  const desligado = 'desligado' in valor ? lerDesligado(tipo, valor.desligado) : undefined
  if (texto === undefined && forca === undefined && desligado === undefined) return undefined
  return { ...(texto === undefined ? {} : { texto }), ...(forca === undefined ? {} : { forca }), ...(desligado === undefined ? {} : { desligado }) }
}

export function mesmoLuminoso(a: LuminosoDoObjeto | undefined, b: LuminosoDoObjeto | undefined): boolean {
  return a?.texto === b?.texto && a?.forca === b?.forca && a?.desligado === b?.desligado
}

/** O objeto com o campo lido (ou sem ele). Nada a mudar: o mesmo objeto. */
export function comLuminoso(prop: Prop, valor: unknown): Prop {
  const luminoso = lerLuminoso(prop.mobilia, valor)
  if (luminoso === undefined) {
    if (!('luminoso' in prop)) return prop
    const { luminoso: _luminoso, ...sem } = prop
    return sem
  }
  return prop.luminoso !== undefined && mesmoLuminoso(prop.luminoso, luminoso) && Object.keys(prop.luminoso).length === Object.keys(luminoso).length ? prop : { ...prop, luminoso }
}

export interface LuminosoEmVigor {
  readonly texto: string | null
  readonly forca: number
  readonly ligado: boolean
}

/** O que vale agora no objeto. */
export function luminosoEmVigor({ mobilia, mobiliaVersao, luminoso }: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'luminoso'>): LuminosoEmVigor {
  const desligado = luminoso?.desligado ?? lampadasDoTipo(mobilia, mobiliaVersao)?.nasceDesligada === true
  return { texto: luminoso?.texto ?? textoDeFabrica(mobilia), forca: luminoso?.forca ?? FORCA_DAS_LUZES.padrao, ligado: !desligado }
}
