/**
 * As versões do TOLDO DE CORES (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o que muda de uma para a
 * outra é a SILHUETA, porque é ela que se vê de longe. O liso é um quadrilátero deitado para o lado, costurado de três
 * panos; o de três pontas é uma vela com a barra da segunda cor; o losango tem listras largas e finas na diagonal; o
 * rasgado perdeu a metade de baixo, que pende em tiras; o remendado é uma lona crua de seis pontas com retalhos.
 */
import type { VersoesDesenhadas } from '.'
import { hash, misturar, type Rgb } from '../../../ruido'
import { capsula, type Ponto } from '../formas'
import { liso } from '../apoioDosLivrosEPapeis'
import { desfiado } from '../apoioDosFardosSacosEVasos'
import { porNoLugar } from '../apoioDosCaixotes'
import { curva } from '../apoioDaPolvoraCaixaEMochila'
import type { MontarMovel } from '../contexto'
import { amarrar, corDoPano, listrasQuaseIguais, porToldo } from '../toldoDeCores'
import { contornoDoPano, noVao, porPano, porPoste, type Lado } from '../apoioDoPanoNoAr'

const COURO_VELHO: Rgb = [0x6e, 0x54, 0x40]
/** O retalho cor de areia da lona remendada, e o quanto o reforço da ponta escurece a cor do pano. */
const AREIA: Rgb = [0xb8, 0x9a, 0x6c]
const escurecido = (cor: Rgb, k: number): Rgb => misturar(cor, [0x46, 0x3a, 0x34], k)

const semListra: MontarMovel = (c, cena) => {
  const pano = corDoPano(c.m.pano)
  porToldo(c, cena, {
    postes: [
      { em: [-0.92, -0.5], entra: 7 },
      { em: [0.5, -0.89], entra: 6.5 },
      { em: [0.92, 0.52], entra: 7 },
      { em: [-0.52, 0.89], entra: 6.5 },
    ],
    dobras: [
      { por: [[-0.56, -0.3], [-0.12, -0.04], [0.2, 0.16], [0.62, 0.32]], funda: 6.4, larga: 5.4 },
      { por: [[0.38, -0.6], [0.2, -0.24], [0.2, 0.1]], funda: 3.4, larga: 3.8 },
    ],
    peso: 0.02,
    sem: 640,
    reforco: escurecido(corDoPano(c.m.listra), 0.2),
    cara: ({ em }) => ({
      cor: pano,
      emendas: [curva([em(-0.34, -0.62), em(-0.27, -0.2), em(-0.3, 0.3), em(-0.24, 0.8)], 4), curva([em(0.24, -0.78), em(0.3, -0.3), em(0.27, 0.2), em(0.36, 0.7)], 4)],
    }),
  })
}

const triangulo: MontarMovel = (c, cena) => {
  const pano = corDoPano(c.m.pano)
  porToldo(c, cena, {
    postes: [
      { em: [-0.92, -0.58], entra: 7.5 },
      { em: [0.92, -0.89], entra: 5.4 },
      { em: [0.16, 0.89], entra: 5.8 },
    ],
    dobras: [{ por: [[-0.6, -0.4], [-0.16, -0.24], [0.12, 0.06], [0.2, 0.56]], funda: 3.4, larga: 4.6 }],
    // As faixas correm de lado a lado e vão estreitando até o bico.
    listras: { de: 0, ate: 2, naPonta: true, trocas: [0.17, 0.33, 0.5, 0.66] },
    peso: 0.02,
    sem: 670,
    reforco: escurecido(pano, 0.34),
    cara: () => ({ cor: pano, listra: corDoPano(c.m.listra) }),
  })
}

const losango: MontarMovel = (c, cena) => {
  const pano = corDoPano(c.m.pano)
  porToldo(c, cena, {
    postes: [
      { em: [0.12, -0.89], entra: 4.4 },
      { em: [0.92, -0.06], entra: 5 },
      { em: [-0.16, 0.89], entra: 4.6 },
      { em: [-0.92, 0.12], entra: 5.2 },
    ],
    dobras: [{ por: [[-0.66, 0.08], [-0.24, -0.08], [0.16, 0.1], [0.62, -0.04]], funda: 3, larga: 4.6 }],
    // Uma larga e uma fina, uma larga e uma fina.
    listras: { de: 3, ate: 1, trocas: [0.14, 0.2, 0.34, 0.4, 0.55, 0.61, 0.76, 0.82] },
    peso: 0.022,
    sem: 700,
    reforco: escurecido(pano, 0.34),
    cara: () => ({ cor: pano, listra: corDoPano(c.m.listra) }),
  })
}

