/**
 * O CALOR QUE ANDA (31/12/2026): a torre de calor, com a coroa de aletas em volta da grelha em brasa, e o tubo gigante que leva o vapor pelo bairro, com
 * as cintas, a neve por cima e o gelo pendurado. O tubo repete a cinta ao esticar: comprido, ele ganha gomos, e a cinta fica do mesmo tamanho.
 */
import type { MontarMovel } from '../contexto'
import { passoSuave } from '../../../ruido'
import type { Obra } from '../apoioDaLoja'
import { COBRE, dentro, puxar } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import { ACO_ESCURO, noConeAlto, porCacos, porCorrimao, sujo } from '../dieselpunk/apoio'
import { barra, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { BRASA, BRASA_CLARA, FULIGEM, juntos, naMedida, noTubo, porCanoFino, porRebites, porRegistro, rebitesEmRoda, type Desenho, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emPontos, monte, NEVE_NA_SOMBRA, porGelo, porNeve, porNeveNaBeira, porNeveNoPe, porPingentes, roda, salpicado } from './apoio'

type Frio = Estado | 'congelada'

// ---------- a torre de calor ----------

const TORRE = naMedida(3, 3)
const ALETAS = 20

const torre = (frio: Frio): Desenho => (o, _a, _b, { m, apagada }) => {
  const gelada = frio === 'congelada'
  const acesa = !gelada && apagada !== true
  const estado: Estado = frio === 'nova' ? 'nova' : 'gasta'
  const gela = gelada ? 0.42 : 0.06
  o.sombra(roda(74), 14)
  o.bloco(roda(74), 0, 6, ACO_ESCURO, 1, { camada: 1, bisel: 2.4, contorno: 0.5, metal: 0.16, pincel: juntos(noConeAlto(74, 0.2), sujo(estado, 1), comGeada(gela + 0.1, 1), salpicado(gelada ? 0.4 : 0.06, 1)) })
  porRebites(o, rebitesEmRoda(0, 0, 69, 26, 1.8), 6, ACO_ESCURO, 2, 1)
  // O claro da brasa que vaza entre as aletas.
  o.chapa(roda(60), 6.4, acesa ? BRASA : FULIGEM, 4, { camada: 1, contorno: 0.4, pincel: (x, y, s) => { if (acesa) { puxar(s, BRASA_CLARA, 0.7 * passoSuave(60, 34, Math.hypot(x, y))); s[4] = 0.5 } } })
  for (let i = 0; i < ALETAS; i += 1) {
    const q = o.em(0, 0, (i / ALETAS) * VOLTA)
    q.bloco(poligono([[30, -3.4], [63, -5.6], [66, 0], [63, 5.6], [30, 3.4]]), 6, 34, m.friso, 10 + i, { camada: 2, bisel: 1.6, contorno: 0.5, metal: 0.26, pincel: juntos(sujo(estado, i), comGeada(gela, i)) })
  }
  o.sombra(roda(40), 10, 0.26, true)
  o.bloco(roda(40), 10, 44, m.corpo, 40, { camada: 3, bisel: 2.6, contorno: 0.5, metal: 0.22, pincel: juntos(noConeAlto(40, 0.34), sujo(estado, 41), comGeada(gela, 41)) })
  porRebites(o, rebitesEmRoda(0, 0, 35, 16, 1.6), 44, m.corpo, 41, 3)
  o.chapa(roda(27), 44.4, acesa ? BRASA : FULIGEM, 42, { camada: 3, contorno: 0.6, pincel: (x, y, s) => { const d = Math.hypot(x, y) / 27; if (acesa) { puxar(s, BRASA_CLARA, 0.9 * passoSuave(0.9, 0.1, d)); s[4] = 0.7 } s[3] -= 0.2 * passoSuave(0.7, 1, d) } })
  // O chapéu em cruz por cima da brasa, com a tampa pequena no meio.
  for (const [i, a] of [0.3, 0.3 + Math.PI / 3, 0.3 + (2 * Math.PI) / 3].entries()) { const q = o.em(0, 0, a); q.bloco(barra(-29, 0, 29, 0, 5), 46, 50, m.friso, 50 + i, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.3 }) }
  o.bloco(roda(11), 48, 58, m.friso, 54, { camada: 5, bisel: 3, contorno: 0.5, metal: 0.36, pincel: noConeAlto(11, 0.4) })
  // O cano que a alimenta sai para baixo, com o registro.
  porCanoFino(o, [[-46, 46], [-66, 68]], 6, 8, COBRE, 60, { camada: 3 })
  porRegistro(o, -57, 57, 9, 18, 64, { camada: 4 })
  if (!gelada) { porNeveNoPe(o, 76, 80, 5, 0.17); return }
  for (let i = 0; i < 4; i += 1) { const q = o.em(0, 0, 0.5 + i * 1.6); porGelo(q, monte(48, 0, 17, 9, 90 + i, 0.3), 34, 4, 94 + i, 4) }
  porNeve(o, monte(-6, -4, 25, 19, 100), 48, 101, { camada: 6, alto: 6 })
  porNeve(o, monte(38, 34, 22, 15, 104), 34, 105, { camada: 5 })
  porNeveNoPe(o, 73, 110, 9, 0.27)
}

