/**
 * APOIO DA MÚSICA (22/12/2026, família "Música e treino" do item 16 do goal): o alaúde, a rabeca, o arco dela e a flauta,
 * largados e vistos de cima.
 *
 * São peças de palmo e meio: a 64 px por casa o alaúde tem 45 px de comprido e a flauta 4 de largo. Quem diz o
 * instrumento é a SILHUETA (a gota de braço curto e ponta dobrada, o oito com o arco ao lado, a vara) e, dentro dela, uma
 * mancha escura só: a boca redonda, o espelho da rabeca, a fila de furos. As cordas são fios claros que só aparecem de
 * longe onde o fundo é escuro, na boca e no braço.
 *
 * O alaúde tem o casco redondo: largado, ele ROLA um pouco para um lado. É isso que põe à vista as ripas do casco, em
 * meia-lua na beira, e a ponta dobrada do braço, que num alaúde de barriga para cima ficariam escondidas embaixo dele.
 *
 * Cada coisa é desenhada deitada em volta da origem, com a ponta do braço para +x, e levada para o posto dela: a luz vem
 * sempre de cima à esquerda da imagem, em qualquer giro.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { levada, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, distanciaAoTraco, inclinacaoDoRolo, liso, tingir, traco, VERMELHO_DA_FITA, type Risco } from './apoioDosLivrosEPapeis'
import { coisaEm, LATAO, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'
import { contida, limitar } from './apoioDasArmas'
import { curva } from './apoioDaPolvoraCaixaEMochila'

// ---------- as madeiras e as cordas ----------

/** De que o instrumento é feito: a madeira escura (braço, casco, cravelhas) e a clara (o tampo, o tubo da flauta). */
export interface Luthier {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly madeira: MaterialDaPeca
  readonly tampo: MaterialDaPeca
}

/** A corda de tripa: quase branca, nunca branca. */
const CORDA: Rgb = [0xe8, 0xec, 0xe0]
/** O escuro de dentro da caixa, visto pela boca e pelos furos. */
const OCO: Rgb = [0x40, 0x2d, 0x23]
/** O filete escuro embutido na beira do tampo e no anel da boca. */
const FILETE: Rgb = [0x60, 0x43, 0x30]
/** O osso da pestana, dos cavaletes e da ponta do arco. */
const OSSO: Rgb = [0xdc, 0xcd, 0xaa]
/** O creme que a tábua fina do tampo ganha ao ser lixada, e quanto dele entra na madeira escolhida. */
const CREME_DO_TAMPO: Rgb = [0xf4, 0xc6, 0x9a]
const LIXA = 0.6
/** O verniz âmbar da rabeca. */
const VERNIZ: Rgb = [0x9a, 0x50, 0x30]

export function tampoLixado(m: MaterialDaPeca): MaterialDaPeca {
  return { classe: 'madeira', rgb: misturar(m.rgb, CREME_DO_TAMPO, LIXA) }
}

/** O tampo e o torneado não passam disto de luz: mais que isto a madeira clara estoura em branco e perde a cor de palha. */
const LUZ_DO_CLARO = 0.05

/** O veio miúdo de uma tábua de instrumento, ao comprido. */
function veio(px: number, py: number, sem: number): number {
  return ruido(px * 0.05 + sem, py * 1.5) * 0.11 + ruido(px * 0.32 + sem * 3, py * 2.7) * 0.05
}

const SOMBRA_DA_CORDA: Projecao = { dist: 0.9, forca: 0.26, suave: 0.4 }

/** Uma corda frouxa, por onde os pontos mandarem. */
function cordaFrouxa(por: Por, pontos: readonly Ponto[]): void {
  por(cadeia(curva(pontos, 6), 0.23), liso(CORDA), { bisel: 0, contorno: 0, luz: -0.08, projeta: { dist: 1.5, forca: 0.32, suave: 0.5 } })
}

/** Quanto se vê das cordas em cima do braço: cheias, elas cobriam o escuro dele e o braço virava uma régua branca. */
const CORDA_NO_BRACO = 0.46

/** Uma corda esticada; de `braco` (x) em diante ela corre em cima da madeira escura. */
function corda(coisa: Coisa, pontos: readonly Ponto[], braco: number): void {
  coisa.por(cadeia(pontos, 0.24), liso(CORDA), {
    bisel: 0,
    contorno: 0,
    projeta: SOMBRA_DA_CORDA,
    textura: coisa.pintada((px, _py, s) => {
      s[5] = px > braco ? CORDA_NO_BRACO : 0.94
    }),
  })
}

