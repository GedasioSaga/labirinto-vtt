/**
 * OS TIPOS DE CIDADE: cada um diz como nasce pronto, como começa vazio e como enche. A tela lista só os que estão aqui:
 * montanhosa, subterrânea e império entram nesta lista quando existirem. `deHoje`: a moderna e a sci-fi, que têm conta,
 * cena e pintura próprias em `hoje/`.
 */
import { criarEstado } from './cidade.js'
import { arquipelago, arquipelagoGrande, arquipelagoVazio } from './arquipelago.js'
import { cidadeCosteira, costeiraGrande, costeiraVazia } from './cidadeCosteira.js'
import { obraDaCidade } from './cidadeGrande.js'
import { cenaPronta } from './cenaPronta.js'
import { cidadeModerna, modernaGrande, modernaVazia } from './hoje/cidadeModerna.js'
import { cidadeScifi, scifiGrande, scifiVazia } from './hoje/cidadeScifi.js'

/** `teto`: até quantas casas o tipo enche liso, medido no navegador. */
export const TIPOS = [
  {
    id: 'murada', nome: 'Murada', teto: 10000,
    pronta: (semente) => cenaPronta(semente),
    vazia: (largura, altura, semente) => criarEstado(largura, altura, semente),
    grande: (semente, casas) => obraDaCidade(semente, casas),
  },
  { id: 'costeira', nome: 'Costeira', temAgua: true, teto: 10000, pronta: cidadeCosteira, vazia: costeiraVazia, grande: costeiraGrande },
  { id: 'arquipelago', nome: 'Arquipélago', temAgua: true, teto: 10000, pronta: arquipelago, vazia: arquipelagoVazio, grande: arquipelagoGrande },
  { id: 'moderna', nome: 'Moderna', deHoje: true, teto: 10000, pronta: cidadeModerna, vazia: modernaVazia, grande: modernaGrande },
  { id: 'scifi', nome: 'Sci-fi', deHoje: true, teto: 10000, pronta: cidadeScifi, vazia: scifiVazia, grande: scifiGrande },
]

/** O estado sem o campo é a cidade murada: era a única que existia. */
export const tipoDoEstado = (estado) => TIPOS.find((t) => t.id === estado.tipo) || TIPOS[0]
export const tipoPeloId = (id) => TIPOS.find((t) => t.id === id) || TIPOS[0]
