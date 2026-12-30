/**
 * O JEITO DE ANDAR (22/12/2026, item 22; `types/mapa/movimento.ts`): o que cada jeito atravessa. Pura, igual no mestre e no
 * jogador. Parede, porta fechada e beira do chão seguram todos os jeitos, sempre.
 */
import type { Agua, MapData, Token } from '../../types/map'
import type { JeitoDeAndar, JeitoEspecial } from '../../types/mapa/movimento'
import { lerMovimentoDaFicha } from './leitura'

export type FichaQueAnda = Pick<Token, 'id' | 'x' | 'y' | 'piso' | 'movimento' | 'naPonte'>

/** Os quatro jeitos, na ordem das telas. */
export const JEITOS_DE_ANDAR: readonly JeitoDeAndar[] = ['andar', 'nadar', 'voar', 'escalar']

export function jeitoDe(ficha: Pick<Token, 'movimento'>): JeitoDeAndar {
  return ficha.movimento?.jeito ?? 'andar'
}

/** Quem voa passa por cima de qualquer água; quem nada, pela água, nunca pela lava. */
export function atravessaAAgua(ficha: Pick<Token, 'movimento'>, agua: Pick<Agua, 'liquido'>): boolean {
  const jeito = jeitoDe(ficha)
  return jeito === 'voar' || (jeito === 'nadar' && agua.liquido !== 'lava')
}

/** O abismo e o vão da plataforma. */
export function atravessaOBuraco(ficha: Pick<Token, 'movimento'>): boolean {
  return jeitoDe(ficha) === 'voar'
}

/** O barranco segura quem anda e quem nada; quem escala sobe, quem voa nem encosta. */
export function atravessaOBarranco(ficha: Pick<Token, 'movimento'>): boolean {
  const jeito = jeitoDe(ficha)
  return jeito === 'voar' || jeito === 'escalar'
}

/** Não deixa rastro. */
export function naoPisaNoChao(ficha: Pick<Token, 'movimento'>): boolean {
  return jeitoDe(ficha) === 'voar'
}

/** O mestre deixou a dona pôr a ficha neste jeito? Voltar a andar vale para quem pode trocar algum. */
export function aDonaPodeTrocarPara(ficha: Pick<Token, 'movimento'>, jeito: JeitoDeAndar): boolean {
  const deixados = ficha.movimento?.doDono ?? []
  return jeito === 'andar' ? deixados.length > 0 : deixados.includes(jeito)
}

/** O que o menu da jogadora mostra: o jeito de agora e os que ela pode ligar. `null` = nada para trocar (a emprestada também). */
export function jeitoQueAJogadoraTroca(ficha: Pick<Token, 'movimento' | 'emprestada'> | undefined): { atual: JeitoDeAndar; opcoes: readonly JeitoEspecial[] } | null {
  const opcoes = ficha?.movimento?.doDono ?? []
  return ficha === undefined || ficha.emprestada === true || opcoes.length === 0 ? null : { atual: jeitoDe(ficha), opcoes }
}

/**
 * A ficha no jeito que a dona pediu. A altura só vale voando: nos outros jeitos ela passaria por cima do que é alto sem o
 * mestre ter deixado voar. O que ela pode ligar (`doDono`) é do mestre e fica; nada mudou = o MESMO mapa.
 */
export function mapaComJeito(map: MapData, tokenId: string, pedido: { jeito: JeitoDeAndar; altura?: number }): MapData {
  const ficha = map.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined) return map
  const novo = lerMovimentoDaFicha({ jeito: pedido.jeito, altura: pedido.jeito === 'voar' ? pedido.altura : undefined, doDono: ficha.movimento?.doDono })
  if (novo?.jeito === ficha.movimento?.jeito && novo?.altura === ficha.movimento?.altura) return map
  return comMovimento(map, ficha, novo)
}

/**
 * Quem vai a bordo anda como o veículo: o bote que nada leva o motorista pela água. Só para a CONTA do passo, nunca para
 * gravar. `veiculo` = a ficha que o leva; sem veículo, o MESMO mapa.
 */
export function mapaComOJeitoDoVeiculo(map: MapData, tokenId: string, veiculo: Pick<Token, 'movimento'> | null): MapData {
  const ficha = veiculo === null ? undefined : map.tokens.find((t) => t.id === tokenId)
  return ficha === undefined || ficha.movimento === veiculo?.movimento ? map : comMovimento(map, ficha, veiculo?.movimento)
}

function comMovimento(map: MapData, ficha: Token, movimento: Token['movimento']): MapData {
  const { movimento: _deAntes, ...semMovimento } = ficha
  const trocada: Token = movimento === undefined ? semMovimento : { ...semMovimento, movimento }
  return { ...map, tokens: map.tokens.map((t) => (t === ficha ? trocada : t)) }
}
