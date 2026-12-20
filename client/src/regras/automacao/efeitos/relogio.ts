/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 10 (fatia c): O RELÓGIO (o cronômetro `alvo` da mesa, `regras/cronometro.ts`).
 * - `somar`: soma `segundos` ao que falta, como o +30 s / −30 s do mestre (`ajustarCronometro`); negativo tira. Na
 *   cola do esgoto, "andar 1 segmento" é −60 s e "voltar 1" é +60 s. A volta tira o que somou (`comoVolta`
 *   'contrario'), contado no instante da volta: o tempo que correu entre as duas fica corrido.
 * - `comecar` e `pausar`: a ida guarda 'rodando' ou 'pausado', e a volta o devolve.
 * O relógio é estado do mundo (`MundoDaAutomacao.cronometros`), não evento: quem roda o mundo leva a lista à mesa.
 */
import { ajustarCronometro, comecarCronometro, estaRodando, pausarCronometro, restanteEm, type Cronometro } from '../../cronometro'
import { limitarNaFaixa } from '../../faixa'
import type { AplicadorDeEfeitos } from '../aplicador'
import { SEGUNDOS_DO_RELOGIO } from '../limites'
import type { MundoDaAutomacao } from '../mundo'

const MS_POR_S = 1000

/** O mundo com o cronômetro `id` trocado; o MESMO mundo quando ele não mudou (ou sumiu). */
function comRelogio(mundo: MundoDaAutomacao, id: string, trocar: (c: Cronometro) => Cronometro): MundoDaAutomacao {
  const atual = mundo.cronometros.find((c) => c.id === id)
  if (atual === undefined) return mundo
  const novo = trocar(atual)
  return novo === atual ? mundo : { ...mundo, cronometros: mundo.cronometros.map((c) => (c === atual ? novo : c)) }
}

const rodandoOuNao = (rodando: boolean, agoraMs: number) => (c: Cronometro): Cronometro =>
  rodando ? comecarCronometro(c, agoraMs) : pausarCronometro(c, agoraMs)

export const efeitoDeRelogio: AplicadorDeEfeitos<MundoDaAutomacao> = {
  /** `somar` guarda o que falta (ms), só para ler; `comecar` e `pausar` guardam 'rodando' ou 'pausado'. */
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'relogio') return null
    const relogio = mundo.cronometros.find((c) => c.id === efeito.alvo)
    if (relogio === undefined) return null
    if (efeito.valor === 'somar') return String(restanteEm(relogio, mundo.agoraMs))
    return estaRodando(relogio) ? 'rodando' : 'pausado'
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'relogio') return mundo
    const agoraMs = mundo.agoraMs
    if (efeito.valor === 'somar') {
      const somaMs = limitarNaFaixa(efeito.segundos ?? SEGUNDOS_DO_RELOGIO.padrao, SEGUNDOS_DO_RELOGIO) * MS_POR_S
      const deltaMs = passo.sentido === 'volta' ? -somaMs : somaMs
      return comRelogio(mundo, efeito.alvo, (c) => ajustarCronometro(c, deltaMs, agoraMs))
    }
    if (passo.sentido === 'volta') {
      return passo.antes === 'rodando' || passo.antes === 'pausado' ? comRelogio(mundo, efeito.alvo, rodandoOuNao(passo.antes === 'rodando', agoraMs)) : mundo
    }
    return comRelogio(mundo, efeito.alvo, rodandoOuNao(efeito.valor === 'comecar', agoraMs))
  },
}
