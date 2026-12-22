/**
 * As VERSÕES dos papéis e tinteiro (22/12/2026, item 16 do goal): a 1ª, três folhas e pena, é o desenho de
 * `../papeisETinteiro.ts`. As outras contam outra hora da mesma mesa:
 *
 * - LACRE: a carta dobrada com a aba e o lacre de cera em cima da folha escrita, o SINETE deitado ao lado e o bastão
 *   de cera vermelha com a ponta derretida. Quem lê é a aba em V com o ponto vermelho no meio.
 * - ESPALHADAS: cinco folhas jogadas em cinco rumos, uma com o esboço de um sol, e uma bola de papel amassado. Sem
 *   tinteiro nem pena: de longe é a mancha clara e desarrumada que toma a pegada inteira.
 * - PERGAMINHO: o rolo comprido amarrado com a fita vermelha em laço, atravessado por cima de uma folha escrita, com o
 *   tinteiro. O tubo e o laço são a silhueta.
 */
import { hash, type Rgb } from '../../../ruido'
import { caixa, poligono, type Forma, type Ponto } from '../formas'
import { contato, type Cena } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import {
  claridade, distanciaAoTraco, ESCURO_DA_TINTA, ESCURO_DO_PAPEL, folhaSolta, inclinacaoDoRolo, laco, lacre, liso,
  LUZ_MAXIMA_DO_PAPEL, luzNaCoisa, noLugar, noTamanho, PAPEL, rolo, tingir, TINTA, tinteiro, traco, VERMELHO_DA_FITA, voltaDaFita, type FolhaSolta, type Risco, type Rolo,
} from '../apoioDosLivrosEPapeis'
import { folhaEscrita, PAPEL_DE_BAIXO, PAPEL_DO_MEIO, PEGADA_DOS_PAPEIS } from '../papeisETinteiro'
import type { VersoesDesenhadas } from '.'

// ---------- a carta lacrada ----------

/** A carta dobrada: as duas dobras de baixo riscadas, a aba de cima por cima delas e o lacre na ponta da aba. */
function cartaLacrada(c: ContextoDoMovel, cena: Cena, q: Pick<FolhaSolta, 'x' | 'y' | 'ang' | 'a' | 'b' | 'sem'>): void {
  const { a, b, sem } = q
  const ponta = b * 0.16
  /** A dobra: um risco escuro e, do lado da luz, um claro. */
  const dobra = (lado: number): Risco => (px, py, s, escala) => {
    const d = distanciaAoTraco(px, py, [[lado * a, b], [0, ponta - 0.6]])
    s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, s[3] + 0.06 * traco(d - 0.8, 0.4, escala)) - 0.2 * traco(d, 0.4, escala)
  }
  const por = folhaSolta(c, cena, { ...q, riscos: [dobra(-1), dobra(1)] })
  const aba = poligono([[-a + 0.2, -b + 0.1], [a - 0.2, -b + 0.1], [1.7, ponta], [0.7, ponta + 0.7], [-0.7, ponta + 0.7], [-1.7, ponta]])
  const luz = luzNaCoisa(c.giro, q.ang)
  por(aba, liso(PAPEL), {
    tabua: 0,
    bisel: 0,
    contorno: 0.14,
    semente: sem + 1,
    projeta: { dist: 1.2, forca: 0.36, suave: 0.8 },
    // A aba sobe um pouco para a ponta: a luz nela muda ao longo da dobra.
    textura: noLugar(q, (_px, py, s) => {
      s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, claridade(luz, 0, 0.1 * ((py + b) / b)))
    }),
  })
  lacre(por, 0, ponta - 0.3, 2.5, sem + 5)
}

const MADEIRA_DO_SINETE: Rgb = [0x7a, 0x52, 0x38]
const LATAO: Rgb = [0xa8, 0x88, 0x4c]

