import type { MapData, RegionPoint, Token } from '../types/map'
import type { AlturasDoPiso, MontanhaDoRelevo } from '../types/mapa/relevo'
import type { BocaNaTela, CicloDaErupcao, ErupcaoNaTela, EscolhasDaErupcao, VulcaoDaMontanha } from '../types/mapa/vulcao'
import { pisoDe } from '../lib/pisoDaEntidade'
import { idDoBloco, lugarDoBloco } from './caverna/malha'
import { abrigoDoMestreNoPiso, criarTesteDoAbrigo, sorteioDoFogo } from './chuvaDeFogo'
import { degrausDaMontanha } from './relevo/montanha'

/**
 * A ERUPÇÃO: a REGRA (30/12/2026). De quando em quando o vulcão explode, solta pedras em arco, e a marca de cada uma esfria no chão. Pura e
 * pelo relógio de parede, como a chuva de fogo: a mesma pedra sai na mesma hora e cai no mesmo lugar no mestre e na jogadora.
 *
 * A pedra é sorteada POR BLOCO do mapa, e não por vulcão: a jogadora recebe só os blocos que vê, e cada tela conta as pedras dela sem
 * precisar saber quantas caem no resto do mapa. O desenho mora em `pixi/erupcao/`.
 */

export const ERUPCAO_PADRAO: EscolhasDaErupcao = {
  forca: 55, duracao: 14, intervalo: 45, fumaca: true, corDaFumaca: '#514a45', pedras: true, quantasPedras: 45, alcance: 26, marcas: true, tempoDaMarca: 8,
  cinza: true, tremor: true, clarao: true, longe: true, dano: false, quantoDano: 3,
}
export const escolhasDaErupcao = ({ erupcao }: Pick<VulcaoDaMontanha, 'erupcao'>): EscolhasDaErupcao => ({ ...ERUPCAO_PADRAO, ...erupcao })

export const AJUSTE_DA_ERUPCAO = {
  /** O bloco do sorteio, em quadrados do relevo, e quantas pedras cada um pode ter de uma vez. */
  bloco: 8,
  vagas: 3,
  /** Quanto a pedra voa e quanto a vaga descansa depois de a marca sumir (s). */
  vooS: [1.4, 2.1],
  descansoS: [0.3, 2.4],
  tamanho: [0.65, 1.3],
  /** O alto do arco em quadrados: um tanto fixo e mais um tanto por quadrado de distância. */
  arco: [4, 0.22],
  /** De que altura cai a pedra de um vulcão que não está à vista. */
  quedaReta: 11,
  /** Quantas pedras há de uma vez, entre as que voam e as que esfriam, com "Pedras" no máximo. Mais alcance as espalha, e não soma. */
  pedrasNoMaximo: 120,
  /** O estouro: um a cada janela, num ponto sorteado dela. */
  janelaDoEstouroS: 1.7,
  /** Quanto a força leva para subir e descer nas pontas da erupção (s). */
  sobeS: 0.8,
  desceS: 2.5,
} as const

// ---------------------------------------------------------------- o tempo

/** A pausa de quem só estoura quando o mestre solta (s): uns 30 anos. O ciclo é o mesmo, e a tela não precisa de outra conta. */
const SEM_VOLTA = 1e9

const cicloDe = (e: EscolhasDaErupcao): CicloDaErupcao => ({ duracao: e.duracao, intervalo: e.umaVez === true ? SEM_VOLTA : e.intervalo, desde: e.desde ?? 0 })

/** Os segundos desde que a erupção de agora começou. Pausa menor que nada = ela não para. */
function desdeOComeco(t: number, { duracao, intervalo, desde }: CicloDaErupcao): number {
  const volta = Math.max(intervalo, duracao)
  const andou = (t - desde / 1000) % volta
  return andou < 0 ? andou + volta : andou
}

/** Quanto da força há no instante `t` (s do relógio de parede), de 0 a 1. 0 = calmo entre duas erupções. */
export function forcaDoCiclo(t: number, ciclo: CicloDaErupcao): number {
  const s = desdeOComeco(t, ciclo)
  if (s >= ciclo.duracao) return 0
  if (ciclo.intervalo <= ciclo.duracao) return 1
  return Math.max(0.05, Math.min(1, s / AJUSTE_DA_ERUPCAO.sobeS, (ciclo.duracao - s) / AJUSTE_DA_ERUPCAO.desceS))
}

