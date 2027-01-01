/**
 * O LUGAR NA MÃO: o que o mestre escolheu e ainda não pôs. A sombra dele anda com o mouse (`components/lugares/SombraDoLugarNoMapa.tsx`), e o
 * próximo clique no mapa o põe. Só da tela: nada daqui é gravado nem vai à mesa.
 */
import { create } from 'zustand'
import type { Ponto } from '../regras/cidade/contas'
import { cantoDaSombra, conferir, mesmasListas, oQueSegura, prepararTerreno, type ContaDaSombra } from '../regras/lugares/terrenoDaSombra'
import type { MapData } from '../types/map'
import type { EntradaDoLugar, TamanhoDoLugar } from '../types/mapa/lugares'
import { useEscolhaNoMapaStore } from './escolhaNoMapaStore'
import type { CantoDoMapa } from './mapa/fatiaDosLugares'
import { useMapStore } from './mapStore'

/** Quem arma o próximo clique do mapa. */
export const DONO_DA_SOMBRA = 'lugarNaMao'

export interface LugarNaMao {
  /** Quem pôs na mão: o painel dele refaz a sombra quando uma escolha muda. */
  readonly dono: 'lugar' | 'cena' | 'levar' | 'copia' | 'base' | 'mega'
  readonly nome: string
  /** O tamanho de verdade, já virado, em casas. */
  readonly lados: Ponto
  /** O lado da porta, para a marca na sombra; `null` = não tem lado. */
  readonly porta: { readonly lado: EntradaDoLugar; readonly nome: string } | null
  readonly praia?: TamanhoDoLugar
  /** A praia que usa o mar do mapa não trouxe o dela: longe de outra beira, ficaria sem água. */
  readonly soNoMar?: true
  /** Os andares em que ele põe alguma coisa, a contar do dele, que é o 0. */
  readonly desniveis: readonly number[]
  /** O andar dele, quando não é o que está aberto na tela. */
  readonly piso?: number
  /** O mapa sem ele: quem só muda de canto não esbarra em si mesmo. */
  readonly semEle?: (map: MapData) => MapData
  readonly por: (onde: CantoDoMapa, cresce: boolean) => void
  readonly girar?: () => void
}

interface SombraDoLugar {
  readonly naMao: LugarNaMao | null
  /** A cena e a ferramenta de quando ele foi para a mão: trocou uma delas, ele sai da mão. */
  readonly pegoEm: { readonly cena: string; readonly ferramenta: string } | null
  readonly porCima: boolean
  readonly pegar: (lugar: LugarNaMao) => void
  readonly largar: () => void
  readonly ligarPorCima: (porCima: boolean) => void
}

/** O mapa sem o que está na mão, guardado: só se refaz quando muda algo que segura o terreno. O relógio da vida troca o mapa a cada passo de NPC. */
let semOQueAnda: { readonly segura: readonly unknown[]; readonly semEle: LugarNaMao['semEle']; readonly fica: MapData } | null = null
function oQueFica(map: MapData, { semEle }: LugarNaMao): MapData {
  if (semEle === undefined) return map
  const segura = oQueSegura(map)
  if (semOQueAnda === null || semOQueAnda.semEle !== semEle || !mesmasListas(semOQueAnda.segura, segura)) semOQueAnda = { segura, semEle, fica: semEle(map) }
  return semOQueAnda.fica
}

const SO_NA_BEIRA = 'Esta praia usa o mar do mapa: leve para a beira de um mar.'

/** O que está na mão cabe com o canto em `em`? */
export function contaNaMao(lugar: LugarNaMao, map: MapData, pisoAtivo: number, em: Ponto): ContaDaSombra {
  const piso = lugar.piso ?? pisoAtivo
  const conta = conferir(prepararTerreno(oQueFica(map, lugar), lugar.desniveis.map((d) => piso + d)), em, lugar.lados, lugar.praia === undefined || lugar.porta === null ? undefined : { entrada: lugar.porta.lado, tamanho: lugar.praia })
  return lugar.soNoMar === true && conta.cabe && !conta.noMar ? { ...conta, cabe: false, cresce: false, semMapa: true, porque: SO_NA_BEIRA } : conta
}

export const useSombraDoLugar = create<SombraDoLugar>()((set, get) => {
  /** O clique no mapa. Onde não cabe, ele fica na mão: a sombra e a barra já dizem por quê. */
  function apontar({ x, y }: { readonly x: number; readonly y: number }): void {
    const { naMao, porCima, largar } = get()
    if (naMao === null) return
    const { map, pisoAtivo } = useMapStore.getState()
    const em = cantoDaSombra([x / map.grid, y / map.grid], naMao.lados)
    const conta = contaNaMao(naMao, map, pisoAtivo, em)
    if (!conta.cabe && (conta.semMapa || !porCima)) return
    largar()
    naMao.por({ em, ...(conta.noMar ? { noMar: true } : {}) }, conta.cresce)
  }
  return {
    naMao: null,
    pegoEm: null,
    porCima: false,
    pegar: (naMao) => {
      const { map, activeTool } = useMapStore.getState()
      // Girar ou mudar uma escolha com ele na mão não desliga o "por cima".
      const mesmo = get().naMao?.dono === naMao.dono
      set({ naMao, pegoEm: { cena: map.id, ferramenta: activeTool }, porCima: mesmo && get().porCima })
      useEscolhaNoMapaStore.getState().armar({ dono: DONO_DA_SOMBRA, aoEscolher: apontar })
    },
    largar: () => {
      if (get().naMao === null) return
      semOQueAnda = null
      set({ naMao: null, pegoEm: null, porCima: false })
      const { escolha, desarmar } = useEscolhaNoMapaStore.getState()
      if (escolha?.dono === DONO_DA_SOMBRA) desarmar()
    },
    ligarPorCima: (porCima) => set({ porCima }),
  }
})
