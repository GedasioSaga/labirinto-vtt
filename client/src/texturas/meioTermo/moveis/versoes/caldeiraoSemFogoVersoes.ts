/**
 * As VERSÕES do caldeirão solto (22/12/2026, família "Balcão e fogo da taverna"). A 1ª, `verde`, é a de partida e mora
 * em `../caldeiraoSemFogo.ts`. Cada uma muda o que se vê de longe, e não só a cor:
 *
 * - `azul`: o caldo abre em anéis partidos, e no lugar das duas alças o arame de carregar caiu para um lado;
 * - `sopa`: parada, com os pedaços boiando e a colher de pau apoiada no beiço;
 * - `transbordando`: menor, com a espuma passando do beiço e o caldo escorrendo pelo chão;
 * - `vazio`: só o ferro, com a parede de dentro clara do lado de lá da luz;
 * - `tombado`: deitado, de boca para baixo à direita, com o caldo derramado.
 */
import { hash, misturar } from '../../../ruido'
import type { VersoesDesenhadas } from '.'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { cadeia, dentroDe, elipse, menos, type Forma, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type Textura } from '../motor'
import { levada, mancha, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { brilhar, ladoDaLuz } from '../apoioDosComesEBebes'
import { emendadas, type Gota } from '../apoioDoFogoEVela'
import { passo } from '../fossoDeArena'
import {
  BATATA, bolhas, CALDO_AZUL, CALDO_DE_SOPA, CALDO_VERDE, caldoNaBoca, CARNE, CENOURA, colherDePau, ESCURO_DA_PANELA, espuma, folhaNaSopa, fundoVazio, luzDoCaldo, pedacoNaSopa,
  type Boca, type Caldo, type FolhaNaSopa, type PedacoNaSopa,
} from '../apoioDoBalcaoEFogo'
import { caldeiraoEmPe, encherDeCaldo, luzNoPiso, PEGADA_DO_CALDEIRAO, type BolhaNaBoca } from '../caldeiraoSemFogo'

const noCaldeirao = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => noTamanho(c, cena, PEGADA_DO_CALDEIRAO, (alvo) => {
  alvo.corDoPiso = ESCURO_DA_PANELA
  desenhar(c, alvo)
})

// ---------- azul ----------

const BOLHAS_DO_AZUL: readonly BolhaNaBoca[] = [[196, 0.82, 1.7], [210, 0.74, 1.1], [184, 0.9, 0.9], [128, 0.84, 1.3], [-66, 0.8, 1.5], [-54, 0.88, 0.9], [262, 0.62, 1]]

const azul = noCaldeirao((c, cena) => {
  luzNoPiso(c, cena, [-0.6, -1.4], 25, CALDO_AZUL.clara, 9901)
  const panela = caldeiraoEmPe(c, cena, { meio: [-0.6, -1.6], alcas: 0, pes: 0.5, arame: 1.05, sem: 9910 }, (boca) => {
    encherDeCaldo(c, cena, boca, { caldo: CALDO_AZUL, mexido: { jeito: 'aneis', voltas: 3, fase: -0.1, centro: [-0.24, 0.2] }, espuma: [-0.5, 0.95, 8, 2.8], bolhas: BOLHAS_DO_AZUL, sem: 9930 })
  })
  luzDoCaldo(c, cena, { meio: panela.meio, r: panela.boca }, CALDO_AZUL, 5, 0.34, 9950)
})

// ---------- de sopa ----------

/** Dois montes, um de cada lado da colher, e a sopa à vista entre eles. */
const PEDACOS: readonly PedacoNaSopa[] = [
  [BATATA, 162, 0.5, 2.9, 2.3, 0.4],
  [CENOURA, 128, 0.66, 2.3, 2.1, 1.2],
  [CARNE, 190, 0.74, 2.7, 1.9, 2.4],
  [CENOURA, 100, 0.34, 1.9, 1.7, 0.2],
  [BATATA, 62, 0.68, 2.4, 2, 2.9],
  [CARNE, 82, 0.84, 2.1, 1.5, 0.3],
  [CENOURA, -92, 0.74, 2.1, 1.8, 1.9],
  [BATATA, -118, 0.56, 1.9, 1.7, 0.9],
]
const FOLHAS_DE_ERVA: readonly FolhaNaSopa[] = [[146, 0.82, 0.6], [20, 0.5, 2.2], [40, 0.84, 1.1], [-70, 0.42, 2.8], [214, 0.44, 0.1]]

function sopaComPedacos(c: ContextoDoMovel, cena: Cena, boca: Boca, sem: number): void {
  caldoNaBoca(c, cena, boca, CALDO_DE_SOPA, { jeito: 'parado' }, sem)
  PEDACOS.forEach((p, i) => pedacoNaSopa(c, cena, boca, p, sem + 5 + i))
  FOLHAS_DE_ERVA.forEach((folha, i) => folhaNaSopa(c, cena, boca, folha, sem + 20 + i))
}

const sopa = noCaldeirao((c, cena) => {
  const panela = caldeiraoEmPe(c, cena, { meio: [-1.2, 1.4], alcas: 0.42, pes: 2.4, sem: 10010 }, (boca) => sopaComPedacos(c, cena, boca, 10030))
  // A colher entra na sopa: a concha some no caldo, e o cabo apoia no beiço e sobra para fora.
  const [x, y] = panela.meio
  const cabo = materialDaPeca('pinho')
  const concha = elipse(x + 2.6, y - 2.4, 4.4, 3.4)
  cena.partes.push(c.peca(concha, liso(CALDO_DE_SOPA.cor), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5, suave: 2.4, tom: 0.74, semente: 10061 }))
  colherDePau(c, cena, { x: x + 9.6, y: y - 10.2, ang: Math.PI - 0.84, k: 0.86 }, cabo, 10062, 5)
  // O caldo por cima da ponta da concha: ela está enfiada, e não pousada.
  cena.partes.push(c.peca(elipse(x + 0.6, y - 0.4, 4.4, 3.6), liso(CALDO_DE_SOPA.cor), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.86, suave: 3, semente: 10064 }))
})