export interface Estouro {
  readonly numero: number
  /** Segundos desde que ele começou. */
  readonly desde: number
  readonly forte: boolean
}

/** O estouro mais novo da erupção de agora; `null` = nenhum. */
export function estouroDaErupcao(t: number, ciclo: CicloDaErupcao): Estouro | null {
  const s = desdeOComeco(t, ciclo)
  if (s >= ciclo.duracao) return null
  const qual = Math.round((t - s - ciclo.desde / 1000) / Math.max(ciclo.intervalo, ciclo.duracao))
  const janela = AJUSTE_DA_ERUPCAO.janelaDoEstouroS
  for (let k = Math.floor(s / janela); k >= Math.max(0, Math.floor(s / janela) - 1); k -= 1) {
    const semente = qual * 64 + k
    const quando = k * janela + (k === 0 ? 0 : sorteioDoFogo(semente, 1, 0) * janela * 0.5)
    if (s >= quando) return { numero: semente, desde: s - quando, forte: k === 0 || sorteioDoFogo(semente, 2, 0) < 0.3 }
  }
  return null
}

// ---------------------------------------------------------------- as pedras

export interface PedraDaErupcao {
  /** O lugar do sorteio e a vez dele: juntos, a identidade da pedra. */
  vaga: number
  ciclo: number
  /** De 0 a 1 no voo; 1 = no chão. */
  voo: number
  desdeABatida: number
  /** De onde sai e onde cai (px), e o alto do arco. `reta` = cai do céu, sem dizer de onde veio. */
  deX: number
  deY: number
  alvoX: number
  alvoY: number
  alto: number
  reta: boolean
  tamanho: number
  semente: number
}

/** O ponto do chão embaixo da pedra e quanto acima dele ela está, na parte `p` do voo. */
export function lugarNoVoo({ deX, deY, alvoX, alvoY, alto, reta }: PedraDaErupcao, p: number): { readonly x: number; readonly y: number; readonly altura: number } {
  return { x: deX + (alvoX - deX) * p, y: deY + (alvoY - deY) * p, altura: alto * (reta ? 1 - p * p : 4 * p * (1 - p)) }
}

const POR_LINHA = 4096
const VAGAS_POR_BLOCO = 8
const entre = ([de, ate]: readonly [number, number], s: number): number => de + (ate - de) * s

/** As pedras no instante `t` (s), nos blocos que esta tela conhece. `saida` é reaproveitada. */
export function pedrasDaErupcao(t: number, { grade, ciclo, boca, pedras }: ErupcaoNaTela, abrigada: (p: RegionPoint) => boolean, saida: PedraDaErupcao[] = []): PedraDaErupcao[] {
  let n = 0
  if (ciclo === undefined || pedras === undefined || grade <= 0) {
    saida.length = 0
    return saida
  }
  const { bloco, vagas, vooS, descansoS, tamanho, arco, quedaReta } = AJUSTE_DA_ERUPCAO
  const lado = bloco * grade
  const alvo = { x: 0, y: 0 }
  for (const id of pedras.blocos) {
    const lugar = lugarDoBloco(id)
    if (lugar === null) continue
    const [coluna, linha] = lugar
    for (let i = 0; i < vagas; i += 1) {
      const vaga = (linha * POR_LINHA + coluna) * VAGAS_POR_BLOCO + i
      const periodo = vooS[1] + Math.max(pedras.marca, 1) + entre(descansoS, sorteioDoFogo(vaga, 0, 1))
      const local = t + sorteioDoFogo(vaga, 0, 2) * periodo
      const vez = Math.floor(local / periodo)
      const u = local - vez * periodo
      if (sorteioDoFogo(vaga, vez, 3) >= pedras.chance || forcaDoCiclo(t - u, ciclo) <= 0) continue
      const duracao = entre(vooS, sorteioDoFogo(vaga, vez, 4))
      const caindo = u < duracao
      if (!caindo && u - duracao >= pedras.marca) continue
      alvo.x = (coluna + sorteioDoFogo(vaga, vez, 5)) * lado
      alvo.y = (linha + sorteioDoFogo(vaga, vez, 6)) * lado
      if (abrigada(alvo)) continue
      // Sem a boca à vista ela cai reta: o arco apontaria para onde o vulcão está.
      const de = boca ?? alvo
      const longe = Math.hypot(alvo.x - de.x, alvo.y - de.y) / grade
      const pedra: PedraDaErupcao = saida[n] ?? ({} as PedraDaErupcao) // preenchida campo a campo logo abaixo
      pedra.vaga = vaga
      pedra.ciclo = vez
      pedra.voo = caindo ? u / duracao : 1
      pedra.desdeABatida = caindo ? 0 : u - duracao
      pedra.deX = de.x
      pedra.deY = de.y
      pedra.alvoX = alvo.x
      pedra.alvoY = alvo.y
      pedra.alto = grade * (boca === undefined ? quedaReta : arco[0] + arco[1] * longe)
      pedra.reta = boca === undefined
      pedra.tamanho = entre(tamanho, sorteioDoFogo(vaga, vez, 7))
      pedra.semente = sorteioDoFogo(vaga, vez, 8)
      saida[n] = pedra
      n += 1
    }
  }
  saida.length = n
  return saida
}

