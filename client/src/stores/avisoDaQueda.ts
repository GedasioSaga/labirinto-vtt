/**
 * QUEM CAIU DO VEÍCULO NO AR (29/12/2026): a ficha chega ao chão Caída sozinha; quanto isso machuca é o mestre que diz, e este aviso traz a altura.
 * Com o dano da queda ligado no veículo (30/12/2026), ele traz também a conta e o botão que tira a vida, dela e de quem ela levava no colo; e o
 * seguinte, o que devolve. O caminho da vida é o do tiro de canhão (`danoDoCanhao.ts`). A nave destruída no ar leva todos de uma vez: um aviso só.
 */
import { carriedBy } from '../lib/carry'
import type { MapData } from '../types/map'
import { devolverVidaDoTiro, linhasDaCarta, tirarVidaDoTiro } from './danoDoCanhao'
import { useToastStore } from './toastStore'

interface Queda {
  readonly tokenId: string
  readonly nome: string
  readonly casas: number
  /** O que a queda tira de cada um. Ausente ou 0 = desligado no veículo. */
  readonly dano?: number
}

const emLista = (nomes: readonly string[]): string => new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(nomes)
const emCasas = (casas: number): string => (casas === 1 ? 'uma casa' : `${casas} casas`)

/** `map`: a cena em que ela caiu, com ela já no chão. `null` = a cena não está aberta aqui: o aviso vai sem o botão. */
export function avisarQueda(map: MapData | null, { tokenId, nome, casas, dano = 0 }: Queda): void {
  const caiu = `${nome === '' ? 'Uma ficha' : nome} caiu de ${emCasas(casas)} de altura e ficou Caída.`
  perguntarDaVida(map, map === null ? [] : [tokenId, ...carriedBy(map, tokenId).map((levada) => levada.id)], dano, caiu)
}

/** O aviso `caiu` com o botão que tira a vida de `ids`. Sem dano, ou sem personagem com ficha entre eles, só o texto. */
function perguntarDaVida(map: MapData | null, ids: readonly string[], dano: number, caiu: string): void {
  const { push } = useToastStore.getState()
  const quem = dano === 0 ? [] : ids
  const linhas = map === null ? [] : linhasDaCarta(quem.map((id) => ({ id, dano, balas: 1 })), map.tokens).filter((linha) => linha.personagemId !== undefined)
  if (linhas.length === 0) {
    push('info', `${caiu} O dano é com você${dano === 0 ? '' : `: a queda tira ${dano} de vida`}.`)
    return
  }
  const tirar = () => {
    const tirada = tirarVidaDoTiro(linhas)
    push('info', `A queda tirou ${dano} de vida${linhas.length === 1 ? '' : ' de cada um'}.`, undefined, { actions: [{ label: 'Desfazer', run: () => devolverVidaDoTiro(tirada) }] })
  }
  const nomes = linhas.length === 1 ? '' : ` Vale para ${emLista(linhas.map((linha) => linha.nome))}.`
  // Sem prazo: a pergunta fica até o mestre responder ou dispensar.
  push('info', `${caiu}${nomes}`, null, { actions: [{ label: `Tirar ${dano} de vida`, run: tirar }] })
}

interface NaveDestruida {
  readonly nave: string
  /** De quantas casas ela caiu; 0 = já estava no chão, e ninguém cai. */
  readonly casas: number
  readonly dano: number
  /** Os ids de quem estava a bordo, com quem elas levavam no colo. */
  readonly quem: readonly string[]
}

/** O mestre destruiu o veículo: um aviso só para todos os que estavam nele. No chão e vazio não há o que dizer. */
export function avisarNaveDestruida(map: MapData, { nave, casas, dano, quem }: NaveDestruida): void {
  const nomes = emLista(map.tokens.flatMap((t) => (quem.includes(t.id) ? [t.name.trim() || 'uma ficha sem nome'] : [])))
  const { push } = useToastStore.getState()
  if (casas > 0 && quem.length > 0) perguntarDaVida(map, quem, dano, `${nave} caiu de ${emCasas(casas)} de altura com ${nomes} a bordo. Quem estava nele ficou Caído. Ctrl+Z desfaz.`)
  else if (casas > 0) push('info', `${nave} caiu e ficou no chão. Ctrl+Z desfaz.`)
  else if (quem.length > 0) push('info', `${nave} foi destruído no chão com ${nomes} a bordo. Ninguém caiu, e ninguém mais o dirige.`)
}
