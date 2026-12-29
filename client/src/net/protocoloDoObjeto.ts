/**
 * BAÚ, CAIXA E BARRIL — as mensagens do objeto que se abre com minigame
 * (Fase C do pedido de 15/11/2026). Aditivo como o resto do protocolo:
 * jogador antigo cai no `default` e ignora; mestre antigo responde
 * `error invalid_message`.
 *
 *  - jogador → mestre: `objeto.abrir` (encostou e tocou no objeto) e
 *    `objeto.venceu` (o minigame da tela dele abriu); `objeto.acionar` (O MUNDO QUE
 *    MUDA, ideia 8: puxou a alavanca, girou a roda; a resposta é a da alavanca, `pin.lever.*`);
 *  - mestre → jogador: `objeto.jogo` (o jogo, a semente e a dificuldade, só a
 *    quem pediu), `objeto.desfecho` (o que havia dentro e a armadilha, SÓ
 *    depois da vitória) e `objeto.recusado`.
 *
 * COM SENHA (23/12/2026, o cofre e o baú): o `objeto.jogo` leva `trancado` (qual tela abrir, a dica e, no disco,
 * quantos números), nunca a senha nem a combinação; cada tentativa é um `objeto.venceu` com `senha`, e quem confere é
 * o mestre: a errada volta no `objeto.recusado` com o `texto` dele. Página antiga ignora o `trancado`, joga o
 * minigame e o mestre recusa a vitória sem senha.
 *
 * OS MÓVEIS DE ESCRITÓRIO (29/12/2026): a gaveta e o armário são telas novas de `objeto.jogo`; página antiga não as conhece e ignora
 * a mensagem. COM CHAVE, a recusa `trancado` diz "Está trancado." e nunca o nome dela.
 *
 * O conteúdo nunca sai antes da vitória: até lá o jogador só sabe que o
 * objeto se abre (`Prop.abrivel`). Falhar não tem consequência e não manda
 * nada: a tela tenta de novo sozinha.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui.
 */

import { ehRefDeMidia } from '../lib/midia'
import { isRecord } from '../lib/fio/validar'
import { leitorTolerante } from '../lib/fio/leitorTolerante'
import { COMBINACAO_MAX, DICA_MAX, DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura } from '../lib/fechaduras/tipos'
import { LOCK_ANSWER_MAX_LENGTH } from '../lib/pinLock'

export type JogoDoObjetoNoFio = 'bau' | 'cofre' | 'caixa' | 'barril' | 'gaveta' | 'armario'
const JOGOS: readonly JogoDoObjetoNoFio[] = ['bau', 'cofre', 'caixa', 'barril', 'gaveta', 'armario']
export type DificuldadeDoObjeto = 'normal' | 'dificil'
const DIFICULDADES: readonly DificuldadeDoObjeto[] = ['normal', 'dificil']
export type ArmadilhaNoFio = 'cobra' | 'aranha'

/** Por que o host não abriu o jogo. Com senha: `senha_errada` (a tentativa contou) e `trancado` (nem foi conferida). */
export type ObjetoMotivoDaRecusa = 'longe' | 'indisponivel' | 'aberto' | 'congelado' | 'ocupado' | 'senha_errada' | 'trancado'
export const OBJETO_MOTIVOS_DA_RECUSA: readonly ObjetoMotivoDaRecusa[] = ['longe', 'indisponivel', 'aberto', 'congelado', 'ocupado', 'senha_errada', 'trancado']

/** Tetos do que viaja: só barram lixo. */
export const OBJETO_ID_MAX = 128
export const OBJETO_SESSAO_MAX = 64
export const OBJETO_NOME_MAX = 80
export const OBJETO_ITENS_MAX = 40
/** Documentos ganhos num objeto (o teto do conteúdo é menor; este só barra lixo). */
const OBJETO_DOCUMENTOS_MAX = 20
/** O texto que o mestre manda na recusa da senha. */
const OBJETO_TEXTO_MAX = 200
const QUANTIDADE_MAX = 9999
const NUMERO_MAX = 999_999

/** Um item do que o jogador levou. */
export interface ItemDoDesfecho {
  nome: string
  quantidade: number
  imagem?: string
}