/** O sinete deitado: o cabo torneado em pera, o anel e o disco de latão visto de quina. Deita ao longo do x do lugar. */
function sinete(c: ContextoDoMovel, cena: Cena, q: Lugar, sem: number): void {
  const luz = luzNaCoisa(c.giro, q.ang)
  /** O raio do cabo ao longo dele: fino no pé, cheio perto do fim. */
  const raio = (x: number): number => (x < -1 ? 1 : x < 3 ? 1 + 1.2 * ((x + 1) / 4) ** 1.6 : 2.2 * Math.sqrt(Math.max(0, 1 - ((x - 3) / 2.6) ** 2)))
  const cabo: Forma = { b: [-2.4, -2.3, 5.6, 2.3], d: (x, y) => Math.max(Math.abs(y) - raio(x), -2.4 - x, x - 5.6) }
  const disco = caixa(-5, -2.7, -3.4, 2.7, 0.4)
  for (const f of [cabo, disco]) cena.sombras.push(contato(levada(f, q), 0.3), { forma: levada(f, q), z: 4, forca: 0.28 })
  const por = porNoLugar(c, cena, q)
  const redondo = (r: (x: number) => number): Risco => (px, py, s) => {
    s[3] += claridade(luz, 0, inclinacaoDoRolo(py / Math.max(0.5, r(px))) * 0.75)
  }
  por(cabo, liso(MADEIRA_DO_SINETE), { tabua: 0, bisel: 0.4, contorno: 0.24, metal: 0.1, semente: sem, textura: noLugar(q, redondo(raio)) })
  por(caixa(-3.5, -1.5, -2, 1.5, 0.4), { classe: 'metal', rgb: LATAO }, { bisel: 0.2, contorno: 0.24, metal: 0.14, semente: sem + 1, textura: noLugar(q, redondo(() => 1.5)) })
  por(disco, { classe: 'metal', rgb: LATAO }, { bisel: 0.3, contorno: 0.26, metal: 0.16, tom: 0.98, semente: sem + 2, textura: noLugar(q, redondo(() => 3)) })
  por(caixa(-5.7, -2, -4.9, 2.1, 0.4), liso([0xa0, 0x42, 0x38]), { tabua: 0, bisel: 0.4, contorno: 0.2, semente: sem + 3 })
}

/** O bastão de lacre: a vareta vermelha com a ponta queimada. */
function bastaoDeLacre(c: ContextoDoMovel, cena: Cena, q: Lugar, meio: number, sem: number): void {
  const forma = caixa(-meio, -1.05, meio, 1.05, 0.5)
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.sombras.push(contato(levada(forma, q), 0.3), { forma: levada(forma, q), z: 2, forca: 0.26 })
  porNoLugar(c, cena, q)(forma, liso([0xa8, 0x48, 0x3c]), {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.22,
    semente: sem,
    projeta: { dist: 0.9, forca: 0.32, suave: 0.6 },
    textura: noLugar(q, (px, py, s) => {
      s[3] += claridade(luz, 0, inclinacaoDoRolo(py / 1.3) * 0.5)
      if (px < -meio + 1.8) s[3] -= 0.3 * Math.min(1, (-meio + 1.8 - px) * 0.8)
    }),
  })
}

// ---------- a bola de papel ----------

/** Quantas facetas a bola de papel mostra e quantas quinas tem o contorno: poucas e retas, senão vira pedra. */
const FACETAS = 8
const QUINAS = 8

/** O papel amassado numa bola: chapas de rumos diferentes, cada uma com uma luz só, e o risco fino da dobra entre elas. */
function bolaDePapel(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  const luz = luzNaCoisa(c.giro, 0)
  const chapas = Array.from({ length: FACETAS }, (_, i) => {
    const a = i * 2.4 + hash(i, sem, 551)
    const longe = r * Math.sqrt((i + 0.3) / FACETAS) * 0.95
    const [sx, sy] = [Math.cos(a) * longe, Math.sin(a) * longe]
    return { sx, sy, gx: -(sx / r) * 0.7 + (hash(i, sem, 552) - 0.5) * 0.7, gy: -(sy / r) * 0.7 + (hash(i, sem, 553) - 0.5) * 0.7 }
  })
  const bola = poligono(Array.from({ length: QUINAS }, (_, i): Ponto => {
    const a = ((i + (hash(i, sem, 555) - 0.5) * 0.6) / QUINAS) * Math.PI * 2
    const longe = r * (0.84 + 0.3 * hash(i, sem, 554))
    return [x + Math.cos(a) * longe, y + Math.sin(a) * longe]
  }))
  cena.sombras.push(contato(bola, 0.32), { forma: bola, z: r * 1.6, forca: 0.28 })
  cena.partes.push(c.peca(bola, liso(PAPEL), {
    tabua: 0,
    bisel: 0,
    contorno: 0.12,
    semente: sem,
    projeta: { dist: r * 0.7, forca: 0.36, suave: 1 },
    textura: (_u, _v, px, py, _p, s, escala) => {
      let [perto, segundo] = [Infinity, Infinity]
      let qual = chapas[0]
      for (const f of chapas) {
        const d = Math.hypot(px - x - f.sx, py - y - f.sy)
        if (d < perto) {
          segundo = perto
          perto = d
          qual = f
        } else if (d < segundo) segundo = d
      }
      s[3] = Math.max(-0.26, Math.min(LUZ_MAXIMA_DO_PAPEL, claridade(luz, qual.gx, qual.gy))) - 0.12 * traco((segundo - perto) / 2, 0.22, escala)
    },
  }))
}

