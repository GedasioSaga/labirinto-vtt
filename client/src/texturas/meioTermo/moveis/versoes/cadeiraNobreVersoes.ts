/**
 * VERSÕES DA CADEIRA NOBRE (22/12/2026): a de braços, com a almofada clara; a de assento em meia-lua, com a trança
 * dourada; e a caída de costas. A de volutas é a `cadeiraNobre.ts`, com as medidas e o assento. O id de cada uma é o que
 * o mapa grava.
 */
import { misturar, type Rgb } from '../../../ruido'
import { cadeia, caixa, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { porNoLugar, type Por } from '../apoioDosCaixotes'
import { luzNaCoisa, noTamanho, traco } from '../apoioDosLivrosEPapeis'
import { derrubar, ESCURO_DO_GASTO, pau, porBlocos, type Bloco, type Face, type Ponto3 } from '../apoioDosMoveisGastos'
import { curvaMole } from '../apoioDaHortaEQuintal'
import { comFolga, pedacoDeRoda, texDaAlmofada, texDaVoluta, tomDe } from '../apoioDasCadeirasEBancos'
import {
  ALTO_DO_ASSENTO_NOBRE, ALTO_DO_ESPALDAR, botaoDourado, espelhado, folhaDeEntalhe, madeiraNobre, NO_MEIO, PEGADA_DA_CADEIRA_NOBRE,
  porAssentoNobre, porPesDaFrente, porVoluta, SOMBRA_DO_ESPALDAR, tachas,
} from '../cadeiraNobre'

const CREME: Rgb = [0xd2, 0xc6, 0xa8]
const PANO = texturaDaClasse('tecido')

// ---------- de braços ----------

/** O assento da poltrona: mais largo e mais quadrado, entre os braços. */
const ASSENTO_DA_POLTRONA: readonly Ponto[] = [[-10.6, -7.4], [10.6, -7.4], [11.8, 13], [0, 15], [-11.8, 13]]
/** O braço direito: sai do ombro do espaldar, abre no cotovelo e acaba na voluta da mão. */
const BRACO: readonly Ponto[] = [[11.4, -11.6], [14.6, -7.4], [15.4, -2], [14.4, 3], [14.2, 6.4]]
const MEIO_BRACO = 2
const MAO = { x: 14.3, y: 7.4, r: 3.3 } as const
/** O alto do espaldar da poltrona, do meio para o ombro: um arco só, sem volutas, com a cartela no meio. */
const ALTO_DA_POLTRONA: readonly Ponto[] = [[0, -17.6], [4.6, -17.2], [9, -15.6], [12.4, -12.6], [13.4, -9.6]]
const BAIXO_DA_POLTRONA: readonly Ponto[] = [[10.6, -9.4], [6.4, -11.2], [0, -11.8]]
/** A almofada solta: o meio, os meios lados e o canto (px). */
const ALMOFADA = { y: 3.9, a: 10, b: 9.9, canto: 3.6 } as const

const espelho = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]) => [-x, y])

