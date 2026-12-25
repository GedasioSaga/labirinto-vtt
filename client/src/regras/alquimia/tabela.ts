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
  /** O que a mão sente ao pegar: é a pista do gesto, e a única coisa que a mesa livre conta de graça. */
  textura: string
  nasce: string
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

/** As quinze plantas e a água, com o tema que o dono deu. Id e item não mudam: é o que liga a mochila e o mapa à mesa. */
export const INGREDIENTES: readonly IngredienteDaAlquimia[] = [
  { id: 'purifica', itemId: 'alq_raiz_purifica', nome: 'Raiz Purifica', tema: 'Purificação de toxinas', cor: '#e2d1a8', textura: 'Raiz dura e seca, que estala.', nasce: 'Na beira de brejo, embaixo da lama limpa.' },
  { id: 'amarelo', itemId: 'alq_lirio_amarelo', nome: 'Lírio Amarelo', tema: 'Combate venenos', cor: '#f1c840', textura: 'Pétala grossa, cheia de sumo.', nasce: 'Perto de ninho de cobra e de poço velho.' },
  { id: 'vitalis', itemId: 'alq_flor_vitalis', nome: 'Flor Vitalis', tema: 'Recuperação de vida', cor: '#ea808b', textura: 'Pétala macia, cheia de sumo.', nasce: 'Em clareira que pega o sol da manhã.' },
  { id: 'agua', itemId: 'alq_agua', nome: 'Água', tema: 'Dilui o extrato', cor: '#66b6e4', textura: 'Limpa e fria.', nasce: 'Em fonte, poço ou rio.', dilui: true },
  { id: 'liana', itemId: 'alq_liana_da_neblina', nome: 'Liana da Neblina', tema: 'Paralisia e anestesia', cor: '#86a78c', textura: 'Cipó que solta vapor quando esquenta na mão.', nasce: 'Enrolada em árvore de mata fechada, onde a neblina não sobe.' },
  { id: 'solar', itemId: 'alq_flor_solar', nome: 'Flor Solar', tema: 'Energia, calor e recuperação', cor: '#f2952f', textura: 'Miolo seco, cheio de semente dura.', nasce: 'Em campo aberto e penhasco sem sombra.' },
  { id: 'lunar', itemId: 'alq_flor_lunar', nome: 'Flor Lunar', tema: 'Mente, percepção e purificação', cor: '#b5c1ea', textura: 'Orvalho que vira vapor com o calor da mão.', nasce: 'Em lago parado; só abre à noite.' },
  { id: 'rubra', itemId: 'alq_flor_rubra', nome: 'Flor Rubra', tema: 'Sangue, coagulação e vitalidade', cor: '#ba313b', textura: 'Pétala grossa, pinga sozinha.', nasce: 'Em campo onde já houve batalha.' },
  { id: 'sono', itemId: 'alq_flor_do_sono', nome: 'Flor do Sono', tema: 'Sono e sedação', cor: '#8d6bc0', textura: 'Cheiro que sobe forte quando esquenta.', nasce: 'Na sombra de ruína e em caverna rasa.' },
  { id: 'despertar', itemId: 'alq_flor_despertar', nome: 'Flor Despertar', tema: 'Remove sono e paralisia', cor: '#dd5fa2', textura: 'Cheiro ardido que sobe quando esquenta.', nasce: 'No alto de morro, onde o vento não para.' },
  { id: 'aquatica', itemId: 'alq_flor_aquatica', nome: 'Flor Aquática', tema: 'Queimaduras e efeitos de calor', cor: '#5aa9dc', textura: 'Folha inchada, cheia de sumo.', nasce: 'Boiando em lagoa e em canal parado.' },
  { id: 'pedra', itemId: 'alq_flor_de_pedra', nome: 'Flor de Pedra', tema: 'Resistência física', cor: '#a59f93', textura: 'Pétala dura como lasca.', nasce: 'Em parede de mina e de pedreira.' },
  { id: 'branca', itemId: 'alq_flor_branca', nome: 'Flor Branca', tema: 'Potencializa qualquer efeito', cor: '#f0ede6', textura: 'Pétala leve, que solta névoa clara no calor.', nasce: 'Rara: em neve, altar e lugar esquecido.' },
  { id: 'azul', itemId: 'alq_lirio_azul', nome: 'Lírio Azul', tema: 'Concentração e mente', cor: '#4c73d5', textura: 'Pétala lisa, cheia de sumo.', nasce: 'Em jardim de templo e nascente calma.' },
  { id: 'cinzas', itemId: 'alq_flor_de_cinzas', nome: 'Flor de Cinzas', tema: 'Queimaduras e regeneração após dano térmico', cor: '#837d7b', textura: 'Pétala seca, esfarela com barulho.', nasce: 'Onde o fogo passou, dias depois.' },
  { id: 'olho', itemId: 'alq_flor_do_olho', nome: 'Flor do Olho', tema: 'Visão e percepção', cor: '#31998f', textura: 'Miolo cheio de sumo, treme ao toque.', nasce: 'Em mata escura, sempre virada para quem chega.' },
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
