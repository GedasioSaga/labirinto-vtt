/**
 * A CIDADE QUE ANDA (31/12/2026, `docs/planos/megaestruturas/LISTA.md`): um casco de ferro do tamanho de um bairro, de frente para a direita, com a
 * cidade inteira em cima. O que diz o tamanho dela são as janelas: dezenas, pequenas e aos cachos, com as torres e as chaminés passando dos
 * telhados. Ela vira veículo pela regra de sempre (`regras/veiculo/corpo.ts`), e o convés de se andar é a cena de dentro (`conves.ts`).
 *
 * Px de 56 por casa. O corpo e a faixa são as tintas do mestre.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, LATAO, puxar } from '../apoioDaTransmissao'
import { comTempo, FERRO, porEntulho } from '../basePorFora/apoio'
import { noCone, sorte } from '../basesNoCeu/apoio'
import { ACO_ESCURO, porBoca, porLagarta, porRombo, TIJOLO_VELHO } from '../dieselpunk/apoio'
import { mais, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, porRodinha, porSombraEmCima, rebitesNaReta, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'

const CLARO: Rgb = [0xf6, 0xee, 0xdc]
const JANELA: Rgb = [0xf8, 0xc4, 0x6c]
const RUA: Rgb = [0x5a, 0x55, 0x52]
const PAREDE: Rgb = [0x4e, 0x3f, 0x3a]
/** Os telhados do bairro: telha velha, ardósia, cobre esverdeado e chapa. */
const TELHADOS: readonly Rgb[] = [[0x8c, 0x4e, 0x3a], [0x72, 0x40, 0x36], [0x6a, 0x6c, 0x70], [0xa8, 0x82, 0x48], [0x54, 0x70, 0x78], [0x7c, 0x5a, 0x44], [0x62, 0x5e, 0x62]]

type Base = 'esteiras' | 'pernas'
interface Feitio {
  readonly base: Base
  /** 0 = nova, 1 = esquecida. */
  readonly gasto: number
  readonly acesa: boolean
  readonly queimada: boolean
}

/** O casco visto de cima: comprido, com a proa em cunha. `k` encolhe por igual. */
const casco = (k: number): readonly Ponto[] => ([[-560, -300], [430, -300], [560, -196], [628, -70], [628, 70], [560, 196], [430, 300], [-560, 300], [-616, 236], [-616, -236]] as const).map(([x, y]): Ponto => [x * k, y * k])

/** A chapa rebitada do convés: placas grandes, com a emenda escura e o rebite em cada canto. */
const emChapas = (n: number, gasto: number): Pincel => juntos((x, y, s, _z, topo) => {
  if (!topo) return
  const [u, v] = [naRepeticao(x, 58), naRepeticao(y, 40)]
  s[3] -= 0.16 * dentro(Math.min(u, 58 - u, v, 40 - v) - 0.5, 1)
  s[3] += (sorte(Math.floor(x / 58) * 7 + Math.floor(y / 40) * 31 + n) - 0.5) * 0.08
}, comTempo(0.16 + gasto * 0.7, n))

/** A casa do bairro: a fachada baixa com as janelas aos cachos e o telhado de duas águas, a do norte clara e a do sul escura. */
const FIADA = 9.4
function porPredio(o: Obra, x: number, y: number, [meia, funda]: Ponto, [alto, pisos]: Ponto, cor: Rgb, n: number, camada: number, { acesa, gasto }: Feitio): void {
  const [x0, x1, y1] = [x - meia, x + meia, y + funda]
  /** Quanto da fachada aparece: um andar de janelas por fiada. */
  const fachada = pisos * FIADA + 2
  porSombraEmCima(o, caixa(x0 + 8, y - funda + 8, x1 + 11, y1 + fachada + 9, 3), 53.2, n, camada, 0.38)
  o.bloco(caixa(x0 + 1, y - funda, x1 - 1, y1 + fachada, 1), 52, 52 + alto * 0.6, mais(PAREDE, cor, 0.24), n, {
    camada, bisel: 0.8, contorno: 0.56,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const passo = 8.4
      const i = Math.floor((px - x0 - 4) / passo)
      const u = naRepeticao(px - x0 - 4, passo)
      // As janelas vêm aos cachos: duas ou três juntas, e um escuro entre os cachos.
      const aqui = px > x0 + 4 && px < x1 - 4 && sorte(Math.floor(i / 3) * 17 + n) > 0.2 && i % 3 !== 2
      const andar = Math.floor((py - y1 - 1) / FIADA)
      const vidro = dentro(Math.max(Math.abs(u - passo / 2) - 2.3, Math.abs(naRepeticao(py - y1 - 1, FIADA) - FIADA / 2) - 2.8), 0.8)
      if (aqui && andar >= 0 && andar < pisos) puxar(s, acesa && sorte(i * 5 + n * 3 + andar * 41) > 0.2 ? JANELA : FULIGEM, vidro)
    },
  })
  const aguas: Pincel = (px, py, s, _z, topo) => {
    if (!topo) return
    const v = (py - y) / funda
    s[3] += v < 0 ? 0.12 : -0.15
    s[3] += 0.16 * dentro(Math.abs(py - y) - 1, 1)
    s[3] -= 0.1 * dentro(naRepeticao(px - x0, 7) - 0.8, 0.9)
  }
  o.bloco(caixa(x0 - 1, y - funda, x1 + 1, y1, 1.4), 52 + alto * 0.6, 52 + alto, cor, n + 1, { camada, bisel: 1.4, contorno: 0.56, pincel: juntos(aguas, comTempo(0.14 + gasto * 0.7, n)) })
  if (sorte(n * 3 + 1) > 0.55) o.bloco(caixa(x - meia * 0.5 - 4, y - funda * 0.5 - 4, x - meia * 0.5 + 4, y - funda * 0.5 + 4, 1), 52 + alto, 62 + alto, TIJOLO_VELHO, n + 2, { camada, bisel: 0.8, contorno: 0.5 })
}

