/**
 * As VERSÕES da escadaria em meia-lua (22/12/2026, item 16, família Muro de castelo): a 1ª, de quatro degraus, é o desenho de
 * `../escadaEmMeiaLua.ts`.
 *
 * - `monumental`: o dobro de degraus, mais estreitos, e dois pedestais com bola de pedra que guardam a porta.
 * - `quina`: o quarto de volta no encontro de duas paredes (a de cima e a da esquerda da pegada), com um patamar comprido.
 * - `gasta`: faltam pedras, uma racha desce de um degrau ao outro, há entulho e musgo.
 * - `plataforma`: em volta de uma plataforma redonda. Na pegada larga é meia plataforma, encostada na parede; na pegada quase
 *   quadrada ela fecha a volta, para o meio da sala.
 */
import { misturar } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import type { Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { liso, luzNaCoisa, type Risco } from '../apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { bloco, porPedraCaida, porPedraTalhada, porPedrisco, racha, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { vezes } from '../apoioDosArcosDePedra'
import type { Volta } from '../apoioDasFiadasEmArco'
import { daFace, envoltoria } from '../apoioDoMuroDeCastelo'
import { degrausEmArco, DE_QUATRO, medirEscada, PE, porDegraus, porSoleira, type Escada } from '../escadaEmMeiaLua'
import { chapa, type TonsDaPedra } from '../pedraPartida'
import type { VersoesDesenhadas } from '.'

/** Um ponto da volta: o lado (-1 ou 1), o ângulo a partir da parede (rad) e a distância à soleira (px). */
function naVolta(v: Volta, lado: number, ang: number, r: number): Ponto {
  return [v.x0 + lado * (v.a + v.kx * r * Math.cos(ang)), v.y0 + v.s + r * Math.sin(ang)]
}

// ---------- monumental ----------

const MONUMENTAL: Escada = { ...DE_QUATRO, degrau: 11.5, pedra: 27, sem: 241 }
/** O pedestal: o meio lado, quanto dele aparece de face e o raio da bola (px). */
const MEIO_PEDESTAL = 9.6
const FACE_DO_PEDESTAL = 4.4
const BOLA = 6.4

function porPedestal(c: ContextoDoMovel, cena: Cena, x: number, y: number, tons: TonsDaPedra, sem: number): void {
  const [dx, dy] = daFace(c.giro, FACE_DO_PEDESTAL)
  const m = MEIO_PEDESTAL
  const quadro = ([[x - m, y - m], [x + m, y - m], [x + m, y + m], [x - m, y + m]] as const).map((p): Ponto => p)
  const corpo = chapa(envoltoria([...quadro, ...quadro.map(([px, py]): Ponto => [px + dx, py + dy])]), 0.6, 0, sem)
  cena.partes.push(c.peca(corpo, liso(vezes(tons[0], 0.82)), { bisel: 0.5, contorno: 0.14, semente: sem, projeta: { dist: 8.5, forca: 0.44, suave: 2.2 } }))
  porPedraTalhada(c, cena, { x, y, ang: 0, pontos: bloco(m, m, sem, 0.3), tons, mat: c.m.pedra, sem, luz: 0.22, chanfro: 2.6, canto: 0.8, roida: 0.3 })
  cena.partes.push(c.peca(elipse(x, y, BOLA, BOLA), liso(misturar(tons[1], tons[2], 0.5)), { bisel: BOLA * 0.86, contorno: 0.12, semente: sem + 1, projeta: { dist: 3.6, forca: 0.42, suave: 1.4 } }))
}

const monumental: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const posta = medirEscada(c, MONUMENTAL)
  porDegraus(c, cena, posta.volta, degrausEmArco(posta.quantos, 0, posta.raio, MONUMENTAL.pedra), posta.tons, { sem: MONUMENTAL.sem, sobPatamar: true })
  porSoleira(c, cena, posta, 250)
  for (const lado of [-1, 1]) porPedestal(c, cena, lado * (posta.volta.a + MEIO_PEDESTAL + 1), -c.hh + MEIO_PEDESTAL + 0.6, posta.tons, 260 + lado)
}

// ---------- de quina ----------

const DE_QUINA: Escada = { ...DE_QUATRO, feitio: 'quarto', soleira: 36, degrau: 18.4, porta: 0.18, abre: 1.12, pedra: 31, sem: 271 }

const deQuina: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const posta = medirEscada(c, DE_QUINA)
  porDegraus(c, cena, posta.volta, degrausEmArco(posta.quantos, 0, posta.raio, DE_QUINA.pedra), posta.tons, { sem: DE_QUINA.sem, sobPatamar: true })
  porSoleira(c, cena, posta, 280)
}

// ---------- gasta, com entulho ----------

const GASTA: Escada = { ...DE_QUATRO, sem: 301 }
/** As pedras que saíram: a fiada e em que ponto da volta, do pé esquerdo ao direito. */
const FALTAM = [[1, 0.3], [2, 0.66], [3, 0.63], [3, 0.7]] as const
/** O musgo no canto dos degraus: a fiada, onde na volta e a meia largura (px). */
const MUSGOS = [[1, 0.12, 17], [2, 0.2, 13], [2, 0.86, 20], [3, 0.4, 16], [3, 0.93, 13], [1, 0.62, 9]] as const

