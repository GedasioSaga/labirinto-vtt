/** SORTEAR TUDO: um jeito, um terreno e uma hora para a cidade nova. A conta é pura: o mesmo número dá o mesmo sorteio. */
import { sorte } from '../contas.js'
import { ESCOLHAS, valorDaEscolha } from '../escolhas/escolhas.js'
import { LUZ_DE_FABRICA } from '../hora.js'
import { SEM_TERRENO, terrenosDoTipo } from '../terreno/escolhasDoTerreno.js'
import { tipoPeloId } from '../tipos.js'
import { temHora } from '../escolhas/gestosDaCidade.js'

/** Entre que valores cada número cai. O que não está aqui fica no meio da régua dele, longe dos extremos. */
const ENTRE = { tamanho: [85, 115], bairros: [4, 9], caras: [1, 999], aldeias: [1, 6], favela: [0, 3], campo: [0, 25], degraus: [3, 5], pedacos: [5, 9], praca: [80, 140] }
/** Com que frequência cada chave sai ligada. */
const CHANCE = { afluente: 0.3, anel: 0.3, lago: 0.35, parque: 0.5, castelo: 0.45, divisas: 0.8, abismo: 0.75 }
/** Estes ficam como a cidade os faz: sorteados, brigam com o que já saiu. */
const FICAM = ['pontes', 'pracas', 'torres', 'semCasa', 'quais', 'monumentos']
const TROCA = 0.55
const GRAMA = 0.4
const DE_DIA = 0.5

export function sortearTudo(tipo, numero) {
  const h = (...k) => sorte(numero, 77, ...k)
  const jeito = {}
  for (const [k, item] of ESCOLHAS[tipo].entries()) {
    if (FICAM.includes(item.id) || ['varios', 'cor', 'cara'].includes(item.controle)) continue
    if (item.vale && !item.vale({ jeito, agua: true, semente: numero })) continue
    const v = sortear(item, (i) => h(k, i), { jeito, semente: numero })
    // O que saiu igual ao de fábrica não se guarda, como quando é o mestre que volta a alça para lá.
    if (v !== undefined && v !== valorDaEscolha(item, { jeito, semente: numero }, jeito)) jeito[item.id] = v
  }
  const gosto = { jeito }
  if (!SEM_TERRENO.includes(tipo) && h(901) > GRAMA) {
    const outros = terrenosDoTipo(tipo).slice(1)
    gosto.terreno = { qual: outros[Math.floor(h(902) * outros.length)][0] }
  }
  if (temHora(tipoPeloId(tipo)) && h(903) > DE_DIA) Object.assign(gosto, { hora: ['tarde', 'noite', 'acesa'][Math.floor(h(904) * 3)], luz: LUZ_DE_FABRICA })
  return gosto
}

function sortear(item, h, estado) {
  // O formato, o sorteio das caras e quantos bairros mudam sempre; o resto, às vezes.
  const sempre = ['formato', 'caras', 'bairros'].includes(item.id)
  if (item.controle === 'liga') return h(1) < (CHANCE[item.id] ?? 0.5)
  if (!sempre && h(0) > TROCA) return undefined
  if (item.itens) return item.itens[Math.floor(h(1) * item.itens.length)][0]
  const teto = item.maximo ? Math.min(item.max, item.maximo(estado, estado.jeito)) : item.max
  const folga = (teto - item.min) * 0.15
  const [de, ate] = ENTRE[item.id] || (item.controle === 'faixa' ? [item.min + folga, teto - folga] : [item.min, teto])
  const passo = item.passo || 0.05
  return Number((Math.round((de + h(1) * (Math.min(ate, teto) - de)) / passo) * passo).toFixed(2))
}
