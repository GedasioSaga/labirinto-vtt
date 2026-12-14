import { temPonteDoApp } from '../foraDoApp'
import { criarPonto, ErroDosPontos, type CodigoDoErroDosPontos } from './ponteDosPontos'

/**
 * QUEM SALVA PEDE, E SEGUE A VIDA (0.6.40, "Voltar no tempo"). O pedido não devolve
 * promessa de propósito: ninguém pode esperar o ponto nem falhar por causa dele. O
 * que foi salvo já está no disco quando o pedido é feito.
 *
 * Um Salvar grava vários arquivos (as cenas, a aventura, as fichas, a batalha), e
 * quem mexe numa ficha grava várias vezes seguidas: a calmaria junta tudo num ponto.
 */
const CALMARIA_MS = 1000

type MotivoDoPedido = 'salvar' | 'abrir'

/** Só estes o mestre precisa saber: pedem uma ação dele. Os outros passam sozinhos no próximo Salvar. */
const AVISAM: ReadonlySet<CodigoDoErroDosPontos> = new Set<CodigoDoErroDosPontos>(['sem_espaco', 'teto'])

/** O pedido que ainda não foi ao Rust; `null` = nenhum. */
let esperando: MotivoDoPedido | null = null
let calmaria: ReturnType<typeof setTimeout> | null = null
let criando = false
/** O que já foi dito nesta sessão: o código de cada falha e o texto de cada aviso. */
const jaAvisados = new Set<string>()
let avisar: ((texto: string) => void) | null = null

/** Quem mostra o aviso ao mestre (o app liga na pilha de avisos dele: `lib/` não importa store). */
export function ligarAvisoDosPontos(mostrar: (texto: string) => void): void {
  avisar = mostrar
}

/** Pede um ponto da campanha. Fora do app não faz nada; nunca lança. */
export function pedirPonto(motivo: MotivoDoPedido): void {
  if (!temPonteDoApp()) return
  // O Salvar vence a abertura na mesma calmaria: é ele que o mestre reconhece na lista.
  if (esperando !== 'salvar') esperando = motivo
  if (calmaria !== null) clearTimeout(calmaria)
  calmaria = setTimeout(() => {
    calmaria = null
    // Com um ponto sendo criado, o pedido fica em `esperando` e quem está criando o pega no fim.
    if (!criando) void criarOsPedidos()
  }, CALMARIA_MS)
}

/** Um ponto por vez. Pedido que ainda está na calmaria espera a vez dela: o timer chama de novo. */
async function criarOsPedidos(): Promise<void> {
  criando = true
  while (esperando !== null && calmaria === null) {
    const motivo = esperando
    esperando = null
    try {
      const criacao = await criarPonto(motivo)
      for (const aviso of criacao?.avisos ?? []) avisarUmaVez(aviso, aviso)
    } catch (erro) {
      if (erro instanceof ErroDosPontos && AVISAM.has(erro.codigo)) avisarUmaVez(erro.codigo, erro.mensagem)
    }
  }
  criando = false
}

function avisarUmaVez(chave: string, texto: string): void {
  if (avisar === null || jaAvisados.has(chave)) return
  jaAvisados.add(chave)
  avisar(texto)
}
