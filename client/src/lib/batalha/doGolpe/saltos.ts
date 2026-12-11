/**
 * Os saltos do golpe (a técnica que pula de alvo em alvo): de onde parte, o motivo da recusa e os golpes
 * seguintes. Saiu de `golpe.ts` no corte da Fase 3; só a fachada usa daqui.
 */

import type { CartaoDaFicha } from '../../personagem'
import { type PedidoDeAlvo, type GolpeDaBatalha, type AlvoDoGolpe, NOME_DO_GOLPE_MAX } from '../combate'
import { type MapaDoAlcance, MAPA_SEM_PAREDES } from '../alcance/quemEntra'
import { mecanicaDoCartao } from '../mecanicasAMao'
import type { PegadaNaGrade } from '../area'
import type { SaltoDoGolpe } from '../mecanica/modelo'
import { type CandidatoDoSalto, MOTIVO_DO_SALTO_FORA, saltosEscolhidos, alvosDosSaltos, errouOAlvo } from '../salto'
import { tokensCaidos } from '../turnos'
import type { ContextoDoGolpe, GolpeLancado, IdsDaParte } from './tipos'

/**
 * L8 (SAL): de onde o 1º salto sai (o último alvo pedido) e para quem os saltos podem ir: quem o golpe ainda não pegou,
 * fora quem usa, os aliados dele (`ctx.aliados`), os caídos e o bando. `null` = sem alvo ou sem mapa (sem `pegadaDoToken`).
 */
function baseDosSaltos(ctx: ContextoDoGolpe, pedidos: readonly Pick<PedidoDeAlvo, 'tokenId'>[]): { de: PegadaNaGrade; candidatos: CandidatoDoSalto[]; mapa: MapaDoAlcance } | null {
  const pegadaDe = ctx.pegadaDoToken
  const ultimo = pedidos[pedidos.length - 1]
  const de = ultimo === undefined || pegadaDe === undefined ? null : pegadaDe(ultimo.tokenId)
  if (pegadaDe === undefined || de === null) return null
  const jaPegos = new Set([ctx.carta.tokenId, ...pedidos.map((pedido) => pedido.tokenId)])
  const caidos = tokensCaidos(ctx.turnos.cartas, ctx.personagens, ctx.sistema)
  const candidatos = ctx.turnos.cartas.flatMap((carta): CandidatoDoSalto[] => {
    if (carta.bando !== undefined || jaPegos.has(carta.tokenId) || caidos.has(carta.tokenId)) return []
    const personagemId = ctx.personagemDoToken(carta.tokenId)
    if (personagemId !== null && personagemId !== undefined && ctx.aliados?.has(personagemId) === true) return []
    const ficha = pegadaDe(carta.tokenId)
    return ficha === null ? [] : [{ tokenId: carta.tokenId, ficha }]
  })
  return { de, candidatos, mapa: ctx.mapaDoAlcance?.() ?? MAPA_SEM_PAREDES }
}

/**
 * L8c ("quem usa escolhe"): os saltos escolhidos no pedido cabem? Cada um a até as casas do salto do alvo de antes, à vista
 * dele, entre os que podem levar o salto e sem repetir (`saltosEscolhidos`). Sem `saltos` no pedido = o mais perto (nada a
 * conferir); com `saltos` numa técnica sem a opção ligada, recusa.
 */
export function motivoDosSaltos(ctx: ContextoDoGolpe, cartao: CartaoDaFicha | null, pedido: { alvos: readonly PedidoDeAlvo[]; saltos?: readonly string[] }): string | null {
  if (pedido.saltos === undefined) return null
  const salta = cartao === null ? undefined : mecanicaDoCartao(cartao)?.segundoGolpe?.salta
  if (salta?.escolhe !== true) return 'Esta técnica não deixa escolher para quem salta'
  const daqui = baseDosSaltos(ctx, pedido.alvos)
  if (daqui === null) return pedido.saltos.length === 0 ? null : MOTIVO_DO_SALTO_FORA
  const escolha = saltosEscolhidos(daqui.de, daqui.candidatos, salta, daqui.mapa, pedido.saltos)
  return 'motivo' in escolha ? escolha.motivo : null
}

