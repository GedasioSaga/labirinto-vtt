import { casasAbertas, casasQueAparecem, comCasasMostradas, comPortaDaCasaAberta } from '../../regras/cidade/abertas'
import { comACasaAberta, type CasaPronta } from '../../regras/cidade/abrirCasa'
import { N } from '../../regras/cidade/modelos'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { CasasNoApp } from '../ponte/casasNaPonte'
import { allScenes, type HostWorld } from '../sessao/mundoDaSessao'
import type { CamadaDeTeste } from './camadaDeTeste'

/**
 * VISÃO DE JOGADOR: as casas da cidade no TESTE (P31). A batida do jogador de teste vira aviso ao mestre como na mesa de
 * verdade, e "Abrir esta casa", "Abrir a porta" e a marca de casa vista entram na camada: o bairro do editor fica como está.
 */

/** Os cômodos e os móveis da casa; `null` = o mapa não tem cidade. */
export type PrepararCasa = (map: MapData, casa: CasaLeve) => Promise<CasaPronta> | null

export interface ContextoDasCasasDeTeste {
  camada: CamadaDeTeste
  /** O mundo vivo do editor, SEM a camada. */
  mundoBase: () => HostWorld
  preparar: PrepararCasa
  /** A camada mudou fora de uma mensagem do jogador: a ponte de agora manda a tela de novo. */
  aoMudar: () => void
}

export function criarCasasDeTeste({ camada, mundoBase, preparar, aoMudar }: ContextoDasCasasDeTeste): CasasNoApp {
  const mapas = (): MapData[] => allScenes(camada.aplicarNoMundo(mundoBase())).map(({ map }) => map)
  const mapaDe = (mapaId: string): MapData | undefined => mapas().find(({ id }) => id === mapaId)
  return {
    aberta: (mapaId, casa) => {
      const map = mapaDe(mapaId)
      return map !== undefined && casasAbertas(map).some((a) => a.c[N] === casa)
    },
    abrir: (mapaId, casa) => {
      const map = mapaDe(mapaId)
      const telhado = map?.cidade?.casas.find((c) => c[N] === casa)
      if (map === undefined || telhado === undefined) return
      void preparar(map, telhado)?.then((pronta) => {
        // A camada reaplica a mudança a cada leitura: o id tirado da própria casa é sempre o mesmo.
        camada.registrar(mapaId, (m) => comACasaAberta(m, telhado, pronta, () => `${pronta.regiao.id}~chao`))
        aoMudar()
      })
    },
    abrirPorta: (mapaId, casa) => {
      camada.registrar(mapaId, (m) => comPortaDaCasaAberta(m, casa))
      aoMudar()
    },
    // Corre dentro da difusão: a tela que sai agora já lê a marca.
    marcarVistas: (fichas) => {
      for (const map of mapas()) {
        const vistas = casasQueAparecem(map, fichas)
        if (vistas.length > 0) camada.registrar(map.id, (m) => comCasasMostradas(m, vistas))
      }
    },
  }
}
