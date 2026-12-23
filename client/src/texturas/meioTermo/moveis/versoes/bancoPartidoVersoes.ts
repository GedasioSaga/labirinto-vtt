/**
 * VERSÕES DO BANCO COMPRIDO ESTRAGADO (22/12/2026): o caído de costas, o sem encosto, com uma tábua solta, e o queimado
 * numa ponta. O partido ao meio é o `bancoPartido.ts`, com o corte do banco e as medidas. O id de cada uma é o que o mapa
 * grava.
 */
import { hash, limitar01, misturar, type Rgb } from '../../../ruido'
import { elipse, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { PREGO, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { noTamanho, tingir, traco, type Risco } from '../apoioDosLivrosEPapeis'
import {
  contornoDaPrancha, derrubar, ESCURO_DO_GASTO, OLHO_LONGE, pau, porBlocos, veioDeAnos, type Bloco, type Face, type Ponto3,
} from '../apoioDosMoveisGastos'
import { curvaMole } from '../apoioDaHortaEQuintal'
import { folhaSeca } from '../apoioDasCadeirasEBancos'
import {
  ALTO_DO_ENCOSTO, faixa, FAIXAS, madeiraDoBanco, noMovel, PEGADA_DO_BANCO, poeira, porCabeceira, porLascas, porTabuaDoBanco, quebraDe, sombraDoBanco, type Trecho,
} from '../bancoPartido'

// ---------- caído de costas ----------

/** O banco em pé, em blocos (px): meio comprimento, meia fundura, o assento e o alto do encosto, e o quanto ele se deita. */
const MEIO = 77
const FUNDO = 9.6
const ASSENTO = 13.6
const TOPO = 37.2
const RECLINA = 3
const PARA_CIMA: Ponto3 = [0, 0, 1]
const DE_LADO: Ponto3 = [1, 0, 0]
const noEncosto = (x: number, z: number, alem = 0): Ponto3 => [x, -FUNDO - (RECLINA * (z - ASSENTO)) / (TOPO - ASSENTO) + alem, z]
/** As tábuas do encosto: o alto do meio de cada uma e a meia largura. A de cima é o corrimão, mais claro. */
const DO_ENCOSTO: readonly (readonly [number, number, number])[] = [[19.6, 3, 0.98], [27.6, 3.2, 1.04], [35.6, 2.9, 1.22]]

/** Onde a tábua do meio do encosto partiu na queda (px): falta o pedaço entre os dois. */
const VAO_DA_RIPA = [16, 35] as const
/** A quebra da ripa: quanto cada dente passa da ponta e em que altura dela (parte da meia largura). */
const DENTES: readonly Ponto[] = [[4.6, -0.7], [1.4, -0.3], [6.8, 0.1], [2, 0.5], [3.8, 0.9]]

/** A ponta partida de uma ripa: os dentes claros que saem da face que se vê. `lado` = de que ponta. */
function pontaPartida(c: ContextoDoMovel, cena: Cena, mat: MaterialDaPeca, lado: 1 | -1): (face: Face) => void {
  return (face) => {
    if (face.qual !== 'w+' && face.qual !== 'w-') return
    const { a, b } = face
    const pontos = [[-0.6, -1], ...DENTES, [-0.6, 1]].map(([fora, v]): Ponto => face.ponto(lado * (a + fora), v * b * 0.94))
    cena.partes.push(c.peca(poligono(pontos), quebraDe(mat), { eixo: face.eixo, tabua: 0, bisel: 0.5, contorno: 0.2, tom: Math.min(1, face.tom), semente: 221 }))
  }
}

/** O banco inteiro em blocos, de pé, com a ripa do meio do encosto já partida. */
function blocosDoBanco(c: ContextoDoMovel, cena: Cena, mat: MaterialDaPeca): Bloco[] {
  const blocos: Bloco[] = []
  for (const x of [-MEIO + 2.4, MEIO - 2.4]) {
    // A cabeceira: a tábua larga em pé que faz o pé do banco, e o montante do encosto. De costas no chão, são os dois pés no ar.
    blocos.push({ c: [x, 0.6, ASSENTO / 2], u: [0, 0, ASSENTO / 2], v: [0, FUNDO, 0], w: [2.2, 0, 0], mat, sem: 211, tom: 1.06 })
    blocos.push(pau(noEncosto(x, ASSENTO - 2, 0.6), noEncosto(x, TOPO + 1.4, 0.6), 2.4, 1.8, DE_LADO, { mat, sem: 212, tom: 1.1, sobe: 1 }))
  }
  // A travessa entre os pés e o pé do meio, mais estreito.
  blocos.push(pau([-MEIO + 3, 1, 5], [MEIO - 3, 1, 5], 1.6, 1.1, PARA_CIMA, { mat, sem: 213, tom: 0.98 }))
  blocos.push({ c: [0, 0.6, ASSENTO / 2], u: [0, 0, ASSENTO / 2], v: [0, FUNDO - 3, 0], w: [1.8, 0, 0], mat, sem: 214, tom: 1 })
  for (const [y, m, k] of [[-FUNDO + 4.7, 4.8, 0], [FUNDO - 4.3, 4.8, 1]]) blocos.push({ c: [0, y, ASSENTO + 1.2], u: [MEIO, 0, 0], v: [0, m, 0], w: [0, 0, 1.3], mat, sem: 215 + k, tom: 1.06 })
  DO_ENCOSTO.forEach(([z, m, tom], i) => {
    const ripa = (de: number, ate: number): Bloco => pau(noEncosto(de, z), noEncosto(ate, z), m, 1.1, PARA_CIMA, { mat, sem: 217 + i, tom })
    if (i !== 1) blocos.push(ripa(-MEIO, MEIO))
    else blocos.push({ ...ripa(-MEIO, VAO_DA_RIPA[0]), enfeite: pontaPartida(c, cena, mat, 1) }, { ...ripa(VAO_DA_RIPA[1], MEIO), enfeite: pontaPartida(c, cena, mat, -1) })
  })
  return blocos
}

/**
 * CAÍDO: tombado para trás. O encosto está no chão, com uma ripa partida, o assento virou uma parede baixa que faz sombra
 * nele, e as duas cabeceiras e o pé do meio estão no ar. Os pés ficam para CIMA na tela: para baixo, o desenho lia como
 * um banco em pé visto de frente.
 */
const caido: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_BANCO, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const mat = madeiraDoBanco(c)
    porBlocos(c, nova, derrubar(blocosDoBanco(c, nova, mat), { tomba: 1.38, rola: 0, vira: Math.PI + 0.04, y: 0.6 }), OLHO_LONGE)
    porLascas(c, nova, mat, [[-25, 15.6, 5, 0.5], [-19, 23.6, 4.4, -0.4], [-33, 22.6, 4, 0.9]])
  })
}

