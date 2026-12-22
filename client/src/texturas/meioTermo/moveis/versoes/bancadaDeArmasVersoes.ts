/**
 * As VERSÕES da bancada de armas (22/12/2026, item 16 do goal): a 1ª, a de loja, com tudo em fila, é o desenho de
 * `../bancadaDeArmas.ts`.
 *
 * - `arsenal`: as mesmas armas jogadas, uma por cima da outra, e o pano jogado num canto.
 * - `cavalete`: duas travessas entre dois pés, a prateleira por baixo, seis espadas atravessadas e um encaixe vazio.
 * - `cavaleteVazio`: só a madeira, os encaixes de pano e os pinos em pé dos dois lados deles.
 * - `guarda`: a mesa de quem largou o turno: quatro espadas, a pedra de amolar e o pano de limpar, dobrado.
 */
import { caixa, elipse, uniao } from '../formas'
import { contato, ruido, type MaterialDaPeca } from '../motor'
import { QUARTO, type ContextoDoMovel } from '../contexto'
import { madeiraCrua, mancha } from '../apoioDosCaixotes'
import { claridade, liso, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { cravo, ESCURO_DO_FERRO, type Posto } from '../apoioDasMiudezasDeMesa'
import { ADAGA, besta, contida, espada, ESPADA, ESPADA_FINA, ESPADA_LARGA, machado, postaEm, type Arsenal, type Feitio } from '../apoioDasArmas'
import { CAL, polido } from '../apoioDosEscudos'
import { cestoDeCabos, escudoNaMesa, naMesa, PEGADA_DA_BANCADA } from '../bancadaDeArmas'
import type { VersoesDesenhadas } from '.'

// ---------- o que mais fica na mesa ----------

/** A barra de cal que corre a `ate` px da beira: é ela, mais que a dobra, que diz pano. */
function barra(s: Float32Array, ate: number, escala: number): void {
  tingir(s, CAL, 0.72 * traco(ate - 2, 0.42, escala))
}

/** A trama e o sujo do pano. */
function trama(px: number, py: number, sem: number): number {
  return ruido(px * 0.5 + sem, py * 0.5) * 0.09 + Math.sin((px + py) * 2.6) * 0.012
}

/** O pano jogado na mesa, com um canto virado: o avesso é mais escuro. Todo amassado, ele lia como carne. */
function panoJogado(q: Arsenal, posto: Posto, pano: MaterialDaPeca, sem: number): void {
  const { por, sombra, luz, pintada } = postaEm(q, posto)
  const forma = mancha([[-12.4, -6.6], [-6, -5.6], [1, -6.4], [6.4, -7], [9.4, -2.4], [12.2, 1.4], [11.4, 6.6], [4.6, 5.8], [-2, 7], [-9.4, 6.4], [-10.6, 0]])
  sombra(forma, 2)
  por(forma, pano, {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.2,
    semente: sem,
    textura: pintada((px, py, s, escala) => {
      barra(s, -forma.d(px, py), escala)
      const onda = 0.26 * Math.cos(px * 0.42 + py * 0.24 + 1.7 * Math.sin(py * 0.2))
      s[3] += contida(claridade(luz, onda, onda * 0.5)) + trama(px, py, sem)
    }),
  })
  const canto = mancha([[6.2, -7], [9.6, -3], [12, 1.2], [8.6, 0.6], [4.4, 0.2], [4.6, -3.6]])
  por(canto, pano, {
    tabua: 0,
    bisel: 1.1,
    contorno: 0.2,
    tom: 0.8,
    semente: sem + 1,
    projeta: { dist: 1.5, forca: 0.42, suave: 0.8 },
    textura: pintada((px, py, s) => {
      s[3] += claridade(luz, 0.2, -0.2) + trama(px, py, sem)
    }),
  })
}

/** O pano de limpar lâmina, dobrado em três: as camadas aparecem em degrau de um lado, a barra atravessa a de cima. */
function panoDobrado(q: Arsenal, posto: Posto, pano: MaterialDaPeca, sem: number): void {
  const { por, sombra, pintada } = postaEm(q, posto)
  sombra(caixa(-10, -6.4, 10, 6.6, 1.4), 3.4)
  const CAMADAS: readonly (readonly [number, number, number])[] = [[10, 6.6, 0.8], [9, 5.5, 0.9], [8, 4.3, 1.02]]
  CAMADAS.forEach(([direita, baixo, tom], i) => {
    const deCima = i === CAMADAS.length - 1
    por(caixa(-10 + i * 0.2, -6.4 + i * 0.2, direita, baixo, 1.5), pano, {
      tabua: 0,
      bisel: deCima ? 1.5 : 0.9,
      contorno: 0.22,
      tom,
      semente: sem + i,
      projeta: { dist: 0.9, forca: 0.36, suave: 0.6 },
      textura: pintada((px, py, s, escala) => {
        if (deCima) tingir(s, CAL, 0.72 * Math.max(traco(px - 4.8, 0.55, escala), traco(px - 2.9, 0.3, escala)))
        s[3] += trama(px, py, sem + i) + (deCima ? 0.06 * Math.cos(px * 0.3 + 0.6) : 0)
      }),
    })
  })
}

/** A pedra de amolar no berço de madeira, com o risco de tanto passar lâmina. */
function pedraDeAmolar(q: Arsenal, posto: Posto, sem: number): void {
  const { por, sombra, pintada } = postaEm(q, posto)
  sombra(caixa(-9, -3.4, 9, 3.4, 0.8), 3.4)
  por(caixa(-9, -3.4, 9, 3.4, 0.8), q.cabo, { tabua: 0, bisel: 1, contorno: 0.24, tom: 0.92, semente: sem })
  por(caixa(-7, -2.2, 7, 2.2, 0.6), liso([0x9c, 0xa0, 0x9c]), {
    bisel: 0.6,
    contorno: 0.24,
    semente: sem + 1,
    projeta: { dist: 0.8, forca: 0.36, suave: 0.5 },
    textura: pintada((px, py, s) => {
      s[3] += ruido(px * 0.9, py * 0.9 + 4) * 0.16 - 0.16 * Math.exp(-((py / 1.1) ** 2)) * Math.max(0, 1 - (px / 6.4) ** 4)
    }),
  })
}

// ---------- o cavalete ----------

/** A altura das travessas (px): a da mesa. */
const ALTURA_DO_CAVALETE = 28
/** As duas travessas (y do meio, meia largura): a de trás segura a guarda, a da frente, a lâmina. */
const TRAVESSAS: readonly number[] = [-4.4, 9]
const MEIA_TRAVESSA = 2.8
/** O quanto a sombra da travessa anda até cair na prateleira (px): a do chão, na mesma inclinação. */
const SOBRE_A_PRATELEIRA = 6.6
/** Onde ficam os sete encaixes e qual deles está vazio. */
const ENCAIXES: readonly number[] = [-57, -38, -19, 0, 19, 38, 57]
const VAZIO = 19

/** As duas tábuas da prateleira de baixo (de y, até y): sem ela, duas travessas entre dois pés liam como trilho de trem. */
const PRATELEIRA: readonly (readonly [number, number])[] = [[-11.6, 1.2], [2.2, 14.8]]
const ALTURA_DA_PRATELEIRA = 7

/** O cavalete sem nada em cima: a prateleira de baixo, os pés, as travessas e as chapas que as prendem. */
function cavaleteDeMadeira(c: ContextoDoMovel, q: Arsenal): void {
  const { cena } = q
  const mad = c.m.madeira
  const { por } = postaEm({ c, cena }, { x: 0, y: 0, ang: 0 })
  const pes = [-75.4, 75.4].map((x) => caixa(x - 4.2, -19.4, x + 4.2, 19.4, 1.2))
  const prateleira = PRATELEIRA.map(([y0, y1]) => caixa(-73, y0, 73, y1, 0.8))
  const travessas = TRAVESSAS.map((y) => caixa(-82.6, y - MEIA_TRAVESSA, 82.6, y + MEIA_TRAVESSA, 0.9))
  for (const pe of pes) cena.sombras.push(contato(pe, 0.36), { forma: pe, z: 5, forca: 0.3 })
  cena.sombras.push({ forma: prateleira.reduce(uniao), z: ALTURA_DA_PRATELEIRA, solta: true, forca: 0.26, suave: 1 })
  cena.sombras.push({ forma: travessas.reduce(uniao), z: ALTURA_DO_CAVALETE, solta: true, forca: 0.27, suave: 1.5 })
  prateleira.forEach((p, i) => por(p, mad, { tabua: 0, bisel: 0.8, contorno: 0.26, tom: 0.6 + 0.04 * i, semente: 9950 + i }))
  pes.forEach((pe, i) => por(pe, mad, { eixo: QUARTO, tabua: 0, bisel: 1.2, contorno: 0.24, tom: 0.84, semente: 9952 + i }))
  travessas.forEach((t, i) => por(t, mad, { tabua: 0, bisel: 1.1, contorno: 0.22, tom: 1.1, semente: 9955 + i, projeta: { dist: SOBRE_A_PRATELEIRA, forca: 0.44, suave: 1.3 } }))
  for (const x of [-75.4, 75.4]) {
    for (const [i, y] of TRAVESSAS.entries()) {
      por(caixa(x - 2.2, y - MEIA_TRAVESSA - 0.7, x + 2.2, y + MEIA_TRAVESSA + 0.7, 0.5), q.metal, { tabua: 0, bisel: 0.6, contorno: 0.26, metal: 0.12, semente: 9960 + i, projeta: { dist: 0.6, forca: 0.32, suave: 0.4 } })
      for (const lado of [-1.5, 1.5]) cravo(por, x, y + lado, 0.6, polido(q.metal, 138), 9964, 0.94)
    }
  }
}

/** Meia largura do vão de um encaixe e o raio do pino que o fecha de cada lado (px). */
const MEIO_VAO = 3.1
const PINO = 1.5

/** O encaixe: o pano enrolado na travessa, onde a lâmina apoia, entre dois pinos de madeira em pé. */
function encaixe(q: Arsenal, x: number, y: number, mad: MaterialDaPeca, pano: MaterialDaPeca, sem: number): void {
  const { por, pintada } = postaEm(q, { x, y, ang: 0 })
  por(caixa(-MEIO_VAO, -MEIA_TRAVESSA - 0.4, MEIO_VAO, MEIA_TRAVESSA + 0.4, 0.8), pano, {
    tabua: 0,
    bisel: 0.9,
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 0.6, forca: 0.3, suave: 0.5 },
    textura: pintada((px, py, s, escala) => {
      const volta = (px + py * 0.24) / 2.1
      s[3] += 0.1 * Math.cos((volta - Math.round(volta)) * Math.PI * 2) - 0.2 * traco((volta - Math.round(volta) - 0.5) * 2.1, 0.22, escala) + ruido(px * 0.6, py * 0.6 + sem) * 0.1 - 0.16 * Math.max(0, 1 - Math.abs(px) / 1.6)
    }),
  })
  for (const lado of [-1, 1]) por(elipse(lado * (MEIO_VAO + 0.9), 0, PINO, PINO), mad, { tabua: 0, bisel: 0.9, contorno: 0.26, tom: 1.36, semente: sem + 1, projeta: { dist: 2.6, forca: 0.46, suave: 0.7 } })
}

