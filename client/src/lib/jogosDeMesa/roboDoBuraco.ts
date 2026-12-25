/**
 * O robô que completa a mesa do Buraco. Joga o Buraco de gente: leva o lixo que serve, baixa o que é limpo, guarda o
 * curinga para fechar canastra ou para esvaziar a mão, e não descarta o que o outro lado espera. Em um de cada oito
 * lances ele se distrai. Só lê a visão do lugar dele, como uma pessoa.
 */

import type { Carta } from './cartas.ts'
import type { RoboDoJogo } from './contrato.ts'
import { lerCartaFrancesa, VALORES } from './frances.ts'
import { CARTAS_DA_CANASTRA, canastraDe, fazPapelDeOutra, lerJogo, pontosDaCarta, valeTrinca } from './jogosDoBuraco.ts'
import type { LanceBuraco, VisaoBuraco } from './buraco.ts'

/** Reagir ao que apareceu na mesa: ninguém joga em zero. */
const REACAO_MS = 250
const COMPRAR_MS = [450, 900] as const
const BAIXAR_MS = [350, 650] as const
const DESCARTAR_MS = [600, 1300] as const
/** O placar da mão é para gente ler: o robô só dá as cartas se ninguém der. */
const DAR_AS_CARTAS_MS = 25_000
export const ERRO_DE_GENTE_NO_BURACO = 0.125

/** Com o monte neste tamanho e sem morto, a mão está no fim: carta na mão é prejuízo. */
const FIM_PERTO = 8
/** Mão pequena: vale gastar o curinga para chegar ao morto ou bater. */
const MAO_CURTA = 5

const VIZINHA = 4
const QUASE_VIZINHA = 2
const IGUAL_NA_TRINCA = 3
const CURINGA_NA_MAO = 60
const AJUDA_O_OUTRO = 7

const naipeDe = (c: Carta) => lerCartaFrancesa(c).naipe
const posicaoDe = (c: Carta): number => {
  const { valor } = lerCartaFrancesa(c)
  return valor === null ? 0 : VALORES.indexOf(valor) + 1
}
/** A distância na sequência; o ás está perto do 2 e do rei. */
function distancia(a: Carta, b: Carta): number {
  const [x, y] = [posicaoDe(a), posicaoDe(b)]
  const reta = Math.abs(x - y)
  return x === 1 || y === 1 ? Math.min(reta, Math.abs((x === 1 ? 14 : x) - (y === 1 ? 14 : y))) : reta
}

interface Mesa {
  trinca: boolean
  meus: Carta[][]
  deles: Carta[][]
  temMorto: boolean
  fimPerto: boolean
  temLimpa: boolean
  qualquerCanastra: boolean
  /** Morto pego e canastra na mesa: falta só esvaziar a mão. */
  correndo: boolean
  /** Sem canastra limpa ninguém bate: o maior jogo limpo da dupla não recebe curinga. */
  promessa: number
}

function lerMesa(v: VisaoBuraco): Mesa {
  const dupla = (v.lugar ?? 0) % 2 === 0 ? 0 : 1
  const trinca = valeTrinca(v.opcoes)
  const meus = v.jogos[dupla]
  const lidos = meus.map((j) => lerJogo(j, trinca))
  const canastras = lidos.map((j) => (j === null ? null : canastraDe(j)))
  const temMorto = !v.pegouMorto[dupla] && v.mortos > 0
  const temLimpa = canastras.includes('limpa')
  const qualquerCanastra = v.opcoes.bater === 1
  return {
    trinca,
    meus,
    deles: v.jogos[dupla === 0 ? 1 : 0],
    temMorto,
    fimPerto: v.monte <= FIM_PERTO && v.mortos === 0,
    temLimpa,
    qualquerCanastra,
    promessa: temLimpa || qualquerCanastra ? Infinity : Math.max(0, ...lidos.map((j) => (j === null || j.curinga !== null ? 0 : j.ordem.length))),
    correndo: !temMorto && (temLimpa || (qualquerCanastra && canastras.includes('suja'))),
  }
}

