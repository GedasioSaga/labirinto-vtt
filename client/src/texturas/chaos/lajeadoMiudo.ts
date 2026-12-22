/**
 * LAJEADO MIÚDO (22/12/2026): cacos de pedra de 0,15 a 0,6 casa, encaixados um no outro sem fileira nenhuma: a rua de sol
 * (creme), o salão (tabaco), a sala fria (ardósia) e a rua velha, com pedra faltando. O lajeado que o programa já tinha só
 * existe em ardósia, com pedra do dobro do tamanho.
 *
 * COMO LÊ A 25% DE ZOOM: um chão quente e miúdo, salpicado de pedra um tom mais clara ou mais escura; nenhuma linha
 * atravessa a sala.
 *
 * O CORTE EM DUAS VEZES. Só o corte pela distância das sementes (cada ponto é da pedra mais perto) dá três juntas em Y em
 * todo encontro, e o chão lê como lama rachada ou couro. Aqui ele corta só as pedras grandes; depois o pedreiro parte cada
 * uma ao meio, e o corte novo bate no meio do lado da vizinha: são os encontros em T que dizem "pedra encaixada".
 */
import { rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { CASAS, chaoDePedra, cheio, cortar, entre, escolher, formaDaPeca, meioDe, pedacoSolto, pintarPedra, salteadas, talhar, trincar, volta, type Canto, type CorDoChao, type Feitio, type Jeito, type Leito, type Peca, type Pedra, type Ponto, type Sorte } from './_lajesDeInterior'

interface Versao {
  readonly semente: number
  readonly tons: readonly Rgb[]
  readonly jeito: Jeito
  readonly leito: Leito
  /** Quanto cada lado recua: a junta tem a soma de dois. */
  readonly recuo: readonly [number, number]
  /** De cada cem pedras, quantas afundaram, quantas são um tom mais escuras e quantas têm trinca. */
  readonly fundas: number
  readonly escuras: number
  readonly riscadas: number
  /** Em quantos lugares do ladrilho falta pedra, e quantas pedras saíram de cada um. */
  readonly buracos: number
  readonly saem: readonly [number, number]
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

/** Quantas sementes de pedra grande e a folga entre elas, da mais larga para a mais estreita, em casas. */
const GRANDES = 250
const FOLGA = { larga: 0.62, estreita: 0.36 } as const
/** Até onde uma semente procura vizinha para cortar, em casas. */
const ALCANCE = 1.5

/** As sementes das pedras grandes: primeiro as folgadas, depois as que cabem no meio. O raio dela puxa a junta para longe. */
function semear(sorte: Sorte): (readonly [x: number, y: number, raio: number])[] {
  const sementes: (readonly [number, number, number])[] = []
  /** Nenhuma semente mais perto que a folga. Passa de um milhão de contas: por isso o laço seco, sem `volta`. */
  const livre = (x: number, y: number, folga: number): boolean => {
    for (let i = 0; i < sementes.length; i += 1) {
      const dx = Math.abs(sementes[i][0] - x)
      const dy = Math.abs(sementes[i][1] - y)
      const ex = dx > CASAS / 2 ? CASAS - dx : dx
      const ey = dy > CASAS / 2 ? CASAS - dy : dy
      if (ex * ex + ey * ey < folga * folga) return false
    }
    return true
  }
  for (let vez = 0; sementes.length < GRANDES && vez < GRANDES * 24; vez += 1) {
    const folga = FOLGA.larga + (FOLGA.estreita - FOLGA.larga) * Math.min(1, vez / (GRANDES * 8))
    const [x, y] = [sorte() * CASAS, sorte() * CASAS]
    if (livre(x, y, folga)) sementes.push([x, y, folga * entre(sorte, 0.3, 0.62)])
  }
  return sementes
}

/** O contorno de cada pedra grande: um quadrado folgado, cortado pela junta com cada vizinha. */
function pedrasGrandes(v: Versao, sorte: Sorte): (readonly Canto[])[] {
  const sementes = semear(sorte)
  return sementes.map(([x, y, raio]) => {
    let contorno: Canto[] = [[x - 1, y - 1, 0, 1], [x + 1, y - 1, 0, 1], [x + 1, y + 1, 0, 1], [x - 1, y + 1, 0, 1]]
    for (const [vx, vy, vr] of sementes) {
      const dx = volta(vx - x)
      const dy = volta(vy - y)
      const longe = Math.sqrt(dx * dx + dy * dy)
      if (longe === 0 || longe > ALCANCE) continue
      const [nx, ny] = [dx / longe, dy / longe]
      contorno = cortar(contorno, nx, ny, nx * x + ny * y + (longe * longe + raio * raio - vr * vr) / (2 * longe), entre(sorte, v.recuo[0], v.recuo[1]))
    }
    return contorno
  })
}

/** Parte a pedra até ela caber no tamanho sorteado: de seis cortes, fica o que não deixa lasca. */
function lavrar(v: Versao, contorno: readonly Canto[], lado: number, sorte: Sorte): (readonly Canto[])[] {
  const { x, y, area } = meioDe(contorno)
  if (area < lado * lado * 1.45) return [contorno]
  let melhor: readonly [readonly Canto[], readonly Canto[]] | null = null
  let nota = 0.58
  for (let vez = 0; vez < 6; vez += 1) {
    const rumo = sorte() * Math.PI
    const [nx, ny] = [Math.cos(rumo), Math.sin(rumo)]
    const longe = nx * (x + entre(sorte, -0.06, 0.06)) + ny * (y + entre(sorte, -0.06, 0.06))
    const [aqui, ali] = [cortar(contorno, nx, ny, longe, entre(sorte, v.recuo[0], v.recuo[1])), cortar(contorno, -nx, -ny, -longe, entre(sorte, v.recuo[0], v.recuo[1]))]
    if (aqui.length < 3 || ali.length < 3) continue
    const n = Math.min(cheio(aqui), cheio(ali)) - (aqui.length < 4 || ali.length < 4 ? 0.12 : 0)
    if (n <= nota) continue
    nota = n
    melhor = [aqui, ali]
  }
  if (melhor === null) return [contorno]
  return melhor.flatMap((parte) => lavrar(v, parte, lado * entre(sorte, 0.85, 1.2), sorte))
}

/** O feitio de um buraco: só o contorno conta. */
const VAZIO: Feitio = { cor: [0, 0, 0], tom: 0, pende: [0, 0], rumo: 0, numero: 0, fio: 0, alcance: 1, funda: 0, estado: 'falta' }

/** O tamanho de uma pedra, em casas: a maioria perto de um terço, uma ou outra grande, uma ou outra miúda. */
function tamanho(sorte: Sorte): number {
  const t = sorte()
  return t < 0.22 ? entre(sorte, 0.46, 0.6) : t < 0.91 ? entre(sorte, 0.3, 0.4) : entre(sorte, 0.2, 0.26)
}

/** Nos buracos: as pedras mais perto de cada lugar saem, e ficam pedrisco e um caco. */
function tirar(v: Versao, meios: readonly Ponto[], sorte: Sorte): ReadonlySet<number> {
  const saiu = new Set<number>()
  for (const centro of salteadas(meios, v.buracos, v.semente + 9)) {
    const perto = (i: number): number => Math.hypot(volta(meios[i][0] - meios[centro][0]), (volta(meios[i][1] - meios[centro][1])) * 1.3)
    const fila = meios.map((_, i) => i).sort((a, b) => perto(a) - perto(b))
    for (const i of fila.slice(0, Math.round(entre(sorte, v.saem[0], v.saem[1])))) saiu.add(i)
  }
  return saiu
}

function assentar(v: Versao): Peca[] {
  const sorte = sorteador(v.semente)
  const contornos = pedrasGrandes(v, sorte).flatMap((c) => lavrar(v, c, tamanho(sorte), sorte))
  const meios = contornos.map((c): Ponto => {
    const m = meioDe(c)
    return [m.x, m.y]
  })
  const tantas = (porCento: number): number => Math.round((contornos.length * porCento) / 100)
  const saiu = tirar(v, meios, sorte)
  const fundas = salteadas(meios, tantas(v.fundas), v.semente + 1)
  const escuras = salteadas(meios, tantas(v.escuras), v.semente + 2)
  const riscadas = salteadas(meios, tantas(v.riscadas), v.semente + 3)
  const pedras: Pedra[] = []
  const trincas: Peca[] = []
  contornos.forEach((contorno, i) => {
    if (saiu.has(i)) {
      const [x, y] = meios[i]
      pedras.push(talhar(contorno, () => 0, sorte, VAZIO))
      for (let k = 0; k < 2; k += 1) pedras.push(pedacoSolto(sorte, x + entre(sorte, -0.14, 0.14), y + entre(sorte, -0.14, 0.14), entre(sorte, 0.025, k === 0 ? 0.09 : 0.045), { cor: escolher(sorte, v.tons), tom: entre(sorte, -0.3, 0), numero: i * 5 + k }))
      return
    }
    const funda = fundas.has(i) ? 0.55 : 0
    const pedra = talhar(contorno, () => (sorte() < 0.2 ? entre(sorte, 0.015, 0.035) : 0), sorte, {
      cor: escolher(sorte, v.tons),
      tom: entre(sorte, -0.13, 0.13) - (funda > 0 ? 0.22 : escuras.has(i) ? 0.24 : 0),
      pende: [entre(sorte, -0.6, 0.2), entre(sorte, -0.6, 0.2)],
      rumo: sorte() * Math.PI,
      numero: i + v.semente,
      fio: entre(sorte, 0.45, 0.85),
      alcance: entre(sorte, 0.2, 0.42),
      funda,
    })
    pedras.push(pedra)
    if (riscadas.has(i) && pedra.meia > 0.1) trincas.push(trincar(pedra, v.jeito, sorte, entre(sorte, 0.5, 0.95), 0.0075))
  })
  return [...pedras.map((p) => pintarPedra(p, v.jeito)), ...trincas]
}

const lajeado = (v: Versao): CorDoChao => chaoDePedra({ leito: v.leito, pecas: () => assentar(v) })

const CREME: Versao = {
  semente: 8701,
  tons: ['#c8bb9c', '#bfb08e', '#d0c6aa', '#b9a988', '#cabb98'].map(rgb),
  jeito: { clara: rgb('#ddd2b6'), escura: rgb('#a39277'), canto: 0.03, chanfro: 0.035, altura: 0.04, treme: 0.03, roido: 0.01, pincel: 0.24, planos: 0.18, aspero: 0.04 },
  leito: { funda: rgb('#a39275'), clara: rgb('#b2a183'), sombra: rgb('#9c8b6c'), aspero: 0.07, vento: 0 },
  recuo: [0.01, 0.016],
  fundas: 5,
  escuras: 7,
  riscadas: 5,
  buracos: 0,
  saem: [0, 0],
  vida: { tom: [5, 3, -4], luz: 0.02, moita: [-6, -6, -6], broto: [4, 4, 3], meio: rgb('#bfb091'), ralo: 1 },
}
const TABACO: Versao = {
  ...CREME,
  semente: 8711,
  tons: ['#8a6b4a', '#806245', '#947453', '#7a5d43', '#8c6c4f'].map(rgb),
  jeito: { ...CREME.jeito, clara: rgb('#a68761'), escura: rgb('#5f4732') },
  leito: { funda: rgb('#5f4937'), clara: rgb('#6d5541'), sombra: rgb('#543f2e'), aspero: 0.07, vento: 0 },
  riscadas: 3,
  vida: { ...CREME.vida, meio: rgb('#7e6246') },
}
const ARDOSIA: Versao = {
  ...CREME,
  semente: 8721,
  tons: ['#6d7682', '#69727d', '#717a85', '#6b7380', '#6f7981'].map(rgb),
  jeito: { ...CREME.jeito, clara: rgb('#8f9aa4'), escura: rgb('#4f5763') },
  leito: { funda: rgb('#545c66'), clara: rgb('#616973'), sombra: rgb('#454d58'), aspero: 0.08, vento: 0 },
  fundas: 3,
  escuras: 5,
  riscadas: 3,
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-5, -5, -4], broto: [5, 5, 4], meio: rgb('#68717c'), ralo: 1 },
}
const FALHADO: Versao = {
  ...CREME,
  semente: 8731,
  jeito: { ...CREME.jeito, altura: 0.05 },
  leito: { ...CREME.leito, sombra: rgb('#a49374'), buraco: { funda: rgb('#87714f'), clara: rgb('#a28c67'), sombra: rgb('#735f47') } },
  fundas: 4,
  riscadas: 6,
  buracos: 12,
  saem: [2, 6],
  vida: { ...CREME.vida, meio: rgb('#bcad8d') },
}

const forma = (id: string, nome: string, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('lajeado-miudo', 'Lajeado miúdo', id, nome, lajeado(v), v.vida)

export const textura = forma('lajeado-miudo', 'Creme', CREME)
export const tabaco = forma('lajeado-miudo-tabaco', 'Tabaco', TABACO)
export const ardosia = forma('lajeado-miudo-ardosia', 'Ardósia', ARDOSIA)
export const falhado = forma('lajeado-miudo-falhado', 'Com pedra faltando', FALHADO)
