/**
 * A CASCATA DO CÉU (30/12/2026, bases no céu): a água que cai da beira e some na nuvem de baixo. Cobre a pegada que tiver, nos dois rumos:
 * esticada no comprimento ela cai mais fundo, e na largura vira cortina.
 *
 * A bica fica na parte parada. A água é uma peça que não anda, por cima, para a chave e a força da ficha valerem para ela inteira, e quatro
 * levas de fios descem em cima dela (`passa`, `lib/mobilia/animadores.ts`). O fim some em transparência, e não numa borda.
 *
 * A De lava (30/12/2026) é a mesma queda com as cores do fogo: mais devagar, com pedaços de crosta no meio dela e sem a cor da água da ficha.
 */
import { fbm, misturar, passoSuave, type Rgb } from '../../../ruido'
import type { AnimacaoDoMovel } from '../../../../lib/mobilia/animadores'
import type { Obra } from '../apoioDaLoja'
import { puxar } from '../apoioDaTransmissao'
import type { ContextoDoMovel } from '../contexto'
import { anel, cadeia, caixa, uniao, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, noTubo, porRebites, rebitesNaReta, usoDe, type PecaDaVersao, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { aguaViva, ESPUMA, sorte } from './apoio'

const LARGURA = 2
const ALTURA = 6
const LEVAS = 4
/** Quanto a água desce numa volta, em partes da altura, e em quanto tempo. */
const CURSO = 0.84
const VOLTA_MS = 1500
/** A lava é grossa: leva três vezes o tempo da água. */
const VOLTA_DA_LAVA_MS = 4500

/** De onde a água sai, em px a partir do alto, e o pedaço de cada queda na largura: `[meio, meia largura]` em partes dela. */
interface Queda {
  readonly alto: number
  readonly fios: readonly (readonly [meio: number, meia: number])[]
  readonly deLava?: true
}
/** As cores do que cai: o corpo, o fundo dos sulcos e a crista clara. */
interface CoresDaQueda {
  readonly viva: Rgb
  readonly funda: Rgb
  readonly crista: Rgb
}
const DA_LAVA: CoresDaQueda = { viva: [0xdc, 0x6a, 0x2c], funda: [0x6e, 0x26, 0x1a], crista: [0xf8, 0xc0, 0x74] }
const CROSTA: Rgb = [0x3e, 0x30, 0x2e]
const coresDe = ({ deLava }: Queda, { m }: ContextoDoMovel): CoresDaQueda => {
  if (deLava === true) return DA_LAVA
  const viva = aguaViva(m.agua)
  return { viva, funda: misturar(viva, [0x1c, 0x50, 0x86], 0.44), crista: ESPUMA }
}
const CORTINA: Queda = { alto: 12, fios: [[0, 0.86]] }
const EM_FIOS: Queda = { alto: 12, fios: [[-0.62, 0.2], [0.04, 0.3], [0.68, 0.17]] }
const DA_CALHA: Queda = { alto: 40, fios: [[0, 0.62]] }
const DE_LAVA: Queda = { alto: 12, fios: [[-0.2, 0.58], [0.66, 0.2]], deLava: true }

/** O quanto há de água no ponto, de 0 a 1: a beira macia de cada fio, que abre um pouco ao cair, e o sumiço no fim. */
function aguaNoPonto({ alto, fios }: Queda, x: number, y: number, a: number, b: number): number {
  const v = (y + b - alto) / (2 * b - alto)
  if (v < 0 || v > 1) return 0
  let tem = 0
  for (const [meio, meia] of fios) {
    const abre = meia * (0.86 + 0.22 * v) + 0.05 * fbm(y / 700 + 0.3, 0.37, 24, 2, 5500 + Math.round(meio * 9)) * v
    tem = Math.max(tem, 1 - passoSuave(0.72, 1, Math.abs(x / a - meio) / abre))
  }
  return tem * passoSuave(0, 0.025, v) * (1 - passoSuave(0.52, 0.97, v))
}

const cair = (queda: Queda) => (o: Obra, a: number, b: number, c: ContextoDoMovel): void => {
  const { viva, funda, crista } = coresDe(queda, c)
  const tudo = caixa(-a, -b, a, b)
  // O clarão em volta: a água ilumina a nuvem por onde passa.
  o.chapa(tudo, 1, viva, 1, { camada: 2, contorno: 0, bisel: 0, pincel: (x, y, s) => {
    const v = (y + b) / (2 * b)
    s[4] = 0.9
    s[5] = 0.26 * (1 - passoSuave(0.2, 1, Math.abs(x) / a)) * passoSuave(0.03, 0.22, v) * (1 - passoSuave(0.6, 1, v))
  } })
  o.chapa(tudo, 2, viva, 2, { camada: 3, contorno: 0, bisel: 0, pincel: (x, y, s) => {
    const tem = aguaNoPonto(queda, x, y, a, b)
    s[5] = tem * 0.94
    if (tem <= 0) return
    // As cordas da água: compridas ao cair, finas de través.
    const corda = fbm(x / 210 + 0.5, y / 2600 + 0.5, 40, 3, 5511)
    const v = (y + b) / (2 * b)
    puxar(s, funda, 0.8 * passoSuave(0.12, -0.42, corda))
    if (queda.deLava === true) {
      // A lava esfria ao cair: a crista só no alto, e placas de crosta cada vez maiores para baixo.
      puxar(s, crista, 0.8 * passoSuave(0.1, 0.5, corda) * passoSuave(0.8, 0.1, v))
      const placa = passoSuave(0.16 - 0.2 * v, 0.34 - 0.2 * v, fbm(x / 420 + 0.5, y / 900 + 0.5, 34, 2, 5531))
      puxar(s, CROSTA, 0.82 * placa)
      s[4] = 0.85 * (1 - placa)
      return
    }
    puxar(s, crista, 0.85 * passoSuave(0.14, 0.5, corda) + 0.4 * passoSuave(0.45, 0.9, v) + 0.5 * passoSuave(0.09, 0.02, v))
    s[4] = 0.8
  } })
  // O calor já basta no fim da lava: garoa é da água.
  if (queda.deLava === true) return
  // A garoa onde ela some, sem beira: rala dos lados e cheia no meio.
  o.chapa(tudo, 3, misturar(viva, ESPUMA, 0.78), 6, { camada: 3, contorno: 0, bisel: 0, pincel: (x, y, s) => {
    const [u, v] = [x / a, (y / b - 0.72) / 0.28]
    s[4] = 0.7
    s[5] = 0.62 * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v) * passoSuave(-0.34, 0.4, fbm(x / 400 + 0.5, y / 400 + 0.5, 16, 3, 5520))
  } })
}

