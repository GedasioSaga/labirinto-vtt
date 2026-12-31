import { useEffect } from 'react'
import { avisarRaio } from '../lib/raiosNaTela'
import type { HostBridge } from '../net/hostBridge'
import { oQueEstaEmbaixo } from '../regras/atmosfera/altos'
import { quemORaioPega } from '../regras/atmosfera/jogo'
import { type AreaChovendo, ceuDaArea, deQuemEAVez, esperaDaArea, lugarNaArea } from '../regras/atmosfera/raiosNaArea'
import { useAdventureStore } from '../stores/adventureStore'
import { comAtmosferaDaCampanha } from '../stores/atmosferaDaCampanha'
import { somarNaCartaDosRaios } from '../stores/cartaDosRaios'
import { mapasDeAgora } from '../stores/mapasDeAgora'
import { useMapStore } from '../stores/mapStore'
import { type Chovendo, useRaiosNaAreaStore } from '../stores/raiosNaAreaStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { AreaDeRaios } from '../types/mapa/raiosNaArea'

/**
 * OS RAIOS NUMA ÁREA NO APP DO MESTRE (31/12/2026): o relógio das áreas em que está caindo raio, nesta cena e nas outras já carregadas. Cada raio
 * é igual ao do clique: a tela do mestre, a ponte (o lugar só a quem o vê) e, com o dano ligado, a carta. A área nunca sai daqui.
 */
type Notificar = (avisar: (ponte: HostBridge) => void) => void

const OLHAR_A_CADA_MS = 200
/** O raio cai perto: quase junto do trovão, como o do clique. */
const ATRASO_S = 0.25
const TODA_COBERTA = 'A área de raios está toda coberta: dentro de sala fechada e de caverna não cai raio.'

interface NoRelogio extends AreaChovendo {
  readonly area: AreaDeRaios
}

interface Relogio {
  /** Quando cai o próximo de cada área, em s. */
  readonly proximos: Map<string, number>
  /** O último raio de cada cena, em s. */
  readonly ultimos: Map<string, number>
  /** As áreas de que o mestre já soube que estão cobertas: uma vez basta. */
  readonly cobertas: Set<string>
}

const chaveDe = ({ mapId, areaId }: Pick<Chovendo, 'mapId' | 'areaId'>): string => `${mapId}|${areaId}`

/** `false` = a área está toda coberta, e nada caiu. */
function cair(cru: MapData, area: AreaDeRaios, notificar: Notificar): boolean {
  // Com a atmosfera resolvida: até que tamanho o espaço fechado por paredes é sala é escolha dela.
  const map = comAtmosferaDaCampanha(cru)
  const ponto = lugarNaArea(area, map, Math.random)
  if (ponto === null) return false
  const piso = area.piso ?? 0
  const raio = { forca: area.forca, atraso: ATRASO_S, ...(area.semSom === true ? { mudo: true as const } : {}) }
  notificar((ponte) => ponte.cairRaio(map.id, { ...raio, ponto, piso, ...oQueEstaEmbaixo(map, ponto, piso) }))
  const { map: aberto, pisoAtivo } = useMapStore.getState()
  // Em outro piso o mestre vê o clarão, sem o risco num lugar que não é o da tela.
  if (map.id === aberto.id) avisarRaio(piso === pisoAtivo ? { ...raio, ponto } : raio)
  if (area.fere !== undefined) somarNaCartaDosRaios(area, map, quemORaioPega(map, ponto, piso, area.fere, ceuDaArea(map, piso)), area.fere.dano)
  return true
}

/** As áreas desta cena em que está caindo raio, com a hora do próximo. A que acabou o tempo, ou que o mestre apagou, para aqui. */
function daCena(map: MapData, t: number, { proximos }: Relogio): NoRelogio[] {
  const { chovendo, parar } = useRaiosNaAreaStore.getState()
  return chovendo.flatMap((c) => {
    if (c.mapId !== map.id) return []
    const area = map.areasDeRaios?.find(({ id }) => id === c.areaId)
    if (area === undefined || (c.ate !== null && t * 1000 >= c.ate)) {
      parar(c.mapId, c.areaId)
      return []
    }
    const chave = chaveDe(c)
    // O primeiro cai logo: quem apertou "Começar" está olhando.
    const proximo = proximos.get(chave) ?? t
    proximos.set(chave, proximo)
    return [{ id: chave, proximo, area }]
  })
}

function andar(relogio: Relogio, notificar: Notificar): void {
  const { chovendo } = useRaiosNaAreaStore.getState()
  if (chovendo.length === 0) {
    relogio.proximos.clear()
    return
  }
  const deAgora = new Set(chovendo.map(chaveDe))
  for (const chave of relogio.proximos.keys()) if (!deAgora.has(chave)) relogio.proximos.delete(chave)
  const t = Date.now() / 1000
  for (const map of mapasDeAgora()) {
    const vez = deQuemEAVez(daCena(map, t, relogio), t, relogio.ultimos.get(map.id) ?? -Infinity)
    if (vez === null) continue
    relogio.proximos.set(vez.id, t + esperaDaArea(vez.area.porMinuto, Math.random))
    relogio.ultimos.set(map.id, t)
    if (cair(map, vez.area, notificar) || relogio.cobertas.has(vez.id)) continue
    relogio.cobertas.add(vez.id)
    useToastStore.getState().push('info', TODA_COBERTA)
  }
}

export function useRaiosNaArea(notificar: Notificar): void {
  const chove = useRaiosNaAreaStore((s) => s.chovendo.length > 0)
  const aventura = useAdventureStore((s) => s.adventure?.id)
  // Outra campanha aberta: o que chovia na de antes não volta sozinho com ela.
  useEffect(() => () => useRaiosNaAreaStore.getState().pararTodas(), [aventura])
  useEffect(() => {
    if (!chove) return
    const relogio: Relogio = { proximos: new Map(), ultimos: new Map(), cobertas: new Set() }
    const id = window.setInterval(() => andar(relogio, notificar), OLHAR_A_CADA_MS)
    return () => window.clearInterval(id)
    // `notificar` lê as pontes de agora por referência: o primeiro serve para sempre (o mesmo contrato de `useRaiosDaAtmosfera`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chove])
}
