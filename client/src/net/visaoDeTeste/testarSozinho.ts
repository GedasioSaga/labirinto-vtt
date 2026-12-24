import type { JogoDoMinigame } from '../../minigames/tipos'
import type { ControladorDaVisao } from './visaoDeTeste'

/**
 * "TESTAR SOZINHO" (24/12/2026): um clique abre a Visão de jogador e o jogo
 * começa nela. Antes o botão só abria a janela e mandava chamar a ficha pelo
 * nome dela, que a lista mostra com o nome do dono; e no jogo que o jogador
 * começa no selo nem havia botão de chamar.
 *
 * Quem chama é esta função, pela ponte de TESTE, assim que o jogador de teste
 * entra. A dança ainda espera o "Começar" do mestre: aqui ela começa quando
 * ele fica pronto.
 */

/** Os jogos que a Visão de jogador roda sozinha. */
export type JogoQueSeTesta = Extract<JogoDoMinigame, 'danca' | 'pesca' | 'tiro'>

type Visao = Pick<ControladorDaVisao, 'estado' | 'assinar' | 'abrir' | 'mostrar' | 'ponte'>

/** O que ainda espera em cada controlador: o clique noutro jogo larga a espera do primeiro. */
const esperas = new WeakMap<Visao, () => void>()

/** A sessão do convite que saiu; `null` = nenhum (a ficha já está no jogo, ou a janela fechou). */
function chamar(visao: Visao, pinId: string, jogo: JogoQueSeTesta, playerId: string): string | null {
  const ponte = visao.ponte()
  if (ponte === null) return null
  const convidar = jogo === 'danca' ? ponte.convidarParaDanca : jogo === 'pesca' ? ponte.convidarParaPesca : ponte.convidarParaTiro
  const convite = convidar(pinId, [playerId])
  return convite !== null && convite.ok ? convite.sessao : null
}

/** `tokenId` só vale com a janela fechada: aberta, segue a ficha que o mestre escolheu nela. */
export function testarSozinho(visao: Visao, alvo: { pinId: string; jogo: JogoQueSeTesta }, tokenId: string): void {
  const { pinId, jogo } = alvo
  esperas.get(visao)?.()
  let chamou = false
  let dancaChamada: string | null = null
  const conferir = () => {
    const { aberta, jogadores, danca } = visao.estado()
    if (!aberta) {
      largar()
      return
    }
    const jogador = jogadores[0]
    if (jogador === undefined) return
    if (!chamou) {
      chamou = true
      // Fora do aviso da ponte: ela ainda está mandando a entrada do jogador.
      setTimeout(() => {
        const sessao = chamar(visao, pinId, jogo, jogador.playerId)
        if (jogo === 'danca' && sessao !== null) dancaChamada = sessao
        else largar()
      }, 0)
      return
    }
    // Só a dança segue ouvindo, até a ficha ficar pronta (ou a dança dela acabar).
    if (danca === null || danca.sessao !== dancaChamada) return
    if (danca.fase === 'convite' && danca.participantes.some((p) => p.status === 'pronto')) {
      largar()
      setTimeout(() => visao.ponte()?.comecarDanca(), 0)
    } else if (danca.fase !== 'convite') largar()
  }
  const parar = visao.assinar(conferir)
  const largar = () => {
    parar()
    if (esperas.get(visao) === largar) esperas.delete(visao)
  }
  esperas.set(visao, largar)
  if (visao.estado().aberta) visao.mostrar()
  else visao.abrir(tokenId)
  conferir()
}
