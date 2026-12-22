/**
 * TORRE REDONDA EM RUÍNA (22/12/2026, item 16 do goal), 5 x 5 casas: a torre que perdeu o teto e os andares. Um anel de duas
 * fileiras de blocos, aberto num vão por onde entra o caminho, e um chão dentro onde dá para lutar. A torre inteira, com o
 * alto cheio de coisas, é a `torreDePedra`.
 *
 * Como lê a 25% de zoom: um anel claro e grosso, mordido num lado, com o miolo escuro. O que faz o anel ter altura é o tampo
 * claro contra o chão mais escuro, a sombra larga que ele deita dentro e as pontas do vão, que descem em degraus de fiada, cada
 * um mais escuro e na sombra do de cima. Com a ponta cortada reta, ele lia como rosca.
 *
 * O chão é o piso da torre em roda, com lajes que faltam: o xadrez reto brigava com a volta da parede.
 */
import { hash, limitar01, rgb, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Forma, Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import { liso, luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { porPedrisco, porTom, tonsDaRuina, TOM_DO_TAMPO } from './apoioDaRuinaDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import {
  arcoDePedra,
  discoArrastado,
  formaArrastada,
  novoPonto,
  pintarBloco,
  pintarNeve,
  porBlocoCaido,
  porSombraAlta,
  porTabuaVelha,
  porTufo,
  redonda,
  rumoDe,
  texturaDePedras,
  tonsDe,
  TUDO_NEVE,
  VOLTA,
  type CampoDaNeve,
  type Fiada,
  type Pedras,
} from './apoioDasTorresECabana'
import type { TonsDaPedra } from './pedraPartida'

/** O lado do desenho (px): as 5 casas da pegada. */
export const LADO_DA_RUINA = 280
/** A altura da parede em casas, para a sombra. */
export const ALTURA_DA_RUINA = 1.2
/** A grossura da parede (px): 0,6 de casa. */
const GROSSURA = 33.6

/** Uma coisa solta: o raio e o rumo (rad) a partir do meio do anel e do meio do vão, o giro dela, as meias medidas e a altura. */
export type Solta = readonly [raio: number, rumo: number, ang: number, a: number, b: number, alto: number]

/** A planta de uma ruína: cada versão tem a dela, para duas lado a lado não lerem como o mesmo carimbo. */
export interface PlantaDaRuina {
  readonly sem: number
  /** O meio do anel e o raio de fora (px). */
  readonly meio: Ponto
  readonly raio: number
  /** Para onde o vão olha e a meia abertura dele (rad). */
  readonly vao: number
  readonly abre: number
  /** A altura da parede (px). */
  readonly alto: number
  /** Onde a escada começa, embaixo, e acaba, no alto (rad a partir do vão), e quantos degraus. */
  readonly escada?: readonly [de: number, ate: number, degraus: number]
  /** De 0 a 1: quanto do piso ainda tem laje. */
  readonly piso: number
  /** Quanto a terra sai pelo vão, num leque, e quanto dela aparece em volta do pé da parede (px). */
  readonly derrama: number
  readonly saia: number
  /** Os trechos em que só ficou o alicerce, rente ao chão (rad a partir do vão). */
  readonly alicerces?: readonly (readonly [de: number, ate: number])[]
  readonly caidos: readonly Solta[]
  /** Os ninhos de lasca miúda: raio, rumo, quanto espalha e quantas. */
  readonly lascas: readonly (readonly [number, number, number, number])[]
  readonly tufos: readonly (readonly [raio: number, rumo: number, tamanho: number])[]
  readonly tabua?: readonly [raio: number, rumo: number, ang: number, comprida: number]
  readonly cor?: CorDoChao
  /** De 0 a 1: quanto da terra do miolo já sumiu, e deixa ver o chão do mapa. Ausente = terra em tudo. */
  readonly ralo?: number
  /** Pinta por cima de cada pedra da parede e de cada bloco caído (o musgo). */
  readonly naPedra?: Pedras['depois']
  /** A neve pousada: quanto dela há em cada ponto da pedra e do chão. */
  readonly neve?: { readonly naPedra: CampoDaNeve; readonly noChao: CampoDaNeve }
}

export interface CorDoChao {
  readonly terra: readonly [Rgb, Rgb, Rgb]
  readonly capim: Rgb
  /** De 0 a 1: quanto do chão o capim toma. */
  readonly quanto: number
}

const DE_SEMPRE: CorDoChao = { terra: [rgb('#6d5743'), rgb('#8a7056'), rgb('#a48a69')], capim: rgb('#6f7d4b'), quanto: 0.42 }

/** De raio e rumo (a partir do vão) para px do desenho. */
export function naRuina(q: PlantaDaRuina, raio: number, rumo: number): Ponto {
  return [q.meio[0] + Math.cos(q.vao + rumo) * raio, q.meio[1] + Math.sin(q.vao + rumo) * raio]
}

/** O musgo que toda pedra velha tem: umas nódoas verdes, sem beira. */
export function musgo(sem: number, quanto: number): NonNullable<Pedras['depois']> {
  const cor = rgb('#7b8352')
  // Abaixo disto nem a mancha miúda faz a nódoa aparecer: metade da pedra nem chega à segunda conta.
  const pouco = 0.02 - quanto
  return (x, y, d, s) => {
    const larga = ruido(x * 0.045 + sem, y * 0.045 + 4)
    if (larga < pouco) return
    const k = larga + 0.6 * ruido(x * 0.2, y * 0.2 + sem) + (d < 3 ? 0.1 : 0) - 0.42 + quanto
    if (k > 0) tingir(s, cor, Math.min(0.42, k * 1.5))
  }
}

/** A terra batida do chão: três tons, grão miúdo, pedrinha e o capim, que toma primeiro onde ela é mais escura. */
function terra(q: PlantaDaRuina): NonNullable<Pedras['fundo']> {
  const { terra: tons, capim, quanto } = q.cor ?? DE_SEMPRE
  const { ralo = 0, meio: [cx, cy] } = q
  const miolo = q.raio - GROSSURA - 20
  return (x, y, s) => {
    const larga = ruido(x * 0.045 + q.sem, y * 0.045)
    const media = ruido(x * 0.16, y * 0.16 + q.sem)
    if (ralo > 0) {
      // Só o miolo rareia. Debaixo das pedras a terra fica inteira: é essa cama escura que faz o alicerce ler como anel.
      const daCama = limitar01((Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - miolo) / 16)
      s[5] = limitar01((0.5 - ralo - larga - 0.45 * media + 1.2 * daCama) * 5)
      if (s[5] <= 0) return
    }
    const fina = ruido(x * 0.7, y * 0.7)
    porTom(s, tons, 1.17 * larga + 0.78 * media + 0.58 * fina, 1)
    s[3] = fina > 0.33 ? 0.12 : 0
    const verde = quanto * 0.9 - 0.42 - larga - 0.5 * media
    if (verde > 0) {
      const fio = ruido(x * 0.55, y * 0.3 + 5) + 0.7 * fina
      tingir(s, capim, Math.min(0.78, verde * 2.6) * limitar01(0.75 + 1.4 * fio))
      s[3] += 0.22 * fio * Math.min(1, verde * 3)
    }
  }
}

/** A pintura com a neve por cima. Onde o monte cobre tudo, o que está embaixo nem é pintado: é metade da ruína nevada. */
function nevada(giro: number, embaixo: Textura, campo: CampoDaNeve | undefined): Textura {
  if (campo === undefined) return embaixo
  const luz = luzNaCoisa(giro, 0)
  return (u, v, x, y, peca, s, escala) => {
    const m = campo(x, y)
    if (m < TUDO_NEVE) embaixo(u, v, x, y, peca, s, escala)
    else s[3] = 0
    pintarNeve(s, m, campo, x, y, luz, escala)
  }
}

/** O disco do piso com a barriga do leque de terra que sai pelo vão: a caixa de tudo o que a pintura pode sujar. */
function formaDoChao(q: PlantaDaRuina): Forma {
  const [cx, cy] = q.meio
  const fora = q.raio + q.saia + 3
  const [lx, ly] = naRuina(q, q.raio * 0.5, 0)
  const barriga = q.raio * 0.5 + q.derrama + 6
  return {
    b: [Math.min(cx - fora, lx - barriga), Math.min(cy - fora, ly - barriga), Math.max(cx + fora, lx + barriga), Math.max(cy + fora, ly + barriga)],
    d(x, y) {
      const noDisco = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - fora
      if (noDisco < 0) return noDisco
      return Math.min(noDisco, Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly)) - barriga)
    },
  }
}

