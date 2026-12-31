/**
 * A PLANTA DE UM LUGAR PRONTO e a obra que a monta: tudo em casas, a partir do canto de cima e da esquerda, com a entrada ao sul. Quem
 * vira a planta, escolhe onde ela cai e cria as peças do mapa é `montar.ts`. Pura: a mesma semente faz sempre a mesma planta.
 */
import { buildCorridorShape, buildFormaLivre } from '../../lib/floorTool'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import type { FloorShape, MaterialDaParede, Prop, TipoMobilia } from '../../types/map'
import type { TipoDoTrilho } from '../../types/mapa/ferrovia'
import type { FazerDaGente } from '../../types/mapa/genteDeFundo'
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Vagao } from '../../types/mapa/trens'
import { cantosDoRetangulo, distanciaAoTrecho, retangulosSeTocam, type Cantos, type Ponto } from '../cidade/contas'
import { sorteioDaSemente } from '../interior/arranjo'

export type TetoDoLugar = 'lona' | 'telhas' | 'cupula'

export interface ChaoDaPlanta {
  readonly forma: FloorShape
  readonly material: string
  readonly borda: number
  /** Pintado por cima do chão das salas: a grelha, a poça de óleo e o tapete de chapa que ficam dentro delas. */
  readonly dentro?: true
}

export interface SalaDaPlanta {
  readonly pontos: readonly Ponto[]
  readonly redonda: boolean
  readonly teto: TetoDoLugar
  readonly parede: MaterialDaParede
  readonly espessura: number
  readonly chao: string
  /** A sala que leva o nome do lugar. */
  readonly principal?: true
  /** As arestas que já são da sala do lado: não levam outra parede. */
  readonly semParede?: readonly number[]
  /** O telhado inteiro, com a forma e as opções dele: ganha de `teto`. */
  readonly vestir?: TelhadoPronto
  /** A sala que perdeu o teto. */
  readonly semTeto?: true
  /** A faixa das paredes leva a cor do lugar. */
  readonly pintada?: true
}

export interface MuroDaPlanta {
  readonly de: Ponto
  readonly ate: Ponto
  readonly material: MaterialDaParede
  readonly espessura: number
  /** Baixo, de grade ou de vidro: barra o passo e deixa ver do outro lado (a mureta do mirante, o cercado do bicho). */
  readonly vazado?: true
  readonly pintado?: true
}

export interface AguaDaPlanta {
  readonly pontos: readonly Ponto[]
  readonly tipo: 'lago' | 'mar'
  /** Entra-se nela andando. Ausente = barra a ficha. */
  readonly passa?: true
  /** `#rrggbb`. Ausente = o turquesa dos lagos. */
  readonly cor?: string
}

export interface PortaDaPlanta {
  readonly em: Ponto
  readonly vao: number
  readonly tipo: 'normal' | 'double' | 'gate'
}

export interface ObjetoDaPlanta {
  readonly tipo: TipoMobilia
  readonly em: Ponto
  readonly giro: number
  readonly versao?: string
  /** Quantas vezes o tamanho de fábrica. */
  readonly vezes: number
  /** O letreiro dele mostra o nome do lugar. */
  readonly placa?: true
  /** O pano leva a cor que faz par com a do lugar: numa rua de barracas, nem toda lona é igual. */
  readonly outraCor?: true
  /** O que a peça já traz mudado: o som, o texto, os efeitos ligados ou não, o sorteio da corrida. */
  readonly mais?: Pick<Prop, 'som' | 'luminoso' | 'efeitos' | 'corrida'>
}

export interface ArvoreDaPlanta {
  readonly tipo: string
  readonly em: Ponto
  readonly casas: number
}

export interface GenteDaPlanta {
  /** As casas pintadas, em coluna e linha da planta; ou a sala (índice). */
  readonly onde: { readonly casas: readonly Ponto[] } | { readonly sala: number }
  /** Quanto da gente do lugar fica aqui (0 a 1), ou o número certo de quem trabalha. */
  readonly parte?: number
  readonly quantos?: number
  readonly fazer: FazerDaGente
  readonly senta?: true
  readonly nome: string
}

