/**
 * A PLATAFORMA NO AR QUE O RECORTE NUNCA ENTREGA (30/12/2026), no molde de `abismoEscondidoDosJogadores`: a da camada que os jogadores não
 * veem e a que MORA na zona oculta ativa ou na sala secreta do piso (a maioria das amostras dela lá, a régua do Chão no recorte). A beira
 * dela não segura quem joga, e a ponte escondida deixa fechada a beira da plataforma que ele vê. As contas do mapa são feitas uma vez.
 */
import type { FloorPiece, MapData } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { pisoDe } from '../pisoDaEntidade'
import { floorPieceSamples, mostly } from './amostras'
import { comCamadaApagadaOcultaDoJogador, lugarEscondidoNoPiso } from './escondidoDosJogadores'
import { playerHiddenRings } from './salaSecreta'

export function chaoEscondidoDosJogadores(map: MapData): (peca: FloorPiece) => boolean {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const lugarEscondido = playerHiddenRings(map).length === 0 ? null : lugarEscondidoNoPiso(map)
  return (peca) => !camadas.jogadorVeItem('peca', peca) || (lugarEscondido !== null && mostly(floorPieceSamples(peca), lugarEscondido(pisoDe(peca))))
}