// ---------- o caldo no chão ----------

/** O caldo derramado: fundo no meio, fino e claro na beira, com o reflexo partido e a luz fraca dele. */
function caldoNoChao(c: ContextoDoMovel, cena: Cena, forma: Forma, caldo: Caldo, sem: number, grossa = 1): void {
  const [lx, ly] = ladoDaLuz(c)
  const E = 0.3
  const textura: Textura = (_u, _v, px, py, _p, s, escala) => {
    const t = -forma.d(px, py)
    s[3] += ruido(px * 0.17 + sem, py * 0.17) * 0.24
    s[4] = caldo.aceso * 0.7
    tingir(s, caldo.clara, 0.7 * passo(1.7 * grossa, 0.3, t) + 0.24 * passo(-0.05, 0.25, ruido(px * 0.11, py * 0.11 + sem)))
    if (t > 3.6) return
    const gx = forma.d(px + E, py) - forma.d(px - E, py)
    const gy = forma.d(px, py + E) - forma.d(px, py - E)
    const paraLuz = (gx * lx + gy * ly) / (Math.hypot(gx, gy) || 1)
    const partido = passo(-0.14, 0.06, ruido(px * 0.34 + sem * 5, py * 0.34))
    brilhar(s, 0.8 * partido * passo(0.4, 0.85, paraLuz) * traco(t - 1.7 * grossa, 0.42, escala), caldo.espuma)
  }
  cena.partes.push(c.peca(forma, liso(caldo.cor), { tabua: 0, bisel: 0.9, contorno: 0.14, alfa: 0.95, textura, semente: sem }))
}

/** Os respingos soltos: cada um esticado para longe de onde caiu. */
function respingos(c: ContextoDoMovel, cena: Cena, de: Ponto, lista: readonly Gota[], caldo: Caldo, sem: number): void {
  lista.forEach(([x, y, r], i) => {
    const ang = Math.atan2(y - de[1], x - de[0])
    const gota = levada(mancha([[-r * 1.5, 0], [-r * 0.2, -r * 0.8], [r, -r * 0.5], [r * 1.1, r * 0.5], [-r * 0.1, r * 0.86]]), { x, y, ang: ang + (hash(i, 1, sem) - 0.5) * 0.5 })
    caldoNoChao(c, cena, gota, caldo, sem + i, 0.5)
  })
}

