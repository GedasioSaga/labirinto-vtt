import { barcoDoPuzzle, materiaisDoPuzzle, materialPronto } from '../barco/barco'
import { camadasDoPuzzle, nomeDaLamina } from '../camadas/camadas'
import { deslizantesDoPuzzle, encaixeDaPecaNoPuzzle, nomeDaPecaQueFalta } from '../deslizantes/deslizantes'
import { encaixeDoEspelhoNoPuzzle, espelhosDoPuzzle, nomeDoEspelhoQueFalta } from '../espelhos/espelhos'
import { encaixeDoFusivelNoPuzzle, fiosDoPuzzle, nomeDoFusivelQueFalta } from '../fios/fios'
import { encaixeDoFusivelDoPainelNoPuzzle, nomeDoFusivelDoPainel } from '../interruptores/fusivel'
import { interruptoresDoPuzzle } from '../interruptores/interruptores'
import { misturaDoPuzzle } from '../mistura/mistura'
import { contagemDoPuzzle, progressoInicial } from '../motor'
import { PECAS_DESENHADAS } from '../padroes'
import { ehRelevo, nomeDaPlaca, visualDoRelevo } from '../relevo/relevo'
import type { Puzzle } from '../tipos'
import { origemDaPeca } from './origem'

/**
 * AS PEÇAS QUE UM PUZZLE PEDE, na ordem de encaixe, com quantas de cada (o barco pede seis tábuas). Só as que a mecânica
 * dele usa: o puzzle que virou combinação guarda os encaixes de antes, mas ninguém os vê, e contar essas peças mandaria o
 * mestre procurar o que não serve. Puro.
 */
export interface PecaPedida {
  itemId: string
  /** O nome de fábrica, para a peça que saiu do acervo. */
  nome: string
  quantas: number
}

export const PECA_APAGADA = 'Peça apagada do acervo'

function nomeDeFabrica(itemId: string, puzzle: Puzzle): string {
  const origem = origemDaPeca(itemId)
  if (origem?.tipo === 'desenhada') return PECAS_DESENHADAS[origem.peca].nome
  if (origem?.tipo === 'placa') return nomeDaPlaca(ehRelevo(puzzle.visual) && puzzle.visual.cena === origem.cena ? puzzle.visual : visualDoRelevo(origem.cena, origem.metal ?? 'bronze'), origem.placa)
  if (origem?.tipo === 'deslizante') return nomeDaPecaQueFalta(origem)
  if (origem?.tipo === 'material') return materialPronto(origem.material, 1).nome
  const camadas = camadasDoPuzzle(puzzle)
  return origem?.tipo === 'lamina' && camadas !== null ? nomeDaLamina(camadas, origem.marca) : PECA_APAGADA
}

/** A peça que falta (deslizantes, espelhos, fios, interruptores): `undefined` = a mecânica não tem; `null` = tem, e está no lugar. */
function pecaQueFalta(puzzle: Puzzle): { itemId: string | null; nome: string } | null | undefined {
  const deslizantes = deslizantesDoPuzzle(puzzle)
  if (deslizantes !== null) return comNome(encaixeDaPecaNoPuzzle(puzzle, deslizantes), nomeDaPecaQueFalta(deslizantes))
  const espelhos = espelhosDoPuzzle(puzzle)
  if (espelhos !== null) return comNome(encaixeDoEspelhoNoPuzzle(puzzle, espelhos), nomeDoEspelhoQueFalta(espelhos))
  const fios = fiosDoPuzzle(puzzle)
  if (fios !== null) return comNome(encaixeDoFusivelNoPuzzle(puzzle, fios), nomeDoFusivelQueFalta(fios))
  const interruptores = interruptoresDoPuzzle(puzzle)
  if (interruptores !== null) return comNome(encaixeDoFusivelDoPainelNoPuzzle(puzzle, interruptores), nomeDoFusivelDoPainel(interruptores))
  return undefined
}

function comNome(encaixe: { itemId: string | null } | null, nome: string): { itemId: string | null; nome: string } | null {
  return encaixe === null ? null : { itemId: encaixe.itemId, nome }
}

/** As peças pedidas e quantos encaixes ainda não têm peça escolhida. */
export function pecasDoPuzzle(puzzle: Puzzle): { pecas: PecaPedida[]; semEscolha: number } {
  const barco = barcoDoPuzzle(puzzle)
  if (barco !== null) return { pecas: materiaisDoPuzzle(barco).map(({ itemId, nome, quantidade }) => ({ itemId, nome, quantas: quantidade })), semEscolha: 0 }
  const falta = pecaQueFalta(puzzle)
  if (falta !== undefined) return juntas(falta === null ? [] : [falta])
  const mistura = misturaDoPuzzle(puzzle)
  if (mistura !== null) return juntas(mistura.ingredientes)
  if (contagemDoPuzzle(puzzle, progressoInicial(puzzle)).total === 0) return { pecas: [], semEscolha: 0 }
  const doEncaixe = puzzle.encaixes.flatMap((encaixe) => (encaixe.jeito === 'peca' ? [encaixe.itemId] : encaixe.metades))
  const daBalanca = puzzle.troca === null ? [] : Object.keys(puzzle.troca.pesos)
  return juntas([...doEncaixe, ...daBalanca].map((itemId) => ({ itemId, nome: itemId === null ? '' : nomeDeFabrica(itemId, puzzle) })))
}

/** A mesma peça em dois encaixes é uma linha só, com "2". */
function juntas(lista: readonly { itemId: string | null; nome: string }[]): { pecas: PecaPedida[]; semEscolha: number } {
  const porId = new Map<string, PecaPedida>()
  let semEscolha = 0
  for (const { itemId, nome } of lista) {
    if (itemId === null) {
      semEscolha += 1
      continue
    }
    const antes = porId.get(itemId)
    porId.set(itemId, antes === undefined ? { itemId, nome, quantas: 1 } : { ...antes, quantas: antes.quantas + 1 })
  }
  return { pecas: [...porId.values()], semEscolha }
}
