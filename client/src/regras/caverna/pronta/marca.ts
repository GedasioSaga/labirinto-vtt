/** O RESUMO DA CAVERNA PRONTA: um número de tudo o que o mestre pode mudar nela. Ela o guarda ao nascer; se não bate mais, tem a mão dele. Puro. */
import type { AparenciaDaCaverna, CavernaDoMapa } from '../../../types/mapa/caverna'
import { DEGRAU_DE_FABRICA } from '../../relevo/comACaverna'

/** Os campos que o resumo sempre leu, nesta ordem. Campo novo da aparência não entra aqui: mudaria o resumo das que já estão gravadas. */
const CAMPOS_DO_RESUMO: readonly (keyof AparenciaDaCaverna)[] = ['rocha', 'enrugada', 'pedras', 'plantas', 'umidade', 'corDaPedra', 'corDoChao', 'escuro', 'corDoEscuro', 'patamares']

/** O resumo de tudo o que o mestre pode mudar nela: o que se cavou, a aparência, o sorteio, o degrau e as pontes. */
export function marcaDe({ blocos, ligacoes = [], grao, aparencia, degrau = DEGRAU_DE_FABRICA, casca, enfeites, partes }: CavernaDoMapa): number {
  let h = 2166136261
  const juntar = (texto: string): void => { for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 16777619) }
  for (const { id, p } of blocos) juntar(`${id}:${p}`)
  juntar([grao, degrau, ...CAMPOS_DO_RESUMO.map((k) => aparencia[k] ?? '')].join())
  for (const { que, a, b, largura, cor = '' } of ligacoes) juntar(`${que},${a.join()},${b.join()},${largura},${cor}`)
  // Só o que ela tem: a pronta gravada antes destas escolhas continua batendo com o resumo dela.
  for (const [nome, valor] of [['cogumelos', aparencia.cogumelos], ['estalagmites', aparencia.estalagmites], ['casca', casca]] as const) if (valor !== undefined) juntar(`${nome}:${valor}`) // as const: os pares
  for (const [que, lista] of Object.entries(enfeites ?? {})) for (const { id, p } of lista) juntar(`${que}:${id}:${p}`)
  for (const { id, trancada = false } of partes ?? []) juntar(`${id}:${trancada}`)
  return h >>> 0
}

/** A caverna tem a mão do mestre? A do botão, como nasceu, não tem. */
export const mexida = (caverna: CavernaDoMapa): boolean => caverna.pronta === undefined || caverna.pronta.marca !== marcaDe(caverna)