/** O que a tela do jogador mostra ao abrir: o que levou e a armadilha (o mesmo contrato do overlay). */
export interface DesfechoDoObjetoNoFio {
  armadilha: ArmadilhaNoFio | null
  /** `false` = o mestre desligou o jumpscare neste mapa: a cobra aparece parada, com o som. */
  jumpscare: boolean
  /** `imagem`: a referência de mídia do item (`midia:<id>`), para a miniatura do cartão; o item vai inteiro à mochila dele, com ela. Ausente = sem imagem. */
  itens: ItemDoDesfecho[]
  moedas: number
  /** Os títulos dos documentos que entraram agora na lista dele, com o "novo". Ausente = nenhum (e o mestre de antes nunca manda). */
  documentos?: string[]
  /** Vida tirada na picada (0 sem armadilha). */
  dano: number
  /** O nome da pastilha ("Envenenado", "Lento"); `null` sem armadilha. */
  efeito: string | null
  turnos: number
}

/** O objeto trancado com senha, como a tela do jogador o conhece: o que ele digita, e nada do que é certo. */
export interface TrancaDoObjetoNoFio {
  tipo: 'senha' | 'cofre'
  dificuldade: DificuldadeDaFechadura
  dica?: string
  /** O disco: quantos números tem a combinação. */
  quantos?: number
}

export type ObjetoPlayerMessage =
  | { type: 'objeto.abrir'; propId: string }
  /** `senha`: só no objeto trancado, uma tentativa ("5-17-30" no disco). */
  | { type: 'objeto.venceu'; sessao: string; propId: string; senha?: string }
  | { type: 'objeto.acionar'; propId: string }

export type ObjetoHostMessage =
  | { type: 'objeto.jogo'; sessao: string; propId: string; jogo: JogoDoObjetoNoFio; nome: string; semente: number; dificuldade: DificuldadeDoObjeto; trancado?: TrancaDoObjetoNoFio }
  | { type: 'objeto.desfecho'; sessao: string; propId: string; desfecho: DesfechoDoObjetoNoFio }
  | { type: 'objeto.recusado'; propId: string; motivo: ObjetoMotivoDaRecusa; texto?: string }

function textoAte(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

function inteiroAte(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
}

function umDaLista<T extends string>(lista: readonly T[], value: unknown): T | undefined {
  return lista.find((item) => item === value)
}

/** Do jogador, no host: a sessão confere o resto (alcance, recorte, objeto fechado). */
export function parseObjetoPlayerMessage(value: unknown): ObjetoPlayerMessage | null {
  if (!isRecord(value) || !textoAte(value.propId, OBJETO_ID_MAX)) return null
  if (value.type === 'objeto.abrir') return { type: 'objeto.abrir', propId: value.propId }
  if (value.type === 'objeto.acionar') return { type: 'objeto.acionar', propId: value.propId }
  if (value.type === 'objeto.venceu' && textoAte(value.sessao, OBJETO_SESSAO_MAX)) {
    const venceu: ObjetoPlayerMessage = { type: 'objeto.venceu', sessao: value.sessao, propId: value.propId }
    // A senha torta cai a mensagem inteira: sem ela, o objeto trancado já não abre.
    if (value.senha === undefined) return venceu
    return textoAte(value.senha, LOCK_ANSWER_MAX_LENGTH) ? { ...venceu, senha: value.senha } : null
  }
  return null
}

/** `null` = torta: o jogo inteiro cai, em vez de abrir o minigame num objeto que pede senha. */
function lerTranca(value: unknown): TrancaDoObjetoNoFio | null {
  if (!isRecord(value) || (value.tipo !== 'senha' && value.tipo !== 'cofre')) return null
  const dificuldade = umDaLista(DIFICULDADES_DA_FECHADURA, value.dificuldade)
  if (dificuldade === undefined) return null
  const tranca: TrancaDoObjetoNoFio = { tipo: value.tipo, dificuldade }
  if (textoAte(value.dica, DICA_MAX)) tranca.dica = value.dica
  if (value.tipo === 'senha') return tranca
  return inteiroAte(value.quantos, COMBINACAO_MAX) && value.quantos > 0 ? { ...tranca, quantos: value.quantos } : null
}

function lerDesfecho(value: unknown): DesfechoDoObjetoNoFio | null {
  if (!isRecord(value) || typeof value.jumpscare !== 'boolean' || !Array.isArray(value.itens) || value.itens.length > OBJETO_ITENS_MAX) return null
  const armadilha = value.armadilha === null ? null : value.armadilha === 'cobra' || value.armadilha === 'aranha' ? value.armadilha : undefined
  if (armadilha === undefined) return null
  const itens: ItemDoDesfecho[] = []
  for (const item of value.itens) {
    if (!isRecord(item) || !textoAte(item.nome, OBJETO_NOME_MAX) || !inteiroAte(item.quantidade, QUANTIDADE_MAX)) return null
    // Imagem torta (caminho de disco, URL de fora) não vira miniatura, e o item continua.
    itens.push(ehRefDeMidia(item.imagem) ? { nome: item.nome, quantidade: item.quantidade, imagem: item.imagem } : { nome: item.nome, quantidade: item.quantidade })
  }
  if (!inteiroAte(value.moedas, NUMERO_MAX) || !inteiroAte(value.dano, NUMERO_MAX) || !inteiroAte(value.turnos, NUMERO_MAX)) return null
  const efeito = value.efeito === null ? null : textoAte(value.efeito, OBJETO_NOME_MAX) ? value.efeito : undefined
  if (efeito === undefined) return null
  // Fase 2 da arrumação: a lista de documentos torta sai sozinha com aviso e o desfecho chega sem ela.
  const documentos = leitorTolerante('jogador:objeto.desfecho')('documentos', value.documentos, lerTitulosDosDocumentos)
  const desfecho: DesfechoDoObjetoNoFio = { armadilha, jumpscare: value.jumpscare, itens, moedas: value.moedas, dano: value.dano, efeito, turnos: value.turnos }
  if (documentos !== undefined && documentos.length > 0) desfecho.documentos = documentos
  return desfecho
}

/** Os títulos dos documentos achados (`null` = torto). */
function lerTitulosDosDocumentos(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > OBJETO_DOCUMENTOS_MAX) return null
  const titulos: string[] = []
  for (const titulo of value) {
    if (!textoAte(titulo, OBJETO_NOME_MAX)) return null
    titulos.push(titulo)
  }
  return titulos
}

