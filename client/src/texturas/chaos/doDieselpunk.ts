/**
 * OS CHÃOS DO DIESELPUNK (31/12/2026, `docs/planos/dieselpunk/LISTA.md`): seis cartões de duas formas. Como leem a 25% de zoom:
 *  - Concreto com trilho: a laje manchada com dois trilhos embutidos no meio do ladrilho, deitados ou em pé;
 *  - Chapa xadrez: a chapa de aço com os gomos cruzados e as juntas aparafusadas; a outra forma tem o óleo derramado;
 *  - Grelha sobre vapor: as barras de aço sobre o porão escuro, com a luz amarela ou verde passando no vapor;
 *  - Ladrilho de fábrica: creme e verde em xadrez, encardido; o Gasto perdeu peças e mostra a argamassa;
 *  - Asfalto com óleo: escuro, com as poças velhas; o Remendado tem os remendos de piche e as rachas;
 *  - Pátio de carvão: as pedras negras com a quina fria; a outra forma tem a trilha batida correndo no meio.
 *
 * O ferro, o rebite e a junta são os da casa de máquinas (`_chaosDeMaquina.ts`).
 */
import type { DefinicaoDeTextura } from '../embutidas'
import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, valor, vizinhos, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRebite, comRelevo, FERRO, FERRO_GASTO, formaDoChao, metal, naVolta } from './_chaosDeMaquina'

type CorDoPonto = DefinicaoDeTextura['cor']

const OLEO: Rgb = rgb('#26241f')
const FERRUGEM: Rgb = rgb('#6d4a34')
const POEIRA_DE_CARVAO: Rgb = rgb('#383634')

/** Quanto óleo há no ponto, de 0 a 1: poucas manchas grandes, de beira torta. `menos` sobe a régua e deixa menos poça. */
const oleoEm = (u: number, v: number, semente: number, menos: number): number => passoSuave(menos, menos + 0.1, fbm(u, v, 5, 4, semente))

/** O óleo no chão: o halo encharcado em volta, a poça escura e o reflexo frio que ela guarda. */
function comOleo(c: Rgb, u: number, v: number, semente: number, menos: number): Rgb {
  const halo = passoSuave(menos - 0.14, menos + 0.02, fbm(u, v, 5, 4, semente))
  const poca = oleoEm(u, v, semente, menos)
  if (halo <= 0) return c
  const brilho = passoSuave(0.2, 0.55, fbm(u, v, 9, 2, semente + 1)) * poca
  return misturar(misturar(luz(c, -0.2 * halo), OLEO, poca * 0.82), rgb('#5a6063'), brilho * 0.4)
}

// ---------- o concreto com trilho ----------

const CONCRETO: Rgb = rgb('#858177')
const CONCRETO_CLARO: Rgb = rgb('#9a958a')
/** O trilho embutido: a meia bitola, a meia largura do boleto e a canaleta por onde a roda passa, em casas. */
const TRILHO = { eixo: 4, meiaBitola: 0.62, boleto: 0.06, canaleta: 0.09 } as const

