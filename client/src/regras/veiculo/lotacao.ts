import type { Token } from '../../types/map'
import { cenasDeDentro, fichasDentro, veiculosComPorta, type CenaDaAventura, type VeiculoNaCena } from '../../lib/veiculo/mapaDeDentro'
import { passengersOf, vehicleOf } from '../../lib/vehicle'

/**
 * A LOTAÇÃO DO VEÍCULO (V1, 26/12/2026): quem vai por fora mais quem está nas cenas de dentro. É conta, não lista: refeita a
 * cada pergunta, não sobra nome de quem saiu. Quem vai por fora sempre ocupa lugar, como sempre foi; dentro, só as fichas de
 * jogador, a não ser que o mestre ligue "Contar a tripulação". A mesma conta no painel do mestre e na sessão, que recusa o
 * jogador; o mestre sempre pode pôr mais gente. Nada daqui vai pelo fio: lotação e lista são só do mestre.
 */
export type EhDeJogador = (token: Token) => boolean

export interface LotacaoDoVeiculo<C extends CenaDaAventura = CenaDaAventura> {
  lugares: number
  /** Quem vai a bordo por fora, na ordem do embarque. */
  porFora: Token[]
  /** Quem está nas cenas de dentro; `conta` = ocupa lugar. */
  dentro: { token: Token; cena: C; conta: boolean }[]
  /** Lugares tomados. Pode passar de `lugares`: o mestre pôs mais gente. */
  ocupados: number
}

/** A lotação do veículo `token`, que está em `sceneId`. `null` = ficha comum. */
export function lotacaoDoVeiculo<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, token: Token, ehDeJogador: EhDeJogador): LotacaoDoVeiculo<C> | null {
  const veiculo = vehicleOf(token)
  const cena = cenas.find((c) => c.sceneId === sceneId)
  if (veiculo === null || cena === undefined) return null
  const porFora = passengersOf(cena.map, token.id)
  const dentro = fichasDentro(cenas, sceneId, token).map((quem) => ({ ...quem, conta: veiculo.contaTripulacao === true || ehDeJogador(quem.token) }))
  return { lugares: veiculo.lugares, porFora, dentro, ocupados: porFora.length + dentro.filter((quem) => quem.conta).length }
}

/**
 * O veículo que não tem lugar para `quem`, que vai de `deSceneId` para `paraSceneId`: só conta quem ENTRA nele agora (quem
 * já ia por fora, ou anda do convés ao porão, já tem lugar). `null` = cabe todo mundo, ou a cena não é dentro de veículo.
 */
export function veiculoSemLugar<C extends CenaDaAventura>(cenas: readonly C[], deSceneId: string, paraSceneId: string, quem: readonly Token[], ehDeJogador: EhDeJogador): VeiculoNaCena<C> | null {
  for (const veiculo of veiculosComPorta(cenas)) {
    const dentro = cenasDeDentro(cenas, veiculo.cena.sceneId, veiculo.token)
    if (!dentro.has(paraSceneId) || dentro.has(deSceneId)) continue
    const lotacao = lotacaoDoVeiculo(cenas, veiculo.cena.sceneId, veiculo.token, ehDeJogador)
    if (lotacao === null) continue
    const jaVao = new Set(lotacao.porFora.map((t) => t.id))
    const conta = vehicleOf(veiculo.token)?.contaTripulacao === true
    const entram = quem.filter((t) => !jaVao.has(t.id) && (conta || ehDeJogador(t)))
    // Ninguém que ocupe lugar a mais: um veículo já acima do teto (o mestre pôs) não tranca quem já é dele.
    if (entram.length > 0 && lotacao.ocupados + entram.length > lotacao.lugares) return veiculo
  }
  return null
}
