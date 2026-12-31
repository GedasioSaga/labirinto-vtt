/**
 * OS CHÃOS DO FROSTPUNK (31/12/2026, `docs/planos/frostpunk/LISTA.md`): seis cartões de duas formas e a neve derretida. Como leem a 25% de zoom:
 *  - Neve pisada de rua: a neve batida e encardida de fuligem; a outra forma tem os dois riscos do trenó correndo no meio;
 *  - Gelo rachado: o azul fundo com as rachas claras; a outra forma tem a neve soprada por cima;
 *  - Passarela com neve: a tábua cinza com a neve nas frestas e nos cantos, deitada ou em pé;
 *  - Chapa aquecida: a chapa seca com a junta laranja e a poça de degelo; a Fria tem a geada branca por cima;
 *  - Grelha com gelo: as barras com a brasa e o vapor embaixo; a Apagada está tomada de gelo;
 *  - Terra congelada: a terra cinza de rachas finas, lisa ou com a geada branca;
 *  - Neve derretida: a lama fria com os restos de neve. É a que o calor do gerador desenha em volta dele (`regras/calor/derrete.ts`).
 *
 * O ferro e o rebite são os da casa de máquinas (`_chaosDeMaquina.ts`); a luz vem de cima à esquerda.
 */
import type { DefinicaoDeTextura } from '../embutidas'
import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, valor, vizinhos, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRebite, comRelevo, FERRO, FERRO_GASTO, formaDoChao, metal, naVolta } from './_chaosDeMaquina'

type CorDoPonto = DefinicaoDeTextura['cor']

const NEVE: Rgb = rgb('#dbe4ec')
const NEVE_SOMBRA: Rgb = rgb('#aebdcd')
const NEVE_SUJA: Rgb = rgb('#9a9c9f')
const FULIGEM: Rgb = rgb('#6d6b6b')
const FERRUGEM: Rgb = rgb('#6d4a34')

/** O relevo de um campo de ruído no ponto: a inclinação dele nos dois rumos, em unidades do próprio campo por ladrilho. */
function ladeira(campo: (u: number, v: number) => number, u: number, v: number, passo: number): readonly [number, number] {
  return [(campo(u + passo, v) - campo(u - passo, v)) / (2 * passo), (campo(u, v + passo) - campo(u, v - passo)) / (2 * passo)]
}

/** A neve fofa: o alto claro, a cova azul e o grão. `semente` muda os montes. */
function neveFofa(u: number, v: number, semente: number, nuvens = 5): Rgb {
  const monte = (a: number, b: number): number => fbm(a, b, nuvens, 3, semente)
  const [dx, dy] = ladeira(monte, u, v, 0.004)
  const c = misturar(NEVE, NEVE_SOMBRA, passoSuave(0.1, -0.5, monte(u, v)) * 0.7)
  return luz(comRelevo(c, dx * 0.05, dy * 0.05, 0.7), (valor(u * 240, v * 240, 240, semente + 1) - 0.5) * 0.04)
}

/** Quanta neve juntou no ponto, de 0 a 1: manchas largas de beira mole. `mais` enche. */
const juntou = (u: number, v: number, semente: number, mais: number): number => passoSuave(0.16 - mais, 0.3 - mais, fbm(u, v, 5, 4, semente))

// ---------- a neve pisada de rua ----------

/** Os dois riscos do trenó: onde correm, quão largos são e quanto ondulam, em casas. */
const TRENO = { eixo: 4, meiaBitola: 0.62, meio: 0.13, onda: 0.42 } as const

/** As pegadas batidas: a cova mole de cada passo, espalhada em toda direção. De 0 a 1 (o fundo). */
function pegadas(u: number, v: number, n: number, semente: number): number {
  let fundo = 0
  vizinhos(u, v, n, semente, 0.9, (p) => {
    const rumo = hash(p.ix, p.iy, semente + 1) * Math.PI
    const [c, s] = [Math.cos(rumo), Math.sin(rumo)]
    const a = (p.dx * c + p.dy * s) / 0.62
    const b = (p.dy * c - p.dx * s) / 0.38
    // Uma pegada some dentro da outra: a cova é mole e de força sorteada, sem beira riscada.
    fundo = Math.max(fundo, passoSuave(1.05, 0.2, Math.hypot(a, b)) * (0.45 + 0.55 * hash(p.ix, p.iy, semente + 2)))
  })
  return fundo
}

