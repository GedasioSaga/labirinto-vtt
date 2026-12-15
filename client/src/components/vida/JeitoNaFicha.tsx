import { useId, useState } from 'react'
import { temCone } from '../../lib/vida/cones'
import { jeitoSalvoDaVida, nomeDoJeitoSalvo } from '../../regras/vida/meusJeitos'
import { rondaDoDia } from '../../regras/vida/ronda'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Token } from '../../types/map'
import { ATENCOES_DO_GUARDA, type VidaDaFicha } from '../../types/mapa/vida'
import { GuardaNaFicha } from './GuardaNaFicha'
import { LapisDaRonda } from './LapisDaRonda'
import { NOME_DO_JEITO } from './rotulosDaVida'
import {
  CANCELAR,
  COR_DO_JEITO,
  COR_DO_JEITO_VOLTA,
  DICA_DO_CONE,
  GUARDAR,
  GUARDAR_JEITO,
  jeitoGuardado,
  NOME_DA_ATENCAO,
  ROTULO_DA_ATENCAO,
  ROTULO_DA_COR,
  ROTULO_DO_CONE,
  ROTULO_DO_NOME_DO_JEITO,
  ROTULO_DOS_AJUSTES,
  veioDe,
} from './rotulosDosJeitos'
import './jeitos.css'

export interface JeitoNaFichaProps {
  token: Token
  vida: VidaDaFicha
}

/** A cor da ficha na tela do mestre: a dela, ou a do jeito. */
export function corDaFicha(vida: VidaDaFicha): string | null {
  return vida.cor ?? (vida.jeito === undefined ? null : COR_DO_JEITO[vida.jeito])
}

/** "Guardar em Meus jeitos": o nome nasce sugerido ("Guarda do Tomé"); Enter guarda, Esc desiste. */
function GuardarJeito({ token, vida }: JeitoNaFichaProps) {
  const campoId = useId()
  const meus = useAdventureStore((state) => state.adventure?.jeitos)
  const [nome, setNome] = useState<string | null>(null)
  const jeito = vida.jeito
  if (jeito === undefined || vida.dia === undefined) return null
  const sugerido = () => nomeDoJeitoSalvo(token.name, NOME_DO_JEITO[jeito], meus ?? [])
  const guardar = () => {
    if (nome === null || nome.trim() === '') return
    const grid = useMapStore.getState().map.grid
    const salvo = jeitoSalvoDaVida(vida, { x: token.x, y: token.y }, grid, `jeito_${crypto.randomUUID()}`, nome)
    if (salvo === null) return
    useAdventureStore.getState().guardarMeuJeito(salvo)
    useToastStore.getState().push('info', jeitoGuardado(salvo.nome))
    setNome(null)
  }
  if (nome === null) {
    return (
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" onClick={() => setNome(sugerido())}>
        {GUARDAR_JEITO}
      </button>
    )
  }
  return (
    <form
      className="lb-jeitos__guardar"
      onSubmit={(e) => {
        e.preventDefault()
        guardar()
      }}
    >
      <label className="lb-label" htmlFor={campoId}>
        {ROTULO_DO_NOME_DO_JEITO}
      </label>
      <input
        id={campoId}
        className="lb-input"
        value={nome}
        maxLength={40}
        autoFocus
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setNome(null)
          }
        }}
      />
      <div className="lb-jeitos__botoes">
        <button type="submit" className="lb-btn lb-btn--primary" disabled={nome.trim() === ''}>
          {GUARDAR}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => setNome(null)}>
          {CANCELAR}
        </button>
      </div>
    </form>
  )
}

/**
 * O JEITO NA FICHA (R2.4 da rotina de NPC), dentro do cartão "O dia dele": a cor do jeito, o lápis da ronda, a Atenção
 * do guarda, "Guardar em Meus jeitos" e os Ajustes dobrados (a cor da ficha e o cone de visão). Cada mudança é um passo
 * do Ctrl+Z (`stores/mapa/fatiaDaVida.ts`). Nada daqui vai ao jogador.
 */
export function JeitoNaFicha({ token, vida }: JeitoNaFichaProps) {
  const atencaoId = useId()
  const meus = useAdventureStore((state) => state.adventure?.jeitos)
  const jeito = vida.jeito
  if (jeito === undefined) return null
  const cor = corDaFicha(vida) ?? COR_DO_JEITO[jeito]
  const ronda = vida.dia === undefined ? null : rondaDoDia(vida.dia)
  const salvo = vida.meuJeito === undefined ? undefined : meus?.find((j) => j.id === vida.meuJeito)
  const atencao = vida.atencao ?? 'normal'
  const loja = useMapStore.getState
  return (
    <div className="lb-jeitos__na-ficha">
      <p className="lb-jeitos__quem">
        <span className="lb-jeitos__bola" style={{ background: cor }} aria-hidden="true" />
        <span>{salvo === undefined ? NOME_DO_JEITO[jeito] : veioDe(salvo.nome)}</span>
      </p>
      {ronda !== null && <LapisDaRonda tokenId={token.id} pontos={ronda.pontos} desenhada={ronda.desenhada} cor={cor} />}
      {jeito === 'guarda' && (
        <div className="lb-field">
          <span id={atencaoId} className="lb-label">
            {ROTULO_DA_ATENCAO}
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby={atencaoId}>
            {ATENCOES_DO_GUARDA.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={atencao === a} className="lb-seg__option" onClick={() => loja().darAtencao(token.id, a)}>
                {NOME_DA_ATENCAO[a]}
              </button>
            ))}
          </div>
        </div>
      )}
      {jeito === 'guarda' && <GuardaNaFicha token={token} vida={vida} />}
      <GuardarJeito token={token} vida={vida} />
      <details className="lb-jeitos__ajustes">
        <summary className="lb-label">{ROTULO_DOS_AJUSTES}</summary>
        <div className="lb-jeitos__ajuste">
          <label className="lb-label" htmlFor={`${atencaoId}-cor`}>
            {ROTULO_DA_COR}
          </label>
          <input id={`${atencaoId}-cor`} type="color" value={cor} onChange={(e) => loja().darCorDaFicha(token.id, e.target.value)} />
          {vida.cor !== undefined && (
            <button type="button" className="lb-btn lb-btn--ghost" onClick={() => loja().darCorDaFicha(token.id, null)}>
              {COR_DO_JEITO_VOLTA}
            </button>
          )}
        </div>
        <label className="lb-jeitos__ajuste">
          <input type="checkbox" checked={temCone(vida)} onChange={(e) => loja().ligarConeDaFicha(token.id, e.target.checked)} />
          <span>{ROTULO_DO_CONE}</span>
        </label>
        <p className="lb-field__hint">{DICA_DO_CONE}</p>
      </details>
    </div>
  )
}
