/**
 * OS BRINQUEDOS DO PARQUE (30/12/2026): as versões grandes da roda-gigante e do carrossel, que se juntam às de madeira de sempre, e o barco
 * que balança.
 *
 * A roda é desenhada de frente, como a de antes: do alto ela seria um risco. O aro gira, e as cabines dão a volta sem virar. O carrossel e o
 * barco são vistos de cima; o barco vai e volta ao comprido, por baixo da trave que o segura.
 */
import { misturar, type Rgb } from '../../../ruido'
import type { Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { beira, mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, noTubo, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, usoDe, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import {
  CREME, daFeira, deFerro, desbotada, emGomosDeLona, emListras, emRoda, emTabuas, estrela, MADEIRA_ESCURA, OURO, porCavalinho, porLampadas, porLuzParada, porMato, raiosEmRoda, sanefa, trelicaEmRoda,
} from './apoio'

// ---------- a roda-gigante ----------

const RODA = naMedida(9, 9)
const EIXO: Ponto = [0, -20]
const RAIO = 184
const CABINES = 10
const VOLTA_DA_RODA_S = 46
/** A cabine pende do pino: o meio dela fica abaixo do aro. */
const PENDE = 12

type JeitoDaRoda = 'deFerro' | 'colorida' | 'enferrujada'

/** A cabine de frente: o toldo em arco listrado, os dois montantes, o vão escuro e a banheira com a faixa dourada. `q` já está no pino. */
function porCabine(q: Obra, cor: Cor, n: number, estado: Estado): void {
  const uso = usoDe(estado, n)
  porSombraEmCima(q.em(6, 8), uniao(caixa(-24, 14, 24, 52, 10), poligono([[-29, 14], [0, -12], [29, 14]])), 11, n, 6, 0.22)
  q.bloco(caixa(-22, 8, 22, 34, 2), 12, 13, misturar(MADEIRA_ESCURA, [0x20, 0x1c, 0x22], 0.5), n + 1, { camada: 6, contorno: 0.5, pincel: (_x, y, s) => { s[3] -= 0.2 * (1 - (y - 8) / 26) } })
  q.bloco(caixa(-17, 22, 17, 34, 4), 13, 14.4, mais(cor, MADEIRA_ESCURA, 0.42), n + 2, { camada: 6, bisel: 1.4, contorno: 0.44 })
  q.bloco(uniao(caixa(-24, 6, -20.4, 36), caixa(20.4, 6, 24, 36)), 13, 15, OURO, n + 3, { camada: 6, bisel: 1, contorno: 0.44, metal: 0.3 })
  q.bloco(poligono([[-26, 31], [26, 31], [22, 50], [13, 56], [-13, 56], [-22, 50]]), 14, 17, cor, n + 4, {
    camada: 6, bisel: 2.6, contorno: 0.52,
    pincel: juntos((_x, y, s, _z, topo) => {
      if (!topo) return
      puxar(s, OURO, dentro(Math.abs(y - 37) - 2, 1))
      s[3] += 0.12 - 0.012 * (y - 31)
    }, uso),
  })
  q.bloco(uniao(poligono([[-30, 12], [-22, -4], [-8, -13], [8, -13], [22, -4], [30, 12]]), sanefaReta(-30, 30, 12, 5)), 15, 19, cor, n + 5, {
    camada: 6, bisel: 2.2, contorno: 0.52, pincel: juntos(emListras(12, estado === 'nova' ? CREME : desbotada(CREME), false, -30), (x, _y, s, _z, topo) => { if (topo) s[3] += 0.16 - 0.32 * Math.max(0, (x + 10) / 40) }, uso),
  })
  q.bloco(elipse(0, -12, 5, 5), 19, 23, OURO, n + 6, { camada: 6, bisel: 2, contorno: 0.48, metal: 0.4 })
}

/** A barra recortada em bicos redondos para baixo: a sanefa de frente. */
function sanefaReta(x0: number, x1: number, y: number, bicos: number) {
  const passo = (x1 - x0) / bicos
  return { b: [x0, y - 4, x1, y + 6] as const, d: (x: number, v: number) => Math.max(x0 - x, x - x1, y - 4 - v, v - y - 6 * Math.sqrt(Math.max(0, 1 - (2 * ((((x - x0) / passo) % 1 + 1) % 1) - 1) ** 2))) }
}

function porCavalete(o: Obra, cor: Cor, n: number, atras: boolean): void {
  const dx = atras ? 9 : 0
  const [ex, ey] = [EIXO[0] + dx, EIXO[1] - dx]
  const z = atras ? 2 : 5
  const pernas = uniao(barra(ex, ey, ex - 126, 232, 15), barra(ex, ey, ex + 126, 232, 15))
  const travas = uniao(barra(ex - 62, 104, ex + 62, 104, 9), barra(ex - 100, 180, ex + 100, 180, 9))
  o.bloco(travas, z, z + 1.4, mais(cor, MADEIRA_ESCURA, atras ? 0.46 : 0.2), n, { camada: 2, bisel: 1.4, contorno: 0.5, metal: 0.12 })
  o.bloco(pernas, z, z + 3, atras ? mais(cor, MADEIRA_ESCURA, 0.42) : cor, n + 1, { camada: 2, bisel: 2.6, contorno: 0.52, metal: 0.14 })
}

/** O aro inteiro: os dois anéis, a treliça entre eles, os raios e as lâmpadas. */
function porAro(o: Obra, jeito: JeitoDaRoda, ferro: Cor, pano: Cor): void {
  const [cx, cy] = EIXO
  const estado: Estado = jeito === 'enferrujada' ? 'gasta' : 'nova'
  const uso = usoDe(estado, 71)
  const daRoda: Cor = jeito === 'colorida' ? misturar(CREME, rgbDe(ferro), 0.14) : ferro
  const dosRaios = mais(daRoda, MADEIRA_ESCURA, 0.16)
  o.bloco(raiosEmRoda(cx, cy, 20, RAIO - 34, CABINES * 2, 2.4), 7, 8.4, dosRaios, 40, { camada: 4, bisel: 1.2, contorno: 0.46, metal: 0.2, pincel: uso })
  o.bloco(trelicaEmRoda(cx, cy, RAIO - 32, RAIO - 4, CABINES * 3, 2), 8, 9, dosRaios, 42, { camada: 4, bisel: 1, contorno: 0.44, metal: 0.2, pincel: uso })
  o.bloco(anel(cx, cy, RAIO * 0.44 + 3, RAIO * 0.44 + 3, RAIO * 0.44 - 3, RAIO * 0.44 - 3), 8, 9.4, jeito === 'colorida' ? pano : daRoda, 44, { camada: 4, bisel: 1.4, contorno: 0.48, metal: 0.24, pincel: uso })
  o.bloco(anel(cx, cy, RAIO - 28, RAIO - 28, RAIO - 36, RAIO - 36), 8, 10.6, daRoda, 46, { camada: 4, bisel: 2.2, contorno: 0.52, metal: 0.26, pincel: uso })
  o.bloco(anel(cx, cy, RAIO + 6, RAIO + 6, RAIO - 6, RAIO - 6), 8, 12, jeito === 'colorida' ? pano : daRoda, 48, {
    camada: 4, bisel: 2.8, contorno: 0.54, metal: 0.26,
    pincel: juntos(jeito === 'colorida' ? emGomosDeLona(cx, cy, 40, CREME, VOLTA / 80) : undefined, uso),
  })
  porLampadas(o, emRoda(CABINES * 2, RAIO - 32, VOLTA / (CABINES * 4), cx, cy), 3.4, 12, 60, 5, (i) => estado !== 'nova' && i % 3 !== 0)
}

function porMiolo(o: Obra, jeito: JeitoDaRoda, pano: Cor): void {
  const [x, y] = EIXO
  porSombraEmCima(o.em(x + 5, y + 7), elipse(0, 0, 31, 31), 14, 140, 7, 0.28)
  o.bloco(elipse(x, y, 30, 30), 14, 20, pano, 142, { camada: 7, bisel: 3, contorno: 0.54, pincel: jeito === 'enferrujada' ? usoDe('gasta', 77) : undefined })
  o.bloco(anel(x, y, 30, 30, 25, 25), 20, 22, OURO, 144, { camada: 7, bisel: 1.6, contorno: 0.48, metal: 0.34 })
  o.bloco(estrela(x, y, 21, 9.4, 8), 20, 23, jeito === 'enferrujada' ? desbotada(CREME) : CREME, 146, { camada: 7, bisel: 1.8, contorno: 0.46 })
  o.bloco(elipse(x, y, 7, 7), 23, 27, OURO, 148, { camada: 7, bisel: 2.6, contorno: 0.48, metal: 0.4 })
}

/** O estrado de embarque de frente: o tablado, os degraus, a grade e a cerquinha. */
function porEmbarque(o: Obra, ferro: Cor, pano: Cor, estado: Estado): void {
  o.sombra(caixa(-196, 226, 196, 248, 3), 8)
  o.bloco(caixa(-196, 224, 196, 248, 3), 0, 6, mais(ferro, MADEIRA_ESCURA, 0.4), 2, { camada: 1, bisel: 2.4, contorno: 0.52, pincel: juntos(emTabuas(8, 3), usoDe(estado, 5)) })
  for (const [i, x] of [-176, -140, 140, 176].entries()) o.bloco(caixa(x - 3, 206, x + 3, 232, 2), 6, 9, OURO, 8 + i, { camada: 8, bisel: 1.4, contorno: 0.46, metal: 0.3 })
  for (const [i, x] of [-158, 158].entries()) o.bloco(caixa(x - 21, 209, x + 21, 214, 2), 7, 10, pano, 14 + i, { camada: 8, bisel: 1.6, contorno: 0.48 })
}

const naVolta = (i: number): number => -Math.PI / 2 + ((i + 0.5) / CABINES) * VOLTA
const VOLTA_DAS_CABINES = emRoda(72, RAIO, 0, EIXO[0], EIXO[1])

function roda(jeito: JeitoDaRoda): VersaoDaMaquina {
  const estado: Estado = jeito === 'enferrujada' ? 'gasta' : 'nova'
  const falta = (i: number): boolean => estado !== 'nova' && (i === 2 || i === 7)
  const ferroDa = (cor: Cor): Cor => (jeito === 'enferrujada' ? desbotada(deFerro(cor), 0.3) : deFerro(cor))
  const corDa = (i: number, pano: Cor): Cor => (jeito === 'colorida' ? daFeira(i) : estado !== 'nova' ? desbotada(pano, 0.46) : i % 2 === 0 ? pano : mais(pano, CREME, 0.62))
  const cabine = (o: Obra, i: number, pano: Cor): void => {
    const a = naVolta(i)
    // A da largada ficou torta, presa por um lado só.
    porCabine(o.em(EIXO[0] + Math.cos(a) * RAIO, EIXO[1] + Math.sin(a) * RAIO + PENDE, estado !== 'nova' && i === 4 ? 0.3 : 0), corDa(i, pano), 200 + i * 8, estado)
  }
  const inteiras = Array.from({ length: CABINES }, (_, i) => i).filter((i) => !falta(i))
  return RODA.versao((o, _a, _b, { m }) => {
    const ferro = ferroDa(m.madeira)
    o.sombra(uniao(barra(0, EIXO[1], -126, 232, 14), barra(0, EIXO[1], 126, 232, 14)), 22)
    o.sombra(anel(EIXO[0], EIXO[1], RAIO + 8, RAIO + 8, RAIO - 38, RAIO - 38), 26, 0.2, true)
    porEmbarque(o, ferro, m.pano, estado)
    porCavalete(o, ferro, 20, true)
    porCavalete(o, ferro, 24, false)
    if (estado === 'nova') return
    porAro(o, jeito, ferro, m.pano)
    for (const i of inteiras) cabine(o, i, m.pano)
    porMiolo(o, jeito, desbotada(m.pano))
    porMato(o, [[-150, 236], [-104, 240], [118, 238], [166, 234], [-70, 200]], 15, 10, 320, 8)
  }, estado !== 'nova' ? {} : {
    pecas: [
      { desenhar: (o, _a, _b, { m }) => porAro(o, jeito, ferroDa(m.madeira), m.pano), animacao: RODA.gira(EIXO[0], EIXO[1], VOLTA_DA_RODA_S) },
      ...inteiras.map((i) => ({
        desenhar: (o: Obra, _a: number, _b: number, { m }: { readonly m: Readonly<Record<string, Cor>> }) => cabine(o, i, m.pano),
        animacao: RODA.percorre(VOLTA_DAS_CABINES, VOLTA_DA_RODA_S, naVolta(i) / VOLTA, false),
      })),
      { desenhar: (o, _a, _b, { m }) => porMiolo(o, jeito, m.pano), animacao: RODA.anda(0, 0, 4) },
    ],
  })
}
export const rodasGrandes: VersoesDaMaquina = { deFerro: roda('deFerro'), colorida: roda('colorida'), enferrujada: roda('enferrujada') }

// ---------- o carrossel ----------

const CARROSSEL = naMedida(6, 6)
const BEIRA_DO_CARROSSEL = 162
const PELOS: readonly Rgb[] = [[0xee, 0xe6, 0xd6], [0xa8, 0x7c, 0x56], [0x6a, 0x54, 0x48], [0xc8, 0xb2, 0x90]]

type JeitoDoCarrossel = 'grande' | 'doisAndares' | 'enferrujado'

/** A lona em gomos com a sanefa, os espelhos dourados na beira, as lâmpadas e o topo. */
function porLonaDoCarrossel(o: Obra, r: number, z: number, pano: Cor, gomos: number, n: number, camada: number, estado: Estado): void {
  const outra = estado === 'nova' ? CREME : desbotada(CREME)
  const uso = usoDe(estado, n)
  porSombraEmCima(o.em(9, 11), sanefa(0, 0, r, gomos, 8), z - 1, n, camada, 0.32)
  o.bloco(sanefa(0, 0, r - 2, gomos, 9), z, z + 4, mais(pano, MADEIRA_ESCURA, 0.2), n + 1, { camada, bisel: 1.8, contorno: 0.52, pincel: juntos(emGomosDeLona(0, 0, gomos, mais(outra, MADEIRA_ESCURA, 0.12), VOLTA / gomos / 2), uso) })
  o.bloco(elipse(0, 0, r, r), z + 4, z + 14, pano, n + 2, {
    camada, bisel: 2.6, contorno: 0.5, pincel: juntos(emGomosDeLona(0, 0, gomos, outra), naCupula(0, 0, r * 1.06, r * 1.06, undefined, 0.2, 10), uso),
  })
  o.bloco(anel(0, 0, r + 2, r + 2, r - 5, r - 5), z + 12, z + 16, estado === 'nova' ? OURO : desbotada(OURO), n + 3, { camada, bisel: 1.8, contorno: 0.5, metal: 0.34, pincel: uso })
  porLampadas(o, emRoda(gomos, r - 1.5, VOLTA / gomos / 2), 3.2, z + 16, n + 10, camada, (i) => estado !== 'nova' && i % 4 !== 1)
  o.bloco(sanefa(0, 0, r * 0.27, 8, 5), z + 14, z + 20, pano, n + 5, { camada, bisel: 2, contorno: 0.5, pincel: juntos(naCupula(0, 0, r * 0.32, r * 0.32, undefined, 0.3, 26), uso) })
  o.bloco(elipse(0, 0, r * 0.13, r * 0.13), z + 20, z + 27, estado === 'nova' ? OURO : desbotada(OURO), n + 6, { camada, bisel: 3, contorno: 0.5, metal: 0.4 })
}

/** Os cavalinhos numa volta, virados para onde o disco anda. */
function porCavalos(o: Obra, r: number, quantos: number, k: number, z: number, pano: Cor, n: number, camada: number, estado: Estado): void {
  for (let i = 0; i < quantos; i += 1) {
    if (estado !== 'nova' && i % 4 === 2) continue
    const a = ((i + 0.25) / quantos) * VOLTA
    // Um sobe e o outro desce: o de cima fica um tico maior e mais para fora.
    const alto = i % 2
    const pelo = PELOS[i % PELOS.length]
    porCavalinho(o, Math.cos(a) * (r + alto * 4), Math.sin(a) * (r + alto * 4), a + Math.PI / 2, k * (1 + alto * 0.08), z, estado === 'nova' ? pelo : desbotada(pelo), estado !== 'nova' ? desbotada(pano, 0.5) : i % 3 === 0 ? pano : daFeira(i + 1), n + i * 8, camada)
  }
}

function porDiscoDoCarrossel(o: Obra, jeito: JeitoDoCarrossel, pano: Cor, madeira: Cor): void {
  const estado: Estado = jeito === 'enferrujado' ? 'gasta' : 'nova'
  const uso = usoDe(estado, 91)
  o.bloco(elipse(0, 0, BEIRA_DO_CARROSSEL - 8, BEIRA_DO_CARROSSEL - 8), 8, 11, estado === 'nova' ? madeira : desbotada(madeira, 0.3), 10, {
    camada: 2, bisel: 2.2, contorno: 0.5,
    pincel: juntos((x, y, s, _z, topo) => {
      if (!topo) return
      const [d, u] = [Math.hypot(x, y), (Math.atan2(y, x) / VOLTA + 0.5) * 40]
      s[3] += (sorte(Math.floor(u) + 9) - 0.5) * 0.13 - 0.18 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * ((d * VOLTA) / 40) - 0.5, 1)
      puxar(s, OURO, 0.85 * dentro(Math.abs(d - (BEIRA_DO_CARROSSEL - 18)) - 2, 1))
    }, uso),
  })
  porCavalos(o, 131, 12, 0.98, 14, pano, 20, 3, estado)
  if (jeito !== 'doisAndares') {
    porLonaDoCarrossel(o, 98, 34, pano, 20, 200, 5, estado)
    return
  }
  // O andar de cima: o tablado com a grade dourada, os cavalos menores e a lona no alto de tudo.
  porSombraEmCima(o.em(8, 10), elipse(0, 0, 112, 112), 32, 150, 4, 0.3)
  o.bloco(sanefa(0, 0, 108, 24, 6), 32, 38, pano, 152, { camada: 4, bisel: 2, contorno: 0.52, pincel: emGomosDeLona(0, 0, 24, CREME, VOLTA / 48) })
  o.bloco(elipse(0, 0, 106, 106), 38, 41, mais(madeira, CREME, 0.22), 154, { camada: 4, bisel: 2, contorno: 0.48, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(((Math.atan2(y, x) / VOLTA + 0.5) * 30) % 1 - 0.5) * 20 - 9.4, 1) } })
  o.bloco(anel(0, 0, 107, 107, 102.6, 102.6), 46, 49, OURO, 156, { camada: 4, bisel: 1.4, contorno: 0.48, metal: 0.36 })
  porRebites(o, rebitesEmRoda(0, 0, 104.8, 24, 3), 49, OURO, 158, 4)
  porCavalos(o, 82, 8, 0.72, 44, pano, 160, 4, estado)
  porLonaDoCarrossel(o, 60, 62, pano, 16, 240, 6, estado)
}