function concretoComTrilho(emPe: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    // `ao` corre pelo trilho e `de` o atravessa: o em pé é o deitado com os eixos trocados, com a luz ainda de cima à esquerda.
    const ao = (emPe ? vv : uu) * CASAS
    const de = (emPe ? uu : vv) * CASAS - TRILHO.eixo
    const laje = (Math.floor((ao + 2) / 4) % 2) + (Math.abs(de) > 2.9 ? 4 : de > 0 ? 2 : 0)
    let c = luz(misturar(CONCRETO, CONCRETO_CLARO, fbm(uu, vv, 6, 3, 7100) * 0.5 + 0.4), (hash(laje, 1, 7101) - 0.5) * 0.06 + fbm(uu, vv, 60, 2, 7102) * 0.09)
    // As juntas das lajes, de quatro em quatro casas e rentes aos trilhos; nenhuma cai na emenda do ladrilho.
    const junta = Math.min(Math.abs(ateALinha(ao + 2, 4)), Math.abs(Math.abs(de) - 2.9), Math.abs(Math.abs(de) - 1.05))
    c = luz(c, -0.42 * passoSuave(0.035, 0.012, junta) + 0.12 * passoSuave(0.07, 0.04, junta) * passoSuave(0.012, 0.035, junta))
    c = comOleo(c, uu, vv, 7110, 0.4)
    // Entre os trilhos o concreto é mais encardido.
    c = misturar(c, rgb('#5a564e'), passoSuave(1.05, 0.2, Math.abs(de)) * (0.32 + 0.3 * fbm(uu, vv, 12, 2, 7112)))
    const doTrilho = Math.abs(de) - TRILHO.meiaBitola
    if (doTrilho < -TRILHO.boleto && doTrilho > -TRILHO.boleto - TRILHO.canaleta) return empacotar(luz(rgb('#403d38'), fbm(uu, vv, 40, 2, 7120) * 0.2))
    if (Math.abs(doTrilho) <= TRILHO.boleto) {
      const gasto = passoSuave(TRILHO.boleto, TRILHO.boleto * 0.35, Math.abs(doTrilho + 0.012))
      return empacotar(misturar(misturar(rgb('#54504b'), FERRUGEM, passoSuave(0.1, 0.5, fbm(uu, vv, 16, 2, 7121)) * 0.6), rgb('#989a99'), gasto * 0.75))
    }
    // A sombra curta do boleto no concreto do lado de fora.
    return empacotar(luz(c, -0.34 * passoSuave(TRILHO.boleto + 0.07, TRILHO.boleto, doTrilho) * (doTrilho > 0 ? 1 : 0)))
  }
}

// ---------- a chapa xadrez ----------

/** Um gomo a cada meia casa, cruzado com o vizinho: maior que o de verdade, para se ler no zoom da mesa. */
const GOMO = { passo: 0.5, meio: 0.17, grosso: 0.055 } as const

function chapaXadrez(comOleoEmCima: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const x = uu * CASAS
    const y = vv * CASAS
    const placa = Math.floor(x / 4) + Math.floor(y / 2) * 7
    let c = metal(FERRO, FERRO_GASTO, uu, vv, placa, 0.5)
    c = luz(c, 0.18)
    c = misturar(c, FERRUGEM, passoSuave(0.32, 0.6, fbm(uu, vv, 7, 4, 7200)) * 0.55)
    const i = Math.floor(x / GOMO.passo)
    const j = Math.floor(y / GOMO.passo)
    const gx = x - (i + 0.5) * GOMO.passo
    const gy = y - (j + 0.5) * GOMO.passo
    const vira = (i + j) % 2 === 0 ? 1 : -1
    // `a` corre pelo gomo e `b` o atravessa; a ponta afina.
    const a = (gx + vira * gy) * Math.SQRT1_2
    const b = (gx - vira * gy) * Math.SQRT1_2
    const meia = GOMO.grosso * Math.sqrt(Math.max(0, 1 - (a / GOMO.meio) ** 2))
    const fora = Math.abs(b) - meia
    if (fora < 0.03) {
      const alto = passoSuave(0.012, -0.012, fora)
      const ladeira = (b / GOMO.grosso) * 0.9
      const gomo = comRelevo(luz(misturar(c, rgb('#7d7f80'), 0.42), 0.05), ladeira * Math.SQRT1_2, -vira * ladeira * Math.SQRT1_2, 0.55)
      c = misturar(luz(c, -0.24 * passoSuave(0.03, 0, fora)), gomo, alto)
    }
    const dx = ateALinha(x, 4)
    const dy = ateALinha(y, 2)
    const junta = Math.min(Math.abs(dx), Math.abs(dy))
    c = luz(c, -0.55 * passoSuave(0.035, 0.01, junta))
    c = comRebite(c, Math.abs(dx) - 0.17, Math.abs(dy) - 0.17, 0.06, luz(FERRO_GASTO, 0.2))
    return empacotar(comOleoEmCima ? comOleo(c, uu, vv, 7210, 0.16) : c)
  }
}