// ---------------------------------------------------------------- do mapa para a tela

export interface VulcaoVivo {
  readonly montanha: MontanhaDoRelevo
  readonly vulcao: VulcaoDaMontanha
}

export const vulcoesDe = (alturas: readonly AlturasDoPiso[] | undefined): VulcaoVivo[] =>
  (alturas ?? []).flatMap(({ formas }) => formas.flatMap((f) => (f.tipo === 'montanha' && f.vulcao !== undefined && f.vulcao.atividade !== 'dormindo' ? [{ montanha: f, vulcao: f.vulcao }] : [])))

/** O meio e o tamanho da boca, em quadrados. */
export function bocaDaMontanha(m: MontanhaDoRelevo): BocaNaTela | null {
  const { boca, i0, j0, L } = degrausDaMontanha(m)
  if (boca === undefined) return null
  let [n, sx, sy] = [0, 0, 0]
  for (let q = 0; q < boca.length; q += 1) {
    if (boca[q] !== 1) continue
    n += 1
    sx += i0 + (q % L) + 0.5
    sy += j0 + Math.floor(q / L) + 0.5
  }
  return n === 0 ? null : { x: sx / n / 2, y: sy / n / 2, raio: Math.sqrt(n / Math.PI) / 2 }
}

/** O vulcão cuja cratera está neste ponto (px do mapa), ou `null`. */
export function vulcaoNoPonto(map: Pick<MapData, 'alturas'>, piso: number, { x, y }: RegionPoint): string | null {
  const alturas = map.alturas?.find((a) => pisoDe(a) === piso)
  const dentro = alturas?.formas.find((f) => {
    const boca = f.tipo === 'montanha' && f.vulcao !== undefined ? bocaDaMontanha(f) : null
    return boca !== null && Math.hypot(x / alturas.grade - boca.x, y / alturas.grade - boca.y) <= boca.raio
  })
  return dentro?.id ?? null
}

/** Os blocos do mapa ao alcance das pedras. `medida` = o mapa em quadrados. */
function blocosNoAlcance({ x, y, raio }: BocaNaTela, alcance: number, [largura, altura]: readonly [number, number]): string[] {
  const { bloco } = AJUSTE_DA_ERUPCAO
  const longe = raio + alcance
  const o: string[] = []
  for (let l = Math.max(0, Math.floor((y - longe) / bloco)); l * bloco < Math.min(altura, y + longe); l += 1) {
    for (let c = Math.max(0, Math.floor((x - longe) / bloco)); c * bloco < Math.min(largura, x + longe); c += 1) {
      if (Math.hypot((c + 0.5) * bloco - x, (l + 0.5) * bloco - y) <= longe) o.push(idDoBloco(c, l))
    }
  }
  return o
}

function pedrasDoVulcao(e: EscolhasDaErupcao, boca: BocaNaTela, medida: readonly [number, number]): NonNullable<ErupcaoNaTela['pedras']> {
  const { vagas, pedrasNoMaximo } = AJUSTE_DA_ERUPCAO
  const blocos = blocosNoAlcance(boca, e.alcance, medida)
  // A conta sai do vulcão inteiro: a jogadora, que recebe menos blocos, vê neles as mesmas pedras do mestre.
  const chance = (e.quantasPedras / 100) * Math.min(1, pedrasNoMaximo / Math.max(1, blocos.length * vagas))
  return { chance: Math.round(chance * 100) / 100, marca: e.marcas ? e.tempoDaMarca : 0, blocos }
}