/** As tiras da metade de baixo, da direita para a esquerda: onde cada uma acaba e até onde sobe o rasgo que vem depois dela (frações da meia pegada). */
const TIRAS: readonly { readonly acaba: readonly Ponto[]; readonly rasgo?: Ponto }[] = [
  { acaba: [[0.52, 0.56], [0.47, 0.44]], rasgo: [0.43, -0.2] },
  { acaba: [[0.44, 0.86], [0.35, 0.74], [0.27, 0.9]], rasgo: [0.2, 0.1] },
  { acaba: [[0.05, 0.4], [-0.01, 0.52], [-0.08, 0.34]], rasgo: [-0.03, -0.32] },
  { acaba: [[-0.2, 0.93], [-0.29, 0.78], [-0.36, 0.86]], rasgo: [-0.22, 0.14] },
  { acaba: [[-0.36, 0.22], [-0.42, 0.3], [-0.47, 0.18]], rasgo: [-0.44, -0.12] },
  { acaba: [[-0.66, 0.7], [-0.74, 0.55], [-0.84, 0.6]] },
]

/** Beira rasgada não é reta: cada trecho ganha dentes miúdos, onde os fios arrebentaram. */
function esfiapada(pontos: readonly Ponto[], sem: number): Ponto[] {
  return pontos.slice(1).flatMap(([bx, by], i) => {
    const [ax, ay] = pontos[i]
    const l = Math.hypot(bx - ax, by - ay) || 1
    const n = Math.max(1, Math.round(l / 4.5))
    return Array.from({ length: n }, (_, j): Ponto => {
      const fora = j === 0 ? 0 : (hash(i * 30 + j, sem, 1056) - 0.5) * 2.4
      return [ax + ((bx - ax) * j) / n - ((by - ay) / l) * fora, ay + ((by - ay) * j) / n + ((bx - ax) / l) * fora]
    })
  })
}

const rasgado: MontarMovel = (c, cena) => {
  const [pano, cru] = [corDoPano(c.m.pano), corDoPano(c.m.listra)]
  noVao(c, cena, (partida, { em }) => {
    const postes = [em(-0.9, -0.885), em(0.9, -0.84), em(0.92, 0.8)]
    const [bicoA, bicoB, bicoC] = [em(-0.785, -0.7), em(0.775, -0.65), em(0.79, 0.62)]
    const solto = em(-0.86, 0.88)
    const lados: Lado[] = [
      { de: bicoA, ate: bicoB, entra: 7.5, baixa: 4 },
      { de: bicoB, ate: bicoC, entra: 6, baixa: 3 },
    ]
    // Os dois lados presos, a tira que ainda chega ao poste de baixo e, dela para a esquerda, os rasgos.
    const rasgada = esfiapada([bicoC, em(0.68, 0.38), em(0.6, 0.02), em(0.55, 0.16), ...TIRAS.flatMap(({ acaba, rasgo }) => [...acaba, ...(rasgo === undefined ? [] : [rasgo])]).map(([x, y]) => em(x, y)), em(-0.74, 0.1)], 731)
    const beiraPresa = lados.flatMap(({ de: [ax, ay], ate: [bx, by], entra }) =>
      Array.from({ length: 10 }, (_, j): Ponto => {
        const t = j / 10
        const [l, fora] = [Math.hypot(bx - ax, by - ay), entra * (1 - Math.abs(2 * t - 1) ** 2.5)]
        return [ax + (bx - ax) * t - ((by - ay) / l) * fora, ay + (by - ay) * t + ((bx - ax) / l) * fora]
      }),
    )
    const beira = contornoDoPano([...beiraPresa, ...rasgada, em(-0.74, 0.1), em(-0.72, -0.3)])
    const deCima = { de: bicoA, ate: bicoB }
    porPano(
      c,
      partida,
      {
        beira,
        lados,
        pontas: [bicoA, bicoB, bicoC],
        dobras: [
          { pontos: curva([em(-0.6, -0.5), em(-0.3, -0.36), em(0.1, -0.4), em(0.5, -0.3)], 4), funda: 2.4, larga: 4 },
          // A tira pende enrolada: um vinco ao comprido em cada uma das três maiores.
          { pontos: [em(0.31, -0.04), em(0.34, 0.4), em(0.38, 0.8)], funda: 3, larga: 2.4 },
          { pontos: [em(-0.13, -0.06), em(-0.2, 0.4), em(-0.28, 0.84)], funda: 3, larga: 2.2 },
          { pontos: [em(-0.58, -0.2), em(-0.62, 0.2), em(-0.74, 0.6)], funda: 2.8, larga: 2.2 },
          { pontos: [em(0.07, -0.2), em(0.0, 0.44)], funda: 2.2, larga: 1.8 },
        ],
        listras: { de: { de: em(-0.72, 0.9), ate: deCima.de, entra: 0, baixa: 0 }, ate: { ...lados[1], entra: 2 }, trocas: listrasQuaseIguais(8, [0.05, -0.08, 0.06, -0.04]) },
        peso: 0.02,
        sem: 730,
      },
      { cor: pano, listra: cru },
    )
    const por = porNoLugar(c, partida, { x: 0, y: 0, ang: 0 })
    // Os fios da beira rasgada, na ponta de cada tira.
    TIRAS.forEach(({ acaba }, i) => {
      const [x, y] = em(...acaba[acaba.length - 1])
      desfiado(por, x, y - 1, Math.PI / 2 + (i % 2 === 0 ? 0.25 : -0.2), 3.6, i % 2 === 0 ? cru : pano)
    })
    amarrar(c, partida, postes, [bicoA, bicoB, bicoC], beira, escurecido(pano, 0.34), 760)
    // O poste que ficou sem pano: sobrou o trapo do canto, amarrado nele.
    const [sx, sy] = solto
    const trapo = contornoDoPano([[sx + 1, sy - 3.4], [sx + 7, sy - 8.6], [sx + 9.4, sy - 6.2], [sx + 12.6, sy - 6.6], [sx + 10, sy - 2.6], [sx + 3, sy + 0.8]])
    partida.sombras.push({ forma: trapo, z: 48, solta: true, forca: 0.24 })
    por(trapo, liso(pano), { tabua: 0, bisel: 1.6, contorno: 0.2, semente: 771, tom: 0.92 })
    por(capsula(sx + 1.4, sy - 1, sx + 5, sy - 3.2, 0.9), liso(COURO_VELHO), { bisel: 0.7, contorno: 0.2, semente: 772 })
    porPoste(c, partida, solto, c.m.madeira, 773)
  })
}

