import { comAListaMudada, comMapaDaMoldura, semMapaDaMoldura, type MapaDaMoldura, type MudancaNaLista, type QualMoldura } from '../../lib/preparo/mapaDaMoldura'
import { avisarQueAListaMudou } from '../mesa/listaMudou'
import { mudarOIndice } from './preludio'

/**
 * O MAPA DE CADA MOLDURA, no índice do Prelúdio (as regras são de
 * `lib/preparo/mapaDaMoldura.ts`; o que está valendo é `mapasDasMolduras`, na
 * loja). Cada porta relê o índice do disco, grava na hora e devolve o motivo
 * quando não gravou. O editor com o mapa aberto fica sabendo pelo `listaMudou`.
 */

async function gravou(gravando: Promise<string | null>): Promise<string | null> {
  const motivo = await gravando
  if (motivo === null) avisarQueAListaMudou()
  return motivo
}

/** Liga o mapa à moldura, e à sessão dela. `raiz`: a cena do map.json da raiz, quando o mapa tem cenas. */
export function guardarMapaDaMoldura(novo: MapaDaMoldura, sessaoId: string | null, raiz: string | null = null): Promise<string | null> {
  return gravou(mudarOIndice('o mapa desta moldura', (indice) => comMapaDaMoldura(indice, novo, sessaoId, raiz)))
}

/** A moldura fica sem mapa; o mapa continua em Carregar mapa e na sessão. */
export function desligarMapaDaMoldura(qual: QualMoldura): Promise<string | null> {
  return gravou(mudarOIndice('a moldura sem o mapa', (indice) => semMapaDaMoldura(indice, qual)))
}

/** Muda a lista "Para posicionar" desta moldura. */
export function mudarListaDaMoldura(qual: QualMoldura, mudanca: MudancaNaLista): Promise<string | null> {
  return gravou(mudarOIndice('a lista deste mapa', (indice) => comAListaMudada(indice, qual, mudanca)))
}
