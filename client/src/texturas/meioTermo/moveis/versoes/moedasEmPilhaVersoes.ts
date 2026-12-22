/**
 * As VERSÕES das moedas em pilha (22/12/2026, item 16 do goal): a 1ª, ouro, é o desenho de `../moedasEmPilha.ts`.
 *
 * - `prata`: prata e cobre, o troco contado. Quatro pilhas em fila, da mais alta à mais baixa, e as que sobraram.
 * - `saquinho`: o saquinho de couro de boca aberta, visto de cima: a gola franzida, o ouro dentro e as moedas em volta.
 * - `jogo`: a rodada no meio. Três cartas em leque, dois dados e o monte da aposta.
 */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, caixa, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { mancha, levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { COBRE, ESCURO_DAS_MOEDAS, moeda, moedaEncostada, moedaSolta, OURO, PEGADA_DAS_MOEDAS, pilhaDeMoedas, PRATA } from '../moedasEmPilha'
import type { VersoesDesenhadas } from '.'

// ---------- o saquinho ----------

const COURO: Rgb = [0x90, 0x64, 0x3e]
/** O avesso do couro, um pouco mais claro: é ele que aparece na gola virada para fora. Claro demais, a gola vira flor. */
const AVESSO: Rgb = [0xa8, 0x7e, 0x56]
const DENTRO_DO_SACO: Rgb = [0x4e, 0x38, 0x28]
const CORDAO: Rgb = [0xd2, 0xb8, 0x84]
/** Os gomos do franzido, em volta da boca. Mais que oito viram pontinhos claros a 64 px por casa. */
const GOMOS = 8
/** Onde a boca fica no saco: puxada para o lado da sombra, para a barriga aparecer do lado da luz. */
const BOCA: Ponto = [1.1, 0.9]
const RAIO_DA_GOLA = 4.15
const RAIO_DA_BOCA = 2.75

/**
 * O saquinho aberto, visto de cima: a barriga, a gola franzida que cobre o pescoço, as pontas do cordão que saem de
 * baixo dela e o ouro na boca. Tombado de lado, como ele estava na primeira volta, lia como uma batata ao lado das
 * moedas: de cima, quem diz "saco" é a boca.
 */
function saquinho(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const [bx, by] = BOCA
  const barriga = mancha(Array.from({ length: 14 }, (_, i): Ponto => {
    const t = (i / 14) * 2 * Math.PI
    const q = 6 + 0.35 * Math.sin(3 * t + 0.6) + 0.2 * Math.sin(2 * t)
    return [Math.cos(t) * q, Math.sin(t) * q]
  }))
  const noChao = levada(barriga, lugar)
  cena.sombras.push(contato(noChao, 0.36), { forma: noChao, z: 6, forca: 0.36, suave: 1.1 })
  // O franzido: 1 no lombo do gomo, -1 na prega. Os gomos têm larguras diferentes; iguais, a gola vira flor.
  const gomo = (t: number): number => Math.cos(GOMOS * (t + 0.17 * Math.sin(2 * t + 1) + 0.09 * Math.sin(3 * t)))
  const franzido = (r: number, onda: number): Forma => mancha(Array.from({ length: GOMOS * 5 }, (_, i): Ponto => {
    const t = (i / (GOMOS * 5)) * 2 * Math.PI
    const q = r * (1 + onda * gomo(t) + 0.05 * Math.sin(2 * t + 1))
    return [bx + Math.cos(t) * q, by + Math.sin(t) * q]
  }))
  por(barriga, liso(COURO), {
    bisel: 2.6,
    contorno: 0.26,
    tom: 0.94,
    semente: 8800,
    textura: noLugar(lugar, (px, py, s) => {
      // As pregas saem do pescoço e morrem na barriga cheia.
      const [dx, dy] = [px - bx, py - by]
      const longe = Math.hypot(dx, dy) || 1
      const prega = 0.6 * Math.max(0, 1 - Math.max(0, longe - RAIO_DA_GOLA) / 1.8) * gomo(Math.atan2(dy, dx))
      s[3] += claridade(luz, (-dy / longe) * prega, (dx / longe) * prega) + ruido(px * 0.35, py * 0.35) * 0.12 + ruido(px * 1.5, py * 1.5) * 0.05
    }),
  })
  // As duas pontas do cordão, largadas na mesa: saem de baixo da gola.
  const pontas = uniao(cadeia([[bx - 2.6, by + 2.4], [-3.4, 5.2], [-4.8, 6.3], [-6.2, 7]], 0.45), cadeia([[bx - 2.2, by + 2.8], [-1.6, 5.9], [-2.3, 7.8]], 0.45))
  cena.sombras.push({ forma: levada(pontas, lugar), z: 1.4, forca: 0.28, suave: 0.6 })
  por(pontas, liso(CORDAO), { bisel: 0.4, contorno: 0.3, tom: 0.9, semente: 8804, projeta: { dist: 0.6, forca: 0.36, suave: 0.4 } })
  por(franzido(RAIO_DA_GOLA, 0.035), liso(AVESSO), {
    bisel: 0.9,
    contorno: 0.28,
    semente: 8802,
    projeta: { dist: 1.2, forca: 0.44, suave: 0.8 },
    textura: noLugar(lugar, (px, py, s) => {
      // Cada gomo é um tubo: claro no lombo, escuro na prega.
      const lombo = gomo(Math.atan2(py - by, px - bx))
      s[3] += 0.07 * lombo - 0.2 * Math.max(0, -lombo - 0.72) / 0.28 + ruido(px, py) * 0.04
    }),
  })
  const boca = levada(franzido(RAIO_DA_BOCA, 0.03), lugar)
  cena.partes.push(c.peca(boca, liso(DENTRO_DO_SACO), { bisel: 0, contorno: 0, semente: 8805 }))
  // O ouro até a boca, cortado por ela, e a sombra que a gola faz nele.
  for (const [i, [mx, my]] of ([[-1.5, 1.3], [1.7, -1.5], [-0.9, -1.2], [1.2, 1.1]] as const).entries()) {
    const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
    const [px, py] = [bx + mx, by + my]
    moeda(c, cena, { x: lugar.x + px * co - py * si, y: lugar.y + px * si + py * co, r: 1.9, tom: 0.88 + 0.04 * i, dentro: boca, sem: 8810 + i }, OURO)
  }
  por(franzido(RAIO_DA_BOCA, 0.03), liso(DENTRO_DO_SACO), {
    bisel: 0,
    contorno: 0,
    semente: 8806,
    textura: noLugar(lugar, (px, py, s) => {
      const paraALuz = ((px - bx) * luz[0] + (py - by) * luz[1]) / (RAIO_DA_BOCA * 0.78)
      s[5] = 0.66 * Math.max(0, Math.min(1, (paraALuz - 0.3) * 1.6))
    }),
  })
}

// ---------- as cartas e os dados ----------

const CARTA: Rgb = [0xe6, 0xde, 0xca]
const NAIPE_VERMELHO: Rgb = [0xa6, 0x48, 0x42]
const NAIPE_PRETO: Rgb = [0x40, 0x3a, 0x3a]
const OSSO: Rgb = [0xe4, 0xda, 0xc2]
const PINTA: Rgb = [0x46, 0x3a, 0x34]
/** Os meios lados da carta e do dado (px do protótipo). */
const MEIA_CARTA: Ponto = [2.35, 3.25]
const MEIO_DADO = 1.95

/** O naipe de `r` px: o losango de ouros ou a espada, sempre maior que na carta de verdade. */
function naipe(x: number, y: number, r: number, vermelho: boolean): Forma {
  if (vermelho) return poligono([[x, y - r * 1.25], [x + r, y], [x, y + r * 1.25], [x - r, y]])
  const folha = poligono([[x, y - r * 1.3], [x + r * 1.05, y + r * 0.35], [x + r * 0.5, y + r * 0.8], [x - r * 0.5, y + r * 0.8], [x - r * 1.05, y + r * 0.35]])
  return uniao(folha, poligono([[x, y], [x + r * 0.45, y + r * 1.4], [x - r * 0.45, y + r * 1.4]]))
}

function carta(c: ContextoDoMovel, cena: Cena, lugar: Lugar, vermelho: boolean, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const [a, b] = MEIA_CARTA
  const forma = caixa(-a, -b, a, b, 0.6)
  const noChao = levada(forma, lugar)
  cena.sombras.push(contato(noChao, 0.28), { forma: noChao, z: 1.2, forca: 0.24, suave: 0.7 })
  por(forma, liso(CARTA), {
    bisel: 0.25,
    contorno: 0.18,
    semente: sem,
    projeta: { dist: 0.8, forca: 0.38, suave: 0.6 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      s[3] += ruido(px * 0.5 + sem, py * 0.5) * 0.04
      // A moldura fina, de perto; de longe ela some no creme.
      const beira = Math.max(Math.abs(px) - a, Math.abs(py) - b)
      if (escala > 2) tingir(s, vermelho ? NAIPE_VERMELHO : NAIPE_PRETO, 0.22 * traco(beira + 0.62, 0.1, escala))
    }),
  })
  const cor = liso(vermelho ? NAIPE_VERMELHO : NAIPE_PRETO)
  por(naipe(0, 0, 1.15, vermelho), cor, { bisel: 0, contorno: 0, semente: sem + 1 })
  for (const q of [-1, 1]) por(naipe(q * (a - 0.85), q * (b - 1.05), 0.42, vermelho), cor, { bisel: 0, contorno: 0, semente: sem + 2 })
}

