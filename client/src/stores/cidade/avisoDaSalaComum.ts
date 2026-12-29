/** A casa aberta que o mestre redimensionou, ou levou para outro andar, deixa de ser casa do bairro (P31): ele fica sabendo na hora. */
import { casasAbertas } from '../../regras/cidade/abertas'
import { mapChangeCause, useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'

/** Liga a escuta; devolve o desligar. */
export function ligarAvisoDaSalaComum(): () => void {
  return useMapStore.subscribe((s, antes) => {
    const eram = casasAbertas(antes.map)
    const sao = casasAbertas(s.map)
    if (eram === sao || sao.length >= eram.length || s.map.id !== antes.map.id || mapChangeCause(s, antes) !== 'edit') return
    const ficaram = new Set(sao.map((a) => a.sala))
    const viraram = eram.filter((a) => !ficaram.has(a.sala) && s.map.regions.some((r) => r.id === a.sala)).length
    if (viraram === 0) return
    const texto = viraram === 1 ? 'Esta casa mudou de tamanho ou de andar e virou uma sala comum, fora do bairro.' : `${viraram} casas mudaram de tamanho ou de andar e viraram salas comuns, fora do bairro.`
    useToastStore.getState().push('info', texto, undefined, { chave: 'casa-virou-sala' })
  })
}