/** Outro andar da mesma planta, sobre a mesma pegada: `desnivel` 1 é o de cima, -1 o subterrâneo. */
export interface AndarDaPlanta extends Pick<PlantaDoLugar, 'chaos' | 'salas' | 'muros' | 'portas' | 'objetos' | 'gente' | 'visitas'> {
  readonly desnivel: number
}

/** A escada que troca a ficha de andar no mesmo ponto. `de` é a boca. */
export interface EscadaDaPlanta {
  readonly de: Ponto
  readonly ate: Ponto
  readonly largura: number
  /** O andar em que ela está e o outro a que leva, em desníveis. */
  readonly noAndar: number
  readonly leva: number
}

export interface ElevadorDaPlanta {
  /** O meio dele. */
  readonly em: Ponto
  readonly largura: number
  readonly altura: number
  readonly paradas: readonly number[]
}

export interface TrilhoDaPlanta {
  readonly pontos: readonly Ponto[]
  readonly tipo: TipoDoTrilho
}

export interface TremDaPlanta {
  /** Em que linha da lista `trilhos`, e perto de que ponto. */
  readonly trilho: number
  readonly em: Ponto
  readonly vagoes: readonly Omit<Vagao, 'id'>[]
  readonly sozinho?: true
}

export interface PlantaDoLugar {
  readonly largura: number
  readonly altura: number
  readonly chaos: readonly ChaoDaPlanta[]
  readonly salas: readonly SalaDaPlanta[]
  readonly muros: readonly MuroDaPlanta[]
  readonly portas: readonly PortaDaPlanta[]
  readonly objetos: readonly ObjetoDaPlanta[]
  readonly arvores: readonly ArvoreDaPlanta[]
  readonly aguas: readonly AguaDaPlanta[]
  readonly gente: readonly GenteDaPlanta[]
  /** Por onde se entra. */
  readonly entrada: Ponto
  /** Aonde uma ficha tem de conseguir chegar. */
  readonly visitas: readonly Ponto[]
  readonly andares?: readonly AndarDaPlanta[]
  readonly escadas?: readonly EscadaDaPlanta[]
  readonly elevadores?: readonly ElevadorDaPlanta[]
  readonly trilhos?: readonly TrilhoDaPlanta[]
  readonly trem?: TremDaPlanta
}

/** O que é redondo ocupa um círculo, e não a caixa. */
const REDONDOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['carrossel', 'coreto', 'fonteDancante', 'picadeiro', 'chafariz', 'mastroDeFitas', 'rodaDaFortuna', 'quiosqueDePalha'])

interface Ocupado {
  readonly em: Ponto
  readonly raio: number
  readonly redondo: boolean
  readonly cantos: Cantos
}

export interface JeitoDaPeca {
  readonly giro?: number
  readonly versao?: string
  readonly vezes?: number
  readonly placa?: true
  readonly outraCor?: true
  readonly mais?: ObjetoDaPlanta['mais']
  /** Quanto de vão deixar em volta. Ausente = 0,3 casa. */
  readonly folga?: number
  readonly mais?: ObjetoDaPlanta['mais']
}

/** Os cantos de uma caixa girada em graus. */
const cantosEmGraus = ([x, y]: Ponto, largura: number, altura: number, graus: number): Cantos => cantosDoRetangulo(x, y, (graus * Math.PI) / 180, largura, altura)

const doisDecimais = (v: number): number => Math.round(v * 100) / 100
const CONTORNO = 72

/** O canto do terreno: o do passeio é bem redondo. Número maior = canto mais reto. */
const CANTO_DO_PASSEIO = 3.4

