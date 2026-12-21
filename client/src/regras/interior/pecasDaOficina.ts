import type { TipoMobilia } from '../../types/map'
import { naFaceDa, porExato, type Ret } from './baseDaSala'
import type { Colocada } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa, passagemLivre } from './grupoDoQuarto'
import type { ArrumacaoDaOficina, VarianteDoInterior } from './modelos'
import { desfazerTodas, marcar, medidaDe, naParedeEm, pontasDaParede, voltarA } from './pecasDaAdega'
import { COLA, type ComPortas, naFrenteDaPorta, type Posta } from './pecasDoBanheiro'
import { pegadaLocal, type PontoLocal } from './salao'

/*
 * AS PEÇAS DA OFICINA (20/12/2026), de `docs/design/referencias-casas/oficina.md` §4: o CANTO DO FOGO (a forja de costas
 * no fundo, O-1; o fole colado à esquerda dela com o bico para a forja, O-3; a bigorna diante da boca a 1-1,5 casa e
 * no eixo, O-4, com o giro livre nos 3 lados, O-5), a BANCA DE PAREDE com o banquinho na frente (O-7), a LINHA de
 * bancas (a banca de 2-3 morsas da oficina de mestre, A14), a BANCA DO MEIO da sala grande (O-8) e a BAIA DO CARRO
 * (O-20). Tudo no quadro LOCAL de `salao.ts` (o norte é o fundo) e em posição de verdade (`porExato`). Quem chama:
 * `arrumacaoOficina.ts`.
 */

/** O estado de uma tentativa na oficina: o das peças de parede (`ComPortas`), mais o que é só da oficina. */
export interface Oficina extends ComPortas {
  readonly arrumacao: ArrumacaoDaOficina
  readonly variante: VarianteDoInterior
  /** O-2: o fogo só achou lugar longe da porta principal, perto de outra (a tentativa vale menos que a longe de todas). */
  fogoPertoDeOutraPorta: boolean
}

/** Uma peça pedida: o id (o da variante) e o tipo do catálogo. */
export interface PecaPedida {
  readonly peca: string
  readonly tipo: TipoMobilia
}

/** Os lugares ao longo da parede andam de quarto em quarto de casa. */
const PASSO = 0.25
/** A folga das contas de limite. */
const LONGE = 1e-6
/** Entre a banca e o banquinho dela (colado, de frente para ela). */
const DA_BANCA = 0.06
/** O-3: a frente do fole livre (a alavanca de quem puxa). */
const FRENTE_DO_FOLE = 0.5
/** O-4: as distâncias da beira da forja à da bigorna, a partir da boca, e os desvios do eixo (a regra: até 0,5). */
const MAIS_DA_BOCA: readonly number[] = [0, 0.2, 0.4]
const ATE_DA_BIGORNA = 1.45
const DESVIOS_DO_EIXO: readonly number[] = [0, -0.2, 0.2, -0.4, 0.4]
/** O banquinho ao longo da banca: no meio, depois meia casa para cada lado (a morsa fica na ponta). */
const LUGARES_DO_ASSENTO: readonly number[] = [0, -0.5, 0.5]

/** O fogo posto: a forja, o fole, a bigorna e o anel livre dela. */
export interface FogoPosto {
  readonly forja: Posta
  readonly fole: Posta | null
  readonly bigorna: Colocada
}

export interface PedidoDoFogo {
  readonly forja: PecaPedida
  readonly fole: PecaPedida | null
  readonly bigorna: PecaPedida
  /** A boca livre da forja: a beira da bigorna fica daqui até 1,5 (O-4). */
  readonly boca: number
  readonly giro: number
  /** A nota do lugar da forja ao longo do fundo (maior primeiro). */
  readonly nota: (ao: number) => number
  /** O-2: o centro da forja serve (fica na metade longe da porta principal). */
  readonly serve: (centro: PontoLocal) => boolean
}

/**
 * O-1 a O-5: o canto do fogo de costas no fundo (o norte local): a forja, o fole colado à ESQUERDA dela (o bico do
 * desenho aponta para o leste: na parede do fundo, a forja fica à direita do fole) e a bigorna diante da boca, com o
 * giro reservado. Tudo de pé no mundo, ou nada; o lugar da forja que falhou no mundo não volta (`fora`).
 */
