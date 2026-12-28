import { useCallback, useSyncExternalStore } from 'react'

/**
 * O REGISTRO DA BATALHA ESTÁ ABERTO? (pedido do dono de 02/11/2026: "Painel fixo na tela", recolhível). Uma escolha só
 * neste aparelho para todo lugar que mostra o registro: o painel fixo do mapa, da Arena, da tela do jogador e do site, e
 * o pé da mesa encostada. Sem escolha guardada ele nasce aberto na janela em que cabe ao lado da luta e recolhido na
 * menor, onde cobriria o mapa.
 */

const CHAVE = 'labirinto:registro-da-batalha'
const ABERTO = 'aberto'
const RECOLHIDO = 'recolhido'
/** Abaixo disto o painel cobriria o menu da vez ou a fila de cartas. */
const LARGURA_QUE_CABE_PX = 1000
const ALTURA_QUE_CABE_PX = 700

/** A escolha desta sessão, para quando o navegador não deixa guardar (janela privada). */
let daSessao: boolean | null = null
const ouvintes = new Set<() => void>()

function guardado(): boolean | null {
  try {
    const valor = window.localStorage.getItem(CHAVE)
    return valor === ABERTO ? true : valor === RECOLHIDO ? false : null
  } catch {
    return null
  }
}

function registroAberto(): boolean {
  return guardado() ?? daSessao ?? (window.innerWidth >= LARGURA_QUE_CABE_PX && window.innerHeight >= ALTURA_QUE_CABE_PX)
}

function abrirRegistro(aberto: boolean): void {
  daSessao = aberto
  try {
    window.localStorage.setItem(CHAVE, aberto ? ABERTO : RECOLHIDO)
  } catch {
    // Sem armazenamento: vale só nesta sessão.
  }
  for (const ouvinte of ouvintes) ouvinte()
}

function ouvir(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  // A batalha em janela à parte divide a escolha com a janela principal.
  window.addEventListener('storage', ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener('storage', ouvinte)
  }
}

/** Desenhado sem janela (o HTML pronto dos testes): recolhido. */
const semJanela = () => false

/** Se o registro está aberto, e a troca (que vale em todo lugar e fica para a próxima vez). */
export function useRegistroAberto(): [aberto: boolean, trocar: () => void] {
  const aberto = useSyncExternalStore(ouvir, registroAberto, semJanela)
  const trocar = useCallback(() => abrirRegistro(!registroAberto()), [])
  return [aberto, trocar]
}
