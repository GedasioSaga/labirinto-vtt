/**
 * O QUE NÃO VAI AO ARQUIVO (31/12/2026): o mapa como o disco o guarda. O que só existe com o app aberto sai ou para aqui, num lugar só, e
 * `serializeMap` não precisa conhecer cada caso. Sem nada disso em cena: o mesmo mapa.
 *
 * - A SALA QUE INUNDA (6a): a água que sobe vai parada no nível de agora.
 * - A NUVEM DO FRASCO DE GÁS some em segundos (`regras/nuvemDoGas.ts`).
 * - A LARGADA DA CORRIDA: no disco os animais estão no box (`lib/mobilia/relogioECorrida.ts`).
 */
import { gasSemNuvens } from '../../regras/nuvemDoGas'
import type { MapData } from '../../types/map'
import { semLargadas } from '../mobilia/relogioECorrida'
import { comEnchentesParaGravar } from './enchenteDoArquivo'

export function semOQueSoViveAberto(mapa: MapData, agora: number): MapData {
  const map = comEnchentesParaGravar(semLargadas(mapa), agora)
  const gas = gasSemNuvens(map.gas)
  return gas === map.gas ? map : { ...map, gas }
}
