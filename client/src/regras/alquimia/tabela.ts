import type { MecanicaV2 } from '../../lib/batalha/mecanica/modelo'

/**
 * A TABELA DA ALQUIMIA (docs/design/alquimia/DESENHO.md). Receita nova é uma linha em `RECEITAS`; planta nova é uma linha em
 * `INGREDIENTES`. O jogo, a bancada e o mestre não mudam: todos perguntam a esta tabela.
 *
 * Nome, ingredientes e número são do dono. `preparo` diz o gesto e o que entra nele. `mecanica` são as peças que a batalha e o
 * "Usar" da mochila já leem (`lib/batalha/mecanica`). `nome` do ingrediente e `forma` do frasco escolhem o ícone
 * (`minigames/alquimia/icones.ts`). Puro: sem tela, sem rede.
 */

export type GestoDoPreparo = 'moer' | 'extrair' | 'ferver' | 'misturar'

export interface IngredienteDaAlquimia {
  id: string
  /** O item da mochila que vale como este ingrediente (`CarriedItem.itemId`). Fixo: o mestre pode renomear o item. */
  itemId: string
  nome: string
  tema: string
  /** A cor do ingrediente na bancada. */
  cor: string
  /** Dilui o extrato em vez de pintar a mistura. */
  dilui?: true
}

/** Uma etapa: o gesto e os ingredientes que entram nele. Sem ingrediente = tudo o que já está na bancada (a mistura). */
export type EtapaDoPreparo = readonly [gesto: GestoDoPreparo, ...ingredientes: string[]]

export interface ReceitaDaAlquimia {
  id: string
  nome: string
  /** A versão fraca é outro item, com nome próprio: senão a pilha da boa engoliria a fraca. */
  nomeDaFraca: string
  /** O item que sai no frasco. O da fraca é este com o sufixo `_fraca`. */
  itemId: string
  descricao: string
  ingredientes: readonly string[]
  forma: 'Antídoto' | 'Poção'
  preparo: readonly EtapaDoPreparo[]
  mecanica: MecanicaV2
}

export const INGREDIENTES: readonly IngredienteDaAlquimia[] = [
  { id: 'purifica', itemId: 'alq_raiz_purifica', nome: 'Raiz Purifica', tema: 'Purificação de toxinas', cor: '#e2d1a8' },
  { id: 'amarelo', itemId: 'alq_lirio_amarelo', nome: 'Lírio Amarelo', tema: 'Combate venenos', cor: '#f1c840' },
  { id: 'vitalis', itemId: 'alq_flor_vitalis', nome: 'Flor Vitalis', tema: 'Recuperação de vida', cor: '#ea808b' },
  { id: 'agua', itemId: 'alq_agua', nome: 'Água', tema: 'Dilui o extrato', cor: '#66b6e4', dilui: true },
]

/** O que toda poção da tabela tem em comum: um aliado encostado (ou quem usa), sem rolar nada. */
const NUM_ALIADO = { custos: [], limite: {}, alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: 1 }, teste: { tipo: 'naoErra' } } as const satisfies Partial<MecanicaV2>

export const RECEITAS: readonly ReceitaDaAlquimia[] = [
  {
    id: 'antidoto',
    nome: 'Antídoto',
    nomeDaFraca: 'Antídoto fraco',
    itemId: 'alq_antidoto',
    descricao: 'Tira a condição Envenenado de quem bebe.',
    ingredientes: ['purifica', 'amarelo'],
    forma: 'Antídoto',
    preparo: [['moer', 'purifica'], ['extrair', 'amarelo'], ['misturar']],
    mecanica: { versao: 2, acao: 'simples', ...NUM_ALIADO, efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Envenenado'] } }] },
  },
  {
    id: 'formulaDeRecuperacao',
    nome: 'Fórmula de Recuperação',
    nomeDaFraca: 'Fórmula de Recuperação fraca',
    itemId: 'alq_formula_de_recuperacao',
    descricao: 'Recupera a vida de quem bebe.',
    ingredientes: ['vitalis', 'agua'],
    forma: 'Poção',
    preparo: [['extrair', 'vitalis'], ['misturar']],
    mecanica: { versao: 2, acao: 'simples', ...NUM_ALIADO, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 150 }, emQuem: 'alvo' }] },
  },
]

const INGREDIENTE_POR_ID: ReadonlyMap<string, IngredienteDaAlquimia> = new Map(INGREDIENTES.map((planta) => [planta.id, planta]))
const RECEITA_POR_ID: ReadonlyMap<string, ReceitaDaAlquimia> = new Map(RECEITAS.map((receita) => [receita.id, receita]))

export function ingredienteDe(id: string): IngredienteDaAlquimia | null {
  return INGREDIENTE_POR_ID.get(id) ?? null
}

export function receitaPeloId(id: string): ReceitaDaAlquimia | null {
  return RECEITA_POR_ID.get(id) ?? null
}