// ---------- transbordando ----------

/** O caminho do caldo pelo chão, em gotas emendadas: desce do beiço, abre a poça e larga um braço para cada lado. */
const POCA_DO_VERDE: readonly Gota[] = [[2, 3.4, 6.4], [8, 8.4, 6.4], [13.4, 11.8, 7], [16.4, 6.4, 4.4], [18.6, 1.6, 2.6], [9.6, 17.4, 5], [3.4, 20, 2.9], [18.8, 16.6, 4.2]]
const RESPINGOS_DO_VERDE: readonly Gota[] = [[22.4, 9.6, 1.2], [21.6, -4.8, 1.1], [-3.8, 21.8, 1.3], [23, 21.6, 0.9], [14.6, 22.6, 1]]
const PANELA_CHEIA_DEMAIS = { meio: [-7.2, -7.4], k: 0.76 } as const

const transbordando = noCaldeirao((c, cena) => {
  luzNoPiso(c, cena, [2, 2], 23, CALDO_VERDE.clara, 10101)
  caldoNoChao(c, cena, emendadas(POCA_DO_VERDE, 4.2, 0.7, 10102), CALDO_VERDE, 10102)
  respingos(c, cena, [6, 6], RESPINGOS_DO_VERDE, CALDO_VERDE, 10110)
  const { meio, k } = PANELA_CHEIA_DEMAIS
  const panela = caldeiraoEmPe(c, cena, { meio, k, alcas: -0.62, pes: 2.6, sem: 10120 }, (boca) => {
    caldoNaBoca(c, cena, boca, CALDO_VERDE, { jeito: 'espiral', voltas: 2.4, fase: 0.4 }, 10130)
  })
  const [x, y] = meio
  // O que passou do beiço: uma língua que cobre o ferro e entra na poça, com a espuma nascendo em cima dela.
  const lingua = emendadas([[x + 5.6, y + 5, 5.2], [x + 9.4, y + 9, 5], [x + 12.4, y + 12.6, 5.4], [x + 3, y + 11.4, 2.4], [x + 4, y + 14.4, 1.9]], 3.4, 0.4, 10140)
  caldoNoChao(c, cena, lingua, CALDO_VERDE, 10141)
  // A espuma sobe na boca e vai embora em farrapos pela língua: gorda no beiço, miúda na ponta.
  const cachos: readonly Gota[] = [
    [x + 1.4, y + 1.2, 2.6], [x + 4.4, y + 2.6, 3], [x + 1.2, y + 5, 2.7], [x - 2, y + 4.4, 2.2], [x + 4.6, y + 6, 2.9], [x + 7.8, y + 5, 2.5], [x + 7.2, y + 8.4, 2.4], [x + 5, y - 0.8, 1.8],
    [x - 4.6, y + 6.2, 1.7], [x + 1.4, y + 8.4, 1.8], [x + 9.8, y + 8.4, 1.7], [x + 8.2, y + 2, 1.5], [x - 1.4, y + 7.4, 1.4], [x + 10.4, y + 11.4, 1.5], [x + 7.6, y + 11.2, 1.3], [x + 12.6, y + 10, 1],
  ]
  espuma(c, cena, misturar(CALDO_VERDE.espuma, CALDO_VERDE.clara, 0.3), cachos, 10150, undefined, CALDO_VERDE.aceso)
  bolhas(c, cena, CALDO_VERDE, [[x + 3.4, y + 1.6, 1.7], [x + 5.8, y + 5.4, 1.3], [x + 0.4, y + 5.4, 1.2], [x + 8, y + 7, 1], [x - 4.4, y - 4.6, 1.5], [x - 2.4, y - 6.4, 1], [x + 12.4, y + 5.4, 1.5], [15, 12.6, 1.7], [18, 14.4, 1.1], [9.4, 17.6, 1.4]], 10160)
  luzDoCaldo(c, cena, { meio: panela.meio, r: panela.boca }, CALDO_VERDE, 4, 0.3, 10170)
})

// ---------- vazio ----------

