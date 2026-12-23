import { useSyncExternalStore } from 'react'
import { assinarFalhasDosVideos, falhaDoVideo, fraseDaFalhaDoVideo } from '../../lib/sons/youtube/falhasDoYoutube'
import { videoDaFonte } from '../../lib/sons/youtube/refDoYoutube'

/**
 * SOM DO YOUTUBE NUM LUGAR (23/12/2026): embaixo de "Qual som", o que muda por ele vir do YouTube e, se o vídeo não tocou
 * aqui ou na tela de um jogador, por quê. Som que não é do YouTube não mostra nada. O som do aviso (Ao acionar) mostra só
 * a falha (`FalhaDoSomDoYoutube`).
 */

/** `lb-field__hint--fixa`: é aviso, não explicação; fica à vista inteiro. */
const AVISO = 'lb-field__hint lb-field__hint--fixa'

export function FalhaDoSomDoYoutube({ fonte }: { fonte: string }) {
  const video = videoDaFonte(fonte)
  const falha = useSyncExternalStore(assinarFalhasDosVideos, () => falhaDoVideo(video))
  return falha === null ? null : (
    <p className={AVISO} role="status">
      {fraseDaFalhaDoVideo(falha)}
    </p>
  )
}

export function SomDoYoutubeNoLugar({ fonte, naSala }: { fonte: string; naSala: boolean }) {
  if (videoDaFonte(fonte) === null) return null
  return (
    <>
      <p className={AVISO}>
        {naSala ? 'Som do YouTube: atrás da porta ele só fica mais baixo, sem abafar. ' : 'Som do YouTube. '}
        Cada jogador ouve um por vez, o mais alto, e precisa de internet.
      </p>
      <FalhaDoSomDoYoutube fonte={fonte} />
    </>
  )
}
