/**
 * As VERSÕES do balcão em L (22/12/2026, família "Balcão e fogo da taverna"). A 1ª, `taverna`, é a de partida e mora em
 * `../balcaoEmL.ts`. O que muda é o ofício, e se vê no que está em cima:
 *
 * - `semBanquetas`: o tampo enche a pegada, com a portinhola de quem serve (as dobradiças de latão) e o pano dobrado;
 * - `recepcao`: a da hospedaria, com o livro de hóspedes, a pena no tinteiro, a sineta, as chaves e a vela;
 * - `oficina`: a bancada, com a morsa, o serrote na tábua riscada, o martelo, o formão e as aparas;
 * - `quina`: a virada em curva, de aduelas em leque, com as duas pontas cortadas retas: encolhida, emenda dois balcões
 *   retos.
 */
import { hash, type Rgb } from '../../../ruido'
import type { VersoesDesenhadas } from '.'
import { materialDaPeca, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { anel, caixa, capsula, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { mancha, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { claridade, folhaSolta, inclinacaoDoRolo, liso, pena, tingir, tinteiro, traco, VERMELHO_DA_FITA, type Risco } from '../apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, FERRO, formao, LATAO, martelo, prego, serrote, torneado, type Posto } from '../apoioDasMiudezasDeMesa'
import { livroAbertoNaMesa, paginaDeTexto } from '../livroAberto'
import { passo } from '../fossoDeArena'
import { canecaDeEstanho, noTampo } from '../apoioDoBalcaoEFogo'
import { aoLongo, livreNo, marcaMolhada, MEIO_DO_TAMPO, noBalcao, noBraco, RAIO_DA_CANECA, tampoEmL, velaNoPrato, type Braco, type Planta } from '../balcaoEmL'

const noTampoInteiro = (sem: number, desenhar: (c: ContextoDoMovel, cena: Cena, planta: Planta) => void): MontarMovel => (c, cena) => noBalcao(c, cena, 0, (alvo, planta) => {
  tampoEmL(c, alvo, planta, sem)
  desenhar(c, alvo, planta)
})

/** O rumo do comprido de um braço (rad). */
const rumo = (qual: Braco): number => (qual === 'longo' ? 0 : QUARTO)

/** Um ponto do tampo: a fração do braço e o desvio do meio dele (px, positivo para o salão). */
const noMeio = (planta: Planta, qual: Braco, fracao: number, de: number): Ponto => aoLongo(planta, qual, fracao, MEIO_DO_TAMPO + de)

/** Um lugar no tampo, com o giro dado a partir do comprido do braço. */
function lugarNo(planta: Planta, qual: Braco, fracao: number, de: number, ang: number): Lugar {
  const [x, y] = noMeio(planta, qual, fracao, de)
  return { x, y, ang: rumo(qual) + ang }
}

// ---------- sem banquetas ----------

/** A largura da portinhola (px): meia casa e pouco, o que um corpo passa. */
const PORTINHOLA = 34

/** A portinhola do balcão: as duas frestas de través, as dobradiças de latão de um lado e a argola do outro. */
function portinhola(c: ContextoDoMovel, cena: Cena, planta: Planta, qual: Braco, ao: number, sem: number): void {
  const [x, y] = noBraco(planta, qual, ao, planta.f / 2)
  const { por } = coisaEm(c, cena, { x, y, ang: rumo(qual) })
  const [h, m] = [planta.f / 2, PORTINHOLA / 2]
  const madeira = c.m.madeira
  // A tampa é outra tábua, com o veio de través: levanta inteira.
  for (const lado of [-1, 1]) por(caixa(lado * m - 0.9, -h + 0.2, lado * m + 0.9, h - 0.2), madeira, { bisel: 0, contorno: 0, tom: 0.46, semente: sem + lado + 1 })
  por(caixa(-m + 0.9, -h + 0.3, m - 0.9, h - 0.3, 0.8), madeira, { eixo: QUARTO, tabua: PORTINHOLA / 4 + 0.2, bisel: 1.5, contorno: 0.16, tom: 1.07, semente: sem + 3 })
  for (const [i, lado] of [-1, 1].entries()) {
    const de = lado * h * 0.5
    // A dobradiça de tira: a chapa que entra na tampa, o pino na fresta e o rabo no balcão.
    por(poligono([[-m - 7, de - 1.9], [-m, de - 2.4], [-m + 9.4, de - 1.5], [-m + 11, de], [-m + 9.4, de + 1.5], [-m, de + 2.4], [-m - 7, de + 1.9]]), LATAO, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.05, tom: 0.92, semente: sem + 4 + i, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
    por(capsula(-m, de - 2.2, -m, de + 2.2, 1.25), LATAO, { tabua: 0, bisel: 1.1, contorno: 0.28, metal: 0.04, tom: 0.9, semente: sem + 6 + i, projeta: { dist: 0.7, forca: 0.34, suave: 0.5 } })
    for (const px of [-m - 4.6, -m + 5.4]) cravo(por, px, de, 0.7, LATAO, sem + 8 + i, 0.98)
  }
  por(anel(m - 6, 0, 3.4, 3.4, 2.2, 2.2), LATAO, { tabua: 0, bisel: 0.9, contorno: 0.28, metal: 0.1, tom: 1.04, semente: sem + 12, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
}

const LINHO: Rgb = [0xcb, 0xc1, 0xa8]
const LISTRA: Rgb = [0x9a, 0x54, 0x4e]

/** O pano de prato dobrado em dois, com as listras na barra e uma ponta que escorregou. */
function panoDobrado(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra, luz, pintada } = coisaEm(c, cena, posto)
  const baixo = mancha([[-12.4, -5.4], [-4, -6.2], [6, -5.8], [12.6, -6.4], [13.4, 1], [12.8, 7], [3, 6.6], [-6, 7.4], [-12, 6.8], [-12.9, 0.4]])
  const cima = mancha([[-11.6, -5.2], [-3, -5.8], [6, -5.2], [11.4, -5.4], [11, 0.6], [10.4, 3.6], [2, 4.4], [-5, 3.8], [-11, 4.6], [-11.9, -0.6]])
  const dobra = pintada((px, py, s, escala) => {
    // Três ondas compridas e tortas: o pano que caiu dobrado, e não um cartão.
    const inc = 0.34 * Math.cos(px * 0.42 + py * 0.16 + sem) + 0.2 * ruido(px * 0.14 + sem, py * 0.2)
    s[3] += Math.min(0.03, 0.8 * claridade(luz, inc, inc * 0.24))
    for (const x of [-8.6, -6.4]) tingir(s, LISTRA, 0.78 * traco(px - x + 0.3 * Math.sin(py * 0.5), 0.62, escala))
  })
  sombra(baixo, 2.4)
  por(baixo, liso(LINHO), { tabua: 0, bisel: 0.9, contorno: 0.16, tom: 0.88, textura: dobra, semente: sem })
  por(cima, liso(LINHO), { tabua: 0, bisel: 1, contorno: 0.14, textura: dobra, semente: sem + 1, projeta: { dist: 1.4, forca: 0.34, suave: 1 } })
}

const semBanquetas = noTampoInteiro(12400, (c, cena, planta) => {
  const [longo, curto] = [livreNo(planta, 'longo'), livreNo(planta, 'curto')]
  if (curto > 54) portinhola(c, cena, planta, 'curto', Math.max(PORTINHOLA / 2 + 10, curto * 0.44), 12420)
  const caneca = (fracao: number, de: number, asa: number, dentro: 'espuma' | 'vazia', sem: number): void => {
    const [x, y] = noMeio(planta, 'longo', fracao, de)
    canecaDeEstanho(c, cena, { x, y, r: RAIO_DA_CANECA, asa, dentro, sem })
  }
  if (longo > 160) {
    marcaMolhada(c, cena, noMeio(planta, 'longo', 0.54, 3.4), 5.8, 12440)
    marcaMolhada(c, cena, noMeio(planta, 'longo', 0.605, -2.6), 5.8, 12441)
  }
  if (longo > 70) noTampo(c, cena, lugarNo(planta, 'longo', 0.27, 0.4, 0), (alvo) => panoDobrado(c, alvo, { x: 0, y: 0, ang: -0.16, k: 1.16 }, 12450))
  caneca(0.71, -1.8, -0.7, 'espuma', 12460)
  if (longo > 150) caneca(0.81, 2.4, 0.8, 'vazia', 12470)
})

// ---------- de recepção ----------

/** A sineta de mão, deitada: a boca aberta para um lado e o cabo de pau para o outro. */
function sineta(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra, luz, pintada } = coisaEm(c, cena, posto)
  const sino = mancha([[0.6, -1.8], [2.4, -3.1], [5, -3.7], [7.2, -4.6], [8.8, -6], [9.6, -6], [9.6, 6], [8.8, 6], [7.2, 4.6], [5, 3.7], [2.4, 3.1], [0.6, 1.8]])
  const cabo = poligono([[-11, -1.1], [-10.2, -1.9], [-7.6, -2], [-4, -1.2], [-0.4, -1.4], [-0.4, 1.4], [-4, 1.2], [-7.6, 2], [-10.2, 1.9], [-11, 1.1]])
  sombra(uniao(sino, cabo), 5)
  torneado(por, cabo, materialDaPeca('nogueira'), 1.8, sem, 1.16)
  const volume = pintada((px, py, s, escala) => {
    s[3] += Math.min(0.12, 0.9 * claridade(luz, 0, inclinacaoDoRolo(Math.max(-1, Math.min(1, py / (3 + px * 0.3))) * 0.9)))
    s[3] -= 0.2 * traco(px - 6.9, 0.4, escala)
  })
  por(sino, LATAO, { tabua: 0, bisel: 0.6, contorno: 0.24, metal: 0.04, tom: 1, textura: volume, semente: sem + 3, projeta: { dist: 2, forca: 0.4, suave: 1 } })
  por(caixa(8.7, -6, 10, 6, 0.6), LATAO, { tabua: 0, bisel: 0.6, contorno: 0.2, metal: 0.08, tom: 1.12, semente: sem + 4 })
}

/** Uma chave antiga com a etiqueta de madeira do quarto, amarrada por um cordão. */
function chaveDeQuarto(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const cabeca = anel(-5.2, 0, 2.7, 2.7, 1.35, 1.35)
  const haste = uniao(capsula(-2.6, 0, 6.6, 0, 0.85), poligono([[3.6, 0], [6.6, 0], [6.6, 3.4], [5.6, 3.4], [5.6, 2.3], [4.7, 2.3], [4.7, 3.4], [3.6, 3.4]]))
  const placa = poligono([[-16.4, -2.6], [-10.6, -3], [-8.9, -1.4], [-8.9, 1.4], [-10.6, 3], [-16.4, 2.6]])
  sombra(uniao(haste, uniao(cabeca, placa)), 1.6)
  por(placa, materialDaPeca('pinho'), { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 1.1, semente: sem })
  por(capsula(-13.6, -1.1, -13.6, 1.1, 0.5), liso([0x55, 0x44, 0x38]), { bisel: 0, contorno: 0, semente: sem + 1 })
  por(capsula(-9.8, 0, -6.4, 0, 0.5), liso([0xb4, 0x9c, 0x6d]), { bisel: 0.4, contorno: 0.24, semente: sem + 2 })
  for (const [i, forma] of [cabeca, haste].entries()) por(forma, LATAO, { tabua: 0, bisel: 0.8, contorno: 0.28, metal: 0.12, tom: 1, semente: sem + 3 + i, projeta: { dist: 0.8, forca: 0.4, suave: 0.5 } })
}

/** A coluna vermelha do livro de registro, que separa o nome do quarto. */
const colunaVermelha = (x: number): Risco => (px, py, s, escala) => { if (Math.abs(py) < 8.4) tingir(s, VERMELHO_DA_FITA, 0.5 * traco(px - x, 0.24, escala)) }

const recepcao = noTampoInteiro(12500, (c, cena, planta) => {
  const longo = livreNo(planta, 'longo')
  velaNoPrato(c, cena, noMeio(planta, 'curto', 0.24, -0.6), 12510)
  noTampo(c, cena, lugarNo(planta, 'longo', 0.42, 0.2, 0), (alvo) => {
    livroAbertoNaMesa(c, alvo, { capa: [0x6e, 0x3e, 0x38], riscos: [paginaDeTexto(-1, -7, 8, 12520), colunaVermelha(-5), paginaDeTexto(1, -7, 4, 12524, 0.4), colunaVermelha(8.4)], sem: 12528 })
  })
  const [px, py] = noMeio(planta, 'longo', 0.42, 0.2)
  noTampo(c, cena, { x: px + 21, y: py - 4.4, ang: 0 }, (alvo) => {
    tinteiro(c, alvo, 0, 0, 4.8, 12540)
    pena(c, alvo, { x: 0, y: 0, ang: 0 }, { bico: [0.4, 0.4], ponta: [25, 8.4], enverga: 2.4, larga: 7.4, sem: 12545 })
  })
  if (longo > 100) noTampo(c, cena, lugarNo(planta, 'longo', 0.13, 0, 0), (alvo) => {
    folhaSolta(c, alvo, { x: 0, y: 0, ang: -0.2, a: 8.4, b: 10.4, sem: 12550, riscos: [paginaDeTexto(-1, -6, 6, 12552, 0.5)] })
  })
  if (livreNo(planta, 'curto') > 66) {
    chaveDeQuarto(c, cena, { ...lugarNo(planta, 'curto', 0.72, 3.6, -3.5), k: 1.2 }, 12560)
    chaveDeQuarto(c, cena, { ...lugarNo(planta, 'curto', 0.75, -4, -2.86), k: 1.2 }, 12570)
  }
  if (longo > 125) sineta(c, cena, { ...lugarNo(planta, 'longo', 0.86, -0.4, -0.5), k: 1.24 }, 12580)
})

// ---------- de oficina ----------

const PO_DE_SERRA: Rgb = [0xc4, 0xa6, 0x77]

/** As aparas do formão: rolinhos claros, abertos para lados diferentes, que juntam onde se trabalha. */
function aparas(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, n: number, longe: number, sem: number): void {
  for (let i = 0; i < n; i += 1) {
    const rumoDela = hash(i, 1, sem) * Math.PI * 2
    const perto = longe * (0.2 + 0.8 * hash(i, 2, sem))
    const r = 1.7 + 1.3 * hash(i, 3, sem)
    const lugar: Lugar = { x: x + Math.cos(rumoDela) * perto, y: y + Math.sin(rumoDela) * perto * 0.7, ang: hash(i, 4, sem) * 6.28 }
    porNoLugar(c, cena, lugar)(menos(elipse(0, 0, r, r * 0.9), elipse(r * 0.42, 0.1, r * 0.86, r * 0.62)), liso(PO_DE_SERRA), { tabua: 0, bisel: r * 0.34, contorno: 0.16, tom: 1 + 0.12 * (hash(i, 5, sem) - 0.5), semente: sem + i, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
  }
}

/** O pó de serra no tampo, desfiado na beira. */
function poDeSerra(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, rx: number, ry: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.hypot((px - x) / rx, (py - y) / ry)
    const grao = ruido(px * 1.1 + sem, py * 1.1)
    s[5] = 0.86 * passo(0, 0.4, 0.72 - t + ruido(px * 0.2 + sem, py * 0.2) * 0.9 + grao * 0.5)
    s[3] += grao * 0.3
  }
  cena.partes.push(c.peca(elipse(x, y, rx * 1.3, ry * 1.3), liso(PO_DE_SERRA), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** A morsa: as duas bocas de ferro com o pau preso no meio, a rosca e a alavanca atravessada. */
function morsa(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const naBase = { dist: 1.8, forca: 0.42, suave: 0.9 } as const
  const escuro: MaterialDaPeca = { classe: 'metal', rgb: [0x58, 0x5c, 0x5e] }
  sombra(uniao(caixa(-10, -5.4, 3, 5.4, 1.6), capsula(3, 0, 15, 0, 1.6)), 6)
  por(caixa(-11, -4.6, 2, 4.6, 1.8), escuro, { tabua: 0, bisel: 1.4, contorno: 0.24, metal: 0.16, tom: 0.92, semente: sem })
  for (const [sx, sy] of [[-9.4, -3.1], [-9.4, 3.1]]) cravo(por, sx, sy, 0.9, FERRO, sem + 1, 1.4)
  por(capsula(1, 0, 15.6, 0, 1.45), ACO, { tabua: 0, bisel: 1.3, contorno: 0.24, metal: 0.3, tom: 0.96, semente: sem + 2, projeta: naBase })
  // O pau preso entre as bocas passa por cima da rosca.
  por(caixa(-3.4, -10.4, 0.2, 9.2, 0.5), materialDaPeca('pinho'), { eixo: QUARTO, tabua: 0, bisel: 0.9, contorno: 0.18, tom: 0.94, semente: sem + 3, projeta: naBase })
  por(caixa(-6.8, -6.8, -3.2, 6.8, 1), escuro, { tabua: 0, bisel: 1.3, contorno: 0.24, metal: 0.24, tom: 1.12, semente: sem + 4, projeta: naBase })
  por(caixa(0, -6.8, 3.8, 6.8, 1), escuro, { tabua: 0, bisel: 1.3, contorno: 0.24, metal: 0.24, tom: 1.16, semente: sem + 5, projeta: naBase })
  por(capsula(13.2, -6.2, 14.4, 6.2, 1), ACO, { tabua: 0, bisel: 0.9, contorno: 0.24, metal: 0.3, tom: 1.06, semente: sem + 6, projeta: naBase })
  for (const [px, py] of [[13.2, -6.2], [14.4, 6.2]]) por(elipse(px, py, 1.7, 1.7), ACO, { tabua: 0, bisel: 1.3, contorno: 0.24, metal: 0.22, tom: 0.96, semente: sem + 7 })
}

/** A tábua em que se trabalha: clara, com o risco do lápis e o corte do serrote já começado. */
function tabuaRiscada(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const tabua = menos(caixa(-26, -6, 26, 6, 0.6), caixa(9.5, -6.4, 10.5, 1.8))
  sombra(tabua, 2.6)
  por(tabua, materialDaPeca('pinho'), { tabua: 0, bisel: 0.9, contorno: 0.18, tom: 1.03, semente: sem })
  por(capsula(10, 1.8, 10, 5.6, 0.36), liso([0x5c, 0x54, 0x50]), { bisel: 0, contorno: 0, alfa: 0.75, semente: sem + 1 })
  por(capsula(-14, -5.6, -14, 5.6, 0.36), liso([0x5c, 0x54, 0x50]), { bisel: 0, contorno: 0, alfa: 0.7, semente: sem + 2 })
}

/** Os pregos espalhados perto do martelo: juntos, em rumos diferentes. */
const PREGOS: readonly (readonly [number, number, number])[] = [[0, 0, 0.3], [4.4, 3, 1.9], [-3.4, 4.6, 2.7], [6.6, -2.4, 1], [1.4, 6.8, 0.1]]

const oficina = noTampoInteiro(12600, (c, cena, planta) => {
  const cabo = materialDaPeca('cerejeira')
  const longo = livreNo(planta, 'longo')
  const [sx, sy] = noMeio(planta, 'longo', 0.44, 0.6)
  poDeSerra(c, cena, [sx + 10, sy + 5], 15, 7.4, 12610)
  // A tábua tem quase uma casa: na bancada curta fica só o serrote.
  if (longo > 60) tabuaRiscada(c, cena, { x: sx, y: sy, ang: -0.1 }, 12620)
  serrote(c, cena, { x: sx + 11, y: sy - 0.4, ang: -0.62, k: 1.34 }, cabo, 12630)
  if (longo > 130) {
    martelo(c, cena, { ...lugarNo(planta, 'longo', 0.12, 0.6, -0.62), k: 1.56 }, cabo, 12640)
    const [nx, ny] = noMeio(planta, 'longo', 0.225, -4)
    PREGOS.forEach(([dx, dy, ang], i) => prego(c, cena, { x: nx + dx, y: ny + dy, ang, k: 1.5 }, 12650 + i))
  }
  if (longo > 100) {
    formao(c, cena, { ...lugarNo(planta, 'longo', 0.82, -1.4, 0.5), k: 1.56 }, cabo, 12660)
    aparas(c, cena, noMeio(planta, 'longo', 0.95, 3.4), 9, 9, 12670)
  }
  const [mx, my] = noMeio(planta, 'curto', 0.42, 0)
  if (livreNo(planta, 'curto') < 60) return
  morsa(c, cena, { x: mx, y: my, ang: QUARTO, k: 1.16 }, 12690)
  aparas(c, cena, [mx - 4, my - 19], 5, 6, 12700)
})

// ---------- só a quina ----------

const quina: MontarMovel = (c, cena) => noBalcao(c, cena, 0, (alvo, planta) => tampoEmL(c, alvo, planta, 12800, 'redonda'))

export const versoesDoBalcaoEmL: VersoesDesenhadas = { semBanquetas, recepcao, oficina, quina }
