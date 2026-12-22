/**
 * O MANTO DE NEVE, para a família Neves de chão (22/12/2026): a neve em cacos, a neve com cisco e a neve rala são a mesma
 * neve com outra coisa por cima. Aqui moram o manto (as nuvens de tom, os lombos macios e a crosta miúda), o vento que deita
 * tudo para o mesmo lado e as pinceladas da neve: o caco de tom, o borrão sem canto e a sombra curta do que tem grossura. O
 * ladrilho em blocos e o fio são os dos Pisos gastos.
 *
 * Tudo é medido em casas, num ladrilho de 8 que é um TORO: o que passa da borda entra do outro lado.
 */
import { fbm, type Rgb } from '../ruido'
import { ladosDe, type Lavagem, type Ponto, type Sorte } from './_chaoDeCaverna'
import { BLOCO, daTabela, LADO, LADO_DA_TABELA, limitar, LUZ_X, LUZ_Y, MACIO, POR_CASA, porPlaca, primeiroTexel, puxar, tabelaDeRuido, TEXEL, ultimoTexel, type ChaoVelho, type Peca } from './_pisosGastos'

export const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()
export const escolher = <T>(sorte: Sorte, lista: readonly T[]): T => lista[Math.floor(sorte() * lista.length)]
export const macio = (t: number): number => t * t * (3 - 2 * t)

/** Para onde o vento deita a neve, em radianos: para a direita e um pouco para baixo. */
export const VENTO = 0.55

export interface Manto {
  readonly semente: number
  readonly neve: Rgb
  /** Os tons que a lavam em nuvens macias, um por cima do outro. */
  readonly lavagens: readonly Lavagem[]
  /** O lombo macio: a encosta que olha para a luz, a que dá as costas, quantos cabem no lado e quanto eles sobem. */
  readonly acesa: Rgb
  readonly sombra: Rgb
  readonly lombos: number
  readonly altura: number
  /** Quanto a crosta miúda clareia e escurece. */
  readonly crosta: number
}

/** De quantos em quantos texels o manto é medido: tudo nele é macio, e o meio sai dos cantos. */
const PASSO = 8
const CANTOS = BLOCO / PASSO + 1
/** A distância em que a subida do lombo é medida, no ladrilho de 0 a 1. */
const PASSO_DO_LOMBO = 0.004
/** O quanto a crosta sobe para a luz em cada texel: a conta pronta, porque o ladrilho inteiro a lê. */
let tabelaDaCrosta: Float32Array | null = null

/** A subida de um ruído pronto na direção da luz, medida de `passo` em `passo` texels. */
export function subidaDe(tabela: Float32Array, passo: number): Float32Array {
  return tabela.map((_, i) => {
    const [x, y] = [(i % LADO_DA_TABELA) + LADO_DA_TABELA, Math.floor(i / LADO_DA_TABELA) + LADO_DA_TABELA]
    return daTabela(tabela, x + passo, y + passo) - daTabela(tabela, x - passo, y - passo)
  })
}

/** A neve sem nada em cima. */
export function manto(m: Manto): ChaoVelho['fundo'] {
  const cantos = new Float32Array(CANTOS * CANTOS * 3)
  const lombo = (u: number, v: number): number => fbm(u, v, m.lombos, 3, m.semente + 93, 0.42)
  const medir = (u: number, v: number, o: number): void => {
    const c: [number, number, number] = [m.neve[0], m.neve[1], m.neve[2]]
    m.lavagens.forEach((l, k) => {
      const f = macio(limitar((fbm(u + l.rumo * v, v, l.nuvens, l.oitavas, m.semente + k * 7) - l.de) / (l.ate - l.de), 0, 1)) * l.forca
      for (let q = 0; q < 3; q += 1) c[q] += (l.cor[q] - c[q]) * f
    })
    const sobe = limitar((lombo(u, v) - lombo(u + LUZ_X * PASSO_DO_LOMBO, v + LUZ_Y * PASSO_DO_LOMBO)) * m.altura, -1, 1)
    const para = sobe > 0 ? m.acesa : m.sombra
    for (let q = 0; q < 3; q += 1) cantos[o + q] = c[q] + (para[q] - c[q]) * Math.abs(sobe)
  }
  const linha = new Float32Array(CANTOS * 3)
  return ({ tela }, x0, y0) => {
    const crosta = (tabelaDaCrosta ??= subidaDe(tabelaDeRuido(44, 44, 6101), 1))
    for (let j = 0; j < CANTOS; j += 1) for (let i = 0; i < CANTOS; i += 1) medir((x0 + i * PASSO) / LADO, (y0 + j * PASSO) / LADO, (j * CANTOS + i) * 3)
    let o = 0
    for (let y = 0; y < BLOCO; y += 1) {
      const j = Math.floor(y / PASSO) * linha.length
      const fy = (y % PASSO) / PASSO
      for (let c = 0; c < linha.length; c += 1) linha[c] = cantos[j + c] + (cantos[j + linha.length + c] - cantos[j + c]) * fy
      for (let x = 0; x < BLOCO; x += 1) {
        const i = Math.floor(x / PASSO) * 3
        const fx = (x % PASSO) / PASSO
        const luz = 1 + daTabela(crosta, x0 + x, y0 + y) * m.crosta
        tela[o] = (linha[i] + (linha[i + 3] - linha[i]) * fx) * luz
        tela[o + 1] = (linha[i + 1] + (linha[i + 4] - linha[i + 1]) * fx) * luz
        tela[o + 2] = (linha[i + 2] + (linha[i + 5] - linha[i + 2]) * fx) * luz
        o += 3
      }
    }
  }
}

