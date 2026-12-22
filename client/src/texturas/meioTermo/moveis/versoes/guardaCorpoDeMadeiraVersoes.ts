/**
 * As versões do GUARDA-CORPO DE MADEIRA (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"). A 1ª, o
 * lance reto, é `montarGuardaCorpoDeMadeira`; aqui ficam as outras três:
 *
 * - CANTO: a quina da varanda, dois lances em L. Na pegada de fábrica cada braço tem meia pegada e o de baixo passa dela,
 *   como no guarda-corpo de aço; esticada, a peça enche a pegada, e é assim que se fecha um mezanino;
 * - QUEBRADO: a ripa de fora soltou de um postinho e atravessou a de dentro, faltam balaústres e um está no chão;
 * - DE NAVIO: a amurada do convés. O cabeço é redondo, torneado, com a corda dando volta num deles.
 */
import type { VersoesDesenhadas } from '.'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { aoComprido, ESCURO_DA_CERCA, passoDaSombra, porCorda, porViga, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { barra, cadeia, elipse, type Ponto } from '../formas'
import { ALTURA_DO_CORRIMAO, CLARO_DA_RIPA, FORA, lancesDe, pontasDaGrade, porBalaustres, porGrade, porPostinho, porRipa, POSTINHO, RIPA, sombraDoVao } from '../guardaCorpoDeMadeira'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../motor'

// ---------- canto em L ----------

/** Acima desta altura (casas) a pegada já tem lugar para o L: ele a enche. */
const PEGADA_ALTA = 0.6

const canto: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const m = (POSTINHO * c.g) / 2 + 0.6
  const alta = c.h > PEGADA_ALTA * c.g
  const quina: Ponto = alta ? [c.hw - m, -c.hh + m] : [0, 0]
  const desce = alta ? c.h - 2 * m : c.hw - m
  porGrade(c, cena, tonsDaCerca(c.m.madeira), [[-c.hw + m, quina[1]], quina, [quina[0], quina[1] + desce]])
}

// ---------- quebrado ----------

/** Um balaústre solto no chão, do comprimento que ele tem em pé visto de cima: um pauzinho. */
function porBalaustreCaido(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, [x, y]: Ponto, rumo: number): void {
  const [dx, dy] = [Math.cos(rumo) * 6.5, Math.sin(rumo) * 3]
  const forma = barra(x - dx, y - dy, x + dx, y + dy, 2.6)
  cena.sombras.push(contato(forma, 0.3), { forma, z: 2.6 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.escada[2] }, { bisel: 0.9, contorno: 0.26, tom: 0.94, semente: 12 }))
}

const quebrado = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const lances = lancesDe(c, ...pontasDaGrade(c))
  const q = Math.floor(lances.length / 2)
  const larg = RIPA * c.g
  const z = ALTURA_DO_CORRIMAO * c.g
  lances.forEach((lance, i) => {
    sombraDoVao(cena, c, lance)
    if (i !== q) {
      porBalaustres(c, cena, tons, lance, 31 + i * 40)
      porRipa(c, cena, tons, lance, -1, 3 + i * 5)
      porRipa(c, cena, tons, lance, 1, 4 + i * 5)
      return
    }
    const [x0, x1] = [lance.de[0], lance.ate[0]]
    const vao = x1 - x0
    porBalaustres(c, cena, tons, lance, 31 + i * 40, { faltam: [2, 3, 4] })
    porRipa(c, cena, tons, lance, 1, 4 + i * 5)
    const y = -FORA * c.g
    // O toco que ficou preso no postinho de cá e a ripa que soltou: segura só do lado de lá, ela atravessou a de dentro.
    const toco: Ponto = [x0 + vao * 0.3, y - 0.4]
    const solta: Ponto = [x0 + vao * 0.3, c.hh - larg / 2 - 0.5]
    porViga(c, cena, tons, { de: [x0, y], ate: toco, larg, z, noAr: true, sem: 6, claro: CLARO_DA_RIPA, partida: [false, true] })
    porBalaustreCaido(c, cena, tons, [x0 + vao * 0.46, -3.2], 0.5)
    porViga(c, cena, tons, { de: solta, ate: [x1, y], larg, z: z * 0.6, noAr: true, sem: 9, claro: CLARO_DA_RIPA, partida: [true, false], projeta: { dist: 1.8, forca: 0.46, suave: 0.9 } })
  })
  const postinhos = [lances[0].de, ...lances.map((l) => l.ate)]
  postinhos.forEach((p, i) => porPostinho(c, cena, tons, p, i === q ? -0.13 : 0.03 * (i % 2 === 0 ? 1 : -1), 61 + i * 7))
})

