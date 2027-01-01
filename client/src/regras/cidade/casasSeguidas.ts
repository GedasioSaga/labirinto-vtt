/**
 * A CASA ABERTA SEGUE A SALA (P31): a sala que ela virou é uma sala comum na mão do mestre. Movida ou girada inteira, o
 * telhado que ela era vai junto; apagada, o lote dela fica vazio e o que a mesa nunca viu lá dentro sai com ela; com outro
 * tamanho ou noutro andar, deixa de ser casa do bairro e segue como sala. Acerto do fim do passo, no mesmo desfazer. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaAberta, CasaLeve, LoteVazio } from '../../types/mapa/cidade'
import { casaMostrada, semAsCasasAbertas } from './abertas'
import { comprimento, curto, milesimo } from './contas'
import { BAIRRO, GIRO, MODELO, medidaDoModelo, X, Y } from './modelos'

/** Quanto o lado pode fugir da medida do modelo, em casas da grade, e ainda ser o mesmo retângulo. */
const FOLGA_DA_MEDIDA = 0.05

/** O telhado no lugar em que a sala está agora; `null` = ela já não tem a forma da casa. Os cantos vêm na ordem de `cantosDaCasa`. */
export function telhadoDaSala(c: CasaLeve, pontos: readonly RegionPoint[], grade: number): CasaLeve | null {
  if (pontos.length !== 4) return null
  const [a, b, d, e] = pontos
  const [frente, fundo] = medidaDoModelo(c[MODELO])
  const mede = (p: RegionPoint, q: RegionPoint, casas: number): boolean => Math.abs(comprimento(q.x - p.x, q.y - p.y) / grade - casas) <= FOLGA_DA_MEDIDA
  const espelhada = (b.x - a.x) * (e.y - a.y) - (b.y - a.y) * (e.x - a.x) <= 0
  if (espelhada || !mede(a, b, frente) || !mede(b, d, fundo) || !mede(d, e, frente) || !mede(e, a, fundo) || !mede(a, d, comprimento(frente, fundo))) return null
  const [x, y] = [curto((a.x + d.x) / 2 / grade), curto((a.y + d.y) / 2 / grade)]
  const giro = milesimo(Math.atan2(b.y - a.y, b.x - a.x))
  return [c[0], x, y, giro, c[4], c[5], c[6], c[7], c[8]]
}

export const loteDaCasa = (casa: CasaLeve): LoteVazio => {
  const [frente, fundo] = medidaDoModelo(casa[MODELO])
  return [casa[X], casa[Y], casa[GIRO], frente, fundo]
}

/** `depois` com as casas abertas acertadas pelas salas dele. Nada delas mudou no passo: o próprio mapa. */
export function comAsCasasSeguidas(antes: MapData, depois: MapData): MapData {
  const { cidade } = depois
  if (cidade?.abertas === undefined || depois.regions === antes.regions) return depois
  const eram = new Map(antes.regions.map((r) => [r.id, r]))
  const sao = new Map(depois.regions.map((r) => [r.id, r]))
  const apagadas: CasaLeve[] = []
  /** Apagada em segredo: sem a sala, nada mais fecharia o lugar, e o baú que o mestre guardou nela ficaria à vista no lote vazio. */
  const nuncaVistas: CasaAberta[] = []
  let mudou = false
  const abertas = cidade.abertas.flatMap((a): CasaAberta[] => {
    const sala = sao.get(a.sala)
    const era = eram.get(a.sala)
    // A sala que nasceu neste passo é a casa acabada de abrir.
    if (sala !== undefined && (era === undefined || sala === era)) return [a]
    if (sala === undefined) {
      apagadas.push(a.c)
      if (!casaMostrada(antes, a)) nuncaVistas.push(a)
    }
    const c = sala === undefined || pisoDe(sala) !== 0 ? null : sala.points === era?.points ? a.c : telhadoDaSala(a.c, sala.points, cidade.grade)
    if (c === a.c) return [a]
    mudou = true
    return c === null ? [] : [{ ...a, c }]
  })
  if (!mudou) return depois
  const bairros = apagadas.length === 0 ? cidade.bairros : cidade.bairros.map((b) => {
    const dele = apagadas.filter((c) => c[BAIRRO] === b.id)
    return dele.length === 0 ? b : { ...b, vazios: [...b.vazios, ...dele.map(loteDaCasa)] }
  })
  const { abertas: _antes, ...resto } = cidade
  return { ...semAsCasasAbertas(depois, nuncaVistas), cidade: { ...resto, bairros, ...(abertas.length === 0 ? {} : { abertas }) } }
}