/** O contorno de um caco largo: pontos numa elipse, que nunca dão canto para dentro, a distâncias sorteadas. */
export function largo(sorte: Sorte, lados: number, comprido: number, fino: number, rumo: number): Ponto[] {
  const giro = sorte() * Math.PI * 2
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  return Array.from({ length: lados }, (_, i): Ponto => {
    const a = giro + ((i + (sorte() - 0.5) * 0.75) / lados) * Math.PI * 2
    const [px, py] = [Math.cos(a) * comprido, Math.sin(a) * fino]
    return [px * co - py * si, px * si + py * co]
  })
}

/** O contorno de um caco de beira: a ponta sai para `rumo`, como folha que sobra da copa. */
export function pontudo(sorte: Sorte, comprido: number, fino: number, rumo: number): Ponto[] {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const cantos: Ponto[] = [
    [1, 0],
    [entre(sorte, -0.15, 0.3), entre(sorte, 0.7, 1)],
    [-entre(sorte, 0.5, 0.9), entre(sorte, 0.1, 0.5)],
    [-entre(sorte, 0.5, 0.9), -entre(sorte, 0.1, 0.5)],
    [entre(sorte, -0.15, 0.3), -entre(sorte, 0.7, 1)],
  ]
  return cantos.map(([a, b]): Ponto => [a * comprido * co - b * fino * si, a * comprido * si + b * fino * co])
}

/** O jeito de um caco: a cor, quanto ele cobre e para onde se desfaz. */
export interface Tinta {
  readonly cor: Rgb
  readonly alfa: number
  /** Quanto ele se desfaz (0 = chapado de ponta a ponta) e em que rumo. */
  readonly some: number
  readonly para: number
  /** Quanto a beira entra e sai, em casas. Reta de canto a canto, a placa grande lia como caco de vidro. */
  readonly ruga?: number
}

const raioDe = (contorno: readonly Ponto[]): number => Math.max(...contorno.map((p) => Math.hypot(p[0], p[1])))

let tabelaDaBeira: Float32Array | null = null

/**
 * Um caco de tom: a cor chapada, firme de um lado, que se desfaz para o outro. Chapado inteiro, um por cima do outro, lia
 * como vidro quebrado.
 */
