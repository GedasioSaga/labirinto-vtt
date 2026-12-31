/**
 * AS LUZES DA CIDADE (P58): as janelas acesas, as lanternas da rua, do cais e do portão, e o farolete. Saem só do que se desenha: na tela da
 * jogadora acende o que ela já conhece, e nada conta o resto. Tudo em casas da grade da cidade. Pura.
 */
import type { BlocoDoQuintal, CasaVista } from '../../types/mapa/cidade'
import { lerBlocoDoQuintal } from './blocoDoQuintal'
import { comprimento, curto, medirLinha, sorte, type Ponto } from './contas'
import { cantosDoLugar } from './modelos'

export interface LuzDaCidade {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Em `0xrrggbb`. */
  readonly cor: number
  /** De 0 a 1, antes da força que o mestre escolheu. */
  readonly forca: number
}

interface Tracado {
  readonly linha: readonly Ponto[]
  readonly largura: number
}

/** O pedaço de `CidadeParaDesenhar` que tem luz. */
export interface CenaDasLuzes {
  readonly casas: readonly CasaVista['c'][]
  readonly quintal: readonly BlocoDoQuintal[]
  /** `pintada` ausente = um Caminho comum: a cidade não põe lanterna nele. */
  readonly ruas: readonly (Tracado & { readonly pintada?: unknown })[]
  /** `lanternas` = o lugar delas já veio pronto. */
  readonly obras?: readonly (Tracado & { readonly tipo: string; readonly lanternas?: readonly Ponto[] })[]
}

export interface LugarDoPortao {
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly vao: number
}

const [JANELA, LANTERNA, FAROL] = [0xffbe68, 0xffb25c, 0xffe2a8]
/** Nem toda casa está acordada: a cidade inteira acesa parece enfeite. */
const CASAS_ACORDADAS = 0.62
/** Uma lanterna a cada tantas casas da grade. */
const [NA_RUA, NO_CAIS] = [13, 9]
/** No beco não cabe um poste. */
const MENOR_RUA_COM_LANTERNA = 2
const COM_LANTERNA: ReadonlySet<string> = new Set(['cais', 'pier', 'casas', 'pedra', 'torres'])
/** O que acaba na água tem sempre uma na ponta, a esta distância dela; a de antes dela só fica se estiver longe. */
const ACABAM_NA_AGUA: ReadonlySet<string> = new Set(['cais', 'pier'])
const [NA_PONTA, LONGE_DA_PONTA] = [0.7, 4]
const RAIO_DO_FAROLETE = 7

/** À tarde as luzes da cidade já valem quatro quintos da noite: é a hora em que ela acende. */
const ACENDE_CEDO = 2.7

/** Quanto as luzes acendem, de 0 a 1: `luzes` é o que o mestre escolheu, e `fatorDaLuz`, quanto a hora deixa uma luz aparecer. */
export const forcaDasLuzes = (luzes: number | undefined, fatorDaLuz: number): number => Math.min(1, Math.max(0, luzes ?? 0)) * Math.min(1, Math.max(0, fatorDaLuz) * ACENDE_CEDO)

export const luz = (x: number, y: number, raio: number, cor: number, forca: number): LuzDaCidade => ({ x: curto(x), y: curto(y), raio, cor, forca })

/** AS RUAS ACESAS (P66): um fio de luz no meio da rua, um ponto a cada tantas casas. */
const [CADA_PONTO, FOGO, FOGO_NA_AGUA] = [3.4, 0xff7014, 0xff580e]
/** A cada tantos pontos um se repete na água, se ela estiver a até isto da rua. */
const [CADA_REFLEXO, ATE_A_AGUA, RAIO_DO_REFLEXO] = [3, [3, 6, 10, 14], 3.2]

/** O que não mudou volta no mesmo objeto, e a luz dele também: mexer numa ilha não refaz as da cidade toda. */
export function guardando<T extends object>(conta: (de: T) => readonly LuzDaCidade[]): (de: T) => readonly LuzDaCidade[] {
  const guardadas = new WeakMap<T, readonly LuzDaCidade[]>()
  return (de) => {
    const antes = guardadas.get(de)
    if (antes !== undefined) return antes
    const novas = conta(de)
    guardadas.set(de, novas)
    return novas
  }
}

/** A janela fica na parede da frente. O clarão pega o degrau e a rua. */
const janelaDaCasa = guardando(([x, y, giro, modelo]: CasaVista['c']) => {
  const cantos = cantosDoLugar({ x, y, giro, modelo })
  const semente = [Math.round(cantos[0][0] * 4), Math.round(cantos[0][1] * 4)]
  const h = sorte(43, ...semente)
  if (h > CASAS_ACORDADAS) return []
  const [de, ate] = [cantos[2], cantos[3]]
  const f = 0.25 + sorte(44, ...semente) * 0.5
  const l = comprimento(ate[0] - de[0], ate[1] - de[1]) || 1
  return [luz(de[0] + (ate[0] - de[0]) * f + ((de[1] - ate[1]) / l) * 0.35, de[1] + (ate[1] - de[1]) * f + ((ate[0] - de[0]) / l) * 0.35, 2.6 + h * 1.6, JANELA, 0.85)]
})

