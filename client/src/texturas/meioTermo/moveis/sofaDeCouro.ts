/**
 * SOFÁ DE COURO visto de cima (22/12/2026, item 16 do goal, família "Couro e almofada"): o sofá da cabine do capitão e
 * da sala do rico, par da `poltronaDeCouro.ts`. Aqui o de TRÊS LUGARES, marrom; o de dois, o curvo, o velho e o
 * verde-garrafa estão em `versoes/sofaDeCouroVersoes.ts`.
 *
 * O sofá que a gente tinha (`sofa.ts`) é de pano, reto, de dois lugares. Este se lê pela conta dos volumes: três
 * almofadas estufadas lado a lado, os dois braços em rolo grosso e o encosto em arco leve, de dois gomos por lugar. A
 * 25% de zoom sobram a faixa escura com a fila de clarões e os três quadrados do assento.
 *
 * Quem estica é a conta, não o desenho: a altura da pegada dá o tamanho de tudo, e a largura que sobra entre os braços é
 * repartida entre os lugares; o encosto ganha gomo em vez de gomo comprido. A cor vem da versão. Pegada: 1,8 x 0,85
 * casa; a frente é o lado de baixo.
 */
import { caixa, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { porNoLugar } from './apoioDosCaixotes'
import { liso, noTamanho, type Risco } from './apoioDosLivrosEPapeis'
import type { Altura } from './apoioDosFardosSacosEVasos'
import { MARROM, porAssento, porBraco, porEncosto, type Couro } from './apoioDoCouroEAlmofada'
import { ALTO_DAS_COSTAS, ALTO_DOS_BRACOS } from './poltronaDeCouro'

/** A pegada de partida (px do protótipo): 1,8 x 0,85 casa. */
export const PEGADA_DO_SOFA: Ponto = [100.8, 47.6]
/** Do lado da pegada ao couro (px). */
export const FOLGA_DO_SOFA = 0.8

/** Desenha na altura de partida, com a largura que a pegada pede; `meia` é metade dela (px). */
export function noComprimento(c: ContextoDoMovel, movel: Cena, desenhar: (cena: Cena, meia: number) => void): void {
  const w = (c.w * PEGADA_DO_SOFA[1]) / c.h
  noTamanho(c, movel, [w, PEGADA_DO_SOFA[1]], (cena) => {
    desenhar(cena, w / 2)
  })
}

/** As medidas que não mudam com a largura (px). */
const BRACO = { y: 5.4, l: 15.4 } as const
const ASSENTO = { y: 4.2, b: 17.8, alto: 6 } as const
const MEIA_GROSSURA = 5.9
/** Quanto as pontas do encosto descem em relação ao meio dele. */
const FLECHA = 4.2
/** O menor lugar em que alguém senta, e a largura que um gomo do encosto procura. */
const MENOR_LUGAR = 13
const LARGURA_DO_GOMO = 16.4

export interface Sofa {
  readonly tons: Couro
  readonly sem: number
  readonly lugares: number
  /** A meia grossura do braço e a largura que cada gomo do encosto procura (px). */
  readonly braco: number
  readonly gomo?: number
  /** Um a um, da esquerda para a direita: o que amassa a almofada (de meia largura `a`), o que se risca nela e quanto ela saiu do lugar. */
  readonly amassa?: (i: number, a: number) => Altura
  readonly noAssento?: (i: number) => readonly Risco[]
  readonly sai?: readonly (readonly [number, number, number])[]
  readonly nosBracos?: readonly Risco[]
  readonly noEncosto?: (i: number) => readonly Risco[]
}

/** O lugar de uma almofada pronta e o alto dela, no referencial dela. */
export interface LugarNoSofa {
  readonly x: number
  readonly y: number
  readonly alto: Altura
}

export function sombrasDoSofa(cena: Cena, meia: number): void {
  const x = meia - FOLGA_DO_SOFA
  const corpo = caixa(-x, -16, x, 21, 8)
  cena.sombras.push(contato(corpo, 0.34), { forma: corpo, z: ALTO_DOS_BRACOS }, { forma: caixa(-x + 1.5, -22.6, x - 1.5, -6, 8), z: ALTO_DAS_COSTAS, solta: true, forca: 0.24 })
}

/** O sofá inteiro. Devolve o lugar de cada almofada, para o que vai em cima dela. */
export function porSofa(c: ContextoDoMovel, cena: Cena, meia: number, q: Sofa): readonly LugarNoSofa[] {
  const { tons, sem, braco: m } = q
  cena.corDoPiso = tons.fundo
  sombrasDoSofa(cena, meia)
  const doBraco = meia - FOLGA_DO_SOFA - m
  const dentro = doBraco - m + 0.7
  porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })(caixa(-dentro - 3, -16, dentro + 3, 19, 5), liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: sem })
  const lugares = Math.max(1, Math.min(q.lugares, Math.floor((dentro * 2) / MENOR_LUGAR)))
  const a = dentro / lugares
  const prontos = Array.from({ length: lugares }, (_, i): LugarNoSofa => {
    const [dx, dy, ang] = q.sai?.[i] ?? [0, 0, 0]
    const [x, y] = [-dentro + a * (2 * i + 1) + dx, ASSENTO.y + dy]
    return { x, y, alto: porAssento(c, cena, { x, y, ang, a: a + 0.1, b: ASSENTO.b, alto: ASSENTO.alto, tons, sem: sem + 11 * (i + 1), amassa: q.amassa?.(i, a), riscos: q.noAssento?.(i) }) }
  })
  for (const lado of [-1, 1]) porBraco(c, cena, { x: lado * doBraco, y: BRACO.y, ang: 0, m, l: BRACO.l, tons, sem: sem + 3 + lado, riscos: q.nosBracos })
  const longo = meia - FOLGA_DO_SOFA - 0.6
  const r = (longo * longo + FLECHA * FLECHA) / (2 * FLECHA)
  const gomos = Math.max(lugares, Math.round((longo * 2) / (q.gomo ?? LARGURA_DO_GOMO)))
  porEncosto(c, cena, { arco: { cx: 0, cy: -PEGADA_DO_SOFA[1] / 2 + 0.7 + MEIA_GROSSURA + r, r, ang: -Math.PI / 2 }, gomos, passo: (2 * Math.asin(longo / r)) / gomos, m: MEIA_GROSSURA, tons, sem: sem + 50, riscos: q.noEncosto })
  return prontos
}

export const montarSofaDeCouro: MontarMovel = (c, movel) => {
  noComprimento(c, movel, (cena, meia) => {
    porSofa(c, cena, meia, { tons: MARROM, sem: 9801, lugares: 3, braco: 5.7 })
  })
}
