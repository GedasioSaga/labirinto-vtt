import { useId, useRef } from 'react'
import type { FichaComVida } from '../../lib/vida/fichas'
import { deixarPassar, esquecer, fazerAndar, parar, soltar } from '../../lib/vida/guarda'
import { useMapStore } from '../../stores/mapStore'
import { useVidaStore } from '../../stores/vidaStore'
import type { Token } from '../../types/map'
import { AOS_FLAGRAR, type VidaDaFicha } from '../../types/mapa/vida'
import { PrecisaDaFurtividade } from './PrecisaDaFurtividade'
import * as R from './rotulosDoGuarda'
import './guarda.css'

export interface GuardaNaFichaProps {
  token: Token
  vida: VidaDaFicha
}

/** O que a ficha do guarda precisa saber dele agora: a fase, o alvo e se está parado. Muda pouco; o tique não re-desenha. */
function situacaoDoGuarda(fichas: ReadonlyMap<string, FichaComVida>, id: string): string {
  const f = fichas.get(id)
  return `${f?.guarda?.fase ?? ''}|${f?.guarda?.alvo ?? ''}|${f?.parado === undefined ? '' : 'parado'}`
}

/**
 * O GUARDA NA FICHA DELE (R4.1 e R4.2 da rotina de NPC), no cartão "O dia dele": o "Ao flagrar" (com Ctrl+Z, vai ao
 * arquivo) e os botões da sessão: "Parar" e depois "Fazer andar", "esquece", "Deixar passar", "Soltar" a ficha que ele
 * prendeu e "Tirar a rotina". Nada daqui vai ao jogador.
 */
export function GuardaNaFicha({ token, vida }: GuardaNaFichaProps) {
  const grupoId = useId()
  const escolhas = useRef<HTMLDivElement>(null)
  const situacao = useVidaStore((s) => situacaoDoGuarda(s.fichas, token.id))
  const [fase = '', alvo = '', parado = ''] = situacao.split('|')
  const ao = vida.aoFlagrar ?? 'corre'
  const vida$ = useVidaStore.getState
  const tokens = useMapStore.getState().map.tokens
  const nomeDoAlvo = tokens.find((t) => t.id === alvo)?.name ?? ''
  const comPresa = alvo !== '' && (fase === 'prendeu' || fase === 'luta' || fase === 'conversa')
  const ativo = fase !== '' && fase !== 'volta'
  return (
    <div className="lb-guarda-na-ficha">
      <div className="lb-field">
        <span id={grupoId} className="lb-label">
          {R.ROTULO_DO_AO_FLAGRAR}
        </span>
        <div ref={escolhas} className="lb-seg" role="radiogroup" aria-labelledby={grupoId}>
          {AOS_FLAGRAR.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={ao === a} className="lb-seg__option" onClick={() => useMapStore.getState().darAoFlagrar(token.id, a)}>
              {R.NOME_DO_AO_FLAGRAR[a]}
            </button>
          ))}
        </div>
        {ao !== 'avisa' && <PrecisaDaFurtividade controle={escolhas}>{R.GUARDA_SEM_FURTIVIDADE}</PrecisaDaFurtividade>}
      </div>
      <div className="lb-guarda-na-ficha__botoes">
        {parado === '' ? (
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => vida$().mudarOsGuardas((fs, agora) => parar(fs, token.id, agora))}>
            {R.pararGuarda(token.name)}
          </button>
        ) : (
          <button type="button" className="lb-btn lb-btn--primary" onClick={() => vida$().mudarOsGuardas((fs, agora) => fazerAndar(fs, token.id, agora))}>
            {R.fazerAndar(token.name)}
          </button>
        )}
        {comPresa && (
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => vida$().mudarOsGuardas((fs, agora) => soltar(fs, alvo, agora), [alvo])}>
            {R.soltar(nomeDoAlvo)}
          </button>
        )}
        {ativo && !comPresa && alvo !== '' && (
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => vida$().mudarOsGuardas((fs, agora) => deixarPassar(fs, token.id, agora), [alvo])}>
            {R.DEIXAR_PASSAR}
          </button>
        )}
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => vida$().mudarOsGuardas((fs, agora) => esquecer(fs, token.id, agora))}>
          {R.esquece(token.name)}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => useMapStore.getState().tirarDoDiaDele(token.id)}>
          {R.TIRAR_A_ROTINA}
        </button>
      </div>
    </div>
  )
}