const vazio = noCaldeirao((c, cena) => {
  caldeiraoEmPe(c, cena, { alcas: 0.24, pes: 0.98, sem: 10210 }, (_boca, panela) => fundoVazio(c, cena, panela, 0.56, 10230))
})

// ---------- tombado ----------

/** O caldeirão deitado, do fundo (-15,5) ao beiço (13): a distância ao longo e a meia largura (px). */
const DEITADO: readonly Ponto[] = [[-15.6, 0.4], [-15.2, 4.4], [-13.6, 8.6], [-10.6, 12.6], [-6, 15.4], [-1, 16.2], [4, 15], [8, 12.7], [10.4, 12]]
/** Onde ele parou: o meio e para onde a boca aponta (rad). */
const TOMBO: Lugar = { x: -5.4, y: -5.2, ang: 0.6 }
/** A boca deitada, vista meio de lado: onde ela fica e os meios eixos por fora e por dentro (px). */
const BOCA_DEITADA = { x: 10.4, rx: 7.2, ry: 14.8, dentroX: 5.1, dentroY: 12.2 } as const
const POCA_DO_TOMBO: readonly Gota[] = [[2.6, 1.4, 6.2], [8.4, 5.6, 8], [15, 10.4, 7.4], [10, 15.6, 5.4], [3, 13.8, 3.6], [19.2, 3.6, 3.8], [18.6, 18, 3.6], [-1.8, 17.8, 2]]
const RESPINGOS_DO_TOMBO: readonly Gota[] = [[22.2, 11.4, 1.2], [21.4, -3.2, 1.3], [11, 22.6, 1.1], [-6.6, 19.6, 1.1], [23, 21.4, 0.9]]

/** A meia largura do bojo deitado e a inclinação dela, no ponto `ao` do eixo. */
function perfilDeitado(ao: number): Ponto {
  let i = 1
  while (i < DEITADO.length - 1 && ao > DEITADO[i][0]) i += 1
  const [x0, m0] = DEITADO[i - 1]
  const [x1, m1] = DEITADO[i]
  const t = Math.max(0, Math.min(1, (ao - x0) / (x1 - x0)))
  return [m0 + (m1 - m0) * t, (m1 - m0) / (x1 - x0)]
}

/** Deitado e com a poça, ele precisa de mais lugar que em pé: tudo encolhe um nada para caber na mesma pegada (px). */
const ESPACO_DO_TOMBO: Ponto = [54.4, 54.4]

