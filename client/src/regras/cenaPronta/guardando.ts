/**
 * REFAZER UMA CENA PRONTA GUARDANDO O QUE O MESTRE MEXEU. A planta da cena é uma só, e cada peça se compara com a da mesma vez. O lugar que nasceu dentro
 * dela também: o que ele só ajeitou é guardado peça a peça; o que ele refez ou levou para outro canto fica inteiro; o que ele tirou não volta. Puro.
 */
import type { MapData } from '../../types/map'
import type { EscolhasDoLugar, LugarNoMapa } from '../../types/mapa/lugares'
import { comAsCoisas, NADA_ANDA, semAsCoisas, suasCoisas } from '../lugares/guardando/coisas'
import { guardarAsPecas, somar, type ContaDoQueFica } from '../lugares/guardando/guardar'
import { comAsPecas, NAO_DA_PARA_GUARDAR } from '../lugares/guardando/lugar'
import { comLista, listaDe, TIPOS_EM_LISTA } from '../lugares/guardando/peca'
import { recadoDoQueFicou } from '../lugares/guardando/recado'
import { acharInteiro } from '../lugares/inteiro'
import type { LugarPosto } from '../lugares/montar'
import { chaoComOLugar } from '../lugares/ordemDoChao'
import { semOsLugares } from '../lugares/tirar'
import { lugaresDeDentro } from '../lugares/vivos'
import { cenaDeNovo, cenaRefeita, ESCOLHAS, type Cena } from './cenas'

/** O mapa com as peças deste lugar como estavam em `antes`. */
function comOLugarDeAntes(map: MapData, antes: MapData, lugar: LugarNoMapa): MapData {
  const ids = new Set(lugar.pecas.map((p) => p.id))
  const salas = new Set(lugar.pecas.filter((p) => p.tipo === 'sala').map((p) => p.id))
  // A porta que ele abriu partiu a parede, e a gente que ele pôs na sala não está na lista do lugar.
  const dele = (p: { readonly id: string; readonly regionId?: string; readonly sala?: string }): boolean => ids.has(p.id) || (p.regionId !== undefined && salas.has(p.regionId)) || (p.sala !== undefined && salas.has(p.sala))
  return TIPOS_EM_LISTA.reduce((atual, tipo) => {
    const voltam = listaDe(antes, tipo).filter(dele)
    if (voltam.length === 0) return atual
    if (tipo === 'chao') return { ...atual, floor: chaoComOLugar(atual.floor, antes.floor.filter(dele), map.grid, antes.floor, true) }
    return comLista(atual, tipo, [...listaDe(atual, tipo), ...voltam])
  }, map)
}

export function cenaGuardando(map: MapData, cena: Cena, muda: Partial<EscolhasDoLugar>, novoId: () => string): LugarPosto | typeof NAO_DA_PARA_GUARDAR {
  const inteiro = acharInteiro(map, { qual: 'lugar', id: cena.id })
  if (inteiro === null) return NAO_DA_PARA_GUARDAR
  const coisas = suasCoisas(map, inteiro)
  const [igual, posta] = [cenaDeNovo(map, cena), cenaRefeita(semAsCoisas(map, coisas), cena, muda, novoId, (_antes, depois) => depois)]
  const daCena = guardarAsPecas({ antes: map, era: cena, nasceu: { map: igual.map, pecas: igual.lugar.pecas }, depois: posta.map, novo: posta.lugar, mesmaPlanta: true })
  if (daCena === null) return NAO_DA_PARA_GUARDAR
  const [eram, nasceram] = [lugaresDeDentro(map, cena), lugaresDeDentro(igual.map, igual.lugar)]
  let conta: ContaDoQueFica = daCena.conta()
  let atual = daCena.map
  const ficam: LugarNoMapa[] = []
  for (const novo of lugaresDeDentro(posta.map, posta.lugar)) {
    // Os de dentro são cada um de um tipo, e é por ele que se acham.
    const [era, nasceu] = [eram.find((l) => l.tipo === novo.tipo), nasceram.find((l) => l.tipo === novo.tipo)]
    const mesmoCanto = era !== undefined && nasceu !== undefined && ESCOLHAS.every((campo) => era[campo] === nasceu[campo]) && Math.abs(era.x - nasceu.x) < 1 && Math.abs(era.y - nasceu.y) < 1
    const guardado = mesmoCanto ? guardarAsPecas({ antes: map, era, nasceu: { map: igual.map, pecas: nasceu.pecas }, depois: atual, novo, mesmaPlanta: true }) : null
    if (guardado !== null) {
      atual = guardado.map
      conta = somar(conta, guardado.conta())
      ficam.push(comAsPecas(novo, { ...guardado, pecas: guardado.pecas as LugarNoMapa['pecas'] })) // as: as peças são as do lugar novo e as do antigo, que são deste tipo
      continue
    }
    atual = semOsLugares(atual, [novo])
    conta = somar(conta, { ficaram: 1, andaram: 0, naoCouberam: 0, sairam: 0, novasDeFora: 0 })
    if (era === undefined) continue
    atual = comOLugarDeAntes(atual, map, era)
    ficam.push(era)
  }
  const { dentro: _antes, ...semDentro } = comAsPecas(posta.lugar, { ...daCena, pecas: daCena.pecas as LugarNoMapa['pecas'] }) // as: as peças são as da cena nova e as da antiga, que são deste tipo
  const lugar: LugarNoMapa = { ...semDentro, ...(ficam.length === 0 ? {} : { dentro: ficam.map((l) => l.id) }) }
  const filhas = new Set([...(posta.lugar.dentro ?? []), ...ficam.map((l) => l.id)])
  const comTudo = comAsCoisas(map, atual, coisas, NADA_ANDA)
  const lugares = (posta.map.lugares ?? []).filter((l) => !filhas.has(l.id)).flatMap((l) => (l.id === cena.id ? [lugar, ...ficam] : [l]))
  return { map: { ...comTudo, lugares }, lugar, avisos: [...posta.avisos, ...recadoDoQueFicou(conta)] }
}