export function fogoNoFundo(a: Oficina, p: PedidoDoFogo): FogoPosto | null {
  const lado: Lado = 'norte'
  const forja = medidaDe(a, p.forja.tipo, lado)
  const fole = p.fole === null ? null : medidaDe(a, p.fole.tipo, lado)
  const [f0, f1] = pontasDaParede(a, lado)
  const de = f0 + forja.comprido / 2 + (fole === null ? 0 : fole.comprido + COLA)
  const aos: { ao: number; nota: number }[] = []
  for (let ao = de; ao + forja.comprido / 2 <= f1 + LONGE; ao += PASSO) aos.push({ ao, nota: p.nota(ao) + a.s.sorte() * 0.3 })
  aos.sort((x, y) => y.nota - x.nota)
  for (const { ao } of aos) {
    if (!p.serve(naFaceDa(a, lado, ao, forja.fundo / 2))) continue
    const marca = marcar(a)
    const postaForja = naParedeEm(a, p.forja.peca, p.forja.tipo, lado, ao, { frente: p.boca, firme: true })
    if (postaForja === null) continue
    let postoFole: Posta | null = null
    if (p.fole !== null && fole !== null) {
      postoFole = naParedeEm(a, p.fole.peca, p.fole.tipo, lado, ao - forja.comprido / 2 - COLA - fole.comprido / 2, { frente: FRENTE_DO_FOLE, firme: true })
      if (postoFole === null) {
        voltarA(a, marca)
        continue
      }
    }
    const bigorna = bigornaDiante(a, p, postaForja.ret)
    if (bigorna !== null) return { forja: postaForja, fole: postoFole, bigorna }
    voltarA(a, marca)
  }
  return null
}

/** O-4 e O-5: a bigorna diante da boca (a beira a `boca` a 1,45 da frente da forja, o meio a até 0,4 do eixo), com o giro livre. */
function bigornaDiante(a: Oficina, p: PedidoDoFogo, forja: Ret): Colocada | null {
  const { w, h } = pegadaLocal(a.s, p.bigorna.tipo, 'norte')
  const eixo = (forja.x1 + forja.x2) / 2
  for (const mais of MAIS_DA_BOCA) {
    const d = Math.min(ATE_DA_BIGORNA, p.boca + mais)
    for (const dx of DESVIOS_DO_EIXO) {
      const c: PontoLocal = { x: eixo + dx, y: forja.y2 + d + h / 2 }
      const r: Ret = { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 }
      // O giro: 1 casa livre a oeste, a leste e ao sul (o norte olha a forja), dentro das faces.
      const anel: Ret[] = [
        { x1: r.x1 - p.giro, y1: r.y1, x2: r.x1, y2: r.y2 },
        { x1: r.x2, y1: r.y1, x2: r.x2 + p.giro, y2: r.y2 },
        { x1: r.x1, y1: r.y2, x2: r.x2, y2: r.y2 + p.giro },
      ]
      if (naFrenteDaPorta(a, r) || !anel.every((f) => passagemLivre(a, f))) continue
      const col = porExato(a, p.bigorna.peca, p.bigorna.tipo, c, 'norte', { chegada: LADOS })
      if (col === null) continue
      if (!a.deEmPe()) {
        desfazerTodas(a, [col])
        continue
      }
      // O lugar do ferreiro, entre a boca e a bigorna, e o giro ficam livres.
      a.livres.push(...anel, { x1: Math.min(forja.x1, r.x1), y1: forja.y2, x2: Math.max(forja.x2, r.x2), y2: r.y1 })
      return col
    }
  }
  return null
}

export interface PedidoDaBanca {
  readonly banca: PecaPedida
  /** O banquinho de quem trabalha; `null` = sem assento (a ferraria, a garagem). */
  readonly assento: PecaPedida | null
  /** A frente livre (O-7); o banquinho fica dentro dela. */
  readonly frente: number
  readonly firme?: boolean
}

/** Uma banca posta e o banquinho dela. */
export interface BancaPosta {
  readonly banca: Posta
  readonly assento: Colocada | null
}

