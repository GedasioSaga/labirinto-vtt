import { useEffect, type RefObject } from 'react'
import type { HostBridge } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import { guardarJogadoresNaMesa, useImagemAosJogadores } from '../stores/imagemAosJogadoresStore'

/** "Mostrar esta imagem" do Prelúdio (28/12/2026): quem está na mesa, e a ponte da sala por onde a imagem sai. */
export function useImagemAosJogadoresNoApp(hostBridgeRef: RefObject<HostBridge | null>, roomPlayers: readonly PlayerInfo[]): void {
  useEffect(() => {
    guardarJogadoresNaMesa(roomPlayers.map(({ playerId, name, connected, status }) => ({ id: playerId, nome: name, agora: connected && status === 'playing' })))
  }, [roomPlayers])
  useEffect(() => {
    useImagemAosJogadores.setState({
      mandar: (imagem, para) => hostBridgeRef.current?.mandarImagemDoMestre(imagem, '', para === 'todos' ? { abrirImagem: true } : { sussurroA: para.so, abrirImagem: true }) ?? Promise.resolve('falhou'),
    })
    return () => useImagemAosJogadores.setState({ mandar: null })
  }, [hostBridgeRef])
}
