/** PÔR E MUDAR UM LUGAR PRONTO: o gesto inteiro, do pedido ao recado que a tela mostra. A conta mora em `regras/lugares/` e a gravação em `mapa/fatiaDosLugares.ts`. */
import { oQuePrende } from '../../regras/lugares/cadeado'
import { SEM_ESPACO } from '../../regras/lugares/montar'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import type { EscolhasDoLugar, HoraDoLugar, TipoDeCena, TipoDeLugar } from '../../types/mapa/lugares'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import type { CantoDoMapa, LugarFeito, PontoDoMapa } from '../mapa/fatiaDosLugares'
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

/** Põe um lugar, ou uma cena pronta: ele já nasce escolhido na lista, e a câmera o mostra inteiro. */
export async function porEsteLugar(escolhas: EscolhasDoLugar, onde: PontoDoMapa | CantoDoMapa, nome = ''): Promise<void> {
  const { adiantarLugar, porLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  const dados = { ...(nome.trim() === '' ? {} : { nome: nome.trim() }), ...(zona === undefined ? {} : { zona }) }
  await contarEGravar(() => adiantarLugar(escolhas, onde, dados), () => {
    const feito = porLugar(escolhas, onde, dados, true)
    if (feito !== null && feito !== 'semEspaco') useFerramentaDosLugares.getState().escolher(feito.lugar.id)
    contar(feito, escolhas.tipo, `${NOME_DO_TIPO[escolhas.tipo]} no mapa. Ctrl+Z tira tudo.`)
  })
}

/** O lugar das escolhas da tela, no terreno livre mais perto de `alvo` (px de mundo). O próximo do mesmo tipo já sai diferente. */
export async function porOLugar(alvo: PontoDoMapa): Promise<void> {
  const { escolhas, nome, sortearOutra, nomear } = useFerramentaDosLugares.getState()
  await porEsteLugar(escolhas, alvo, nome)
  sortearOutra()
  nomear('')
}

/** A cena pronta dos botões da ferramenta Chão. */
export const porACena = (tipo: TipoDeCena, hora: HoraDoLugar, alvo: PontoDoMapa): Promise<void> => porEsteLugar({ ...useFerramentaDosLugares.getState().escolhas, tipo, hora }, alvo)
