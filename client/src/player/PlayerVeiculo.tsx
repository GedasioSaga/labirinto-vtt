import { useEffect, useMemo, useRef, useState } from 'react'
import { alcancaOEmbarque } from '../lib/vehicle'
import { alturaDaFicha } from '../regras/movimento/altura'
import { porOndeDesce, porOndeEmbarca, type PorOndeSeEmbarca } from '../regras/veiculo/embarque'
import { estaNoAr, veiculoNoArDe } from '../regras/veiculo/noAr'
import type { MapData } from '../types/map'
import { fichaTravada, type TravasDaTela } from './PlayerEscada'
import './vista/altura.css'

/**
 * Quanto o botão espera o host depois do toque. Sem resposta nesse prazo
 * (pedido que morreu em silêncio, `net/hostSession.ts`), volta a valer em vez
 * de girar para sempre — como a escada (`PISO_PENDENTE_MAX_MS`).
 */
export const VEICULO_PENDENTE_MAX_MS = 4000

export interface PlayerVeiculoProps {
  /** O mapa que o jogador RECEBEU (o recorte): só tem os veículos que ele vê, marcados com `embarcavel`. */
  map: MapData
  ownTokens: readonly string[]
  /** Cena pausada pelo mestre: nada sobe nem desce. */
  paused: boolean
  onSubir: (tokenId: string, vehicleId: string) => void
  /** `cair`: ela leu a altura e disse que sim. */
  onDescer: (tokenId: string, cair?: boolean) => void
  /** O aviso do rodapé (`moveNotice.id`): a recusa ("Veículo cheio") também encerra a espera do botão. */
  aviso?: number
  /** O volante (`VolanteDaJogadora.tsx`) já diz quem dirige: o "No veículo" daqui seria a mesma linha duas vezes. */
  semRotulo?: boolean
}

/** O que a coluna das ações do lugar oferece agora. */
export type OfertaDoVeiculo =
  | { tipo: 'a-bordo'; tokenId: string; motorista: boolean; podeDescer: boolean; por?: PorOndeSeEmbarca; queda?: number }
  | { tipo: 'subir'; tokenId: string; vehicleId: string; por?: PorOndeSeEmbarca }

/**
 * A ficha do jogador a bordo (o host marca `aBordo` só na do dono) vence: a
 * tela diz que ele está no veículo e oferece "Descer". A pé, a primeira ficha
 * dele, solta, encostada num veículo que ele vê (`alcancaOEmbarque`, a mesma
 * conta do host) ganha o "Subir". Lugar livre a tela não sabe — o host diz
 * "Veículo cheio" na recusa. No ar (29/12/2026), o botão diz por onde: a escada
 * de corda ou a torre; sem nenhuma das duas, sair é cair (`queda`, em casas).
 *
 * As travas são as da escada (`fichaTravada`), porque o host confere as
 * mesmas no "Subir" e no "Descer" (`travaDaFichaDoJogador`): cadeado e
 * floco. Travada, o botão não aparece (a escada faz igual) em vez de prometer
 * o que o host recusaria.
 */
export function ofertaDoVeiculo(map: MapData, ownTokens: readonly string[], paused: boolean): OfertaDoVeiculo | null {
  const travas: TravasDaTela = { paused }
  const own = new Set(ownTokens)
  const minhas = map.tokens.filter((t) => own.has(t.id))
  const aBordo = minhas.find((t) => t.aBordo !== undefined)
  if (aBordo?.aBordo !== undefined) {
    const noAr = veiculoNoArDe(map, aBordo)
    const por = noAr === null ? null : porOndeDesce(map, noAr)
    const comoSai = noAr === null ? {} : por === null ? { queda: alturaDaFicha(noAr) } : { por }
    return { tipo: 'a-bordo', tokenId: aBordo.id, motorista: aBordo.aBordo.motorista, podeDescer: !fichaTravada(aBordo, travas), ...comoSai }
  }
  if (paused) return null
  const veiculos = map.tokens.filter((t) => t.embarcavel === true)
  if (veiculos.length === 0) return null
  for (const token of minhas) {
    // Veículo não embarca em veículo.
    if (token.embarcavel === true || fichaTravada(token, travas)) continue
    const perto = veiculos.find((v) => v.id !== token.id && alcancaOEmbarque(map, v, token))
    if (perto === undefined) continue
    const por = estaNoAr(perto) ? porOndeEmbarca(map, perto, token) : null
    return { tipo: 'subir', tokenId: token.id, vehicleId: perto.id, ...(por === null ? {} : { por }) }
  }
  return null
}