/** Um dado de osso, visto de cima: a face com as pintas de `n`. */
function dado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, n: 3 | 5, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const forma = caixa(-MEIO_DADO, -MEIO_DADO, MEIO_DADO, MEIO_DADO, 0.6)
  const noChao = levada(forma, lugar)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: 3.4, forca: 0.34, suave: 0.7 })
  por(forma, liso(OSSO), { bisel: 0.7, contorno: 0.26, semente: sem, projeta: { dist: 1.2, forca: 0.36, suave: 0.6 } })
  const q = 1
  const pintas: Ponto[] = n === 3 ? [[-q, -q], [0, 0], [q, q]] : [[-q, -q], [q, -q], [0, 0], [-q, q], [q, q]]
  for (const [x, y] of pintas) por(elipse(x, y, 0.42, 0.42), liso(PINTA), { bisel: 0, contorno: 0, semente: sem + 1 })
}

export const versoesDasMoedasEmPilha: VersoesDesenhadas = {
  prata(c, cena) {
    cena.corDoPiso = ESCURO_DAS_MOEDAS
    noTamanho(c, cena, PEGADA_DAS_MOEDAS, (alvo) => {
      moedaSolta(c, alvo, { x: 5.4, y: -5.6, sem: 8900 }, COBRE)
      moedaSolta(c, alvo, { x: -3.2, y: 5.6, sem: 8901 }, PRATA)
      moedaSolta(c, alvo, { x: 1.4, y: 5.8, tom: 0.94, sem: 8902 }, COBRE)
      moedaSolta(c, alvo, { x: 3.6, y: 4.9, sem: 8903 }, PRATA)
      moedaSolta(c, alvo, { x: 8.4, y: 4, tom: 0.96, sem: 8904 }, PRATA)
      pilhaDeMoedas(c, alvo, 8.2, -1.4, 2, COBRE, 8920)
      pilhaDeMoedas(c, alvo, 3.6, -0.5, 3, COBRE, 8930)
      pilhaDeMoedas(c, alvo, -1.4, 0.4, 4, PRATA, 8910)
      pilhaDeMoedas(c, alvo, -6.8, 1.2, 5, PRATA, 8950)
    })
  },
  saquinho(c, cena) {
    cena.corDoPiso = ESCURO_DAS_MOEDAS
    noTamanho(c, cena, PEGADA_DAS_MOEDAS, (alvo) => {
      saquinho(c, alvo, { x: -4.4, y: -1.6, ang: 0 })
      moedaSolta(c, alvo, { x: 1.2, y: 5.8, tom: 0.94, sem: 8961 }, OURO)
      moedaSolta(c, alvo, { x: 3.4, y: 4.7, sem: 8964 }, OURO)
      moedaSolta(c, alvo, { x: 8, y: 5.6, tom: 0.96, sem: 8960 }, OURO)
      pilhaDeMoedas(c, alvo, 5, -0.4, 5, OURO, 8970)
      pilhaDeMoedas(c, alvo, 8.4, -2.2, 2, OURO, 8980)
      moedaEncostada(c, alvo, 8, 1, Math.PI + 0.4, OURO, 8966)
    })
  },
  jogo(c, cena) {
    cena.corDoPiso = ESCURO_DAS_MOEDAS
    noTamanho(c, cena, PEGADA_DAS_MOEDAS, (alvo) => {
      carta(c, alvo, { x: -8, y: -1.4, ang: -0.42 }, false, 9000)
      carta(c, alvo, { x: -5.6, y: -2.6, ang: -0.1 }, true, 9010)
      carta(c, alvo, { x: -3, y: -2.3, ang: 0.24 }, false, 9020)
      moedaSolta(c, alvo, { x: 8.4, y: 0.2, sem: 9030 }, OURO)
      moedaSolta(c, alvo, { x: 1.4, y: 5.6, tom: 0.96, sem: 9031 }, OURO)
      pilhaDeMoedas(c, alvo, 7.6, -3.4, 2, OURO, 9040)
      pilhaDeMoedas(c, alvo, 3.2, -2.4, 4, OURO, 9050)
      pilhaDeMoedas(c, alvo, 4.4, 2.6, 3, OURO, 9060)
      dado(c, alvo, { x: -5.6, y: 5.2, ang: 0.4 }, 5, 9070)
      dado(c, alvo, { x: 8.2, y: 5, ang: -0.3 }, 3, 9080)
    })
  },
}