/** O vulcão inteiro, como o mestre o vê. `null` = ele não solta nada. */
export function erupcaoNaTela({ montanha, vulcao }: VulcaoVivo, grade: number, medida: readonly [number, number]): ErupcaoNaTela | null {
  const boca = bocaDaMontanha(montanha)
  if (boca === null) return null
  const e = escolhasDaErupcao(vulcao)
  const forca = e.forca / 100
  const naTela = { x: boca.x * grade, y: boca.y * grade, raio: boca.raio * grade }
  if (vulcao.atividade === 'fumegando') return e.fumaca ? { grade, boca: naTela, fumaca: { cor: e.corDaFumaca, forca: forca * 0.45 } } : null
  return {
    grade,
    ciclo: cicloDe(e),
    boca: naTela,
    ...(e.fumaca ? { fumaca: { cor: e.corDaFumaca, forca } } : {}),
    ...(e.pedras ? { pedras: pedrasDoVulcao(e, boca, medida) } : {}),
    ...(e.cinza ? { cinza: forca } : {}),
    ...(e.tremor ? { tremor: forca } : {}),
    ...(e.clarao ? { clarao: forca } : {}),
  }
}

type MapaComVulcao = Pick<MapData, 'width' | 'height' | 'grid' | 'alturas'>

/** O mapa em quadrados do relevo daquele andar. */
export const medidaEmQuadrados = ({ width, height, grid }: Pick<MapData, 'width' | 'height' | 'grid'>, grade: number): readonly [number, number] => [(width * grid) / grade, (height * grid) / grade]

/** As erupções do andar para a tela do mestre. As mesmas alturas devolvem a MESMA lista. */
const doAndar = new WeakMap<AlturasDoPiso, readonly ErupcaoNaTela[]>()
export function erupcoesDoAndar(map: MapaComVulcao, piso: number): readonly ErupcaoNaTela[] {
  const alturas = map.alturas?.find((a) => pisoDe(a) === piso)
  if (alturas === undefined) return SEM_ERUPCAO
  const prontas = doAndar.get(alturas)
  if (prontas !== undefined) return prontas
  const medida = medidaEmQuadrados(map, alturas.grade)
  const feitas = vulcoesDe([alturas]).flatMap((v) => erupcaoNaTela(v, alturas.grade, medida) ?? [])
  doAndar.set(alturas, feitas)
  return feitas
}
export const SEM_ERUPCAO: readonly ErupcaoNaTela[] = []

/** Quanta cinza cai no mapa por causa dos vulcões, de 0 a 1. */
export const cinzaDasErupcoes = (erupcoes: readonly ErupcaoNaTela[]): number => Math.max(0, ...erupcoes.map((e) => e.cinza ?? 0))

// ---------------------------------------------------------------- o dano

/** O maior dano que uma erupção da cena faz por vez; 0 = nenhuma fere. `agora` (ms) = o vulcão que só estoura quando soltam conta só enquanto estoura. */
export const danoDasErupcoes = ({ alturas }: Pick<MapData, 'alturas'>, agora?: number): number =>
  Math.max(0, ...vulcoesDe(alturas).map(({ vulcao }) => {
    const e = escolhasDaErupcao(vulcao)
    const calmo = agora !== undefined && e.umaVez === true && forcaDoCiclo(agora / 1000, cicloDe(e)) === 0
    return vulcao.atividade === 'erupcao' && e.pedras && e.dano && !calmo ? e.quantoDano : 0
  }))

/** Quanto a ficha perde no começo da vez: só ao alcance das pedras e a céu aberto. */
export function danoDaErupcaoNaFicha(map: MapData, token: Pick<Token, 'x' | 'y' | 'piso'>, agora: number = Date.now()): number {
  const piso = pisoDe(token)
  const alturas = map.alturas?.find((a) => pisoDe(a) === piso)
  if (alturas === undefined) return 0
  const maior = danoDasErupcoes({
    alturas: [{
      ...alturas,
      formas: alturas.formas.filter((f) => {
        if (f.tipo !== 'montanha' || f.vulcao === undefined) return false
        const boca = bocaDaMontanha(f)
        return boca !== null && Math.hypot(token.x / alturas.grade - boca.x, token.y / alturas.grade - boca.y) <= boca.raio + escolhasDaErupcao(f.vulcao).alcance
      }),
    }],
  }, agora)
  return maior === 0 || criarTesteDoAbrigo(abrigoDoMestreNoPiso(map, piso))({ x: token.x, y: token.y }) ? 0 : maior
}