function porBraco(c: ContextoDoMovel, cena: Cena, por: Por, lado: 1 | -1): void {
  const linha = curvaMole(lado > 0 ? BRACO : espelho(BRACO), 4)
  const mad = madeiraNobre(c)
  const braco = cadeia(linha, MEIO_BRACO)
  const mao = elipse(lado * MAO.x, MAO.y, MAO.r, MAO.r)
  cena.sombras.push({ forma: uniao(braco, mao), z: ALTO_DO_ASSENTO_NOBRE * 1.6, solta: true, forca: 0.26 })
  por(uniao(braco, mao), mad, { eixo: QUARTO, tabua: 0, bisel: 1.5, contorno: 0.18, tom: 1.12, semente: 72, projeta: { dist: 2.2, forca: 0.36, suave: 1.1 } })
  // O estofado do cotovelo, da cor do pano, preso por uma tacha em cada ponta.
  const manchete = linha.slice(5, 13)
  por(cadeia(manchete, 1.35), c.m.estofado, { tabua: 0, bisel: 1.2, contorno: 0.2, tom: 1.1, semente: 73, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  porVoluta(c, por, lado * MAO.x, MAO.y, MAO.r, lado > 0 ? -1 : 1)
}

const deBracos: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_NOBRE, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    const mad = madeiraNobre(c)
    porPesDaFrente(nova, por, mad, 11.8, 14.6)
    porAssentoNobre(c, nova, por, poligono(ASSENTO_DA_POLTRONA), [[-11.6, 14.1], [0, 15.9], [11.6, 14.1]])
    const { y, a, b, canto } = ALMOFADA
    const inteira = caixa(-a, y - b, a, y + b, canto)
    const creme: MaterialDaPeca = { classe: 'tecido', rgb: CREME, fio: 'linho' }
    // A almofada clara, com o vivo da cor do pano: solta, ela passa um nada da moldura na frente.
    por(inteira, tomDe(c.m.estofado, CREME, 0.12), { bisel: 0.8, contorno: 0.16, semente: 74, projeta: { dist: 1.4, forca: 0.34, suave: 0.9 } })
    const recheio = { a: a - 0.6, b: b - 0.6, alto: 3, botoes: [[-4.2, -4], [4.2, -4], [-4.2, 4.2], [4.2, 4.2]] as const, vinco: 4.2 }
    por(comFolga(inteira, -0.9), creme, { bisel: 0.6, contorno: 0.18, tom: 0.86, semente: 75, textura: texDaAlmofada({ x: 0, y, ang: 0 }, luzNaCoisa(c.giro, 0), recheio, PANO) })
    for (const [bx, by] of recheio.botoes) por(elipse(bx, y + by, 0.8, 0.8), c.m.estofado, { bisel: 0.6, contorno: 0.16 })
    porBraco(c, nova, por, -1)
    porBraco(c, nova, por, 1)
    const espaldar = espelhado(ALTO_DA_POLTRONA, BAIXO_DA_POLTRONA)
    nova.sombras.push({ forma: espaldar, z: ALTO_DO_ESPALDAR, solta: true, forca: 0.28 })
    por(espaldar, mad, { tabua: 0, bisel: 1.7, contorno: 0.18, tom: 1.16, semente: 65, projeta: SOMBRA_DO_ESPALDAR })
    for (const lado of [-1, 1]) por(folhaDeEntalhe(lado * 7, -13.9, lado > 0 ? 0.36 : Math.PI - 0.36, 3.6, 1.2), mad, { tabua: 0, bisel: 1, contorno: 0.1, tom: 1.44, semente: 67, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
    por(elipse(0, -14.6, 3.6, 2.5), c.m.enfeites, { bisel: 1, contorno: 0.2, metal: 0.1, tom: 0.84, semente: 68, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
    por(elipse(0, -14.6, 2.3, 1.4), c.m.estofado, { bisel: 0.9, contorno: 0.24, tom: 1.05 })
  })
}

// ---------- de assento em meia-lua ----------

/** O assento redondo: o meio, os raios e a linha reta de trás (px). */
const LUA = { y: 1.2, rx: 13.6, ry: 14.4, reta: -6.6 } as const
const meiaLuaCom = (folga: number): Forma => dentroDe(elipse(0, LUA.y, LUA.rx + folga, LUA.ry + folga), caixa(-30, LUA.reta - folga, 30, 30))
/** A trança: a meia faixa (px) e o comprimento de um gomo. */
const LARGA_DA_TRANCA = 2.9
const GOMO = 3.3
const OURO_CLARO: Rgb = [0xcc, 0xa8, 0x62]
const OURO_FUNDO: Rgb = [0x8e, 0x68, 0x30]

/** A trança dourada em volta do assento: gomos em V, claros, com o fundo escuro entre eles. */
function texDaTranca(ouro: Rgb): Textura {
  const claro = misturar(ouro, OURO_CLARO, 0.6)
  const fundo = misturar(ouro, OURO_FUNDO, 0.7)
  return (_u, _v, x, y, _p, s, escala) => {
    const dy = y - LUA.y
    const r = Math.sqrt(x * x + dy * dy)
    const atraves = r - LUA.rx + LARGA_DA_TRANCA / 2 + 0.2
    const t = (Math.atan2(dy, x) * LUA.rx + Math.abs(atraves) * 1.1) / GOMO
    const perto = Math.abs(t - Math.round(t)) * GOMO
    const k = 1 - Math.min(1, traco(perto, 0.5, escala) + 0.7 * traco(atraves, 0.25, escala))
    for (let i = 0; i < 3; i += 1) s[i] = fundo[i] + (claro[i] - fundo[i]) * k
  }
}

/** O encosto em gôndola: o arco baixo atrás e o forro estofado que desce dele até o assento (px e rad). */
const GONDOLA = { cx: 0, cy: 3, meio: -QUARTO } as const
const TRAVE = { ...GONDOLA, de: 15.6, ate: 19.6, abre: 0.84 } as const
const FORRO = { ...GONDOLA, de: 9.6, ate: 17, abre: 0.8 } as const

const meiaLua: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_NOBRE, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    const mad = madeiraNobre(c)
    const moldura = meiaLuaCom(1.3)
    porPesDaFrente(nova, por, mad, 10.4, 13)
    nova.sombras.push({ forma: moldura, z: ALTO_DO_ASSENTO_NOBRE, solta: true }, contato(meiaLuaCom(-0.6), 0.2))
    por(moldura, mad, { tabua: 0, bisel: 1.2, contorno: 0.18, tom: 1.04, semente: 60 })
    por(menos(meiaLuaCom(0), meiaLuaCom(-LARGA_DA_TRANCA)), { classe: 'liso', rgb: c.m.enfeites.rgb }, { bisel: 1.1, contorno: 0.2, textura: texDaTranca(c.m.enfeites.rgb), semente: 76 })
    const recheio = { a: LUA.rx - LARGA_DA_TRANCA, b: LUA.ry - LARGA_DA_TRANCA - 1.6, alto: 3.4, clarao: 0.26 }
    por(meiaLuaCom(-LARGA_DA_TRANCA), c.m.estofado, {
      tabua: 0, bisel: 1.1, contorno: 0.16, semente: 61, projeta: { dist: 0.7, forca: 0.26, suave: 0.6 },
      textura: texDaAlmofada({ x: 0, y: LUA.y + 1.2, ang: 0 }, luzNaCoisa(c.giro, 0), recheio, PANO),
    })
    // O forro do encosto: o mesmo pano, em pé, mais escuro que o do assento.
    const forro = pedacoDeRoda(FORRO, 1.6)
    por(forro, c.m.estofado, { tabua: 0, bisel: 1.2, contorno: 0.18, tom: 0.76, semente: 63, projeta: { dist: 2.6, forca: 0.32, suave: 1.2 } })
    const trave = pedacoDeRoda(TRAVE, 1.9)
    nova.sombras.push({ forma: trave, z: ALTO_DO_ESPALDAR * 0.86, solta: true, forca: 0.28 })
    por(trave, mad, { tabua: 0, arco: { cx: TRAVE.cx, cy: TRAVE.cy, r: 17.6, a0: 0 }, bisel: 1.6, contorno: 0.18, tom: 1.18, semente: 65, projeta: { dist: 2.4, forca: 0.36, suave: 1.1 } })
    for (const lado of [-1, 1]) {
      const a = TRAVE.meio + lado * (TRAVE.abre - 0.06)
      const [x, y] = [TRAVE.cx + Math.cos(a) * 17.6, TRAVE.cy + Math.sin(a) * 17.6]
      por(elipse(x, y, 2.5, 2.5), c.m.enfeites, { bisel: 2, contorno: 0.22, metal: 0.1, tom: 0.84, semente: 69, projeta: { dist: 1, forca: 0.32, suave: 0.6 } })
    }
    // O medalhão do alto: o aro dourado e o pano no meio, como um camafeu.
    por(elipse(0, -14.2, 5.4, 3.5), c.m.enfeites, { bisel: 1.1, contorno: 0.2, metal: 0.1, tom: 0.84, semente: 68, projeta: { dist: 1, forca: 0.34, suave: 0.6 } })
    por(elipse(0, -14.2, 4, 2.2), c.m.estofado, { bisel: 1.4, contorno: 0.24, tom: 1.08 })
  })
}

