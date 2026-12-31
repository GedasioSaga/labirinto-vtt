/**
 * A OBRA DE UMA BASE DA MARINHA: tudo em casas, a partir do canto de cima e da esquerda, com o portão ao sul. Anota o que entra, sabe o que está
 * livre e sorteia pela semente. Quem vira a planta e cria as peças do mapa é `levantar.ts`. Pura: a mesma semente faz sempre a mesma planta.
 */
import { buildCorridorShape, buildFormaLivre } from '../../lib/floorTool'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import type { FloorShape, MaterialDaParede, TipoMobilia } from '../../types/map'
import type { FazerDaGente } from '../../types/mapa/genteDeFundo'
import type { PredioDaBase } from '../../types/mapa/marinha'
import { cantosDoRetangulo, curto, dentroDoContorno, distanciaAoTrecho, retangulosSeTocam, type Cantos, type Ponto } from '../cidade/contas'
import { sorteioDaSemente } from '../interior/arranjo'

export interface ChaoDaBase {
  readonly forma: FloorShape
  readonly material: string
  readonly borda: number
}

/** Uma caixa reta na grade: o canto de cima e da esquerda e o de baixo e da direita. */
export interface Reto {
  readonly de: Ponto
  readonly ate: Ponto
}

export interface PortaDaBase {
  readonly em: Ponto
  readonly vao: number
  readonly tipo: 'normal' | 'double' | 'gate'
}

export interface ComodoDaBase extends Reto {
  readonly uso: string
  readonly nome: string
}

/** O prédio: a sala-mãe com o telhado, os cômodos dentro dela e as paredes que os separam, cada uma uma vez só. */
export interface PredioNaPlanta extends Reto {
  readonly tipo: PredioDaBase | 'torre'
  readonly nome: string
  readonly teto: ModeloDoTeto
  /** Perdeu o telhado na batalha. */
  readonly semTeto?: true
  readonly comodos: readonly ComodoDaBase[]
  readonly divisorias: readonly (readonly [Ponto, Ponto])[]
  readonly portas: readonly PortaDaBase[]
  /** Vãos sem parede entre dois cantos do prédio: por ali também se passa, e nenhum móvel fecha. */
  readonly passagens?: readonly Ponto[]
  /** O andar, a partir do da base. */
  readonly andar?: number
}

export interface MuroDaBase {
  readonly de: Ponto
  readonly ate: Ponto
}

export interface ObjetoDaBase {
  readonly tipo: TipoMobilia
  readonly em: Ponto
  readonly giro: number
  readonly versao?: string
  /** O tamanho em casas. */
  readonly lados: Ponto
  readonly canhao?: true
  /** Leva o nome da base no letreiro. */
  readonly placa?: true
  /** Leva o emblema que o mestre escolheu. */
  readonly emblema?: true
  readonly andar?: number
}

export interface CarimboDaBase {
  readonly tipo: string
  readonly em: Ponto
  readonly casas: number
  readonly giro: number
}

export interface GenteDaBase {
  /** As casas pintadas, em coluna e linha da planta; ou o prédio (índice). */
  readonly onde: { readonly casas: readonly Ponto[] } | { readonly predio: number }
  /** Quanto da guarnição fica aqui: os pesos se dividem entre todos. */
  readonly peso: number
  readonly fazer: FazerDaGente
  readonly nome: string
}

export interface MorroDaBase {
  readonly em: Ponto
  readonly raio: number
  readonly altura: number
  readonly andares: number
}

export interface EscadaDaBase {
  readonly de: Ponto
  readonly ate: Ponto
  readonly andar: number
}

export interface PlantaDaBase {
  readonly largura: number
  readonly altura: number
  readonly chaos: readonly ChaoDaBase[]
  readonly predios: readonly PredioNaPlanta[]
  readonly muros: readonly MuroDaBase[]
  readonly objetos: readonly ObjetoDaBase[]
  readonly carimbos: readonly CarimboDaBase[]
  /** A terra que sai do mar; `null` = a base nasce em terra firme. */
  readonly terra: readonly (readonly Ponto[])[] | null
  readonly morros: readonly MorroDaBase[]
  readonly escadas: readonly EscadaDaBase[]
  readonly gente: readonly GenteDaBase[]
  /** Por onde se entra. */
  readonly entrada: Ponto
  /** Aonde uma ficha tem de conseguir chegar, a pé, saindo da entrada. */
  readonly visitas: readonly Ponto[]
  /** O que o mestre pediu e não coube. */
  readonly faltou: readonly string[]
}

