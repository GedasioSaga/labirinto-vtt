/**
 * OSSO GIGANTE AVULSO visto de cima (22/12/2026, família "Crânios e ossos gigantes" do item 16 do goal): o osso comprido de
 * um colosso, de 6 casas, grande o bastante para virar ponte sobre o vão ou muro no deserto.
 *
 * Como lê a 25% de zoom: o osso de desenho animado, que todo mundo conhece: o cabo e dois calombos em cada ponta. O tamanho
 * vem do que só um osso enorme tem: as rachas que dão a volta no cabo, a lasca que mostra o tutano, os poros da cabeça do
 * osso e as pedrinhas no pé.
 *
 * O osso ESTICA no comprimento da pegada: o cabo cresce e as duas cabeças ficam do mesmo tamanho. Quem desenha a vértebra, a
 * coluna, a costela e a caixa de costelas é `versoes/ossoGiganteVersoes.ts`. A ossada inteira de um bicho é outra peça
 * (`ossadaGigante`).
 */
import { hash, rgb, type Rgb } from '../../ruido'
import { poligono, type Ponto } from './formas'
import type { Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { porPedrisco, tonsDaRuina } from './apoioDaRuinaDePedra'
import {
  alisar,
  calombo,
  cano,
  cavar,
  crista,
  emendar,
  escadaDoOsso,
  esculpir,
  MANCHA_DO_OSSO,
  PISO_DO_OSSO_GRANDE,
  porEscultura,
  rachaFunda,
  type Escada,
  type Pintura,
} from './apoioDosOssosGigantes'
import { materialDaPeca } from './contexto'

/** A altura da pegada em que ele é desenhado (px): 1,8 casa. O comprimento é o da pegada. */
const ALTO_DA_PEGADA_DO_OSSO = 100.8
/** O vão do osso, um tom mais quente que o da caveira: o tutano seco. */
export const TUTANO: Rgb = rgb('#4b3f3a')

/** Desenha na altura de partida e leva ao tamanho da pegada; `meio` = a metade do comprimento que ela tem (px). */
export const noComprimento = (desenhar: (c: ContextoDoMovel, cena: Cena, meio: number) => void): MontarMovel => (c, cena) => {
  const comprido = (c.w * ALTO_DA_PEGADA_DO_OSSO) / c.h
  noTamanho(c, cena, [comprido, ALTO_DA_PEGADA_DO_OSSO], (alvo) => {
    alvo.corDoPiso = PISO_DO_OSSO_GRANDE
    desenhar(c, alvo, comprido / 2)
  })
}

/** A pintura do osso velho, com a terra que o manchou. */
export function pinturaDoOsso(c: ContextoDoMovel, sem: number, quanto = 0.3): Pintura {
  return { escada: escadaDoOsso(c.m.osso), sem, mancha: { cor: MANCHA_DO_OSSO, quanto } }
}

/** As lascas de pedra do chão em volta: ardósia, para não se confundir com lasca de osso. */
export function pedrasEmVolta(c: ContextoDoMovel, cena: Cena, ninhos: readonly (readonly [number, number, number, number])[], sem: number): void {
  porPedrisco(c, cena, ninhos, tonsDaRuina(materialDaPeca('granito')), sem)
}

/** Os poros da cabeça do osso: pintas miúdas em volta de cada (x, y, raio). */
export function poros(onde: readonly (readonly [number, number, number])[], escada: Escada, sem: number): Risco {
  const PASSO = 5.2
  return (px, py, s, escala) => {
    let perto = 0
    for (const [x, y, r] of onde) perto = Math.max(perto, 1 - ((px - x) * (px - x) + (py - y) * (py - y)) / (r * r))
    if (perto <= 0) return
    const [i, j] = [Math.floor(px / PASSO), Math.floor(py / PASSO)]
    if (hash(i, j, sem) > 0.12 + 0.42 * perto) return
    const [cx, cy] = [(i + 0.28 + 0.44 * hash(i, j, sem + 1)) * PASSO, (j + 0.28 + 0.44 * hash(i, j, sem + 2)) * PASSO]
    tingir(s, escada[1], 0.62 * traco(Math.hypot((px - cx) * 0.7, py - cy), 0.4 + 0.55 * hash(i, j, sem + 3), escala))
  }
}

// ---------- o osso comprido ----------

/** A racha que dá a volta no cabo em `x`: acompanha o redondo dele, com a barriga para a direita. */
function voltaDoCabo(x: number, de: number, ate: number, sem: number): Ponto[] {
  const n = 6
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const y = de + ((ate - de) * i) / n
    return [x + 5 * (1 - (y / 22) ** 2) + (hash(i, sem, 6301) - 0.5) * 5.4, y]
  })
}