function neveDeRua(comTreno: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    let c = neveFofa(uu, vv, 8100, 6)
    // O caminho batido: onde se anda muito a neve é gelo cinza; fora dele ela ainda é fofa.
    const batido = passoSuave(-0.28, 0.26, fbm(uu, vv, 3, 3, 8110))
    c = misturar(c, rgb('#b7bfc8'), batido * 0.72)
    const cova = (a: number, b: number): number => pegadas(a, b, 13, 8120)
    const pe = cova(uu, vv) * batido * 0.8
    if (pe > 0.02) {
      const [dx, dy] = ladeira(cova, uu, vv, 0.004)
      c = comRelevo(misturar(c, rgb('#98a5b3'), pe * 0.5), -dx * 0.012, -dy * 0.012, 0.6)
    }
    // A fuligem que cai da cidade: manchas largas e o cisco miúdo.
    c = misturar(c, NEVE_SUJA, passoSuave(0.0, 0.5, fbm(uu, vv, 4, 4, 8130)) * 0.66)
    c = misturar(c, FULIGEM, passoSuave(0.9, 0.98, valor(uu * 130, vv * 130, 130, 8131)) * 0.4)
    if (comTreno) {
      const y = vv * CASAS - TRENO.eixo - Math.sin(uu * Math.PI * 2) * TRENO.onda
      const d = Math.abs(Math.abs(y) - TRENO.meiaBitola) + fbm(uu, vv, 26, 2, 8140) * 0.05
      // Entre os patins, a neve que os cascos e as botas mexeram.
      c = misturar(c, rgb('#959ca5'), passoSuave(0.7, 0.1, Math.abs(y)) * 0.42)
      const risco = passoSuave(TRENO.meio, TRENO.meio * 0.55, d)
      c = luz(c, 0.12 * passoSuave(TRENO.meio + 0.13, TRENO.meio + 0.03, d) * (1 - risco))
      c = misturar(c, rgb('#74828f'), risco * 0.78)
      // O fundo polido do risco guarda o céu.
      c = misturar(c, rgb('#a9bac8'), passoSuave(0.05, 0.0, Math.abs(d - 0.02)) * 0.5)
    }
    return empacotar(c)
  }
}

// ---------- o gelo rachado ----------

const GELO_FUNDO: Rgb = rgb('#4d7288')
const GELO: Rgb = rgb('#7ba0b2')
const GELO_CLARO: Rgb = rgb('#c2d8e0')

/** A placa em que o ponto cai e quanto falta até a racha que a separa da vizinha, em células. */
function placaDeGelo(u: number, v: number, n: number, semente: number): { beira: number; tom: number } {
  let [perto, tom, px, py] = [9, 0, 0, 0]
  const pontos: (readonly [number, number])[] = []
  vizinhos(u, v, n, semente, 0.4, (p) => {
    pontos.push([p.dx, p.dy])
    const d = Math.hypot(p.dx, p.dy)
    if (d < perto) [perto, tom, px, py] = [d, hash(p.ix, p.iy, semente + 1), p.dx, p.dy]
  })
  // Até a reta do meio entre a placa e cada vizinha: a racha sai com a mesma largura inteira, sem inchar na esquina.
  let beira = 9
  for (const [qx, qy] of pontos) {
    const entre = Math.hypot(qx - px, qy - py)
    if (entre > 1e-6) beira = Math.min(beira, (qx * qx + qy * qy - perto * perto) / (2 * entre))
  }
  return { beira, tom }
}