function carrosselGrande(jeito: JeitoDoCarrossel): VersaoDaMaquina {
  const estado: Estado = jeito === 'enferrujado' ? 'gasta' : 'nova'
  const daLona = jeito === 'doisAndares' ? 60 : 98
  const fecho = (o: Obra): void => porLuzParada(o, daLona, jeito === 'doisAndares' ? 96 : 68, 400, 8)
  return CARROSSEL.versao((o, _a, _b, { m }) => {
    o.sombra(elipse(0, 0, BEIRA_DO_CARROSSEL, BEIRA_DO_CARROSSEL), 14)
    o.sombra(elipse(0, 0, daLona + 8, daLona + 8), jeito === 'doisAndares' ? 60 : 44, 0.2, true)
    // A base parada, com a saia pintada e os bicos.
    o.bloco(elipse(0, 0, BEIRA_DO_CARROSSEL, BEIRA_DO_CARROSSEL), 0, 8, mais(m.pano, MADEIRA_ESCURA, estado === 'nova' ? 0.16 : 0.44), 2, {
      camada: 1, bisel: 3, contorno: 0.54, pincel: juntos(emGomosDeLona(0, 0, 36, estado === 'nova' ? CREME : desbotada(CREME)), usoDe(estado, 81)),
    })
    if (estado === 'nova') return
    porDiscoDoCarrossel(o, jeito, desbotada(m.pano, 0.42), m.madeira)
    fecho(o)
    porRachadura(o, [[-40, -52], [-22, -40], [-26, -22], [-8, -14]], 52, 300, { camada: 8, r: 2 })
    porMato(o, [[-126, 88], [-108, 112], [134, 70], [22, 152], [-150, 20]], 14, 60, 310, 8)
  }, estado !== 'nova' ? {} : {
    pecas: [
      { desenhar: (o, _a, _b, { m }) => porDiscoDoCarrossel(o, jeito, m.pano, m.madeira), animacao: CARROSSEL.gira(0, 0, 22) },
      { desenhar: (o) => fecho(o), animacao: CARROSSEL.anda(0, 0, 4) },
    ],
  })
}
export const carrosseisGrandes: VersoesDaMaquina = { grande: carrosselGrande('grande'), doisAndares: carrosselGrande('doisAndares'), enferrujado: carrosselGrande('enferrujado') }

