import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { LINHA_DO_CARRO } from '../../regras/ferrovia/composicao'
import { podeEntrar } from '../../regras/ferrovia/estacao'
import { folgaDoCarro } from '../../regras/ferrovia/naFrente'
import type { MapData } from '../../types/map'
import type { TrensNaPagina } from '../conexao/tremNaConexao'
import { fichaTravada } from '../PlayerEscada'
import type { PlayerConnection } from '../playerConnection'
import { VEICULO_PENDENTE_MAX_MS } from '../PlayerVeiculo'

/**
 * O TREM NA TELA DA JOGADORA (28/12/2026), na coluna das ações do lugar: perto de um vagão parado, "Subir no trem"; em cima dele, "No trem"
 * e, parado, "Descer". No metrô, "Entrar" e "Sair", só com a porta aberta, e para entrar ela tem de estar do lado da porta. Na batalha os
 * dois botões saem: ali se sobe e se desce andando, pagando no passo. Os vagões chegam cinco vezes por segundo: a coluna só se refaz quando
 * a oferta muda.
 */
interface Props {
  readonly trens: TrensNaPagina
  readonly map: MapData
  readonly minhasFichas: readonly string[]
  readonly paused: boolean
  readonly emBatalha: boolean
  /** O aviso do rodapé: a recusa também encerra a espera do botão. */
  readonly aviso?: number
  readonly connection: Pick<PlayerConnection, 'subirNoTrem' | 'descerDoTrem'>
}

type OfertaDoTrem = { metro: boolean } & ({ tipo: 'subir'; tokenId: string; n: number } | { tipo: 'a-bordo'; tokenId: string; podeDescer: boolean })

const TEXTOS = {
  trem: { subir: 'Subir', noTrem: ' no trem', subindo: 'Subindo…', aBordo: 'No trem', descer: 'Descer', doTrem: ' do trem', descendo: 'Descendo…' },
  metro: { subir: 'Entrar', noTrem: ' no metrô', subindo: 'Entrando…', aBordo: 'No metrô', descer: 'Sair', doTrem: ' do metrô', descendo: 'Saindo…' },
} as const

/** Até onde ela alcança a escada do vagão: a mesma conta do mestre (`net/sessao/trensNaSessao.ts`). */
const ALCANCE_EM_CASAS = 1

export function ofertaDoTrem(trens: TrensNaPagina, map: MapData, minhas: readonly string[], paused: boolean, emBatalha: boolean): OfertaDoTrem | null {
  const quadro = trens.quadros().at(-1)
  if (quadro === undefined) return null
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const ehMetro = (n: number): boolean => LINHA_DO_CARRO[trens.cara(n)?.tipo ?? 'diesel'] === 'metro'
  for (const ficha of fichas) {
    const lugar = quadro.gente.find((p) => p.tokenId === ficha.id)
    if (lugar === undefined) continue
    const [vagao, metro] = [quadro.vagoes.get(lugar.n), ehMetro(lugar.n)]
    return { tipo: 'a-bordo', metro, tokenId: ficha.id, podeDescer: !emBatalha && vagao?.andando === false && (!metro || vagao.portas !== 0) && !fichaTravada(ficha, { paused }) }
  }
  if (paused || emBatalha) return null
  const { grid } = map
  for (const ficha of fichas) {
    if (fichaTravada(ficha, { paused })) continue
    const perto = [...quadro.vagoes].flatMap(([n, v]) => {
      const cara = trens.cara(n)
      if (cara === undefined || v.andando || (ehMetro(n) && !podeEntrar({ x: v.x * grid, y: v.y * grid, ang: v.ang }, ficha, v.portas))) return []
      const falta = folgaDoCarro({ x: v.x * grid, y: v.y * grid, ang: v.ang, comprimento: cara.comprimento * grid, largura: cara.largura * grid }, { x: ficha.x, y: ficha.y, raio: (ficha.size * grid) / 2 })
      return falta <= ALCANCE_EM_CASAS * grid ? [{ n, falta }] : []
    }).sort((a, b) => a.falta - b.falta)[0]
    if (perto !== undefined) return { tipo: 'subir', metro: ehMetro(perto.n), tokenId: ficha.id, n: perto.n }
  }
  return null
}

export function TremDaJogadora({ trens, map, minhasFichas, paused, emBatalha, aviso, connection }: Props) {
  // O texto da oferta: igual enquanto ela não muda, e é ele que decide se a coluna se refaz.
  const chave = useSyncExternalStore(trens.ouvir, useCallback(() => JSON.stringify(ofertaDoTrem(trens, map, minhasFichas, paused, emBatalha)), [trens, map, minhasFichas, paused, emBatalha]))
  const [pendente, setPendente] = useState<string | null>(null)
  useEffect(() => setPendente(null), [chave, aviso])
  useEffect(() => {
    if (pendente === null) return
    const prazo = setTimeout(() => setPendente(null), VEICULO_PENDENTE_MAX_MS)
    return () => clearTimeout(prazo)
  }, [pendente])

  const oferta = ofertaDoTrem(trens, map, minhasFichas, paused, emBatalha)
  if (oferta === null) return null
  const esperando = pendente === chave
  const pedir = (mandar: () => boolean): void => {
    if (!esperando && mandar()) setPendente(chave)
  }
  const { subir, noTrem, subindo, aBordo, descer, doTrem, descendo } = TEXTOS[oferta.metro ? 'metro' : 'trem']
  if (oferta.tipo === 'subir') {
    return (
      <div className="pp-veiculo">
        <button type="button" className="pp-escada__button" aria-disabled={esperando} aria-label={esperando ? undefined : `${subir}${noTrem}`} onClick={() => pedir(() => connection.subirNoTrem(oferta.tokenId, oferta.n))}>
          {esperando ? subindo : <>{subir}<span className="pp-rotulo-resto">{noTrem}</span></>}
        </button>
      </div>
    )
  }
  return (
    <div className="pp-veiculo">
      <span className="pp-veiculo__rotulo" role="status">{aBordo}</span>
      {oferta.podeDescer && (
        <button type="button" className="pp-escada__button" aria-disabled={esperando} aria-label={esperando ? undefined : `${descer}${doTrem}`} onClick={() => pedir(() => connection.descerDoTrem(oferta.tokenId))}>
          {esperando ? descendo : <>{descer}<span className="pp-rotulo-resto">{doTrem}</span></>}
        </button>
      )}
    </div>
  )
}
