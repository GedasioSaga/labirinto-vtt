/**
 * AS CASAS COM TELHADO na sombra do sol (22/12/2026, item 2): cada uma joga a sombra da planta inteira, e não só a das
 * paredes. É o que faz as duas telas mostrarem o mesmo: de fora, a jogadora só conhece as paredes que já viu, mas o
 * telhado ela vê inteiro. Nada a mais chega por aqui: a casa está no recorte dela ou não está.
 */
import { roomHasRoof } from '../../lib/roomOps'
import { andaresNoDesenho, casasPorAndar } from '../../regras/predio'
import { alturaDoPredioNaSombra } from '../../regras/predioNaCena'
import { alturaDoTelhado } from '../../regras/sombra/alturas'
import { montarTelhado } from '../../regras/telhado/montar'
import type { Region, RegionPoint, Wall } from '../../types/map'
import { EFEITOS_DOS_PREDIOS_PADRAO, type EfeitosDosPredios } from '../../types/mapa/predios'

export interface TelhadoNaCena {
  readonly pontos: readonly RegionPoint[]
  /** Em casas; 0 = as paredes dela não fazem sombra, e o telhado também não. */
  readonly altura: number
  /** A opacidade da camada dele. */
  readonly alfa: number
}

/**
 * `alfaDe`: a opacidade do telhado nesta tela; 0 = ele não aparece. A casa em que a jogadora está vem sem o telhado e com
 * a marca (`tetoAberto`): por fora ela segue lá, e a sombra não some quando ela entra. O PRÉDIO soma os andares de cima
 * (`efeitos`: os da cena). O TELHADO DE FORMA (`RoomMeta.telhado`) soma metade da altura dele: a sombra é da planta inteira, e
 * só a cumeeira chega ao alto. `grade` = px do mapa por casa.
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
    const telhado = r.room?.telhado
    const daForma = telhado === undefined || r.room?.modeloDoTeto === 'cupula' || terreo === 0 ? 0 : (montarTelhado(r.points, telhado, grade, r.room?.rotation ?? 0)?.alturaMaxima ?? 0) / grade / 2
    saida.push({ pontos: r.points, altura: terreo + deCima + daForma, alfa })
  }
  return saida
}
