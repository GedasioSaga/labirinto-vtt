/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 8 (fatia c): GÁS PINTADO ligado ou desligado. O alvo é um gás da cena
 * (`GasPintado.id`, uma cor pintada). Desligado, as casas ficam no mapa, mas a entrada não pergunta (`gasEm`,
 * `regras/gas.ts`) e ele não vai à jogadora (`lib/nevoa/gasParaJogador.ts`). A ida guarda 'ligado' ou 'desligado', e a
 * volta o devolve.
 */
import type { GasDaCena, GasPintado, MapData } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

type LigadoOuNao = 'ligado' | 'desligado'

const comoEsta = (gas: GasPintado): LigadoOuNao => (gas.desligado === true ? 'desligado' : 'ligado')

function gasDoMapa(mapa: MapData, gasId: string): GasPintado | undefined {
  return mapa.gas?.gases.find((g) => g.id === gasId)
}

/** O gás neste jeito; o MESMO mapa quando já estava assim (ou quando o gás sumiu). */
function comGas(mapa: MapData, gasId: string, jeito: LigadoOuNao): MapData {
  const cena: GasDaCena | undefined = mapa.gas
  const alvo = cena === undefined ? undefined : gasDoMapa(mapa, gasId)
  if (cena === undefined || alvo === undefined || comoEsta(alvo) === jeito) return mapa
  const trocado = (g: GasPintado): GasPintado => {
    if (jeito === 'desligado') return { ...g, desligado: true }
    const { desligado: _fora, ...ligado } = g
    return ligado
  }
  return { ...mapa, gas: { ...cena, gases: cena.gases.map((g) => (g === alvo ? trocado(g) : g)) } }
}

export const efeitoDeGas: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'gas') return null
    const gas = gasDoMapa(mundo.mapa, efeito.alvo)
    return gas === undefined ? null : comoEsta(gas)
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'gas') return mundo
    if (passo.sentido === 'volta') {
      return passo.antes === 'ligado' || passo.antes === 'desligado' ? comMapa(mundo, comGas(mundo.mapa, efeito.alvo, passo.antes)) : mundo
    }
    return comMapa(mundo, comGas(mundo.mapa, efeito.alvo, efeito.valor === 'ligar' ? 'ligado' : 'desligado'))
  },
}
