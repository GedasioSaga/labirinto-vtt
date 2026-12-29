/**
 * A casa aberta que o mestre redimensionou, ou levou para outro andar, deixa de ser casa do bairro, e a que ele apagou pela
 * sala leva o que havia dentro (P31): ele fica sabendo na hora.
 */
import { casaMostrada, casasAbertas } from '../../regras/cidade/abertas'
import { mapChangeCause, useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'

/** Liga a escuta; devolve o desligar. */
export function ligarAvisoDaSalaComum(): () => void {
  return useMapStore.subscribe((s, antes) => {
    const eram = casasAbertas(antes.map)
    const sao = casasAbertas(s.map)
    if (eram === sao || sao.length >= eram.length || s.map.id !== antes.map.id || mapChangeCause(s, antes) !== 'edit') return
    const ficaram = new Set(sao.map((a) => a.sala))
    const sairam = eram.filter((a) => !ficaram.has(a.sala))
    const viraram = sairam.filter((a) => s.map.regions.some((r) => r.id === a.sala)).length
    // Com a ferramenta do Bairro na mão, quem conta é o cartão dela.
    if (viraram < sairam.length && s.activeTool !== 'bairro' && sairam.some((a) => !casaMostrada(antes.map, a))) useToastStore.getState().push('info', 'A casa saiu com tudo o que havia dentro dela. Ctrl+Z traz de volta.', undefined, { chave: 'casa-apagada' })
    if (viraram === 0) return
    const texto = viraram === 1 ? 'Esta casa mudou de tamanho ou de andar e virou uma sala comum, fora do bairro.' : `${viraram} casas mudaram de tamanho ou de andar e viraram salas comuns, fora do bairro.`
    useToastStore.getState().push('info', texto, undefined, { chave: 'casa-virou-sala' })
  })
}