const entraEm = (jogos: readonly Carta[][], carta: Carta, trinca: boolean): boolean => jogos.some((j) => lerJogo([...j, carta], trinca) !== null)

/** Vale levar o lixo? Conta o que ele põe na mesa contra o que ele deixa na mão. */
function lixoVale(v: VisaoBuraco, m: Mesa, mao: readonly Carta[]): boolean {
  const servem = v.lixo.filter((c) => fazPapelDeOutra(c) || entraEm(m.meus, c, m.trinca) || abreJogo(c, [...mao, ...v.lixo], m.trinca))
  if (servem.length === 0) return false
  const soma = (cartas: readonly Carta[]): number => cartas.reduce((s, c) => s + pontosDaCarta(c), 0)
  const sobra = soma(v.lixo.filter((c) => !servem.includes(c)))
  return soma(servem) > sobra * (m.fimPerto || m.correndo ? 1 : 0.15)
}

/** A carta fecha três seguidas limpas com as outras? */
function abreJogo(carta: Carta, outras: readonly Carta[], trinca: boolean): boolean {
  if (fazPapelDeOutra(carta)) return false
  const perto = outras.filter((c) => c !== carta && !fazPapelDeOutra(c) && ((naipeDe(c) === naipeDe(carta) && distancia(c, carta) <= 2) || (trinca && posicaoDe(c) === posicaoDe(carta))))
  return perto.some((a, i) => perto.slice(i + 1).some((b) => lerJogo([carta, a, b], trinca) !== null))
}

/** Quanto vale pôr estas cartas na mesa; zero ou menos = melhor guardar. */
function valorDeBaixar(m: Mesa, mao: readonly Carta[], jogo: readonly Carta[] | null, cartas: readonly Carta[]): number {
  const antes = jogo === null ? null : lerJogo(jogo, m.trinca)
  const depois = lerJogo([...(jogo ?? []), ...cartas], m.trinca)
  if (depois === null) return 0
  const pontos = cartas.reduce((s, c) => s + pontosDaCarta(c), 0)
  const resta = mao.length - cartas.length
  const fecha = depois.ordem.length >= CARTAS_DA_CANASTRA && (antes === null || antes.ordem.length < CARTAS_DA_CANASTRA)
  const usaCuringa = cartas.some(fazPapelDeOutra)
  if (!usaCuringa || depois.curinga === null) return 20 + pontos + depois.ordem.length + (fecha ? 100 : 0)
  // Daqui para baixo, o curinga sai da mão ou suja um jogo.
  const sujaLimpo = antes !== null && antes.curinga === null
  if (sujaLimpo && antes.ordem.length >= m.promessa && !m.fimPerto) return 0
  if (resta === 0) return 90
  if (m.fimPerto || m.correndo) return 15 + pontos
  if (fecha) return m.temLimpa || m.qualquerCanastra || m.meus.length > 2 ? 60 : 0
  if (antes !== null && antes.ordem.length >= CARTAS_DA_CANASTRA) return sujaLimpo ? 0 : 5
  if (resta > MAO_CURTA) return 0
  // Mão curta: o curinga compra o caminho até o morto, ou até bater.
  return m.temMorto && !(sujaLimpo && antes.ordem.length > 4) ? 12 : 0
}

