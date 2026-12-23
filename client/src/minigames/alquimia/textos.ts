import { limitar, type Entrada, type Etapa } from './sim'
import type { GestoDoPreparo } from '../../regras/alquimia/tabela'
import type { QualidadeDoFrasco } from '../../regras/alquimia/preparo'

/** AS PALAVRAS da mesa: o que cada gesto pede, a dica de agora, por que a etapa falhou. Porte do protótipo aprovado (23/12/2026). */

export interface TextoDoGesto {
  nome: string
  /** Ensina antes de começar. */
  faz: string
  /** O que liga o relógio. */
  comeca: string
  /** Fica na tela a etapa inteira. */
  dica: string
}

export const GESTOS: Readonly<Record<GestoDoPreparo, TextoDoGesto>> = {
  moer: {
    nome: 'Moer',
    faz: 'Segure o botão e esfregue o pilão em cima dos pedaços, até virarem pó. Os caroços escuros amargam: desvie deles.',
    comeca: 'Nada anda até você apertar. Segure em cima de um pedaço para começar.',
    dica: 'Segure e esfregue os pedaços. Desvie dos caroços escuros.',
  },
  extrair: {
    nome: 'Extrair',
    faz: 'Leve o frasco para baixo dos pingos limpos. Pingo turvo é marrom com pintas e suja o extrato: saia de baixo.',
    comeca: 'Nada pinga até você apertar. Clique para começar.',
    dica: 'Pegue os pingos limpos. Saia de baixo dos marrons com pintas.',
  },
  ferver: {
    nome: 'Ferver',
    faz: 'Aproxime o balão do fogo para ferver. Quando a espuma subir pelo gargalo, afaste.',
    comeca: 'O fogo espera você apertar. Clique para começar.',
    dica: 'Aproxime para ferver. Espuma no gargalo: afaste.',
  },
  misturar: {
    nome: 'Misturar',
    faz: 'Dê voltas com o mouse para abrir o redemoinho. Com ele aberto, segure o botão para despejar. Quando chiar, solte e continue girando.',
    comeca: 'Gire à vontade. O tempo só anda quando você segurar para despejar.',
    dica: 'Gire sempre. Segure para despejar. Chiou, solte.',
  },
}

export type Tom = 'bom' | 'ruim'

/** A palavra da etapa e do frasco. */
export const PALAVRA: Readonly<Record<QualidadeDoFrasco, readonly [palavra: string, tom: Tom]>> = {
  obra: ['Cristalino', 'bom'],
  boa: ['Limpo', 'bom'],
  fraca: ['Turvo', 'ruim'],
  borra: ['Sujo', 'ruim'],
}

export const O_QUE_SAIU: Readonly<Record<QualidadeDoFrasco, string>> = {
  obra: 'Obra-prima: rendeu dois frascos',
  boa: 'Poção boa',
  fraca: 'Poção fraca',
  borra: 'Virou borra',
}

export interface Conselho {
  texto: string
  perigo: boolean
}

const calmo = (texto: string): Conselho => ({ texto, perigo: false })
const perigo = (texto: string): Conselho => ({ texto, perigo: true })

/**
 * A dica diz na hora o que a mão está errando. `ha(nome, vale)` = há quantos segundos isto acontece sem parar. `null` = nada a
 * dizer: vale a dica do gesto.
 */
export function conselhoDe(e: Etapa, mao: Entrada, ha: (nome: string, vale: boolean) => number): Conselho | null {
  if (e.tipo === 'moer') {
    if (mao.aperta && e.carocos.some((c) => !c.quebrado && c.racha > 0.12)) return perigo('Caroço! Solte e passe por cima.')
    if (ha('solto', !mao.aperta) > 1.6) return calmo('Segure o botão: solto, o pilão não mói.')
    if (ha('parado', mao.aperta && e.esfrega < 0.2) > 0.7) {
      const emCima = e.pecas.some((p) => p.moida < 1 && Math.hypot(p.x - e.mao.x, p.y - e.mao.y) < 54)
      return calmo(emCima ? 'Parado não mói: esfregue de um lado para o outro.' : 'Leve o pilão até um pedaço inteiro.')
    }
    return null
  }
  if (e.tipo !== 'misturar') return null
  const forca = Math.abs(e.giro)
  if (e.cheio >= 1) return calmo('Encheu. Agora só gire até ligar.')
  if (e.chia > 0 || e.avisa > 0) return mao.aperta ? perigo('Chiou: solte o botão!') : calmo('Continue girando, sem despejar.')
  if (forca > e.numeros.forte) return perigo('Rápido demais, respinga: gire mais devagar.')
  if (forca < e.numeros.fraco) return mao.aperta ? perigo('Redemoinho fraco, empelota: dê mais voltas.') : calmo('Dê voltas para abrir o redemoinho.')
  return calmo(mao.aperta ? 'Isso. Continue girando.' : 'Redemoinho aberto: segure para despejar.')
}

