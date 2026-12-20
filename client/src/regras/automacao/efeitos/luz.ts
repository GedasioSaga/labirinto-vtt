/**
 * EFEITO 6, LUZ (fatia b): a luz `alvo` acende ou apaga (`Light.apagada`). Acesa grava como a luz de antes do campo
 * existir, sem a chave, como o estado do mundo faz (`lib/estadoDoMundo.ts`, `luzNoEstado`).
 *
 * O `antes` é 'acesa' ou 'apagada' (`efeitoDaLuz`); a volta o devolve. Luz apagada do mapa (sumiu): nada muda.
 */
import { efeitoDaLuz, isEfeitoNaLuz } from '../../../lib/estadoDoMundo'
import type { EfeitoNaLuz, Light, MapData } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

function luzNoEfeito(luz: Light, efeito: EfeitoNaLuz): Light {
  if (efeitoDaLuz(luz) === efeito) return luz
  if (efeito === 'apagada') return { ...luz, apagada: true }
  const { apagada: _fora, ...acesa } = luz
  return acesa
}

function comLuz(mapa: MapData, id: string, efeito: EfeitoNaLuz): MapData {
  const luz = mapa.lights.find((l) => l.id === id)
  if (luz === undefined) return mapa
  const nova = luzNoEfeito(luz, efeito)
  return nova === luz ? mapa : { ...mapa, lights: mapa.lights.map((l) => (l === luz ? nova : l)) }
}

export const efeitoDeLuz: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'luz') return null
    const luz = mundo.mapa.lights.find((l) => l.id === efeito.alvo)
    return luz === undefined ? null : efeitoDaLuz(luz)
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'luz') return mundo
    const alvo: EfeitoNaLuz | null = passo.sentido === 'ida' ? (efeito.valor === 'acender' ? 'acesa' : 'apagada') : isEfeitoNaLuz(passo.antes) ? passo.antes : null
    return alvo === null ? mundo : comMapa(mundo, comLuz(mundo.mapa, efeito.alvo, alvo))
  },
}