/**
 * VEÍCULO — na coluna das ações do lugar (`.pp-lugar`, com a escada e o
 * "Espiar"). A pé e encostado num veículo: "Subir". A bordo: o rótulo "No
 * veículo · motorista" (ou só "No veículo") e o "Descer". Tocar manda o pedido
 * e o botão espera ("Subindo…"/"Descendo…") até o snapshot mudar a oferta ou
 * até `VEICULO_PENDENTE_MAX_MS`.
 */
export function PlayerVeiculo({ map, ownTokens, paused, onSubir, onDescer, aviso, semRotulo = false }: PlayerVeiculoProps) {
  const oferta = useMemo(() => ofertaDoVeiculo(map, ownTokens, paused), [map, ownTokens, paused])
  const chave = oferta === null ? null : `${oferta.tipo}|${oferta.tokenId}|${oferta.tipo === 'subir' ? oferta.vehicleId : (oferta.queda ?? oferta.por ?? '')}`
  const [pendente, setPendente] = useState<string | null>(null)
  const [perguntando, setPerguntando] = useState(false)
  const botaoPular = useRef<HTMLButtonElement>(null)

  // A oferta mudou (subiu, desceu, saiu de perto) ou veio a recusa: o pedido acabou, respondido ou não.
  useEffect(() => {
    setPendente(null)
    setPerguntando(false)
  }, [chave, aviso])

  useEffect(() => {
    if (pendente === null) return
    const timer = setTimeout(() => setPendente(null), VEICULO_PENDENTE_MAX_MS)
    return () => clearTimeout(timer)
  }, [pendente])

  if (oferta === null) return null
  const esperando = pendente !== null && pendente === chave

  const RESTO: Record<PorOndeSeEmbarca, string> = { escada: ' pela escada', torre: ' pela torre' }

  if (oferta.tipo === 'subir') {
    const resto = oferta.por === undefined ? ' no veículo' : RESTO[oferta.por]
    return (
      <div className="pp-veiculo">
        <button
          type="button"
          className="pp-escada__button"
          aria-disabled={esperando}
          aria-label={esperando ? undefined : `Subir${resto}`}
          onClick={() => {
            if (esperando) return
            setPendente(chave)
            onSubir(oferta.tokenId, oferta.vehicleId)
          }}
        >
          {esperando ? (
            'Subindo…'
          ) : (
            <>
              Subir
              <span className="pp-rotulo-resto">{resto}</span>
            </>
          )}
        </button>
      </div>
    )
  }

  const { queda } = oferta
  const resto = oferta.por === undefined ? ' do veículo' : RESTO[oferta.por]
  return (
    <div className="pp-veiculo">
      {!semRotulo && (
        <span className="pp-veiculo__rotulo" role="status">
          {oferta.motorista ? 'No veículo · motorista' : 'No veículo'}
        </span>
      )}
      {oferta.podeDescer && queda !== undefined && (
        <button ref={botaoPular} type="button" className="pp-escada__button" aria-expanded={perguntando} aria-disabled={esperando} onClick={() => !esperando && setPerguntando((antes) => !antes)}>
          {esperando ? 'Pulando…' : 'Pular'}
        </button>
      )}
      {oferta.podeDescer && queda !== undefined && perguntando && !esperando && (
        <div
          className="lb-queda"
          role="alertdialog"
          aria-label="Pular do veículo"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.stopPropagation()
            setPerguntando(false)
            botaoPular.current?.focus()
          }}
        >
          <p>Está a {queda === 1 ? 'uma casa' : `${queda} casas`} do chão. Sair agora é cair.</p>
          <div>
            <button
              type="button"
              className="lb-queda__sim"
              onClick={() => {
                setPerguntando(false)
                setPendente(chave)
                onDescer(oferta.tokenId, true)
              }}
            >
              Pular assim mesmo
            </button>
            {/* O foco nasce no que não machuca. */}
            <button
              type="button"
              className="lb-queda__nao"
              autoFocus
              onClick={() => {
                setPerguntando(false)
                botaoPular.current?.focus()
              }}
            >
              Ficar
            </button>
          </div>
        </div>
      )}
      {oferta.podeDescer && queda === undefined && (
        <button
          type="button"
          className="pp-escada__button"
          aria-disabled={esperando}
          aria-label={esperando ? undefined : `Descer${resto}`}
          onClick={() => {
            if (esperando) return
            setPendente(chave)
            onDescer(oferta.tokenId)
          }}
        >
          {esperando ? (
            'Descendo…'
          ) : (
            <>
              Descer
              <span className="pp-rotulo-resto">{resto}</span>
            </>
          )}
        </button>
      )}
    </div>
  )
}
