/**
 * OS TIPOS DE CIDADE: cada um diz como nasce pronto, como começa vazio e como enche. A tela lista só os que estão aqui.
 * `deHoje`: a moderna e a sci-fi, que têm conta, cena e pintura próprias em
 * `hoje/`. `noAlto`: a montanhosa e a subterrânea, que têm andares (`altas/`).
 */
import { criarEstado } from './cidade.js'
import { arquipelago, arquipelagoGrande, arquipelagoVazio } from './arquipelago.js'
import { cidadeCosteira, costeiraGrande, costeiraVazia } from './cidadeCosteira.js'
import { obraDaCidade } from './cidadeGrande.js'
import { cidadeMurada } from './cenaPronta.js'
import { cidadeMontanhosa, montanhosaVazia } from './altas/cidadeMontanhosa.js'
import { cidadeSubterranea, subterraneaVazia } from './altas/cidadeSubterranea.js'
import { montanhosaGrande, subterraneaGrande } from './altas/cidadesAltasGrandes.js'
import { capitalGrande, capitalPronta, capitalVazia } from './imperio/capital.js'
import { cidadeModerna, modernaGrande, modernaVazia } from './hoje/cidadeModerna.js'
import { cidadeScifi, scifiGrande, scifiVazia } from './hoje/cidadeScifi.js'

/** `teto`: até quantas casas o tipo enche liso, medido no navegador. `pronta` e `grande` recebem por último o que ele escolheu (`escolhas/`). */
export const TIPOS = [
  {
    id: 'murada', nome: 'Murada', teto: 10000,
    pronta: cidadeMurada,
    vazia: (largura, altura, semente) => criarEstado(largura, altura, semente),
    grande: obraDaCidade,
  },
  { id: 'costeira', nome: 'Costeira', temAgua: true, teto: 10000, pronta: cidadeCosteira, vazia: costeiraVazia, grande: costeiraGrande },
  { id: 'arquipelago', nome: 'Arquipélago', temAgua: true, teto: 10000, pronta: arquipelago, vazia: arquipelagoVazio, grande: arquipelagoGrande },
  // O canal é escolha: sem ele não há água, mas a hora do dia e a luz continuam.
  { id: 'imperio', nome: 'Império', temAgua: true, teto: 10000, pronta: capitalPronta, vazia: capitalVazia, grande: capitalGrande },
  { id: 'moderna', nome: 'Moderna', deHoje: true, teto: 10000, pronta: cidadeModerna, vazia: modernaVazia, grande: modernaGrande },
  { id: 'scifi', nome: 'Sci-fi', deHoje: true, teto: 10000, pronta: cidadeScifi, vazia: scifiVazia, grande: scifiGrande },
  { id: 'montanhosa', nome: 'Montanhosa', noAlto: true, teto: 10000, pronta: (semente) => cidadeMontanhosa(semente), vazia: montanhosaVazia, grande: (semente, casas) => montanhosaGrande(semente, casas) },
  { id: 'subterranea', nome: 'Subterrânea', noAlto: true, teto: 10000, pronta: (semente) => cidadeSubterranea(semente), vazia: subterraneaVazia, grande: (semente, casas) => subterraneaGrande(semente, casas) },
]

/** O estado sem o campo é a cidade murada: era a única que existia. */
export const tipoDoEstado = (estado) => TIPOS.find((t) => t.id === estado.tipo) || TIPOS[0]
export const tipoPeloId = (id) => TIPOS.find((t) => t.id === id) || TIPOS[0]