/** O piso em roda: a laje do meio e três voltas, com terra e capim onde ela falta. Pelo vão a terra sai num leque. */
function porChao(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, tons: TonsDaPedra): void {
  const dentro = q.raio - GROSSURA
  const chao = terra(q)
  const luz = luzNaCoisa(c.giro, 0)
  const corte = [0, 15, 38, 63, dentro + 3]
  const fiadas = corte.slice(1).map((ate, k): Fiada => ({
    de: corte[k],
    ate,
    largura: k === 0 ? 40 : 27,
    sem: q.sem + 500 + k * 11,
    pedra: (meio, i) => {
      const [x, y] = naRuina(q, (corte[k] + ate) / 2, meio)
      const h = (j: number): number => hash(i + k * 40, q.sem + j, 4802)
      return { tom: -0.3 + (h(1) - 0.5) * 0.4, falta: 1.5 * ruido(x * 0.026 + q.sem, y * 0.026) + (h(2) - 0.5) * 0.7 > q.piso - 0.5 }
    },
  }))
  const lajes = texturaDePedras({ planta: redonda(q.meio[0], q.meio[1], q.vao), luz, tons, fiadas, junta: 1.5, chanfro: 1.7, canto: 5, treme: 1.6, fundo: chao })
  const [cx, cy] = q.meio
  const doLeque = q.abre + 0.24
  /** Quantos rad o ponto está do meio do vão. */
  const doVao = (x: number, y: number): number => Math.abs(((rumoDe(y - cy, x - cx) - q.vao + 3 * Math.PI) % VOLTA) - Math.PI)
  const escuroDoCanto = 0.2 * limitar01(q.alto / 50 - 0.2)
  const piso = nevada(c.giro, (u, v, x, y, peca, s, escala) => {
    const longe = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy))
    if (longe > dentro + 3) chao(x, y, s, escala)
    else lajes(u, v, x, y, peca, s, escala)
    // Rente à parede o chão escurece: é o canto onde a luz não entra. No vão não há parede, nem canto.
    if (longe > dentro - 10 && longe < dentro + 4) {
      const canto = (longe - dentro + 10) / 10
      s[3] -= escuroDoCanto * canto * canto * limitar01((doVao(x, y) - q.abre) * 12)
    }
  }, q.neve?.noChao)
  cena.partes.push(
    c.peca(formaDoChao(q), liso([0x8a, 0x70, 0x56]), {
      bisel: 0,
      contorno: 0,
      semente: 3,
      textura: (u, v, x, y, peca, s, escala) => {
        const longe = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy))
        let alfa = 1
        if (longe > q.raio - 6) {
          const t = q.derrama > 0 ? doVao(x, y) / doLeque : 1
          const leque = t < 1 ? q.derrama * (1 - t * t) * (0.9 + 0.8 * ruido(x * 0.05, y * 0.05 + 7)) : 0
          const saia = q.saia * (0.5 + 1.2 * ruido(x * 0.06, y * 0.06 + q.sem) + 0.7 * ruido(x * 0.21, y * 0.21 + q.sem))
          alfa = limitar01((q.raio + saia + leque - longe) / 5.5 + 0.5)
          if (alfa <= 0) {
            s[5] = 0
            return
          }
        }
        piso(u, v, x, y, peca, s, escala)
        s[5] *= alfa
      },
    }),
  )
}

