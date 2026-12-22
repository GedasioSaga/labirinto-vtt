/**
 * AS PAREDES QUE A IMAGEM JÁ DESENHA (22/12/2026, item 27). Nascem com `hidden` (ninguém as pinta por cima da arte, e o
 * mestre as vê tracejadas) e com `naImagem`: não são segredo. A parede invisível de sempre some do recorte, e na tela do
 * jogador a luz passaria por ela; a da imagem ele conhece quando a vê, como qualquer parede, e a tela dele só não a pinta.
 */
import type { MapData, Wall } from '../../types/map'
import { fundoQueVaiAoJogador } from '../fundoDoJogador'

export type ParedeDaImagem = Wall & { naImagem?: true }

/** A parede que o jogador recebe e não pinta. A que o mestre tornou visível na ficha dela volta a ser parede comum. */
export const soNaImagem = (parede: ParedeDaImagem): boolean => parede.naImagem === true

export const temParedeDaImagem = (map: Pick<MapData, 'walls'>): boolean => map.walls.some(soNaImagem)

/** A cópia de cada parede e de cada mapa é sempre a mesma: a planta lembrada compara por referência. */
const semPintar = new WeakMap<Wall, Wall>()
const pintadas = new WeakMap<Wall, Wall>()
const mapasProntos = new WeakMap<MapData, MapData>()

function paraORecorte(parede: ParedeDaImagem, aImagemVai: boolean): Wall {
  if (!soNaImagem(parede)) return parede
  const { naImagem: _marca, hidden, ...comum } = parede
  const calada = hidden === true && aImagemVai
  const guardadas = calada ? semPintar : pintadas
  const pronta = guardadas.get(parede)
  if (pronta !== undefined) return pronta
  const nova: ParedeDaImagem = calada ? { ...comum, naImagem: true } : comum
  guardadas.set(parede, nova)
  return nova
}

/**
 * O mapa como o recorte do jogador o lê: a parede da imagem barra a luz e o passo como parede comum. Sem a imagem na tela
 * dele (a chave desligada), ela vai sem a marca e é pintada, senão ele andaria num vazio cheio de barreiras.
 */
export function comParedesDaImagem(map: MapData): MapData {
  const pronto = mapasProntos.get(map)
  if (pronto !== undefined) return pronto
  const aImagemVai = fundoQueVaiAoJogador(map) !== null
  const mapa = temParedeDaImagem(map) ? { ...map, walls: map.walls.map((w) => paraORecorte(w, aImagemVai)) } : map
  mapasProntos.set(map, mapa)
  return mapa
}