// ---------- o barco que balança ----------

const BARCO = naMedida(7, 3.5)
const VAI = 34

type JeitoDoBarco = 'dragao' | 'listrado' | 'gasto'

/** O casco visto de cima, de ponta a ponta, com a barriga no meio. */
const casco = (folga: number) => poligono([[-152, 0], [-138, -22], [-104, -42], [-54, -52], [0, -54], [54, -52], [104, -42], [138, -22], [152, 0], [138, 22], [104, 42], [54, 52], [0, 54], [-54, 52], [-104, 42], [-138, 22]].map(([x, y]): Ponto => [x * (1 - folga / 152), y * (1 - folga / 54)]))

/** A carranca numa ponta: a do dragão tem focinho, olhos e crista; a outra é a proa dourada em voluta. */
function porCarranca(o: Obra, lado: 1 | -1, jeito: JeitoDoBarco, pano: Cor, n: number): void {
  const q = o.em(lado * 140, 0, lado === 1 ? 0 : Math.PI)
  const uso = usoDe(jeito === 'gasto' ? 'gasta' : 'nova', n)
  if (jeito === 'listrado') {
    q.bloco(uniao(poligono([[-22, -15], [14, -9], [25, 0], [14, 9], [-22, 15]]), elipse(16, 0, 10, 10)), 26, 40, OURO, n, { camada: 4, bisel: 3, contorno: 0.52, metal: 0.34 })
    q.bloco(estrela(14, 0, 8, 3.6, 5, 0), 40, 42, CREME, n + 1, { camada: 4, bisel: 1, contorno: 0.44 })
    return
  }
  const verde = jeito === 'gasto' ? desbotada(pano, 0.46) : mais(pano, OURO, 0.16)
  porSombraEmCima(q.em(5, 7), elipse(8, 0, 26, 17), 27, n, 4, 0.28)
  // A crista em leque atrás da cabeça.
  q.bloco(poligono([[-30, 0], [-26, -13], [-31, -26], [-13, -20], [-4, -28], [2, -13], [2, 13], [-4, 28], [-13, 20], [-31, 26], [-26, 13]]), 28, 32, OURO, n + 1, { camada: 4, bisel: 1.8, contorno: 0.5, pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] -= 0.14 * dentro(Math.abs(Math.abs(y) % 9 - 4.5) - 0.6, 1.2) }, uso) })
  q.bloco(uniao(elipse(-3, 0, 18, 15.5), poligono([[4, -13], [31, -9], [36, 0], [31, 9], [4, 13]])), 32, 42, verde, n + 3, { camada: 4, bisel: 4, contorno: 0.54, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(Math.abs(y) - 1 - Math.max(0, (8 - x) * 0.02), 1.4) }, uso) })
  for (const l of [-1, 1]) {
    q.bloco(elipse(-1, l * 9, 5, 4.4), 42, 45, CREME, n + 5 + l, { camada: 4, bisel: 1.4, contorno: 0.5 })
    q.chapa(elipse(1, l * 9, 2.4, 2.4), 45.4, [0x26, 0x20, 0x24], n + 8 + l, { camada: 4, contorno: 0.2 })
    q.chapa(elipse(29, l * 4, 2.2, 1.6), 42.4, mais(verde, [0x20, 0x18, 0x1c], 0.7), n + 11 + l, { camada: 4, contorno: 0.2 })
    q.bloco(poligono([[-10, l * 8], [-32, l * 15], [-13, l * 14]]), 42, 45, CREME, n + 14 + l, { camada: 4, bisel: 1.2, contorno: 0.46 })
  }
}

