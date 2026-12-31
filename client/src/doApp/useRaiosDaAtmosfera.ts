import { useEffect } from 'react'
import { isEditableTarget } from '../lib/keymap'
import { avisarRaio } from '../lib/raiosNaTela'
import { pisoDe } from '../lib/pisoDaEntidade'
import { pointInPolygonInclusive } from '../lib/roomNesting'
import type { HostBridge } from '../net/hostBridge'
import { pisoDoAlvo } from '../net/sessao/raiosNaSessao'
import { lugarDoRaio } from '../regras/atmosfera/altos'
import { quemORaioPega } from '../regras/atmosfera/jogo'
import { raioDaJanela } from '../regras/atmosfera/raios'
import { ondeCai } from '../regras/atmosfera/receitas'
import { useAdventureStore } from '../stores/adventureStore'
import { atmosferaQueValeAqui, comAtmosferaDaCampanha } from '../stores/atmosferaDaCampanha'
import { useCanhaoStore } from '../stores/canhaoStore'
import { linhasDaCarta } from '../stores/danoDoCanhao'
import { useMapStore } from '../stores/mapStore'
import { useRaioStore } from '../stores/raioStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, RegionPoint } from '../types/map'

/**
 * OS RAIOS DA ATMOSFERA NO APP DO MESTRE (31/12/2026). O relógio diz a hora de cada raio em toda tela; só daqui sai ONDE ele cai: um instante
 * antes, para a tela do mestre e, pela ponte, para quem vê o lugar. O raio do clique cai na hora. Só ele pode ferir, e nada sai da vida de
 * ninguém sem o "Aplicar" da carta.
 */
type Notificar = (avisar: (ponte: HostBridge) => void) => void

const OLHAR_A_CADA_MS = 250
/** Quanto antes do raio o lugar dele sai: dá tempo de a mensagem chegar. */
const ANTES_S = 1.5
/** O raio do mestre cai perto: quase junto do trovão. */
const RAIO_DO_MESTRE = { forca: 1, atraso: 0.25 } as const
const TITULO_DA_CARTA = 'Raio'
const NINGUEM = 'O raio caiu e não pegou ninguém.'

/** O mapa aberto e os das outras cenas já carregadas: o grupo dividido também tem tempestade. */
function mapasDeAgora(): MapData[] {
  const { map } = useMapStore.getState()
  const outros = Object.values(useAdventureStore.getState().cache).flatMap((slot) => (slot.status === 'ok' && slot.map.id !== map.id ? [slot.map] : []))
  return [map, ...outros]
}

/** Os lugares dos raios que caem no próximo instante. `ultimo` guarda o que já foi dito de cada cena. */
function anunciar(ultimo: Map<string, number>, notificar: Notificar): void {
  const t = Date.now() / 1000
  const aberto = useMapStore.getState().map.id
  for (const cru of mapasDeAgora()) {
    const vale = atmosferaQueValeAqui(cru)
    if (vale === null) continue
    const map = comAtmosferaDaCampanha(cru)
    const raio = raioDaJanela(t + ANTES_S, map.atmosferaNaTela?.n.raiosPorMinuto ?? 0)
    if (raio === null || raio.inicio > t + ANTES_S || raio.inicio < t || ultimo.get(map.id) === raio.numero) continue
    ultimo.set(map.id, raio.numero)
    const lugar = lugarDoRaio(raio.numero, ondeCai(vale.escolha), map)
    if (lugar === null) continue
    const { x, y, prop, telhado } = lugar
    const { numero, forca, atraso } = raio
    notificar((ponte) => ponte.cairRaio(map.id, { numero, ponto: { x, y }, piso: pisoDoAlvo(map, prop), forca, atraso, ...(prop === undefined ? {} : { alvo: prop }), ...(telhado === undefined ? {} : { telhado }) }))
    if (map.id === aberto) avisarRaio({ numero, forca, atraso, ponto: { x, y } })
  }
}

/** O objeto e o telhado embaixo do clique: o que está escondido de uma jogadora não chama raio na tela dela. */
function oQueEstaEmbaixo(map: MapData, ponto: RegionPoint, piso: number): { alvo?: string; telhado?: string } {
  const objeto = map.props.findLast((p) => pisoDe(p) === piso && Math.abs(p.x - ponto.x) <= p.width / 2 && Math.abs(p.y - ponto.y) <= p.height / 2)
  const casa = map.regions.findLast((r) => pisoDe(r) === piso && r.room?.roof === true && r.points.length >= 3 && pointInPolygonInclusive(ponto, r.points, 0))
  return { ...(objeto === undefined ? {} : { alvo: objeto.id }), ...(casa === undefined ? {} : { telhado: casa.id }) }
}

function soltarRaio(ponto: RegionPoint, notificar: Notificar): void {
  const { map, pisoAtivo } = useMapStore.getState()
  notificar((ponte) => ponte.cairRaio(map.id, { ...RAIO_DO_MESTRE, ponto, piso: pisoAtivo, ...oQueEstaEmbaixo(map, ponto, pisoAtivo) }))
  avisarRaio({ ...RAIO_DO_MESTRE, ponto })
  const fere = atmosferaQueValeAqui(map)?.escolha.jogo?.raioFere
  if (fere === undefined) return
  const pegos = quemORaioPega(map, ponto, pisoAtivo, fere)
  if (pegos.length === 0) {
    useToastStore.getState().push('info', NINGUEM)
    return
  }
  useCanhaoStore.getState().abrirCarta({
    id: `raio-${Date.now().toString(36)}`, titulo: TITULO_DA_CARTA, estado: 'pendente', tirada: [], daJogadora: false,
    atingidos: linhasDaCarta(pegos.map(({ id }) => ({ id, dano: fere.dano, balas: 1 })), map.tokens),
  })
}

export function useRaiosDaAtmosfera(notificar: Notificar): void {
  const armado = useRaioStore((s) => s.armado)
  useEffect(() => {
    useRaioStore.setState({ cair: (ponto) => soltarRaio(ponto, notificar) })
  })
  useEffect(() => {
    const ultimo = new Map<string, number>()
    const id = window.setInterval(() => anunciar(ultimo, notificar), OLHAR_A_CADA_MS)
    return () => window.clearInterval(id)
    // `notificar` lê as pontes de agora por referência: o primeiro serve para sempre (o mesmo contrato de `useAvisosAsPontes`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!armado) return
    const mapa = document.querySelector<HTMLElement>('.lb-editor__canvas')
    if (mapa !== null) mapa.dataset.raioNaMao = 'sim'
    const soltar = (event: KeyboardEvent): void => {
      const alvo = event.target
      if (event.key !== 'Escape' || (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable))) return
      useRaioStore.getState().armar(false)
    }
    window.addEventListener('keydown', soltar)
    return () => {
      window.removeEventListener('keydown', soltar)
      delete mapa?.dataset.raioNaMao
    }
  }, [armado])
}
