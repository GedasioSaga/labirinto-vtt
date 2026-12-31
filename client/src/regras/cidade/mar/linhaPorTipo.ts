/** A linha da rua cortada onde a obra muda (P46): quem desenha, quem anda em cima e o recorte da jogadora partem dos mesmos pedaços. Pura. */
import type { TipoDaObra, TrechoDaObra } from '../../../types/mapa/cidadeDoMar'
import { distanciaDaLinha, mistura, type Ponto } from '../contas'

interface NaLinha {
  readonly x: number
  readonly y: number
}

export interface PedacoDaLinha<P extends NaLinha> {
  /** `null` = chão comum. */
  readonly tipo: TipoDaObra | null
  readonly pontos: P[]
}

/** Fundo das casas em cima da ponte. */
export const CASA_DA_PONTE = 5
/** O que a ponte com casas soma de cada lado da rua: as casas ficam em cima dela, não na água. */
export const LADO_DAS_CASAS = CASA_DA_PONTE + 0.7
/** Até quanto a ponte com casas se afasta da reta e ainda se endireita. */
const QUASE_RETA = 3

/** O parapeito da ponte com torres é um muro baixo, com ameias. */
export const LADO_DAS_AMEIAS = 0.9

/** O que a obra soma à largura da rua, em casas. */
export const aMaisNaLargura = (tipo: TipoDaObra): number => (tipo === 'casas' ? 2 * LADO_DAS_CASAS : tipo === 'torres' ? 2 * LADO_DAS_AMEIAS : 0)

/** A linha em que a obra se apoia, em casas. A ponte com casas é larga: na curva a ponta dela abriria em leque, e ela se endireita. */
function linhaDaObra(tipo: TipoDaObra | null, linha: Ponto[]): Ponto[] {
  const reta = [linha[0], linha[linha.length - 1]]
  return tipo === 'casas' && linha.every(([x, y]) => distanciaDaLinha(reta, x, y) < QUASE_RETA) ? reta : linha
}

/** Pedaço mais curto que isto, em px, é sobra de arredondamento. */
const MENOR_PEDACO = 1

/** `linha` em px do mapa. `entre(a, b, t)` faz o ponto que cai entre dois. Os `trechos` vêm em ordem e sem se cobrir. */
export function linhaPorTipo<P extends NaLinha>(linha: readonly P[], trechos: readonly TrechoDaObra[], entre: (a: P, b: P, t: number) => P): PedacoDaLinha<P>[] {
  const andado = [0]
  for (let i = 1; i < linha.length; i += 1) andado.push(andado[i - 1] + Math.hypot(linha[i].x - linha[i - 1].x, linha[i].y - linha[i - 1].y))
  const total = andado[andado.length - 1]
  const saida: PedacoDaLinha<P>[] = []
  let i = 1
  function por(tipo: TipoDaObra | null, de: number, ate: number): void {
    if (ate - de < MENOR_PEDACO) return
    const em = (s: number): P => {
      while (i < linha.length - 1 && andado[i] < s) i += 1
      const l = andado[i] - andado[i - 1]
      return entre(linha[i - 1], linha[i], l === 0 ? 0 : Math.min(1, (s - andado[i - 1]) / l))
    }
    const pontos = [em(de)]
    for (let k = i; k < linha.length && andado[k] < ate - MENOR_PEDACO; k += 1) if (andado[k] > de + MENOR_PEDACO) pontos.push(linha[k])
    pontos.push(em(ate))
    saida.push({ tipo, pontos })
  }
  let s = 0
  for (const [tipo, de, ate] of trechos) {
    const [a, b] = [Math.max(s, de), Math.min(total, ate)]
    if (b <= a) continue
    por(null, s, a)
    por(tipo, a, b)
    s = b
  }
  por(null, s, total)
  return saida
}

/** Os pedaços de uma rua com a linha em casas da grade, cada um na linha em que se apoia. Os trechos seguem em px. */
export function pedacosEmCasas(linha: readonly Ponto[], trechos: readonly TrechoDaObra[], grade: number): { readonly tipo: TipoDaObra | null; readonly linha: Ponto[] }[] {
  const emPx = linha.map(([x, y]) => ({ x: x * grade, y: y * grade }))
  return linhaPorTipo(emPx, trechos, (a, b, t) => ({ x: mistura(a.x, b.x, t), y: mistura(a.y, b.y, t) }))
    .map(({ tipo, pontos }) => ({ tipo, linha: linhaDaObra(tipo, pontos.map((p): Ponto => [p.x / grade, p.y / grade])) }))
}