/** A sombra comprida do anel: por fora dele, longe do vão, ela é a de um disco cheio, que custa uma conta; no resto o anel é arrastado em passos. */
function anelArrastado(giro: number, q: PlantaDaRuina, forma: Forma): Forma {
  const [cx, cy] = q.meio
  const cheia = discoArrastado(giro, cx, cy, q.raio, q.alto)
  const aberta = formaArrastada(giro, forma, q.alto, 5)
  const [vx, vy] = [Math.cos(q.vao), Math.sin(q.vao)]
  const daFrente = Math.cos(Math.min(Math.PI, q.abre + 0.5))
  return {
    b: aberta.b,
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const r = Math.sqrt(dx * dx + dy * dy)
      return r < q.raio || dx * vx + dy * vy > daFrente * r ? aberta.d(x, y) : cheia.d(x, y)
    },
  }
}

/** As duas fileiras de blocos da parede, com as pontas do vão que descem em degraus. */
function porParede(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, tons: TonsDaPedra): void {
  const dentro = q.raio - GROSSURA
  const meio = dentro + GROSSURA * 0.47
  const [de, ate] = [q.abre, VOLTA - q.abre]
  const forma = arcoDePedra(q.meio[0], q.meio[1], dentro, q.raio, q.vao + de, q.vao + ate)
  const fiadas = [[dentro, meio, 23], [meio, q.raio, 27]].map(([r0, r1, largura], k): Fiada => {
    const raio = (r0 + r1) / 2
    // As duas fileiras acabam em lugares diferentes: a quebra não é um corte de faca.
    const trecho: Ponto = [de + (k === 0 ? 0 : 7) / raio, ate - (k === 0 ? 9 : 0) / raio]
    return {
      de: r0,
      ate: r1,
      largura,
      sem: q.sem + k * 17,
      trecho,
      pedra: (onde, i) => {
        const h = (j: number): number => hash(i + k * 60, q.sem + j, 4811)
        const fim = Math.min(onde - trecho[0], trecho[1] - onde) * raio + (h(1) - 0.5) * 9
        const nivel = fim < 17 ? 3 : fim < 39 ? 2 : fim < 62 ? 1 : h(2) < 0.09 ? 1 : 0
        return { tom: (h(3) - 0.5) * 0.46, nivel }
      },
    }
  })
  // Sem o contato do pé: a saia de terra passa por cima dele, e a conta dele corria o anel inteiro.
  porSombraAlta(cena, forma, anelArrastado(c.giro, q, forma), q.alto, 4.5, 0.22, 0)
  cena.partes.push(
    c.peca(forma, c.m.pedra, {
      bisel: 0,
      contorno: 0.14,
      tabua: 0,
      semente: 5,
      projeta: { dist: 16, forca: 0.42, suave: 3.2 },
      textura: nevada(c.giro, texturaDePedras({ planta: redonda(q.meio[0], q.meio[1], q.vao), luz: luzNaCoisa(c.giro, 0), tons, tom: 0.14, fiadas, depois: q.naPedra }), q.neve?.naPedra),
    }),
  )
}

