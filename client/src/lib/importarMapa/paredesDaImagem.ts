/**
 * AS PAREDES QUE A IMAGEM JÁ DESENHA (22/12/2026, item 27). Nascem com `hidden` (ninguém as pinta por cima da arte, e o
 * mestre as vê tracejadas) e com `naImagem`: não são segredo. A parede invisível de sempre some do recorte, e na tela do
 * jogador a luz passaria por ela; a da imagem ele conhece quando a vê, como qualquer parede. A tela dele não a pinta
 * enquanto a imagem estiver lá; sem a imagem (a chave desligada), pinta, senão ele andaria num vazio cheio de barreiras.
 */
import type { MapData, Wall } from '../../types/map'

export type ParedeDaImagem = Wall & { naImagem?: true }

/** Veio do mapa pronto. A parede que o mestre tornou visível na ficha dela sai do recorte sem a marca: é parede comum. */
export const soNaImagem = (parede: ParedeDaImagem): boolean => parede.naImagem === true

/** Com a imagem na tela, esta não se pinta por cima. A porta pinta sempre: aberta ou fechada, a imagem não muda. */
export const aImagemPinta = (parede: ParedeDaImagem): boolean => soNaImagem(parede) && parede.door === null

export const temParedeDaImagem = (map: Pick<MapData, 'walls'>): boolean => map.walls.some(soNaImagem)

/** A cópia de cada parede, lista e mapa é sempre a mesma: a planta lembrada compara por referência. */
const paredesProntas = new WeakMap<Wall, Wall>()
const listasProntas = new WeakMap<readonly Wall[], Wall[]>()
const mapasProntos = new WeakMap<MapData, MapData>()
/** As que já saíram daqui: o recorte passa o mapa por esta conta mais de uma vez. */
const jaProntas = new WeakSet<Wall>()

function paraORecorte(parede: ParedeDaImagem): Wall {
  if (!soNaImagem(parede) || jaProntas.has(parede)) return parede
  const pronta = paredesProntas.get(parede)
  if (pronta !== undefined) return pronta
  const { naImagem: _marca, hidden, ...comum } = parede
  // A porta segue com a marca: a secreta vira parede lisa no recorte e tem de sair igual às vizinhas dela.
  const nova: ParedeDaImagem = hidden === true || parede.door !== null ? { ...comum, naImagem: true } : comum
  paredesProntas.set(parede, nova)
  jaProntas.add(nova)
  return nova
}

/** Uma vez por lista: a ficha que anda troca o mapa, e não as paredes. */
function listaParaORecorte(paredes: Wall[]): Wall[] {
  const pronta = listasProntas.get(paredes)
  if (pronta !== undefined) return pronta
  const novas = paredes.map(paraORecorte)
  const lista = novas.some((w, i) => w !== paredes[i]) ? novas : paredes
  listasProntas.set(paredes, lista)
  return lista
}

/** O mapa como o recorte do jogador o lê: a parede da imagem barra a luz e o passo como parede comum. */
export function comParedesDaImagem(map: MapData): MapData {
  const pronto = mapasProntos.get(map)
  if (pronto !== undefined) return pronto
  const walls = listaParaORecorte(map.walls)
  const mapa = walls === map.walls ? map : { ...map, walls }
  mapasProntos.set(map, mapa)
  return mapa
}