function geloRachado(comNeve: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    // A racha treme: a célula perfeita leria como vidro cortado.
    const [tu, tv] = [uu + fbm(uu, vv, 9, 3, 8200) * 0.03, vv + fbm(uu, vv, 9, 3, 8201) * 0.03]
    const grande = placaDeGelo(tu, tv, 4, 8210)
    const miuda = placaDeGelo(tu, tv, 9, 8220)
    // O fundo: mais escuro onde a água é funda, com nuvens leitosas presas dentro.
    let c = misturar(GELO_FUNDO, GELO, passoSuave(-0.4, 0.4, fbm(uu, vv, 3, 3, 8230)) * 0.8 + grande.tom * 0.2)
    c = misturar(c, GELO_CLARO, passoSuave(0.12, 0.55, fbm(uu, vv, 7, 4, 8231)) * 0.45)
    // As bolhas de ar em turmas.
    c = misturar(c, GELO_CLARO, passoSuave(0.88, 0.96, valor(uu * 74, vv * 74, 74, 8232)) * passoSuave(0.05, 0.3, fbm(uu, vv, 5, 2, 8233)) * 0.5)
    // Só umas placas partem miúdo.
    const partiu = passoSuave(0.5, 0.75, grande.tom)
    c = misturar(c, rgb('#d9e7ec'), passoSuave(0.05, 0.012, miuda.beira) * partiu * 0.7)
    const larga = passoSuave(0.075, 0.03, grande.beira)
    c = luz(misturar(c, rgb('#dfeaee'), passoSuave(0.13, 0.05, grande.beira) * 0.62), 0)
    c = misturar(c, rgb('#2d4c60'), larga * passoSuave(0.0, 0.16, fbm(uu, vv, 6, 2, 8240) + 0.06) * 0.8)
    if (comNeve) {
      const n = juntou(uu, vv, 8250, 0.12)
      c = misturar(luz(c, -0.2 * passoSuave(0, 0.4, n) * (1 - n)), neveFofa(uu, vv, 8260), n * 0.95)
    }
    return empacotar(c)
  }
}

// ---------- a passarela com neve ----------

const TABUA: Rgb = rgb('#726c64')
const TABUA_CLARA: Rgb = rgb('#918a80')
/** Tábuas de 2/3 de casa, doze no ladrilho; a emenda anda de uma fila para outra. */
const PASSARELA = { filas: 12, comprida: 4 } as const

function passarelaComNeve(emPe: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const ao = (emPe ? vv : uu) * CASAS
    const de = (emPe ? uu : vv) * CASAS
    const larga = CASAS / PASSARELA.filas
    const fila = Math.floor(de / larga)
    const desvio = Math.floor(hash(fila, 0, 8300) * 8) * 0.5
    const tabua = Math.floor(mod(ao + desvio, CASAS) / PASSARELA.comprida)
    const noTopo = Math.abs(ateALinha(ao + desvio, PASSARELA.comprida))
    const naFresta = Math.abs(ateALinha(de, larga))
    // O veio corre com a tábua: grade fina num rumo, larga no outro.
    const [fu, fv] = emPe ? [uu * 96, vv * 8] : [uu * 8, vv * 96]
    const veio = valor(fu, fv, 96, 8310 + (fila % 5)) - 0.5
    let c = misturar(TABUA, TABUA_CLARA, hash(fila, tabua, 8301) * 0.75)
    c = luz(c, veio * 0.2 + fbm(uu, vv, 14, 2, 8302) * 0.1)
    // A quina que pega a luz, do lado de cima ou da esquerda, e a que fica no escuro.
    const sobe = mod(de, larga)
    c = luz(c, 0.16 * passoSuave(0.1, 0.04, sobe) - 0.2 * passoSuave(0.12, 0.04, larga - sobe))
    // A cabeça do prego, a um palmo da emenda.
    c = luz(c, -0.4 * passoSuave(0.045, 0.02, Math.hypot(noTopo - 0.22, sobe - larga / 2)))
    const fresta = Math.max(passoSuave(0.045, 0.018, naFresta), passoSuave(0.04, 0.015, noTopo))
    c = misturar(c, rgb('#34302d'), fresta * 0.9)
    // A neve: cheia em umas frestas, e em montes que cobrem duas ou três tábuas.
    const cheia = passoSuave(-0.08, 0.26, fbm(uu, vv, 6, 3, 8320))
    c = misturar(c, NEVE, Math.max(passoSuave(0.085, 0.03, naFresta), passoSuave(0.07, 0.025, noTopo)) * cheia * 0.86)
    const monte = juntou(uu, vv, 8330, 0.02)
    c = misturar(luz(c, -0.22 * passoSuave(0, 0.5, monte) * (1 - monte)), neveFofa(uu, vv, 8340), monte * 0.93)
    // A geada fina no resto.
    return empacotar(misturar(c, rgb('#b9c4cd'), passoSuave(0.0, 0.4, fbm(uu, vv, 9, 3, 8350)) * 0.3))
  }
}

// ---------- a chapa aquecida ----------

const BRASA: Rgb = rgb('#c8742f')

