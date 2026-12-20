import { useEffect, type RefObject } from 'react'
import { isEditableTarget } from '../lib/keymap'
import type { PastaAberta } from '../lib/pastasDeMapas'
import { avisarJogadoresDosBonecosSeparados } from '../net/mochilaNaSala'
import type { HostBridge } from '../net/hostBridge'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import { ouvirBonecosSeparados, useAdventureStore } from '../stores/adventureStore'
import { laserStrokeEnded, useLaserStore } from '../stores/laserStore'
import { useNoiseStore } from '../stores/noiseStore'
import { useNuvemStore } from '../stores/nuvemStore'
import { ligarSalaAAutomacao } from './automacaoNoApp'
import { campanhaLigadaDaPasta } from './salaNoLobbyDoApp'

/** O que os efeitos da sala aberta leem do App. */
export interface ContextoDaSalaAberta {
  noiseArmed: boolean
  hostBridgeRef: RefObject<HostBridge | null>
  salaNoLobbyRef: RefObject<SalaNoLobby | null>
}

/**
 * A SALA ABERTA no editor: o Escape que desarma o ruído, o fim do traço do
 * laser, o aviso dos bonecos separados da mochila, a sala do "Acionar agora"
 * da automação, fechar a sala e o Lobby ao sair do editor, e a sala que segue
 * a pasta publicada no Lobby. Saiu do App com os efeitos na mesma ordem.
 */
export function useSalaAbertaNoEditor({ noiseArmed, hostBridgeRef, salaNoLobbyRef }: ContextoDaSalaAberta) {
  // Ruído armado: Escape desarma sem disparar (fora de campo de texto, onde o Escape é da edição).
  useEffect(() => {
    if (!noiseArmed) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const alvo = event.target
      if (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      useNoiseStore.getState().setArmed(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [noiseArmed])
  // B2 — o `off` sai no fim do traço: soltar o botão, sair da janela ou desarmar (L e botão Laser).
  useEffect(
    () =>
      useLaserStore.subscribe((state, previous) => {
        if (laserStrokeEnded(previous, state)) hostBridgeRef.current?.laserOff()
      }),
    [],
  )
  // MOCHILA NA FICHA: a ficha com vários bonecos na cena deixa vazio o boneco que a mostrava — o jogador dono dele recebe o aviso também.
  useEffect(
    () =>
      ouvirBonecosSeparados((separadas) => {
        const ponte = hostBridgeRef.current
        if (ponte !== null) avisarJogadoresDosBonecosSeparados(ponte, separadas)
      }),
    [],
  )
  // A AUTOMAÇÃO DOS ACIONÁVEIS (fatia f): o "Acionar agora" do mestre avisa quem está na sala aberta.
  useEffect(() => {
    ligarSalaAAutomacao(() => hostBridgeRef.current)
    return () => ligarSalaAAutomacao(null)
  }, [])
  useEffect(
    () => () => {
      void salaNoLobbyRef.current?.fechar()
      void hostBridgeRef.current?.stop()
    },
    [],
  )
  // ENTRAR PELO LOBBY: outra pasta aberta, ou esta publicada (ou tirada) do
  // Lobby com a sala no ar: a sala segue a campanha de agora, ou sai do Lobby.
  useEffect(() => {
    const pastaDe = (state: { pasta: PastaAberta | null }) => (state.pasta === null ? null : state.pasta.pastaId)
    const pararDeOuvirAventura = useAdventureStore.subscribe((state, previous) => {
      if (pastaDe(state) !== pastaDe(previous)) void salaNoLobbyRef.current?.reconferir()
    })
    const pararDeOuvirNuvem = useNuvemStore.subscribe((state, previous) => {
      const pastaId = pastaDe(useAdventureStore.getState())
      if (pastaId !== null && campanhaLigadaDaPasta(state.campanhas, pastaId) !== campanhaLigadaDaPasta(previous.campanhas, pastaId)) void salaNoLobbyRef.current?.reconferir()
    })
    return () => {
      pararDeOuvirAventura()
      pararDeOuvirNuvem()
    }
  }, [])
}
