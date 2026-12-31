/** A PLANTA DE UMA BASE: o jeito escolhido, mobiliado e no estado que o mestre pediu. Se alguma porta ficar sem caminho, sorteia de novo. Puro. */
import type { EscolhasDaBase } from '../../types/mapa/marinha'
import { canhoesDaBase, ladosDaBase, prediosDaBase } from './escolhas'
import { comOEstado, semFechar, VAZIO } from './estado'
import { fortaleza } from './jeitos/fortaleza'
import { baseGigante } from './jeitos/gigante'
import { ilhaInteira } from './jeitos/ilha'
import { baseMedia } from './jeitos/media'
import { baseSimples } from './jeitos/simples'
import { comecarObra, type PlantaDaBase } from './obra'
import type { Pedido } from './partes'
import { mobiliarPredios } from './predios'
import { semCaminho } from './vistoria'

function doJeito(escolhas: EscolhasDaBase, semente: number): PlantaDaBase {
  const { jeito } = escolhas
  const lados = ladosDaBase(escolhas)
  const pedido: Pedido = { predios: prediosDaBase(escolhas), canhoes: canhoesDaBase(escolhas), noMar: escolhas.entorno === 'mar' || escolhas.tipo === 'ilha' }
  switch (jeito) {
    case 'vigia':
    case 'fortim':
      return baseSimples(jeito, semente, lados, pedido)
    case 'patio':
    case 'doca':
      return baseMedia(jeito, semente, lados, pedido)
    case 'estaleiro':
    case 'quartel':
      return baseGigante(jeito, semente, lados, pedido)
    case 'aneis':
    case 'estrela':
      return fortaleza(jeito, semente, lados, pedido)
    case 'baia':
    case 'pico':
    case 'comprida':
      return ilhaInteira(jeito, semente, lados, pedido)
  }
}

/** Quantas vezes se sorteia de novo antes de ficar com a melhor. */
const TENTATIVAS = 5
/** Longe das sementes do mestre: a segunda tentativa da 7 não pode ser a primeira da 8. */
const PULO = 100_003

/** Até este tamanho, em casas quadradas, a coisa do pátio é solta: o banco, as caixas, o palete, o vaso. */
const SOLTA = 3

/** Nenhum sorteio deixou todas as portas livres: sai a coisa solta do pátio que fecha o caminho, como quem arrasta o banco. */
function semOsSoltosNaPorta(planta: PlantaDaBase): PlantaDaBase {
  const soltos = planta.objetos.filter((o) => o.andar === undefined && o.canhao !== true && o.lados[0] * o.lados[1] <= SOLTA)
  const daPlanta = new Set(soltos)
  const ficam = new Set(semFechar({ ...planta, objetos: planta.objetos.filter((o) => !daPlanta.has(o)) }, soltos))
  return { ...planta, objetos: planta.objetos.filter((o) => !daPlanta.has(o) || ficam.has(o)) }
}

export function plantaDaBase(escolhas: EscolhasDaBase): PlantaDaBase {
  let melhor: { readonly planta: PlantaDaBase; readonly ruins: number } | null = null
  for (let i = 0; i < TENTATIVAS; i += 1) {
    const planta = doJeito(escolhas, escolhas.semente + i * PULO)
    const ruins = semCaminho(planta).length * 10 + planta.faltou.length
    if (melhor === null || ruins < melhor.ruins) melhor = { planta, ruins }
    // O que não coube por pedido demais não se resolve sorteando muitas vezes: duas bastam.
    if (ruins === 0 || (i > 0 && melhor.ruins < 10)) break
  }
  if (melhor === null) throw new Error('a base não tem planta')
  const planta = melhor.ruins < 10 ? melhor.planta : semOsSoltosNaPorta(melhor.planta)
  // A mobília entra só na planta escolhida: ela não muda caminho nenhum, porque deixa livre a passagem entre as portas.
  const casa = comecarObra(escolhas.semente + 1, planta.largura, planta.altura)
  mobiliarPredios(casa, planta.predios, VAZIO[escolhas.estado])
  return comOEstado({ ...planta, objetos: [...planta.objetos, ...casa.objetos] }, escolhas)
}