// ---------- caída de costas ----------

/** O espaço (px) da caída: o espaldar deitado é comprido, e ela encolhe inteira para caber. */
const PEGADA_DA_CAIDA = [51.6, 51.6] as const
/** A cadeira em pé, em blocos (px): meia largura, meia fundura, o alto do assento e o do espaldar, e o quanto ele se deita. */
const LARGA = 12.4
const FUNDA = 11.4
const ASSENTO = 12.6
const TOPO = 33
const RECLINA = 3.4
const PARA_CIMA: Ponto3 = [0, 0, 1]
const DE_LADO: Ponto3 = [1, 0, 0]
const PX = LARGA - 1.7
const noEspaldar = (x: number, z: number, alem = 0): Ponto3 => [x, -FUNDA + 1.6 - (RECLINA * (z - ASSENTO)) / (TOPO - ASSENTO) + alem, z]

/** O pano numa face de bloco: o recheio e as tachas em volta. `recuo` = a madeira que sobra na beira. */
function panoNaFace(c: ContextoDoMovel, cena: Cena, face: Face, recuo: number, alto: number, botoes: readonly Ponto[], passo: number): void {
  const [a, b] = [face.a - recuo, face.b - recuo]
  const forma = poligono([face.ponto(-a, -b), face.ponto(a, -b), face.ponto(a, b), face.ponto(-a, b)])
  const [x, y] = face.ponto(0, 0)
  const naImagem: Textura = texDaAlmofada({ x, y, ang: face.eixo }, luzNaCoisa(c.giro, face.eixo), { a, b, alto, botoes, vinco: 4 }, PANO)
  cena.partes.push(c.peca(forma, c.m.estofado, { eixo: face.eixo, tabua: 0, bisel: 0.9, contorno: 0.16, tom: face.tom, semente: 80, textura: naImagem }))
  const por: Por = (f, mat, o) => { cena.partes.push(c.peca(f, mat, o)) }
  const fora = 0.9
  tachas(c, por, [face.ponto(-a - fora, -b - fora), face.ponto(a + fora, -b - fora), face.ponto(a + fora, b + fora), face.ponto(-a - fora, b + fora), face.ponto(-a - fora, -b - fora)], passo)
}