/** A torre do bairro: a base quadrada e o telhado em agulha, claro de um lado e escuro do outro. */
function porAgulha(o: Obra, x: number, y: number, r: number, alto: number, cor: Cor, n: number, camada: number, { gasto, acesa }: Feitio): void {
  o.sombra(elipse(x, y, r, r), alto + 24, 0.2)
  o.bloco(poligono(Array.from({ length: 8 }, (_nada, i): Ponto => [x + Math.cos((i + 0.5) * (Math.PI / 4)) * r, y + Math.sin((i + 0.5) * (Math.PI / 4)) * r])), 52, 52 + alto, mais(PAREDE, CLARO, 0.24), n, { camada, bisel: 1.4, contorno: 0.56, pincel: comTempo(0.2 + gasto * 0.6, n) })
  for (let i = 0; i < 8; i += 1) o.chapa(elipse(x + Math.cos(i * (Math.PI / 4)) * r * 0.86, y + Math.sin(i * (Math.PI / 4)) * r * 0.86, 2.4, 2.4), 52.4 + alto, acesa ? JANELA : FULIGEM, n + i, { camada, contorno: 0.3 })
  o.bloco(poligono(Array.from({ length: 8 }, (_nada, i): Ponto => [x + Math.cos((i + 0.5) * (Math.PI / 4)) * r * 0.76, y + Math.sin((i + 0.5) * (Math.PI / 4)) * r * 0.76])), 52 + alto, 78 + alto, cor, n + 9, { camada: camada + 1, bisel: 0.8, contorno: 0.56, pincel: juntos(noCone(x, y, 0.34, 8), comTempo(gasto * 0.5, n + 9)) })
  o.bloco(elipse(x, y, 2.6, 2.6), 78 + alto, 88 + alto, LATAO, n + 10, { camada: camada + 1, bisel: 0.8, contorno: 0.44, metal: 0.4 })
}

/** A chaminé: o tubo de tijolo com as cintas de ferro e a boca preta. */
function porChamine(o: Obra, x: number, y: number, r: number, n: number, camada: number, { gasto }: Feitio): void {
  o.sombra(elipse(x, y, r, r), 96, 0.24)
  o.bloco(elipse(x, y, r + 6, r + 6), 52, 66, ACO_ESCURO, n, { camada, bisel: 2, contorno: 0.56, metal: 0.24, pincel: comTempo(0.2 + gasto * 0.6, n) })
  o.bloco(elipse(x, y, r, r), 66, 116, TIJOLO_VELHO, n + 1, { camada, bisel: 1.6, contorno: 0.56, pincel: juntos((px, py, s, _z, topo) => { if (topo) s[3] -= (0.2 * (px - x + py - y)) / (r * 1.4) }, comTempo(0.2 + gasto * 0.6, n + 1)) })
  porBoca(o, x, y, r * 0.7, 116, ACO_ESCURO, n + 2, camada + 1)
}