// ---------- sem encosto ----------

/** A travessa que segura as tábuas, por baixo delas: onde cada uma fica no comprimento (px, a partir da ponta esquerda). */
const TRAVESSAS: readonly number[] = [26, 77, 128]
const COMPRIMENTO = 154
/** A tábua da frente, solta: para onde ela escorregou e o quanto girou. */
const SOLTA: Lugar = { x: 2.4, y: 4, ang: 0.066 }

/** O toco de um montante que quebrou rente ao assento: o quadrado de madeira e, em cima dele, a quebra clara em farpas. */
function porToco(t: Trecho, x: number, sem: number): void {
  const por = porNoLugar(t.c, t.cena, t.lugar)
  const p = { x0: x - 4, x1: x + 4, y0: -15.6, y1: -8.6, tom: 0.92, sem }
  const forma = poligono(contornoDaPrancha(p, 0.3))
  t.cena.sombras.push(contato(levada(forma, t.lugar), 0.34))
  por(forma, t.mat, { eixo: QUARTO, tabua: 0, bisel: 1.2, contorno: 0.2, tom: 0.92, semente: sem, projeta: { dist: 1.6, forca: 0.3, suave: 0.9 } })
  const farpa = poligono([[x - 3.2, -14.6], [x - 2.8, -11], [x - 1.7, -9.4], [x - 0.6, -11.6], [x + 0.8, -8.6], [x + 1.7, -11.2], [x + 3.2, -9.8], [x + 3.1, -14.4], [x + 0.6, -13.6], [x - 1.2, -15]])
  por(farpa, quebraDe(t.mat), { eixo: QUARTO, tabua: 0, bisel: 0.7, contorno: 0.16, semente: sem })
}