function chapaAquecida(fria: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const x = uu * CASAS
    const y = vv * CASAS
    // Placas de 2 x 2, em fiadas desencontradas.
    const fiada = Math.floor(y / 2)
    const xx = x + (fiada % 2)
    const placa = Math.floor(mod(xx, CASAS) / 2) + fiada * 5
    let c = luz(metal(FERRO, FERRO_GASTO, uu, vv, placa, 0.7), 0.24)
    c = misturar(c, FERRUGEM, passoSuave(0.1, 0.5, fbm(uu, vv, 8, 4, 8400)) * 0.55)
    const dx = ateALinha(xx, 2)
    const dy = ateALinha(y, 2)
    const junta = Math.min(Math.abs(dx), Math.abs(dy))
    // A beira erguida da placa: clara em cima e à esquerda dela, escura do outro lado.
    c = luz(c, 0.2 * passoSuave(0.15, 0.07, Math.min(mod(xx, 2), mod(y, 2))) - 0.24 * passoSuave(0.15, 0.07, Math.min(2 - mod(xx, 2), 2 - mod(y, 2))))
    c = comRebite(c, Math.abs(dx) - 0.26, Math.abs(dy) - 0.26, 0.075, luz(FERRO_GASTO, 0.28))
    if (fria) {
      c = misturar(c, rgb('#2b2e32'), passoSuave(0.06, 0.025, junta) * 0.9)
      // A geada nasce nas beiras e fecha em manchas; no meio da placa o ferro ainda aparece.
      const geada = passoSuave(0.95, 0.1, junta) * 0.6 + fbm(uu, vv, 7, 4, 8410) * 1.1
      c = misturar(c, rgb('#b6c8d3'), passoSuave(0.12, 0.62, geada) * 0.74)
      return empacotar(misturar(c, NEVE, juntou(uu, vv, 8420, -0.06) * 0.92))
    }
    // O fogo embaixo: a junta acesa, mais viva em uns trechos, e o clarão na beira da placa.
    const viva = 0.5 + 0.5 * passoSuave(-0.3, 0.35, fbm(uu, vv, 5, 2, 8430))
    c = misturar(c, BRASA, passoSuave(0.3, 0.05, junta) * 0.3 * viva)
    c = misturar(c, misturar(rgb('#7c3a1c'), rgb('#e9a552'), passoSuave(0.05, 0.0, junta) * viva), passoSuave(0.07, 0.04, junta) * 0.95)
    // As poças do degelo, com o céu dentro: só no meio das placas, longe da junta acesa.
    const poca = passoSuave(0.2, 0.27, fbm(uu, vv, 5, 4, 8440)) * passoSuave(0.1, 0.26, junta)
    c = misturar(c, rgb('#39444c'), poca * 0.7)
    return empacotar(misturar(c, rgb('#8fa3ae'), poca * passoSuave(0.0, 0.4, fbm(uu, vv, 11, 2, 8441)) * 0.6))
  }
}

// ---------- a grelha com gelo ----------

/** As barras chatas, de 0,4 em 0,4 casa, e a travessa a cada duas: a medida da grelha das outras fábricas, para emendar com ela. */
const GRELHA = { passo: 0.4, meia: 0.066, travessa: 2, meiaTravessa: 0.08 } as const

