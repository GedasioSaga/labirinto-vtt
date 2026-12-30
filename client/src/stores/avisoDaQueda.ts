/**
 * QUEM CAIU DO VEÍCULO NO AR (29/12/2026): a ficha chega ao chão Caída sozinha; quanto isso machuca é o mestre que diz, e este aviso traz a altura.
 * Com o dano da queda ligado no veículo (30/12/2026), ele traz também a conta e o botão que tira a vida, dela e de quem ela levava no colo; e o
 * seguinte, o que devolve. O caminho da vida é o do tiro de canhão (`danoDoCanhao.ts`).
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

/** `map`: a cena em que ela caiu, com ela já no chão. `null` = a cena não está aberta aqui: o aviso vai sem o botão. */
export function avisarQueda(map: MapData | null, { tokenId, nome, casas, dano = 0 }: Queda): void {
  const { push } = useToastStore.getState()
  const caiu = `${nome === '' ? 'Uma ficha' : nome} caiu de ${casas === 1 ? 'uma casa' : `${casas} casas`} de altura e ficou Caída.`
  const quem = map === null || dano === 0 ? [] : [tokenId, ...carriedBy(map, tokenId).map((levada) => levada.id)]
  const linhas = map === null ? [] : linhasDaCarta(quem.map((id) => ({ id, dano, balas: 1 })), map.tokens).filter((linha) => linha.personagemId !== undefined)
  if (linhas.length === 0) {
    push('info', `${caiu} O dano é com você${dano === 0 ? '' : `: a queda tira ${dano} de vida`}.`)
    return
  }
  const tirar = () => {
    const tirada = tirarVidaDoTiro(linhas)
    push('info', `A queda tirou ${dano} de vida${linhas.length === 1 ? '' : ' de cada um'}.`, undefined, { actions: [{ label: 'Desfazer', run: () => devolverVidaDoTiro(tirada) }] })
  }
  const nomes = linhas.length === 1 ? '' : ` Vale para ${new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(linhas.map((linha) => linha.nome))}.`
  // Sem prazo: a pergunta fica até o mestre responder ou dispensar.
  push('info', `${caiu}${nomes}`, null, { actions: [{ label: `Tirar ${dano} de vida`, run: tirar }] })
}
