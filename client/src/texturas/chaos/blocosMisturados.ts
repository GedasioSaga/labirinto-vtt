/**
 * BLOCOS DE TAMANHOS MISTURADOS (22/12/2026): quadrados e retângulos de três tamanhos, em pé e deitados, encaixados como
 * cata-vento: sala, cozinha e banheiro, tumba. O piso de masmorra que o programa já tinha usa laje maior e junta grossa.
 *
 * COMO LÊ A 25% DE ZOOM: um chão de pedra cortada, arrumado mas sem fileira: o olho não acha linha que atravesse a sala.
 *
 * O ENCAIXE mora em `_plantasDosBlocos.ts`: sorteio solto deixa a junta reta comprida e a cruz de quatro peças, e são elas
 * que entregam a repetição do ladrilho.
 */
import { rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { PLANTA_DA_JUNTA_MORDIDA, PLANTA_DA_NOITE, PLANTA_DA_SALA, PLANTA_DO_MIUDO } from './_plantasDosBlocos'
import { CASAS, chaoDePedra, entre, escolher, formaDaPeca, pintarPedra, salteadas, talhar, trincar, type Canto, type CorDoChao, type Feitio, type Jeito, type Leito, type Mordida, type Peca, type Pedra, type Ponto, type Sorte } from './_lajesDeInterior'

interface Versao {
  readonly semente: number
  /** Onde cai cada bloco (`_plantasDosBlocos.ts`). */
  readonly planta: string
  readonly tons: readonly Rgb[]
  readonly jeito: Jeito
  readonly leito: Leito
  /** Quanto cada lado recua: a junta tem a soma de dois. */
  readonly recuo: readonly [number, number]
  /** De cada cem blocos, quantos têm trinca. */
  readonly riscados: number
  /** Quantas mordidas a beira de um bloco leva por casa de comprimento. */
  readonly mordidas: number
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

/** Os tamanhos, em quadradinhos da malha, na ordem dos algarismos da planta. */
const TAMANHOS: readonly (readonly [w: number, h: number])[] = [[4, 4], [4, 2], [2, 4], [2, 2], [2, 1], [1, 2], [1, 1]]

/** Os blocos de uma planta: o canto de cima à esquerda e o tamanho, em casas. */
function lerPlanta(planta: string): (readonly [x: number, y: number, w: number, h: number])[] {
  const fileiras = planta.trim().split('\n')
  const casa = CASAS / fileiras.length
  return fileiras.flatMap((fileira, y) =>
    [...fileira].flatMap((letra, x) => {
      if (letra === '.') return []
      const [w, h] = TAMANHOS[Number(letra)]
      return [[x * casa, y * casa, w * casa, h * casa] as const]
    }),
  )
}

/** As mordidas da beira: meia-lua de fundo raso, de tamanhos diferentes, e uma mais funda numa quina de vez em quando. */
function mordidasDe(v: Versao, w: number, h: number, sorte: Sorte): Mordida[] {
  const mordidas: Mordida[] = []
  for (const [comprimento, longe, emPe] of [[w, h / 2, false], [w, -h / 2, false], [h, w / 2, true], [h, -w / 2, true]] as const) {
    const quantas = Math.round(comprimento * v.mordidas * entre(sorte, 0.6, 1.4))
    for (let k = 0; k < quantas; k += 1) {
      const raio = entre(sorte, 0.03, 0.075) * (sorte() < 0.2 ? 1.5 : 1)
      const anda = ((k + entre(sorte, 0.15, 0.85)) / quantas - 0.5) * comprimento
      // O meio da mordida fica do lado de fora: só uma fatia rasa do círculo entra na pedra.
      const fora = longe + Math.sign(longe) * raio * entre(sorte, 0.1, 0.5)
      mordidas.push(emPe ? [fora, anda, raio] : [anda, fora, raio])
    }
  }
  return mordidas
}

function assentar(v: Versao): Peca[] {
  const sorte = sorteador(v.semente + 1)
  const blocos = lerPlanta(v.planta)
  const meios = blocos.map(([x, y, w, h]): Ponto => [x + w / 2, y + h / 2])
  const escuros = salteadas(meios, Math.round(blocos.length / 8), v.semente + 2)
  const riscados = salteadas(meios, Math.round((blocos.length * v.riscados) / 100), v.semente + 3)
  const pedras: Pedra[] = []
  const trincas: Peca[] = []
  blocos.forEach(([, , w, h], i) => {
    const [x, y] = meios[i]
    const contorno = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([cx, cy]): Canto => [x + (cx * w) / 2 + entre(sorte, -0.005, 0.005), y + (cy * h) / 2 + entre(sorte, -0.005, 0.005), entre(sorte, v.recuo[0], v.recuo[1]), 1])
    const feitio: Feitio = {
      mordidas: v.mordidas > 0 ? mordidasDe(v, w, h, sorte) : [],
      cor: escolher(sorte, v.tons),
      tom: entre(sorte, -0.1, 0.1) - (escuros.has(i) ? 0.3 : 0),
      pende: [entre(sorte, -0.3, 0.1), entre(sorte, -0.3, 0.1)],
      rumo: (sorte() < 0.5 ? 0 : Math.PI / 2) + entre(sorte, -0.5, 0.5),
      numero: i + v.semente,
      fio: entre(sorte, 0.5, 0.85),
      alcance: Math.min(w, h) * entre(sorte, 0.8, 1.3),
      funda: 0,
    }
    const pedra = talhar(contorno, () => (sorte() < 0.4 ? entre(sorte, 0.012, 0.03) : 0), sorte, feitio)
    pedras.push(pedra)
    if (riscados.has(i) && pedra.meia > 0.1) trincas.push(trincar(pedra, v.jeito, sorte, entre(sorte, 0.45, 0.9), 0.008))
  })
  return [...pedras.map((p) => pintarPedra(p, v.jeito)), ...trincas]
}

const blocos = (v: Versao): CorDoChao => chaoDePedra({ leito: v.leito, pecas: () => assentar(v) })

const SALA: Versao = {
  semente: 8801,
  planta: PLANTA_DA_SALA,
  tons: ['#b08a68', '#aa8462', '#b6906e', '#a68062', '#b28d6f'].map(rgb),
  jeito: { clara: rgb('#d9bd98'), escura: rgb('#6d4f38'), canto: 0.035, chanfro: 0.04, altura: 0.05, treme: 0.022, roido: 0.014, pincel: 0.24, planos: 0.18, aspero: 0.05 },
  leito: { funda: rgb('#6d5542'), clara: rgb('#806650'), sombra: rgb('#604938'), aspero: 0.1, vento: 0 },
  recuo: [0.013, 0.02],
  riscados: 5,
  mordidas: 0,
  vida: { tom: [5, 2, -4], luz: 0.02, moita: [-6, -6, -5], broto: [4, 4, 3], meio: rgb('#a27f61'), ralo: 1 },
}
const MIUDO: Versao = {
  ...SALA,
  semente: 8811,
  planta: PLANTA_DO_MIUDO,
  tons: ['#8d8a98', '#888594', '#93909d', '#85838f', '#908c97'].map(rgb),
  jeito: { ...SALA.jeito, clara: rgb('#b4b2bd'), escura: rgb('#605d6d'), canto: 0.03, altura: 0.042, treme: 0.018 },
  leito: { funda: rgb('#696773'), clara: rgb('#777580'), sombra: rgb('#5b5966'), aspero: 0.08, vento: 0 },
  recuo: [0.011, 0.016],
  riscados: 3,
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-5, -5, -4], broto: [5, 5, 4], meio: rgb('#84828f'), ralo: 1 },
}
const MORDIDO: Versao = {
  ...SALA,
  semente: 8821,
  planta: PLANTA_DA_JUNTA_MORDIDA,
  tons: ['#8a6050', '#845b4c', '#916656', '#7f594c', '#8c6452'].map(rgb),
  jeito: { ...SALA.jeito, clara: rgb('#c49a80'), escura: rgb('#4c342d'), altura: 0.062, roido: 0.03 },
  leito: { funda: rgb('#4a372f'), clara: rgb('#5e483c'), sombra: rgb('#372721'), aspero: 0.14, vento: 0 },
  recuo: [0.017, 0.028],
  riscados: 12,
  mordidas: 2.8,
  vida: { tom: [5, 2, -4], luz: 0.02, moita: [-6, -5, -5], broto: [4, 4, 3], meio: rgb('#7a5749'), ralo: 1 },
}
const NOITE: Versao = {
  ...SALA,
  semente: 8831,
  planta: PLANTA_DA_NOITE,
  tons: ['#4a5570', '#46516b', '#4f5a75', '#444f67', '#4d586f'].map(rgb),
  jeito: { ...SALA.jeito, clara: rgb('#8b98b2'), escura: rgb('#272e40') },
  leito: { funda: rgb('#2f374a'), clara: rgb('#3a4356'), sombra: rgb('#1e2433'), aspero: 0.08, vento: 0 },
  riscados: 4,
  vida: { tom: [4, 2, -3], luz: 0.02, moita: [-4, -4, -3], broto: [4, 4, 4], meio: rgb('#455067'), ralo: 1 },
}

const forma = (id: string, nome: string, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('blocos-misturados', 'Blocos de tamanhos misturados', id, nome, blocos(v), v.vida)

export const textura = forma('blocos-misturados', 'De sala', SALA)
export const miudo = forma('blocos-misturados-miudo', 'Miúdo', MIUDO)
export const mordido = forma('blocos-misturados-mordido', 'Junta mordida', MORDIDO)
export const noite = forma('blocos-misturados-noite', 'Azul-noite', NOITE)
