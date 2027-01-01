import { parseCenario, type CenarioDoPino } from '../cenario/catalogo'
import { ehTextoAte, isRecord } from '../lib/fio/validar'
import { ehRefDeMidia } from '../lib/midia'
import { isPlayerSafePinImage } from '../lib/pins'
import { ehForma, ehMaterial } from '../regras/pinos/formas'
import { ehIcone } from '../regras/pinos/icones'
import { NOTA_DO_PINO_MAX } from '../regras/pinos/limites'
import type { EstiloDoPino } from '../types/mapa/pinosDeIntencao'

/**
 * OS PINOS NOVOS no fio (31/12/2026). Ela manda só o gesto; o mestre confere e conta (`sessao/pinosNaSessao.ts`), e a resposta diz o que a
 * tela dela faz AGORA. Como o pino está (novo, visto, usado, a nota dela) vai no recorte, em `Pin.naMesa`. Aditivo: a página antiga não
 * conhece `pino.acontece`, e o `clue.read` que ela manda ao abrir o cartão vale como o toque.
 */
export type PinosPlayerMessage =
  | { type: 'pino.tocar'; pinId: string }
  /** A nota dela. Vazia apaga. */
  | { type: 'pino.notar'; pinId: string; nota: string }
  | { type: 'pino.resolver'; pinId: string; resolvido: boolean }
  /** "Guardar no diário": o que ela já leu vai para as pistas dela. */
  | { type: 'pino.guardar'; pinId: string }

/** O cartão de quem recebeu a cena mas não tem o pino na tela: sem lugar nenhum. */
export interface CartaoSemPino {
  nome?: string
  description: string
  image: string | null
  cor?: string
  estilo: Pick<EstiloDoPino, 'forma' | 'material' | 'icone'>
  /** A animação de lugar, que toca antes do cartão. À TV da mesa vai só ela, com a imagem e o nome. */
  cenario?: CenarioDoPino
}

export type JeitoDeMostrar = 'cartao' | 'partes' | 'foto'

export interface AcontecimentoDoPino {
  pinId: string
  mostrar?: JeitoDeMostrar
  cartao?: CartaoSemPino
  /** Os sons de fábrica, na ordem; o da biblioteca do mestre vai pelos Sons ao vivo. */
  sons?: string[]
  /** Ela acabou de achar o pino. */
  achou?: true
  /** Trancado: por palavra (o cartão abre com a fechadura) ou por falta de algo na mochila. Não diz o quê. */
  trancado?: 'palavra' | 'item'
  destrancou?: true
  /** O que entrou na mochila dela. */
  ganhou?: string[]
  /** Abre o cartão de viagem de sempre. */
  leva?: true
  guardou?: true
  /** Tocou e não aconteceu nada. */
  nada?: true
}
export type PinosHostMessage = { type: 'pino.acontece' } & AcontecimentoDoPino

const ID_MAX = 64
const NOME_MAX = 120
const TEXTO_MAX = 20_000
const LISTA_MAX = 24
const id = (v: unknown): v is string => ehTextoAte(v, 1, ID_MAX)

export function parsePinosPlayerMessage(value: Record<string, unknown>): PinosPlayerMessage | null {
  if (!id(value.pinId)) return null
  switch (value.type) {
    case 'pino.tocar':
    case 'pino.guardar':
      return { type: value.type, pinId: value.pinId }
    case 'pino.notar':
      return ehTextoAte(value.nota, 0, NOTA_DO_PINO_MAX) ? { type: 'pino.notar', pinId: value.pinId, nota: value.nota } : null
    case 'pino.resolver':
      return typeof value.resolvido === 'boolean' ? { type: 'pino.resolver', pinId: value.pinId, resolvido: value.resolvido } : null
    default:
      return null
  }
}

function lerCartao(v: unknown): CartaoSemPino | null {
  if (!isRecord(v) || !ehTextoAte(v.description, 0, TEXTO_MAX) || !isRecord(v.estilo)) return null
  const { forma, material, icone } = v.estilo
  if (!ehForma(forma) || !ehMaterial(material) || !ehIcone(icone)) return null
  const image = typeof v.image === 'string' && (ehRefDeMidia(v.image) || isPlayerSafePinImage(v.image)) ? v.image : null
  const cenario = parseCenario(v.cenario)
  return { description: v.description, image, estilo: { forma, material, icone }, ...(cenario?.lugar === undefined ? {} : { cenario }), ...(ehTextoAte(v.nome, 1, NOME_MAX) ? { nome: v.nome } : {}), ...(ehTextoAte(v.cor, 1, ID_MAX) ? { cor: v.cor } : {}) }
}

const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((t): t is string => ehTextoAte(t, 1, NOME_MAX)).slice(0, LISTA_MAX) : [])

/** O lado dela lê com tolerância: campo torto some, e a mensagem sem `pinId` não vale. */
export function parsePinoAcontece(value: unknown): PinosHostMessage | null {
  if (!isRecord(value) || value.type !== 'pino.acontece' || !id(value.pinId)) return null
  const { mostrar, trancado } = value
  const cartao = lerCartao(value.cartao)
  const [sons, ganhou] = [textos(value.sons), textos(value.ganhou)]
  return {
    type: 'pino.acontece',
    pinId: value.pinId,
    ...(mostrar === 'cartao' || mostrar === 'partes' || mostrar === 'foto' ? { mostrar } : {}),
    ...(cartao === null ? {} : { cartao }),
    ...(sons.length === 0 ? {} : { sons }),
    ...(ganhou.length === 0 ? {} : { ganhou }),
    ...(trancado === 'palavra' || trancado === 'item' ? { trancado } : {}),
    ...(value.achou === true ? { achou: true } : {}),
    ...(value.destrancou === true ? { destrancou: true } : {}),
    ...(value.leva === true ? { leva: true } : {}),
    ...(value.guardou === true ? { guardou: true } : {}),
    ...(value.nada === true ? { nada: true } : {}),
  }
}
