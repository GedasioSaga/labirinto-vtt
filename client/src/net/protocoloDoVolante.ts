/**
 * O VOLANTE (V2 dos veículos, 26/12/2026): o fio de quem dirige. A jogadora pede para dirigir, passar, pedir o lugar,
 * responder e largar; o mestre confere tudo (`sessao/volanteNaSessao.ts`). O `volante.estado` vai só a quem está a bordo ou
 * dentro do veículo, e só quando muda: quem está na rua nunca recebe nada daqui. O nome de quem dirige só vai a quem já viu
 * aquela ficha com nome na própria tela, e nunca o de uma ficha escondida: sem ele, a página diz "Alguém dirige". A página
 * antiga ignora os tipos e continua subindo e descendo; o mestre antigo não manda o estado, e a nova não oferece o volante.
 */
import { ehTextoAte, isRecord } from '../lib/fio/validar'
import { ehNivelDoVoo, type NivelDoVoo } from '../regras/veiculo/noAr'

const ID_MAX = 200
const NOME_MAX = 200
/** Teto do que a página aceita em "Passar para…": os lugares do maior veículo, com folga. */
const COLEGAS_MAX = 40
/** Teto dos segundos de um pedido, com folga sobre os 30 do mestre. */
const FALTA_MAX_S = 120

export type VolantePlayerMessage =
  /** Pega o volante vago: por fora, a bordo; por dentro, encostada num objeto de onde se pilota. */
  | { type: 'volante.dirigir' }
  /** Pede o lugar a quem dirige: vai ao colega, ou ao mestre quando é um NPC. */
  | { type: 'volante.pedir' }
  /** `para`: o `id` que veio em `passar`. Sem ele, a oferta vai a quem estiver no mapa de dentro, e vale o primeiro que aceitar. */
  | { type: 'volante.passar'; para?: string }
  | { type: 'volante.responder'; pedidoId: string; aceita: boolean }
  | { type: 'volante.largar' }
  /** Quem dirige o que voa o faz subir, descer ou pousar (29/12/2026). */
  | { type: 'volante.altura'; nivel: NivelDoVoo }
  /** Quem dirige usa o guindaste (30/12/2026): ergue o que `VolanteDela.guindaste` ofereceu, ou solta. Qual objeto, o mestre escolhe. */
  | { type: 'volante.guindaste' }

/** Um colega a bordo, por fora como ela: o volante passa na hora. Quem está lá dentro nunca vem aqui, nem a contagem. */
export interface ColegaNoVeiculo {
  id: string
  nome: string
}

/** O pedido que chegou a ela: um colega quer dirigir (`pedir`), ou quem dirige quer passar para ela (`oferecer`). */
export interface PedidoDoVolante {
  id: string
  tipo: 'pedir' | 'oferecer'
  /** Ausente = ela nunca viu essa ficha com nome. */
  nome?: string
  faltaS: number
}

export type AcaoDoGuindaste = 'erguer' | 'soltar'

export interface VolanteDela {
  /** A ficha dela: por fora, em cima do veículo, ou no mapa de dentro. */
  lugar: 'fora' | 'dentro'
  leme: 'eu' | 'vago' | 'alguem'
  /** Quem dirige, só com `alguem` e só se ela o conhece. */
  nome?: string
  /** Pilota-se de um timão: a página diz "no leme". */
  timao?: true
  /** `dentro`: encostada num objeto de onde se pilota. Por fora não vem: a bordo já alcança. */
  alcanca?: true
  /** `dentro` e longe: há um objeto de onde se pilota aqui dentro, e a página diz para chegar perto dele. */
  pilotaDaqui?: true
  /** `eu`: a quem dá para passar. */
  passar?: ColegaNoVeiculo[]
  /** `eu`: há um mapa de dentro, e dá para oferecer a quem estiver lá. Vem igual com ele vazio. */
  oferecer?: true
  /** `eu`: ela pegou o volante lá de dentro, e largar a leva de volta para lá. */
  volta?: true
  /** Ela lutava e saiu da ordem dos turnos por estar aqui: volta à ordem ao sair (ou, no volante, ao voltar para dentro). */
  foraDaOrdem?: true
  /** Só no veículo que voa: a que altura ele está, se ela pode mudar (dirige, e o mestre deixa) e se ele caiu, que é por que ninguém muda. */
  altura?: { agora: NivelDoVoo; pode?: true; caido?: true }
  /** `fora`: o casco tem canhões que ela pode usar. Qual deles, o mestre escolhe (`protocoloDoCanhao.ts`, `pedidoDoLado`). */
  canhoes?: true
  /** `eu`, no dirigível de carga: o que o gancho faz agora, com um objeto que está na tela dela. Ausente = nada a erguer nem a soltar. */
  guindaste?: { acao: AcaoDoGuindaste; nome: string }
  /** O pedido dela à espera de resposta. */
  pedi?: { faltaS: number }
  recebi?: PedidoDoVolante
}