/** O esboço numa folha: o sol de rosto em branco, com os raios compridos e curtos, e a linha do chão embaixo. */
const esboco: Risco = (px, py, s, escala) => {
  const [x, y] = [px, py + 1.4]
  const longe = Math.hypot(x, y)
  if (longe < 5) {
    const a = Math.atan2(y, x)
    const q = Math.abs(a / (Math.PI / 4) - Math.round(a / (Math.PI / 4)))
    // Oito raios em cunha, um comprido e um curto.
    const comprido = Math.round(a / (Math.PI / 4)) % 2 === 0
    const alcance = comprido ? 4.2 : 3.4
    const raio = q * (Math.PI / 4) * longe - 0.75 * (1 - (longe - 2) / (alcance - 2))
    if (longe > 2.3 && longe < alcance) tingir(s, TINTA, 0.8 * traco(raio + 0.4, 0.4 + Math.max(0, -raio - 0.4), escala))
    tingir(s, TINTA, 0.85 * traco(longe - 1.7, 0.36, escala))
  }
  if (Math.abs(px) < 3.6) tingir(s, TINTA, 0.7 * Math.max(traco(py - 4.1, 0.34, escala), Math.abs(px) < 2.2 ? traco(py - 5.3, 0.34, escala) : 0))
}

// ---------- as três ----------

const ROLO: Rolo = { x: -0.6, y: -1.2, ang: -0.3, meio: 13.6, r: 3.5, sem: 9341, bocas: [1], beira: 0.2 }

export const versoesDosPapeisETinteiro: VersoesDesenhadas = {
  lacre: (c, movel) => {
    noTamanho(c, movel, PEGADA_DOS_PAPEIS, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      folhaEscrita(c, cena, { x: -5.4, y: -0.4, ang: 0.2, a: 7, b: 8.6, cor: PAPEL_DO_MEIO, sem: 9301, cantos: [[1, -1, 0.9]] }, 7)
      cartaLacrada(c, cena, { x: -4.6, y: 1.8, ang: -0.13, a: 9.2, b: 6, sem: 9311 })
      sinete(c, cena, { x: 10.6, y: -3.6, ang: -0.85 }, 9321)
      bastaoDeLacre(c, cena, { x: 11.2, y: 6.2, ang: 0.32 }, 4.3, 9331)
    })
  },
  espalhadas: (c, movel) => {
    noTamanho(c, movel, PEGADA_DOS_PAPEIS, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      folhaEscrita(c, cena, { x: -9.4, y: -1.4, ang: -0.46, a: 4.9, b: 6.7, cor: PAPEL_DE_BAIXO, sem: 9351, cantos: [[-1, -1, 0.8]] }, 5)
      folhaEscrita(c, cena, { x: 9.4, y: 2, ang: 0.56, a: 4.9, b: 6.7, cor: PAPEL_DO_MEIO, sem: 9352, cantos: [[1, 1, 0.9]] }, 5)
      folhaEscrita(c, cena, { x: 1.4, y: -4.2, ang: 1.42, a: 4.9, b: 6.7, cor: PAPEL_DO_MEIO, sem: 9353 }, 4)
      folhaEscrita(c, cena, { x: -4.4, y: 3.2, ang: 0.3, a: 5, b: 6.8, sem: 9354, cantos: [[-1, 1, 1]] }, 5, 0.7)
      folhaSolta(c, cena, { x: 4.6, y: 2.6, ang: -0.2, a: 5.2, b: 6.9, sem: 9355, cantos: [[1, -1, 0.9]], riscos: [esboco] })
      bolaDePapel(c, cena, 12.4, -7, 3.6, 9356)
    })
  },
  pergaminho: (c, movel) => {
    noTamanho(c, movel, PEGADA_DOS_PAPEIS, (cena) => {
      cena.corDoPiso = ESCURO_DA_TINTA
      folhaEscrita(c, cena, { x: 1.2, y: 1.4, ang: 0.12, a: 9, b: 6.8, cor: PAPEL_DO_MEIO, sem: 9361, cantos: [[1, 1, 1]] }, 5)
      const por = rolo(c, cena, ROLO)
      voltaDaFita(c, por, ROLO, -0.5, 1, VERMELHO_DA_FITA)
      laco(por, -0.5, 0.4, 0.3, 1, VERMELHO_DA_FITA, 9345)
      tinteiro(c, cena, 12.8, 6.4, 3.1, 9364)
    })
  },
}