/** O alicerce onde a parede foi embora: uma fiada gasta, rente ao chão, com pedras que faltam. */
export function porAlicerce(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, tons: TonsDaPedra, [de, ate]: readonly [number, number], alto: number, faltam: number): void {
  const [r0, r1] = [q.raio - GROSSURA + 2, q.raio - 2]
  const meio = (r0 + r1) / 2 + 1
  // A altura só serve à vista de 3/4. A sombra é a de cada pedra, que a pintura faz numa beira em volta do trecho: a do anel
  // inteiro continuava onde a pedra falta.
  cena.sombras.push({ forma: arcoDePedra(q.meio[0], q.meio[1], r0, r1, q.vao + de, q.vao + ate), z: alto, suave: 0, forca: 0 })
  const forma = arcoDePedra(q.meio[0], q.meio[1], r0 - 5, r1 + 5, q.vao + de - 0.05, q.vao + ate + 0.05)
  const fiadas = [[r0, meio, 21], [meio, r1, 25]].map(([a, b, largura], k): Fiada => ({
    de: a,
    ate: b,
    largura,
    sem: q.sem + 90 + k * 17 + Math.round(de * 10),
    trecho: [de, ate],
    pedra: (_onde, i) => ({ tom: -0.06 + (hash(i + k * 60, q.sem + 3, 4821) - 0.5) * 0.5, falta: hash(i + k * 60, q.sem + 4, 4821) < faltam }),
  }))
  const pedras = texturaDePedras({ planta: redonda(q.meio[0], q.meio[1], q.vao), luz: luzNaCoisa(c.giro, 0), tons, fiadas, junta: 1.3, chanfro: 3.2, canto: 6.5, treme: 1.6, vazada: true, depois: q.naPedra })
  cena.partes.push(c.peca(forma, c.m.pedra, { bisel: 0, contorno: 0, tabua: 0, semente: 6, textura: pedras }))
}