function porCasco(o: Obra, jeito: JeitoDoBarco, pano: Cor, madeira: Cor): void {
  const estado: Estado = jeito === 'gasto' ? 'gasta' : 'nova'
  const uso = usoDe(estado, 31)
  const forma = casco(0)
  const [tinta, creme] = estado === 'nova' ? [pano, CREME] : [desbotada(pano, 0.46), desbotada(CREME)]
  // O costado de fora, a borda dourada e o convés de tábuas.
  o.bloco(forma, 12, 24, tinta, 30, { camada: 3, bisel: 3.4, contorno: 0.56, pincel: juntos(jeito === 'listrado' ? emListras(22, creme, false, -154) : undefined, uso) })
  o.bloco(beira(casco(5), 5, -1), 24, 27, estado === 'nova' ? OURO : desbotada(OURO), 32, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.3, pincel: uso })
  o.chapa(casco(11), 24.4, estado === 'nova' ? madeira : desbotada(madeira, 0.3), 34, { camada: 3, contorno: 0.5, pincel: juntos(emTabuas(10, 35), (_x, y, s) => { s[3] -= 0.2 * dentro(-y - 26, 14) }) })
  // Os bancos atravessados, virados para o meio.
  for (const [i, x] of [-108, -80, -52, 52, 80, 108].entries()) {
    const meia = 42 * Math.sqrt(1 - (x / 150) ** 2) - 3
    if (estado !== 'nova' && i === 4) continue
    const rumo = x < 0 ? -1 : 1
    porSombraEmCima(o.em(3, 4), caixa(x - 10, -meia, x + 10, meia, 3), 25, 40 + i, 3, 0.28)
    o.bloco(caixa(x - 9, -meia, x + 9, meia, 3), 25, 29, jeito === 'listrado' ? daFeira(i) : i % 2 === 0 ? tinta : mais(tinta, creme, 0.5), 50 + i, { camada: 3, bisel: 2, contorno: 0.5, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(Math.abs(y) - meia / 3) - 0.8, 1.2) } })
    o.bloco(caixa(x + rumo * 8 - 2.6, -meia - 1, x + rumo * 8 + 2.6, meia + 1, 2), 29, 35, madeira, 60 + i, { camada: 3, bisel: 1.6, contorno: 0.5 })
  }
  for (const lado of [1, -1] as const) porCarranca(o, lado, jeito, pano, 80 + lado * 20)
}

