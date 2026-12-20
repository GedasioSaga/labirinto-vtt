/**
 * EFEITO 1, TROCAR ESTADO (fatia b): o estado da aventura `alvo` passa a `valor`. A regra é a do estado do mundo
 * (`lib/estadoDoMundo.ts`): `comValorAtual` troca o valor e `aplicarEstadoNoMapa` grava o efeito nas portas, pinos,
 * zonas e luzes amarrados da cena do acionável, na ordem da lista. O resto do `trocarEstadoDoMundo` da aventura (as
 * outras cenas carregadas e a rotina do NPC) mora fora da regra pura: vai como evento `estado` a quem roda o mundo.
 *
 * O `antes` é o valor do estado na hora da ida; a volta o devolve. Estado apagado, ou valor que deixou de ser dele:
 * nada muda e nada vai à lista de eventos.
 */
import { aplicarEstadoNoMapa, comValorAtual } from '../../../lib/estadoDoMundo'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comEvento, type MundoDaAutomacao } from '../mundo'

export const efeitoDeEstado: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'estado') return null
    const estado = mundo.estados.find((e) => e.id === efeito.alvo)
    return estado === undefined ? null : estado.atual
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'estado') return mundo
    const valor = passo.sentido === 'ida' ? efeito.valor : passo.antes
    const estados = comValorAtual(mundo.estados, efeito.alvo, valor)
    if (estados === null) return mundo
    const mapa = aplicarEstadoNoMapa(mundo.mapa, efeito.alvo, valor)
    return comEvento({ ...mundo, estados, mapa }, { tipo: 'estado', estadoId: efeito.alvo, valor })
  },
}