/** Uma leva de fios claros, desenhada no meio da queda. */
const leva = (queda: Queda, qual: number) => (o: Obra, a: number, b: number, c: ContextoDoMovel): void => {
  const { viva, crista } = coresDe(queda, c)
  const clara = misturar(viva, crista, 0.7)
  const quantos = Math.max(4, Math.round((a / 28) * (queda.deLava === true ? 3 : 5)))
  for (let i = 0; i < quantos; i += 1) {
    const n = 5600 + qual * 60 + i
    const [meio, meia] = queda.fios[i % queda.fios.length]
    const x = (meio + (sorte(n) * 2 - 1) * meia * 0.84) * a
    const y = (sorte(n + 20) - 0.5) * b * 0.42
    const longo = 14 + 26 * sorte(n + 40)
    o.chapa(cadeia([[x, y - longo], [x, y + longo]], 0.8 + 1.1 * sorte(n + 50)), 6, clara, 20 + i, { camada: 4, contorno: 0, bisel: 0, alfa: 0.85, suave: 1.6, pincel: (_x, py, s) => { s[4] = 0.9; s[5] = 1 - passoSuave(0.3, 1, Math.abs(py - y) / longo) } })
  }
}

const paradaPorCima = (periodoMs: number): AnimacaoDoMovel => ({ animador: 'vaiEVem', pivo: { x: 0.5, y: 0.5 }, periodoMs, curso: { x: 0, y: 0 } })
const voltaDa = ({ deLava }: Queda): number => (deLava === true ? VOLTA_DA_LAVA_MS : VOLTA_MS)