/** Do mestre, no jogador. O host é de confiança, mas a mensagem torta cai inteira em vez de virar meia tela. */
export function parseObjetoHostMessage(value: unknown): ObjetoHostMessage | null {
  if (!isRecord(value) || !textoAte(value.propId, OBJETO_ID_MAX)) return null
  const propId = value.propId
  if (value.type === 'objeto.recusado') {
    const motivo = umDaLista(OBJETO_MOTIVOS_DA_RECUSA, value.motivo)
    if (motivo === undefined) return null
    return textoAte(value.texto, OBJETO_TEXTO_MAX) ? { type: 'objeto.recusado', propId, motivo, texto: value.texto } : { type: 'objeto.recusado', propId, motivo }
  }
  if (!textoAte(value.sessao, OBJETO_SESSAO_MAX)) return null
  const sessao = value.sessao
  if (value.type === 'objeto.jogo') {
    const jogo = umDaLista(JOGOS, value.jogo)
    const dificuldade = umDaLista(DIFICULDADES, value.dificuldade)
    if (jogo === undefined || dificuldade === undefined || !textoAte(value.nome, OBJETO_NOME_MAX) || !inteiroAte(value.semente, 0xffffffff)) return null
    const pedido: ObjetoHostMessage = { type: 'objeto.jogo', sessao, propId, jogo, nome: value.nome, semente: value.semente, dificuldade }
    if (value.trancado === undefined) return pedido
    const trancado = lerTranca(value.trancado)
    return trancado === null ? null : { ...pedido, trancado }
  }
  if (value.type === 'objeto.desfecho') {
    const desfecho = lerDesfecho(value.desfecho)
    return desfecho === null ? null : { type: 'objeto.desfecho', sessao, propId, desfecho }
  }
  return null
}

/** O texto curto de cada recusa, na tela do jogador. */
export function textoDaRecusaDoObjeto(motivo: ObjetoMotivoDaRecusa): string {
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto para abrir.'
    case 'aberto':
      return 'Alguém já abriu.'
    case 'congelado':
      return 'Sua ficha está parada agora.'
    case 'ocupado':
      return 'Termine o que está jogando antes.'
    case 'indisponivel':
      return 'Não dá para abrir agora.'
    case 'senha_errada':
      return 'Senha errada.'
    case 'trancado':
      return 'Está trancado. Tente de novo mais tarde.'
  }
}