/** Onde fica o que passa dos telhados: o bairro se abre em volta. */
const CHAMINES: readonly (readonly [number, number, number])[] = [[-508, -196, 26], [-508, 192, 26], [-330, 214, 20], [-140, -212, 20], [214, 214, 20]]
const AGULHAS: readonly (readonly [number, number, number, number])[] = [[-20, 0, 44, 84], [-392, -40, 28, 56], [260, -150, 26, 52], [150, 122, 24, 48], [-214, 118, 22, 44]]
const RODA = { x: -420, y: 118, dentes: 18, modulo: 5.4 }
const NA_BOCA: Ponto = [CHAMINES[0][0], CHAMINES[0][1]]
/** A rua do meio, da popa à ponte de comando. */
const MEIA_RUA = 15

/** O bairro: fileiras de casas de costas umas para as outras, com a rua do meio livre. */
function porBairro(o: Obra, feitio: Feitio): void {
  const fileiras = [-236, -182, -128, -74, 50, 104, 158, 212]
  /** O que ardeu: a telha preta de fuligem. */
  const telha = (cor: Rgb): Rgb => (feitio.queimada && sorte(n + 9) > 0.24 ? mais(cor, FULIGEM, 0.5 + sorte(n + 8) * 0.4) : cor)
  let n = 400
  for (const [f, y] of fileiras.entries()) {
    const ate = 452 - Math.max(0, Math.abs(y) - 120) * 0.7
    for (let x = -536 + sorte(f * 9 + 2) * 20; x < ate;) {
      const meia = 17 + sorte(n) * 22
      const funda = 11 + sorte(n + 3) * 8
      const pisos = sorte(n + 6) > 0.62 ? 2 : 1
      const [cx, cy] = [x + meia, y - (pisos - 1) * 4 + (sorte(n + 5) - 0.5) * 10]
      x += meia * 2 + 3 + sorte(n + 7) * 4
      n += 11
      const ocupado = [...CHAMINES.map(([a, b, r]) => [a, b, r + 6]), ...AGULHAS.map(([a, b, r]) => [a, b, r]), [RODA.x, RODA.y, 60]].some(([a, b, r]) => Math.abs(cx - a) < meia + r && Math.abs(cy + 5 - b) < funda + r + 6)
      if (ocupado) x -= meia * 1.4
      if (cx + meia > ate || ocupado || (feitio.gasto > 0.5 && sorte(n + 1) < 0.26)) continue
      porPredio(o, cx, cy, [meia, funda], [18 + pisos * 12 + sorte(n + 2) * 14, pisos], telha(TELHADOS[Math.floor(sorte(n + 4) * TELHADOS.length)]), n, 5 + (f % 2), feitio)
    }
  }
}

/** A perna de ferro: a coxa, o pistão e o pé largo no chão. */
function porPerna(o: Obra, x: number, lado: number, passo: number, { faixa, gasto }: { faixa: Cor; gasto: number }, n: number, dobrada: boolean): void {
  const [quadril, joelho, pe]: readonly Ponto[] = [[x, lado * 270], [x + passo * 0.5, lado * 356], [x + passo + (dobrada ? 46 : 0), lado * (dobrada ? 384 : 404)]]
  const ferro = comTempo(0.24 + gasto * 0.7, n)
  o.sombra(barra(quadril[0], quadril[1], pe[0], pe[1], 30), 30)
  o.bloco(poligono(Array.from({ length: 8 }, (_nada, i): Ponto => [pe[0] + Math.cos((i + 0.5) * (Math.PI / 4)) * 66, pe[1] + Math.sin((i + 0.5) * (Math.PI / 4)) * 42])), 0, 14, ACO_ESCURO, n, { camada: 1, bisel: 3, contorno: 0.6, metal: 0.24, pincel: ferro })
  porRebites(o, rebitesNaReta([pe[0] - 34, pe[1] + lado * 18], [pe[0] + 34, pe[1] + lado * 18], 6, 2.4), 14, LATAO, n + 1, 1)
  o.bloco(barra(joelho[0], joelho[1], pe[0], pe[1], 34), 14, 34, FERRO, n + 2, { camada: 2, bisel: 3, contorno: 0.58, metal: 0.26, pincel: ferro })
  o.bloco(barra(quadril[0] - 26, quadril[1], joelho[0] - 20, joelho[1], 9), 24, 32, LATAO, n + 3, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.4 })
  o.bloco(barra(quadril[0], quadril[1], joelho[0], joelho[1], 48), 26, 44, faixa, n + 4, { camada: 2, bisel: 3.4, contorno: 0.58, pincel: ferro })
  o.bloco(elipse(joelho[0], joelho[1], 31, 31), 30, 50, FERRO, n + 5, { camada: 2, bisel: 3, contorno: 0.58, metal: 0.3, pincel: ferro })
  o.bloco(elipse(joelho[0], joelho[1], 12, 12), 50, 55, LATAO, n + 6, { camada: 2, bisel: 1.6, contorno: 0.46, metal: 0.4 })
}

