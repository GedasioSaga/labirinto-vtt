/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 11 (fatia c): AVISAR. A frase vai a quem tocou (`valor` 'quemTocou', `alvo`
 * vazio) ou a quem está na sala `alvo` ('sala'), com um som de uma vez opcional. O efeito só deixa o evento `avisar`
 * no mundo; quem o executa é a sessão do mestre (fatia e: o recado de `scene.note` e o som pelos Sons ao vivo, que
 * PALPITE toca uma vez só como os efeitos curtos de lá). Sem frase e sem som, nada sai. Não tem volta: o que foi dito
 * foi dito.
 */
import { ID_DA_AUTOMACAO_MAX, cortarFrase } from '../limites'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comEvento, type EventoDaSessao, type MundoDaAutomacao } from '../mundo'

/** O som que vale: um id não vazio e dentro do teto; o resto é nenhum. */
function somQueVale(som: string | undefined): string | null {
  const limpo = som?.trim() ?? ''
  return limpo !== '' && limpo.length <= ID_DA_AUTOMACAO_MAX ? limpo : null
}

export const efeitoDeAviso: AplicadorDeEfeitos<MundoDaAutomacao> = {
  /** Nada a ler (''); a sala do aviso 'sala' que sumiu é alvo que sumiu. */
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'avisar') return null
    if (efeito.valor === 'sala' && !mundo.mapa.regions.some((r) => r.id === efeito.alvo)) return null
    return ''
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'avisar' || passo.sentido === 'volta') return mundo
    const frase = cortarFrase(efeito.frase.trim())
    const som = somQueVale(efeito.som)
    if (frase === '' && som === null) return mundo
    const evento: EventoDaSessao = {
      tipo: 'avisar',
      para: efeito.valor,
      ...(efeito.valor === 'sala' ? { salaId: efeito.alvo } : {}),
      frase,
      ...(som === null ? {} : { som }),
    }
    return comEvento(mundo, evento)
  },
}
