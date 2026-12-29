/**
 * O MESTRE ARRASTA O TREM PELA LINHA (28/12/2026). Enquanto ele arrasta, tudo é prévia (`pixi/ferrovia/trensNoMapa.ts`): o trem de verdade
 * segue onde está, e as jogadoras não veem nada. Ao soltar, o trem e quem vai nele mudam de lugar num Ctrl+Z só.
 */
import { cabeNaLinha, posicionar, sDentroDaLinha } from '../regras/ferrovia/composicao'
import { maisPerto } from '../regras/ferrovia/linha'
import { comAParteAVista, type CarroNaCena, lugarEscondido } from '../regras/ferrovia/naCena'
import { lugarNestePonto, type LugarParaOTrem } from '../regras/ferrovia/porNaLinha'
import { lugarNoMapa } from '../regras/ferrovia/quemVai'
import { tremParado } from '../regras/ferrovia/trem'
import { mesmoLugar } from '../lib/trensNosTrilhos'
import type { RegionPoint } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { useMapStore } from './mapStore'
import { chaveDoTrem, comAMudanca, guardarOsTrensDeAgora, mapaComOsTrensDeAgora, quemVaiNoTrem, semMudanca, type TremVivo, useTrensStore } from './trensStore'
import { cenaAbertaDaVida } from './vidaStore'

/** O trem na mão: a frente dele fica sempre a esta distância, pela linha, do ponto em que o mestre o pegou. */
export interface TremNaMao {
  tremId: string
  folga: number
  /** Para dizer por que não coube: o metrô e o trem de carga pedem linhas diferentes. */
  vagoes: Trem['vagoes']
}

/** Onde a frente do trem fica se o mestre soltar agora, e se cabe ali. */
export interface PreviaDoTrem {
  tremId: string
  s: number
  cabe: boolean
}

const vivoDaqui = (tremId: string): TremVivo | undefined => useTrensStore.getState().trens.get(chaveDoTrem(cenaAbertaDaVida(), tremId))

export const carrosEm = ({ percurso, trem, estado, grid }: TremVivo, s: number): readonly CarroNaCena[] => comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, estado.rumo, grid))

export function pegarOTrem(tremId: string, ponto: RegionPoint): TremNaMao | null {
  const vivo = vivoDaqui(tremId)
  const perto = vivo === undefined ? null : maisPerto(vivo.percurso.linha, ponto)
  return vivo === undefined || perto === null ? null : { tremId, folga: vivo.estado.s - perto.s, vagoes: vivo.trem.vagoes }
}

/** A frente do trem com o ponteiro neste ponto, sem passar da ponta da linha; `null` = o trem não está mais aqui. */
function sDoPonteiro({ folga }: TremNaMao, { percurso, trem, estado, grid }: TremVivo, ponto: RegionPoint): number | null {
  const perto = maisPerto(percurso.linha, ponto)
  if (perto === null) return null
  const { fechada, total } = percurso.linha
  const s = perto.s + folga
  if (fechada) return ((s % total) + total) % total
  return cabeNaLinha(percurso, trem.vagoes, grid) ? sDentroDaLinha(percurso, trem.vagoes, s, estado.rumo, grid) : s
}

function lugarDaqui(naMao: TremNaMao, ponto: RegionPoint): { vivo: TremVivo; s: number; lugar: LugarParaOTrem } | null {
  const vivo = vivoDaqui(naMao.tremId)
  const s = vivo === undefined ? null : sDoPonteiro(naMao, vivo, ponto)
  if (vivo === undefined || s === null) return null
  const map = mapaComOsTrensDeAgora(useMapStore.getState().map)
  const trem = map.trens?.find((t) => t.id === naMao.tremId)
  return trem === undefined ? null : { vivo, s, lugar: lugarNestePonto(map, trem, s) }
}

export function preverOTrem(naMao: TremNaMao, ponto: RegionPoint): PreviaDoTrem | null {
  const daqui = lugarDaqui(naMao, ponto)
  return daqui === null ? null : { tremId: naMao.tremId, s: daqui.s, cabe: daqui.lugar.tipo === 'cabe' }
}

/** Põe o trem no ponto. Devolve por que não deu; `null` = foi, ou já estava ali. */
export function soltarOTrem(naMao: TremNaMao, ponto: RegionPoint): Exclude<LugarParaOTrem, { tipo: 'cabe' }> | null {
  // Primeiro o que anda, no lugar de agora: é para lá que o Ctrl+Z volta.
  guardarOsTrensDeAgora()
  const daqui = lugarDaqui(naMao, ponto)
  if (daqui === null) return null
  const { vivo, s, lugar } = daqui
  if (lugar.tipo !== 'cabe') return lugar
  const { map, mudarTrens } = useMapStore.getState()
  const trem = map.trens?.find((t) => t.id === naMao.tremId)
  if (trem === undefined || mesmoLugar(lugar.onde, trem)) return null
  const carros = carrosEm(vivo, s)
  const bordo = quemVaiNoTrem(vivo, map.tokens).map((p) => ({ ...p, ...lugarNoMapa(carros[p.vagao], p, vivo.grid) }))
  const mudanca = semMudanca()
  mudanca.trens.set(trem.id, { lugar: lugar.onde, trilhos: vivo.trilhos })
  for (const p of bordo) {
    mudanca.fichas.set(p.tokenId, { x: p.x, y: p.y })
    mudanca.tunel.set(p.tokenId, lugarEscondido(trem, carros[p.vagao], p.frente, vivo.grid) ? trem.id : null)
  }
  // Parado no lugar novo; o que anda sozinho parte de novo dali.
  const parado: TremVivo = {
    ...vivo,
    trem: { ...trem, ...lugar.onde },
    estado: { ...tremParado(s, vivo.estado.rumo), marcha: trem.sozinho === undefined ? 0 : 2 },
    carros,
    bordo,
    naoVao: new Map(),
    bloqueio: null,
    porque: null,
    sDeAntes: s,
    quando: Date.now(),
    guardado: lugar.onde,
  }
  const comEste = (este: TremVivo) => useTrensStore.setState(({ trens }) => ({ trens: new Map(trens).set(chaveDoTrem(vivo.sceneId, trem.id), este) }))
  // Antes do mapa, como no tique: quem vai no trem foi levado por ele, e não deixa pegada no chão.
  comEste(parado)
  if (!mudarTrens((m) => comAMudanca(m, mudanca))) comEste(vivo)
  return null
}
