/**
 * O CHÃO QUE A PLANTA DA CASA PINTOU (24/12/2026): o balde por área do quintal leva a marca da casa
 * (`PinceladaDeTextura.planta`), como a parede e o móvel da planta. Por ela o chão anda, gira, troca de piso, se copia e
 * sai com a casa; a pintura do mestre, sem a marca, fica onde está. Quem pinta é
 * `regras/interior/planta/chaoDoQuintal.ts`.
 */
import type { PinceladaDeTextura, RegionPoint } from '../types/map'

type Texturas = PinceladaDeTextura[] | undefined

/** A casa cuja planta pintou este passo. `undefined` = o passo é do mestre. */
export function casaDoChao(passo: PinceladaDeTextura): string | undefined {
  return passo.tipo === 'balde' ? passo.planta?.casa : undefined
}

/** O passo da planta com o contorno noutro lugar, da mesma casa ou da cópia dela (o do mestre volta como está). */
export function chaoNoLugar(passo: PinceladaDeTextura, onde: (p: RegionPoint) => RegionPoint, casa?: string): PinceladaDeTextura {
  if (passo.tipo !== 'balde' || passo.planta === undefined || passo.alvo.tipo !== 'area') return passo
  return { ...passo, alvo: { tipo: 'area', pontos: passo.alvo.pontos.map(onde) }, planta: casa === undefined ? passo.planta : { casa } }
}

/** A lista sem o chão que a planta de `casa` pintou. Nada saiu: a própria lista; nada sobrou: `undefined`. */
export function semOChaoDaPlanta(texturas: Texturas, casa: string): Texturas {
  const ficam = texturas?.filter((passo) => casaDoChao(passo) !== casa)
  if (texturas === undefined || ficam === undefined || ficam.length === texturas.length) return texturas
  return ficam.length === 0 ? undefined : ficam
}

/** A lista com o chão da planta de `casas` trocado por `muda`. Nenhum é delas: a própria lista. */
export function comOChaoDaPlanta(texturas: Texturas, casas: ReadonlySet<string>, muda: (passo: PinceladaDeTextura) => PinceladaDeTextura): Texturas {
  const eDelas = (passo: PinceladaDeTextura): boolean => casas.has(casaDoChao(passo) ?? '')
  return texturas?.some(eDelas) === true ? texturas.map((passo) => (eDelas(passo) ? muda(passo) : passo)) : texturas
}