const remendada: MontarMovel = (c, cena) => {
  // A lona crua é a segunda cor; a cor do toldo vira o retalho grande.
  const lona = misturar(corDoPano(c.m.listra), [0xc0, 0xae, 0x8a], 0.36)
  const pano = corDoPano(c.m.pano)
  porToldo(c, cena, {
    postes: [
      { em: [-0.5, -0.89], entra: 5 },
      { em: [0.44, -0.88], entra: 5.5 },
      { em: [0.92, 0.06], entra: 5.5 },
      { em: [0.46, 0.89], entra: 5 },
      { em: [-0.42, 0.9], entra: 5.5 },
      { em: [-0.92, -0.06], entra: 5.5 },
    ],
    dobras: [
      { por: [[-0.6, -0.12], [-0.24, 0.08], [0.1, 0.02], [0.5, 0.22]], funda: 2.4, larga: 4.6 },
      { por: [[0.34, -0.6], [0.16, -0.3], [0.1, 0.02]], funda: 1.5, larga: 3.4 },
    ],
    peso: 0.02,
    sem: 790,
    reforco: COURO_VELHO,
    cara: ({ em }) => ({
      cor: lona,
      emendas: [curva([em(-0.7, 0.34), em(-0.2, 0.3), em(0.3, 0.38), em(0.66, 0.46)], 4), curva([em(-0.08, -0.8), em(-0.02, -0.3), em(-0.1, 0.3)], 4)],
      remendos: [
        { pontos: [em(0.2, -0.42), em(0.56, -0.5), em(0.63, -0.02), em(0.28, 0.06)], cor: pano, sem: 3 },
        { pontos: [em(-0.6, -0.36), em(-0.28, -0.5), em(-0.2, -0.16), em(-0.48, -0.02)], cor: AREIA, sem: 5 },
        { pontos: [em(-0.02, 0.5), em(0.2, 0.44), em(0.27, 0.68), em(0.02, 0.76)], cor: escurecido(AREIA, 0.2), sem: 7 },
      ],
    }),
  })
}

export const versoesDoToldoDeCores: VersoesDesenhadas = { liso: semListra, triangulo, losango, rasgado, remendado: remendada }