/** O que manchou a etapa que passou, em pedaços de frase. Vazio = saiu limpa. */
export function manchasDe(e: Etapa): string[] {
  const manchas: (string | false)[] = []
  if (e.tipo === 'moer') manchas.push(e.falhas === 1 ? '1 caroço amargou o pó' : e.falhas > 1 && `${e.falhas} caroços amargaram o pó`, e.feito < 0.9 && 'ficou pedaço por moer')
  if (e.tipo === 'extrair') manchas.push(e.falhas > 0 && `${e.falhas} pingo${e.falhas > 1 ? 's turvos' : ' turvo'} no frasco`, e.perdidos > 3 && `${e.perdidos} limpos no chão`)
  if (e.tipo === 'ferver') manchas.push(e.falhas > 0 && `derramou ${e.falhas === 1 ? 'uma vez' : `${e.falhas} vezes`}`, e.feito < 0.9 && 'faltou fervura')
  if (e.tipo === 'misturar') {
    manchas.push(
      e.grumos > 0.06 && 'empelotou: redemoinho fraco',
      e.talho > 0.06 && 'talhou: despejou no chiado',
      e.perda > 0.06 && 'respingou: girou demais',
      e.cheio < 0.97 && 'faltou despejar',
    )
  }
  return manchas.filter((mancha) => mancha !== false)
}

type Estrago = readonly [peso: number, texto: string]
const oPior = (estragos: readonly Estrago[]): string => estragos.reduce((a, b) => (b[0] > a[0] ? b : a))[1]

/** O maior estrago da etapa que falhou, em uma frase: o que deu errado e o que fazer. */
export function licaoDe(e: Etapa): string {
  if (e.tipo === 'moer') {
    const sobrou = oPior([
      [0.5, 'O tempo acabou com pedaço por moer; esfregue em cima de cada pedaço até ele virar pó.'],
      [e.solto > 4 ? e.solto : 0, 'O pilão ficou muito tempo solto e sobrou pedaço; segure o botão enquanto esfrega.'],
      [e.vazio > 3 ? e.vazio : 0, 'Você esfregou o fundo vazio e sobrou pedaço; leve o pilão até os pedaços inteiros.'],
      [e.parado > 3 ? e.parado : 0, 'O pilão ficou parado e sobrou pedaço; segure e mexa de um lado para o outro.'],
    ])
    const esmagou = `Você esmagou ${e.falhas === 1 ? 'um caroço' : `${e.falhas} caroços`}, e o pó amargou; solte o botão perto dos caroços e passe por cima.`
    return oPior([[e.falhas * e.numeros.amarga, esmagou], [1 - e.feito, sobrou]])
  }
  if (e.tipo === 'extrair') {
    return oPior([
      [e.turvos * e.numeros.turva, `${e.turvos === 1 ? 'Caiu um pingo turvo' : `Caíram ${e.turvos} pingos turvos`} no frasco; saia de baixo quando a gota nascer marrom com pintas.`],
      [1 - e.feito, `${e.perdidos === 1 ? 'Um pingo limpo caiu' : `${e.perdidos} pingos limpos caíram`} fora; olhe os bicos e leve o frasco antes de a gota soltar.`],
    ])
  }
  if (e.tipo === 'ferver') {
    return oPior([
      [e.falhas * e.numeros.derrama, 'A fervura derramou; afaste o balão quando a espuma subir pelo gargalo.'],
      [1 - e.feito, 'Faltou fervura; deixe o balão mais perto do fogo enquanto não há espuma.'],
    ])
  }
  return oPior([
    [e.talho, 'Você despejou enquanto chiava; solte quando chiar e volte a segurar quando a borda apagar.'],
    [e.grumos, 'Você despejou com o redemoinho fraco, e empelotou; dê voltas antes de segurar e não pare de girar.'],
    [e.perda, 'Você girou rápido demais, e respingou; dê voltas mais lentas.'],
    [1 - e.cheio, 'O tempo acabou antes de despejar tudo; segure assim que o redemoinho abrir e volte a segurar depois de cada chiado.'],
  ])
}

/** Quanto a demonstração anda mais devagar que o jogo. */
export const CALMA_DA_DEMONSTRACAO = { facil: 0.85, normal: 0.75, dificil: 0.6 } as const

/** A nota que o mestre recebe: sem casas de sobra, dentro de 0 a 1. */
export const notaNoFio = (nota: number): number => Math.round(limitar(nota, 0, 1) * 1000) / 1000