/** Uma lanterna de cada lado, alternando. A primeira não fica no mesmo lugar em toda rua. */
function aoLongo(linha: readonly Ponto[], cada: number, fora: number, comPonta = false): Ponto[] {
  if (linha.length < 2) return []
  const { total, em } = medirLinha(linha)
  const lugares: Ponto[] = []
  const por = (s: number): void => {
    const [a, [x, y], b] = [em(Math.max(0, s - 0.5)), em(s), em(Math.min(total, s + 0.5))]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const lado = lugares.length % 2 === 1 ? fora : -fora
    lugares.push([x - ((b[1] - a[1]) / l) * lado, y + ((b[0] - a[0]) / l) * lado])
  }
  const salto = sorte(45, Math.round(linha[0][0] * 4), Math.round(linha[0][1] * 4)) * cada * 0.6
  for (let s = cada * 0.4 + salto; s < total - (comPonta ? LONGE_DA_PONTA : 1); s += cada) por(s)
  if (comPonta) por(Math.max(total / 2, total - NA_PONTA))
  return lugares
}

const lanterna = ([x, y]: Ponto, raio: number): LuzDaCidade => luz(x, y, raio, LANTERNA, 1)

/** Onde ficam as lanternas de um pedaço de cais, píer ou ponte, em casas. O recorte da jogadora parte da mesma conta, pela linha inteira. */
export const lugaresDasLanternas = (tipo: string, linha: readonly Ponto[], largura: number): readonly Ponto[] =>
  COM_LANTERNA.has(tipo) ? aoLongo(linha, NO_CAIS, Math.min(2, largura / 2 - 0.35), ACABAM_NA_AGUA.has(tipo)) : []

const lanternasDaRua = guardando(({ linha, largura, pintada }: CenaDasLuzes['ruas'][number]) => (pintada === undefined || largura < MENOR_RUA_COM_LANTERNA ? [] : aoLongo(linha, NA_RUA, largura / 2 - 0.2).map((p) => lanterna(p, 4.6))))
const lanternasDaObra = guardando(({ tipo, linha, largura, lanternas }: NonNullable<CenaDasLuzes['obras']>[number]) => (lanternas ?? lugaresDasLanternas(tipo, linha, largura)).map((p) => lanterna(p, 4.4)))
const faroletesDoBloco = guardando((bloco: BlocoDoQuintal) => lerBlocoDoQuintal(bloco).flatMap((p) => (p.tipo === 'objeto' && p.peca === 'farolete' ? [luz(p.x, p.y, RAIO_DO_FAROLETE * p.tam, FAROL, 1)] : [])))
/** Uma de cada lado da passagem. */
const lanternasDoPortao = guardando(({ x, y, giro, vao }: LugarDoPortao) => [-1, 1].map((lado) => luz(x + Math.cos(giro) * (vao / 2 + 0.6) * lado, y + Math.sin(giro) * (vao / 2 + 0.6) * lado, 4.4, LANTERNA, 1)))

const forcaDaRua = (largura: number, terra: boolean): number => 0.95 * (largura > 4 ? 1.25 : largura < 2 ? 0.6 : 1) * (terra ? 0.5 : 1)

/** As luzes das ruas da cidade e o reflexo delas na água. `naAgua` = há água neste ponto. */
export function luzesDasRuas({ ruas }: Pick<CenaDasLuzes, 'ruas'>, naAgua: ((x: number, y: number) => boolean) | null): readonly LuzDaCidade[] {
  return ruas.flatMap(({ linha, largura, pintada }) => {
    if (pintada === undefined || linha.length < 2) return []
    const { total, em } = medirLinha(linha)
    const [forca, raio] = [forcaDaRua(largura, pintada === 'terra-batida'), 3.3 + largura * 0.6]
    const pontos: LuzDaCidade[] = []
    for (let k = 0, s = CADA_PONTO / 2; s < total; k += 1, s += CADA_PONTO) {
      const [x, y] = em(s)
      pontos.push(luz(x, y, raio, FOGO, Math.min(1, forca)))
      if (naAgua === null || k % CADA_REFLEXO !== 0) continue
      const [ax, ay] = em(Math.min(total, s + 0.5))
      const l = comprimento(ax - x, ay - y) || 1
      for (const lado of [-1, 1]) {
        const [nx, ny] = [(-(ay - y) / l) * lado, ((ax - x) / l) * lado]
        const d = ATE_A_AGUA.find((ate) => naAgua(x + nx * ate, y + ny * ate))
        if (d !== undefined) pontos.push(luz(x + nx * (d + 1.6), y + ny * (d + 1.6), RAIO_DO_REFLEXO, FOGO_NA_AGUA, 1))
      }
    }
    return pontos
  })
}

/** As luzes de duas forças numa lista só: `parte` = quanto vale a destas, da maior das duas. */
export const naParte = (luzes: readonly LuzDaCidade[], parte: number): readonly LuzDaCidade[] => (parte === 1 ? luzes : parte === 0 ? [] : luzes.map((l) => ({ ...l, forca: l.forca * parte })))

export function luzesDaCidade({ casas, quintal, ruas, obras = [] }: CenaDasLuzes, portoes: Iterable<LugarDoPortao> = []): readonly LuzDaCidade[] {
  return [...casas.flatMap(janelaDaCasa), ...ruas.flatMap(lanternasDaRua), ...obras.flatMap(lanternasDaObra), ...quintal.flatMap(faroletesDoBloco), ...[...portoes].flatMap(lanternasDoPortao)]
}