/** A obra de uma planta: anota o que entra, sabe o que está livre e sorteia pela semente. */
export function comecarObra(semente: number, largura: number, altura: number, canto = CANTO_DO_PASSEIO) {
  const sorte = sorteioDaSemente(semente)
  const chaos: ChaoDaPlanta[] = []
  /** O mato debaixo das moitas: entra logo acima do terreno, embaixo das alamedas. */
  const sombras: ChaoDaPlanta[] = []
  const salas: SalaDaPlanta[] = []
  const muros: MuroDaPlanta[] = []
  const portas: PortaDaPlanta[] = []
  const objetos: ObjetoDaPlanta[] = []
  const arvores: ArvoreDaPlanta[] = []
  const aguas: AguaDaPlanta[] = []
  const ocupados: Ocupado[] = []
  const caminhos: { readonly pontos: readonly Ponto[]; readonly meia: number }[] = []
  const [mx, my] = [largura / 2, altura / 2]

  const entre = (a: number, b: number): number => a + (b - a) * sorte()
  const escolhe = <T,>(lista: readonly T[]): T => lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))]
  const torto = (v: number, quanto = 0.35): number => v + entre(-quanto, quanto)

  /** De 0 (no meio) a 1 (na beira do terreno): o canto é arredondado. */
  const naBeira = (x: number, y: number): number => (Math.abs((x - mx) / mx) ** canto + Math.abs((y - my) / my) ** canto) ** (1 / canto)
  const dentro = (x: number, y: number, folga = 0): boolean => naBeira(mx + Math.sign(x - mx) * (Math.abs(x - mx) + folga), my + Math.sign(y - my) * (Math.abs(y - my) + folga)) <= 0.97

  const doCaminho = (x: number, y: number): number => {
    let menor = Number.POSITIVE_INFINITY
    for (const { pontos, meia } of caminhos) {
      if (pontos.length === 1) menor = Math.min(menor, Math.hypot(x - pontos[0][0], y - pontos[0][1]) - meia)
      for (let i = 1; i < pontos.length; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, pontos[i - 1][0], pontos[i - 1][1], pontos[i][0], pontos[i][1]) - meia)
    }
    return menor
  }

  const medida = (tipo: TipoMobilia, { versao, vezes = 1 }: JeitoDaPeca): readonly [number, number] => {
    const { width, height } = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
    return [width * vezes, height * vezes]
  }
  const ocupar = (tipo: TipoMobilia, em: Ponto, jeito: JeitoDaPeca): Ocupado => {
    const [w, h] = medida(tipo, jeito)
    const redondo = REDONDOS.has(tipo)
    return { em, redondo, raio: redondo ? Math.max(w, h) / 2 : Math.hypot(w, h) / 2, cantos: cantosEmGraus(em, w, h, jeito.giro ?? 0) }
  }
  const batem = (a: Ocupado, b: Ocupado, folga: number): boolean => {
    const longe = Math.hypot(a.em[0] - b.em[0], a.em[1] - b.em[1])
    if (longe >= a.raio + b.raio + folga) return false
    return (a.redondo && b.redondo) || retangulosSeTocam(a.cantos, b.cantos, folga)
  }
  /** O terreno está livre para esta peça: fora das outras e dos caminhos, dentro do contorno. */
  const cabe = (tipo: TipoMobilia, em: Ponto, jeito: JeitoDaPeca = {}): boolean => {
    const folga = jeito.folga ?? 0.3
    const nova = ocupar(tipo, em, jeito)
    if (nova.cantos.some(([x, y]) => !dentro(x, y, 0.2))) return false
    if (ocupados.some((o) => batem(nova, o, folga))) return false
    const [w, h] = medida(tipo, jeito)
    // O caminho passa longe da peça inteira: os cantos, os meios dos lados e o miolo.
    const [a, b, c, d] = nova.cantos
    const nos: Ponto[] = [em]
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) {
      const passos = Math.max(2, Math.ceil(Math.max(w, h)))
      for (let i = 0; i < passos; i += 1) nos.push([p[0] + ((q[0] - p[0]) * i) / passos, p[1] + ((q[1] - p[1]) * i) / passos])
    }
    return nos.every(([x, y]) => doCaminho(x, y) >= Math.min(folga, 0.25))
  }
  const peca = (tipo: TipoMobilia, em: Ponto, jeito: JeitoDaPeca = {}): void => {
    ocupados.push(ocupar(tipo, em, jeito))
    objetos.push({
      tipo, em: [doisDecimais(em[0]), doisDecimais(em[1])], giro: Math.round(jeito.giro ?? 0), vezes: jeito.vezes ?? 1,
      ...(jeito.versao === undefined ? {} : { versao: jeito.versao }), ...(jeito.placa === undefined ? {} : { placa: jeito.placa }),
      ...(jeito.outraCor === undefined ? {} : { outraCor: jeito.outraCor }), ...(jeito.mais === undefined ? {} : { mais: jeito.mais }),
    })
  }
  /** Põe a peça aqui ou no lugar livre mais perto, até `longe` casas; `null` = não coube. */
  const perto = (tipo: TipoMobilia, [x, y]: Ponto, jeito: JeitoDaPeca = {}, longe = 1.6): Ponto | null => {
    for (let r = 0; r <= longe; r += 0.4) {
      const volta = r === 0 ? 1 : Math.ceil((Math.PI * 2 * r) / 0.7)
      const comeco = sorte() * Math.PI * 2
      for (let i = 0; i < volta; i += 1) {
        const a = comeco + (i / volta) * Math.PI * 2
        const em: Ponto = [x + Math.cos(a) * r, y + Math.sin(a) * r]
        if (!cabe(tipo, em, jeito)) continue
        peca(tipo, em, jeito)
        return em
      }
    }
    return null
  }
  /** Reserva um círculo que não é peça: a copa de uma árvore, a água. */
  const reservar = (em: Ponto, raio: number): void => {
    ocupados.push({ em, raio, redondo: true, cantos: cantosEmGraus(em, raio * 2, raio * 2, 0) })
  }
  /** O mesmo para uma caixa: o prédio, o cercado, a arquibancada, o elevador, a escada. */
  const reservarCaixa = (em: Ponto, largura: number, altura: number, giro = 0): void => {
    ocupados.push({ em, raio: Math.hypot(largura, altura) / 2, redondo: false, cantos: cantosEmGraus(em, largura, altura, giro) })
  }
  /** Um muro de canto a canto, que fecha a volta. */
  const cercar = (pontos: readonly Ponto[], jeito: Omit<MuroDaPlanta, 'de' | 'ate'>): void => {
    for (let i = 0; i < pontos.length; i += 1) muros.push({ ...jeito, de: pontos[i], ate: pontos[(i + 1) % pontos.length] })
  }

  /** Uma alameda: o chão e a faixa em que nada barra. */
  const alameda = (meia: number, material: string, pontos: readonly Ponto[], borda = 0.5): void => {
    const forma = buildCorridorShape(pontos.map(([x, y]) => ({ x, y })), meia * 2)
    if (forma !== null) chaos.push({ forma, material, borda })
    caminhos.push({ pontos, meia })
  }
  /** Só o chão em volta de um caminho, mais largo do que ele: a terra pisada. Não segura terreno. */
  const pisado = (meia: number, material: string, pontos: readonly Ponto[], borda = 1): void => {
    const forma = buildCorridorShape(pontos.map(([x, y]) => ({ x, y })), meia * 2)
    if (forma !== null) chaos.push({ forma, material, borda })
  }
  const largo = (em: Ponto, raio: number, material: string, borda = 0.4): void => {
    chaos.push({ forma: { kind: 'ellipse', cx: em[0], cy: em[1], rx: raio, ry: raio }, material, borda })
    caminhos.push({ pontos: [em], meia: raio })
  }
  /** Só a faixa livre, sem chão próprio. */
  const passagem = (meia: number, pontos: readonly Ponto[]): void => void caminhos.push({ pontos, meia })

  /** O terreno: um contorno torto, com o canto da obra. */
  const terreno = (material: string, borda = 0.7): void => {
    const ondas = [entre(0, 6), entre(0, 6), entre(0, 6)]
    const pontos = Array.from({ length: CONTORNO }, (_, i) => {
      const a = (i / CONTORNO) * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const ate = 1 / (Math.abs(c) ** canto + Math.abs(s) ** canto) ** (1 / canto)
      const onda = 0.985 + 0.011 * Math.sin(a * 3 + ondas[0]) + 0.008 * Math.sin(a * 5 + ondas[1]) + 0.006 * Math.sin(a * 8 + ondas[2])
      return { x: mx + c * ate * mx * Math.min(1, onda), y: my + s * ate * my * Math.min(1, onda) }
    })
    const forma = buildFormaLivre(pontos)
    if (forma !== null) chaos.push({ forma, material, borda })
  }
  const canteiro = (pontos: readonly Ponto[], material: string, borda = 0.5, dentro = false): void => {
    const forma = buildFormaLivre(pontos.map(([x, y]) => ({ x, y })))
    if (forma !== null) chaos.push({ forma, material, borda, ...(dentro ? { dentro: true } : {}) })
  }

  const COPAS = ['copa-redonda', 'copa-redonda-oliva', 'copa-redonda-meia-luz'] as const
  const copas: { readonly em: Ponto; readonly raio: number }[] = []
  /** A copa sai do caminho e das peças, e pode encostar em outra copa; o tronco só barra no miolo. */
  const arvore = (em: Ponto, casas: number, tipo: string = escolhe(COPAS)): boolean => {
    const raio = casas / 2
    if (!dentro(em[0], em[1], raio * 0.12) || doCaminho(em[0], em[1]) < raio * 0.74) return false
    const nova: Ocupado = { em, raio: raio * 0.8, redondo: true, cantos: cantosEmGraus(em, raio * 1.5, raio * 1.5, 0) }
    if (ocupados.some((o) => batem(nova, o, 0.05)) || copas.some((c) => Math.hypot(c.em[0] - em[0], c.em[1] - em[1]) < (c.raio + raio) * 0.66)) return false
    copas.push({ em, raio })
    arvores.push({ tipo, em: [doisDecimais(em[0]), doisDecimais(em[1])], casas: doisDecimais(casas) })
    return true
  }
  /** Uma moita: uma copa grande e as menores encostadas nela, em desordem. */
  const moita = ([x, y]: Ponto, quantas: number, maior = 3.4): boolean => {
    if (!arvore([x, y], entre(maior * 0.85, maior * 1.12))) return false
    const comeco = sorte() * Math.PI * 2
    for (let i = 1; i < quantas; i += 1) {
      const a = comeco + (i / quantas) * Math.PI * 2 + entre(-0.5, 0.5)
      const r = maior * entre(0.62, 0.84)
      if (!arvore([x + Math.cos(a) * r, y + Math.sin(a) * r], entre(maior * 0.5, maior * 0.8))) arvore([x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9], maior * 0.42)
    }
    const raio = maior * entre(0.6, 0.78)
    const forma = buildFormaLivre(Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2
      const r = raio * (1 + 0.12 * Math.sin(a * 2 + comeco) + 0.08 * Math.sin(a * 3 + comeco * 2))
      const p = { x: x + Math.cos(a) * r * 1.2, y: y + Math.sin(a) * r }
      const fora = naBeira(p.x, p.y) / 0.95
      return fora > 1 ? { x: mx + (p.x - mx) / fora, y: my + (p.y - my) / fora } : p
    }))
    if (forma !== null) sombras.push({ forma, material: 'grama-escura', borda: 0.9 })
    return true
  }
  /** As moitas da beira do terreno: em grupos de 2 a 4, com vãos de tamanhos diferentes entre eles. */
  const beiraDeArvores = (quantas: number, maior = 3.4): void => {
    let a = sorte() * Math.PI * 2
    for (let i = 0; i < quantas; i += 1) {
      a += ((Math.PI * 2) / quantas) * entre(0.6, 1.4)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const ate = 1 / (Math.abs(c) ** canto + Math.abs(s) ** canto) ** (1 / canto)
      // A que não cabe na beira tenta mais para dentro.
      for (const fundo of [entre(0.88, 0.94), entre(0.8, 0.86), entre(0.68, 0.76)]) if (moita([mx + c * ate * fundo * mx, my + s * ate * fundo * my], 2 + Math.floor(sorte() * 3), maior)) break
    }
  }
  /** Moitas soltas onde houver um vão, longe umas das outras. */
  const moitasSoltas = (quantas: number, maior = 3): void => {
    for (let i = 0, feitas = 0; i < quantas * 12 && feitas < quantas; i += 1) if (moita([entre(2.5, largura - 2.5), entre(2.5, altura - 2.5)], 2 + Math.floor(sorte() * 2), maior)) feitas += 1
  }
  /** Os bancos à beira das alamedas, virados para elas, cada um com o seu vão. */
  const bancos = (tipo: TipoMobilia, quantos: number, pontos: readonly Ponto[], meia: number, versao?: string): void => {
    for (let i = 0, feitos = 0; i < quantos * 7 && feitos < quantos; i += 1) {
      const k = Math.floor(sorte() * (pontos.length - 1))
      const [p, q] = [pontos[k], pontos[k + 1]]
      const t = entre(0.12, 0.88)
      const comprido = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const lado = sorte() < 0.5 ? -1 : 1
      const [nx, ny] = [(-(q[1] - p[1]) / comprido) * lado, ((q[0] - p[0]) / comprido) * lado]
      const fora = meia + 0.75
      const em: Ponto = [p[0] + (q[0] - p[0]) * t + nx * fora, p[1] + (q[1] - p[1]) * t + ny * fora]
      // O encosto fica para fora: a frente do banco, que é o sul da peça, olha para a alameda.
      const giro = (Math.atan2(-ny, -nx) * 180) / Math.PI - 90
      const jeito: JeitoDaPeca = { giro, folga: 0.35, ...(versao === undefined ? {} : { versao }) }
      if (!cabe(tipo, em, jeito)) continue
      peca(tipo, em, jeito)
      feitos += 1
    }
  }
  /** As casas em que a gente anda: o meio dela cai numa alameda e nada que ocupe está por cima. */
  const casasDosCaminhos = (): Ponto[] => {
    const casas: Ponto[] = []
    for (let l = 0; l < altura; l += 1) {
      for (let c = 0; c < largura; c += 1) if (doCaminho(c + 0.5, l + 0.5) < -0.35) casas.push([c, l])
    }
    return casas
  }

  return {
    sorte, entre, escolhe, torto, dentro, cabe, peca, perto, reservar, reservarCaixa, cercar, medida, alameda, pisado, largo, passagem, terreno, canteiro, arvore, moitasSoltas, beiraDeArvores, bancos, casasDosCaminhos,
    sala: (s: SalaDaPlanta): number => salas.push(s) - 1,
    muro: (m: MuroDaPlanta): void => void muros.push(m),
    porta: (p: PortaDaPlanta): void => void portas.push(p),
    agua: (pontos: readonly Ponto[], jeito: Omit<AguaDaPlanta, 'pontos'> = { tipo: 'lago' }): void => void aguas.push({ ...jeito, pontos }),
    pronta: (gente: readonly GenteDaPlanta[], entrada: Ponto, visitas: readonly Ponto[]): PlantaDoLugar => ({ largura, altura, chaos: [...chaos.slice(0, 1), ...sombras, ...chaos.slice(1)], salas, muros, portas, objetos, arvores, aguas, gente, entrada, visitas }),
  }
}