/** Os dois cavaletes e a trave que passa por cima do barco. */
function porTrave(o: Obra, pano: Cor, estado: Estado): void {
  const uso = usoDe(estado, 131)
  const cor = estado === 'nova' ? pano : desbotada(pano, 0.4)
  porSombraEmCima(o.em(9, 12), caixa(-9, -70, 9, 70, 3), 48, 130, 6, 0.3)
  o.bloco(caixa(-9, -80, 9, 80, 4), 50, 60, cor, 132, { camada: 6, bisel: 3, contorno: 0.54, pincel: juntos(emListras(16, estado === 'nova' ? CREME : desbotada(CREME), true, -80), noTubo([[0, -80], [0, 80]], 12, undefined, 0.3, 16), uso) })
  for (const lado of [-1, 1]) {
    o.bloco(elipse(0, lado * 76, 15, 15), 58, 64, OURO, 136 + lado, { camada: 6, bisel: 3, contorno: 0.52, metal: 0.36, pincel: uso })
    o.bloco(estrela(0, lado * 76, 9, 4, 5), 64, 66, CREME, 140 + lado, { camada: 6, bisel: 1, contorno: 0.44 })
  }
  o.bloco(elipse(0, 0, 13, 13), 60, 66, OURO, 144, { camada: 6, bisel: 3, contorno: 0.52, metal: 0.36, pincel: uso })
}