/**
 * L8 do laboratório (SAL): os saltos do 2º golpe. Do último alvo pedido, cada salto vai para o inimigo mais perto do
 * alvo de antes, a até N casas e à vista dele (`alvosDosSaltos`: a parede e a Muralha "passagem e visão" cortam), que o
 * golpe ainda não pegou, fora quem usa, os aliados dele (`ctx.aliados`) e os caídos. Cada salto é um golpe de 1 alvo,
 * com a linha e a reação do alvo novo, e leva a `fracao` da base do anterior (os multiplicadores entram em cada um, como
 * no 2º golpe de sempre). Com o "para se errar": o salto guarda de onde saltou (`salto`, que a store usa ao resolver), e o
 * alvo que já saiu resolvido e errou não deixa sair o seguinte. Sem mapa (sem `pegadaDoToken`) não há para onde saltar.
 */
export function comOsSaltos(
  ctx: ContextoDoGolpe,
  lancado: GolpeLancado,
  base: Omit<GolpeDaBatalha, 'id' | 'linhaId' | 'nome' | 'alvos'>,
  parte: { fracao: number; salta: SaltoDoGolpe },
  pedidos: readonly PedidoDeAlvo[],
  ids: readonly IdsDaParte[],
  resolver: (pedidos: readonly PedidoDeAlvo[]) => AlvoDoGolpe[],
  escolhidos: readonly string[] | undefined,
): GolpeLancado {
  const ultimo = pedidos[pedidos.length - 1]
  const primeiro = lancado.golpe
  const daqui = baseDosSaltos(ctx, pedidos)
  if (ultimo === undefined || daqui === null || primeiro === null) return lancado
  // L8c: com "quem usa escolhe" e a escolha no pedido, os saltos são os escolhidos (o `podeAgir` já os conferiu; torto = nenhum).
  const escolha = parte.salta.escolhe === true && escolhidos !== undefined ? saltosEscolhidos(daqui.de, daqui.candidatos, parte.salta, daqui.mapa, escolhidos) : null
  const tokens = (escolha === null ? alvosDosSaltos(daqui.de, daqui.candidatos, parte.salta, daqui.mapa) : 'motivo' in escolha ? [] : escolha.alvos).slice(0, ids.length)
  const partes: { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[] = []
  let anterior: { golpe: GolpeDaBatalha; tokenId: string } = { golpe: primeiro, tokenId: ultimo.tokenId }
  let dano = ultimo.dano
  for (const [indice, tokenId] of tokens.entries()) {
    const daParte = ids[indice]
    // "Para se errar": o alvo de antes que já saiu resolvido (sem reação) e errou não deixa saltar.
    if (daParte === undefined || (parte.salta.paraSeErrar === true && errouOAlvo(anterior.golpe, anterior.tokenId))) break
    dano = dano === null ? null : Math.floor(dano * parte.fracao)
    const alvos = resolver([{ tokenId, dano }])
    const golpe: GolpeDaBatalha = {
      ...base,
      id: daParte.golpe,
      linhaId: daParte.linha,
      nome: `${primeiro.nome} (${indice + 1}º salto)`.slice(0, NOME_DO_GOLPE_MAX),
      alvos,
      ...(parte.salta.paraSeErrar === true ? { salto: { de: anterior.golpe.id, alvo: anterior.tokenId } } : {}),
    }
    partes.push({ golpe, resolvidos: alvos.filter((alvo) => alvo.danoFinal !== undefined) })
    anterior = { golpe, tokenId }
  }
  const [segunda, ...resto] = partes
  return segunda === undefined ? lancado : { ...lancado, segundo: segunda.golpe, resolvidosDoSegundo: segunda.resolvidos, seguintes: resto }
}
