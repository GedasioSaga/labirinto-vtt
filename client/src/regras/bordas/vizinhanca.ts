/**
 * O QUE HÁ PERTO DE UM BLOCO (22/12/2026, itens 6 e 7): as trilhas, a água, as paredes e o chão do mapa, já medidos em px e
 * cortados à vizinhança dele. Quem planta (`beira.ts`) só pergunta "quantos px faltam até a trilha" e "que chão é este".
 *
 * TRILHA: a peça de Chão com material de caminho, com a onda e as pedras soltas do desenho; a pincelada e o balde de uma
 * textura de caminho, na ordem em que foram pintados; e o desenho da ferramenta Caminho. ÁGUA: rio, lago e mar. A lava e o
 * canal de pedra não têm beira viva, e a sala que inunda não é margem: neles nada nasce, e eles não chamam nada.
 *
 * A ESCOLHA DO MATO (24/12/2026) é de cada água e de cada trilha: `escolhaDaBeira` diz a de quem está mais perto do ponto.
 *
 * `ItensDoMapa` guarda a caixa de cada coisa uma vez por mapa; `vizinhancaDoBloco` filtra e mede. Pura.
 */
import { consultaDoChaoPintado, type ConsultaDoChao } from '../../lib/chaoPintado'
import { curvaGuardada } from '../../lib/agua/forma'
import { larguraDoRio, liquidoDa } from '../../lib/agua/dados'
import { formaDoBalde, type RecorteDoBalde } from '../../lib/baldeDeTextura'
import { espessuraDoMaterial } from '../../lib/faixasDaParede'
import { compileFloor, pieceBounds, pieceDistance } from '../../lib/floorSdf'
import { campoDoTerreno } from '../../lib/terrenoDoChao'
import type { Agua, Drawing, FloorPiece, MapData, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'
import type { MatoDaBeira } from '../../types/mapa/bordas'
import { caixasSeTocam, comSalto, distanciaAoTrecho2, emLinha, formaDoContorno, formaDoTraco, medirPerto, semBeiraPerto, SEM_NADA_PERTO, type CaixaDaForma, type Forma, type Medida } from './formas'
import { classeDoChao, ehCaminhoPintado, ehTintaDeLuz, papelDoMaterial, type ClasseDoChao } from './tabelas'

export type ChaoDasBordas = Pick<MapData, 'grid' | 'bordas' | 'floor' | 'texturas' | 'regions' | 'drawings' | 'walls' | 'aguas' | 'stairs' | 'penhascos'>

/** Uma coisa do mapa com a caixa dela. `ref` é o objeto da store: a mesma referência = nada mudou. */
interface Item<T> {
  readonly ref: T
  readonly caixa: CaixaDaForma
}

/** Um passo das Texturas como mancha: cobre o que está a menos de 0 de `soma`, fora dos `furos`. */
interface PassoPintado {
  readonly caminho: boolean
  readonly soma: Forma
  readonly furos: readonly Forma[]
}

/** O mato que o mestre escolheu para uma beira; `undefined` = o da cena. */
type Escolha = MatoDaBeira | undefined

/** De que beira se fala: as três têm folgas diferentes. */
export type QualBeira = 'trilha' | 'agua' | 'mar'

/** Uma coisa que tem beira, com a escolha dela naquele ponto. */
interface Dona {
  readonly medida: Medida
  readonly escolha: (x: number, y: number) => Escolha
}

interface AguaMedida {
  readonly forma: Forma
  readonly tipo: 'natural' | 'mar' | 'semBeira'
}

export interface ItensDoMapa {
  readonly grid: number
  /** O mato das trilhas pintadas da cena. */
  readonly matoDaPintada: Escolha
  readonly regioes: readonly Region[]
  readonly desenhos: readonly Drawing[]
  readonly chaos: ReadonlyArray<Item<FloorPiece>>
  readonly passos: ReadonlyArray<Item<PinceladaDeTextura> & { readonly pintado: PassoPintado | null }>
  readonly caminhos: ReadonlyArray<Item<Drawing> & { readonly forma: Forma }>
  readonly aguas: ReadonlyArray<Item<Agua> & AguaMedida>
  readonly paredes: ReadonlyArray<Item<Wall>>
  /** Escada, penhasco: nada nasce em cima. */
  readonly barreiras: ReadonlyArray<Item<object> & { readonly forma: Forma }>
  readonly salas: ReadonlyArray<Item<Region> & { readonly forma: Forma }>
}

/** Pincelada mais fraca que isto é um véu: não vira caminho nem esconde um. */
const FORCA_QUE_COBRE = 0.5
/** O pincel é macio: o que se vê do caminho passa um pouco do raio, e o que o tapa cobre um pouco menos que ele. */
const RAIO_DO_CAMINHO_PINTADO = 1.12
const RAIO_DE_QUEM_COBRE = 0.92

function caixaDosPontos(pontos: readonly RegionPoint[]): CaixaDaForma | null {
  return formaDoTraco(emLinha(pontos), 1)?.caixa ?? null
}

function formaDoRecorte(recorte: RecorteDoBalde): Forma | null {
  return recorte.tipo === 'linha' ? formaDoTraco(emLinha(recorte.pontos), recorte.largura / 2) : formaDoContorno(emLinha(recorte.pontos))
}

function passoPintado(passo: PinceladaDeTextura, regioes: readonly Region[], desenhos: readonly Drawing[]): PassoPintado | null {
  const caminho = (passo.tipo === 'pincel' || passo.tipo === 'balde') && ehCaminhoPintado(passo.textura)
  if (passo.tipo === 'pincel' || passo.tipo === 'borracha') {
    if (passo.forca < FORCA_QUE_COBRE) return null
    const soma = formaDoTraco(emLinha(passo.pontos), passo.raio * (caminho ? RAIO_DO_CAMINHO_PINTADO : RAIO_DE_QUEM_COBRE))
    return soma === null ? null : { caminho, soma, furos: [] }
  }
  if (passo.tipo === 'balde' && passo.forca < FORCA_QUE_COBRE) return null
  if (passo.tipo === 'sala') {
    const sala = regioes.find((r) => r.id === passo.regiao)
    const soma = sala === undefined ? null : formaDoContorno(emLinha(sala.points))
    return soma === null ? null : { caminho, soma, furos: [] }
  }
  const forma = formaDoBalde(passo.alvo, regioes, desenhos)
  const soma = forma === null ? null : formaDoContorno(emLinha(forma.contorno))
  if (forma === null || soma === null) return null
  return { caminho, soma, furos: forma.recortes.flatMap((r) => formaDoRecorte(r) ?? []) }
}

function aguaMedida(agua: Agua, grid: number): AguaMedida | null {
  const xy = curvaGuardada(agua, grid)
  const forma = agua.tipo === 'rio' ? formaDoTraco(xy, (larguraDoRio(agua) * grid) / 2) : formaDoContorno(xy)
  if (forma === null) return null
  // A sala que inunda acaba na parede dela, e o canal, na pedra: não são margem.
  // A beira do mar com terra é a da ilha, que esta conta não vê: o contorno dele é só a borda do mapa.
  const semBeira = liquidoDa(agua) === 'lava' || agua.enchente !== undefined || agua.beira === 'pedra' || agua.ilhas !== undefined
  return { forma, tipo: semBeira ? 'semBeira' : agua.tipo === 'mar' ? 'mar' : 'natural' }
}

/** Mede as coisas do mapa uma vez. O escondido (`hidden`) não é desenhado, então não conta. */
export function itensDoMapa(map: ChaoDasBordas): ItensDoMapa {
  const { grid, regions: regioes, drawings: desenhos } = map
  const comForma = <T extends object>(ref: T, forma: Forma | null) => (forma === null ? [] : [{ ref, forma, caixa: forma.caixa }])
  const temCaminhoPintado = (map.texturas ?? []).some((p) => (p.tipo === 'pincel' || p.tipo === 'balde') && ehCaminhoPintado(p.textura))
  return {
    grid,
    matoDaPintada: map.bordas?.pintada,
    regioes,
    desenhos,
    chaos: map.floor.flatMap((ref) => (ref.hidden === true ? [] : [{ ref, caixa: pieceBounds(ref) }])),
    passos: (map.texturas ?? []).flatMap((ref) => {
      if ((ref.tipo === 'pincel' || ref.tipo === 'balde') && ehTintaDeLuz(ref.textura)) return []
      const caixa = ref.tipo === 'pincel' || ref.tipo === 'borracha' ? (formaDoTraco(emLinha(ref.pontos), ref.raio)?.caixa ?? null) : caixaDoAlvo(ref, regioes, desenhos)
      return caixa === null ? [] : [{ ref, caixa, pintado: temCaminhoPintado ? passoPintado(ref, regioes, desenhos) : null }]
    }),
    caminhos: desenhos.flatMap((ref) => (ref.kind === 'path' ? comForma(ref, formaDoTraco(emLinha(ref.points), ref.width / 2)) : [])),
    aguas: (map.aguas ?? []).flatMap((ref) => {
      const medida = aguaMedida(ref, grid)
      return medida === null ? [] : [{ ref, caixa: medida.forma.caixa, ...medida }]
    }),
    paredes: map.walls.map((ref) => ({ ref, caixa: { minX: Math.min(ref.x1, ref.x2), minY: Math.min(ref.y1, ref.y2), maxX: Math.max(ref.x1, ref.x2), maxY: Math.max(ref.y1, ref.y2) } })),
    barreiras: [
      ...map.stairs.flatMap((escada) => escada.segments.flatMap((s) => comForma(escada, formaDoTraco([s.x1, s.y1, s.x2, s.y2], escada.stepWidth / 2)))),
      ...(map.penhascos ?? []).flatMap((risco) => comForma(risco, formaDoTraco(emLinha(risco.pontos), risco.raio))),
    ],
    salas: regioes.flatMap((ref) => comForma(ref, formaDoContorno(emLinha(ref.points)))),
  }
}

function caixaDoAlvo(passo: Exclude<PinceladaDeTextura, { raio: number }>, regioes: readonly Region[], desenhos: readonly Drawing[]): CaixaDaForma | null {
  if (passo.tipo === 'sala') {
    const sala = regioes.find((r) => r.id === passo.regiao)
    return sala === undefined ? null : caixaDosPontos(sala.points)
  }
  return formaDoBalde(passo.alvo, regioes, desenhos)?.caixa ?? null
}

/** O que `beira.ts` pergunta. */
export interface Vizinhanca {
  /** Passa uma beira aqui perto? A caixa do lago grande cobre o mapa, e quase todo bloco dela está longe da margem. */
  readonly temBeira: boolean
  /**
   * Px até o corpo da trilha mais perto (negativo = em cima dela). Onde outra tinta ou um buraco comeu a trilha, o número
   * pode vir menor que a distância: quem planta anda até a beira para ver se ela está lá.
   */
  readonly trilha: Medida
  /** O disco encosta numa pedra solta da trilha? Ela não chama mato: só não deixa nada nascer em cima. */
  readonly naPedraSolta: (x: number, y: number, raio: number) => boolean
  /** Px até o rio ou o lago. */
  readonly agua: Medida
  /** Px até o mar: a praia dele é pintada para fora do contorno. */
  readonly mar: Medida
  /** Px até a água que não tem beira viva (lava, canal, sala que inunda). */
  readonly semBeira: Medida
  /** Px até a escada ou o penhasco. */
  readonly barreira: Medida
  /** Px até a parede, já descontada a espessura dela; a porta conta com o vão dela livre. */
  readonly parede: Medida
  /** Uma parede passa entre os dois pontos? */
  readonly paredeEntre: (x1: number, y1: number, x2: number, y2: number) => boolean
  /** Dentro de um cômodo? */
  readonly emSala: (x: number, y: number) => boolean
  /** Que chão é este; `null` = feito por gente. */
  readonly chao: (x: number, y: number) => ClasseDoChao | null
  /** As escolhas de mato que há por perto, sem repetir. */
  readonly escolhas: ReadonlySet<Escolha>
  /** A escolha da trilha, da água ou do mar mais perto do ponto: a vizinha não empresta a dela. */
  readonly escolhaDaBeira: (qual: QualBeira, x: number, y: number) => Escolha
}

/** O que está perto do bloco. `sinais` são as referências da store: iguais às de antes = a conta de antes vale. */
export interface PertoDoBloco {
  readonly sinais: readonly unknown[]
  readonly itens: ItensDoMapa
  /** Há trilha ou água com beira por perto? Sem isso não há o que plantar na beira. */
  readonly temBeira: boolean
}

export function pertoDoBloco(itens: ItensDoMapa, caixa: CaixaDaForma, alcance: number): PertoDoBloco {
  const perto = <T extends { readonly caixa: CaixaDaForma }>(lista: readonly T[]): T[] => lista.filter((i) => caixasSeTocam(i.caixa, caixa, alcance))
  const daqui: ItensDoMapa = {
    ...itens,
    chaos: perto(itens.chaos),
    passos: perto(itens.passos),
    caminhos: perto(itens.caminhos),
    aguas: perto(itens.aguas),
    paredes: perto(itens.paredes),
    barreiras: perto(itens.barreiras),
    salas: perto(itens.salas),
  }
  const { chaos, passos, caminhos, aguas, paredes, barreiras, salas } = daqui
  const temBeira =
    caminhos.length > 0 ||
    aguas.some((a) => a.tipo !== 'semBeira') ||
    passos.some((p) => p.pintado?.caminho === true) ||
    chaos.some(({ ref }) => ref.op === 'add' && ref.material !== undefined && papelDoMaterial(ref.material) === 'caminho')
  // O balde lê a forma da região e do desenho pelo id: a caixa dele muda junto, mas o furo não. Os desenhos perto entram.
  const desenhosPerto = passos.length === 0 ? [] : itens.desenhos.filter((d) => d.kind !== 'text')
  const sinais = [chaos, passos, caminhos, aguas, paredes, barreiras, salas].flatMap((lista) => [lista.length, ...lista.map((i) => i.ref)])
  return { sinais: [...sinais, ...desenhosPerto], itens: daqui, temBeira }
}

/** O que não chega perto do bloco não muda conta nenhuma, e o mapa grande tem dezenas deles por bloco. */
const quePassam = (medidas: readonly Medida[]): Medida[] => medidas.filter((m) => m !== SEM_NADA_PERTO)

function menor(todas: readonly Medida[]): Medida {
  const medidas = quePassam(todas)
  if (medidas.length === 0) return SEM_NADA_PERTO
  if (medidas.length === 1) return medidas[0]
  return (x, y) => {
    let d = Infinity
    for (const medida of medidas) d = Math.min(d, medida(x, y))
    return d
  }
}

/** A mancha final do caminho pintado: cada passo de caminho soma, e o que veio depois tapa. */
function medidaDoPintado(passos: ItensDoMapa['passos'], caixa: CaixaDaForma, alcance: number): Medida | null {
  if (!passos.some((p) => p.pintado?.caminho === true)) return null
  const etapas = passos.flatMap(({ pintado }) => {
    const soma = pintado === null ? SEM_NADA_PERTO : medirPerto(pintado.soma, caixa, alcance)
    if (pintado === null || soma === SEM_NADA_PERTO) return []
    return [{ caminho: pintado.caminho, soma, furos: quePassam(pintado.furos.map((f) => medirPerto(f, caixa, alcance))) }]
  })
  // Nenhum caminho chega aqui: o que o tapa não faz beira.
  if (!etapas.some((e) => e.caminho)) return SEM_NADA_PERTO
  return (x, y) => {
    let d = Infinity
    for (const { caminho, soma, furos } of etapas) {
      let m = soma(x, y)
      for (const furo of furos) m = Math.max(m, -furo(x, y))
      d = caminho ? Math.min(d, m) : Math.max(d, -m)
    }
    return d
  }
}

const daMesma = (escolha: Escolha) => (): Escolha => escolha

/** A escolha da dona mais perto do ponto. */
function escolhaDaMaisPerto(donas: readonly Dona[]): (x: number, y: number) => Escolha {
  return (x, y) => {
    let perto: Dona | undefined
    let menorDistancia = Infinity
    for (const dona of donas) {
      const d = dona.medida(x, y)
      if (perto !== undefined && d >= menorDistancia) continue
      perto = dona
      menorDistancia = d
    }
    return perto?.escolha(x, y)
  }
}

/** As peças do mesmo material se fundem no desenho, mas cada uma guarda a sua escolha: vale a da peça mais perto. */
function escolhaDasPecas(pecas: readonly FloorPiece[]): Dona['escolha'] {
  const escolhas = new Set(pecas.map((p) => p.mato))
  if (escolhas.size <= 1) return daMesma(pecas[0]?.mato)
  return escolhaDaMaisPerto(pecas.map((peca) => ({ medida: (x, y) => pieceDistance(peca, x, y), escolha: daMesma(peca.mato) })))
}

export function medirVizinhanca({ itens }: PertoDoBloco, caixa: CaixaDaForma, alcance: number): Vizinhanca {
  const { grid, matoDaPintada, chaos, passos, caminhos, aguas, paredes, barreiras, salas, regioes, desenhos } = itens
  const pecas = chaos.map((c) => c.ref)
  const materiais = [...new Set(pecas.flatMap((p) => (p.op === 'add' && p.material !== undefined ? [p.material] : [])))]
  const campos = materiais.flatMap((material) => {
    const campo = campoDoTerreno(pecas, material, grid)
    if (campo === null) return []
    const papel = papelDoMaterial(material)
    // O chão pergunta só "é este?", e o campo do desenho responde. O mato da trilha mede: esse precisa do número certo.
    const medida = comSalto(papel === 'caminho' ? (x, y) => campo.corpo(x, y, alcance) : campo.sample, alcance, campo.lipschitz)
    return [{ material, papel, medida, campo }]
  })
  const trilhas = campos.filter((c) => c.papel === 'caminho')
  const pintado = medidaDoPintado(passos, caixa, alcance)
  const lisas = pecas.filter((p) => p.op === 'subtract' || p.material === undefined)
  const liso = lisas.some((p) => p.op === 'add') ? compileFloor([...lisas]).sample : null
  // A tinta só é lida se alguma candidata chegar perto de uma beira.
  let tinta: ConsultaDoChao | null = null
  const doTipo = (tipo: AguaMedida['tipo']): Dona[] => aguas.flatMap((a) => (a.tipo === tipo ? [{ medida: medirPerto(a.forma, caixa, alcance), escolha: daMesma(a.ref.mato) }] : []))
  const medidaDas = (donas: readonly Dona[]): Medida => menor(donas.map((d) => d.medida))
  const doChao = pecas.filter((p) => p.op === 'add' && p.material !== undefined && papelDoMaterial(p.material) === 'caminho')
  const donas: Record<QualBeira, readonly Dona[]> = {
    trilha: [
      ...trilhas.map((c) => ({ medida: c.medida, escolha: escolhaDasPecas(doChao.filter((p) => p.material === c.material)) })),
      ...(pintado === null ? [] : [{ medida: pintado, escolha: daMesma(matoDaPintada) }]),
      ...caminhos.map((c) => ({ medida: medirPerto(c.forma, caixa, alcance), escolha: daMesma(c.ref.kind === 'path' ? c.ref.mato : undefined) })),
    ],
    agua: doTipo('natural'),
    mar: doTipo('mar'),
  }
  const quemEscolhe: Record<QualBeira, Dona['escolha']> = { trilha: escolhaDaMaisPerto(donas.trilha), agua: escolhaDaMaisPerto(donas.agua), mar: escolhaDaMaisPerto(donas.mar) }
  const corpos = paredes.map(({ ref }) => ({ ...ref, meia: espessuraDoMaterial(ref, grid) / 2, folga: ref.door === null ? 0 : grid * FOLGA_DA_PORTA_EM_CASAS }))
  const dasSalas = salas.map((s) => ({ comodo: s.ref.room !== undefined, cheia: s.ref.filled !== false, medida: medirPerto(s.forma, caixa, alcance) })).filter((s) => s.medida !== SEM_NADA_PERTO)
  const obras = campos.filter((c) => c.papel === 'obra').map((c) => c.medida)

  return {
    temBeira: Object.values(donas).some((lista) => lista.some((d) => !semBeiraPerto(d.medida))),
    trilha: medidaDas(donas.trilha),
    naPedraSolta: (x, y, raio) => trilhas.some((c) => c.campo.encostaNaPedra(x, y, raio)),
    agua: medidaDas(donas.agua),
    mar: medidaDas(donas.mar),
    semBeira: medidaDas(doTipo('semBeira')),
    barreira: menor(barreiras.map((b) => medirPerto(b.forma, caixa, alcance))),
    parede: (x, y) => {
      let d = Infinity
      for (const w of corpos) d = Math.min(d, Math.sqrt(distanciaAoTrecho2(x, y, w.x1, w.y1, w.x2, w.y2)) - w.meia - w.folga)
      return d
    },
    paredeEntre: (x1, y1, x2, y2) => corpos.some((w) => cruzam(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2)),
    emSala: (x, y) => dasSalas.some((s) => s.comodo && s.medida(x, y) < 0),
    chao: (x, y) => {
      if (obras.some((m) => m(x, y) < 0)) return null
      const campo = campos.filter((c) => c.papel === 'campo' && c.medida(x, y) < 0).at(-1)
      const textura = campo?.material ?? (tinta ??= consultaDoChaoPintado(passos.map((p) => p.ref), regioes, desenhos))({ x, y })
      if (textura !== null) return classeDoChao(textura)
      // Sem tinta: a cor lisa do Chão ou do cômodo é piso; fora dela é a folha do mapa.
      if (liso !== null && liso(x, y) < 0) return null
      return dasSalas.some((s) => s.cheia && s.medida(x, y) < 0) ? null : 'nu'
    },
    escolhas: new Set([
      ...aguas.flatMap((a) => (a.tipo === 'semBeira' ? [] : [a.ref.mato])),
      ...doChao.map((p) => p.mato),
      ...(pintado === null ? [] : [matoDaPintada]),
      ...caminhos.map((c) => (c.ref.kind === 'path' ? c.ref.mato : undefined)),
    ]),
    escolhaDaBeira: (qual, x, y) => quemEscolhe[qual](x, y),
  }
}

/** O que se deixa livre em volta da porta, em casas, além da espessura da parede. */
const FOLGA_DA_PORTA_EM_CASAS = 0.5

function lado(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax))
}

function cruzam(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  return lado(ax, ay, bx, by, cx, cy) !== lado(ax, ay, bx, by, dx, dy) && lado(cx, cy, dx, dy, ax, ay) !== lado(cx, cy, dx, dy, bx, by)
}
