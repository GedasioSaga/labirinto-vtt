import type { FormaDoFrasco } from '../../regras/alquimia/bancadaLivre'
import { agua, antidoto, bombaDeGas, cheiro, frascoVazio, fumaca, gosma, luzEngarrafada, oleo, pergaminho, pocao, poEmSaquinho, tonico } from './icones/frascos'
import { florAquatica, florBranca, florDeCinzas, florDePedra, florDespertar, florDoOlho, florDoSono, florLunar, florRubra, florSolar, florVitalis, lianaDaNeblina, lirioAmarelo, lirioAzul, raizPurifica } from './icones/plantas'
import { daCor, type Tinta } from './icones/traco'

/**
 * OS ÍCONES DA ALQUIMIA no programa (docs/design/alquimia/ICONES.md): as quinze plantas, a água, os frascos, o que dá errado e o
 * pergaminho, em SVG de 256 x 256 com fundo transparente. Os desenhos moram em `icones/`; os quinze primeiros vieram de
 * `docs/design/alquimia/icones/icones.js`.
 *
 * Dá para pôr quantos quiser na mesma página. Cada função devolve o MIOLO do SVG: quem monta a tela usa `svgDoIcone`, e o Acervo
 * grava o miolo em PNG.
 */

/** O quadro em que os ícones foram desenhados. */
export const LADO_DO_DESENHO = 256

const FIXOS = {
  'Flor Vitalis': florVitalis, 'Raiz Purifica': raizPurifica, 'Lírio Amarelo': lirioAmarelo, 'Liana da Neblina': lianaDaNeblina, 'Flor Solar': florSolar, 'Flor Lunar': florLunar,
  'Flor Rubra': florRubra, 'Flor do Sono': florDoSono, 'Flor Despertar': florDespertar, 'Flor Aquática': florAquatica, 'Flor de Pedra': florDePedra, 'Flor Branca': florBranca,
  'Lírio Azul': lirioAzul, 'Flor de Cinzas': florDeCinzas, 'Flor do Olho': florDoOlho, Água: agua, 'Frasco vazio': frascoVazio, Pergaminho: pergaminho,
} as const

/** Os que tomam a cor da mistura, e a cor que têm quando ninguém diz outra. */
const FRASCOS: Readonly<Record<FormaDoFrasco, readonly [(c: Tinta) => string, string]>> = {
  Poção: [pocao, '#d2464e'], Antídoto: [antidoto, '#5fa65a'], Óleo: [oleo, '#d9a033'], Tônico: [tonico, '#4c86cf'], 'Bomba de gás': [bombaDeGas, '#8f76b8'], 'Pó em saquinho': [poEmSaquinho, '#c9813f'],
  Fumaça: [fumaca, '#8d8f96'], Gosma: [gosma, '#7d9a4a'], Cheiro: [cheiro, '#a5893f'], 'Luz engarrafada': [luzEngarrafada, '#f4df9a'],
}

export type NomeDoIcone = keyof typeof FIXOS | FormaDoFrasco

const ehFrasco = (nome: string): nome is FormaDoFrasco => Object.hasOwn(FRASCOS, nome)

export function ehIconeDaAlquimia(nome: string): nome is NomeDoIcone {
  return Object.hasOwn(FIXOS, nome) || ehFrasco(nome)
}

/** O miolo do SVG. `cor` ('#rrggbb') só vale nos frascos. */
export function mioloDoIcone(nome: NomeDoIcone, cor?: string): string {
  if (!ehFrasco(nome)) return FIXOS[nome]()
  const [desenho, natural] = FRASCOS[nome]
  return desenho(daCor(cor ?? natural))
}

/** O SVG inteiro, para a página. Só desenho do código: nada do que alguém escreveu entra aqui. */
export function svgDoIcone(nome: NomeDoIcone, cor?: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LADO_DO_DESENHO} ${LADO_DO_DESENHO}">${mioloDoIcone(nome, cor)}</svg>`
}

/** O ícone como endereço de `<img>`: a tela não escreve HTML cru (guarda do repo público). */
export function urlDoIcone(nome: NomeDoIcone, cor?: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoIcone(nome, cor))}`
}
