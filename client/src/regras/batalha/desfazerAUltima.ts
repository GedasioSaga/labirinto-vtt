import type { CausaDaLinha, LinhaDoRegistro, Reversao } from '../../lib/batalha/doRegistro/tipos'

/**
 * QUAL É A ÚLTIMA COISA QUE O DESFAZER VOLTA (pedido do dono de 02/11/2026: "a parte de desfazer"). Um botão só, e o
 * Ctrl+Z, em vários lugares: a mesa encostada, a janela à parte e a Arena. A resposta mora aqui para todos dizerem o mesmo.
 *
 * Puro: sem store, sem rede, sem tela.
 */

/**
 * O que o próximo Ctrl+Z do mestre volta: um passo do mapa ou uma linha da batalha. `parado` = a próxima dele seria a
 * passagem de vez `texto`, mas um jogador já jogou depois dela (`vezJaJogada`): a tecla não mexe em nada.
 */
export interface ProximoCtrlZ {
  onde: 'mapa' | 'batalha' | 'parado'
  texto: string
}

/** A frase que avisa antes, no pé da mesa e no registro fixo; `null` = nada a voltar. */
export function fraseDoCtrlZ(proximo: ProximoCtrlZ | null): string | null {
  if (proximo === null) return null
  if (proximo.onde === 'parado') return 'Ctrl+Z não volta a vez: um jogador já jogou depois dela'
  return `Ctrl+Z desfaz ${proximo.onde === 'mapa' ? 'no mapa' : 'na batalha'}: ${proximo.texto}`
}

/**
 * A HORA DE CADA PASSO DO MAPA, numa lista ao lado da pilha dele (`past`), que não guarda hora. `antes` e `depois` são a
 * pilha antes e depois da mudança:
 * - um a mais: passo novo, feito `agora`;
 * - um a menos: o Ctrl+Z tirou o de cima;
 * - o mesmo tanto e tudo andou um lugar: a pilha estava no teto, o passo novo empurrou o mais velho para fora;
 * - o mesmo tanto sem andar: a mudança de um jogador entrou em cada passo, que segue sendo o mesmo;
 * - outro tanto: é a pilha de outro mapa, e ninguém sabe a hora (0 = mais velho que tudo).
 */
export function quandoDosPassos(quando: readonly number[], antes: readonly unknown[], depois: readonly unknown[], agora: number): readonly number[] {
  if (depois.length === antes.length + 1) return [...quando, agora]
  if (depois.length === antes.length - 1) return quando.slice(0, -1)
  if (depois.length !== antes.length) return depois.map(() => 0)
  const andou = depois.length > 1 && depois[depois.length - 2] === antes[antes.length - 1]
  return andou ? [...quando.slice(1), agora] : quando
}

/** As linhas que o Desfazer de `reversao` leva junto: o fim da vez, as condições e o "Não reagiu" da vez que passou, e o golpe que nasceu com ela. */
function linhasQueSaemJunto(reversao: Reversao): readonly string[] {
  if (reversao.tipo === 'composta') return reversao.partes.flatMap(linhasQueSaemJunto)
  if (reversao.tipo === 'linhaJunto') return [reversao.linhaId]
  if (reversao.tipo === 'vez') return [...(reversao.juntas ?? []), ...(reversao.fechados ?? [])]
  return []
}

/** Foi o mestre que fez, e não só assinou: a linha sozinha e a que a jogada de um jogador causou têm ele de autor. */
export function ehGestoDoMestre({ autor, causa }: { autor: { tipo: 'mestre' | 'jogador' }; causa?: CausaDaLinha }): boolean {
  return autor.tipo === 'mestre' && causa === undefined
}

/**
 * A linha mais nova ainda de pé, pulando as automáticas de outra (elas saem com a dona: desfazer a vez que passou é um
 * clique, e não um por linha que a virada escreveu) e as sozinhas (a aura escreveria a dela de novo na mesma hora, e o
 * botão ficava preso nela). `soDoMestre`: só gesto dele, porque o Ctrl+Z do mestre nunca tira a jogada de ninguém.
 * `null` = nada a desfazer.
 */
export function ultimaLinhaQueSeDesfaz(registro: readonly LinhaDoRegistro[], { soDoMestre = false }: { soDoMestre?: boolean } = {}): LinhaDoRegistro | null {
  const dePe = registro.filter((linha) => linha.desfeita === undefined)
  const comADona = new Set(dePe.flatMap((linha) => linhasQueSaemJunto(linha.reversao)))
  for (let i = dePe.length - 1; i >= 0; i -= 1) {
    const linha = dePe[i]
    if (linha !== undefined && linha.causa !== 'sozinha' && !comADona.has(linha.id) && (!soDoMestre || ehGestoDoMestre(linha))) return linha
  }
  return null
}

/**
 * A `linha` passou a vez e um jogador já jogou depois dela. Voltar a vez devolve as ações de antes, e o que a jogada dele
 * gastou sumiria com a linha dela ainda de pé. O ajuste da própria ficha (`ficha`) não gasta ação: não conta.
 */
export function vezJaJogada(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): boolean {
  if (linha.reversao.tipo !== 'vez') return false
  const comEla = new Set(linhasQueSaemJunto(linha.reversao))
  return registro.some((outra) => outra.seq > linha.seq && outra.desfeita === undefined && outra.tipo !== 'ficha' && (outra.autor.tipo === 'jogador' || outra.causa === 'jogador') && !comEla.has(outra.id))
}