// ---------- de navio ----------

/** O cabeço: o raio (px) e a altura (casas); a corda dá `VOLTAS` em volta do do meio, cada uma do seu raio (px). */
const CABECO = { r: 6.6, alto: 0.85 } as const
const VOLTAS = [7.7, 5.9] as const

/** O cabeço torneado: a saia, o sulco e a cabeça chata, com a volta do torno. */
function porCabeco(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, [x, y]: Ponto, sem: number): void {
  const { r } = CABECO
  const base = elipse(x, y, r, r)
  const mat = (k: number): MaterialDaPeca => ({ classe: 'liso', rgb: tons.escada[k] })
  cena.sombras.push(contato(base, 0.34), { forma: base, z: CABECO.alto * c.g })
  cena.partes.push(c.peca(base, mat(1), { bisel: 1.8, contorno: 0.26, tom: 1, semente: sem, projeta: { dist: 1.8, forca: 0.44, suave: 0.9 } }))
  cena.partes.push(c.peca(elipse(x, y, r * 0.74, r * 0.74), mat(1), { bisel: 0.4, contorno: 0, tom: 0.82, semente: sem }))
  cena.partes.push(
    c.peca(elipse(x, y, r * 0.62, r * 0.62), mat(2), {
      bisel: 1.5,
      contorno: 0.2,
      tom: 0.94,
      semente: sem,
      projeta: { dist: 0.8, forca: 0.34, suave: 0.6 },
      textura: (_u, _v, px, py, _p, s) => { s[3] += 0.07 * Math.sin(Math.hypot(px - x, py - y) * 3.4) + 0.12 * ruido(px * 0.5 + sem, py * 0.14) },
    }),
  )
}

const deNavio = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const lances = lancesDe(c, ...pontasDaGrade(c))
  lances.forEach((lance, i) => {
    sombraDoVao(cena, c, lance)
    porBalaustres(c, cena, tons, lance, 31 + i * 40, { torneados: true })
    porRipa(c, cena, tons, lance, -1, 3 + i * 5)
    porRipa(c, cena, tons, lance, 1, 4 + i * 5)
  })
  const cabecos = [lances[0].de, ...lances.map((l) => l.ate)]
  const [x, y] = cabecos[Math.floor(cabecos.length / 2)]
  // A ponta da corda corre pela ripa e cai por fora; as voltas vão por cima do pé dela.
  const daPonta = Array.from({ length: 12 }, (_, i): Ponto => [x + 5 + i * 2.5, y + 4.4 + 1.4 * Math.sin(i * 0.62) + 0.016 * i * i])
  const [ox, oy] = passoDaSombra(c, 0.5 * c.g)
  cena.sombras.push({ forma: cadeia(daPonta.map(([px, py]): Ponto => [px + ox, py + oy]), 1.1), z: 0, forca: 0.22, suave: 1.6 })
  porCorda(c, cena, daPonta, 1.15, 0, 0)
  cabecos.forEach((p, i) => porCabeco(c, cena, tons, p, 71 + i))
  // Cada volta sai em duas metades: inteira, ela era a maior peça do cabeço, e a 3/4 pintava a face dele de corda.
  VOLTAS.forEach((r, i) => {
    for (const lado of [-1, 1]) porCorda(c, cena, Array.from({ length: 12 }, (_, k): Ponto => [x + Math.cos((k / 11) * Math.PI) * (r - 1.1), y + lado * Math.sin((k / 11) * Math.PI) * (r - 1.1)]), 1.1, 0, 1 + i)
  })
})

export const versoesDoGuardaCorpoDeMadeira: VersoesDesenhadas = { canto, quebrado, deNavio }
