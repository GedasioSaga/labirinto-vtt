/**
 * AS CASAS COM TELHADO na sombra do sol (22/12/2026, item 2): cada uma joga a sombra da planta inteira, e não só a das
 * paredes. É o que faz as duas telas mostrarem o mesmo: de fora, a jogadora só conhece as paredes que já viu, mas o
 * telhado ela vê inteiro. Nada a mais chega por aqui: a casa está no recorte dela ou não está.
 */
import { roomHasRoof } from '../../lib/roomOps'
import { jaEAForma } from '../../lib/telhado/paletas'
import { andaresNoDesenho, casasPorAndar } from '../../regras/predio'
import { alturaDoPredioNaSombra } from '../../regras/predioNaCena'
import { alturaDoTelhado } from '../../regras/sombra/alturas'
import { montarTelhado } from '../../regras/telhado/montar'
import type { Region, RegionPoint, Wall } from '../../types/map'
import { EFEITOS_DOS_PREDIOS_PADRAO, type EfeitosDosPredios } from '../../types/mapa/predios'
import { LIMITES_DO_TELHADO } from '../../types/mapa/telhados'

export interface TelhadoNaCena {
  readonly pontos: readonly RegionPoint[]
  /** Em casas; 0 = as paredes dela não fazem sombra, e o telhado também não. */
  readonly altura: number
  /** A opacidade da camada dele. */
  readonly alfa: number
}

const TAN_DE_FABRICA = Math.tan((LIMITES_DO_TELHADO.inclinacao.fabrica * Math.PI) / 180)

/**
 * Quanto a sombra cresce, em casas, pela FORMA do telhado (`RoomMeta.telhado`): metade do que ela passa do telhado de fábrica
 * desta mesma sala, porque a sombra é da planta inteira e só a cumeeira chega ao alto. Contar do de fábrica, e não do chão, é o
 * que deixa a casa com um cata-vento com a sombra do vizinho, e o telhado mais deitado sem uma sombra mais comprida que a dele.
 */
function casasDaForma({ points, room }: Region, grade: number): number {
  const telhado = room?.telhado
  if (telhado === undefined || jaEAForma(room?.modeloDoTeto)) return 0
  if ((telhado.forma ?? 'quatroAguas') === 'quatroAguas' && telhado.inclinacao === undefined) return 0
  const montado = montarTelhado(points, telhado, grade, room?.rotation ?? 0)
  return montado === null ? 0 : Math.max(0, montado.alturaMaxima - montado.raio * TAN_DE_FABRICA) / grade / 2
}

/**
 * `alfaDe`: a opacidade do telhado nesta tela; 0 = ele não aparece. A casa em que a jogadora está vem sem o telhado e com
 * a marca (`tetoAberto`): por fora ela segue lá, e a sombra não some quando ela entra. O PRÉDIO soma os andares de cima
 * (`efeitos`: os da cena), e o TELHADO DE FORMA, o que ele passa do de fábrica. `grade` = px do mapa por casa.
 */
export function telhadosDaCena(regioes: readonly Region[], paredes: readonly Wall[], alfaDe: (r: Region) => number, efeitos: EfeitosDosPredios | undefined, grade: number): TelhadoNaCena[] {
  const daSombra = efeitos?.sombra ?? EFEITOS_DOS_PREDIOS_PADRAO.sombra
  const saida: TelhadoNaCena[] = []
  for (const r of regioes) {
    if (r.points.length < 3 || !(roomHasRoof(r.room) || r.room?.tetoAberto === true)) continue
    const alfa = alfaDe(r)
    if (alfa <= 0) continue
    const terreo = alturaDoTelhado(paredes.filter((w) => w.regionId === r.id))
    const predio = r.room?.predio
    const deCima = predio === undefined || terreo === 0 ? 0 : alturaDoPredioNaSombra(andaresNoDesenho(predio), casasPorAndar(predio, efeitos), daSombra)
    const daForma = terreo === 0 ? 0 : casasDaForma(r, grade)
    saida.push({ pontos: r.points, altura: terreo + deCima + daForma, alfa })
  }
  return saida
}