function blocosDaNobre(c: ContextoDoMovel, cena: Cena): Bloco[] {
  const mat = madeiraNobre(c)
  const blocos: Bloco[] = []
  for (const x of [-PX, PX]) {
    blocos.push(pau([x, -FUNDA + 1.6, 0], [x, -FUNDA + 1.6, ASSENTO], 1.7, 1.7, DE_LADO, { mat, sem: 81, tom: 1.04 }))
    // A perna da frente, com o pé de bola: é ela que fica no ar.
    blocos.push(pau([x, FUNDA - 1.8, 1.6], [x, FUNDA - 1.8, ASSENTO], 1.8, 1.8, DE_LADO, { mat, sem: 82, tom: 1.1 }))
    blocos.push({ c: [x, FUNDA - 1.8, 1.2], u: [2.6, 0, 0], v: [0, 2.6, 0], w: [0, 0, 1.2], mat, sem: 83, tom: 1.16, redondo: true })
    blocos.push(pau(noEspaldar(x, ASSENTO), noEspaldar(x, TOPO - 3), 1.8, 1.6, DE_LADO, { mat, sem: 84, tom: 1.12 }))
  }
  blocos.push(pau([-PX, FUNDA - 1.8, 7], [PX, FUNDA - 1.8, 7], 1, 1, PARA_CIMA, { mat, sem: 85, tom: 1 }))
  blocos.push({
    c: [0, 0, ASSENTO], u: [LARGA, 0, 0], v: [0, FUNDA, 0], w: [0, 0, 2], mat, sem: 86, tom: 1.08,
    enfeite: (face) => { if (face.qual === 'w+') panoNaFace(c, cena, face, 1.4, 1.6, [], 3.2) },
  })
  blocos.push({
    ...pau(noEspaldar(0, ASSENTO + 4), noEspaldar(0, TOPO - 4), PX - 1.4, 1.2, DE_LADO, { mat, sem: 87, tom: 1.08 }),
    enfeite: (face) => { if (face.qual === 'w+') panoNaFace(c, cena, face, 1.5, 2.4, [[-3.4, -3.8], [-3.4, 3.8], [3.6, 0]], 3.1) },
  })
  // O alto entalhado: a trave, as duas volutas e a crista, com a cara para cima.
  blocos.push(pau(noEspaldar(-PX - 0.6, TOPO - 1.4, 0.4), noEspaldar(PX + 0.6, TOPO - 1.4, 0.4), 2.7, 1.7, PARA_CIMA, { mat, sem: 88, tom: 1.16 }))
  const disco = (x: number, z: number, r: number, sentido: 1 | -1 | 0): Bloco => ({
    c: noEspaldar(x, z, 0.8), u: [r, 0, 0], v: [0, (-RECLINA * r) / (TOPO - ASSENTO), r], w: [0, 1.7, 0.2], mat, sem: 89, tom: 1.18, redondo: true, sobe: 1.5,
    enfeite: (face) => {
      if (face.qual !== 'w+') return
      const [cx, cy] = face.ponto(0, 0)
      const por: Por = (f, m, o) => { cena.partes.push(c.peca(f, m, o)) }
      if (sentido !== 0) por(elipse(cx, cy, r - 0.3, r - 0.3), mat, { tabua: 0, bisel: 0.8, contorno: 0.1, tom: face.tom, semente: 89, textura: texDaVoluta(cx, cy, r - 0.3, sentido) })
      botaoDourado(c, por, cx, cy, sentido === 0 ? 1.8 : r * 0.28)
    },
  })
  blocos.push(disco(-LARGA - 0.4, TOPO - 0.4, 4.3, 1), disco(LARGA + 0.4, TOPO - 0.4, 4.3, -1), disco(0, TOPO + 0.8, 3.6, 0))
  return blocos
}

/**
 * CAÍDA DE COSTAS: é quando se vê a cadeira toda. O espaldar está deitado no chão, com o pano de botões, as volutas e a
 * crista; o assento ficou de quina no meio e as pernas da frente estão no ar, com os pés de bola. O alto do espaldar
 * aponta para a ESQUERDA da tela, um pouco torto: para cima, o desenho lia como uma cadeira em pé vista de frente.
 */
const caida: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CAIDA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    porBlocos(c, nova, derrubar(blocosDaNobre(c, nova), { tomba: 1.3, rola: 0.08, vira: -1.82, x: -1.1, y: 0.5 }))
  })
}

export const versoesDaCadeiraNobre: Readonly<Record<string, MontarMovel>> = { deBracos, meiaLua, caida }
