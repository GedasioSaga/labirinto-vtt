/** PÔR E MUDAR UM LUGAR PRONTO: o gesto inteiro, do pedido ao recado que a tela mostra. A conta mora em `regras/lugares/` e a gravação em `mapa/fatiaDosLugares.ts`. */
import { oQuePrende } from '../../regras/lugares/cadeado'
import { SEM_ESPACO } from '../../regras/lugares/montar'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import type { EscolhasDoLugar, TipoDeLugar } from '../../types/mapa/lugares'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import type { LugarFeito } from '../mapa/fatiaDosLugares'
import { contarEGravar } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { cenaAbertaDaVida } from '../vidaStore'
import { mostrar } from './naTela'

export const COM_GENTE = 'O lugar ficou como estava: há jogadores no trem dele.'

/** A primeira zona de uso Parque da cidade desta cena: o passeio segue os horários dela. */
export function zonaDoParque(): string | undefined {
  const { map } = useMapStore.getState()
  return cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
}

/** O recado de um gesto. O lugar que mudou é mostrado inteiro. */
function contar(feito: LugarFeito | 'semEspaco' | 'comGente' | null, tipo: TipoDeLugar, pronto: string): void {
  const { dizer } = useFerramentaDosLugares.getState()
  if (feito === null) return dizer(oQuePrende(tipo))
  if (feito === 'comGente') return dizer(COM_GENTE)
  if (feito === 'semEspaco') return dizer(SEM_ESPACO)
  mostrar(feito.lugar)
  dizer([pronto, ...feito.avisos].join(' '))
}

/** Refaz o lugar com outras escolhas, no mesmo terreno. */
export async function refazerOLugar(id: string, tipo: TipoDeLugar, muda: Partial<EscolhasDoLugar>, pronto: string): Promise<void> {
  const { adiantarRefazer, refazerLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  await contarEGravar(() => adiantarRefazer(id, muda, zona), () => contar(refazerLugar(id, muda, zona, true), tipo, pronto))
}

/** Troca a cor ou a gente, sem refazer. `false` = a planta de hoje é outra, e só refazendo. */
export function trocarOLugar(id: string, tipo: TipoDeLugar, muda: Partial<Pick<EscolhasDoLugar, 'cor' | 'gente'>>, pronto: string): boolean {
  const feito = useMapStore.getState().trocarLugar(id, muda, zonaDoParque())
  if (feito === 'precisaRefazer') return false
  contar(feito, tipo, pronto)
  return true
}

/** Põe o lugar das escolhas da tela no terreno livre mais perto de `alvo` (px de mundo). O próximo do mesmo tipo já sai diferente. */
export async function porOLugar(alvo: { readonly x: number; readonly y: number }, nomeDoTipo: string): Promise<void> {
  const { escolhas, nome, sortearOutra, nomear, escolher } = useFerramentaDosLugares.getState()
  const { adiantarLugar, porLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  const dados = { ...(nome.trim() === '' ? {} : { nome: nome.trim() }), ...(zona === undefined ? {} : { zona }) }
  await contarEGravar(() => adiantarLugar(escolhas, alvo, dados), () => {
    const feito = porLugar(escolhas, alvo, dados, true)
    if (feito !== null && feito !== 'semEspaco') {
      sortearOutra()
      nomear('')
      escolher(feito.lugar.id)
    }
    contar(feito, escolhas.tipo, `${nomeDoTipo} no mapa. Ctrl+Z tira tudo.`)
  })
}
