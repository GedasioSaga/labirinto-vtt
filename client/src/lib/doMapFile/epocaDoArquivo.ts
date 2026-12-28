/** A ÉPOCA DA CENA NO ARQUIVO (`types/mapa/epoca.ts`): ausente continua ausente, torta sai com o aviso do campo e o mapa abre. */
import { lerEpoca } from '../../regras/epocaDaCena'
import type { MapData } from '../../types/map'
import { leitorTolerante } from '../fio/leitorTolerante'

const opcionalDoMapa = leitorTolerante('arquivo:mapa')

export function epocaDoArquivo(valor: unknown): Pick<MapData, 'epoca'> {
  const epoca = opcionalDoMapa('epoca', valor, (v) => lerEpoca(v) ?? null)
  return epoca === undefined ? {} : { epoca }
}