const daTorre = (frio: Frio): VersaoDaMaquina => TORRE.versao(torre(frio), frio === 'congelada' ? {} : { vapor: { x: 0, y: 0 } })
export const torreDeCalor: VersoesDaMaquina = { nova: daTorre('nova'), gasta: daTorre('gasta'), congelada: daTorre('congelada') }

// ---------- o tubo gigante ----------

const TUBO = naMedida(10, 2.4)
const RAIO = 49
/** De uma cinta à seguinte. */
const GOMO = 1.7 * 56
/** De um pé ao seguinte. */
const VAO_DO_PE = 3.4 * 56

/** Os pontos no passo mais perto de `passo` que fecha o comprimento, com `folga` nas pontas. */
function noPasso(a: number, folga: number, passo: number): number[] {
  const longo = 2 * (a - folga)
  const vaos = Math.max(1, Math.round(longo / passo))
  return Array.from({ length: vaos + 1 }, (_nada, i) => -a + folga + (i * longo) / vaos)
}

/** O pé de ferro: a travessa que passa dos dois lados do tubo, com as duas sapatas. */
function porPe(o: Obra, x: number, n: number): void {
  o.sombra(caixa(x - 9, -64, x + 9, 64, 2), 8)
  for (const y of [-58, 58]) o.bloco(caixa(x - 13, y - 9, x + 13, y + 9, 2), 0, 5, ACO_ESCURO, n, { camada: 1, bisel: 1.8, contorno: 0.5, metal: 0.18, pincel: comGeada(0.3, n) })
  o.bloco(caixa(x - 7, -62, x + 7, 62, 1.4), 5, 14, ACO_ESCURO, n + 1, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.24, pincel: (_x, y, s) => { s[3] += 0.12 * dentro(Math.abs(Math.abs(y) - 55) - 3, 1) } })
}

type DoTubo = 'inteiro' | 'comGelo' | 'vazando' | 'rompido'