/** Os degraus colados por dentro da parede: cunhas que sobem pela volta, cada uma na sombra da de cima. */
function porEscada(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, tons: TonsDaPedra, [de, ate, degraus]: readonly [number, number, number]): void {
  const luz = luzNaCoisa(c.giro, 0)
  const [cx, cy] = q.meio
  const r1 = q.raio - GROSSURA + 1.5
  for (let i = 0; i < degraus; i += 1) {
    const h = (k: number): number => hash(i, q.sem + k, 4831)
    const [um, outro] = [q.vao + de + ((ate - de) * i) / degraus, q.vao + de + ((ate - de) * (i + 1)) / degraus]
    const [a0, a1] = um < outro ? [um, outro] : [outro, um]
    const r0 = r1 - 25 + (i === 0 ? 9 : 4 * h(1))
    const forma = arcoDePedra(cx, cy, r0, r1, a0, a1)
    const tom = -0.34 + 0.5 * ((i + 1) / degraus) + (h(2) - 0.5) * 0.16
    const planta = redonda(cx, cy, a0)
    const p = novoPonto()
    cena.partes.push(
      c.peca(forma, c.m.pedra, {
        bisel: 0,
        contorno: 0.16,
        tabua: 0,
        semente: 60 + i,
        projeta: { dist: 5, forca: 0.42, suave: 1.3 },
        textura: nevada(c.giro, (_u, _v, x, y, _p, s, escala) => {
          planta.ler(x, y, p)
          const ao = p.ao > Math.PI ? p.ao - VOLTA : p.ao
          const deTras = ao * p.desce
          const daFrente = (a1 - a0 - ao) * p.desce
          const doMeio = p.desce - r0
          const menor = Math.min(deTras, daFrente, doMeio)
          // Rumo da beira mais perto: para trás, para a frente ou para o meio da torre.
          const olha = menor === doMeio ? -(p.nx * luz[0] + p.ny * luz[1]) : (menor === deTras ? 1 : -1) * (p.ny * luz[0] - p.nx * luz[1])
          pintarBloco(s, tons, TOM_DO_TAMPO + tom + 0.4 * ruido(x * 0.09 + i, y * 0.09) + 0.2 * ruido(x * 0.3, y * 0.3), menor, olha, escala, 0, 1.8)
          q.naPedra?.(x, y, menor, s, escala)
          semEstourar(s)
        }, q.neve?.naPedra),
      }),
    )
  }
}

/** O que uma versão troca: a parede inteira, ou o que vai por cima de tudo. */
export interface TrocasDaRuina {
  readonly parede?: (c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, tons: TonsDaPedra) => void
  readonly porCima?: (c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina) => void
}