const quedaQueAnda = (queda: Queda): readonly PecaDaVersao[] => [
  { desenhar: cair(queda), animacao: paradaPorCima(voltaDa(queda)), efeito: 'agua' },
  ...Array.from({ length: LEVAS }, (_, i): PecaDaVersao => ({ desenhar: leva(queda, i), animacao: { animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: voltaDa(queda), curso: { x: 0, y: CURSO, parte: i / LEVAS } }, efeito: 'agua' })),
]

/** A soleira por onde ela passa: a pedra ou o metal molhado na beira. */
function porSoleira(o: Obra, a: number, b: number, c: ContextoDoMovel, cai: Queda): void {
  const { m } = c
  const { viva } = coresDe(cai, c)
  o.bloco(caixa(-a + 2, -b + 1, a - 2, -b + 11, 3), 0, 6, m.metal, 2, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.26 })
  for (const [i, [meio, meia]] of cai.fios.entries()) o.chapa(caixa((meio - meia) * a, -b + 3, (meio + meia) * a, -b + 12, 2), 6.2, misturar(viva, FULIGEM, 0.3), 4 + i, { camada: 1, contorno: 0.36 })
}

/** A calha de latão: o cano grosso que vem de cima e abre na boca larga, com a cinta de rebites. */
function porCalha(o: Obra, a: number, b: number, { m }: ContextoDoMovel): void {
  const [y, meia] = [-b + 26, a * 0.74]
  const eixo: Ponto[] = [[-meia, y], [meia, y]]
  o.sombra(caixa(-meia, y - 13, meia, y + 13, 8), 12, 0.22, true)
  o.bloco(uniao(caixa(-meia, y - 14, meia, y + 14, 9), caixa(-13, -b + 1, 13, y)), 4, 16, m.metal, 2, { camada: 1, bisel: 1.2, contorno: 0.5, metal: 0.2, pincel: juntos(noTubo(eixo, 15, undefined, 0.6, 46), usoDe('nova', 3)) })
  o.chapa(caixa(-meia + 8, y + 3, meia - 8, y + 13, 5), 16.4, FULIGEM, 4, { camada: 1, contorno: 0.5, pincel: (_x, py, s) => { puxar(s, aguaViva(m.agua), 0.75 * passoSuave(y + 4, y + 12, py)) } })
  for (const x of [-meia + 4, meia - 4]) o.bloco(caixa(x - 4, y - 17, x + 4, y + 17, 2), 4, 19, m.metal, 6, { camada: 1, bisel: 1.2, contorno: 0.48, metal: 0.34 })
  o.bloco(anel(0, -b + 9, 18, 7, 13, 4), 6, 20, m.metal, 8, { camada: 1, bisel: 1, contorno: 0.48, metal: 0.34 })
  porRebites(o, rebitesNaReta([-meia + 14, y - 8], [meia - 14, y - 8], 7, 1.3), 16, m.metal, 10, 1)
}

/** A escala da peça é a pegada inteira: a queda acompanha a altura que o mestre der. */
const esticada = ({ inteira, mexe, vapor }: VersaoDaMaquina): VersaoDaMaquina => ({ inteira, vapor, mexe: mexe === null ? null : { ...mexe, pecas: mexe.pecas.map((p) => ({ ...p, escala: 'pegada' as const })) } })

const queda = (qual: Queda, calha = false): VersaoDaMaquina =>
  esticada(naMedida(LARGURA, ALTURA).versao((o, a, b, c) => (calha ? porCalha(o, a, b, c) : porSoleira(o, a, b, c, qual)), { pecas: quedaQueAnda(qual) }))

export const cascataDoCeu: VersoesDaMaquina = { cortina: queda(CORTINA), fios: queda(EM_FIOS), comCalha: queda(DA_CALHA, true), deLava: queda(DE_LAVA) }

