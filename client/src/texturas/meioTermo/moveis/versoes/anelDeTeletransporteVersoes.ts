/**
 * As VERSÕES do ANEL DE TELETRANSPORTE (22/12/2026, item 16 do goal): com a coluna de luz, só a coluna, apagado, e as
 * acesas em laranja. A de partida (só os anéis, em azul-claro) é o `montarAnelDeTeletransporte` de
 * `../anelDeTeletransporte.ts`.
 *
 * A COLUNA sobe para o alto da tela em qualquer giro. É um cilindro de luz: as riscas em pé se apertam perto dos lados, que
 * é o que dá a volta nela, e o pé redondo tem um fio claro na frente, onde ela encosta no piso. Três jeitos não serviram:
 * beira mais forte do que o meio lia como copo de vidro; um disco cheio no pé, como bola de cristal; e agulhas compridas por
 * dentro, como chuva. A força cai do pé para o alto e some sem linha, e em toda a altura se vê o que está atrás. A SÓ A
 * COLUNA vai por cima de outra peça (a plataforma de pedra, a fonte, a estátua), sem anel nenhum.
 */
import { elipse, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { passo } from '../fossoDeArena'
import { paraCimaNaTela } from '../lampiaoDeMesa'
import { AZUL, entre, LARANJA, porLuz, tomDaLuz, tracoDeLuz, type TintaDaLuz } from '../apoioDosPortaisDeLuz'
import { ESCURO_DO_PISO, luzDoRisco, marcasNoPiso, PEGADA_DO_ANEL, rodaDeLuz, soAneis } from '../anelDeTeletransporte'
import type { VersoesDesenhadas } from '.'

/** A meia largura da coluna (1,5 casa ao todo), a barriga do pé dela e até onde sobe (px, do meio da peça). */
const MEIA = 42
const PE = 33
const ALTA = 160
/** As faíscas que sobem por dentro: o lugar na largura (-1 a 1), a altura (px) e o meio comprimento. */
const FAISCAS: readonly (readonly [number, number, number])[] = [[-0.58, 24, 7], [-0.24, 70, 5.4], [0.1, 6, 8], [0.36, 48, 6.4], [0.68, 16, 5], [0.56, 94, 4.2], [-0.5, 112, 3.6]]

function coluna(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  const [ux, uy] = paraCimaNaTela(c.giro)
  // `sobe`: quanto o ponto está acima do meio, na tela; `lado`: quanto está fora do eixo.
  const no = (lado: number, sobe: number): Ponto => [ux * sobe - uy * lado, uy * sobe + ux * lado]
  const caixaDe = (meia: number, de: number, ate: number): Forma['b'] => {
    const [a, b] = [no(-meia, de), no(meia, ate)]
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]
  }
  // A luz que o pé derrama no piso, só para a frente: a volta inteira fechava uma bola.
  const FOLGA = 17
  porLuz(c, cena, { b: caixaDe(MEIA + FOLGA, -PE - FOLGA, 14), d: () => -1 }, entre(tinta.viva, tinta.clara, 0.3), sem, (_u, _v, x, y, _p, s) => {
    const sobe = x * ux + y * uy
    const lado = -x * uy + y * ux
    const fora = (Math.sqrt((lado / MEIA) ** 2 + (sobe / PE) ** 2) - 1) * PE
    s[4] = 1
    s[5] = 0.55 * (1 - passo(0, FOLGA, fora)) ** 1.5 * (1 - passo(-16, 12, sobe))
  })
  const forma: Forma = {
    b: caixaDe(MEIA, -PE, ALTA),
    d(x, y) {
      const sobe = x * ux + y * uy
      const lado = Math.abs(-x * uy + y * ux)
      return sobe >= 0 ? Math.max(lado - MEIA, sobe - ALTA) : (Math.sqrt((lado / MEIA) ** 2 + (sobe / PE) ** 2) - 1) * PE
    },
  }
  porLuz(c, cena, forma, tinta.clara, sem + 1, (_u, _v, x, y, _p, s) => {
    const sobe = x * ux + y * uy
    const q = Math.max(-1, Math.min(1, (-x * uy + y * ux) / MEIA))
    const doPe = sobe + PE * Math.sqrt(1 - q * q)
    const some = 1 - passo(4, ALTA, sobe)
    // As riscas correm em volta do cilindro: na conta do ângulo, elas se apertam nos lados.
    const volta = Math.asin(q)
    const larga = passo(-0.05, 0.12, ruido(volta * 2.9 + sem, sobe * 0.004))
    const fina = passo(0.08, 0.2, ruido(volta * 8.5 + sem, sobe * 0.006 + 7))
    // O pé clareia sem linha de cima: curta e forte, a passagem lia como água num copo.
    const noPe = (1 - passo(0, 78, doPe)) ** 1.6
    const fio = 1 - passo(1.2, 2.8, doPe)
    const naBeira = passo(0.92, 0.985, Math.abs(q))
    tomDaLuz(s, tinta, 0.58 + 0.15 * larga + 0.13 * fina + 0.18 * noPe + fio - 0.1 * naBeira)
    s[4] = 1
    s[5] = Math.max(0.95 * fio, Math.min(0.78, some ** 1.05 * (0.2 + 0.22 * larga + 0.2 * fina + 0.22 * naBeira) + 0.24 * noPe * (0.6 + 0.4 * larga)))
  }, 1.2)
  FAISCAS.forEach(([lado, sobe, meio], i) => tracoDeLuz(c, cena, no(lado * MEIA, sobe - meio), no(lado * MEIA, sobe + meio), 0.6 + meio * 0.09, tinta, sem + 2 + i * 2, 1 - (0.6 * sobe) / ALTA))
}