/** A forma no posto da coisa, para as sombras que a `Coisa` não faz (a do que não encosta no chão). */
function noPosto(f: Forma, posto: Posto): Forma {
  const k = posto.k ?? 1
  return levada({ b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }, posto)
}

/** A sombra de uma parte que fica no ar, a `altura` px do chão. */
function sombraNoAr(cena: Cena, posto: Posto, forma: Forma, altura: number, forca = 0.26): void {
  cena.sombras.push({ forma: noPosto(forma, posto), z: altura, solta: true, forca, suave: 1.1 })
}

/** Uma cravelha atravessada na caixa delas: a haste e a orelha chata de virar, do lado `q`. */
function cravelha(por: Por, x: number, q: 1 | -1, meia: number, madeira: MaterialDaPeca, sem: number): void {
  const haste = capsula(x, -q * (meia + 0.8), x, q * (meia + 1.6), 0.45)
  por(uniao(haste, elipse(x, q * (meia + 2.3), 0.85, 1.2)), madeira, { tabua: 0, bisel: 0.7, contorno: 0.24, tom: 1.18, semente: sem, projeta: { dist: 1, forca: 0.32, suave: 0.6 } })
}

// ---------- o perfil da caixa ----------

/** O contorno de uma caixa de som: o pé dela e, daí em diante, a meia largura em cada x, igual dos dois lados. */
function contornoDe([pe, ...perfil]: readonly Ponto[], sobra: (x: number) => number = () => 0): Forma {
  const volta: Ponto[] = [pe, ...perfil.map(([x, m]): Ponto => [x, -m]), ...[...perfil].reverse().map(([x, m]): Ponto => [x, m + sobra(x)])]
  return poligono(curva(volta, 4, true))
}

/** A meia largura do perfil em `x`. */
function meiaEm(perfil: readonly Ponto[], x: number): number {
  for (let i = 1; i < perfil.length; i += 1) {
    const [xa, ma] = perfil[i - 1]
    const [xb, mb] = perfil[i]
    if (x <= xb) return ma + (mb - ma) * limitar((x - xa) / (xb - xa), 0, 1)
  }
  return perfil[perfil.length - 1][1]
}

// ---------- o alaúde ----------

/** O pé redondo à esquerda, a barriga e os ombros que descem até o braço. */
const GOTA: readonly Ponto[] = [[-22.4, 0], [-21.8, 2.5], [-20.4, 5], [-17.6, 7.4], [-14, 8.4], [-10, 8.1], [-5.8, 6.7], [-2, 4.9], [1.2, 3.4], [3.6, 2.6]]
const PE_DO_ALAUDE = GOTA[0][0]
const OMBRO = GOTA[GOTA.length - 1][0]
/** Quanto do casco aparece embaixo do tampo, onde é mais cheio (px), e em quantas ripas. */
const CASCO = 3.4
const RIPAS = 3

/** O quanto o casco sai para fora do tampo em `x` (0 a 1): some no pé e no braço, onde as ripas se juntam. */
function cheiaDoCasco(x: number): number {
  return Math.sin(Math.PI * limitar((x - PE_DO_ALAUDE) / (OMBRO - PE_DO_ALAUDE), 0.002, 0.998)) ** 0.7
}

const TAMPO_DO_ALAUDE = contornoDe(GOTA)
const CASCO_DO_ALAUDE = contornoDe(GOTA, (x) => CASCO * cheiaDoCasco(x))
/** O meio da boca e o raio dela. */
const BOCA = -6.6
const RAIO_DA_BOCA = 3.1
const CAVALETE = -17
/** Onde o braço acaba, na pestana, e a caixa das cravelhas, que dobra para trás ali. */
const PESTANA = 15.2
const DOBRA: Lugar = { x: 15.6, y: 0.7, ang: 1.12 }
const TRASTES: readonly number[] = [3.8, 6.6, 9.1, 11.3, 13.3]
/** De onde a onde vai cada corda: a altura (y) no cavalete e na pestana. */
const CORDAS_DO_ALAUDE: readonly Ponto[] = [[-2.9, -1.5], [-0.97, -0.5], [0.97, 0.5], [2.9, 1.5]]