export type Obra = ReturnType<typeof comecarObra>

/** O que muda com o tamanho, em uma linha: o pequeno, o médio e o grande. */
export const porTamanho = <T,>(tamanho: TamanhoDoLugar, pequeno: T, medio: T, grande: T): T => (tamanho === 'pequeno' ? pequeno : tamanho === 'medio' ? medio : grande)

/** Quem atende: fica atrás da bilheteria, do lado de dentro. `null` = ela não coube, e não há bilheteiro. */
export const bilheteiro = (bilheteria: Ponto | null): readonly GenteDaPlanta[] =>
  bilheteria === null ? [] : [{ onde: { casas: [[Math.floor(bilheteria[0]), Math.floor(bilheteria[1] - 1.5)]] }, quantos: 1, fazer: 'trabalha', nome: 'Bilheteria' }]

/** Os cantos de um círculo de `lados` lados com uma aresta reta em cada ponto cardeal: ali cabe a porta. A aresta 0 é a do sul, e elas seguem para o oeste. */
export const redondoComPortas = ([cx, cy]: Ponto, raio: number, lados: number): Ponto[] =>
  Array.from({ length: lados }, (_, i) => {
    const a = Math.PI / 2 - Math.PI / lados + (i / lados) * Math.PI * 2
    return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio]
  })

/** O giro que vira a frente (o sul da peça) para um ponto. */
export const virarPara = ([x, y]: Ponto, [ax, ay]: Ponto): number => (Math.atan2(ay - y, ax - x) * 180) / Math.PI - 90
