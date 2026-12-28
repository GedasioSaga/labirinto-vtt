/** As versões do QUADRO BRANCO (28/12/2026): a 1ª, escrito, é o desenho de `../quadroBranco.ts`. */
import { risco, escrita, type Risco } from '../apoioDosLivrosEPapeis'
import { AZUL_DA_CANETA, bolinha, comQuadroBranco, PRETO_DA_CANETA, quadro, seta, VERDE_DA_CANETA, VERMELHO_DA_CANETA } from '../quadroBranco'
import type { VersoesDesenhadas } from '.'

/** O que o apagador deixou: o mesmo risco, quase sumido. */
const apagado = (riscos: readonly Risco[]): readonly Risco[] => riscos.map((pintar): Risco => (px, py, s, escala) => {
  const antes = [s[0], s[1], s[2]]
  pintar(px, py, s, escala)
  for (let i = 0; i < 3; i += 1) s[i] = antes[i] + (s[i] - antes[i]) * 0.24
})

export const versoesDoQuadroBranco = {
  limpo: comQuadroBranco(() => []),
  // A planta do lugar do assalto: as paredes, a porta, o carro e o caminho de quem entrou.
  croqui: comQuadroBranco(({ x0, y0, x1, y1 }) => {
    const [px0, py0, px1, py1] = [x0 + 5, y0 + 1, 12, y1 - 5]
    const meio = (px0 + px1) / 2
    return [
      quadro(px0, py0, px1, py1, PRETO_DA_CANETA),
      risco([[meio - 2, py0], [meio - 2, py0 + 9]], 0.42, PRETO_DA_CANETA, 0.8),
      risco([[px0, py0 + 14], [px0 + 9, py0 + 14]], 0.42, PRETO_DA_CANETA, 0.8),
      risco([[meio + 3, py1 + 1.6], [meio + 9, py1 - 3.4]], 0.42, PRETO_DA_CANETA, 0.8),
      ...seta([meio + 6, y1 + 0.4], [meio + 4, py0 + 15], VERMELHO_DA_CANETA),
      ...seta([meio + 3, py0 + 13], [px0 + 7, py0 + 6], VERMELHO_DA_CANETA),
      risco([[px0 + 3, py0 + 3.4], [px0 + 6.4, py0 + 6.8]], 0.5, VERMELHO_DA_CANETA, 0.85),
      risco([[px0 + 6.4, py0 + 3.4], [px0 + 3, py0 + 6.8]], 0.5, VERMELHO_DA_CANETA, 0.85),
      bolinha(meio + 9, py0 + 5, 3, 2.4, AZUL_DA_CANETA),
      quadro(x1 - 20, y1 - 9, x1 - 9, y1 - 4, AZUL_DA_CANETA),
      ...seta([x1 - 21, y1 - 6], [px1 + 2, y1 - 6], AZUL_DA_CANETA),
      escrita({ x0: x1 - 20, x1: x1 - 1, y0: y0 + 2, linhas: 5, passo: 3.1, m: 0.42, cor: VERDE_DA_CANETA, sem: 21, aMao: true }),
    ]
  }),
  malApagado: comQuadroBranco(({ x0, y0, x1, y1 }) => {
    const meio = (y0 + y1) / 2
    return [
      ...apagado([
        quadro(x0 + 3, meio - 6, x0 + 20, meio + 4, AZUL_DA_CANETA),
        ...seta([x0 + 21, meio], [2, meio - 3], VERMELHO_DA_CANETA),
        bolinha(9, meio - 4, 7, 4.4, PRETO_DA_CANETA),
        escrita({ x0: x0 + 6, x1: x0 + 18, y0: meio - 3, linhas: 3, passo: 2.8, m: 0.46, cor: AZUL_DA_CANETA, sem: 31, aMao: true }),
        escrita({ x0: x1 - 18, x1, y0: y0 + 2, linhas: 6, passo: 3.1, m: 0.46, cor: PRETO_DA_CANETA, sem: 33, aMao: true }),
      ]),
      // O canto que o apagador não alcançou.
      escrita({ x0: x1 - 14, x1, y0: y1 - 5, linhas: 2, passo: 3, m: 0.42, cor: VERMELHO_DA_CANETA, sem: 35, aMao: true }),
    ]
  }, 0.09),
} as const satisfies VersoesDesenhadas
