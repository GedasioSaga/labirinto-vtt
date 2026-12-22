/** OS CAMINHOS DO PROGRAMA que a casa da barra chama (22/12/2026, item 45): os mesmos dos botões que já existem. */
import type { FeitoDaAutomacao, MeiosDaBarra } from '../../lib/barraDoMestre/acionar'
import { mapObjectKey } from '../../lib/mapObjects'
import { fraseDoAcionarAgora } from '../../regras/automacao/fraseDoFeito'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { acionarDoMestre } from '../../servicos/automacao'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBarraDoMestreStore } from '../../stores/barraDoMestreStore'
import { irAoAchado } from '../../stores/buscaDoMestre'
import { useCronometroStore } from '../../stores/cronometroStore'
import { goToProp } from '../../stores/mapObjectNavigation'
import { automacaoDe } from '../../stores/mapStore'
import { useRpgStore } from '../../stores/rpgStore'
import type { BarraDoMestreProps } from './BarraDoMestre'
import { mundoDeAgora } from './mundoDaBarra'

const TIPO_NA_LISTA = { ficha: 'token', pino: 'pin' } as const

function irAPeca(cenaId: string, peca: 'ficha' | 'objeto' | 'pino', id: string): boolean {
  if (peca !== 'objeto') return irAoAchado({ sceneId: cenaId, objectKey: mapObjectKey(TIPO_NA_LISTA[peca], id) })
  // A mobília comum não entra em "Objetos do mapa": a cena abre primeiro, e o "Ir até lá" é o do objeto.
  const aventura = useAdventureStore.getState()
  if (cenaId !== aventura.activeSceneId && !aventura.switchScene(cenaId)) return false
  return goToProp(id)
}

function acionar(cenaId: string, onde: 'objeto' | 'pino', id: string): FeitoDaAutomacao {
  const map = mundoDeAgora().mapa(cenaId)
  if (map === undefined) return { recusa: 'a cena dela não abriu.' }
  const estados = useAdventureStore.getState().adventure?.estados ?? []
  const nomes = { estados, relogios: useCronometroStore.getState().lista.map((c) => ({ id: c.id, nome: c.rotulo })) }
  const acionavel = { tipo: onde, id }
  const previa = fraseDoAcionarAgora(automacaoDe(map, acionavel), estados, (efeito) => nomeDoAlvo(map, efeito, nomes))
  if ('recusa' in previa) return previa
  // A cena aberta mora no mapStore, e só a de fundo leva o id: com o id da aberta, a conta sairia do mapa guardado.
  const deFundo = cenaId !== useAdventureStore.getState().activeSceneId
  const feita = acionarDoMestre(deFundo ? { acionavel, sceneId: cenaId } : { acionavel })
  if (feita === null) return { recusa: 'Nada a rodar.' }
  return deFundo ? { frase: previa.frase, desfazer: feita.desfazer } : { frase: previa.frase }
}

export function meiosDoApp({ irACena, rolar }: BarraDoMestreProps): MeiosDaBarra {
  return {
    tocarSom: (somId) => useBarraDoMestreStore.getState().tocador?.(somId) ?? false,
    irACena,
    abrirPersonagem: (personagemId) => useRpgStore.getState().abrirFicha(personagemId),
    irAPeca,
    acionar,
    rolar,
  }
}
