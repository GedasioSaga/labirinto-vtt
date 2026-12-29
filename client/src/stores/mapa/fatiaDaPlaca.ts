import { comModoDaPlaca, comPlaca, ehPlaca, escolhasDaPlaca, placaApertada, placaLigada, type FeitioDaPlaca, type ModoDaPlaca } from '../../regras/placa/estado'
import type { MapData, PlacaDePressao, Prop } from '../../types/map'
import type { ContextoDaStore } from './contexto'

/**
 * A PLACA DE PRESSÃO (29/12/2026; regra em `regras/placa/`): o que a ficha dela grava. Cada ação é um passo do Ctrl+Z; o arrasto do som
 * junta num passo só. Quem afunda a placa em jogo é `doApp/placaNoApp.ts`, fora do Ctrl+Z.
 */
export interface AcoesDaPlaca {
  /** Liga (com as escolhas que já tinha) ou desliga sem apagar nada. */
  ligarPlaca: (propId: string, sim: boolean) => void
  mudarPlaca: (propId: string, troca: Partial<PlacaDePressao>, arrasto?: string) => void
  trocarFeitioDaPlaca: (propId: string, feitio: FeitioDaPlaca) => void
  /** Solta ou afundada, só no desenho da que não funciona: na ligada quem manda é o peso. */
  desenharPlaca: (propId: string, afundada: boolean) => void
  trocarModoDaPlaca: (propId: string, modo: ModoDaPlaca) => void
  /** A de uma vez só volta a valer: quem estiver em cima a afunda de novo quando sair e voltar. */
  rearmarPlaca: (propId: string) => void
}

/** O mapa com esta placa mudada; objeto de outro tipo, ou que sumiu: a MESMA referência. */
function comPlacaMudada(map: MapData, propId: string, mudar: (prop: Prop) => Prop): MapData {
  const antes = map.props.find((p) => p.id === propId)
  if (antes === undefined || !ehPlaca(antes)) return map
  const depois = mudar(antes)
  return depois === antes ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
}

const comEscolhas = (prop: Prop, troca: Partial<PlacaDePressao>): Prop => ({ ...prop, placa: escolhasDaPlaca({ ...prop.placa, ...troca }) })

function rearmada(prop: Prop): Prop {
  if (prop.automacao?.puxada !== true) return prop
  const { puxada: _gasta, ...automacao } = prop.automacao
  return { ...prop, automacao }
}

export function criarFatiaDaPlaca(ctx: ContextoDaStore): AcoesDaPlaca {
  const mudar = (propId: string, como: (prop: Prop) => Prop, chave?: string): void => ctx.passoSeMudou((map) => comPlacaMudada(map, propId, como), chave)
  return {
    ligarPlaca: (propId, sim) => mudar(propId, (prop) => comEscolhas(prop, { desligada: sim ? undefined : true })),
    mudarPlaca: (propId, troca, arrasto) => mudar(propId, (prop) => comEscolhas(prop, troca), arrasto === undefined ? undefined : `placa-${arrasto}-${propId}`),
    trocarFeitioDaPlaca: (propId, feitio) => mudar(propId, (prop) => comPlaca(prop, placaApertada(prop), feitio)),
    desenharPlaca: (propId, afundada) => mudar(propId, (prop) => (placaLigada(prop) ? prop : comPlaca(prop, afundada))),
    trocarModoDaPlaca: (propId, modo) => mudar(propId, (prop) => comModoDaPlaca(prop, modo)),
    rearmarPlaca: (propId) => mudar(propId, rearmada),
  }
}
