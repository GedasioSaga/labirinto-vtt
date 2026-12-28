/**
 * A CASA DO PACHINKO, só do mestre: a chance dos três números em cada nível, o sorteio de um giro, e para onde vão as bolas de cada
 * força. Os pregos e a tabela de prêmios são iguais em todo nível: a página recebe a mesa, e pregos diferentes contariam o nível.
 * A página não importa isto (`regras/alquimia/livre/segredo.test.ts`).
 */
import { criarSorteio, sortearInteiro, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { NivelDoCassino } from '../niveis'
import { andarTrecho, FORCA_MAXIMA, maquinaVazia, NUMERO_DA_SORTE, NUMEROS_DA_TELA, type RegrasDoPachinko } from './maquina'

interface ChanceDosNumeros {
  /** 777. */
  grande: number
  /** Qualquer outra trinca. */
  curta: number
}
/** Por giro. */
export const CHANCE_DO_NIVEL: Readonly<Record<NivelDoCassino, ChanceDosNumeros>> = {
  amigavel: { grande: 1 / 300, curta: 1 / 150 },
  normal: { grande: 1 / 290, curta: 1 / 500 },
  cassino: { grande: 1 / 290, curta: 1 / 3000 },
  impiedoso: { grande: 1 / 650, curta: 1 / 6000 },
}

const OUTROS = NUMEROS_DA_TELA.filter((numero) => numero !== NUMERO_DA_SORTE)
const QUANTOS = NUMEROS_DA_TELA.length

/**
 * Os três números de um giro. Sem prêmio, sai uma das combinações que não são trinca, todas com a mesma chance: os dois primeiros
 * iguais são o acaso, e nunca um "quase" forjado.
 */
export function sortearGiro(nivel: NivelDoCassino, sorteio: Sorteio): readonly [number, number, number] {
  const { grande, curta } = CHANCE_DO_NIVEL[nivel]
  const sorte = sorteio()
  if (sorte < grande) return [NUMERO_DA_SORTE, NUMERO_DA_SORTE, NUMERO_DA_SORTE]
  if (sorte < grande + curta) {
    const numero = OUTROS[sortearInteiro(sorteio, OUTROS.length)]
    return [numero, numero, numero]
  }
  // Uma das que não são trinca, contadas em ordem: sortear de novo até não dar trinca faria o teste viciado não acabar nunca.
  const qual = sortearInteiro(sorteio, QUANTOS ** 3 - QUANTOS)
  const [a, resto] = [Math.floor(qual / (QUANTOS * QUANTOS - 1)), qual % (QUANTOS * QUANTOS - 1)]
  // As trincas ficam no lugar a × (QUANTOS + 1) de cada bloco: pula-se a dele.
  const par = resto < a * (QUANTOS + 1) ? resto : resto + 1
  return [NUMEROS_DA_TELA[a], NUMEROS_DA_TELA[Math.floor(par / QUANTOS)], NUMEROS_DA_TELA[par % QUANTOS]]
}
/** A chance de os dois primeiros saírem iguais num giro sem prêmio. */
export const CHANCE_DO_QUASE = (QUANTOS * (QUANTOS - 1)) / (QUANTOS ** 3 - QUANTOS)

/** De cada 100 bolas com esta força, quantas entram em cada boca. A do portão é com ele aberto. */
export interface FluxoDaForca {
  meio: number
  lados: number
  portao: number
}
/** De quanto em quanto de força o fluxo se mede; no meio, a conta liga os dois pontos. */
export const PASSO_DO_FLUXO = 10
export const FORCAS_DO_FLUXO: readonly number[] = Array.from({ length: FORCA_MAXIMA / PASSO_DO_FLUXO + 1 }, (_, i) => i * PASSO_DO_FLUXO)

/** A mesa de fábrica, medida com 20.000 bolas por força. Mudou a mesa ou a física, mede-se de novo (`robo.test.ts` confere). */
export const FLUXO: readonly FluxoDaForca[] = [
  { meio: 15.3, lados: 1.7, portao: 31.9 },
  { meio: 17.5, lados: 2, portao: 29.4 },
  { meio: 14.2, lados: 2.1, portao: 31.3 },
  { meio: 14.2, lados: 2.3, portao: 29.8 },
  { meio: 13.5, lados: 3.2, portao: 31 },
  { meio: 16, lados: 1.7, portao: 38.9 },
  { meio: 14.3, lados: 2.1, portao: 37.1 },
  { meio: 15.6, lados: 1.2, portao: 45.4 },
  { meio: 16.4, lados: 1.4, portao: 45.2 },
  { meio: 14.9, lados: 1.5, portao: 40.6 },
  { meio: 14.7, lados: 1.4, portao: 40.5 },
]

export function fluxoDaForca(fluxo: readonly FluxoDaForca[], forca: number): FluxoDaForca {
  const lugar = Math.min(FORCA_MAXIMA, Math.max(0, forca)) / PASSO_DO_FLUXO
  const antes = fluxo[Math.floor(lugar)]
  const depois = fluxo[Math.ceil(lugar)]
  const parte = lugar - Math.floor(lugar)
  const entre = (qual: keyof FluxoDaForca): number => antes[qual] + (depois[qual] - antes[qual]) * parte
  return { meio: entre('meio'), lados: entre('lados'), portao: entre('portao') }
}

const SEMENTE_DO_FLUXO = 26_12
/** O portão fica aberto na medida: ele está abaixo das outras bocas e não tira bola de nenhuma. */
const PORTAO_ABERTO = { tipo: 'grande', aberturas: 1, de: 1, entraram: 0, passo: 0, valor: 1, ganhou: 0 } as const

/** Mede a mesa com os números do mestre, um punhado de bolas por vez para caber nas folgas da tela. Cada chamada junta às de antes. */
export function medirFluxo(regras: RegrasDoPachinko): (bolasPorForca: number) => FluxoDaForca[] {
  const mesas = FORCAS_DO_FLUXO.map((forca) => ({ forca, estado: maquinaVazia(regras, 1, 0), sorteio: criarSorteio(SEMENTE_DO_FLUXO + forca), bolas: 0, meio: 0, lados: 0, portao: 0 }))
  return (bolasPorForca) => {
    for (const mesa of mesas) {
      for (const fim = mesa.bolas + bolasPorForca; mesa.bolas < fim; mesa.bolas++) {
        mesa.estado.festa = { ...PORTAO_ABERTO }
        andarTrecho(mesa.estado, { n: mesa.bolas + 1, semente: sortearInteiro(mesa.sorteio, 2 ** 32), forca: mesa.forca, valor: 1, quintos: 0 }, () => 0, (evento) => {
          if (evento.tipo !== 'entrou') return
          if (evento.boca === 'meio') mesa.meio++
          else if (evento.boca === 'portao') mesa.portao++
          else mesa.lados++
        })
      }
    }
    return mesas.map(({ bolas, meio, lados, portao }) => ({ meio: (meio / bolas) * 100, lados: (lados / bolas) * 100, portao: (portao / bolas) * 100 }))
  }
}