const semEncosto: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_BANCO, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const mat = madeiraDoBanco(c)
    const banco: Trecho = { c, cena: nova, mat, s: 1, lugar: { x: -COMPRIMENTO / 2, y: -4.6, ang: 0 } }
    const solta: Trecho = { ...banco, lugar: { x: banco.lugar.x + SOLTA.x, y: banco.lugar.y + SOLTA.y, ang: SOLTA.ang } }
    const por = porNoLugar(c, nova, banco.lugar)
    sombraDoBanco(banco, 2, COMPRIMENTO - 2, false)
    // O escuro de baixo do banco, visto pelo vão: é ele que diz que as tábuas estão no alto, e não um estrado no chão.
    const vao = faixa(banco, 3, -9, COMPRIMENTO - 3, 13)
    por(vao, { classe: 'liso', rgb: ESCURO_DO_GASTO }, { bisel: 0, contorno: 0, suave: 2, alfa: 0.5 })
    // Por baixo: as travessas, que só aparecem onde a tábua saiu do lugar.
    for (const [i, x] of TRAVESSAS.entries()) {
      por(faixa(banco, x - 3.4, -9.6, x + 3.4, 14.4, 0.8), mat, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.18, tom: 0.7, semente: 240 + i })
      por(elipse(x, 8.4, 0.8, 0.8), PREGO, { bisel: 0.7, contorno: 0 })
    }
    for (const x of [1, COMPRIMENTO - 6]) por(faixa(banco, x, -10.4, x + 5, 15, 1.6), mat, { eixo: QUARTO, tabua: 0, bisel: 1.3, contorno: 0.2, tom: 0.82, semente: 243 })
    porTabuaDoBanco(banco, 0, COMPRIMENTO, FAIXAS.deTras, { tom: 1, sem: 131, marcas: poeira(9, COMPRIMENTO * 0.7), projeta: { dist: 1.4, forca: 0.3, suave: 0.8 } })
    for (const [i, x] of [7, 77, 147].entries()) porToco(banco, x, 250 + i)
    for (const x of TRAVESSAS) for (const dy of [-6.4, -1.2]) por(elipse(x, dy, 0.8, 0.8), PREGO, { bisel: 0.7, contorno: 0 })
    // A tábua que soltou, por cima de tudo: atravessada, com a ponta para fora e a sombra embaixo dela.
    const naSolta = levada(faixa(solta, 0, FAIXAS.daFrente[0], COMPRIMENTO, FAIXAS.daFrente[1], 1), solta.lugar)
    nova.sombras.push({ forma: naSolta, z: 12, solta: true, forca: 0.32 })
    porTabuaDoBanco(solta, 0, COMPRIMENTO, FAIXAS.daFrente, { tom: 1.12, sem: 132, bisel: 1.7, projeta: { dist: 3, forca: 0.4, suave: 1.2 } })
    const naTabua = porNoLugar(c, nova, solta.lugar)
    for (const x of TRAVESSAS) naTabua(elipse(x - 1, 8.2, 0.9, 0.9), { classe: 'liso', rgb: [0x46, 0x38, 0x2c] }, { bisel: 0, contorno: 0, alfa: 0.8 })
    porLascas(c, nova, mat, [[-62, -20.4, 5.6, 0.2], [9, -21, 6, -0.3], [64, -20, 5, 0.6], [22, 21.4, 4.6, 0.4]])
    folhaSeca(porNoLugar(c, nova, { x: 0, y: 0, ang: 0 }), ...noMovel(banco, 48, -4.6), -0.5)
  })
}

// ---------- queimado ----------

const CARVAO: Rgb = [0x3a, 0x34, 0x31]
const CARVAO_NA_LUZ: Rgb = [0x66, 0x5e, 0x57]
const CHAMUSCADO: Rgb = [0x57, 0x40, 0x2e]
const CINZA_DO_FOGO: Rgb = [0xa4, 0x9d, 0x92]
/** Onde o fogo começa a marcar a madeira e em quantos px ela vira carvão. */
const FOGO = { de: 84, ate: 116 } as const
/** O lado de um gomo do carvão (px): a madeira queimada racha em quadrados. */
const GOMO = 4.4

