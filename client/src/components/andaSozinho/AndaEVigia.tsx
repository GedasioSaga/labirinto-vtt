import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { readTokenPatrol } from '../../lib/npcPatrol'
import { andarPelosRadios, movimentoReduzido } from '../../lib/primitivosDaTela'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useRotinaAndandoStore } from '../../stores/rotinaAndandoStore'
import type { Token } from '../../types/map'
import { ControleParado } from '../controleParado/ControleParado'
import { Nota } from '../grimorio/Nota'
import { irParaOMestre } from '../livro/irPara'
import { TokenPatrolControls, type TokenPatrolControlsProps } from '../TokenPatrolControls'
import type { TokenWatchControlsProps } from '../TokenWatchControls'
import { DiaDaFichaControls } from '../vida/DiaDaFichaControls'
import { TIRAR_DO_DIA } from '../vida/rotulosDaVida'
import { AoVerUmJogador } from './AoVerUmJogador'
import { escolhaInicial, marcaDe, type Andar, type ComoAFichaAnda } from './oQueVale'
import * as R from './rotulosDoAndaEVigia'
import './andaSozinho.css'

export interface AndaEVigiaProps {
  token: Token
  /** A ficha pode viver o dia dele (a de jogador não). */
  podeTerDia: boolean
  patrulha: Omit<TokenPatrolControlsProps, 'patrol' | 'embutido'>
  /** O `RotinaDaFichaControls` ligado à aventura; sem aventura não há rotina, e a linha não entra. */
  rotinaDaFicha?: ReactNode
  vigia: Omit<TokenWatchControlsProps, 'watch'>
}

/**
 * ANDA E VIGIA: a patrulha, a rotina, o dia dele e a vigia num cartão só. As três primeiras moravam em três cartões, e com o
 * dia dele as outras duas paravam sem dizer nada. As linhas do alto dizem o que cada uma faz e qual vale agora; escolher uma
 * só a abre embaixo, não a liga nem apaga outra. Vai com `key={token.id}`: a linha aberta é a de cada ficha.
 */
export function AndaEVigia({ token, podeTerDia, patrulha, rotinaDaFicha, vigia }: AndaEVigiaProps) {
  const baseId = useId()
  const rotinaAndando = useRotinaAndandoStore((s) => s.andando.has(token.id))
  const semEstados = useAdventureStore((s) => (s.adventure?.estados ?? []).length === 0)
  const rota = readTokenPatrol(token.patrulha)
  const como: ComoAFichaAnda = { rota, patrulhando: patrulha.patrulhando === true, temRotina: token.rotina !== undefined, rotinaAndando, vida: token.vida }
  // A ficha que virou de jogador com o dia dele ainda o tem: a linha fica, porque é nela que se tira.
  const comDia = podeTerDia || token.vida !== undefined
  const linhas: readonly Andar[] = ['patrulha', ...(rotinaDaFicha === undefined ? [] : (['rotina'] as const)), ...(comDia ? (['dia'] as const) : [])]
  const [escolha, setEscolha] = useState<Andar>(() => escolhaInicial(como))
  const aberta = linhas.includes(escolha) ? escolha : 'patrulha'
  const grupo = useRef<HTMLDivElement>(null)
  const corpo = useRef<HTMLFieldSetElement>(null)
  // "Fazer correr atrás" abre o dia dele acima do botão: o foco e a vista vão ao "Ao flagrar", onde se vê o que mudou.
  const [mostrarAoFlagrar, setMostrarAoFlagrar] = useState(false)
  useEffect(() => {
    if (!mostrarAoFlagrar) return
    setMostrarAoFlagrar(false)
    const marcado = corpo.current?.querySelector<HTMLElement>('.lb-guarda-na-ficha [role="radio"][aria-checked="true"]')
    marcado?.focus({ preventScroll: true })
    marcado?.scrollIntoView?.({ block: 'center', behavior: movimentoReduzido() ? 'auto' : 'smooth' })
  }, [mostrarAoFlagrar])

  const correrAtras = () => {
    useMapStore.getState().darJeito(token.id, 'guarda')
    setEscolha('dia')
    setMostrarAoFlagrar(true)
  }

  // O link some com a linha aberta: o foco vai à escolha.
  const verODia = () => {
    setEscolha('dia')
    requestAnimationFrame(() => grupo.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
  }

  const guardada = token.vida !== undefined && aberta !== 'dia'
  return (
    <div className="lb-anda">
      <div>
        <span id={`${baseId}-como`} className="lb-eyebrow">
          {R.COMO_ANDA}
        </span>
        <div ref={grupo} className="lb-anda__linhas" role="radiogroup" aria-labelledby={`${baseId}-como`} onKeyDown={andarPelosRadios}>
          {linhas.map((andar) => {
            const marca = marcaDe(andar, como)
            const id = `${baseId}-${andar}`
            return (
              <button
                key={andar}
                type="button"
                role="radio"
                aria-checked={aberta === andar}
                aria-labelledby={`${id}-nome${marca === null ? '' : ` ${id}-marca`}`}
                aria-describedby={`${id}-frase`}
                tabIndex={aberta === andar ? 0 : -1}
                className="lb-anda__linha"
                onClick={() => setEscolha(andar)}
              >
                <span className="lb-anda__bola" aria-hidden="true" />
                <span id={`${id}-nome`} className="lb-anda__nome">
                  {R.NOME_DO_ANDAR[andar]}
                </span>
                {marca !== null && (
                  <span id={`${id}-marca`} className="lb-anda__marca" data-marca={marca}>
                    {R.NOME_DA_MARCA[marca]}
                  </span>
                )}
                <span id={`${id}-frase`} className="lb-anda__frase">
                  {R.FRASE_DO_ANDAR[andar]}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {guardada && (
        <ControleParado botao={TIRAR_DO_DIA} aoResolver={() => useMapStore.getState().tirarDoDiaDele(token.id)} controle={grupo}>
          {marcaDe(aberta, como) === null ? R.VAZIA_COM_O_DIA : R.GUARDADA}
        </ControleParado>
      )}
      <fieldset ref={corpo} className="lb-anda__corpo" disabled={guardada} aria-label={R.NOME_DO_ANDAR[aberta]}>
        {aberta === 'patrulha' && <TokenPatrolControls patrol={rota} {...patrulha} embutido />}
        {aberta === 'rotina' && rotinaDaFicha}
        {aberta === 'dia' && <DiaDaFichaControls token={token} />}
      </fieldset>
      {/* Fora do corpo: guardada, ele fica desligado, e o link tem de levar mesmo assim. */}
      {aberta === 'rotina' && token.rotina === undefined && semEstados && <Nota ir={{ rotulo: R.IR_PARA_AVENTURA, onClick: irParaOMestre('aventura') }}>{R.ESTADOS_NA_AVENTURA}</Nota>}
      <AoVerUmJogador token={token} podeTerDia={podeTerDia} diaAberto={aberta === 'dia'} vigia={vigia} aoVerODia={verODia} aoCorrerAtras={correrAtras} />
    </div>
  )
}