function barco(jeito: JeitoDoBarco): VersaoDaMaquina {
  const estado: Estado = jeito === 'gasto' ? 'gasta' : 'nova'
  return BARCO.versao((o, a, b, { m }) => {
    const [x, y] = [a - 6, b - 6]
    o.sombra(caixa(-x, -y, x, y, 10), 5)
    o.bloco(caixa(-x, -y, x, y, 10), 0, 5, mais(m.estrutura, MADEIRA_ESCURA, estado === 'nova' ? 0.14 : 0.34), 2, { camada: 1, bisel: 2.2, contorno: 0.52, pincel: juntos(emTabuas(15, 3, true, 60), usoDe(estado, 7)) })
    // O fosso em que o barco passa, escuro no meio.
    o.chapa(caixa(-x + 10, -46, x - 10, 46, 22), 5.3, misturar(MADEIRA_ESCURA, [0x24, 0x22, 0x28], 0.44), 6, { camada: 1, contorno: 0.6, pincel: (_px, py, s) => { s[3] -= 0.16 * dentro(-py - 30, 20) } })
    o.sombra(casco(0), 30, 0.26, true)
    for (const lado of [-1, 1]) {
      for (const [i, ponta] of [-62, 62].entries()) {
        o.bloco(barra(0, lado * 76, ponta, lado * 84, 9), 6, 12, m.estrutura, 10 + i + lado * 4, { camada: 2, bisel: 2, contorno: 0.52 })
        o.bloco(caixa(ponta - 8, lado * 84 - 7, ponta + 8, lado * 84 + 7, 2), 5, 14, m.estrutura, 20 + i + lado * 4, { camada: 2, bisel: 2, contorno: 0.52 })
      }
    }
    if (estado === 'nova') return
    porCasco(o.em(12, 0, 0.03), jeito, m.pano, m.estrutura)
    porTrave(o, m.pano, estado)
    porMato(o, [[-172, 72], [-146, 82], [168, -74], [150, 80]], 13, 6, 170, 2)
  }, estado !== 'nova' ? {} : {
    pecas: [
      { desenhar: (o, _a, _b, { m }) => porCasco(o.em(-VAI / 2, 0), jeito, m.pano, m.estrutura), animacao: BARCO.anda(VAI, 0, 3.6) },
      { desenhar: (o, _a, _b, { m }) => porTrave(o, m.pano, estado), animacao: BARCO.anda(0, 0, 4) },
    ],
  })
}
export const barcoQueBalanca: VersoesDaMaquina = { dragao: barco('dragao'), listrado: barco('listrado'), gasto: barco('gasto') }
