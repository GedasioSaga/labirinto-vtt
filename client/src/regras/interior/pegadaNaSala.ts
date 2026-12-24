import type { TipoMobilia } from '../../types/map'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { blocoTocado, type Ret } from './baseDaSala'
import type { Lado } from './gradeDaSala'
import { naFaixaDa } from './grupoDoQuarto'
import { medidaDe, naParedeEm, type NaParedeDaAdega } from './pecasDaAdega'
import { type ArLivre, noChaoEm, type PedidoSolto, soltoEm } from './pecasDoArLivre'
import type { Posta } from './pecasDoBanheiro'
import { casa, pegadaLocal, type PontoLocal } from './salao'

/*
 * A PEGADA TODA NA SALA (22/12/2026, item 17): as três formas de pôr uma peça (solta, de chão, de costas na parede) com a
 * conferência que falta às de `pecasDoArLivre.ts` e `pecasDaAdega.ts` na sala em L. O bloco leve delas deixa a pegada
 * passar até 0,4 casa da casa vizinha, e na quina do L essa casa é de fora: a peça atravessava a parede de dentro. E a
 * faixa da porta fica livre de verdade, sem a sobra de 0,12 da 2ª rodada. Quem chama: `pecasDoTemplo.ts`,
 * `arrumacaoTemplo.ts`, `pecasDoGalpao.ts`, `arrumacaoDeposito.ts` e `arrumacaoPaiol.ts`.
 */

/** A pegada, com o corpo da parede em volta, só toca casas da sala; e a do móvel não pisa a faixa das portas. */
function naSala(a: ArLivre, tipo: TipoMobilia, r: Ret): boolean {
  const s = a.s
  const face = Math.max(0, s.face - 0.02)
  const b = blocoTocado({ x1: r.x1 - face, y1: r.y1 - face, x2: r.x2 + face, y2: r.y2 + face })
  for (let u = b.u; u < b.u + b.w; u += 1)
    for (let v = b.v; v < b.v + b.h; v += 1) {
      const i = casa(s, u, v)
      if (i < 0 || s.g.dentro[i] === 0) return false
    }
  if (ehMovelDoChao(tipo)) return true
  const p = blocoTocado(r)
  for (let u = p.u; u < p.u + p.w; u += 1)
    for (let v = p.v; v < p.v + p.h; v += 1) if (s.e.reservada[casa(s, u, v)] === 1) return false
  return true
}

const retDe = (c: PontoLocal, w: number, h: number): Ret => ({ x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 })

/** `soltoEm`, com a pegada toda na sala. */
export function soltoNaSala(a: ArLivre, p: PedidoSolto): ReturnType<typeof soltoEm> {
  const { w, h } = pegadaLocal(a.s, p.tipo, p.costas)
  return naSala(a, p.tipo, retDe(p.centro, w, h)) ? soltoEm(a, p) : null
}

/** `noChaoEm`, com a pegada toda na sala. */
export function noChaoNaSala(a: ArLivre, peca: string, tipo: TipoMobilia, centro: PontoLocal, costas: Lado): ReturnType<typeof noChaoEm> {
  const { w, h } = pegadaLocal(a.s, tipo, costas)
  return naSala(a, tipo, retDe(centro, w, h)) ? noChaoEm(a, peca, tipo, centro, costas) : null
}

/**
 * `naParedeEm`, com a pegada toda na sala. O `cabe` é a conta de quem chama com a peça já posta (o chão que os móveis podem
 * tocar): as duas são baratas e vêm antes da conferência no mundo, porque numa sala cheia quase todo lugar cai nelas.
 */
export function naParedeNaSala(a: ArLivre, peca: string, tipo: TipoMobilia, lado: Lado, ao: number, o: NaParedeDaAdega, cabe: () => boolean = () => true): Posta | null {
  const costas = o.costas ?? lado
  const { comprido, fundo } = medidaDe(a, tipo, lado, costas)
  if (!naSala(a, tipo, naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) return null
  return naParedeEm({ ...a, deEmPe: () => cabe() && a.deEmPe() }, peca, tipo, lado, ao, o)
}
