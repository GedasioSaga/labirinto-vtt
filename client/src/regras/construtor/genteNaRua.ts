/**
 * A GENTE NAS RUAS DO BAIRRO: a mesma área pintada que o mestre já faz à mão (`AreaDeGente` com mancha), só que a mancha sai das ruas e das
 * praças do bairro e as acompanha: mexeu na rua, a gente anda na de agora. No bairro ligado a área é da zona, e as horas, a feira e o toque de
 * recolher dela valem; sem zona, as horas saem de quantos moradores daqui estão fora de casa. Desligada de fábrica. Puro.
 */
import type { MapData } from '../../types/map'
import { SENTA_LIGADO, type GenteNaHora } from '../../types/mapa/genteDeFundo'
import { QUANTIDADE_MAXIMA_DA_AREA, type AreaDeGente } from '../../types/mapa/vida'
import { caixaDosPontos, dentroDoContorno, distanciaAoTrecho, type Caixa } from '../cidade/contas'
import { manchaDasCasas } from '../populacao/rua/mancha'
import type { Cidade } from './cidade'
import { agora } from './gente'
import { ligacaoDoBairro, quemMora, type DeOndeVem } from './genteDoMapa'
import { distanciaAoContorno } from './indice'
import { contornoDoBairro, temForma } from './lugares'

const PREFIXO = 'bairro-'
export const areaDasRuas = (map: Pick<MapData, 'gente'>, bairro: number): AreaDeGente | undefined => map.gente?.find((a) => a.id === `${PREFIXO}${bairro}`)
/** A área é de um bairro do Construtor, e quem mexe nela é a ficha dele. */
export const ehDoBairro = ({ id }: Pick<AreaDeGente, 'id'>): boolean => id.startsWith(PREFIXO)

/** A rua que corre na beira também é do bairro: até esta folga para fora do contorno, em casas da grade. */
const FOLGA_DA_BEIRA = 2
/** As casas da grade do mapa que são rua ou praça deste bairro. `porCasa` = quantas casas do mapa há numa casa da cidade. */
function chaoDoBairro(c: Cidade, bairro: number, porCasa: number): readonly [number, number][] {
  const zona = c.pega('zonas', bairro)
  if (zona === null || !temForma(zona)) return []
  const contorno = contornoDoBairro(zona)
  const caixa = caixaDosPontos(contorno, FOLGA_DA_BEIRA)
  const chao = new Map<string, [number, number]>()
  const varrer = ([x0, y0, x1, y1]: Caixa, dentro: (x: number, y: number) => boolean): void => {
    for (let l = Math.floor(Math.max(y0, caixa[1], 0) * porCasa); l <= Math.min(y1, caixa[3]) * porCasa; l += 1) {
      for (let k = Math.floor(Math.max(x0, caixa[0], 0) * porCasa); k <= Math.min(x1, caixa[2]) * porCasa; k += 1) {
        const [x, y] = [(k + 0.5) / porCasa, (l + 0.5) / porCasa]
        if (dentro(x, y) && distanciaAoContorno(contorno, x, y) < FOLGA_DA_BEIRA) chao.set(`${k},${l}`, [k, l])
      }
    }
  }
  for (const { a, b, r } of c.ruas.perto(caixa)) varrer(caixaDosPontos([a, b], r), (x, y) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) <= r)
  for (const area of c.mesa.t.areas.values()) if (area.tipo === 'praca') varrer(caixaDosPontos(area.p), (x, y) => dentroDoContorno(area.p, x, y))
  return [...chao.values()]
}

/** As horas em que a cena pergunta quanta gente há na rua. */
const [DIA, TARDE, NOITE] = [12, 18, 22]
/** Que parte dos moradores do bairro está fora de casa em cada hora. */
function foraDeCasa(c: Cidade, de: DeOndeVem, bairro: number): GenteNaHora {
  const gente = [...c.mesa.t.casas.values()].filter((casa) => casa.zona === bairro).flatMap((casa) => quemMora(c, de, casa))
  const em = (h: number): number => (gente.length === 0 ? 0 : Math.round((gente.filter((p) => agora(p, h).onde !== 'casa').length / gente.length) * 100))
  return { ligada: true, dia: em(DIA), tarde: em(TARDE), noite: em(NOITE) }
}

function areaNova(map: MapData, c: Cidade, de: DeOndeVem, bairro: number, antes: AreaDeGente | undefined, quantidade: number): AreaDeGente | null {
  const mancha = manchaDasCasas(chaoDoBairro(c, bairro, (map.cidade?.grade ?? map.grid) / map.grid), { casa: map.grid, piso: 0 })
  if (mancha === null) return null
  const ligacao = ligacaoDoBairro(de, bairro)
  const id = `${PREFIXO}${bairro}`
  const { zona: _zona, porHora: _porHora, ...resto } = antes ?? { id, sala: id, quantidade, senta: SENTA_LIGADO }
  return { ...resto, quantidade, mancha, ...(ligacao === null ? { porHora: foraDeCasa(c, de, bairro) } : { zona: ligacao.zona.id }) }
}
const comAreas = (map: MapData, gente: AreaDeGente[]): MapData => {
  if (gente.length > 0) return { ...map, gente }
  const { gente: _semNinguem, ...resto } = map
  return resto
}

/** O MESMO mapa = nada mudou (ou o bairro não tem rua). */
export function comGenteNaRua(map: MapData, c: Cidade, de: DeOndeVem, bairro: number, quanta: number | null): MapData {
  const antes = areaDasRuas(map, bairro)
  const outras = (map.gente ?? []).filter((a) => a !== antes)
  if (quanta === null || quanta <= 0) return antes === undefined ? map : comAreas(map, outras)
  const nova = areaNova(map, c, de, bairro, antes, Math.min(QUANTIDADE_MAXIMA_DA_AREA, Math.round(quanta)))
  if (nova === null || JSON.stringify(nova) === JSON.stringify(antes)) return map
  return comAreas(map, antes === undefined ? [...outras, nova] : (map.gente ?? []).map((a) => (a === antes ? nova : a)))
}

/** Depois de um gesto: a gente anda nas ruas de agora, e a do bairro apagado vai com ele. */
export function comAsRuasDeAgora(map: MapData, c: Cidade, de: DeOndeVem): MapData {
  const daqui = (map.gente ?? []).filter(ehDoBairro)
  return daqui.reduce((m, area) => {
    const bairro = Number(area.id.slice(PREFIXO.length))
    const nova = areaNova(m, c, de, bairro, area, area.quantidade)
    return comGenteNaRua(m, c, de, bairro, nova === null ? null : area.quantidade)
  }, map)
}