function porBase(o: Obra, { base, gasto, queimada }: Feitio, faixa: Cor): void {
  const estado: Estado = gasto > 0.5 ? 'quebrada' : 'nova'
  if (base === 'pernas') {
    for (const [i, x] of [-450, -170, 120, 390].entries()) for (const lado of [-1, 1]) porPerna(o, x, lado, i % 2 === (lado > 0 ? 0 : 1) ? 54 : -30, { faixa, gasto }, 20 + i * 12 + lado * 5, queimada && i === 3 && lado > 0)
    return
  }
  for (const lado of [-1, 1]) for (const [i, [x0, x1]] of ([[-590, -230], [-206, 154], [178, 500]] as const).entries()) {
    if (queimada && i === 1 && lado > 0) continue
    o.sombra(caixa(x0, lado * 354 - 74, x1, lado * 354 + 74, 26), 26)
    porLagarta(o, [x0, x1], lado * 316, 38, 0, 20 + i * 6 + lado, 1, estado)
    porLagarta(o, [x0, x1], lado * 392, 38, 0, 23 + i * 6 + lado, 1, estado)
    o.bloco(caixa(x0 + 14, lado * 354 - 16, x1 - 14, lado * 354 + 16, 6), 6, 24, FERRO, 60 + i * 4 + lado, { camada: 2, bisel: 2.6, contorno: 0.56, metal: 0.26, pincel: comTempo(0.24 + gasto * 0.7, 61 + i) })
    porRebites(o, rebitesNaReta([x0 + 30, lado * 354], [x1 - 30, lado * 354], 9, 2.8), 24, LATAO, 70 + i, 2)
  }
}

/** A proa: a pá de limpar o caminho e a ponte de comando, com a janela que olha para a frente. */
function porProa(o: Obra, { acesa, gasto }: Feitio, faixa: Cor): void {
  const ferro = comTempo(0.2 + gasto * 0.7, 90)
  o.bloco(poligono([[596, -150], [662, -108], [662, 108], [596, 150], [622, 60], [622, -60]]), 4, 22, ACO_ESCURO, 90, { camada: 2, bisel: 3, contorno: 0.6, metal: 0.3, pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(naRepeticao(y, 26) - 1.4, 1) }, ferro) })
  const q = o.em(520, 0)
  q.sombra(elipse(0, 0, 74, 74), 80)
  porSombraEmCima(q, elipse(10, 12, 84, 84), 53, 92, 5, 0.34)
  q.bloco(elipse(0, 0, 74, 74), 52, 76, FERRO, 92, { camada: 6, bisel: 3, contorno: 0.6, metal: 0.24, pincel: ferro })
  // A vidraça em roda, só na metade da frente.
  q.chapa(menos(menos(elipse(0, 0, 69, 69), elipse(0, 0, 54, 54)), caixa(-90, -90, 4, 90)), 76.4, acesa ? JANELA : FULIGEM, 94, {
    camada: 6, contorno: 0.5, pincel: (x, y, s) => { s[3] -= 0.5 * dentro(Math.abs(naRepeticao(Math.atan2(y, x), 0.26) - 0.13) * 60 - 1.2, 0.8) },
  })
  q.bloco(elipse(-4, 0, 52, 52), 76, 92, faixa, 96, { camada: 7, bisel: 3, contorno: 0.56, pincel: juntos(noCone(-4, 0, 0.2, 10), comTempo(gasto * 0.6, 96)) })
  q.bloco(elipse(-4, 0, 13, 13), 92, 104, LATAO, 98, { camada: 7, bisel: 2, contorno: 0.5, metal: 0.4 })
}

