import { useId, useRef } from 'react'
import { readTokenWatch } from '../../lib/npcWatch'
import type { Token } from '../../types/map'
import { ControleParado } from '../controleParado/ControleParado'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { TokenWatchControls, type TokenWatchControlsProps } from '../TokenWatchControls'
import { NOME_DO_JEITO } from '../vida/rotulosDaVida'
import * as R from './rotulosDoAndaEVigia'

export interface AoVerUmJogadorProps {
  token: Token
  /** A de jogador não vira Guarda. */
  podeTerDia: boolean
  /** O dia dele já está aberto logo acima: o "Ao flagrar" está à vista. */
  diaAberto: boolean
  vigia: Omit<TokenWatchControlsProps, 'watch'>
  aoVerODia: () => void
  /** "Fazer correr atrás": quem chama dá o jeito Guarda e mostra o "Ao flagrar". */
  aoCorrerAtras: () => void
}

/**
 * AO VER UM JOGADOR: a vigia só avisa (? ou !) e a ficha não sai do lugar. Quem corre atrás é o Guarda, e o caminho até ele
 * mora aqui, ao lado da vigia, com o que muda dito antes do clique.
 */
export function AoVerUmJogador({ token, podeTerDia, diaAberto, vigia, aoVerODia, aoCorrerAtras }: AoVerUmJogadorProps) {
  const tituloId = useId()
  const secao = useRef<HTMLElement>(null)
  const watch = readTokenWatch(token.vigia)
  const jeito = token.vida?.jeito
  return (
    <section ref={secao} className="lb-anda__ver" aria-labelledby={tituloId}>
      <h3 id={tituloId} className="lb-eyebrow">
        {R.AO_VER_UM_JOGADOR}
      </h3>
      <TokenWatchControls watch={watch} {...vigia} />
      {jeito === 'guarda' ? (
        <>
          <Nota ir={diaAberto ? undefined : { rotulo: R.VER_O_DIA_DELE, onClick: aoVerODia }}>{R.E_GUARDA}</Nota>
          {watch !== null && (
            <ControleParado botao={R.DESLIGAR_A_VIGIA} aoResolver={() => vigia.onWatchChange(null)} controle={secao}>
              {R.VIGIA_CALADA}
            </ControleParado>
          )}
        </>
      ) : (
        <>
          <Nota>{watch === null ? R.VIGIA_DESLIGADA : R.VIGIA_LIGADA}</Nota>
          {podeTerDia && (
            <>
              <Botao tamanho="p" onClick={aoCorrerAtras}>
                {R.FAZER_CORRER_ATRAS}
              </Botao>
              <Nota>{jeito === undefined ? R.VIRA_GUARDA : R.trocaPorGuarda(NOME_DO_JEITO[jeito])}</Nota>
            </>
          )}
        </>
      )}
    </section>
  )
}
