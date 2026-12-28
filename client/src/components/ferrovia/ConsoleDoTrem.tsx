import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ESPERA_NA_PONTA } from '../../regras/ferrovia/trem'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaParada, chaveDoTrem, quemVaiNoTrem, useTrensStore } from '../../stores/trensStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import type { Trem } from '../../types/mapa/trens'
import { MontarOTrem } from './MontarOTrem'
import { nomeDoTrem } from './nomes'
import { DONO_DO_TREM } from './porTrem'
import './trem.css'

/**
 * O CONSOLE DO TREM (28/12/2026), no pé do mapa do mestre, como a barra do canhão: acelerar, frear, inverter, apitar e deixar andar
 * sozinho; "Montar" abre os vagões. O trem anda cinco vezes por segundo: a barra só se refaz quando o que ela diz muda.
 */
const velocidadeEscrita = (v: number): string => (v === 0 ? 'Parado' : `${v} ${v === 1 ? 'casa' : 'casas'} por segundo`)

interface Situacao {
  v: number
  marcha: 0 | 1 | 2
  invertendo: boolean
  nomes: string[]
  /** O nome de quem o parou. */
  parou: string | null
  /** Pausa da cena ou batalha. */
  parada: boolean
}

/** O que a barra diz agora, passado por texto: a store devolve o mesmo valor enquanto nada muda. */
function useSituacao(tremId: string): Situacao | null {
  const texto = useTrensStore((s) => {
    const cena = cenaAbertaDaVida()
    const vivo = s.trens.get(chaveDoTrem(cena, tremId))
    if (vivo === undefined) return ''
    const { map } = useMapStore.getState()
    const { v, marcha, invertendo } = vivo.estado
    const nomes = quemVaiNoTrem(vivo, map.tokens).flatMap((p) => map.tokens.find((t) => t.id === p.tokenId)?.name ?? [])
    const situacao: Situacao = { v: v === 0 ? 0 : Math.max(1, Math.round(v)), marcha, invertendo, nomes, parou: vivo.bloqueio?.nome ?? null, parada: cenaParada(cena, map) }
    return JSON.stringify(situacao)
  })
  return texto === '' ? null : (JSON.parse(texto) as Situacao) // o texto é o de cima, feito de uma `Situacao`
}

function Barra({ trem, indice }: { trem: Trem; indice: number }) {
  const { abrir, acelerar, frear, inverter, apitar, deixarPassar } = useTrensStore.getState()
  const mudarTrem = useMapStore((s) => s.mudarTrem)
  const [montando, setMontando] = useState(false)
  const situacao = useSituacao(trem.id)
  if (situacao === null) return null
  const { v, marcha, invertendo, nomes, parou, parada } = situacao
  const nome = nomeDoTrem(trem, indice)
  return (
    <div className="lb-trem" role="group" aria-label={nome}>
      {montando && <MontarOTrem trem={trem} />}
      {parou !== null && (
        <div className="lb-trem__aviso" role="status">
          <span>O trem parou: {parou} está no trilho.</span>
          <button type="button" className="lb-btn lb-btn--compact" title="Só desta vez. Nenhum dano é aplicado sozinho." onClick={() => deixarPassar(trem.id)}>
            Deixar passar
          </button>
        </div>
      )}
      <div className="lb-trem__barra">
        <div className="lb-trem__texto">
          <strong className="lb-trem__nome">{nome}</strong>
          <span className="lb-trem__guia">{parada ? 'Parado: a cena está pausada ou em batalha' : invertendo ? 'Freando para inverter' : velocidadeEscrita(v)}</span>
          {nomes.length > 0 && <span className="lb-trem__guia">A bordo: {nomes.join(', ')}</span>}
        </div>
        <div className="lb-trem__botoes">
          <button type="button" className="lb-btn lb-btn--compact" aria-disabled={marcha === 0} onClick={() => frear(trem.id)}>
            Frear
          </button>
          <span className="lb-trem__marchas" role="img" aria-label={`Marcha ${marcha} de 2`}>
            {[1, 2].map((m) => (
              <i key={m} data-acesa={marcha >= m || undefined} />
            ))}
          </span>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" aria-disabled={marcha === 2} onClick={() => acelerar(trem.id)}>
            Acelerar
          </button>
          <button type="button" className="lb-btn lb-btn--compact" title="Parado, vira na hora; andando, freia e volta." onClick={() => inverter(trem.id)}>
            Inverter
          </button>
          <button type="button" className="lb-btn lb-btn--compact" title="Quem está a até 60 casas ouve, mesmo sem ver o trem." onClick={() => apitar(trem.id)}>
            Apitar
          </button>
          <button
            type="button"
            className="lb-btn lb-btn--compact"
            aria-pressed={trem.sozinho !== undefined}
            title="Dá a volta sem parar; numa linha com ponta, vai e volta."
            onClick={() => mudarTrem(trem.id, ({ sozinho, ...resto }) => (sozinho === undefined ? { ...resto, sozinho: { esperaS: ESPERA_NA_PONTA.fabrica } } : resto))}
          >
            Andar sozinho
          </button>
          <button type="button" className="lb-btn lb-btn--compact" aria-expanded={montando} onClick={() => setMontando(!montando)}>
            Montar
          </button>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => abrir(null)}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

function AvisoDoClique() {
  const desarmar = useEscolhaNoMapaStore((s) => s.desarmar)
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      desarmar()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [desarmar])
  return (
    <div className="lb-trem lb-trem__aviso" role="status">
      <span>Clique na linha, onde a locomotiva vai ficar.</span>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={desarmar}>
        Cancelar <kbd>Esc</kbd>
      </button>
    </div>
  )
}

export function ConsoleDoTrem() {
  const aberto = useTrensStore((s) => s.aberto)
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DO_TREM)
  const trens = useMapStore((s) => s.map.trens)
  const indice = (trens ?? []).findIndex((t) => t.id === aberto)
  const trem = trens?.[indice]
  if (!armado && trem === undefined) return null
  const casca = document.querySelector<HTMLElement>('.lb-editor__canvas')
  if (casca === null) return null
  return createPortal(
    <div className="lb-trem-pe">
      {armado && <AvisoDoClique />}
      {trem !== undefined && <Barra key={trem.id} trem={trem} indice={indice} />}
    </div>,
    casca,
  )
}