/** Tudo que não se mexe. */
function porCidade(o: Obra, corpo: Cor, faixa: Cor, feitio: Feitio): void {
  const { gasto, queimada } = feitio
  const falta = (f: Forma): Forma => (queimada ? menos(f, poligono([[-660, 330], [-500, 176], [-410, 236], [-330, 210], [-250, 340]])) : f)
  porBase(o, feitio, faixa)
  o.sombra(falta(poligono(casco(1))), 64, 0.3)
  o.bloco(falta(poligono(casco(1))), 14, 36, mais(corpo, FULIGEM, 0.3), 1, { camada: 3, bisel: 5, contorno: 0.62, frente: 0.82, pincel: emChapas(1, gasto) })
  // A faixa pintada em volta, com os rebites: é a cor do dono dela.
  o.chapa(falta(menos(poligono(casco(0.985)), poligono(casco(0.945)))), 36.3, faixa, 4, { camada: 3, contorno: 0.44, pincel: comTempo(gasto * 0.8, 4) })
  o.bloco(falta(menos(poligono(casco(0.945)), poligono(casco(0.925)))), 36, 45, FERRO, 5, { camada: 3, bisel: 1.4, contorno: 0.5, metal: 0.24 })
  o.bloco(falta(poligono(casco(0.9))), 36, 52, corpo, 6, { camada: 4, bisel: 4, contorno: 0.58, pincel: emChapas(6, gasto) })
  // As ruas: a do meio e as quatro travessas, mais escuras que a chapa.
  o.chapa(falta(poligono(casco(0.872))), 52.2, RUA, 8, { camada: 4, contorno: 0.3, pincel: comTempo(0.2 + gasto * 0.5, 8) })
  o.chapa(caixa(-540, -MEIA_RUA * 2.3, 452, MEIA_RUA * 1.9), 52.5, mais(RUA, CLARO, 0.2), 9, { camada: 4, contorno: 0.24, pincel: (x, y, s) => { s[3] -= 0.14 * dentro(Math.min(naRepeticao(x + (Math.floor(y / 9) % 2) * 8, 16), naRepeticao(y, 9)) - 0.6, 0.8) } })
  for (let i = 0; i < 9; i += 1) if (gasto < 0.5 || i % 3 === 0) {
    const [x, y] = [-500 + i * 116, i % 2 === 0 ? -MEIA_RUA * 1.8 : MEIA_RUA * 1.4]
    o.bloco(elipse(x, y, 3.4, 3.4), 53, 68, feitio.acesa ? JANELA : FULIGEM, 12 + i, { camada: 5, bisel: 1, contorno: 0.5 })
  }

  porBairro(o, feitio)
  for (const [i, [x, y, r, alto]] of AGULHAS.entries()) if (!(queimada && i === 4)) porAgulha(o, x, y, r, alto, i === 0 ? faixa : TELHADOS[(i * 2 + 2) % TELHADOS.length], 200 + i * 14, 8, feitio)
  for (const [i, [x, y, r]] of CHAMINES.entries()) if (!(queimada && i === 2)) porChamine(o, x, y, r, 300 + i * 6, 8, feitio)
  // O berço da engrenagem grande, na popa.
  o.bloco(elipse(RODA.x, RODA.y, 62, 62), 52, 56, ACO_ESCURO, 330, { camada: 5, bisel: 2, contorno: 0.56, metal: 0.2, pincel: comTempo(0.3 + gasto * 0.6, 330) })
  porProa(o, feitio, faixa)
}

const porRoda = (o: Obra): void => porRodinha(o, RODA.x, RODA.y, RODA.dentes, RODA.modulo, 56, LATAO, 340, { camada: 6, raios: 6 })

const MEDIDA: Ponto = [24, 16]
const cidade = (feitio: Feitio): VersaoDaMaquina => {
  const r = naMedida(...MEDIDA)
  const { gasto, queimada, acesa } = feitio
  return r.versao((o, _a, _b, { m, apagada }) => {
    porCidade(o, m.corpo, m.faixa, { ...feitio, acesa: acesa && apagada !== true })
    if (gasto > 0) {
      porRoda(o)
      porRachadura(o, [[330, -290], [300, -250], [340, -214], [310, -170]], 60, 350, { camada: 9 })
      for (const [i, [x, y, raio]] of ([[-60, -268, 26], [420, 226, 30], [-250, 262, 22]] as const).entries()) porRombo(o, x, y, raio, 53, 360 + i, 9, m.corpo)
    }
    if (!queimada) return
    porEntulho(o, [[-520, 330], [-470, 366], [-400, 340], [-330, 372], [-610, 300], [-280, 336], [-20, 402], [60, 380]], m.corpo, 0, 380, 2)
  }, gasto > 0 ? { ...(queimada ? { vapor: { x: -200, y: 60, fumaca: 'escura' as const } } : {}) } : { // as const: o valor é o da lista
    pecas: [{ desenhar: porRoda, animacao: r.gira(RODA.x, RODA.y, 14) }],
    vapor: { x: NA_BOCA[0], y: NA_BOCA[1], fumaca: true },
  })
}

export const cidadeQueAnda: VersoesDaMaquina = {
  deEsteiras: cidade({ base: 'esteiras', gasto: 0, acesa: true, queimada: false }),
  dePernas: cidade({ base: 'pernas', gasto: 0, acesa: true, queimada: false }),
  emRuina: cidade({ base: 'esteiras', gasto: 0.8, acesa: false, queimada: false }),
  queimada: cidade({ base: 'pernas', gasto: 1, acesa: false, queimada: true }),
}