// ---------- a grelha sobre vapor ----------

/** As barras chatas de pé, vinte no ladrilho (mais juntas, viram listra fina no zoom da mesa), e a travessa a cada duas casas. */
const GRELHA = { passo: 0.4, meia: 0.062, travessa: 2, meiaTravessa: 0.075 } as const

function grelhaSobreVapor(funda: Rgb, acesa: Rgb): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const x = uu * CASAS
    const y = vv * CASAS
    const barra = Math.abs(ateALinha(x, GRELHA.passo))
    const travessa = Math.abs(ateALinha(y, GRELHA.travessa))
    const quadro = Math.min(Math.abs(ateALinha(x, 4)), Math.abs(ateALinha(y, 4)))
    // O porão: o escuro, os canos que passam lá embaixo e o vapor aceso, tudo largo e sem beira.
    const vapor = passoSuave(-0.25, 0.55, fbm(uu, vv, 4, 3, 7300))
    const cano = passoSuave(0.36, 0.1, Math.abs(ateALinha(y + fbm(uu, vv, 3, 1, 7301) * 0.3, 4) - 1.1))
    const porao = misturar(luz(funda, cano * 0.4), acesa, vapor * 0.62)
    if (quadro < 0.13) {
      const c = metal(FERRO, FERRO_GASTO, uu, vv, 3, 0.7)
      const beira = passoSuave(0.09, 0.13, quadro)
      return empacotar(comRebite(luz(c, 0.22 - beira * 0.35), ateALinha(x - 0.5, 1), ateALinha(y - 0.5, 1), 0.001, c))
    }
    const deCima = travessa < GRELHA.meiaTravessa
    if (deCima || barra < GRELHA.meia) {
      const beira = deCima ? travessa / GRELHA.meiaTravessa : barra / GRELHA.meia
      const c = metal(FERRO, FERRO_GASTO, uu, vv, Math.floor(x / GRELHA.passo) % 32, 0.7)
      return empacotar(misturar(luz(c, 0.26 - 0.3 * beira * beira), acesa, 0.1 * vapor))
    }
    // A sombra que a barra joga no vapor, do lado de baixo à direita.
    const sombra = passoSuave(0.14, GRELHA.meia, mod(x, GRELHA.passo))
    return empacotar(luz(porao, -0.3 * sombra))
  }
}

// ---------- o ladrilho de fábrica ----------

const CREME: Rgb = rgb('#8f8871')
const VERDE: Rgb = rgb('#5f7565')
const ARGAMASSA: Rgb = rgb('#6d675b')

function ladrilhoDeFabrica(gasto: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const x = uu * CASAS
    const y = vv * CASAS
    const i = Math.floor(x)
    const j = Math.floor(y)
    const n = i * 17 + j
    const junta = Math.min(Math.abs(ateALinha(x, 1)), Math.abs(ateALinha(y, 1)))
    const quebrado = gasto && hash(i, j, 7401) < 0.16
    let c = luz((i + j) % 2 === 0 ? CREME : VERDE, (hash(n, 2, 7402) - 0.5) * 0.1 + fbm(uu, vv, 70, 2, 7403) * 0.05)
    // A quina que pega a luz, em cima e à esquerda, e a que fica no escuro.
    const [fx, fy] = [x - i, y - j]
    c = luz(c, 0.13 * passoSuave(0.075, 0.03, Math.min(fx, fy)) - 0.15 * passoSuave(0.075, 0.03, Math.min(1 - fx, 1 - fy)))
    const encardido = passoSuave(-0.1, 0.65, fbm(uu, vv, 5, 4, 7404)) * (gasto ? 0.62 : 0.4)
    c = misturar(c, rgb('#4f4a40'), encardido)
    if (quebrado) {
      // O pedaço que falta: uma mordida torta a partir de um canto, com a argamassa e os cacos.
      const canto = hash(i, j, 7405) < 0.5 ? fx + fy : 1 - fx + fy
      const falta = passoSuave(1.02, 0.98, canto + fbm(uu, vv, 24, 2, 7406) * 0.34)
      const fundo = luz(ARGAMASSA, fbm(uu, vv, 50, 2, 7407) * 0.22 - 0.22)
      c = misturar(luz(c, -0.3 * passoSuave(1.12, 1.02, canto)), fundo, falta)
    } else if (gasto && hash(i, j, 7408) < 0.2) {
      const racha = Math.abs(fx - 0.5 + (fy - 0.5) * (hash(i, j, 7409) - 0.5) * 2.4 + fbm(uu, vv, 20, 2, 7410) * 0.3)
      c = luz(c, -0.42 * passoSuave(0.022, 0.008, racha))
    }
    return empacotar(misturar(c, luz(ARGAMASSA, -0.34), passoSuave(0.032, 0.014, junta)))
  }
}