/** Por que não. `agoraNao` e `semResposta` são a resposta de quem ela pediu; `caiu` chega também sem pedido, a quem dirigia o que foi destruído; o resto, do mestre conferindo. */
export const MOTIVOS_DO_VOLANTE = ['ocupado', 'longe', 'indisponivel', 'pausa', 'travada', 'congelada', 'calma', 'agoraNao', 'semResposta', 'semPouso', 'semCarga', 'cargaNaoCabe', 'caiu'] as const
export type MotivoDoVolante = (typeof MOTIVOS_DO_VOLANTE)[number]

export type VolanteHostMessage =
  /** `null` = ela saiu do veículo: os botões somem. */
  | { type: 'volante.estado'; volante: VolanteDela | null }
  | { type: 'volante.nao'; motivo: MotivoDoVolante }

export function parseVolantePlayerMessage(value: Record<string, unknown>): VolantePlayerMessage | null {
  switch (value.type) {
    case 'volante.dirigir':
    case 'volante.pedir':
    case 'volante.largar':
    case 'volante.guindaste':
      return { type: value.type }
    case 'volante.altura':
      return ehNivelDoVoo(value.nivel) ? { type: 'volante.altura', nivel: value.nivel } : null
    case 'volante.passar':
      if (value.para === undefined) return { type: 'volante.passar' }
      return ehTextoAte(value.para, 1, ID_MAX) ? { type: 'volante.passar', para: value.para } : null
    case 'volante.responder':
      return ehTextoAte(value.pedidoId, 1, ID_MAX) && typeof value.aceita === 'boolean' ? { type: 'volante.responder', pedidoId: value.pedidoId, aceita: value.aceita } : null
    default:
      return null
  }
}

const ehFalta = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= FALTA_MAX_S

function lerColegas(v: unknown): ColegaNoVeiculo[] | null {
  if (!Array.isArray(v) || v.length > COLEGAS_MAX) return null
  const lidos = v.flatMap((c: unknown): ColegaNoVeiculo[] => (isRecord(c) && ehTextoAte(c.id, 1, ID_MAX) && ehTextoAte(c.nome, 1, NOME_MAX) ? [{ id: c.id, nome: c.nome }] : []))
  return lidos.length === v.length ? lidos : null
}

function lerPedido(v: unknown): PedidoDoVolante | null {
  if (!isRecord(v) || !ehTextoAte(v.id, 1, ID_MAX) || (v.tipo !== 'pedir' && v.tipo !== 'oferecer') || !ehFalta(v.faltaS)) return null
  return { id: v.id, tipo: v.tipo, faltaS: v.faltaS, ...(ehTextoAte(v.nome, 1, NOME_MAX) ? { nome: v.nome } : {}) }
}

function lerVolante(v: unknown): VolanteDela | null {
  if (!isRecord(v) || (v.lugar !== 'fora' && v.lugar !== 'dentro') || (v.leme !== 'eu' && v.leme !== 'vago' && v.leme !== 'alguem')) return null
  const passar = v.passar === undefined ? undefined : lerColegas(v.passar)
  const recebi = v.recebi === undefined ? undefined : lerPedido(v.recebi)
  if (passar === null || recebi === null) return null
  return {
    lugar: v.lugar,
    leme: v.leme,
    ...(ehTextoAte(v.nome, 1, NOME_MAX) ? { nome: v.nome } : {}),
    ...(v.timao === true ? { timao: true } : {}),
    ...(v.alcanca === true ? { alcanca: true } : {}),
    ...(v.pilotaDaqui === true ? { pilotaDaqui: true } : {}),
    ...(passar === undefined ? {} : { passar }),
    ...(v.oferecer === true ? { oferecer: true } : {}),
    ...(v.volta === true ? { volta: true } : {}),
    ...(v.foraDaOrdem === true ? { foraDaOrdem: true } : {}),
    ...(isRecord(v.altura) && ehNivelDoVoo(v.altura.agora) ? { altura: { agora: v.altura.agora, ...(v.altura.pode === true ? { pode: true } : {}), ...(v.altura.caido === true ? { caido: true } : {}) } } : {}),
    ...(v.canhoes === true ? { canhoes: true } : {}),
    ...(isRecord(v.guindaste) && (v.guindaste.acao === 'erguer' || v.guindaste.acao === 'soltar') && ehTextoAte(v.guindaste.nome, 1, NOME_MAX) ? { guindaste: { acao: v.guindaste.acao, nome: v.guindaste.nome } } : {}),
    ...(isRecord(v.pedi) && ehFalta(v.pedi.faltaS) ? { pedi: { faltaS: v.pedi.faltaS } } : {}),
    ...(recebi === undefined ? {} : { recebi }),
  }
}

/** Leitor tudo ou nada: forma torta, a página fica com o que já tinha. */
export function parseVolanteHostMessage(data: unknown): VolanteHostMessage | null {
  if (!isRecord(data)) return null
  if (data.type === 'volante.nao') {
    const motivo = MOTIVOS_DO_VOLANTE.find((um) => um === data.motivo)
    return motivo === undefined ? null : { type: 'volante.nao', motivo }
  }
  if (data.type !== 'volante.estado') return null
  if (data.volante === null) return { type: 'volante.estado', volante: null }
  const volante = lerVolante(data.volante)
  return volante === null ? null : { type: 'volante.estado', volante }
}
