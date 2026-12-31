/**
 * O PINO QUE NASCE: da intenção escolhida na bandeja, de um "meu pino" guardado ou de um pino de antes que o mestre mandou virar um dos novos.
 * Virar não perde campo nenhum: o nome, o texto, a foto, a loja, a viagem, a tranca e a fala continuam onde estavam.
 */
import type { Pin } from '../../types/map'
import type { EstiloDoPino, FraseDoPino, IntencaoDoPino, RegraDoPino } from '../../types/mapa/pinosDeIntencao'
import { semOEscrito } from '../../cenario/lugares/escolhas'
import { casasAoChegar } from '../../lib/cenarioDoPino'
import { ehLoja } from '../loja/regrasDoPino'
import { FAZERES, idDeFraseLivre, listaDaFrase } from './frases'
import { INTENCOES } from './intencoes'
import { frasesDoModelo, regraDoModelo } from './modelos'

/** O pino sem o lugar dele. */
export type MoldeDoPino = Omit<Pin, 'id' | 'x' | 'y'>

/** Pino novo = tem `estilo`. O de antes segue com o desenho, o painel e o efeito dele. */
export const ehPinoNovo = (pin: Pick<Pin, 'estilo'>): boolean => pin.estilo !== undefined

export function estiloDaIntencao(intencao: IntencaoDoPino): EstiloDoPino {
  const { forma, material, icone } = INTENCOES[intencao]
  return { intencao, forma, material, icone }
}

function regraDaIntencao(intencao: IntencaoDoPino): RegraDoPino {
  const { grupo, modelo } = INTENCOES[intencao]
  return { grupo, ...regraDoModelo(modelo), frases: frasesDoModelo(modelo) }
}

export function moldeDaIntencao(intencao: IntencaoDoPino): MoldeDoPino {
  return {
    kind: intencao === 'passagem' ? 'viagem' : 'exclamacao',
    description: '',
    image: null,
    cor: INTENCOES[intencao].cor,
    // "Só minha nota" já nasce fora da tela de todo mundo.
    ...(intencao === 'nota' ? { secret: true } : {}),
    estilo: estiloDaIntencao(intencao),
    regra: regraDaIntencao(intencao),
  }
}

/** Crava o molde no ponto. */
export const pinoDoMolde = (molde: MoldeDoPino, id: string, ponto: { x: number; y: number }): Pin => ({ ...structuredClone(molde), id, x: ponto.x, y: ponto.y })

/** Guarda a cara e o comportamento como um molde do mestre, sem o que está escrito nele nem o que é daquele lugar. */
export function moldeDoPino({ id: _id, x: _x, y: _y, mesa: _mesa, nome: _nome, image: _image, destino: _destino, saidas: _saidas, presoA: _presoA, portaLigada: _porta, aguaLigada: _agua, fonte: _fonte, ...resto }: Pin): MoldeDoPino {
  const { soPara: _soPara, lembrete: _lembrete, podem: _podem, ...regra } = resto.regra ?? {}
  const { estilo, cenario } = resto
  return structuredClone({
    ...resto,
    ...(cenario?.lugar === undefined ? {} : { cenario: { ...cenario, lugar: semOEscrito(cenario.lugar) } }),
    description: '',
    image: null,
    ...(estilo === undefined ? {} : { estilo: { ...estilo, fotoNaCabeca: undefined } }),
    ...(resto.regra === undefined ? {} : { regra }),
  })
}

/** O pino de antes vira um dos novos. A viagem continua viagem, e tocar nele abre o que ele já abria. */
export function virarNovo(pin: Pin, intencao: IntencaoDoPino = intencaoProvavel(pin)): Pin {
  if (pin.estilo !== undefined) return pin
  const viagem = pin.kind === 'viagem'
  const frases = viagem ? frasesDoModelo('passagem') : frasesDoModelo('placa')
  const novo: Pin = { ...pin, cor: pin.cor ?? INTENCOES[intencao].cor, estilo: estiloDaIntencao(intencao), regra: { grupo: INTENCOES[intencao].grupo, frases } }
  if (pin.kind !== 'exclamacao' || pin.quando !== 'chegar') return novo
  // O "!" que abria "Ao chegar" segue abrindo sozinho, agora por uma frase que o mestre lê e muda.
  const { quando: _quando, chegarCasas: _casas, ...semOJeitoDeAntes } = novo
  const aoChegar: FraseDoPino = { id: idDeFraseLivre(frases), ligada: true, quando: { tipo: 'perto', casas: casasAoChegar(pin) }, lista: listaDaFrase([{ ...FAZERES.cartao.novo }]) }
  return { ...semOJeitoDeAntes, regra: { ...novo.regra, frases: [...frases, aoChegar] } }
}

/** Qual das onze combina com o que o pino de antes já faz. */
export function intencaoProvavel(pin: Pick<Pin, 'kind' | 'loja' | 'vitrine' | 'colecao' | 'item' | 'falas' | 'secret'>): IntencaoDoPino {
  if (pin.kind === 'viagem') return 'passagem'
  if (ehLoja(pin)) return 'loja'
  if (pin.secret === true) return 'nota'
  if (pin.item !== undefined) return 'tesouro'
  if (pin.falas !== undefined) return 'alguem'
  return pin.colecao !== undefined || pin.kind === 'interrogacao' ? 'pista' : 'algo'
}