/** Quanto custa largar a carta: o que ela ainda pode fazer na minha mão e o que faria no jogo do outro lado. */
function custoDeLargar(v: VisaoBuraco, m: Mesa, mao: readonly Carta[], carta: Carta): number {
  if (fazPapelDeOutra(carta)) return CURINGA_NA_MAO + (lerCartaFrancesa(carta).valor === null ? 20 : 0)
  let custo = 0
  for (const outra of mao) {
    if (outra === carta || fazPapelDeOutra(outra)) continue
    if (naipeDe(outra) === naipeDe(carta)) {
      const perto = distancia(outra, carta)
      custo += perto === 1 ? VIZINHA : perto === 2 ? QUASE_VIZINHA : 0
    }
    if (m.trinca && posicaoDe(outra) === posicaoDe(carta)) custo += IGUAL_NA_TRINCA
  }
  if (entraEm(m.meus, carta, m.trinca)) custo += CARTAS_DA_CANASTRA
  if (entraEm(m.deles, carta, m.trinca)) custo += AJUDA_O_OUTRO * (1 + v.noLixo / 10)
  // Entre duas iguais, sai a que pesa mais na conta; no fim da mão, isso manda.
  return custo - pontosDaCarta(carta) * (m.fimPerto || m.correndo ? 1 : 0.1)
}

/** A posição do maior; `-1` se nenhum passa de `minimo`. */
function melhor(valores: readonly number[], minimo: number): number {
  let onde = -1
  let maior = minimo
  valores.forEach((valor, i) => {
    if (valor > maior) {
      maior = valor
      onde = i
    }
  })
  return onde
}

export function escolherNoBuraco(visao: VisaoBuraco, lances: readonly LanceBuraco[], acaso: () => number, erro = ERRO_DE_GENTE_NO_BURACO): number {
  const mao = visao.minhaMao ?? []
  const mesa = lerMesa(visao)
  const distraido = acaso() < erro
  if (visao.fimDaMao !== null) return 0
  if (visao.fase === 'comprar') {
    const comprar = lances.findIndex((l) => l.tipo === 'comprar')
    const doLixo = lances.map((l) => {
      if (l.tipo !== 'lixo') return 0
      if (l.jogo === undefined && l.com === undefined) return lixoVale(visao, mesa, mao) ? 1 : 0
      const jogo = l.jogo === undefined ? null : (mesa.meus[l.jogo] ?? null)
      return valorDeBaixar(mesa, mao, jogo, [...visao.lixo.slice(-1), ...(l.com ?? [])])
    })
    const lixo = melhor(doLixo, 0)
    return lixo >= 0 && !distraido ? lixo : Math.max(0, comprar)
  }
  if (!distraido) {
    const baixar = melhor(
      lances.map((l) => (l.tipo === 'baixar' ? valorDeBaixar(mesa, mao, null, l.cartas) : l.tipo === 'completar' ? valorDeBaixar(mesa, mao, mesa.meus[l.jogo] ?? null, [l.carta]) : 0)),
      0,
    )
    if (baixar >= 0) return baixar
  }
  const descartes = lances.flatMap((l, i) => (l.tipo === 'descartar' ? [{ i, carta: l.carta }] : []))
  if (descartes.length === 0) return 0
  // Quem se distrai larga qualquer uma, menos o curinga: esse ninguém larga por engano.
  const comuns = descartes.filter((d) => !fazPapelDeOutra(d.carta))
  if (distraido && comuns.length > 0) return comuns[Math.min(comuns.length - 1, Math.floor(acaso() * comuns.length))]?.i ?? 0
  const qual = melhor(descartes.map((d) => -custoDeLargar(visao, mesa, mao, d.carta)), -Infinity)
  return descartes[qual]?.i ?? 0
}

export const roboDoBuraco: RoboDoJogo<LanceBuraco, VisaoBuraco> = {
  espera(visao, acaso) {
    if (visao.fimDaMao !== null) return DAR_AS_CARTAS_MS
    // Quem acabou de baixar segue no embalo; quem ainda vai escolher o descarte pensa mais.
    const baixando = visao.eventos.some((e) => e.n === visao.eventos[visao.eventos.length - 1]?.n && e.lugar === visao.lugar && (e.tipo === 'baixou' || e.tipo === 'completou'))
    const [min, max] = visao.fase === 'comprar' ? COMPRAR_MS : baixando ? BAIXAR_MS : DESCARTAR_MS
    return REACAO_MS + min + acaso() * (max - min)
  },
  escolher: (visao, lances, acaso) => escolherNoBuraco(visao, lances, acaso),
}