/** O fogo que comeu a ponta direita: chamusca a madeira, racha em gomos de carvão e deixa a cinza na beira. */
function queima(sem: number): Risco {
  return (px, py, s, escala) => {
    const t = limitar01((px - FOGO.de + 13 * ruido(px * 0.09 + sem, py * 0.16) + 8 * ruido(px * 0.3, py * 0.3 + sem)) / (FOGO.ate - FOGO.de))
    if (t <= 0) return
    tingir(s, CHAMUSCADO, Math.min(1, t * 1.9) * 0.86)
    const carvao = limitar01((t - 0.5) * 3.4)
    if (carvao <= 0) return
    // Os gomos: a grade torta das rachas, com o alto de cada um mais claro.
    const [u, v] = [px / GOMO + 0.5 * ruido(px * 0.2, py * 0.2 + sem), py / (GOMO * 0.86) + 0.5 * ruido(px * 0.2 + sem, py * 0.2)]
    const linha = Math.floor(v)
    const [fu, fv] = [u + 0.5 * (linha & 1) - Math.floor(u + 0.5 * (linha & 1)), v - linha]
    const beira = Math.min(fu, 1 - fu, fv, 1 - fv) * GOMO
    const cor = misturar(CARVAO, CARVAO_NA_LUZ, limitar01(0.75 * hash(Math.floor(u + 0.5 * (linha & 1)), linha, sem) + 0.35 * (1 - fv) - 0.1))
    tingir(s, cor, carvao)
    s[3] = s[3] * (1 - 0.7 * carvao) - carvao * 0.34 * traco(beira, 0.42, escala)
    // A cinza que ficou onde o fogo parou de comer.
    const cinza = ruido(px * 0.24 + sem * 3, py * 0.24) + ruido(px * 0.7, py * 0.7 + sem) * 0.5
    if (cinza > 0.26) tingir(s, CINZA_DO_FOGO, carvao * Math.min(0.72, (cinza - 0.26) * 4.5))
  }
}

/** A ponta comida pelo fogo: funda e redonda aqui, um dedo comprido ali. */
function pontaQueimada(x: number, y0: number, y1: number, sem: number): Ponto[] {
  const n = 5
  return curvaMole(Array.from({ length: n + 1 }, (_, i): Ponto => [x - 13 * hash(i, sem, 981) ** 1.3 * (i === 0 || i === n ? 0.6 : 1), y0 + ((y1 - y0) * i) / n]), 3)
}

/** Uma tábua com a ponta direita queimada: o contorno de anos à esquerda e a mordida do fogo à direita. */
function porTabuaQueimada(t: Trecho, x1: number, [y0, y1]: readonly [number, number], tom: number, sem: number, bisel = 1.2, projeta?: { dist: number; forca: number; suave: number }): void {
  const inteira = contornoDaPrancha({ x0: 4, x1, y0, y1, tom, sem }, 0.5).filter(([x]) => x < x1 - 4)
  const [cima, baixo] = [inteira.filter(([, y]) => y < (y0 + y1) / 2), inteira.filter(([, y]) => y >= (y0 + y1) / 2)]
  const doFogo = pontaQueimada(x1, y0 + 0.4, y1 - 0.4, sem)
  const pontos = [...cima.sort((a, b) => a[0] - b[0]), ...doFogo, ...baixo.sort((a, b) => b[0] - a[0])]
  const [lx, ly] = [t.lugar.x, t.lugar.y]
  const textura = veioDeAnos({ sem, trincas: 1, de: 4, ate: FOGO.de, meio: (y0 + y1) / 2, m: (y1 - y0) / 2, marcas: [queima(sem)], dentro: (x, y) => [x - lx, y - ly] })
  porNoLugar(t.c, t.cena, t.lugar)(poligono(pontos), t.mat, { tabua: 0, bisel, contorno: 0.16, tom, semente: sem, textura, projeta })
}