function grelhaComGelo(acesa: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const x = uu * CASAS
    const y = vv * CASAS
    const barra = Math.abs(ateALinha(x, GRELHA.passo))
    const travessa = Math.abs(ateALinha(y, GRELHA.travessa))
    const quadro = Math.min(Math.abs(ateALinha(x, 4)), Math.abs(ateALinha(y, 4)))
    const vapor = passoSuave(-0.25, 0.5, fbm(uu, vv, 4, 3, 8500))
    const brasa = passoSuave(0.0, 0.5, fbm(uu, vv, 6, 3, 8501))
    const porao = acesa ? misturar(misturar(rgb('#33211a'), BRASA, brasa * 0.75), rgb('#c4b3a2'), vapor * 0.38) : misturar(rgb('#242b33'), rgb('#62808f'), vapor * 0.5)
    // Onde o gelo tomou a grelha: a barra some embaixo dele. Na acesa só sobra um resto nos cantos dos quadros.
    const tomou = acesa ? passoSuave(0.36, 0.5, fbm(uu, vv, 5, 4, 8510)) * passoSuave(1.1, 0.4, quadro) : passoSuave(-0.02, 0.2, fbm(uu, vv, 5, 4, 8510))
    let c: Rgb
    if (quadro < 0.14) {
      c = luz(metal(FERRO, FERRO_GASTO, uu, vv, 3, 0.7), 0.24 - passoSuave(0.09, 0.14, quadro) * 0.35)
    } else if (travessa < GRELHA.meiaTravessa || barra < GRELHA.meia) {
      const beira = travessa < GRELHA.meiaTravessa ? travessa / GRELHA.meiaTravessa : barra / GRELHA.meia
      const ferro = luz(metal(FERRO, FERRO_GASTO, uu, vv, Math.floor(x / GRELHA.passo) % 32, 0.7), 0.28 - 0.3 * beira * beira)
      c = acesa ? misturar(ferro, BRASA, 0.2 * brasa) : misturar(ferro, rgb('#a9bcc8'), 0.42)
    } else c = luz(porao, -0.3 * passoSuave(0.15, GRELHA.meia, mod(x, GRELHA.passo)))
    const gelo = luz(misturar(rgb('#9db6c4'), rgb('#dce8ee'), passoSuave(-0.3, 0.4, fbm(uu, vv, 8, 3, 8520))), -0.14 * passoSuave(GRELHA.meia * 1.8, 0, barra))
    return empacotar(misturar(luz(c, -0.2 * passoSuave(0, 0.5, tomou) * (1 - tomou)), gelo, tomou * 0.88))
  }
}

// ---------- a terra congelada ----------

function terraCongelada(comGeada: boolean): CorDoPonto {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const torrao = (a: number, b: number): number => fbm(a, b, 13, 3, 8600)
    const [dx, dy] = ladeira(torrao, uu, vv, 0.003)
    let c = misturar(rgb('#655f58'), rgb('#827b72'), passoSuave(-0.35, 0.4, fbm(uu, vv, 4, 3, 8601)))
    c = luz(comRelevo(c, dx * 0.022, dy * 0.022, 0.75), (valor(uu * 220, vv * 220, 220, 8602) - 0.5) * 0.12)
    // As rachas da geada: polígonos largos, com umas mais abertas do que outras.
    const [tu, tv] = [uu + fbm(uu, vv, 11, 2, 8610) * 0.035, vv + fbm(uu, vv, 11, 2, 8611) * 0.035]
    const { beira } = placaDeGelo(tu, tv, 5, 8620)
    const aberta = passoSuave(-0.25, 0.25, fbm(uu, vv, 4, 2, 8621))
    c = misturar(c, rgb('#353230'), passoSuave(0.055, 0.02, beira) * (0.35 + 0.6 * aberta))
    // O fio branco de geada dentro da racha, e as pedras miúdas.
    c = misturar(c, rgb('#b8c5cf'), passoSuave(0.11, 0.055, beira) * passoSuave(0.03, 0.06, beira) * 0.42)
    c = misturar(c, rgb('#9b968e'), passoSuave(0.93, 0.98, valor(uu * 56, vv * 56, 56, 8630)) * 0.55)
    if (!comGeada) return empacotar(c)
    const g = passoSuave(-0.2, 0.42, fbm(uu, vv, 6, 4, 8640) + torrao(uu, vv) * 0.4)
    return empacotar(misturar(c, luz(rgb('#c3d0da'), (valor(uu * 160, vv * 160, 160, 8641) - 0.5) * 0.16), g * 0.8))
  }
}

// ---------- a neve derretida ----------

/** A lama fria: a terra encharcada, a água parada e os restos de neve, que ainda são muitos para ela emendar com o manto em volta. */
const neveDerretida: CorDoPonto = (u, v) => {
  const uu = naVolta(u)
  const vv = naVolta(v)
  let c = misturar(rgb('#5d5a56'), rgb('#76716a'), passoSuave(-0.3, 0.35, fbm(uu, vv, 5, 3, 8700)))
  c = luz(c, fbm(uu, vv, 34, 2, 8701) * 0.2 + (valor(uu * 190, vv * 190, 190, 8702) - 0.5) * 0.07)
  const agua = passoSuave(0.1, 0.2, fbm(uu, vv, 5, 4, 8710))
  c = misturar(c, rgb('#4b5560'), agua * 0.72)
  c = misturar(c, rgb('#9fb2bf'), agua * passoSuave(0.02, 0.4, fbm(uu, vv, 10, 2, 8711)) * 0.55)
  const resto = passoSuave(0.17, 0.26, fbm(uu, vv, 8, 4, 8720)) * (1 - agua)
  return empacotar(misturar(luz(c, -0.24 * passoSuave(0, 0.5, resto) * (1 - resto)), luz(NEVE, -0.06), resto * 0.86))
}