export function caco(x: number, y: number, contorno: readonly Ponto[], t: Tinta): Peca {
  const lados = ladosDe(contorno, 0)
  const raio = raioDe(contorno)
  const [fx, fy] = [(Math.cos(t.para) * t.some) / (2 * raio), (Math.sin(t.para) * t.some) / (2 * raio)]
  const [r, g, b] = t.cor
  const ruga = t.ruga ?? 0
  // Até onde a beira pode chegar, para fora e para dentro do lado reto.
  const borda = (MACIO + ruga) / 2
  const caixa = raio + borda
  // Cada caco lê a tabela num canto dela, sempre do lado positivo.
  const [bx, by] = [LADO + x * 731, LADO + y * 731]
  const pintar: Peca['pintar'] = ({ tela }, ox, oy) => {
    const beira = (tabelaDaBeira ??= tabelaDeRuido(18, 18, 6121))
    const y1 = ultimoTexel(caixa, oy)
    for (let py = primeiroTexel(-caixa, oy); py <= y1; py += 1) {
      const dy = oy + py * TEXEL
      // De onde até onde a linha passa pelo caco, e o trecho do meio, longe das beiras, que é só cor.
      let [de, ate, meio0, meio1] = [-caixa, caixa, -caixa, caixa]
      for (const [nx, ny, longe] of lados) {
        const resta = longe - ny * dy
        if (nx > 1e-6) {
          ate = Math.min(ate, (resta + borda) / nx)
          meio1 = Math.min(meio1, (resta - borda) / nx)
        } else if (nx < -1e-6) {
          de = Math.max(de, (resta + borda) / nx)
          meio0 = Math.max(meio0, (resta - borda) / nx)
        } else if (resta < borda) {
          meio1 = -Infinity
          if (resta < -borda) ate = -Infinity
        }
      }
      const x1 = ultimoTexel(ate, ox)
      for (let px = primeiroTexel(de, ox); px <= x1; px += 1) {
        const dx = ox + px * TEXEL
        let cobre = t.alfa * limitar(1 - t.some / 2 - fx * dx - fy * dy, 0, 1)
        if (dx < meio0 || dx > meio1) {
          let s = -Infinity
          for (let k = 0; k < lados.length; k += 1) s = Math.max(s, lados[k][0] * dx + lados[k][1] * dy - lados[k][2])
          if (ruga > 0) s += daTabela(beira, bx + dx * POR_CASA, by + dy * POR_CASA) * ruga
          cobre *= limitar(0.5 - s / MACIO, 0, 1)
        }
        if (cobre > 0) puxar(tela, (py * BLOCO + px) * 3, r, g, b, cobre)
      }
    }
  }
  return { x, y, w: caixa, h: caixa, pintar }
}

/** Um borrão deitado, sem canto nenhum: firme de um lado, ele se desfaz ao longo do próprio rumo, que é o `para` da tinta. */
export function borrao(x: number, y: number, comprido: number, fino: number, t: Tinta): Peca {
  const [co, si] = [Math.cos(t.para) / comprido, Math.sin(t.para) / comprido]
  const [ce, se] = [Math.cos(t.para) / fino, Math.sin(t.para) / fino]
  const [xx, xy, yy] = [co * co + se * se, 2 * (co * si - ce * se), si * si + ce * ce]
  const [w, h] = [Math.hypot(comprido * comprido * co, fino * fino * se), Math.hypot(comprido * comprido * si, fino * fino * ce)]
  const [r, g, b] = t.cor
  const ruga = t.ruga ?? 0
  const [bx, by] = [LADO + x * 731, LADO + y * 731]
  const pintar: Peca['pintar'] = ({ tela }, ox, oy) => {
    const beira = (tabelaDaBeira ??= tabelaDeRuido(18, 18, 6121))
    const y1 = ultimoTexel(h, oy)
    for (let py = primeiroTexel(-h, oy); py <= y1; py += 1) {
      const dy = oy + py * TEXEL
      // Onde a linha corta a elipse: a caixa em volta de uma elipse de viés tem o dobro dela.
      const corte = (xy * dy) ** 2 - 4 * xx * (yy * dy * dy - 1)
      if (corte <= 0) continue
      const x1 = ultimoTexel((-xy * dy + Math.sqrt(corte)) / (2 * xx), ox)
      for (let px = primeiroTexel((-xy * dy - Math.sqrt(corte)) / (2 * xx), ox); px <= x1; px += 1) {
        const dx = ox + px * TEXEL
        const dentro = 1 - xx * dx * dx - xy * dx * dy - yy * dy * dy
        const cheio = limitar((dentro + daTabela(beira, bx + dx * POR_CASA, by + dy * POR_CASA) * ruga) * 1.5, 0, 1)
        puxar(tela, (py * BLOCO + px) * 3, r, g, b, macio(cheio) * t.alfa * (1 - (t.some * (dx * co + dy * si + 1)) / 2))
      }
    }
  }
  return { x, y, w, h, pintar }
}

/** A sombra curta de um caco que tem grossura. Vai toda antes dos cacos: assim ela só aparece na beira da mancha. */
export function sombraDoCaco(x: number, y: number, contorno: readonly Ponto[], cor: Rgb, forca: number, altura: number): Peca {
  const macioDela = MACIO + altura * 0.9
  const [r, g, b] = cor
  return porPlaca({ x: x - LUZ_X * altura, y: y - LUZ_Y * altura, raio: raioDe(contorno), lados: ladosDe(contorno, 0) }, macioDela / 2, 0, (tela, q, _dx, _dy, s1) => {
    const cai = limitar(0.5 - s1 / macioDela, 0, 1) * forca
    if (cai > 0) puxar(tela, q * 3, r, g, b, cai)
  })
}