/** O traço só se mede perto dele: uma racha de sete pontos custava uma conta por pixel da escada inteira. */
function perto(pontos: readonly Ponto[], risco: Risco): Risco {
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  const [x0, y0, x1, y1] = [Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) + 4, Math.max(...ys) + 4]
  return (px, py, s, escala) => {
    if (px > x0 && px < x1 && py > y0 && py < y1) risco(px, py, s, escala)
  }
}

const gasta: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const posta = medirEscada(c, GASTA)
  const { volta: v, raio, tons } = posta
  const luz = luzNaCoisa(c.giro, 0)
  const em = (lado: number, graus: number, f: number): Ponto => naVolta(v, lado, (graus * Math.PI) / 180, raio * f)
  const tronco = [em(-1, 90, 0), em(-1, 82, 0.13), em(-1, 86, 0.25), em(-1, 75, 0.4), em(-1, 79, 0.52), em(-1, 68, 0.7), em(-1, 71, 0.8), em(-1, 64, 0.98)]
  const galho = [em(-1, 75, 0.4), em(-1, 62, 0.47), em(-1, 57, 0.6), em(-1, 48, 0.66)]
  porDegraus(c, cena, v, degrausEmArco(posta.quantos, 0, raio, GASTA.pedra), tons, {
    sem: GASTA.sem,
    sobPatamar: true,
    gasto: 0.75,
    faltam: FALTAM,
    riscos: [
      // A racha nasce na soleira e desce até o último degrau, torta, com um galho no meio do caminho.
      perto(tronco, racha(tronco, luz, tons, 1.3, 0.22)),
      perto(galho, racha(galho, luz, tons, 0.85, 0.16)),
    ],
    musgos: MUSGOS,
  })
  porSoleira(c, cena, posta, 320, 1.1)
  // O entulho rola do buraco para fora e para baixo.
  porPedrisco(c, cena, [[...em(1, 52, 0.72), 12, 7], [...em(1, 46, 0.95), 13, 7], [...em(-1, 82, 0.38), 9, 5], [...em(1, 74, 0.9), 9, 5]], tons, 330)
  const caidas: readonly (readonly [number, number, number, number, number, number])[] = [[47, 0.7, 8.4, 5.8, 0.5, 9], [56, 0.93, 7, 5, -0.7, 8], [36, 0.93, 5.4, 4, 0.2, 6], [60, 0.62, 4, 3.2, 1.1, 5]]
  caidas.forEach(([graus, f, a, b, ang, alto], i) => {
    const [x, y] = em(1, graus, f)
    porPedraCaida(c, cena, { x, y, ang, pontos: bloco(a, b, 340 + i, 1.2), tons, mat: c.m.pedra, sem: 340 + i, alto, tom: 0.94, luz: 0.05, chanfro: 1.9, lascas: [{ x: a * 0.9, y: b * 0.9, rumo: 0.8, meia: 3.4, fundo: 2.6 }], projeta: { dist: alto * 0.4, forca: 0.36, suave: 1.1 } })
  })
}

// ---------- em volta de uma plataforma redonda ----------

/** O fundo de um degrau, a borda da plataforma e quanto do raio é da plataforma (px e fração). */
const DEGRAU_DA_PLATAFORMA = 14
const BORDA = 9
const PARTE_DA_PLATAFORMA = 0.48
/** Acima desta razão entre fundo e largura a pegada é de meio de sala, e a plataforma fecha a volta. */
const QUASE_QUADRADA = 0.75

const plataforma: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const inteira = c.h > c.w * QUASE_QUADRADA
  const fundo = (inteira ? c.hh : c.h) - PE
  const raio = Math.min(c.hw - PE, fundo)
  const volta: Volta = { x0: 0, y0: inteira ? 0 : -c.hh, a: c.hw - PE - raio, s: fundo - raio, kx: 1, feitio: inteira ? 'inteira' : 'meia' }
  const quantos = Math.max(2, Math.round((raio * (1 - PARTE_DA_PLATAFORMA)) / DEGRAU_DA_PLATAFORMA))
  const disco = raio * PARTE_DA_PLATAFORMA
  const miolo = Math.max(8, (disco - BORDA) * 0.36)
  porDegraus(
    c,
    cena,
    volta,
    [
      { ate: miolo, tom: 0.66, degrau: false, pedra: Infinity },
      { ate: disco - BORDA, tom: 0.4, degrau: false, pedra: 25 },
      { ate: disco, tom: 0.7, degrau: true, pedra: 19 },
      ...degrausEmArco(quantos, disco, raio, 27),
    ],
    tons,
    { sem: 361, sobPatamar: false },
  )
}

export const versoesDaEscadaEmMeiaLua: VersoesDesenhadas = { monumental, quina: deQuina, gasta, plataforma }