/** O-7: a banca de costas na parede `lado`, com o meio em `ao`, a frente livre e o banquinho colado nela; `null` = não cabe ali. */
export function bancaNaParede(a: Oficina, p: PedidoDaBanca, lado: Lado, ao: number): BancaPosta | null {
  const { comprido, fundo } = medidaDe(a, p.banca.tipo, lado)
  const frente = naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + p.frente)
  if (!passagemLivre(a, frente)) return null
  const banca = naParedeEm(a, p.banca.peca, p.banca.tipo, lado, ao, { frente: 0, ...(p.firme === true ? { firme: true } : {}) })
  if (banca === null) return null
  const assento = p.assento === null ? null : assentoDaBanca(a, p.assento, banca)
  a.livres.push(frente)
  return { banca, assento }
}

/** O banquinho colado na frente da banca, virado para ela (as costas do desenho para longe da parede). */
function assentoDaBanca(a: Oficina, p: PecaPedida, banca: Posta): Colocada | null {
  const { w, h } = pegadaLocal(a.s, p.tipo, OPOSTO[banca.lado])
  const fundo = banca.lado === 'norte' || banca.lado === 'sul' ? h : w
  for (const dx of LUGARES_DO_ASSENTO) {
    const col = porExato(a, p.peca, p.tipo, naFaceDa(a, banca.lado, banca.ao + dx, banca.fundo + DA_BANCA + fundo / 2), OPOSTO[banca.lado], { chegada: LADOS.filter((l) => l !== banca.lado) })
    if (col === null) continue
    if (a.deEmPe()) return col
    desfazerTodas(a, [col])
  }
  return null
}

export interface PedidoDaLinha extends PedidoDaBanca {
  /** A ponta de onde a linha começa: -1 = a do começo de `ao`, 1 = a do fim. */
  readonly de: -1 | 1
  readonly quantas: number
  /** Quantas da linha levam o banquinho (as primeiras). */
  readonly assentos: number
  readonly cabe: () => boolean
  /** O tipo da k-ésima banca posta (L-1, as bancas de carpinteiro A-B-A; mesmo comprido); ausente = `banca.tipo`. */
  readonly tipoDa?: (k: number) => TipoMobilia
}

/** A linha de bancas coladas ao longo da parede `lado` (a banca comprida de F07, as morsas de A14); o lugar que não serve é pulado. */
export function linhaDeBancas(a: Oficina, p: PedidoDaLinha, lado: Lado): BancaPosta[] {
  const { comprido } = medidaDe(a, p.banca.tipo, lado)
  const [f0, f1] = pontasDaParede(a, lado)
  const out: BancaPosta[] = []
  let ao = p.de === -1 ? f0 + comprido / 2 : f1 - comprido / 2
  while (out.length < p.quantas && p.cabe() && ao - comprido / 2 >= f0 - LONGE && ao + comprido / 2 <= f1 + LONGE) {
    const banca = p.tipoDa === undefined ? p.banca : { peca: p.banca.peca, tipo: p.tipoDa(out.length) }
    const posta = bancaNaParede(a, { ...p, banca, assento: out.length < p.assentos ? p.assento : null }, lado, ao)
    if (posta === null) ao -= p.de * PASSO
    else {
      out.push(posta)
      ao -= p.de * (comprido + COLA)
    }
  }
  return out
}

/**
 * O-8: a banca solta no meio da sala grande, paralela ao fundo, com o corredor livre nos 2 lados compridos e um
 * banquinho de cada lado (o trabalho dos 2 lados, A01). Os centros vêm na ordem da preferência.
 */
export function bancaDoMeio(a: Oficina, p: PedidoDaBanca, centros: readonly PontoLocal[]): BancaPosta | null {
  const { w, h } = pegadaLocal(a.s, p.banca.tipo, 'norte')
  for (const c of centros) {
    const r: Ret = { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 }
    const lados: Ret[] = [
      { x1: r.x1, y1: r.y1 - p.frente, x2: r.x2, y2: r.y1 },
      { x1: r.x1, y1: r.y2, x2: r.x2, y2: r.y2 + p.frente },
    ]
    if (naFrenteDaPorta(a, r) || !lados.every((f) => passagemLivre(a, f))) continue
    const marca = marcar(a)
    const col = porExato(a, p.banca.peca, p.banca.tipo, c, 'norte', { chegada: ['norte', 'sul'] })
    if (col === null) continue
    if (!a.deEmPe()) {
      voltarA(a, marca)
      continue
    }
    let assento: Colocada | null = null
    if (p.assento !== null) {
      const tipo = p.assento.tipo
      for (const [ladoDoAssento, y] of [
        ['sul', r.y2 + DA_BANCA + pegadaLocal(a.s, tipo, 'sul').h / 2],
        ['norte', r.y1 - DA_BANCA - pegadaLocal(a.s, tipo, 'norte').h / 2],
      ] satisfies [Lado, number][]) {
        const posto = porExato(a, p.assento.peca, tipo, { x: c.x, y }, ladoDoAssento, { chegada: LADOS.filter((l) => l !== OPOSTO[ladoDoAssento]) })
        if (posto === null) continue
        if (a.deEmPe()) assento ??= posto
        else desfazerTodas(a, [posto])
      }
    }
    a.livres.push(...lados)
    return { banca: { col, lado: 'norte', ao: c.x, comprido: w, fundo: h, ret: r }, assento }
  }
  return null
}

