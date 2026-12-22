/** Fatia da store do mapa: as SOMBRAS da cena (`types/mapa/sombras.ts`) e a altura da sombra de cada peça, com desfazer. */
import { comAlturaDaParede } from '../../lib/mapFactory'
import { alturaLida, comMudancaNasSombras } from '../../regras/sombra/leitura'
import type { MapData } from '../../types/map'
import type { MudancaDasSombras } from '../../types/mapa/sombras'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export type AlvoDaAltura = { readonly tipo: 'objeto' | 'carimbo' | 'parede'; readonly id: string }

export interface AcoesDasSombras {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto do controle deslizante num passo só. */
  mudarSombras: (mudanca: MudancaDasSombras, juntar?: string) => void
  /** `null` volta à altura do tipo (tira o campo). Peça travada e valor igual: não faz nada. */
  definirAlturaDaSombra: (alvo: AlvoDaAltura, altura: number | null, juntar?: string) => void
}

function comAltura<T extends { id: string; locked?: boolean; alturaDaSombra?: number }>(pecas: readonly T[], id: string, altura: number | null): T[] | null {
  let mudou = false
  const novas = pecas.map((peca) => {
    if (peca.id !== id || peca.locked === true) return peca
    const nova = { ...peca }
    delete nova.alturaDaSombra
    Object.assign(nova, alturaLida(altura))
    if (nova.alturaDaSombra === peca.alturaDaSombra) return peca
    mudou = true
    return nova
  })
  return mudou ? novas : null
}

function mapaComAltura(map: MapData, alvo: AlvoDaAltura, altura: number | null): MapData {
  if (alvo.tipo === 'parede') return comAlturaDaParede(map, alvo.id, altura)
  if (alvo.tipo === 'objeto') {
    const props = comAltura(map.props, alvo.id, altura)
    return props === null ? map : { ...map, props }
  }
  const carimbos = comAltura(map.carimbos ?? [], alvo.id, altura)
  return carimbos === null ? map : { ...map, carimbos }
}

export function criarFatiaDasSombras({ passoSeMudou }: ContextoDaStore): AcoesDasSombras {
  return {
    mudarSombras: (mudanca, juntar) => passoSeMudou((m) => comCampoDoMapa(m, 'sombras', comMudancaNasSombras(m.sombras, mudanca)), juntar),
    definirAlturaDaSombra: (alvo, altura, juntar) => passoSeMudou((m) => mapaComAltura(m, alvo, altura), juntar),
  }
}
