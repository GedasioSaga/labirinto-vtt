/**
 * TUBULÃO (14/12/2026): o cano gigante de ferro velho que atravessa pátios, muros e casas de máquina. Tem 2,2 casas de
 * grossura e um flange de 2,6 casas em cada ponta, e foi feito para emendar: o corpo, a sombra e a faixa clara chegam
 * inteiros até a borda da pegada, e dois encostados formam um cano só.
 *
 * VERSÕES: `reto` (a primeira), `cotovelo` (entra pela esquerda e sai por baixo, em três gomos), `juncaoEmT` (o ramal
 * para baixo), `valvulao` (a roda de seis raios no lombo), `boca` (a ponta aberta para a direita) e `rompido` (o rasgo
 * com a borra roxa). MATERIAIS: `corpo` (ferro) e `flanges` (cobre; a roda da válvula e o colar da boca também).
 *
 * ESTICA: tudo acompanha a altura da pegada, e o reto, o valvulão, a boca e o rompido crescem no comprimento ganhando
 * chapas, sem deformar. O cotovelo e o tê acompanham o lado menor; o que sobra vira cano reto.
 *
 * AS DUAS VISTAS saem do mesmo cano (`tubosEmDuasVistas.ts`): a peça lê `c.giro` e `c.vista`. Perfil: `{ modo:
 * 'derivado', espessura: 0, alturaSolta: 1.2 * G }`.
 */
import type { MontarMovel } from './contexto'
import { ruido } from './motor'
import { bocaAberta, fimDoCanoDaBoca, VIES_DA_BOCA } from './doTubulao/boca'
import { montarCano, type Acrescimo, type CanoPronto } from './doTubulao/cano'
import { clarear, degrau, enferrujar, pintarTom } from './doTubulao/chapa'
import { medidasDe, type Medidas, type Ponta } from './doTubulao/flange'
import { rasgoNaFrente } from './doTubulao/rasgo'
import { valvulaNoLombo } from './doTubulao/valvula'

/** Comprimento de uma chapa do cano, de cinta a cinta (px do protótipo, num tubulão de 3 casas). */
const COMPRIMENTO_DA_CHAPA = 66
/** Quanto a cinta sai do lugar certo, em fração da chapa: duas iguais seguidas viram carimbo. */
const DESENCONTRO_DAS_CINTAS = 0.34

function pontaEsquerda(hw: number): Ponta {
  return { x: -hw, y: 0, ox: -1, oy: 0 }
}

function pontaDireita(hw: number): Ponta {
  return { x: hw, y: 0, ox: 1, oy: 0 }
}

/** As cintas entre `de` e `ate` (px do começo do cano), nunca igualmente espaçadas. */
function cintasEntre(de: number, ate: number, m: Medidas, minimo: number): number[] {
  const aneis = Math.max(minimo, Math.round((ate - de) / (COMPRIMENTO_DA_CHAPA * Math.sqrt(m.k))))
  const passo = (ate - de) / aneis
  return Array.from({ length: aneis - 1 }, (_, i) => de + passo * (i + 1 + (ruido(i * 3.7 + 2.2, 8.4) - 0.16) * DESENCONTRO_DAS_CINTAS))
}

/** O cano reto, de borda a borda. */
export const montarTubulao: MontarMovel = (c, cena) => {
  const m = medidasDe(c.h)
  const cintasEm = cintasEntre(m.larguraDoFlange, c.w - m.larguraDoFlange, m, 2)
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [c.hw, 0]],
    pontas: [pontaEsquerda(c.hw), pontaDireita(c.hw)],
    cintasEm,
    remendoEm: Math.min(1, cintasEm.length),
    amassadoEm: 0,
  })
}

/** Onde o eixo do cotovelo dobra, a partir da borda (px): três gomos, duas esquadrias. */
const RETO_DO_COTOVELO = 43

/** A curva de 90 graus, da borda esquerda para a de baixo. */
export const montarTubulaoCotovelo: MontarMovel = (c, cena) => {
  const m = medidasDe(Math.min(c.w, c.h))
  const dobra = Math.min(c.hw, c.hh) - RETO_DO_COTOVELO * m.k
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [-dobra, 0], [0, dobra], [0, c.hh]],
    pontas: [pontaEsquerda(c.hw), { x: 0, y: c.hh, ox: 0, oy: 1 }],
    amassadoEm: 1,
  })
}

/** Meia largura do cordão de solda do tê e o passo das ondas dele (px do protótipo). */
const MEIA_SOLDA = 2.3
const PASSO_DA_SOLDA = 4.6

/**
 * A solda do tê. Dois canos da mesma grossura se cortam em duas retas a 45 graus, vistas de cima, saindo do meio do
 * tronco: é em cima delas que corre o cordão, com a ferrugem dos dois lados.
 */