export interface PedidoDoCarro {
  readonly carro: PecaPedida
  /** A folga de cada lado comprido (O-20). */
  readonly lado: number
  /** Quanto do fundo fica para a banca e a frente dela (o carro para antes). */
  readonly doFundo: number
  readonly firme: boolean
}

/**
 * O-20: o carro no meio da baia (ou, com `aoLadoDe`, ao lado do primeiro), com o comprido apontado para o fundo (entra
 * pela porta) e, sem lugar, paralelo a ele;
 * a folga livre dos 2 lados compridos fica reservada. Os centros andam do meio para os lados e do fundo para a porta.
 * O carro firme que não fica de pé no mundo troca de lugar.
 */
export function carroNaBaia(a: Oficina, p: PedidoDoCarro, aoLadoDe?: PontoLocal): Colocada | null {
  const L = a.limite
  const meio = aoLadoDe?.x ?? (L.x1 + L.x2) / 2
  for (const costas of ['leste', 'norte'] satisfies Lado[]) {
    const { w, h } = pegadaLocal(a.s, p.carro.tipo, costas)
    const aoComprido = costas === 'norte'
    const centros: PontoLocal[] = []
    for (let k = 0; k <= 4 * (L.x2 - L.x1); k += 1) {
      const dx = (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * PASSO
      const x = meio + dx
      if (x - w / 2 - (aoComprido ? 0 : p.lado) < L.x1 - LONGE || x + w / 2 + (aoComprido ? 0 : p.lado) > L.x2 + LONGE) continue
      for (let y = L.y1 + p.doFundo + (aoComprido ? p.lado : 0) + h / 2; y + h / 2 + (aoComprido ? p.lado : 0) <= L.y2 + LONGE; y += PASSO) centros.push({ x, y })
    }
    // G3: o carro a mais fica LADO A LADO com o primeiro (na mesma altura da baia), não atrás dele.
    if (aoLadoDe !== undefined) centros.sort((m, n) => Math.abs(m.y - aoLadoDe.y) - Math.abs(n.y - aoLadoDe.y) || Math.abs(m.x - aoLadoDe.x) - Math.abs(n.x - aoLadoDe.x))
    for (const c of centros) {
      const r: Ret = { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 }
      const lados: Ret[] = aoComprido
        ? [
            { x1: r.x1, y1: r.y1 - p.lado, x2: r.x2, y2: r.y1 },
            { x1: r.x1, y1: r.y2, x2: r.x2, y2: r.y2 + p.lado },
          ]
        : [
            { x1: r.x1 - p.lado, y1: r.y1, x2: r.x1, y2: r.y2 },
            { x1: r.x2, y1: r.y1, x2: r.x2 + p.lado, y2: r.y2 },
          ]
      const lugar = `carro@${c.x.toFixed(2)}@${c.y.toFixed(2)}@${costas}`
      if ((p.firme && a.fora.has(lugar)) || naFrenteDaPorta(a, r) || !lados.every((f) => passagemLivre(a, f))) continue
      const col = porExato(a, p.carro.peca, p.carro.tipo, c, costas, { chegada: aoComprido ? ['norte', 'sul'] : ['leste', 'oeste'] })
      if (col === null) continue
      if (!a.deEmPe()) {
        desfazerTodas(a, [col])
        continue
      }
      a.livres.push(...lados)
      if (p.firme) a.lugaresFirmes.push(lugar)
      return col
    }
  }
  return null
}
