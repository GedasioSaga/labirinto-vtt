/** Tirar itens do mapa: o Delete, o Ctrl+X e a borracha passam por aqui, com a mesma regra do que está em cima dos móveis. */
import { comOSegredoDeBaixo } from '../../regras/interior/oQueEstaEmCima'
import * as mapFactory from '../../lib/mapFactory'
import { semItensDoTerreno } from '../../lib/terrenoNaSelecao'
import { semOsTrilhos } from '../../lib/trilhosNaSelecao'
import { semNoChao } from '../../lib/noChaoDaSelecao'
import { ehGenteDoBairro } from '../../regras/populacao/rua/doBairro'
import { semCarimbos } from '../../lib/carimbos'
import type { SelectionSet } from '../../lib/selectionModel'
import type { MapData } from '../../types/map'
import { ficouAVistaPorDescoberta, type OQueAMesaViu, quantosViraramSecretos, semChaveNaSala } from '../../regras/salaSecretaApagada'
import { useToastStore } from '../toastStore'
import { CHAVE_DO_SEGREDO, CHAVE_DOS_TRAVADOS, textoDosQueViraramSecretos, textoDosTravadosQueFicaram } from './textos'

/** A gente do bairro fica: o Delete que não apaga nada tem de dizer por quê. */
export function avisarDaGenteDoBairro(): void {
  useToastStore.getState().push('info', 'A gente das ruas do bairro fica: quem a muda é a ficha do bairro, no Construtor.')
}

/**
 * O mapa sem os itens. Despacho por `item.kind`, que reusa mapFactory direto (as mesmas funções que os removers de 1 item
 * chamam por baixo), sem passar pelas ações com histórico próprio. O que ficou no ar sobre um móvel que a jogadora não
 * recebia vira secreto (`comOSegredoDeBaixo`), menos o que algum jogador já conhecia (`viu`). Quem sai é a conta de
 * `separarOsTravados`.
 */
export function semOsItens(map: MapData, itens: SelectionSet, viu: OQueAMesaViu): MapData {
  let next = map
  // Carimbos aos milhares: juntos, um filtro só no fim (não um por item).
  // Fase 4: águas e riscos do Barranco também, no mesmo passo.
  const carimbos = new Set<string>()
  const aguas = new Set<string>()
  const riscos = new Set<string>()
  const abismos = new Set<string>()
  const trilhos = new Set<string>()
  const noChao = new Set<string>()
  const objetos: string[] = []
  for (const item of itens) {
    switch (item.kind) {
      case 'token': next = mapFactory.removeToken(next, item.id); break
      case 'wall': next = mapFactory.removeWall(next, item.id); break
      case 'light': next = mapFactory.removeLight(next, item.id); break
      case 'region': next = mapFactory.removeRegion(next, item.id, viu); break
      case 'stair': next = mapFactory.removeStair(next, item.id); break
      case 'prop': next = mapFactory.removeProp(next, item.id); objetos.push(item.id); break
      case 'drawing': next = mapFactory.removeDrawing(next, item.id); break
      case 'floor': next = mapFactory.removeFloorPiece(next, item.id); break
      case 'carimbo': carimbos.add(item.id); break
      case 'pin': next = mapFactory.removePin(next, item.id); break
      case 'zone': next = mapFactory.removeConcealZone(next, item.id); break
      case 'agua': aguas.add(item.id); break
      case 'barranco': riscos.add(item.id); break
      case 'abismo': abismos.add(item.id); break
      case 'trilho': trilhos.add(item.id); break
      case 'poca':
      case 'plataforma':
      case 'gente': noChao.add(item.id); break
      default: {
        // Exaustivo pelo compilador: tipo novo em `SelectionKind` sem regra de apagar não compila.
        const semRegra: never = item.kind
        throw new Error(`removeSelected: tipo sem regra de apagar: ${String(semRegra)}`)
      }
    }
  }
  if ((next.gente ?? []).some((a) => noChao.has(a.id) && ehGenteDoBairro(a))) avisarDaGenteDoBairro()
  return comOSegredoDeBaixo(map, semNoChao(semOsTrilhos(semItensDoTerreno(semCarimbos(next, carimbos), aguas, riscos, abismos), trilhos), noChao), objetos, viu.descobertas)
}

/** "1 item travado ficou. Destrave para apagar.": um aviso só, mesmo com a borracha arrastada por várias mesas. */
export function avisarDosTravados(quantos: number): void {
  if (quantos > 0) useToastStore.getState().push('info', textoDosTravadosQueFicaram(quantos, 'item'), undefined, { chave: CHAVE_DOS_TRAVADOS })
}

/**
 * O que virou secreto porque a sala ou o móvel que o escondia saiu, o que ficou à vista porque um jogador já conhecia a sala, e
 * o que ficou lá sem essa chave: o mestre fica sabendo. `viu` é o de ANTES de apagar (`oQueAMesaViu`), o mesmo da regra.
 */
export function avisarDoSegredo(antes: MapData, depois: MapData, viu: OQueAMesaViu): void {
  if (antes === depois) return
  const texto = textoDosQueViraramSecretos({
    quantos: quantosViraramSecretos(antes, depois),
    jaConheciam: ficouAVistaPorDescoberta(antes, depois, viu),
    semChave: semChaveNaSala(antes, depois, viu),
  })
  if (texto !== null) useToastStore.getState().push('info', texto, undefined, { chave: CHAVE_DO_SEGREDO })
}
