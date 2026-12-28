/**
 * MARCADOR DE PROVA visto de cima (lote M7 da Cidade viva, 28/12/2026): a plaquinha amarela dobrada em tenda que o perito põe
 * ao lado de cada pista. De cima vê-se a aba da frente inteira, com o número, e uma tira da aba de trás; entre as duas, a dobra
 * clara. A de verdade tem 7,5 cm de lado; aqui, 0,4 casa, para o número ser lido na mesa (50 px por casa).
 *
 * O NÚMERO é o desenho: preto, grosso e sozinho na aba. Na beira de baixo, a régua de quadradinhos, que só aparece de perto. Cada
 * número de 1 a 20 é uma versão da peça (`versoes/marcadorDeProvaVersoes.ts`); a 1ª, daqui, é o 1. Sem material no painel.
 */
import { AMARELO_DA_PERICIA, ESCURO_NEUTRO, pousada, PRETO_FOSCO } from './apoioDaPericia'
import { liso, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, uniao, type Forma, type Ponto } from './formas'

const PEGADA: Ponto = [0.4 * G, 0.4 * G]
const ALTURA = 0.12 * G

type Traco = readonly Ponto[]
const aro = (cx: number, cy: number, rx: number, ry: number): Traco => Array.from({ length: 15 }, (_, i): Ponto => [cx + Math.cos((i / 14) * Math.PI * 2) * rx, cy + Math.sin((i / 14) * Math.PI * 2) * ry])
const SEIS: Traco = [[0.84, 0.04], [0.46, 0.12], [0.14, 0.4], [0.04, 0.68], [0.2, 0.92], [0.5, 1], [0.82, 0.92], [0.97, 0.7], [0.8, 0.49], [0.5, 0.43], [0.16, 0.56]]
/** Cada algarismo numa caixa de 1 por 1: os traços da caneta. */
const ALGARISMOS: readonly (readonly Traco[])[] = [
  [aro(0.5, 0.5, 0.46, 0.5)],
  [[[0.16, 0.24], [0.6, 0], [0.6, 1]]],
  [[[0.04, 0.26], [0.16, 0.08], [0.5, 0], [0.84, 0.09], [0.95, 0.3], [0.8, 0.52], [0.06, 1], [1, 1]]],
  [[[0.06, 0.1], [0.5, 0], [0.88, 0.12], [0.92, 0.3], [0.74, 0.45], [0.42, 0.47], [0.8, 0.53], [0.98, 0.73], [0.84, 0.92], [0.48, 1], [0.03, 0.9]]],
  [[[0.74, 1], [0.74, 0], [0, 0.7], [1, 0.7]]],
  [[[0.92, 0], [0.18, 0], [0.1, 0.46], [0.5, 0.38], [0.88, 0.5], [0.97, 0.72], [0.8, 0.93], [0.44, 1], [0.03, 0.9]]],
  [SEIS],
  [[[0, 0], [1, 0], [0.36, 1]]],
  [aro(0.5, 0.24, 0.38, 0.24), aro(0.5, 0.74, 0.47, 0.26)],
  [SEIS.map(([x, y]): Ponto => [1 - x, 1 - y])],
]

/** A caixa de cada algarismo (px), a metade da grossura do traço e o vão entre dois. */
const ALGARISMO = { largura: 5.6, altura: 8.6, raio: 1.02, topo: -2.9 } as const
const EM_DUPLA = { largura: 4.7, vao: 3.5 } as const

/** O número no meio da aba. */
function formaDoNumero(n: number): Forma {
  const digitos = [...String(n)].map(Number)
  const largura = digitos.length === 1 ? ALGARISMO.largura : EM_DUPLA.largura
  const passo = largura + EM_DUPLA.vao
  const comeco = -(digitos.length * largura + (digitos.length - 1) * EM_DUPLA.vao) / 2
  return digitos
    .flatMap((d, i) => (ALGARISMOS[d] ?? []).map((traco) => cadeia(traco.map(([x, y]): Ponto => [comeco + i * passo + x * largura, ALGARISMO.topo + y * ALGARISMO.altura]), ALGARISMO.raio)))
    .reduce(uniao)
}

export function montarMarcador(n: number): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    noTamanho(c, cena, PEGADA, (daqui) => {
      const frente = caixa(-9.6, -4.9, 9.6, 9.2, 1.3)
      const tras = caixa(-9.2, -9.4, 9.2, -4.4, 1.1)
      pousada(daqui, uniao(frente, tras), ALTURA)
      daqui.partes.push(
        c.peca(tras, liso(AMARELO_DA_PERICIA), { tabua: 0, bisel: 0.8, contorno: 0.26, tom: 1.04, semente: 1 }),
        c.peca(frente, liso(AMARELO_DA_PERICIA), {
          tabua: 0,
          bisel: 0.8,
          contorno: 0.26,
          semente: 2,
          textura: (_u, _v, x, y, _p, s) => {
            // A aba desce para a frente: mais escura embaixo. E a régua de quadradinhos na beira.
            s[3] -= ((y + 4.9) / 14) * 0.07
            if (y > 7.15 && y < 8.35 && Math.abs(x) < 8.4 && Math.floor((x + 8.4) / 1.4) % 2 === 0) tingir(s, PRETO_FOSCO, 0.85)
          },
        }),
        c.peca(capsula(-9, -4.7, 9, -4.7, 0.5), liso(AMARELO_DA_PERICIA), { tabua: 0, bisel: 0, contorno: 0, luz: 0.16, semente: 3 }),
        c.peca(formaDoNumero(n), liso(PRETO_FOSCO), { tabua: 0, bisel: 0, contorno: 0, semente: 4 }),
      )
    })
  }
}

export const montarMarcadorDeProva = montarMarcador(1)