// ---------- a régua do estilo ----------

const TETO_DO_CANAL = 243

/** O tom médio do desenho cheio, para onde ele vai, quanto do contraste fica e, em ladrilhos, o desvio que tira a junta da emenda. */
interface Regua {
  readonly de: Rgb
  readonly para?: Rgb
  readonly fica: number
  readonly desvio?: readonly [number, number]
}

/**
 * O mesmo desenho dentro da régua de todo chão (`embutidas.test.ts`): neve sobre ferro ou tábua escura tem o dobro do contraste que cabe embaixo de
 * uma ficha. O claro e o escuro chegam perto do tom médio na mesma medida, e a neve nunca vira branco puro.
 */
const naRegua = (cor: CorDoPonto, { de, para = de, fica, desvio: [du, dv] = [0, 0] }: Regua): CorDoPonto => (u, v) => {
  const c = cor(u + du, v + dv)
  const canal = (i: 0 | 1 | 2): number => Math.min(TETO_DO_CANAL, para[i] + (((c >> (16 - 8 * i)) & 255) - de[i]) * fica)
  return empacotar([canal(0), canal(1), canal(2)])
}

// ---------- os cartões ----------

const deRua = formaDoChao('neve-de-rua', 'Neve pisada de rua')
const deGelo = formaDoChao('gelo-rachado', 'Gelo rachado')
const dePassarela = formaDoChao('passarela-com-neve', 'Passarela com neve')
const deChapa = formaDoChao('chapa-aquecida', 'Chapa aquecida')
const deGrelha = formaDoChao('grelha-com-gelo', 'Grelha com gelo')
const deTerra = formaDoChao('terra-congelada', 'Terra congelada')

export const CHAOS_DO_FROSTPUNK: readonly DefinicaoDeTextura[] = [
  deRua('neve-de-rua', 'Com fuligem', naRegua(neveDeRua(false), { de: [189, 198, 206], fica: 0.91 })),
  deRua('neve-de-rua-com-treno', 'Com marca de trenó', naRegua(neveDeRua(true), { de: [186, 195, 203], fica: 0.87 })),
  deGelo('gelo-rachado', 'Azul fundo', naRegua(geloRachado(false), { de: [119, 151, 168], fica: 0.77, desvio: [0.1035, 0.1211] })),
  deGelo('gelo-rachado-com-neve', 'Com neve soprada', naRegua(geloRachado(true), { de: [144, 169, 183], para: [152, 176, 190], fica: 0.56, desvio: [0.1016, 0.084] })),
  dePassarela('passarela-com-neve', 'Deitada', naRegua(passarelaComNeve(false), { de: [142, 140, 136], para: [148, 147, 145], fica: 0.54, desvio: [0.0098, 0.0625] })),
  dePassarela('passarela-com-neve-em-pe', 'Em pé', naRegua(passarelaComNeve(true), { de: [142, 139, 135], para: [148, 147, 145], fica: 0.54, desvio: [0.0625, 0.0117] })),
  deChapa('chapa-aquecida', 'Quente', naRegua(chapaAquecida(false), { de: [92, 83, 78], fica: 0.85 })),
  deChapa('chapa-aquecida-fria', 'Fria, com gelo', naRegua(chapaAquecida(true), { de: [133, 141, 148], fica: 0.55 })),
  deGrelha('grelha-com-gelo', 'Acesa', grelhaComGelo(true)),
  deGrelha('grelha-com-gelo-apagada', 'Apagada', naRegua(grelhaComGelo(false), { de: [100, 111, 120], para: [104, 117, 127], fica: 0.44 })),
  deTerra('terra-congelada', 'Lisa', naRegua(terraCongelada(false), { de: [110, 105, 99], fica: 0.88 })),
  deTerra('terra-congelada-com-geada', 'Com geada', naRegua(terraCongelada(true), { de: [134, 134, 132], para: [138, 139, 138], fica: 0.65 })),
  { id: 'neve-derretida', nome: 'Neve derretida', escala: 64, casas: CASAS, lado: 1024, cor: naRegua(neveDerretida, { de: [113, 113, 112], para: [122, 124, 125], fica: 0.69 }) },
]
