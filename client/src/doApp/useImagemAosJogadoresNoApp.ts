import { useEffect, type RefObject } from 'react'
import type { HostBridge } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import { guardarJogadoresNaMesa, useImagemAosJogadores } from '../stores/imagemAosJogadoresStore'

/** "Mostrar esta imagem" do Prelúdio (28/12/2026): quem está na mesa, e a ponte da sala por onde a imagem sai. */
export function useImagemAosJogadoresNoApp(hostBridgeRef: RefObject<HostBridge | null>, roomPlayers: readonly PlayerInfo[]): void {
  useEffect(() => {
    // No "Volto já" a página dela não abre a imagem, só a guarda no chat (`player/conexao/imagemMostrada.ts`).
    guardarJogadoresNaMesa(roomPlayers.map(({ playerId, name, connected, status, away }) => ({ id: playerId, nome: name, agora: connected && status === 'playing' && away !== true })))
  }, [roomPlayers])
  useEffect(() => {
    useImagemAosJogadores.setState({
      mandar: (imagem, para) => hostBridgeRef.current?.mandarImagemDoMestre(imagem, '', para === 'todos' ? { abrirImagem: true } : { sussurroA: para.so, abrirImagem: true }) ?? Promise.resolve('falhou'),
    })
    return () => useImagemAosJogadores.setState({ mandar: null })
  }, [hostBridgeRef])
}