export const montarOssoGigante: MontarMovel = noComprimento((c, cena, meio) => {
  const luz = luzNaCoisa(c.giro, 0)
  const M = meio - 2
  // Do meio da cabeça ao fim do osso: o que não estica.
  const cabo = cano(alisar([[-M + 30, 2, 28, 0], [-M + 62, 0, 23.4, 0], [-M * 0.34, -3, 21.6, 0], [M * 0.3, -3, 21.6, 0], [M - 62, 1, 23.4, 0], [M - 30, 2, 28, 0]], 3), 0.84)
  const quina = crista(alisar([[-M + 44, -9, 5, 21], [-M * 0.4, -9.5, 4.4, 18.6], [M * 0.3, -10, 4.4, 18.6], [M - 48, -8, 5, 21]], 3), 0.5)
  const lasca = { forma: poligono([[M * 0.2, 1], [M * 0.2 + 9, -3], [M * 0.2 + 21, 0], [M * 0.2 + 34, -2], [M * 0.2 + 27, 7], [M * 0.2 + 14, 10], [M * 0.2 + 5, 7]]), parede: 2.8, fundo: 12, cor: TUTANO }
  const relevo = (x: number, y: number): number => {
    let z = emendar(cabo(x, y), quina(x, y), 2.5)
    if (x < -M + 70) z = emendar(emendar(z, calombo(x + M - 25, y + 22, 26, 25, 25, 0.5), 7), calombo(x + M - 28, y - 23, 28, 24.5, 24, 0.5), 6)
    if (x > M - 72) z = emendar(emendar(z, calombo(x - M + 29, y + 20, 29, 27, 26, 0.5), 7), calombo(x - M + 25, y - 25, 24.5, 22.5, 22.5, 0.5), 6)
    return cavar(z, x, y, [lasca])
  }
  pedrasEmVolta(c, cena, [[-M * 0.5, 33, 18, 6], [M * 0.42, 34, 15, 4], [M * 0.08, -31, 10, 3]], 21)
  const e = esculpir(relevo, [-M - 1, -49, M + 1, 49.5], luz)
  const pintura = pinturaDoOsso(c, 9)
  const { escada } = pintura
  const rachas: readonly (readonly [number, readonly Ponto[]])[] = [
    [1.15, voltaDoCabo(-M * 0.42, -22, 15, 1)],
    [0.8, voltaDoCabo(-M * 0.36, 4, 21, 2)],
    [1, voltaDoCabo(M * 0.44, 21, -9, 3)],
    [0.7, voltaDoCabo(M * 0.1, -22, -3, 4)],
    [0.9, [[-M * 0.42 + 5, -4], [-M * 0.28, -7], [-M * 0.18, -2], [-M * 0.06, -6], [M * 0.02, -3]]],
    [0.8, [[M * 0.2 + 34, -2], [M * 0.36, -5], [M * 0.44, -1]]],
    [0.8, [[-M + 8, -34], [-M + 20, -28], [-M + 26, -33], [-M + 38, -25]]],
    [0.7, [[M - 6, -30], [M - 17, -24], [M - 21, -30], [M - 33, -23]]],
  ]
  porEscultura(
    c,
    cena,
    e,
    luz,
    {
      ...pintura,
      vaos: [lasca],
      riscos: [poros([[-M + 20, -24, 22], [-M + 20, 24, 22], [M - 22, -22, 23], [M - 20, 26, 19]], escada, 31), ...rachas.map(([m, pontos]) => rachaFunda(pontos, luz, escada, m))],
    },
    26,
  )
})
