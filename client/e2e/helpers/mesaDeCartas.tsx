/**
 * A janela de um jogo de cartas de verdade, sozinha na página, sem rede: o `page.evaluate` importa este arquivo pelo
 * Vite e chama `porMesa`. O que a mão mandar fica em `lances`, na ordem.
 */
import { createRoot } from 'react-dom/client'
import { truco } from '../../src/lib/jogosDeMesa/truco'
import { uno } from '../../src/lib/jogosDeMesa/uno'
import { JanelaDoJogoDeMesa } from '../../src/minigames/mesa/JanelaDoJogoDeMesa'
import type { JogoDeMesaEstadoMessage } from '../../src/net/protocoloDoJogoDeMesa'

export const lances: unknown[] = []

/** Do jeito que chega pela rede: só JSON. */
const noFio = (x: unknown): ReturnType<typeof JSON.parse> => JSON.parse(JSON.stringify(x))

function estadoDoUno(): { mensagem: JogoDeMesaEstadoMessage; possiveis: readonly unknown[] } {
  const e = uno.comecar(2, 7)
  const mao = ['vd2.1', 'vd4.1', 'vd6.1', 'vd8.1', 'vm3.1', 'az5.1', 'cg.1']
  const usadas = new Set([...mao, 'vd9.1'])
  const sobras = [...e.maos.flat(), ...e.monte, ...e.descarte].filter((c) => !usadas.has(c))
  const mesa = { ...e, maos: [mao, sobras.slice(0, 7)], monte: sobras.slice(7), descarte: ['vd9.1'], cor: 'verde' as const, vez: 0, aPagar: 0, comprada: null, devendo: [], eventos: [] }
  const possiveis = uno.lancesValidos(mesa, 0)
  return { mensagem: { type: 'jogoDeMesa.estado', partida: 'p', jogo: 'uno', versao: 1, lugar: 0, nomes: ['Bia', 'Caio'], vez: 0, visao: noFio(uno.visaoDoLugar(mesa, 0)), lances: noFio(possiveis) }, possiveis }
}

function estadoDoTruco(): { mensagem: JogoDeMesaEstadoMessage; possiveis: readonly unknown[] } {
  const e = truco.comecar(2, 7)
  const mesa = { ...e, quemDeu: 1, vez: 0, abriu: 0 }
  const possiveis = truco.lancesValidos(mesa, 0)
  return { mensagem: { type: 'jogoDeMesa.estado', partida: 'p', jogo: 'truco', versao: 1, lugar: 0, nomes: ['Bia', 'Caio'], vez: 0, visao: noFio(truco.visaoDoLugar(mesa, 0)), lances: noFio(possiveis) }, possiveis }
}

export function porMesa(jogo: 'uno' | 'truco'): void {
  lances.length = 0
  document.body.innerHTML = '<div id="mesa-de-teste" class="pp-jogo-de-mesa"></div>'
  const chao = document.getElementById('mesa-de-teste')
  if (chao === null) return
  const { mensagem, possiveis } = jogo === 'uno' ? estadoDoUno() : estadoDoTruco()
  createRoot(chao).render(<JanelaDoJogoDeMesa estado={mensagem} onLance={(l) => lances.push(possiveis[l.indice])} onDesistir={() => undefined} onFechar={() => undefined} />)
}
