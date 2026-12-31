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
import { construirFormato } from './formatos/construir.js'
import { casasDaPronta } from './formatos/escolhasDoFormato.js'
import { formatoDe, usaFormato } from './formatos/qualFormato.js'
import { cidadeModerna, modernaGrande, modernaVazia } from './hoje/cidadeModerna.js'
import { cidadeScifi, scifiGrande, scifiVazia } from './hoje/cidadeScifi.js'

/** O formato que ele escolheu tem gerador próprio; com tudo de fábrica quem faz a cidade é o de sempre, `antigo`. */
const comFormato = (tipo, antigo) => (semente, jeito) => {
  if (!usaFormato(jeito)) return antigo(semente, jeito)
  let pronta = null
  for (const { estado } of construirFormato(tipo, formatoDe(jeito), semente, casasDaPronta(jeito, tipo), jeito)) pronta = estado
  return pronta
}
/** Até este tamanho cada praça, canal e quina de bairro pesa na conta das casas: a cidade é medida antes de subir na tela. */
const PEQUENA = 3000
const [DE_MENOS, DE_MAIS] = [0.9, 1.15]
function* encherNoFormato(tipo, semente, casas, jeito) {
  const erguer = (quantas) => construirFormato(tipo, formatoDe(jeito), semente, quantas, jeito)
  if (casas > PEQUENA) {
    yield* erguer(casas)
    return
  }
  let medida = null
  for (const passo of erguer(casas)) medida = passo
  const nasceram = medida.estado.casas.length / casas
  if (nasceram > DE_MENOS && nasceram < DE_MAIS) yield medida
  else yield* erguer(Math.round(casas / Math.max(0.5, nasceram)))
}
const cheiaComFormato = (tipo, antigo) => (semente, casas, jeito) => (usaFormato(jeito) ? encherNoFormato(tipo, semente, casas, jeito) : antigo(semente, casas, jeito))

/** `teto`: até quantas casas o tipo enche liso, medido no navegador. `pronta` e `grande` recebem por último o que ele escolheu (`escolhas/`). */
export const TIPOS = [
  {
    id: 'murada', nome: 'Murada', teto: 10000,
    pronta: comFormato('murada', cidadeMurada),
    vazia: (largura, altura, semente) => criarEstado(largura, altura, semente),
    grande: cheiaComFormato('murada', obraDaCidade),
  },
  { id: 'costeira', nome: 'Costeira', temAgua: true, teto: 10000, pronta: cidadeCosteira, vazia: costeiraVazia, grande: costeiraGrande },
  { id: 'arquipelago', nome: 'Arquipélago', temAgua: true, teto: 10000, pronta: arquipelago, vazia: arquipelagoVazio, grande: arquipelagoGrande },
  // O canal é escolha: sem ele não há água, mas a hora do dia e a luz continuam.
  { id: 'imperio', nome: 'Império', temAgua: true, teto: 10000, pronta: comFormato('imperio', capitalPronta), vazia: capitalVazia, grande: cheiaComFormato('imperio', capitalGrande) },
  { id: 'moderna', nome: 'Moderna', deHoje: true, teto: 10000, pronta: cidadeModerna, vazia: modernaVazia, grande: modernaGrande },
  { id: 'scifi', nome: 'Sci-fi', deHoje: true, teto: 10000, pronta: cidadeScifi, vazia: scifiVazia, grande: scifiGrande },
  { id: 'montanhosa', nome: 'Montanhosa', noAlto: true, teto: 10000, pronta: (semente) => cidadeMontanhosa(semente), vazia: montanhosaVazia, grande: (semente, casas) => montanhosaGrande(semente, casas) },
  { id: 'subterranea', nome: 'Subterrânea', noAlto: true, teto: 10000, pronta: (semente) => cidadeSubterranea(semente), vazia: subterraneaVazia, grande: (semente, casas) => subterraneaGrande(semente, casas) },
]

/** O estado sem o campo é a cidade murada: era a única que existia. */
export const tipoDoEstado = (estado) => TIPOS.find((t) => t.id === estado.tipo) || TIPOS[0]
export const tipoPeloId = (id) => TIPOS.find((t) => t.id === id) || TIPOS[0]