const tombado: MontarMovel = (c, alvo) => noTamanho(c, alvo, ESPACO_DO_TOMBO, (cena) => {
  cena.corDoPiso = ESCURO_DA_PANELA
  const { metal } = c.m
  luzNoPiso(c, cena, [8, 8], 17, CALDO_VERDE.clara, 10301)
  caldoNoChao(c, cena, emendadas(POCA_DO_TOMBO, 4.6, 0.7, 10302), CALDO_VERDE, 10302)
  respingos(c, cena, [4, 3], RESPINGOS_DO_TOMBO, CALDO_VERDE, 10310)
  bolhas(c, cena, CALDO_VERDE, [[14.6, 6.8, 1.6], [16.8, 9, 1], [8, 13.4, 1.3], [17.6, 15.4, 1.2], [11.6, 10.2, 0.9]], 10320)
  const por = porNoLugar(c, cena, TOMBO)
  // Os pés: dois à vista no fundo da panela, o outro ficou embaixo.
  for (const [i, lado] of [-1, 1].entries()) {
    const pe = cadeia([[-10, 7.4 * lado], [-16.2, 10.4 * lado]], 2.4)
    cena.sombras.push(contato(levada(pe, TOMBO), 0.3), { forma: levada(pe, TOMBO), z: 6 })
    por(pe, metal, { tabua: 0, bisel: 2.1, contorno: 0.22, metal: 0.1, tom: 0.9, semente: 10330 + i })
  }
  const corpo = mancha([...DEITADO, ...[...DEITADO].reverse().map(([ao, de]): Ponto => [ao, -de])])
  // A sombra sai de um ovo do tamanho do bojo: pela silhueta de verdade custava mais que o resto do desenho.
  const noChao = levada(elipse(-2.4, 0, 13.4, 16.2), TOMBO)
  cena.sombras.push(contato(noChao, 0.36), { forma: noChao, z: 15, forca: 0.32 })
  const luz = luzNaCoisa(c.giro, TOMBO.ang)
  const grao = texturaDaClasse(metal.classe)
  // Roliço deitado: a altura em cada ponto é a da roda que passa ali, e a luz sai da inclinação dela.
  const volume = noLugar(TOMBO, (ao, de, s) => {
    const [meia, abre] = perfilDeitado(ao)
    const alto = Math.max(meia * 0.3, Math.sqrt(Math.max(0, meia * meia - de * de)))
    const inclina = Math.max(-2.4, Math.min(2.4, (meia * abre) / alto))
    s[3] += Math.max(-0.34, 0.62 * claridade(luz, inclina, -de / alto))
  })
  por(corpo, metal, {
    tabua: 0,
    bisel: 0,
    contorno: 0.12,
    metal: 0,
    tom: 0.94,
    semente: 10340,
    projeta: { dist: 5, forca: 0.38, suave: 2.2 },
    textura: (u, v, x, y, p, s, escala) => {
      grao?.(u, v, x, y, p, s, escala)
      volume(u, v, x, y, p, s, escala)
    },
  })
  // As duas alças, uma de cada lado da boca. O arame caído por cima do bojo, no lugar delas, lia como uma segunda boca.
  for (const [i, lado] of [-1, 1].entries()) {
    const alca = cadeia([[8.6, 11.4 * lado], [9.2, 16.4 * lado], [7.2, 18.8 * lado], [2.8, 19.4 * lado], [0.4, 17.8 * lado], [0.2, 14.8 * lado]], 1.25)
    cena.sombras.push({ forma: levada(alca, TOMBO), z: 10, forca: 0.26, suave: 1.4 })
    por(alca, metal, { tabua: 0, bisel: 1.2, contorno: 0.2, metal: 0.24, tom: 1.16, semente: 10345 + i, projeta: { dist: 2, forca: 0.42, suave: 1 } })
  }
  const { x, rx, ry, dentroX, dentroY } = BOCA_DEITADA
  por(menos(elipse(x, 0, rx, ry), elipse(x + 0.5, 0, dentroX - 0.4, dentroY - 0.4)), metal, { tabua: 0, bisel: 1.2, contorno: 0.16, metal: 0.2, tom: 1.16, semente: 10355, projeta: { dist: 1.9, forca: 0.42, suave: 1.1 } })
  // Por dentro: a parede escura, com a luz só na volta de lá, e o resto do caldo correndo para fora.
  const dentro = elipse(x + 0.5, 0, dentroX, dentroY)
  const parede = noLugar(TOMBO, (ao, de, s) => {
    const [px, py] = [(ao - x - 0.5) / dentroX, de / dentroY]
    s[3] += 0.34 * passo(0.45, 1, Math.hypot(px, py)) * passo(0.1, -0.9, px * luz[0] + py * luz[1]) - 0.1 * passo(0.9, 0.2, Math.hypot(px, py))
  })
  por(dentro, metal, { tabua: 0, bisel: 0, contorno: 0.1, metal: 0, tom: 0.62, textura: parede, semente: 10350 })
  caldoNoChao(c, cena, levada(dentroDe(mancha([[x - 3.6, 2.4], [x - 1.4, 7.8], [x + 2.6, 11.2], [x + 8, 10], [x + 8, -4], [x + 3.4, -5.6], [x - 1.6, -2.4]]), elipse(x + 0.5, 0, dentroX + 0.6, dentroY + 0.6)), TOMBO), CALDO_VERDE, 10352)
  // O caldo passa por cima da beira de baixo do beiço: é por ali que ele sai.
  caldoNoChao(c, cena, levada(emendadas([[x + 3.2, 2.6, 4], [x + 8, 3.2, 5], [x + 5, 7.4, 2.8]], 3, 0.3, 10358), TOMBO), CALDO_VERDE, 10359)
})

export const versoesDoCaldeiraoSemFogo: VersoesDesenhadas = { azul, sopa, transbordando, vazio, tombado }