const comColuna = (tinta: TintaDaLuz, sem = 107): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PISO
  noTamanho(c, cena, PEGADA_DO_ANEL, (alvo) => {
    if (c.variante === 1) {
      marcasNoPiso(c, alvo, sem, luzDoRisco(c.giro))
      return
    }
    rodaDeLuz(c, alvo, tinta, sem)
    coluna(c, alvo, tinta, sem + 40)
  })
}

/** A só a coluna com a luz desligada: a mancha redonda onde o feixe pousava. Vazia, a peça sumia da mão de quem a pôs. */
function sombraDoFeixe(c: ContextoDoMovel, cena: Cena, sem: number): void {
  porLuz(c, cena, elipse(0, 0, MEIA + 2, MEIA + 2), ESCURO_DO_PISO, sem, (_u, _v, x, y, _p, s) => {
    const r = Math.sqrt(x * x + y * y)
    s[4] = 0.4
    s[5] = (0.3 * (1 - passo(1, 5, Math.abs(r - MEIA + 3))) + 0.1 * (1 - passo(0, MEIA, r))) * Math.max(0.3, 0.9 + 1.4 * ruido(x * 0.06 + sem, y * 0.06))
  })
}

const soColuna = (tinta: TintaDaLuz, sem = 207): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PISO
  noTamanho(c, cena, PEGADA_DO_ANEL, (alvo) => {
    if (c.variante === 1) sombraDoFeixe(c, alvo, sem)
    else coluna(c, alvo, tinta, sem + 40)
  })
}

const apagado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PISO
  noTamanho(c, cena, PEGADA_DO_ANEL, (alvo) => marcasNoPiso(c, alvo, 307, luzDoRisco(c.giro)))
}

export const versoesDoAnelDeTeletransporte: VersoesDesenhadas = {
  coluna: comColuna(AZUL),
  soColuna: soColuna(AZUL),
  apagado,
  aneisLaranja: soAneis(LARANJA),
  colunaLaranja: comColuna(LARANJA),
  soColunaLaranja: soColuna(LARANJA),
}
