import { useEffect, useRef, useState } from 'react'
import { waitingLabel } from '../components/painelDaSala/textos'
import { subscribeToOpenings } from '../stores/adventureStore'
import { useLivroDaMesaStore } from '../stores/livroDaMesaStore'
import { useToastStore } from '../stores/toastStore'
import type { PlayerInfo } from '../tipos/rede'

/**
 * QUEM FICOU ESPERANDO PERSONAGEM NO MAPA NOVO (24/12/2026): Jogar com a mesa
 * aberta troca o mapa de todo mundo, e quem não tem ficha nele cai na tela de
 * espera. O Grupo já dizia, mas só para quem o abrisse. Depois de abrir um mapa,
 * o aviso fica até todos terem personagem, com o caminho para o Grupo. A
 * jogadora que entra depois já tem o aviso dela (`announceJoin`).
 */

/** Depois da abertura, o tempo de a mesa refazer a lista: o aviso não pisca com a lista do mapa de antes. */
const ASSENTAR_MS = 900
/** Passada esta janela, quem espera entrou agora: o aviso é o da entrada. */
const DA_ABERTURA_MS = 10_000

export function useAvisoDeQuemEspera(jogadores: readonly Pick<PlayerInfo, 'status'>[], noEditor: boolean, abrirOLivro: () => void): void {
  const [aberturaEm, setAberturaEm] = useState<number | null>(null)
  const aviso = useRef<string | null>(null)
  const abrir = useRef(abrirOLivro)
  useEffect(() => {
    abrir.current = abrirOLivro
  })
  useEffect(() => subscribeToOpenings(() => setAberturaEm(Date.now())), [])
  const esperando = jogadores.filter((jogador) => jogador.status === 'waiting').length

  useEffect(() => {
    const tirar = () => {
      if (aviso.current !== null) useToastStore.getState().dismiss(aviso.current)
      aviso.current = null
    }
    if (esperando === 0 || !noEditor) return tirar()
    if (aberturaEm === null) return
    const relogio = setTimeout(() => {
      const naTela = aviso.current !== null && useToastStore.getState().toasts.some((toast) => toast.id === aviso.current)
      if (!naTela && Date.now() - aberturaEm > DA_ABERTURA_MS) return
      aviso.current = useToastStore.getState().push('info', `${waitingLabel(esperando)} neste mapa.`, null, {
        chave: 'espera-personagem',
        actions: [
          {
            label: 'Abrir o Grupo',
            run: () => {
              useLivroDaMesaStore.getState().abrirPagina('grupo')
              abrir.current()
            },
          },
        ],
      })
    }, ASSENTAR_MS)
    return () => clearTimeout(relogio)
  }, [esperando, noEditor, aberturaEm])
}
