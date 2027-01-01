/**
 * O FORMATO 89 DO MAPA (01/01/2027): o que Refazer guardando anota na peça de um lugar pronto, de uma base da Marinha ou de uma megaestrutura
 * (`PecaGuardada`): a que o mestre guardou de outro arranjo, a que não entrou e a que seguiu a sala dele. O app de antes as contaria como peças do arranjo
 * de hoje, e Refazer não saberia mais o que foi mexido. Com o 89 ele abre só para leitura e avisa. Lugar sem anotação grava igual ao que era. Quem lê são
 * `lugaresDoArquivo.ts`, `marinhaDoArquivo.ts` e `megaestruturasDoArquivo.ts`.
 */
import type { MapData } from '../../types/map'
import type { PecaGuardada } from '../../types/mapa/guardada'

export type MapaDoFormato89 = Pick<MapData, 'lugares' | 'basesDaMarinha' | 'megaestruturas'>

export const usaCampoDoFormato89 = ({ lugares, basesDaMarinha, megaestruturas }: MapaDoFormato89): boolean =>
  [lugares, basesDaMarinha, megaestruturas].some((lista: readonly { readonly pecas: readonly PecaGuardada[] }[] | undefined) =>
    lista?.some(({ pecas }) => pecas.some((p) => p.doMestre === true || p.semLugar === true || p.levada !== undefined)) === true)

const ehUmaDistancia = (v: unknown): v is readonly [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n))

/** As anotações da peça no arquivo. A torta se perde, e a peça volta a valer pela planta. */
export const lerAGuardada = ({ doMestre, semLugar, levada }: Readonly<Record<string, unknown>>): PecaGuardada => ({
  ...(doMestre === true ? { doMestre } : {}), ...(semLugar === true ? { semLugar } : {}), ...(ehUmaDistancia(levada) ? { levada } : {}),
})