// ---------- o asfalto com óleo ----------

const ASFALTO: Rgb = rgb('#4b4a49')
const OLEO_LAVADO = 0.42

function asfaltoComOleo(remendado: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    let c = luz(ASFALTO, fbm(uu, vv, 6, 3, 7500) * 0.14 + (valor(uu * 200, vv * 200, 200, 7501) - 0.5) * 0.2)
    c = misturar(c, rgb('#77746f'), passoSuave(0.8, 0.96, valor(uu * 150, vv * 150, 150, 7502)) * 0.4)
    if (remendado) {
      // Um remendo por canto de quatro casas, torto e de tamanho sorteado; a beira é o piche liso, mais escuro.
      const x = uu * CASAS
      const y = vv * CASAS
      const i = Math.floor(x / 4)
      const j = Math.floor(y / 4)
      const [lx, ly] = [0.8 + hash(i, j, 7510) * 0.75, 0.6 + hash(i, j, 7511) * 0.8]
      const torto = fbm(uu, vv, 20, 2, 7512) * 0.12
      const fora = Math.max(Math.abs(x - i * 4 - 1.8 - hash(i, j, 7513) * 0.4) - lx, Math.abs(y - j * 4 - 1.8 - hash(i, j, 7514) * 0.4) - ly) + torto
      c = misturar(c, luz(rgb('#3b3a3a'), (valor(uu * 200, vv * 200, 200, 7515) - 0.5) * 0.12), passoSuave(0.02, -0.02, fora))
      c = luz(c, -0.34 * passoSuave(0.09, 0.03, Math.abs(fora)))
      const racha = Math.abs(fbm(uu, vv, 5, 4, 7520))
      c = luz(c, -0.44 * passoSuave(0.018, 0.006, racha) * passoSuave(0, 0.2, fora) * passoSuave(-0.1, 0.25, fbm(uu, vv, 4, 2, 7521)))
    }
    // Óleo velho, que a chuva já lavou: na força da chapa, a mesma mancha saltava a cada oito casas numa rua inteira.
    return empacotar(misturar(c, comOleo(c, uu, vv, 7530, remendado ? 0.3 : 0.24), OLEO_LAVADO))
  }
}

// ---------- o pátio de carvão ----------

const CARVAO: Rgb = rgb('#2f2f30')
const CARVAO_CLARO: Rgb = rgb('#585959')
const TRILHA: Rgb = rgb('#5b544b')

/** Uma pedra de carvão: o tom dela, e a faceta em que o ponto cai (três planos, pela posição dentro da pedra). */
function pedraDeCarvao(u: number, v: number, n: number, semente: number): { beira: number; cor: Rgb } {
  let [perto, segundo, dx, dy, ix, iy] = [9, 9, 0, 0, 0, 0]
  vizinhos(u, v, n, semente, 0.85, (p) => {
    const d = Math.hypot(p.dx, p.dy)
    if (d < perto) [segundo, perto, dx, dy, ix, iy] = [perto, d, p.dx, p.dy, p.ix, p.iy]
    else if (d < segundo) segundo = d
  })
  const vira = hash(ix, iy, semente + 1) * Math.PI * 2
  const plano = Math.floor(mod(Math.atan2(dy, dx) + vira, Math.PI * 2) / ((Math.PI * 2) / 3))
  const rumo = vira + plano * 2.1
  const daFaceta = -(Math.cos(rumo) + Math.sin(rumo)) * 0.5
  return { beira: segundo - perto, cor: luz(misturar(CARVAO, CARVAO_CLARO, passoSuave(0.1, 1, daFaceta) * 0.8 + hash(ix, iy, semente + 2) * 0.16), Math.min(0, daFaceta) * 0.24) }
}