const soldaDoTe: Acrescimo = {
  naChapa(cano: CanoPronto) {
    const [tronco, ramal] = cano.trechos
    const { k } = cano.m
    const meia = MEIA_SOLDA * k
    return (visto, _volta, luz, s) => {
      const ao = (visto.x - ramal.ax) * tronco.ux + (visto.y - ramal.ay) * tronco.uy
      const desce = (visto.x - ramal.ax) * ramal.ux + (visto.y - ramal.ay) * ramal.uy
      const lado = ao < 0 ? -1 : 1
      const adiante = (Math.abs(ao) + desce) * Math.SQRT1_2
      const atraves = (desce - Math.abs(ao)) * Math.SQRT1_2
      // Antes do bico das duas retas, vale a distância até ele.
      const d = adiante > 0 ? Math.abs(atraves) : Math.hypot(atraves, adiante)
      const daSolda = d - meia * (1 + 0.4 * ruido(adiante * 0.3 + 3, lado * 4))
      if (daSolda > 13 * k) return
      const bolor = (3 + 11 * degrau(-0.2, 0.5, ruido(adiante * 0.08 + 21, lado * 3))) * k
      const direta = (visto.a * luz.a + visto.w * luz.w) / cano.m.raio
      if (daSolda > 0) enferrujar(s, 0.55 * (1 - degrau(0, 1, daSolda / bolor)), 0.4, direta)
      clarear(s, 1 - 0.42 * Math.max(0, 1 - Math.abs(daSolda - 0.5 * k) / (1.7 * k)))
      const cordao = degrau(0.5 * k, -0.7 * k, daSolda)
      if (cordao <= 0) return
      // O cordão é roliço, com ondas em meia-lua: a encosta virada para a luz clareia, a outra escurece.
      const rumo = ramal.ux * -0.62 + ramal.uy * -0.48 - lado * (tronco.ux * -0.62 + tronco.uy * -0.48)
      const tombo = (atraves / meia) * rumo * Math.SQRT1_2
      const onda = ((adiante - (atraves * atraves) / (3 * meia)) / (PASSO_DA_SOLDA * k)) % 1
      const antes = [s[0], s[1], s[2]]
      pintarTom(cano.cores.porca, direta * 0.8 + tombo * 0.5 + 0.12 - 0.3 * Math.abs(onda - 0.5), s)
      for (let i = 0; i < 3; i += 1) s[i] = antes[i] + (s[i] - antes[i]) * cordao * 0.85
    }
  },
}

/** O tê: o cano reto com um ramal da mesma grossura para baixo. */
export const montarTubulaoJuncaoEmT: MontarMovel = (c, cena) => {
  const m = medidasDe(Math.min(c.w, c.h))
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [c.hw, 0]],
    ramal: [[0, 0], [0, c.hh]],
    pontas: [pontaEsquerda(c.hw), pontaDireita(c.hw), { x: 0, y: c.hh, ox: 0, oy: 1 }],
    acrescimo: soldaDoTe,
  })
}

/** Meia largura do trecho sem cinta debaixo da válvula (px do protótipo). */
const FOLGA_DA_VALVULA = 46

/** O cano reto com a válvula de roda no lombo, no meio. */
export const montarTubulaoValvulao: MontarMovel = (c, cena) => {
  const m = medidasDe(c.h)
  const l = m.larguraDoFlange
  const folga = Math.min(FOLGA_DA_VALVULA * m.k, c.hw - l)
  const cabeChapa = c.hw - folga - l > COMPRIMENTO_DA_CHAPA * 0.4 * m.k
  const deUmLado = cabeChapa ? [...cintasEntre(l, c.hw - folga, m, 1), c.hw - folga] : []
  const doOutro = cabeChapa ? [c.hw + folga, ...cintasEntre(c.hw + folga, c.w - l, m, 1)] : []
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [c.hw, 0]],
    pontas: [pontaEsquerda(c.hw), pontaDireita(c.hw)],
    cintasEm: [...deUmLado, ...doOutro],
    remendoEm: cabeChapa ? 0 : undefined,
    acrescimo: valvulaNoLombo,
  })
}

/** A ponta aberta para a direita, cortada de viés. */
export const montarTubulaoBoca: MontarMovel = (c, cena) => {
  const m = medidasDe(c.h)
  const fim = fimDoCanoDaBoca(c.w, m)
  const l = m.larguraDoFlange
  // A última chapa tem de caber inteira antes do corte.
  const cintasEm = cintasEntre(l, fim, m, 2)
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [fim - c.hw, 0]],
    pontas: [pontaEsquerda(c.hw)],
    vies: VIES_DA_BOCA,
    cintasEm: cintasEm.filter((ao) => ao < fim - VIES_DA_BOCA.deCima * m.raio - 12 * m.k),
    amassadoEm: 0,
    acrescimo: bocaAberta,
  })
}

/** O cano estourado na frente. */
export const montarTubulaoRompido: MontarMovel = (c, cena) => {
  const m = medidasDe(c.h)
  const l = m.larguraDoFlange
  const meio = c.w * 0.53
  const folga = 38 * m.k
  const cintasEm = cintasEntre(l, c.w - l, m, 2).filter((ao) => Math.abs(ao - meio) > folga)
  montarCano(c, cena, m, {
    eixo: [[-c.hw, 0], [c.hw, 0]],
    pontas: [pontaEsquerda(c.hw), pontaDireita(c.hw)],
    cintasEm,
    acrescimo: rasgoNaFrente,
  })
}