/** As ripas do casco: gomos compridos que se juntam nas pontas, cada um mais virado para o chão que o outro. */
function ripasDoCasco(coisa: Coisa, sem: number): Textura {
  return coisa.pintada((px, py, s, escala) => {
    const larga = CASCO * cheiaDoCasco(px) + 0.01
    const t = limitar((py - meiaEm(GOTA, px)) / larga, 0, 0.999) * RIPAS
    const i = Math.floor(t)
    const ate = (Math.min(t - i, i + 1 - t) * larga) / RIPAS
    s[3] += 0.6 * claridade(coisa.luz, 0, -(0.24 + 0.34 * t)) + (i % 2 === 0 ? 0.12 : -0.04) + ruido(px * 0.12 + sem, py * 2) * 0.1
    tingir(s, FILETE, 0.7 * traco(ate, 0.18, escala))
  })
}

/** O tampo: a junta das duas tábuas, o filete na beira e o anel entalhado em volta da boca. */
function tampoDoAlaude(coisa: Coisa, sem: number, porCima?: Risco): Textura {
  return coisa.pintada((px, py, s, escala) => {
    s[3] += Math.min(LUZ_DO_CLARO, veio(px, py, sem) + claridade(coisa.luz, -0.018 * (px + 11), -0.03 * py)) - 0.1 * traco(py, 0.16, escala)
    tingir(s, FILETE, 0.6 * traco(TAMPO_DO_ALAUDE.d(px, py) + 1.15, 0.26, escala))
    const r = Math.hypot(px - BOCA, py)
    if (r < 5.4) {
      const dente = (Math.atan2(py, px - BOCA) / (Math.PI * 2)) * 16
      tingir(s, FILETE, traco(r - 3.95, 0.55, escala) * (dente - Math.floor(dente) < 0.5 ? 0.78 : 0.2))
      tingir(s, FILETE, 0.7 * traco(r - 4.85, 0.17, escala))
    }
    porCima?.(px, py, s, escala)
  })
}

/** A renda da boca: uma estrela de oito pontas entalhada na mesma tábua do tampo, no escuro da caixa. */
function rendaDaBoca(coisa: Coisa, tampo: Rgb): Textura {
  return coisa.pintada((px, py, s, escala) => {
    let k = 0
    for (let i = 0; i < 8; i += 1) k = Math.max(k, traco((px - BOCA) * Math.cos((i * Math.PI) / 4) + py * Math.sin((i * Math.PI) / 4) - 1.5, 0.17, escala))
    tingir(s, tampo, 0.42 * k)
  })
}

/** A caixa do alaúde: o casco de ripas, o tampo claro, a boca e o cavalete. */
function caixaDoAlaude(q: Luthier, coisa: Coisa, sem: number, porCima?: Risco): void {
  const { por } = coisa
  por(CASCO_DO_ALAUDE, q.madeira, { tabua: 0, bisel: 1, contorno: 0.24, semente: sem, textura: ripasDoCasco(coisa, sem) })
  por(TAMPO_DO_ALAUDE, q.tampo, { tabua: 0, bisel: 0.45, contorno: 0.24, semente: sem + 1, textura: tampoDoAlaude(coisa, sem, porCima), projeta: { dist: 0.9, forca: 0.34, suave: 0.6 } })
  por(elipse(BOCA, 0, RAIO_DA_BOCA, RAIO_DA_BOCA), liso(OCO), { bisel: 0, contorno: 0.2, recesso: { k: 1.1, forca: 0.3 }, textura: rendaDaBoca(coisa, q.tampo.rgb) })
  const x = CAVALETE
  const cavalete = poligono([[x - 0.75, -3.5], [x - 0.2, -4.6], [x + 0.55, -3.6], [x + 0.75, 0], [x + 0.55, 3.6], [x - 0.2, 4.6], [x - 0.75, 3.5]])
  por(cavalete, q.madeira, { tabua: 0, bisel: 0.6, contorno: 0.2, tom: 0.86, semente: sem + 2, projeta: { dist: 0.9, forca: 0.32, suave: 0.5 } })
}