const tubo = (feitio: DoTubo, comPes = true): Desenho => (o, a, _b, { m }) => {
  const [rompe, gelado] = [feitio === 'rompido', feitio === 'comGelo']
  const estado: Estado = feitio === 'inteiro' ? 'nova' : 'gasta'
  if (comPes) for (const [i, x] of noPasso(a, 40, VAO_DO_PE).entries()) if (!rompe || Math.abs(x) > 60) porPe(o, x, 10 + i * 3)
  const casco = caixa(-a + 2, -RAIO, a - 2, RAIO, 3)
  const falha = poligono([[-46, -70], [-28, -34], [-50, -8], [-24, 18], [-40, 70], [44, 70], [26, 30], [52, 6], [24, -22], [48, -70]])
  const forma: Forma = rompe ? menos(casco, falha) : casco
  o.sombra(forma, 26, 0.3, true)
  o.bloco(forma, 16, 60, m.corpo, 1, {
    camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.2,
    pincel: juntos(noTubo([[-a, 0], [a, 0]], RAIO, undefined, 0.84, 36), sujo(estado, 2), comGeada(gelado ? 0.34 : 0.08, 3), (x, y, s, _z, topo) => {
      if (!topo) return
      // A costura das chapas, e o escuro de dentro do cano na beira rasgada.
      s[3] -= 0.14 * dentro(Math.abs(y + 12) - 0.7, 0.6)
      if (rompe) s[3] -= 0.3 * dentro(falha.d(x, y) - 5, 3)
    }),
  })
  if (rompe) for (const lado of [-1, 1]) o.chapa(menos(elipse(lado * 34, 0, 12, RAIO - 7), caixa(-22, -80, 22, 80)), 30, FULIGEM, 4 + lado, { camada: 3, contorno: 0.6 })
  for (const [i, x] of noPasso(a, 9, GOMO).entries()) {
    if (rompe && Math.abs(x) < 58) continue
    const cinta = caixa(x - 7, -RAIO - 4, x + 7, RAIO + 4, 2)
    o.bloco(cinta, 16, 65, m.friso, 40 + i * 3, { camada: 4, bisel: 1.8, contorno: 0.5, metal: 0.3, pincel: juntos(noTubo([[x - 20, 0], [x + 20, 0]], RAIO + 4, undefined, 0.8, 36), sujo(estado, 40 + i), comGeada(gelado ? 0.4 : 0.1, i)) })
    porRebites(o, emPontos([-40, -20, 0, 20, 40].map((y): Ponto => [x, y]), 1.8), 65, m.friso, 41 + i * 3, 4)
  }
  if (gelado || feitio === 'inteiro') porPingentes(o, [-a + 14, a - 12], RAIO + 1, 30, 200, { longo: gelado ? 26 : 13, passo: gelado ? 11 : 26, camada: 3 })
  // A neve deitada no lombo, em montes desencontrados.
  const fim = rompe ? -62 : a - 8
  porNeveNaBeira(o, [-a + 10, -10], [fim, -10], gelado ? 25 : 19, 59, 300, { camada: 5, falta: gelado ? 0.05 : 0.3, alto: 8 })
  if (rompe) {
    porNeveNaBeira(o, [64, -10], [a - 8, -10], 19, 59, 340, { camada: 5, falta: 0.2, alto: 8 })
    porCacos(o, [[-12, 34], [14, -30], [6, 52], [-18, -50], [22, 20]], m.corpo, 360, 4, 11)
    porNeve(o, monte(0, 4, 26, 34, 380), 0, 381, { camada: 1, alto: 7 })
  }
  if (feitio === 'vazando') {
    // A junta que abriu, com a chapa molhada em volta.
    o.chapa(uniao(elipse(VAZA, 18, 22, 7), elipse(VAZA + 13, 27, 12, 5)), 61, NEVE_NA_SOMBRA, 390, { camada: 4, alfa: 0.4, suave: 3, contorno: 0.1 })
    o.chapa(poligono([[VAZA - 17, 8], [VAZA - 5, 5], [VAZA + 5, 9], [VAZA + 19, 6], [VAZA + 6, 14], [VAZA - 6, 12]]), 61.4, FULIGEM, 391, { camada: 4, contorno: 0.5 })
    porRegistro(o, VAZA - 46, -2, 15, 62, 394, { camada: 6 })
  }
  if (feitio === 'inteiro') porCorrimao(o, [[-26, 24], [26, 24]], 67, 396, 5, ACO_ESCURO)
}
const VAZA = 32

/** O tubo sem os pés, para sair por cima da ficha que passa embaixo dele (`pixi/passagens/barrasPorCima.ts`). */
const TUBOS_SEM_PES: Readonly<Record<DoTubo, MontarMovel>> = {
  inteiro: TUBO.versao(tubo('inteiro', false)).inteira,
  comGelo: TUBO.versao(tubo('comGelo', false)).inteira,
  vazando: TUBO.versao(tubo('vazando', false)).inteira,
  rompido: TUBO.versao(tubo('rompido', false)).inteira,
}
const ehDoTubo = (versao: string): versao is DoTubo => Object.hasOwn(TUBOS_SEM_PES, versao)
export const tuboPorCima = (versao = 'inteiro'): MontarMovel => TUBOS_SEM_PES[ehDoTubo(versao) ? versao : 'inteiro']

export const tuboGigante: VersoesDaMaquina = {
  inteiro: TUBO.versao(tubo('inteiro')),
  comGelo: TUBO.versao(tubo('comGelo')),
  vazando: TUBO.versao(tubo('vazando'), { vapor: { x: VAZA, y: 9 } }),
  rompido: TUBO.versao(tubo('rompido')),
}