function cavalete(c: ContextoDoMovel, q: Arsenal): void {
  cavaleteDeMadeira(c, q)
  for (const [i, x] of ENCAIXES.entries()) for (const [j, y] of TRAVESSAS.entries()) encaixe(q, x, y, c.m.madeira, c.m.pano, 9970 + i * 2 + j)
}

// ---------- as versões ----------

function comBancada(semente: number, desenhar: (c: ContextoDoMovel, q: Arsenal) => void): VersoesDesenhadas[string] {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DA_BANCADA, (alvo) => {
      const q: Arsenal = semente > 0 ? naMesa(c, alvo, semente) : { c, cena: alvo, metal: c.m.metal, cabo: madeiraCrua(c.m.madeira), emCima: true, doChao: ALTURA_DO_CAVALETE }
      desenhar(c, q)
    })
  }
}

export const versoesDaBancadaDeArmas: VersoesDesenhadas = {
  arsenal: comBancada(9802, (c, q) => {
    cestoDeCabos(q, { x: -71, y: -6.6, ang: 0.9 }, 9, 10140)
    escudoNaMesa(q, { x: -49, y: 0.6, ang: 0.7 }, c.m.pano, 10000)
    espada(q, { x: -31, y: 8.6, ang: Math.PI - 0.1, k: 0.92 }, ESPADA, 10040)
    espada(q, { x: -21.4, y: -4.6, ang: 0.24, k: 0.92 }, ESPADA_LARGA, 10050)
    panoJogado(q, { x: 66.6, y: 7.2, ang: -0.16 }, c.m.pano, 10060)
    espada(q, { x: 12, y: 1.6, ang: -0.42, k: 0.92 }, ESPADA_FINA, 10070)
    espada(q, { x: 1.6, y: -12, ang: 0.06, k: 0.94 }, ADAGA, 10120)
    machado(q, { x: 27, y: 10.4, ang: 0.02, k: 0.86 }, 10080)
    besta(q, { x: 53, y: -4, ang: 0.3, k: 0.88 }, 10100)
    espada(q, { x: 54.6, y: 9.6, ang: Math.PI - 0.24, k: 0.94 }, ADAGA, 10130)
    espada(q, { x: 36, y: -8.2, ang: Math.PI + 0.14, k: 0.92 }, ESPADA, 10090)
  }),
  cavalete: comBancada(0, (c, q) => {
    cavalete(c, q)
    const feitios: readonly Feitio[] = [ESPADA, ESPADA_LARGA, ESPADA_FINA, ESPADA_LARGA, ESPADA, ESPADA_FINA]
    ENCAIXES.filter((x) => x !== VAZIO).forEach((x, i) => {
      espada(q, { x, y: 0.4, ang: QUARTO + (i % 3 === 1 ? 0.03 : -0.02), k: 0.8 }, feitios[i], 10200 + 9 * i)
    })
  }),
  cavaleteVazio: comBancada(0, cavalete),
  guarda: comBancada(9804, (c, q) => {
    panoDobrado(q, { x: 61.4, y: 3.8, ang: 0.16 }, c.m.pano, 10300)
    pedraDeAmolar(q, { x: -66.4, y: -5.4, ang: 0.16 }, 10310)
    espada(q, { x: -33, y: 7.6, ang: 0.12, k: 0.96 }, ESPADA, 10320)
    espada(q, { x: -27, y: -4.6, ang: Math.PI - 0.24, k: 0.96 }, ESPADA_LARGA, 10330)
    espada(q, { x: 24, y: -7.4, ang: 0.1, k: 0.96 }, ESPADA_FINA, 10340)
    espada(q, { x: 22, y: 4.4, ang: Math.PI + 0.34, k: 0.96 }, ESPADA, 10350)
    const pingos = postaEm(q, { x: -58, y: 7.4, ang: 0 })
    for (const [x, y, r] of [[0, 0, 1.1], [3.4, 1.4, 0.7], [-3, 2, 0.6]]) pingos.por(elipse(x, y, r, r * 0.8), liso([0x5c, 0x46, 0x34]), { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.5, semente: 10360 })
  }),
}
