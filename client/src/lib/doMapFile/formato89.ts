/**
 * O FORMATO 89 DO MAPA (01/01/2027): a peça de um lugar pronto, de uma base da Marinha ou de uma megaestrutura que o mestre guardou de outro arranjo
 * (`doMestre`). O app de antes a contaria como peça do arranjo de hoje, e Refazer não saberia mais o que foi mexido. Com o 89 ele abre só para leitura e
 * avisa. Lugar sem peça guardada grava igual ao que era. Quem lê são `lugaresDoArquivo.ts`, `marinhaDoArquivo.ts` e `megaestruturasDoArquivo.ts`.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato89 = Pick<MapData, 'lugares' | 'basesDaMarinha' | 'megaestruturas'>

export const usaCampoDoFormato89 = ({ lugares, basesDaMarinha, megaestruturas }: MapaDoFormato89): boolean =>
  [lugares, basesDaMarinha, megaestruturas].some((lista: readonly { readonly pecas: readonly { readonly doMestre?: true }[] }[] | undefined) => lista?.some((l) => l.pecas.some((p) => p.doMestre === true)) === true)