interface Ocupado {
  readonly em: Ponto
  readonly raio: number
  readonly cantos: Cantos
}

export interface JeitoDoObjeto {
  readonly giro?: number
  readonly versao?: string
  /** O tamanho em casas. Ausente = o de fábrica. */
  readonly lados?: Ponto
  /** Quanto de vão deixar em volta. Ausente = 0,4 casa. */
  readonly folga?: number
  readonly canhao?: true
  readonly placa?: true
  readonly emblema?: true
  readonly andar?: number
}

export const girado = (graus: number): number => ((Math.round(graus) % 360) + 360) % 360
/** O giro que vira a frente da peça (o sul dela) para um ponto. */
export const deFrentePara = ([x, y]: Ponto, [ax, ay]: Ponto): number => girado((Math.atan2(ay - y, ax - x) * 180) / Math.PI - 90)
/** O giro que aponta o cano (o leste da peça) para um ponto. */
export const apontarPara = ([x, y]: Ponto, [ax, ay]: Ponto): number => girado((Math.atan2(ay - y, ax - x) * 180) / Math.PI)
export const meio = ({ de, ate }: Reto): Ponto => [(de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2]
export const longe = ([x, y]: Ponto, [a, b]: Ponto): number => Math.hypot(x - a, y - b)
/** De `a` para `b`, andando `d` casas. */
export const andando = (a: Ponto, b: Ponto, d: number): Ponto => {
  const l = longe(a, b) || 1
  return [a[0] + ((b[0] - a[0]) / l) * d, a[1] + ((b[1] - a[1]) / l) * d]
}
export const cantosDoReto = ({ de: [x0, y0], ate: [x1, y1] }: Reto): readonly [Ponto, Ponto, Ponto, Ponto] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
export const daBeira = (contorno: readonly Ponto[], [x, y]: Ponto): number =>
  contorno.reduce((menor, [ax, ay], i) => {
    const [bx, by] = contorno[(i + 1) % contorno.length]
    return Math.min(menor, distanciaAoTrecho(x, y, ax, ay, bx, by))
  }, Number.POSITIVE_INFINITY)

const FOLGA = 0.4

export function comecarObra(semente: number, largura: number, altura: number) {
  const sorte = sorteioDaSemente(semente)
  const chaos: ChaoDaBase[] = []
  const predios: PredioNaPlanta[] = []
  const muros: MuroDaBase[] = []
  const objetos: ObjetoDaBase[] = []
  const carimbos: CarimboDaBase[] = []
  const morros: MorroDaBase[] = []
  const escadas: EscadaDaBase[] = []
  const gente: GenteDaBase[] = []
  const visitas: Ponto[] = []
  const faltou: string[] = []
  const ocupados: Ocupado[] = []
  const caminhos: { readonly pontos: readonly Ponto[]; readonly meia: number }[] = []
  let terra: (readonly Ponto[])[] = []

  const entre = (a: number, b: number): number => a + (b - a) * sorte()
  const escolhe = <T,>(lista: readonly T[]): T => lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))]
  const torto = (v: number, quanto = 0.5): number => v + entre(-quanto, quanto)
  const vezes = (n: number, f: (i: number) => void): void => {
    for (let i = 0; i < n; i += 1) f(i)
  }

  const tamanho = (tipo: TipoMobilia, versao?: string): Ponto => {
    const { width, height } = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
    return [width, height]
  }
  const ocupar = (em: Ponto, [w, h]: Ponto, giro = 0): Ocupado => ({ em, raio: Math.hypot(w, h) / 2, cantos: cantosDoRetangulo(em[0], em[1], (giro * Math.PI) / 180, w, h) })
  const doCaminho = (x: number, y: number): number => {
    let menor = Number.POSITIVE_INFINITY
    for (const { pontos, meia } of caminhos) {
      if (pontos.length === 1) menor = Math.min(menor, longe([x, y], pontos[0]) - meia)
      for (let i = 1; i < pontos.length; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, pontos[i - 1][0], pontos[i - 1][1], pontos[i][0], pontos[i][1]) - meia)
    }
    return menor
  }
  const naTerra = (p: Ponto, margem = 0): boolean => terra.length === 0 || terra.some((t) => dentroDoContorno(t, p[0], p[1]) && (margem === 0 || daBeira(t, p) >= margem))
  const batem = (a: Ocupado, folga: number): boolean => ocupados.some((o) => longe(a.em, o.em) < a.raio + o.raio + folga && retangulosSeTocam(a.cantos, o.cantos, folga))
  /** Uma caixa deste tamanho cabe aqui: na terra, fora do que já está e dos caminhos. */
  const cabeCaixa = (em: Ponto, lados: Ponto, giro = 0, folga = FOLGA, foraDoCaminho = 0.2): boolean => {
    const nova = ocupar(em, lados, giro)
    if (nova.cantos.some(([x, y]) => x < 0.3 || y < 0.3 || x > largura - 0.3 || y > altura - 0.3) || batem(nova, folga)) return false
    const [a, b, c, d] = nova.cantos
    const nos: Ponto[] = [em]
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) {
      const passos = Math.max(2, Math.ceil(longe(p, q)))
      for (let i = 0; i < passos; i += 1) nos.push([p[0] + ((q[0] - p[0]) * i) / passos, p[1] + ((q[1] - p[1]) * i) / passos])
    }
    // A terra por último: o contorno dela tem dezenas de pontos, e quase tudo que não cabe já caiu antes.
    return nos.every(([x, y]) => doCaminho(x, y) >= foraDoCaminho) && nova.cantos.every((p) => naTerra(p, 0.3))
  }
  const cabe = (tipo: TipoMobilia, em: Ponto, { giro, versao, lados, folga }: JeitoDoObjeto = {}): boolean => cabeCaixa(em, lados ?? tamanho(tipo, versao), giro, folga)
  /** Põe a peça sem perguntar: quem chama já sabe que cabe, ou a quer em cima de outra (o canhão na muralha). */
  const peca = (tipo: TipoMobilia, em: Ponto, { giro = 0, versao, lados = tamanho(tipo, versao), canhao, placa, emblema, andar }: JeitoDoObjeto = {}): void => {
    if (andar === undefined) ocupados.push(ocupar(em, lados, giro))
    objetos.push({
      tipo, em: [curto(em[0]), curto(em[1])], giro: girado(giro), lados: [curto(lados[0]), curto(lados[1])], ...(versao === undefined ? {} : { versao }),
      ...(canhao === undefined ? {} : { canhao }), ...(placa === undefined ? {} : { placa }), ...(emblema === undefined ? {} : { emblema }), ...(andar === undefined ? {} : { andar }),
    })
  }
  /** Põe a peça aqui ou no lugar livre mais perto, até `ate` casas; `null` = não coube. `serve` = onde ela pode ficar. */
  const perto = (tipo: TipoMobilia, [x, y]: Ponto, jeito: JeitoDoObjeto = {}, ate = 2, serve: (p: Ponto) => boolean = () => true): Ponto | null => {
    for (let r = 0; r <= ate; r += 0.5) {
      const volta = r === 0 ? 1 : Math.ceil((Math.PI * 2 * r) / 0.8)
      const comeco = sorte() * Math.PI * 2
      for (let i = 0; i < volta; i += 1) {
        const a = comeco + (i / volta) * Math.PI * 2
        const em: Ponto = [x + Math.cos(a) * r, y + Math.sin(a) * r]
        if (!serve(em) || !cabe(tipo, em, jeito)) continue
        peca(tipo, em, jeito)
        return em
      }
    }
    return null
  }
  const reservar = (em: Ponto, lados: Ponto, giro = 0): void => void ocupados.push(ocupar(em, lados, giro))

  const canteiro = (pontos: readonly Ponto[], material: string, borda = 0.5): void => {
    const forma = buildFormaLivre(pontos.map(([x, y]) => ({ x, y })))
    if (forma !== null) chaos.push({ forma, material, borda })
  }
  /** O caminho: o chão dele e a faixa em que nada barra. Sem material, só a faixa. */
  const caminho = (meia: number, material: string | null, pontos: readonly Ponto[], borda = 0.5): void => {
    const forma = material === null ? null : buildCorridorShape(pontos.map(([x, y]) => ({ x, y })), meia * 2)
    if (forma !== null && material !== null) chaos.push({ forma, material, borda })
    caminhos.push({ pontos, meia })
  }
  const largo = (em: Ponto, raio: number, material: string, borda = 0.4): void => {
    chaos.push({ forma: { kind: 'ellipse', cx: em[0], cy: em[1], rx: raio, ry: raio }, material, borda })
    caminhos.push({ pontos: [em], meia: raio })
  }

  /** Planta ou pedra: sai do que já está, e a copa pode encostar em outra copa. */
  const copas: { readonly em: Ponto; readonly raio: number }[] = []
  const carimbo = (tipo: string, em: Ponto, casas: number, { giro = 0, livre = false }: { readonly giro?: number; readonly livre?: boolean } = {}): boolean => {
    const raio = casas / 2
    if (!livre && (doCaminho(em[0], em[1]) < raio * 0.7 || !naTerra(em, raio * 0.3) || batem(ocupar(em, [casas * 0.7, casas * 0.7]), 0.05))) return false
    if (copas.some((c) => longe(c.em, em) < (c.raio + raio) * 0.62)) return false
    copas.push({ em, raio })
    carimbos.push({ tipo, em: [curto(em[0]), curto(em[1])], casas: curto(casas), giro: girado(giro) })
    return true
  }

  /** As casas dentro de `area` em que a gente anda: longe do que barra. */
  const casasLivres = (area: readonly Ponto[], margem = 1): Ponto[] => {
    const casas: Ponto[] = []
    const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])]
    for (let l = Math.floor(Math.min(...ys)); l < Math.max(...ys); l += 1) {
      for (let c = Math.floor(Math.min(...xs)); c < Math.max(...xs); c += 1) {
        const m: Ponto = [c + 0.5, l + 0.5]
        if (dentroDoContorno(area, m[0], m[1]) && daBeira(area, m) >= margem && naTerra(m, 0.8) && !batem(ocupar(m, [0.9, 0.9]), 0.1)) casas.push([c, l])
      }
    }
    return casas
  }

  return {
    largura, altura, sorte, entre, escolhe, torto, vezes, tamanho, naTerra, cabeCaixa, cabe, peca, perto, reservar, canteiro, caminho, largo, carimbo, casasLivres, predios, objetos,
    terraFirme: (contorno: readonly Ponto[]): void => void terra.push(contorno),
    predio: (p: PredioNaPlanta): number => {
      if (p.andar === undefined) ocupados.push(ocupar(meio(p), [p.ate[0] - p.de[0], p.ate[1] - p.de[1]]))
      return predios.push(p) - 1
    },
    muro: (de: Ponto, ate: Ponto): void => {
      muros.push({ de, ate })
      ocupados.push(ocupar([(de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2], [longe(de, ate), 1], (Math.atan2(ate[1] - de[1], ate[0] - de[0]) * 180) / Math.PI))
    },
    morro: (m: MorroDaBase): void => void morros.push(m),
    escada: (e: EscadaDaBase): void => void escadas.push(e),
    gente: (g: GenteDaBase): void => void gente.push(g),
    visita: (p: Ponto): void => void visitas.push(p),
    faltou: (recado: string): void => void faltou.push(recado),
    pronta: (entrada: Ponto): PlantaDaBase => ({ largura, altura, chaos, predios, muros, objetos, carimbos, terra: terra.length === 0 ? null : terra, morros, escadas, gente, entrada, visitas, faltou }),
  }
}

export type Obra = ReturnType<typeof comecarObra>
