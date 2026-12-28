/**
 * A MIRA NO CHÃO (Fase E do alcance): a `MiraNoMapa` que a mira desta tela põe na store (a camada
 * `pixi/alcanceDoGolpe.ts` lê de lá; ninguém guarda cópia), com o que vai à mesa (Fase D). Saiu do efeito que publica
 * no chão em `MiraDoGolpe.tsx` no corte da Fase 3: aqui só se monta; mostrar e apagar continuam no efeito da mira.
 */

import { pegadaDaCasa, type Casa, type LadoDaMira } from '../../../lib/batalha/area'
import { usaDirecao } from '../../../lib/batalha/alcance/forma'
import { ALVOS_MAX } from '../../../lib/batalha/combate'
import type { MiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import type { AlvoNaMira, GolpeNaTela } from '../dadosDoMenu'
import { acaoDaMiraDoGolpe } from './textosDaMira'

/** O que a mira sabe agora: a forma, a grade e o mapa de quem age já conferidos (sem eles, nada vai ao chão). */
export interface ContextoDaMiraNoChao extends Pick<MiraNoMapa, 'forma' | 'cor' | 'quemUsa' | 'acendeQuemUsa' | 'mapa'> {
  golpe: GolpeNaTela
  alvos: readonly AlvoNaMira[]
  marcados: readonly string[]
  /** A ficha de quem usa (uma mira por ficha). */
  quemUsaId: string
  direcao: LadoDaMira
  /** O centro da área longe: a casa escolhida ou a ficha escolhida; `null` = ainda não. */
  ponto: Casa | null
  centroId: string | null
}

/** Monta a mira que vai ao chão (e, com a ação do golpe, o que vai à mesa). */
export function miraParaOChao(ctx: ContextoDaMiraNoChao): MiraNoMapa {
  const { golpe, alvos, marcados, quemUsaId, forma, ponto, centroId } = ctx
  const fichaDe = (tokenId: string) => alvos.find((alvo) => alvo.tokenId === tokenId)?.naGrade?.ficha ?? null
  const centro = golpe.area?.centro === 'ponto' && ponto !== null ? pegadaDaCasa(ponto) : golpe.area?.centro === 'alvo' && centroId !== null ? fichaDe(centroId) : null
  const outros = marcados.filter((tokenId) => tokenId !== quemUsaId)
  const mira: MiraNoMapa = {
    tokenId: quemUsaId,
    forma,
    cor: ctx.cor,
    quemUsa: ctx.quemUsa,
    direcao: usaDirecao(forma) ? ctx.direcao : null,
    acendeQuemUsa: ctx.acendeQuemUsa,
    mapa: ctx.mapa,
    centro,
    alvos: outros.flatMap((tokenId) => {
      const ficha = fichaDe(tokenId)
      return ficha === null ? [] : [ficha]
    }),
    fichas: alvos.flatMap((alvo) => (alvo.naGrade === undefined ? [] : [alvo.naGrade.ficha])),
  }
  // Fase D: o que vai à mesa (o host resolve a forma pelo cartão dele; os outros veem só as casas).
  const acao = acaoDaMiraDoGolpe(golpe)
  if (acao !== null) {
    mira.fio = {
      acao,
      ...(golpe.area?.centro === 'ponto' && ponto !== null ? { ponto } : {}),
      ...(golpe.area?.centro === 'alvo' && centroId !== null ? { centroId } : {}),
      ...(outros.length === 0 ? {} : { alvos: outros.slice(0, ALVOS_MAX) }),
    }
  }
  return mira
}