/** O espelho do braço: as duas barbas que entram no tampo e a tábua que afina até a pestana. */
const ESPELHO = poligono([[-2, -3.3], [PESTANA, -2.25], [PESTANA, 2.25], [-2, 3.3], [0.4, 1.6], [0.9, 0], [0.4, -1.6]])
/** As costas redondas do braço, que aparecem do lado para onde o alaúde rolou. */
const COSTAS_DO_BRACO = poligono([[2.6, 0], [PESTANA, 0], [PESTANA, 3.3], [2.6, 4.2]])
const CAIXA_DAS_CRAVELHAS = poligono([[-0.8, -2.1], [8.6, -1.5], [9.4, -0.7], [9.4, 0.7], [8.6, 1.5], [-0.8, 2.1]])

function espelhoComTrastes(coisa: Coisa, sem: number): Textura {
  return coisa.pintada((px, py, s, escala) => {
    s[3] += veio(px, py, sem) + 0.05
    for (const x of TRASTES) tingir(s, OSSO, 0.42 * traco(px - x, 0.2, escala))
  })
}

/** O braço, da emenda à ponta dobrada. `espelho` é o que se vê dele; solto da caixa, ele cai de face e sem `costas`. */
function bracoDoAlaude(q: Luthier, coisa: Coisa, sem: number, espelho: Forma, costas?: Forma): void {
  const { por } = coisa
  const naDobra: Por = (forma, mat, o) => por(levada(forma, DOBRA), mat, { ...o, eixo: DOBRA.ang })
  ;([[2.2, 1], [4.6, -1], [7, 1]] as const).forEach(([x, lado], i) => cravelha(naDobra, x, lado, 1.7, q.madeira, sem + 3 + i))
  naDobra(CAIXA_DAS_CRAVELHAS, q.madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, semente: sem, projeta: { dist: 0.8, forca: 0.3, suave: 0.6 } })
  naDobra(caixa(0.9, -0.72, 7.9, 0.72, 0.5), liso(OCO), { bisel: 0, contorno: 0.1, recesso: { k: 0.7, forca: 0.3 } })
  if (costas !== undefined) por(costas, q.madeira, { tabua: 0, bisel: 1.2, contorno: 0.2, luz: 0.5 * claridade(coisa.luz, 0, -0.9), semente: sem + 7 })
  por(espelho, q.madeira, { tabua: 0, bisel: 0.7, contorno: 0.2, semente: sem + 1, textura: espelhoComTrastes(coisa, sem), projeta: { dist: 0.7, forca: 0.34, suave: 0.5 } })
  por(caixa(PESTANA - 0.5, -2.4, PESTANA + 0.6, 2.4, 0.3), liso(OSSO), { bisel: 0.5, contorno: 0.2, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
}

const BRACO_NO_AR = uniao(COSTAS_DO_BRACO, uniao(ESPELHO, levada(CAIXA_DAS_CRAVELHAS, DOBRA)))

/** O alaúde inteiro, do pé da caixa (-22,4) à ponta dobrada (19,5). */
export function alaude(q: Luthier, posto: Posto, sem: number): void {
  const coisa = coisaEm(q.c, q.cena, posto)
  coisa.sombra(CASCO_DO_ALAUDE, 5.4)
  sombraNoAr(q.cena, posto, BRACO_NO_AR, 6.4)
  caixaDoAlaude(q, coisa, sem)
  bracoDoAlaude(q, coisa, sem + 20, ESPELHO, COSTAS_DO_BRACO)
  for (const [y0, y1] of CORDAS_DO_ALAUDE) corda(coisa, [[CAVALETE + 0.2, y0], [PESTANA + 0.3, y1]], 0.6)
}

// ---------- o alaúde quebrado ----------

/** O tampo afundado, da boca à beira, e as rachaduras que saem dele pelo veio. */
const ROMBO: readonly Ponto[] = [[-11, 0.8], [-9.6, -1], [-7, -2.6], [-3.9, -1.7], [-3.6, 0.6], [-1.8, 2], [-3.4, 3.2], [-5.4, 5.6], [-8, 4.9], [-10.2, 7], [-12.6, 5.2], [-11.8, 3]]
const RACHADURAS: readonly (readonly Ponto[])[] = [
  [[-11.6, 4], [-14.4, 4.5], [-17.4, 4], [-20.6, 4.6]],
  [[-9.8, -0.8], [-13, -1.5], [-16, -1.2], [-19.4, -2]],
  [[-3.4, 1.2], [-0.8, 1.7], [1.8, 1.4]],
]
/**
 * Onde o braço partiu: de viés, com duas farpas compridas ao longo do veio. A linha é a mesma dos dois lados, e os pedaços
 * se encaixam; em zigue-zague de dentes iguais, a ponta partida virava uma mãozinha.
 */
const QUEBRA: readonly Ponto[] = [[5.4, -9], [5, -3], [3.2, -1.7], [6.4, -0.9], [2.4, 0.5], [4.9, 1.2], [1.4, 2.7], [1.8, 9]]
const FARPA_DA_CAIXA = poligono([[-8, -9], ...QUEBRA, [-8, 9]])
const FARPA_DO_BRACO = poligono([[24, -9], ...QUEBRA, [24, 9]])
/** A madeira nova que a quebra mostra. */
const LASCA: Rgb = [0xd2, 0xb0, 0x84]

function dentro(a: Forma, b: Forma): Forma {
  return { b: a.b, d: (x, y) => Math.max(a.d(x, y), b.d(x, y)) }
}

/** O claro da madeira recém-partida, nos últimos px antes da farpa. */
function pontaPartida(coisa: Coisa, forma: Forma, farpa: Forma, sem: number): void {
  coisa.por(dentro(forma, farpa), liso(LASCA), {
    bisel: 0.4,
    contorno: 0.16,
    textura: coisa.pintada((px, py, s, escala) => {
      const ate = -farpa.d(px, py)
      s[3] += ruido(px * 0.3 + sem, py * 3) * 0.24
      s[5] = limitar((1.1 + ruido(px * 0.9, py * 2.4 + sem) * 0.9 - ate) * escala, 0, 1)
    }),
  })
}

/** O alaúde depois da briga: a caixa afundada, o braço partido e virado, e as cordas soltas entre um e outro. */
export function alaudeQuebrado(q: Luthier, sem: number): void {
  const daCaixa: Posto = { x: -1.7, y: -0.9, ang: -0.07, k: 0.9 }
  // O braço caiu virado para cima, longe do toco, e só as cordas ainda o seguram.
  const doBraco: Posto = { x: 4.4, y: 10.3, ang: -0.92, k: 0.9 }
  const caixaDele = coisaEm(q.c, q.cena, daCaixa)
  const braco = coisaEm(q.c, q.cena, doBraco)
  const toco = uniao(dentro(ESPELHO, FARPA_DA_CAIXA), dentro(COSTAS_DO_BRACO, FARPA_DA_CAIXA))
  const pedaco = uniao(dentro(ESPELHO, FARPA_DO_BRACO), levada(CAIXA_DAS_CRAVELHAS, DOBRA))
  caixaDele.sombra(CASCO_DO_ALAUDE, 5)
  sombraNoAr(q.cena, daCaixa, toco, 5)
  braco.sombra(pedaco, 2.6)

  // A ripa do casco que soltou e as lascas do tampo, no chão.
  const ripa = cadeia(curva([[-19.6, 8.2], [-15.6, 11], [-9.6, 12], [-4.4, 11.3]], 5), 0.8)
  caixaDele.sombra(ripa, 1.6, 0.28)
  caixaDele.por(ripa, q.madeira, { tabua: 0, bisel: 0.7, contorno: 0.24, tom: 1.2, semente: sem + 40 })
  for (const [x, y, ang, l] of [[4.4, 5, 0.5, 2.4], [15.6, 9.6, -0.7, 1.9], [1.6, 10.2, -0.2, 1.6]] as const) {
    const lasca = levada(poligono([[-l, -0.3], [l * 0.2, -0.85], [l, -0.1], [l * 0.3, 0.7], [-l * 0.7, 0.5]]), { x, y, ang })
    caixaDele.sombra(lasca, 0.9, 0.26)
    caixaDele.por(lasca, q.tampo, { tabua: 0, bisel: 0.4, contorno: 0.2, eixo: ang, semente: sem + 41 })
  }

  caixaDoAlaude(q, caixaDele, sem, (px, py, s, escala) => {
    for (const r of RACHADURAS) tingir(s, OCO, 0.8 * traco(distanciaAoTraco(px, py, r), 0.26, escala))
  })
  const rombo = poligono(ROMBO)
  caixaDele.por(rombo, liso(OCO), {
    bisel: 0,
    contorno: 0,
    recesso: { k: 1.7, forca: 0.36 },
    // Pelo rombo se vê o casco por dentro: as ripas, no escuro.
    textura: caixaDele.pintada((px, py, s, escala) => {
      const beira = traco(rombo.d(px, py) + 0.3, 0.3, escala)
      s[3] += (1 - beira) * (0.34 + 0.2 * Math.sin((py - px * 0.06) * 1.9) + ruido(px * 0.2 + sem, py) * 0.2)
      tingir(s, LASCA, 0.75 * beira)
    }),
  })
  // O toco do braço, com a farpa.
  caixaDele.por(dentro(COSTAS_DO_BRACO, FARPA_DA_CAIXA), q.madeira, { tabua: 0, bisel: 1.2, contorno: 0.2, luz: 0.5 * claridade(caixaDele.luz, 0, -0.9), semente: sem + 7 })
  caixaDele.por(dentro(ESPELHO, FARPA_DA_CAIXA), q.madeira, { tabua: 0, bisel: 0.7, contorno: 0.2, semente: sem + 1, textura: espelhoComTrastes(caixaDele, sem) })
  pontaPartida(caixaDele, ESPELHO, FARPA_DA_CAIXA, sem)
  bracoDoAlaude(q, braco, sem + 20, dentro(ESPELHO, FARPA_DO_BRACO))
  pontaPartida(braco, ESPELHO, FARPA_DO_BRACO, sem + 5)

  // As cordas: duas ainda presas nas duas pontas, frouxas, e uma que arrebentou e enrolou.
  const naMesa: Por = (forma, mat, o) => {
    q.cena.sombras.push({ forma, z: 1.6, forca: 0.24, suave: 0.6, solta: true })
    q.cena.partes.push(q.c.peca(forma, mat, o))
  }
  cordaFrouxa(naMesa, [[-16.9, -1.8], [-9, -3.6], [-0.6, -5.6], [6, -7], [10.6, -5.2], [12.4, -0.6]])
  cordaFrouxa(naMesa, [[-16.9, 0.2], [-8, -1.6], [0.4, -2.8], [5.4, -1.8], [7.4, 0.6], [9.6, 0.6], [12, 0.2]])
  cordaFrouxa(naMesa, [[13, -0.4], [14.2, -5], [17.4, -9], [20, -7.8], [18.8, -5.2], [16.8, -6.2]])
}

// ---------- a rabeca ----------

/** O oito: o bojo grande à esquerda, a cintura e o bojo pequeno. */
const OITO: readonly Ponto[] = [[-16, 0], [-15.5, 2.8], [-13.9, 5], [-11.2, 6.1], [-8.6, 5.3], [-6.7, 3.9], [-4.4, 3.6], [-2.3, 4.5], [0.1, 5], [2, 3.8], [2.9, 1.7]]
const TAMPO_DA_RABECA = contornoDe(OITO)
/** A abertura em "f", de um lado do cavalete; a do outro lado é o espelho dela. */
const EFE: readonly Ponto[] = [[-10.5, 2.7], [-10.1, 3.5], [-9.2, 3.4], [-8, 2.75], [-6.8, 2.1], [-6, 2.05], [-5.7, 2.8]]
/** Quanto do verniz entra na madeira clara escolhida. */
const TINTA_DO_VERNIZ = 0.46

function tampoDaRabeca(coisa: Coisa, sem: number): Textura {
  return coisa.pintada((px, py, s, escala) => {
    const ate = -TAMPO_DA_RABECA.d(px, py)
    // Abaulado em dois montes, um em cada bojo; o verniz fica mais escuro perto da beira.
    const doMonte = px < -4.6 ? px + 11 : px - 0.2
    s[3] += contida(veio(px, py, sem) + claridade(coisa.luz, -0.035 * doMonte, -0.055 * py) + 0.05) - 0.24 * Math.exp((-ate * ate) / 2.6)
    tingir(s, FILETE, 0.55 * traco(ate - 1.25, 0.2, escala))
    tingir(s, OCO, 0.9 * traco(distanciaAoTraco(px, Math.abs(py), EFE), 0.34, escala))
  })
}

/** A rabeca, do pé (-16) à voluta (18,4). */
export function rabeca(q: Luthier, posto: Posto, sem: number): void {
  const coisa = coisaEm(q.c, q.cena, posto)
  const { por } = coisa
  const braco = poligono([[-3.8, -1.6], [10.4, -1.1], [10.4, 1.1], [-3.8, 1.6]])
  const cabeca = uniao(poligono([[10, -1.45], [15.6, -0.95], [15.6, 0.95], [10, 1.45]]), elipse(16.6, 0, 1.85, 1.55))
  coisa.sombra(TAMPO_DA_RABECA, 4)
  sombraNoAr(q.cena, posto, uniao(braco, cabeca), 4.4)
  const envernizado: MaterialDaPeca = { classe: 'madeira', rgb: misturar(q.tampo.rgb, VERNIZ, TINTA_DO_VERNIZ) }
  por(TAMPO_DA_RABECA, envernizado, { tabua: 0, bisel: 1.1, contorno: 0.24, semente: sem, textura: tampoDaRabeca(coisa, sem) })
  ;([[11.4, -1], [13.4, 1]] as const).forEach(([x, lado], i) => cravelha(por, x, lado, 1.1, q.madeira, sem + 3 + i))
  por(cabeca, q.madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, tom: 1.05, semente: sem + 5, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
  por(menos(elipse(16.7, 0, 1.05, 0.95), elipse(16.9, 0.1, 0.5, 0.45)), liso(OCO), { bisel: 0, contorno: 0, alfa: 0.6 })
  por(caixa(11, -0.5, 14.8, 0.5, 0.4), liso(OCO), { bisel: 0, contorno: 0.1 })
  por(braco, q.madeira, { tabua: 0, bisel: 0.8, contorno: 0.2, tom: 0.8, semente: sem + 6, projeta: { dist: 1.2, forca: 0.36, suave: 0.6 } })
  por(poligono([[-15.8, -0.7], [-10.9, -1.7], [-10.7, 0], [-10.9, 1.7], [-15.8, 0.7]]), q.madeira, { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.8, semente: sem + 7, projeta: { dist: 0.8, forca: 0.34, suave: 0.5 } })
  por(caixa(-8.4, -2.1, -7.4, 2.1, 0.3), liso(OSSO), { bisel: 0.4, contorno: 0.2, projeta: { dist: 1.1, forca: 0.36, suave: 0.5 } })
  for (const y of [-1.05, 0, 1.05]) corda(coisa, [[-11, y * 0.9], [-7.9, y], [10.4, y * 0.62]], -3.8)
  por(caixa(10, -1.2, 10.8, 1.2, 0.2), liso(OSSO), { bisel: 0.3, contorno: 0.2 })
}

/** O arco da rabeca, do talão (-17,5) à ponta (17,5): a vara curva, a crina esticada e o vão entre as duas. */
export function arcoDaRabeca(q: Luthier, posto: Posto, sem: number): void {
  const { por, sombra, pintada } = coisaEm(q.c, q.cena, posto)
  const vara = cadeia(curva([[-17.6, 0.5], [-12.4, 2.2], [-4.4, 3.4], [4.6, 3.4], [12.2, 2.1], [17.5, -0.6]], 4), 0.75)
  const crina = poligono([[-15.8, -1.4], [17.2, -1.25], [17.2, -0.35], [-15.8, -0.15]])
  const talao = poligono([[-17, -1.6], [-13, -1.6], [-12.7, 1.6], [-16.4, 0.9]])
  sombra(uniao(vara, uniao(crina, talao)), 1.8, 0.3)
  por(crina, liso([0xe2, 0xd8, 0xbc]), {
    bisel: 0.3,
    contorno: 0.14,
    textura: pintada((px, py, s) => {
      s[3] += ruido(px * 0.04 + sem, py * 5) * 0.2
    }),
  })
  por(vara, q.madeira, { tabua: 0, bisel: 0.75, contorno: 0.24, tom: 1.06, semente: sem, projeta: { dist: 1, forca: 0.3, suave: 0.5 } })
  por(talao, q.madeira, { tabua: 0, bisel: 0.7, contorno: 0.24, tom: 0.82, semente: sem + 1, projeta: { dist: 0.8, forca: 0.3, suave: 0.5 } })
  por(caixa(-13.6, -1.7, -12.8, 1.4, 0.2), LATAO, { tabua: 0, bisel: 0.4, contorno: 0.24, metal: 0.1, semente: sem + 2 })
  por(elipse(17.4, -0.7, 0.9, 0.75), liso(OSSO), { bisel: 0.5, contorno: 0.24 })
}

// ---------- a flauta ----------

/** A meia grossura do tubo, o primeiro furo e o passo de um para o outro. */
const TUBO = 1.95
const FURO = -4.6
const PASSO_DOS_FUROS = 2.85
const FUROS = 6

/** Um torneado redondo de meia grossura `meia`: a faixa clara do lado da luz e o outro lado fundo. */
function redondo(coisa: Coisa, meia: number, sem: number): Risco {
  return (px, py, s) => {
    s[3] += Math.min(LUZ_DO_CLARO, 0.72 * claridade(coisa.luz, 0, 0.75 * inclinacaoDoRolo(py / (meia + 0.35))) + veio(px, py, sem))
  }
}

/** A flauta, do bico (-19,4) ao pé (18,8), com o cordão de pendurar. */
export function flauta(q: Luthier, posto: Posto, sem: number): void {
  const coisa = coisaEm(q.c, q.cena, posto)
  const { por, sombra, pintada } = coisa
  const tubo = caixa(-13.4, -TUBO, 13.6, TUBO, 0.2)
  const bico = poligono([[-19.4, -0.8], [-18.4, -1.6], [-13, -2.15], [-13, 2.15], [-18.4, 1.6], [-19.4, 0.8]])
  const pe = poligono([[13.2, -2], [15, -2.05], [17.4, -2.75], [18.8, -2.5], [18.8, 2.5], [17.4, 2.75], [15, 2.05], [13.2, 2]])
  const cordao = cadeia(curva([[17.6, 2.4], [18.2, 5.4], [14.8, 7.5], [10.4, 6.4], [6.6, 7], [3.6, 8.8]], 5), 0.5)
  const borla = poligono([[4.2, 7.9], [4.5, 9.4], [0.4, 11.6], [-0.6, 11], [-0.4, 10.3], [-1.3, 9.9], [-0.7, 9.3], [-1.1, 8.5]])
  sombra(uniao(tubo, uniao(bico, pe)), 3.6)
  sombra(uniao(cordao, borla), 1.2, 0.28)
  const couro = liso(misturar(q.madeira.rgb, [0x6a, 0x44, 0x34], 0.5))
  por(cordao, couro, { bisel: 0.5, contorno: 0.2 })
  por(borla, liso(VERMELHO_DA_FITA), {
    bisel: 0.5,
    contorno: 0.22,
    textura: pintada((px, py, s) => {
      s[3] += 0.16 * Math.sin((py + px * 0.45) * 4.4)
    }),
  })
  por(elipse(4.1, 8.6, 1.05, 1.15), liso(VERMELHO_DA_FITA), { bisel: 0.9, contorno: 0.24, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
  const doTubo = redondo(coisa, TUBO, sem)
  por(tubo, q.tampo, {
    tabua: 0,
    bisel: 0.3,
    contorno: 0.22,
    semente: sem,
    textura: pintada((px, py, s, escala) => {
      doTubo(px, py, s, escala)
      // Os seis furos: o escuro redondo e a beira de baixo, que pega luz.
      const i = limitar(Math.round((px - FURO) / PASSO_DOS_FUROS), 0, FUROS - 1)
      const [fx, fy] = [px - FURO - i * PASSO_DOS_FUROS, py + 0.1]
      s[3] += 0.05 * traco(Math.hypot(fx + coisa.luz[0] * 0.5, fy + coisa.luz[1] * 0.5) - 0.95, 0.3, escala)
      tingir(s, OCO, 0.94 * traco(Math.hypot(fx, fy), 0.82, escala))
      // A janela do som: a rampa cortada no tubo e a fenda.
      if (px < -7) {
        s[3] += 0.05 * traco(py, 1.05, escala) * traco(px + 9.2, 1.1, escala)
        tingir(s, OCO, 0.94 * traco(py, 1.05, escala) * traco(px + 10.9, 0.6, escala))
      }
    }),
  })
  for (const [forma, meia] of [[bico, 2], [pe, 2.4]] as const) {
    por(forma, q.madeira, { tabua: 0, bisel: 0.5, contorno: 0.24, semente: sem + 2, textura: pintada(redondo(coisa, meia, sem + 2)), projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  }
  for (const [x, meia] of [[-13, 2.35], [13.2, 2.25]] as const) {
    por(caixa(x - 0.6, -meia, x + 0.6, meia, 0.4), LATAO, { tabua: 0, bisel: 0.6, contorno: 0.24, metal: 0.12, tom: 0.98, semente: sem + 4 + hash(x, sem, 3), textura: pintada(redondo(coisa, meia, sem + 4)), projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } })
  }
}
