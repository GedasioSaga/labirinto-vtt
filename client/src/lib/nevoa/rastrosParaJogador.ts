/**
 * RASTROS: as marcas que a jogadora pode receber agora (mecânica 1, `regras/rastros.ts`).
 *
 * Pura, fora do `filterMapForPlayer`, no molde do `genteParaJogador`: recebe as
 * marcas que ainda valem (já filtradas por tipo ligado, piso e idade, em
 * `rastrosQueValem`) e a vista já recortada dela, e devolve só as que caem num
 * ponto que ela vê agora (`pontoAVistaDela`: visão, menos teto, sala secreta
 * fechada e zona oculta não revelada a ela) e fora da copa fechada que esconde quem
 * está embaixo (`sobCopaQueEsconde`: a pegada diria onde o Lobo anda; a de um colega
 * some junto, porque a marca não conta de quem é). Quem converte para o fio, sem `id`,
 * ficha nem piso, é `rastrosParaOFio` (`regras/rastrosNoFio.ts`), chamado por
 * `net/rastrosNoHost.ts`. Prova: `net/hostSession.rastrosSecretos.test.ts` e `net/hostSession.copaQueEsconde.test.ts`.
 */
import type { MapData } from '../../types/map'
import type { MarcaDeRastro } from '../../types/mapa/rastros'
import type { PlayerMapView } from './tiposDaVista'
import { pontoAVistaDela, sobCopaQueEsconde } from './vidaParaJogador'

export interface EntradaDosRastrosParaJogador {
  marcas: readonly MarcaDeRastro[]
  /** O mapa do piso dela nesta cena (as zonas ocultas). */
  mapa: MapData
  vista: Pick<PlayerMapView, 'map' | 'vision' | 'roofs' | 'closedSecretRooms' | 'eyes'>
  zonaReveladaAEla: (zoneId: string) => boolean
}

export function rastrosParaJogador(e: EntradaDosRastrosParaJogador): MarcaDeRastro[] {
  if (e.marcas.length === 0) return []
  const ve = pontoAVistaDela(e)
  const naFolhagem = sobCopaQueEsconde(e.vista)
  return e.marcas.filter((marca) => ve(marca) && naFolhagem?.(marca) !== true)
}
