/**
 * LAJE DE UMA CASA (22/12/2026): a laje quadrada de masmorra, castelo e templo, uma por casa e na linha da grade: a junta
 * já é a grade. Quatro das cinco versões são a MESMA pedra em estados diferentes, para o mestre pintar a limpa na sala, a
 * gasta no caminho e a falhada no canto que ruiu.
 *
 * COMO LÊ A 25% DE ZOOM: um quadriculado calmo de pedra, com a quina de cima à esquerda acesa em cada quadrado.
 */
import { rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { CASAS, chaoDePedra, cheio, cortar, entre, escolher, formaDaPeca, meioDe, pedacoSolto, pintarPedra, salteadas, talhar, trincar, type Canto, type CorDoChao, type Feitio, type Jeito, type Leito, type Mordida, type Peca, type Pedra, type Ponto, type Sorte } from './_lajesDeInterior'

interface Versao {
  readonly semente: number
  readonly tons: readonly Rgb[]
  readonly jeito: Jeito
  readonly leito: Leito
  /** Quanto cada lado recua: a junta tem a soma de dois. */
  readonly recuo: readonly [number, number]
  /** Quanto a laje gira (radianos), sai do lugar (casas) e pende para um lado. */
  readonly torta: number
  readonly solta: number
  readonly pende: number
  /** Das 64 lajes: as de tom mais escuro, as com um risco de trinca, as com um dente na quina e as afundadas. */
  readonly escuras: number
  readonly riscadas: number
  readonly dentes: number
  readonly fundas: number
  /** Os rombos: quantas lajes faltam em cada um, até três. */
  readonly rombos: readonly number[]
  /** Em quantos cortes a laje parte, sorteado aqui. */
  readonly cortes: readonly number[]
  /** Quinas e beiras comidas. */
  readonly roida: boolean
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

const LAJES = CASAS * CASAS
const TORRAO = rgb('#75685b')
const LUGARES: readonly Ponto[] = Array.from({ length: LAJES }, (_, i) => [(i % CASAS) + 0.5, Math.floor(i / CASAS) + 0.5])

/** Os quatro lados, em volta: do primeiro para o seguinte vira-se a esquina. */
const EM_VOLTA: readonly Ponto[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const vizinha = (i: number, [dx, dy]: Ponto): number => ((Math.floor(i / CASAS) + dy + CASAS) % CASAS) * CASAS + ((i + dx + CASAS) % CASAS)

/** Os lugares sem laje. O chão cede em rombos, de uma, duas ou três em L: espalhadas uma a uma elas viram xadrez. */
function abrirRombos(rombos: readonly number[], semente: number): ReadonlySet<number> {
  const sorte = sorteador(semente)
  const faltam = new Set<number>()
  ;[...salteadas(LUGARES, rombos.length, semente)].forEach((primeira, k) => {
    const lado = Math.floor(sorte() * 4)
    const segunda = vizinha(primeira, EM_VOLTA[lado])
    for (const i of [primeira, segunda, vizinha(segunda, EM_VOLTA[(lado + 1) % 4])].slice(0, rombos[k])) faltam.add(i)
  })
  return faltam
}

/** O quadrado de uma casa, com cada canto um nada fora do lugar: a junta entorta sem sair da linha da grade. */
function quadrado(v: Versao, [x, y]: Ponto, sorte: Sorte): Canto[] {
  const giro = entre(sorte, -v.torta, v.torta)
  const [co, si] = [Math.cos(giro) * 0.5, Math.sin(giro) * 0.5]
  const [mx, my] = [x + entre(sorte, -v.solta, v.solta), y + entre(sorte, -v.solta, v.solta)]
  return [[-co + si, -si - co], [co + si, si - co], [co - si, si + co], [-co - si, -si + co]].map(([cx, cy]): Canto => [mx + cx + entre(sorte, -0.007, 0.007), my + cy + entre(sorte, -0.007, 0.007), entre(sorte, v.recuo[0], v.recuo[1]), 1])
}

/** O corte serve quando o caco mais magro é pelo menos tão cheio assim (`cheio`). */
const SEM_LASCA = 0.5

/** Parte a laje em cacos: cada corte pega o maior que sobrou. A racha é rasa: abre pouco e pega meia luz. */
function partir(contorno: readonly Canto[], cortes: number, sorte: Sorte): (readonly Canto[])[] {
  const cacos: (readonly Canto[])[] = [contorno]
  for (let k = 0; k < cortes; k += 1) {
    cacos.sort((a, b) => meioDe(b).area - meioDe(a).area)
    const maior = cacos.shift()
    if (maior === undefined) break
    const meio = meioDe(maior)
    let melhor: readonly (readonly Canto[])[] = [maior]
    let nota = 0
    // A ponta fina se gasta inteira no arredondado da quina e vira um rasgo escuro: tenta até sair um corte sem lasca.
    for (let vez = 0; vez < 6 && nota < SEM_LASCA; vez += 1) {
      const rumo = sorte() * Math.PI * 2
      const [nx, ny] = [Math.cos(rumo), Math.sin(rumo)]
      const longe = nx * (meio.x + entre(sorte, -0.12, 0.12)) + ny * (meio.y + entre(sorte, -0.12, 0.12))
      const vao = entre(sorte, 0.002, 0.006)
      const partes = [cortar(maior, nx, ny, longe, vao, 0.4), cortar(maior, -nx, -ny, -longe, vao, 0.4)]
      const n = Math.min(...partes.map((p) => (p.length < 3 ? 0 : cheio(p))))
      if (n <= nota) continue
      nota = n
      melhor = partes
    }
    cacos.push(...melhor)
  }
  return cacos
}

/** As quinas comidas da laje gasta: em cada uma, uma mordida grande e uma menor ao lado, para não sair um círculo. */
function mordidasDe(sorte: Sorte): Mordida[] {
  const mordidas: Mordida[] = []
  for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
    if (sorte() < 0.25) continue
    const raio = entre(sorte, 0.07, 0.16)
    mordidas.push([cx * 1.02, cy * 1.02, raio])
    const deitada = sorte() < 0.5
    const anda = raio * entre(sorte, 0.8, 1.2)
    mordidas.push([cx - (deitada ? Math.sign(cx) * anda : 0), cy - (deitada ? 0 : Math.sign(cy) * anda), raio * entre(sorte, 0.4, 0.7)])
  }
  for (let k = 0; k < 2; k += 1) {
    if (sorte() < 0.5) continue
    const lado = Math.floor(sorte() * 4)
    const onde = entre(sorte, -0.3, 0.3)
    mordidas.push(lado < 2 ? [lado === 0 ? -0.5 : 0.5, onde, entre(sorte, 0.04, 0.08)] : [onde, lado === 2 ? -0.5 : 0.5, entre(sorte, 0.04, 0.08)])
  }
  return mordidas
}

/** O feitio de um buraco: só o contorno conta. */
const VAZIO: Feitio = { cor: [0, 0, 0], tom: 0, pende: [0, 0], rumo: 0, numero: 0, fio: 0, alcance: 1, funda: 0, estado: 'falta' }

/** O que sobrou da laje que falta: um ou dois cacos dela, pedrisco e torrões da terra de baixo. */
function entulho(v: Versao, [x, y]: Ponto, sorte: Sorte): Pedra[] {
  const grandes = 1 + Math.floor(sorte() * 2)
  const miudos = 4 + Math.floor(sorte() * 4)
  return Array.from({ length: grandes + miudos }, (_, k) => {
    const grande = k < grandes
    const longe = grande ? entre(sorte, 0.2, 0.3) : entre(sorte, 0.08, 0.42)
    const rumo = sorte() * Math.PI * 2
    return pedacoSolto(sorte, x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe, grande ? entre(sorte, 0.12, 0.2) : entre(sorte, 0.025, 0.065), { cor: !grande && sorte() < 0.45 ? TORRAO : escolher(sorte, v.tons), tom: entre(sorte, -0.3, 0), numero: v.semente + k * 7 })
  })
}

function assentar(v: Versao): Peca[] {
  const sorte = sorteador(v.semente)
  const escuras = salteadas(LUGARES, v.escuras, v.semente + 1)
  const riscadas = salteadas(LUGARES, v.riscadas, v.semente + 2)
  const dentes = salteadas(LUGARES, v.dentes, v.semente + 3)
  const faltam = abrirRombos(v.rombos, v.semente + 4)
  const fundas = salteadas(LUGARES, v.fundas, v.semente + 5)
  const pedras: Pedra[] = []
  const trincas: Peca[] = []
  LUGARES.forEach((lugar, i) => {
    const contorno = quadrado(v, lugar, sorte)
    if (faltam.has(i)) {
      pedras.push(talhar(contorno, () => 0, sorte, VAZIO), ...entulho(v, lugar, sorte))
      return
    }
    const denteEm = dentes.has(i) ? Math.floor(sorte() * 4) : -1
    const feitio: Feitio = {
      mordidas: v.roida ? mordidasDe(sorte) : [],
      cor: escolher(sorte, v.tons),
      tom: (escuras.has(i) ? -0.32 : 0) + (fundas.has(i) ? -0.2 : 0) + entre(sorte, -0.06, 0.06),
      pende: [entre(sorte, -v.pende, v.pende * 0.4), entre(sorte, -v.pende, v.pende * 0.4)],
      rumo: sorte() * Math.PI,
      numero: i + v.semente,
      fio: entre(sorte, 0.75, 1.05),
      alcance: entre(sorte, 0.75, 1.15),
      funda: fundas.has(i) ? 0.7 : 0,
      origem: lugar,
    }
    // Quem ficou na beira do rombo perdeu o apoio: parte sempre.
    const naBeira = EM_VOLTA.some((lado) => faltam.has(vizinha(i, lado)))
    const cacos = partir(contorno, Math.max(escolher(sorte, v.cortes), naBeira ? Math.floor(sorte() * 3) : 0), sorte)
    for (const caco of cacos) {
      const pedra = talhar(caco, (k) => (v.jeito.areia !== undefined ? 0 : k === denteEm ? entre(sorte, 0.07, 0.12) : sorte() < 0.5 ? entre(sorte, 0.012, 0.03) : 0), sorte, cacos.length === 1 ? feitio : { ...feitio, tom: feitio.tom + entre(sorte, -0.07, 0.07) })
      pedras.push(pedra)
      if (riscadas.has(i) && pedra.meia > 0.16) trincas.push(trincar(pedra, v.jeito, sorte, entre(sorte, 0.45, 0.85)))
    }
  })
  return [...pedras.map((p) => pintarPedra(p, v.jeito)), ...trincas]
}

const lajes = (v: Versao): CorDoChao => chaoDePedra({ leito: v.leito, pecas: () => assentar(v) })

const JEITO: Jeito = {
  clara: rgb('#b2bdc2'),
  escura: rgb('#3a424e'),
  canto: 0.045,
  chanfro: 0.045,
  altura: 0.085,
  treme: 0.03,
  roido: 0.018,
  pincel: 0.24,
  planos: 0.2,
  aspero: 0.05,
}

const LIMPA: Versao = {
  semente: 8601,
  tons: ['#6a7480', '#67727c', '#6d7783', '#6b7480', '#697680'].map(rgb),
  jeito: JEITO,
  leito: { funda: rgb('#474d56'), clara: rgb('#5a6068'), sombra: rgb('#262c36'), aspero: 0.1, vento: 0 },
  recuo: [0.019, 0.029],
  torta: 0,
  solta: 0,
  pende: 0.16,
  escuras: 6,
  riscadas: 8,
  dentes: 6,
  fundas: 0,
  rombos: [],
  cortes: [0],
  roida: false,
  // Vida curta: as quatro dividem a mesma sala, e o tom largo de uma não pode fugir do da vizinha.
  vida: { tom: [1.5, 1, -1.5], luz: 0.012, moita: [-4, -4, -3], broto: [4, 4, 3], meio: rgb('#656f79'), ralo: 1 },
}
const GASTA: Versao = { ...LIMPA, semente: 8611, roida: true, riscadas: 14, dentes: 0, recuo: [0.022, 0.036], jeito: { ...JEITO, roido: 0.036, canto: 0.07, polido: 0.32 } }
const TRINCADA: Versao = { ...LIMPA, semente: 8622, cortes: [0, 1, 1, 1, 2, 2, 3], riscadas: 22, dentes: 10, jeito: { ...JEITO, treme: 0.045, racha: 0.09 }, vida: { ...LIMPA.vida, meio: rgb('#636d78') } }
const FALHADA: Versao = {
  ...LIMPA,
  semente: 8663,
  torta: 0.065,
  solta: 0.02,
  pende: 0.38,
  cortes: [0, 0, 0, 0, 1, 2],
  rombos: [3, 2, 1, 1, 1, 1],
  fundas: 5,
  recuo: [0.03, 0.048],
  jeito: { ...JEITO, altura: 0.11, treme: 0.04, roido: 0.022, racha: 0.08 },
  leito: { ...LIMPA.leito, aspero: 0.14, buraco: { funda: rgb('#4b4540'), clara: rgb('#6b6157'), sombra: rgb('#2c2b2e') } },
  vida: { ...LIMPA.vida, meio: rgb('#5f676f') },
}
const COM_AREIA: Versao = {
  ...LIMPA,
  semente: 8641,
  tons: ['#a98a68', '#a58665', '#ad8e6d', '#a88b6c', '#a28463'].map(rgb),
  jeito: { ...JEITO, clara: rgb('#d3bb95'), escura: rgb('#6e553f'), altura: 0.02, areia: { lingua: 0.17, quina: 0.045, cor: rgb('#d3bd8c') } },
  leito: { funda: rgb('#cbb382'), clara: rgb('#d9c494'), sombra: rgb('#7d6344'), aspero: 0.07, vento: 0.09 },
  recuo: [0.03, 0.044],
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-6, -6, -5], broto: [4, 4, 3], meio: rgb('#b39772'), ralo: 1 },
}

const forma = (id: string, nome: string, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('laje-de-quina-clara', 'Laje de uma casa', id, nome, lajes(v), v.vida)

export const textura = forma('laje-de-quina-clara', 'Limpa', LIMPA)
export const gasta = forma('laje-de-quina-clara-gasta', 'Gasta', GASTA)
export const trincada = forma('laje-de-quina-clara-trincada', 'Trincada', TRINCADA)
export const falhada = forma('laje-de-quina-clara-falhada', 'Falhada', FALHADA)
export const comAreia = forma('laje-de-quina-clara-com-areia', 'Com areia', COM_AREIA)