/** A ruína inteira, do chão para cima. */
export function porTorreEmRuina(c: ContextoDoMovel, cena: Cena, q: PlantaDaRuina, { parede = porParede, porCima }: TrocasDaRuina = {}): void {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  porChao(c, cena, q, tons)
  for (const trecho of q.alicerces ?? []) porAlicerce(c, cena, q, tons, trecho, 8, 0.3)
  porPedrisco(c, cena, q.lascas.map(([raio, rumo, espalha, quantas]) => [...naRuina(q, raio, rumo), espalha, quantas] as const), tons, q.sem + 700)
  if (q.tabua !== undefined) {
    const [raio, rumo, ang, comprida] = q.tabua
    const [x, y] = naRuina(q, raio, rumo)
    porTabuaVelha(c, cena, tonsDe({ classe: 'madeira', rgb: rgb('#7e6852') }, [0.62, 0.95, 1.28]), { x, y, ang, comprida, larga: 10, sem: q.sem + 1, partidas: [true, false] })
  }
  if (q.escada !== undefined) porEscada(c, cena, q, tons, q.escada)
  parede(c, cena, q, tons)
  const { neve } = q
  const luz = luzNaCoisa(c.giro, 0)
  const naCaida: Pedras['depois'] = neve === undefined ? q.naPedra : (x, y, _d, s, escala) => pintarNeve(s, neve.naPedra(x, y), neve.naPedra, x, y, luz, escala)
  q.caidos.forEach(([raio, rumo, ang, a, b, alto], i) => {
    const [x, y] = naRuina(q, raio, rumo)
    porBlocoCaido(c, cena, tons, { x, y, ang, a, b, alto, sem: q.sem + 300 + i }, naCaida)
  })
  q.tufos.forEach(([raio, rumo, tamanho], i) => {
    const [x, y] = naRuina(q, raio, rumo)
    porTufo(c, cena, x, y, tamanho, q.sem + i)
  })
  porCima?.(c, cena, q)
}

const DE_PARTIDA: PlantaDaRuina = {
  sem: 11,
  meio: [-9, -11],
  raio: 121,
  vao: 1.18,
  abre: 0.4,
  alto: ALTURA_DA_RUINA * 56,
  escada: [5.62, 4.08, 7],
  piso: 0.62,
  derrama: 24,
  saia: 6,
  caidos: [
    [113, 0.16, 0.3, 11, 7.5, 9], [133, -0.1, -0.5, 9.5, 7, 8], [131, 0.4, 1.1, 8, 6, 7], [149, 0.2, 0.2, 7, 5, 6], [143, -0.34, 0.9, 8, 5.5, 7], [108, -0.24, -0.2, 7, 5, 6], [150, 0.02, 1.4, 4.6, 3.6, 4],
    [150, -0.52, 0.4, 9, 6.5, 8], [172, -0.42, -0.3, 6.5, 5, 6], [152, 1.12, 0.7, 9, 6, 7], [169, 1.2, -0.2, 6, 4.5, 5], [148, -2, 0.3, 8, 6, 7], [163, -1.9, 1.2, 5, 4, 4], [147, 2.76, -0.5, 8, 6, 7], [163, 2.64, 0.5, 5.5, 4, 5],
    [64, 0.3, 0.8, 8.5, 6.4, 7], [46, -0.5, -0.3, 7, 5, 6], [70, -1.3, 0.5, 6.4, 4.8, 5], [70, 1.3, 0.2, 7.6, 5.4, 6], [58, 1.02, 1.1, 5, 4, 4],
  ],
  lascas: [[126, 0.12, 24, 9], [82, 0.1, 18, 6], [160, -0.46, 14, 5], [72, 1.2, 14, 5]],
  tufos: [[80, -0.72, 8], [79, 1.62, 7], [26, 2.4, 7.5], [80, -2.1, 7.5], [132, 0.62, 8], [128, -0.7, 7], [150, 2.86, 7], [156, -2.1, 6.5], [98, 0.02, 6.5]],
  tabua: [38, -0.9, 0.5, 58],
  naPedra: musgo(11, 0.04),
}

export const montarTorreEmRuina: MontarMovel = (c, cena) => {
  noTamanho(c, cena, [LADO_DA_RUINA, LADO_DA_RUINA], (nova) => porTorreEmRuina(c, nova, DE_PARTIDA))
}