function patioDeCarvao(comTrilha: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const grande = pedraDeCarvao(uu, vv, 24, 7600)
    let c = misturar(grande.cor, rgb('#1c1c1c'), passoSuave(0.16, 0.03, grande.beira) * 0.85)
    // O pó e as lascas entre as pedras, em manchas.
    const po = passoSuave(0.02, 0.4, fbm(uu, vv, 6, 3, 7610))
    c = misturar(c, luz(POEIRA_DE_CARVAO, fbm(uu, vv, 80, 2, 7611) * 0.3), po * 0.72)
    if (!comTrilha) return empacotar(c)
    // A trilha ondula e fecha no ladrilho: o rumo dela é o seno de uma volta inteira.
    const longe = Math.abs(vv * CASAS - 4 - Math.sin(uu * Math.PI * 2) * 0.5) + fbm(uu, vv, 14, 3, 7620) * 0.7
    const batida = passoSuave(1.35, 0.75, longe)
    const chao = luz(misturar(TRILHA, POEIRA_DE_CARVAO, passoSuave(-0.2, 0.6, fbm(uu, vv, 9, 3, 7621)) * 0.6), fbm(uu, vv, 60, 2, 7622) * 0.18)
    return empacotar(misturar(c, chao, batida * 0.94))
  }
}

// ---------- os cartões ----------

const deTrilho = formaDoChao('concreto-com-trilho', 'Concreto com trilho')
const deChapa = formaDoChao('chapa-xadrez', 'Chapa xadrez')
const deGrelha = formaDoChao('grelha-sobre-vapor', 'Grelha sobre vapor')
const deLadrilho = formaDoChao('ladrilho-de-fabrica', 'Ladrilho de fábrica')
const deAsfalto = formaDoChao('asfalto-com-oleo', 'Asfalto com óleo')
const deCarvao = formaDoChao('patio-de-carvao', 'Pátio de carvão')

export const CHAOS_DO_DIESELPUNK: readonly DefinicaoDeTextura[] = [
  deTrilho('concreto-com-trilho', 'Deitado', concretoComTrilho(false)),
  deTrilho('concreto-com-trilho-em-pe', 'Em pé', concretoComTrilho(true)),
  deChapa('chapa-xadrez', 'Seca', chapaXadrez(false)),
  deChapa('chapa-xadrez-com-oleo', 'Com óleo', chapaXadrez(true)),
  deGrelha('grelha-sobre-vapor', 'Luz amarela', grelhaSobreVapor(rgb('#2a241d'), rgb('#96763f'))),
  deGrelha('grelha-sobre-vapor-verde', 'Luz verde', grelhaSobreVapor(rgb('#1d2620'), rgb('#5c8259'))),
  deLadrilho('ladrilho-de-fabrica', 'Inteiro', ladrilhoDeFabrica(false)),
  deLadrilho('ladrilho-de-fabrica-gasto', 'Gasto', ladrilhoDeFabrica(true)),
  deAsfalto('asfalto-com-oleo', 'Liso', asfaltoComOleo(false)),
  deAsfalto('asfalto-com-oleo-remendado', 'Remendado', asfaltoComOleo(true)),
  deCarvao('patio-de-carvao', 'Cheio', patioDeCarvao(false)),
  deCarvao('patio-de-carvao-com-trilha', 'Com trilha', patioDeCarvao(true)),
]
