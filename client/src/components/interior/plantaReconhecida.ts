import type { GradeDaSala } from '../../regras/interior/gradeDaSala'
import type { PlantaGerada } from '../../regras/interior/planta/gerador'
import { paredesDaPlanta } from '../../regras/interior/planta/paredes'
import type { MapData, PlantaDaCasa, Wall } from '../../types/map'
import type { EscolhaDaPlanta } from './plantasDaCasa'

/*
 * A PLANTA QUE JÁ ESTÁ NA CASA (24/12/2026): ao reabrir a ficha, a tela acha no conjunto a planta que a casa tem, pela
 * marca gravada na sala e pelas paredes. Sem isso a ficha reaberta não marcava nenhuma e escondia "Outros móveis".
 */

export interface PlantaReconhecida {
  /** O índice dela no conjunto: "Planta 2" é o 1. */
  readonly indice: number
  readonly paredes: readonly string[]
  /** A parede de cada porta, na ordem de `PlantaGerada.portas`; '' = o mestre a tirou. */
  readonly portas: readonly string[]
  readonly vezDosMoveis: number
}

/** Quantas das paredes da planta têm de estar na casa: abaixo disso a casa já é outra (mudou de tamanho, perdeu paredes). */
const PARTE_DAS_PAREDES = 0.8
/** A parede do mapa é a da planta se o meio dela cai a até isto do lugar, em casas. */
const PERTO_EM_CASAS = 0.25

const meio = (w: Wall): { readonly x: number; readonly y: number } => ({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 })

function mesmaMarca(planta: PlantaGerada, marca: PlantaDaCasa): boolean {
  const { comodos } = planta.marca
  if (marca.semente !== undefined && marca.semente !== planta.semente) return false
  return planta.marca.estrategia === marca.estrategia && comodos.length === marca.comodos.length && comodos.every((c, i) => c.ancora === marca.comodos[i].ancora && c.uso === marca.comodos[i].uso)
}

/**
 * A planta da casa entre as do conjunto; `null` = nenhuma serve. A parede confere pela assinatura de quando nasceu (o
 * mestre pode tê-la mudado) ou pelo lugar (a casa arrastada inteira).
 */
export function reconhecerAPlanta(map: Pick<MapData, 'regions' | 'walls'>, salaId: string, grade: GradeDaSala, conjunto: { readonly plantas: readonly PlantaGerada[]; readonly escolha: EscolhaDaPlanta }): PlantaReconhecida | null {
  const marca = map.regions.find((r) => r.id === salaId)?.planta
  if (marca === undefined) return null
  const { tipo, epoca, padrao } = conjunto.escolha
  if (marca.tipo !== tipo || (marca.epoca ?? epoca) !== epoca || (marca.padrao ?? padrao) !== padrao) return null
  const daCasa = map.walls.filter((w) => w.planta?.casa === salaId)
  const assinaturas = new Set(daCasa.map((w) => w.planta?.assinatura))
  const perto = PERTO_EM_CASAS * grade.lado
  const noLugar = (a: Wall, b: Wall): boolean => Math.hypot(meio(a).x - meio(b).x, meio(a).y - meio(b).y) <= perto
  for (const [indice, planta] of conjunto.plantas.entries()) {
    if (planta.vez !== marca.vez || !mesmaMarca(planta, marca)) continue
    let n = 0
    const feitas = paredesDaPlanta(grade, planta, salaId, () => `esperada-${(n += 1)}`)
    const parte = (confere: (w: Wall) => boolean): number => feitas.paredes.filter(confere).length / Math.max(1, feitas.paredes.length)
    const estao = parte((w) => assinaturas.has(w.planta?.assinatura)) >= PARTE_DAS_PAREDES || parte((w) => daCasa.some((d) => noLugar(d, w))) >= PARTE_DAS_PAREDES
    if (!estao) continue
    const portas = feitas.portas.map((id) => {
      const esperada = feitas.paredes.find((w) => w.id === id)
      return daCasa.find((d) => d.door !== null && esperada !== undefined && (d.planta?.assinatura === esperada.planta?.assinatura || noLugar(d, esperada)))?.id ?? ''
    })
    return { indice, paredes: daCasa.map((w) => w.id), portas, vezDosMoveis: marca.vezDosMoveis ?? 1 }
  }
  return null
}