/** A fuligem no chão em volta da ponta que queimou, em três manchas que se cruzam. */
function porFuligem(c: ContextoDoMovel, cena: Cena): void {
  const manchas: readonly (readonly [number, number, number, number, number])[] = [[56, 2, 26, 19, 0.3], [66, 8, 15, 13, 0.34], [44, -9, 17, 12, 0.2]]
  for (const [x, y, rx, ry, alfa] of manchas) cena.partes.push(c.peca(elipse(x, y, rx, ry), { classe: 'liso', rgb: CARVAO }, { bisel: 0, contorno: 0, suave: 9, alfa }))
}

/** Os cacos de carvão que caíram do fogo: onde, o tamanho e o giro (px, rad). */
const CACOS: readonly (readonly [number, number, number, number])[] = [[63, 14.8, 3.8, 0.4], [70.6, 8.4, 3, 1.3], [57, 19.6, 2.4, 0.9], [75.8, 15.4, 2.2, 0.2], [58.4, -17, 2.4, 1.9]]

function porCacos(c: ContextoDoMovel, cena: Cena): void {
  CACOS.forEach(([x, y, r, ang], i) => {
    const forma = poligono(Array.from({ length: 6 }, (_, k): Ponto => {
      const [a, l] = [ang + (k * Math.PI) / 3, r * (0.72 + 0.42 * hash(k, i, 991))]
      return [x + Math.cos(a) * l * 1.2, y + Math.sin(a) * l * 0.8]
    }))
    cena.sombras.push(contato(forma, 0.36), { forma, z: r })
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: misturar(CARVAO, CARVAO_NA_LUZ, 0.3) }, { bisel: Math.min(1.5, r * 0.5), contorno: 0.14, textura: texDoCaco(i) }))
  })
}

/** O caco: o carvão com a beira de cinza. */
function texDoCaco(sem: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const k = ruido(x * 0.5 + sem * 5, y * 0.5)
    s[3] += 0.4 * k
    if (k > 0.12) tingir(s, CINZA_DO_FOGO, Math.min(0.6, (k - 0.12) * 3))
  }
}

const queimado: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_BANCO, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const mat = madeiraDoBanco(c)
    const banco: Trecho = { c, cena: nova, mat, s: 1, lugar: { x: -82, y: -1, ang: 0 } }
    porFuligem(c, nova)
    sombraDoBanco(banco, 2, 128)
    porTabuaQueimada(banco, 143, FAIXAS.deTras, 0.98, 141)
    porTabuaQueimada(banco, 128, FAIXAS.daFrente, 1.07, 142, 1.8)
    porTabuaQueimada(banco, 134, FAIXAS.encosto, 0.86, 143, 1.2, { dist: ALTO_DO_ENCOSTO * 0.13, forca: 0.36, suave: 1.6 })
    porTabuaQueimada(banco, 122, FAIXAS.corrimao, 1.24, 144, 1.5)
    porCabeceira(banco)
    porCacos(c, nova)
    porTocoDeCarvao(c, nova)
  })
}

/** O que sobrou da cabeceira daquele lado: uma tábua curta de carvão, caída de través, com a cinza em cima. */
function porTocoDeCarvao(c: ContextoDoMovel, cena: Cena): void {
  const forma: Forma = poligono([[65.6, -11.8], [69.4, -14.6], [79.4, -4.2], [78.6, -0.2], [75, 0.4], [73.4, -2.4], [70.6, -3.4]])
  cena.sombras.push(contato(forma, 0.36), { forma, z: 6 })
  const madeira = texturaDaClasse('madeira')
  const carvao = queima(77)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    madeira?.(u, v, x, y, p, s, escala)
    // Bem para lá do fim do fogo: a tábua inteira virou carvão.
    carvao(x + FOGO.ate, y, s, escala)
  }
  cena.partes.push(c.peca(forma, madeiraDoBanco(c), { eixo: 0.8, tabua: 0, bisel: 1.5, contorno: 0.14, semente: 145, textura, projeta: { dist: 1.6, forca: 0.3, suave: 1 } }))
}

export const versoesDoBancoPartido: Readonly<Record<string, MontarMovel>> = { caido, semEncosto, queimado }
