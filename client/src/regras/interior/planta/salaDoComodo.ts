import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../../lib/mapFactory'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { Prop, Region, RegionPoint, TipoMobilia } from '../../../types/map'
import { assentosDaSala, lugaresDoPiso } from '../../vida/assentos'
import type { ContextoDaPosicao } from '../../posicaoValida'
import { acabarNoMundo } from '../acabamento/indice'
import { movelDaPeca } from '../aplicar'
import type { Arranjo } from '../arranjo'
import { contextoDaGrade, type PecaPosta } from '../colocacao'
import { cantosDoObjeto, doMundoAoQuadro, doQuadroAoMundo, gradeDaSala, objetosDaSala, type GradeDaSala, type MapaDaGrade } from '../gradeDaSala'
import { comOMeioDaSala } from '../meioDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'
import type { ModeloDeInterior } from '../modelos'
import { QUINTAL_SEM_POCO } from '../modelos/anexos'
import { conferirNoMundo } from '../naFace'
import { ehModeloDaRegua } from '../regua/comodos'
import { conferirSala } from '../regua/faltas'
import { saidaDaVez } from '../saidaDaVez'
import { variantesQueServem } from '../variantes'
import { comAsCamasCertas, faltasDeCama, type OndeFicamAsCamas } from './camasDoQuarto'
import type { PlantaGerada } from './gerador'
import { FORA_DA_PLANTA, mobiliarOComodo, type PedidoDoComodo } from './mobiliaDoComodo'
import { comMaisUmNaParede, jeitosDaMesa, jeitosDasCadeiras, mesaPrincipal } from './mesaDaCasa'
import { ANEXOS_DE_TRABALHO, type ComodoDoPrograma } from './programa'

/*
 * O CÔMODO COMO SALA DO MAPA (24/12/2026; o dono, depois de aprovar o Mobiliar: "faz a mesma coisa com o criar
 * comodos"). Até aqui cada cômodo era arranjado num recorte da grade da casa, sem as paredes no mundo e sem os passos
 * que o Mobiliar ganhou depois (a conferência na face da parede e o meio da sala): 55% dos cômodos passavam na régua
 * dele. Aqui o cômodo vira uma sala de verdade, com as paredes que a planta acabou de pôr, e passa pelos MESMOS passos
 * de `mobiliarSala` (`../aplicar.ts`), na mesma ordem: passo novo lá entra aqui também.
 */

/**
 * Quantos arranjos se tentam por cômodo atrás de um sem falta na régua do Mobiliar. Com a parede grossa do mapa (20 px),
 * 3 deixavam 7,6% dos cômodos com falta e 8 deixam 3,5% (24/12/2026); quase todo cômodo para na 1ª.
 */
const TENTATIVAS_POR_COMODO = 8
/** O jantar sem a mesa vale menos que qualquer outro arranjo dele. */
const JANTAR_SEM_MESA = 100
/** O que fica até tantas casas da casa entra na conta das paredes e dos objetos. */
const EM_VOLTA = 2

/** O mapa com só o que está em volta da casa: num mapa grande, cada cômodo leria todas as paredes. */
export function mapaEmVolta(mapa: MapaDaGrade, casa: Region): MapaDaGrade {
  const folga = EM_VOLTA * mapa.grid
  const xs = casa.points.map((p) => p.x)
  const ys = casa.points.map((p) => p.y)
  const [x1, x2, y1, y2] = [Math.min(...xs) - folga, Math.max(...xs) + folga, Math.min(...ys) - folga, Math.max(...ys) + folga]
  const toca = (ax: number, ay: number, bx: number, by: number): boolean => Math.max(ax, bx) >= x1 && Math.min(ax, bx) <= x2 && Math.max(ay, by) >= y1 && Math.min(ay, by) <= y2
  const alcance = (p: Prop): number => Math.hypot(p.width, p.height) / 2
  return {
    grid: mapa.grid,
    regions: mapa.regions,
    walls: mapa.walls.filter((w) => toca(w.x1, w.y1, w.x2, w.y2)),
    props: mapa.props.filter((p) => toca(p.x - alcance(p), p.y - alcance(p), p.x + alcance(p), p.y + alcance(p))),
  }
}

interface Caixa {
  readonly c1: number
  readonly c2: number
  readonly l1: number
  readonly l2: number
}

function caixaDas(casas: readonly number[], colunas: number): Caixa {
  const cs = casas.map((i) => i % colunas)
  const ls = casas.map((i) => Math.floor(i / colunas))
  return { c1: Math.min(...cs), c2: Math.max(...cs), l1: Math.min(...ls), l2: Math.max(...ls) }
}

/** Um canto da grade da casa: a coluna e a linha, contadas nas divisas (0 = a beira de cima e a da esquerda). */
type Canto = readonly [coluna: number, linha: number]

const cantosDa = ({ c1, c2, l1, l2 }: Caixa): Canto[] => [[c1, l1], [c2 + 1, l1], [c2 + 1, l2 + 1], [c1, l2 + 1]]

/** Onde o canto cai no mundo: o da beira da planta vai até o contorno da casa, quando sobra menos de uma casa até ele. */
function cantoNoMundo(casa: Region, g: GradeDaSala, planta: PlantaGerada): (canto: Canto) => RegionPoint {
  const todas = caixaDas(planta.comodos.flatMap((c) => c.casas), g.colunas)
  const noQuadro = casa.points.map((p) => doMundoAoQuadro(g.quadro, p))
  const xs = noQuadro.map((p) => p.x)
  const ys = noQuadro.map((p) => p.y)
  const ate = (naGrade: number, daCasa: number): number => (Math.abs(daCasa - naGrade) < g.lado ? daCasa : naGrade)
  const lugar = (n: number, origem: number, primeira: number, ultima: number, daCasa: readonly number[]): number => {
    const naGrade = origem + n * g.lado
    if (n === primeira) return ate(naGrade, Math.min(...daCasa))
    return n === ultima + 1 ? ate(naGrade, Math.max(...daCasa)) : naGrade
  }
  return ([c, l]) => doQuadroAoMundo(g.quadro, { x: lugar(c, g.quadro.origem.x, todas.c1, todas.c2, xs), y: lugar(l, g.quadro.origem.y, todas.l1, todas.l2, ys) })
}

/**
 * O cômodo `k` como sala: o retângulo das casas dele no mundo. O que encosta na beira da casa vai até o contorno dela,
 * porque a casa quase nunca tem um número inteiro de casas. `null` = o cômodo não é um retângulo. Com `casas`, só esse
 * pedaço dele.
 */
export function salaDoComodo(casa: Region, g: GradeDaSala, planta: PlantaGerada, k: number, casas: readonly number[] = planta.comodos[k].casas): Region | null {
  const q = caixaDas(casas, g.colunas)
  if ((q.c2 - q.c1 + 1) * (q.l2 - q.l1 + 1) !== casas.length) return null
  return { ...casa, id: `${casa.id}:comodo:${k}`, parentId: undefined, planta: undefined, points: cantosDa(q).map(cantoNoMundo(casa, g, planta)) }
}

/** Os retângulos de um cômodo que não é um: cada trecho de fileira que se repete na de baixo. O maior primeiro. */
function retangulosDo(casas: readonly number[], colunas: number): number[][] {
  const dele = new Set(casas)
  const feitos: { c1: number; c2: number; ate: number; casas: number[] }[] = []
  for (const i of [...casas].sort((a, b) => a - b)) {
    // Só começa um trecho na casa sem vizinha à esquerda.
    if (i % colunas > 0 && dele.has(i - 1)) continue
    const l = Math.floor(i / colunas)
    const trecho = [i]
    while ((i % colunas) + trecho.length < colunas && dele.has(i + trecho.length)) trecho.push(i + trecho.length)
    const [c1, c2] = [i % colunas, (i % colunas) + trecho.length - 1]
    const deCima = feitos.find((r) => r.c1 === c1 && r.c2 === c2 && r.ate === l - 1)
    if (deCima === undefined) feitos.push({ c1, c2, ate: l, casas: trecho })
    else {
      deCima.ate = l
      deCima.casas.push(...trecho)
    }
  }
  return feitos.map((r) => r.casas).sort((a, b) => b.length - a.length)
}

/** A volta das casas pelos cantos, sem os do meio de uma reta. `null` = com buraco, em pedaços ou presas só por uma quina. */
function voltaDas(casas: readonly number[], colunas: number): Canto[] | null {
  const dela = new Set(casas)
  const segue = new Map<string, Canto>()
  const liga = (de: Canto, para: Canto): boolean => {
    if (segue.has(de.join())) return false
    segue.set(de.join(), para)
    return true
  }
  for (const i of casas) {
    const [c, l] = [i % colunas, Math.floor(i / colunas)]
    const [a, b, d, e]: Canto[] = [[c, l], [c + 1, l], [c + 1, l + 1], [c, l + 1]]
    if (!dela.has(i - colunas) && !liga(a, b)) return null
    if ((c === colunas - 1 || !dela.has(i + 1)) && !liga(b, d)) return null
    if (!dela.has(i + colunas) && !liga(d, e)) return null
    if ((c === 0 || !dela.has(i - 1)) && !liga(e, a)) return null
  }
  const volta: Canto[] = []
  const comeco = segue.keys().next().value
  for (let aqui = segue.get(comeco ?? ''); aqui !== undefined && volta.length < segue.size; aqui = segue.get(aqui.join())) {
    volta.push(aqui)
    if (aqui.join() === comeco) break
  }
  if (volta.length === 0 || volta.length < segue.size) return null
  return volta.filter(([c, l], n) => {
    const [antes, depois] = [volta[(n + volta.length - 1) % volta.length], volta[(n + 1) % volta.length]]
    return !(antes[0] === c && depois[0] === c) && !(antes[1] === l && depois[1] === l)
  })
}

/** O contorno do cômodo no mundo, o L e o U também; o que não tem uma volta só sai em pedaços retos. */
export function contornosDoComodo(casa: Region, g: GradeDaSala, planta: PlantaGerada, k: number): RegionPoint[][] {
  const { casas } = planta.comodos[k]
  const volta = voltaDas(casas, g.colunas)
  const pedacos = volta === null ? retangulosDo(casas, g.colunas).map((r) => cantosDa(caixaDas(r, g.colunas))) : [volta]
  return pedacos.map((cantos) => cantos.map(cantoNoMundo(casa, g, planta)))
}

/** Quem estava embaixo de uma peça de cima: a pegada dele tem o centro dela. */
const embaixoDe = (q: PecaPosta, p: PecaPosta): boolean => {
  const a = (-p.giro * Math.PI) / 180
  const [dx, dy] = [q.x - p.x, q.y - p.y]
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= p.largura / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= p.altura / 2
}

/** As peças que ficam; a que sai leva junto o que ia em cima dela (24/12/2026: as tigelas soltas na grama, sem a mesa). */
function comOQueEstavaEmCima(pecas: readonly PecaPosta[], fica: (p: PecaPosta, n: number) => boolean): PecaPosta[] {
  const saem = pecas.filter((p, n) => p.emCima !== true && !fica(p, n))
  return pecas.filter((p, n) => (p.emCima === true ? !saem.some((s) => embaixoDe(p, s)) : true) && fica(p, n))
}

/** O tapete de sala e de quarto fica debaixo de um móvel, que pisa nele com pelo menos esta parte da pegada (a prova pede 0,25; a folga é da quina que só encosta). */
const PISA_NO_TAPETE = 0.3
const TAPETES_DE_BAIXO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['tapete', 'tapeteLongo'])
/** A esteira de palha é a cama de quem dorme nela, ou o tapete da casa pobre: aí a peça se chama tapete. */
const ehTapeteDeBaixo = (p: PecaPosta): boolean => TAPETES_DE_BAIXO.has(p.tipo) || (p.tipo === 'esteiraDePalha' && p.peca.split(':')[0] === 'tapete')

/** Sem o tapete que ficou sozinho no chão (24/12/2026: no quarto das crianças ele sobrava longe das camas). */
function semTapeteSolto(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  const caixa = (p: PecaPosta): readonly [number, number, number, number] => {
    const cantos = cantosDoObjeto(movelDaPeca(p, g.lado, 'conta', g.piso), 0).map((c) => doMundoAoQuadro(g.quadro, c))
    const [xs, ys] = [cantos.map((c) => c.x), cantos.map((c) => c.y)]
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  }
  const pisam = pecas.filter((p) => p.emCima !== true && !ehMovelDoChao(p.tipo)).map(caixa)
  return pecas.filter((p) => {
    if (!ehTapeteDeBaixo(p)) return true
    const [x1, y1, x2, y2] = caixa(p)
    return pisam.some(([a1, b1, a2, b2]) => Math.max(0, Math.min(x2, a2) - Math.max(x1, a1)) * Math.max(0, Math.min(y2, b2) - Math.max(y1, b1)) >= PISA_NO_TAPETE * (a2 - a1) * (b2 - b1))
  })
}

/** A mesa de escrever não é do jantar, que usa o modelo da sala de estar (24/12/2026). */
const FORA_DO_JANTAR: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['escrivaninha'])

/** O que o quintal em L repete nos dois pedaços; o resto (o poço, o forno, o varal, o galinheiro) é um só. */
const REPETEM_NO_QUINTAL: ReadonlySet<string> = new Set(['horta', 'canteiroDeFlores', 'bancoDePraca'])

/**
 * O quintal em volta da casa (em L ou em U): cada pedaço reto dele é mobiliado como uma sala. Inteiro, ele ia pelo
 * recorte e as peças se juntavam num canto, com o lado comprido vazio (24/12/2026). `null` = nenhum pedaço serviu.
 */
export function* mobiliarOQuintalEmL(mapa: MapaDaGrade, casa: Region, g: GradeDaSala, planta: PlantaGerada, k: number, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDaSalaDoComodo): EmFatias<SalaMobiliada | null> {
  const { casas } = planta.comodos[k]
  let tudo: SalaMobiliada | null = null
  for (const [n, pedaco] of retangulosDo(casas, g.colunas).entries()) {
    const sala = salaDoComodo(casa, g, planta, k, pedaco)
    const feita = sala === null ? null : yield* mobiliarComoSala(mapa, sala, modelo, comodo, { ...pedido, semente: pedido.semente + n * TENTATIVAS_POR_COMODO })
    if (feita === null) continue
    if (tudo === null) {
      tudo = feita
      continue
    }
    const jaTem: ReadonlySet<string> = new Set(tudo.arranjo.pecas.map((p) => p.tipo))
    const novas = comOQueEstavaEmCima(feita.arranjo.pecas, (p) => !jaTem.has(p.tipo) || REPETEM_NO_QUINTAL.has(p.tipo))
    tudo = { ...tudo, arranjo: { ...tudo.arranjo, pecas: [...tudo.arranjo.pecas, ...novas] } }
  }
  return tudo
}

/**
 * Uma conta que respira: cada `yield` é um ponto em que quem chama pode devolver a vez à tela. Um cômodo grande leva até
 * 8 tentativas, e inteiro ele segurava a tela por meio segundo na casa de 31x15 (24/12/2026).
 */
export type EmFatias<T> = Generator<undefined, T>

/** A mesma conta de uma vez só, para quem não tem tela esperando. */
export function deUmaVez<T>(conta: EmFatias<T>): T {
  for (;;) {
    const passo = conta.next()
    if (passo.done === true) return passo.value
  }
}

export interface PedidoDaSalaDoComodo extends PedidoDoComodo {
  readonly ajustes?: AjustesDoAcabamento
  /** A casa que o dono já aprovou (`casasAprovadas.ts`): os móveis dela não passam pelas regras de depois. */
  readonly aprovada?: boolean
}

export interface SalaMobiliada {
  readonly recorte: GradeDaSala
  /** `pecas` já com o acabamento, na ordem em que vão ao mapa. */
  readonly arranjo: Arranjo
}

/**
 * As variantes do cômodo, uma por tentativa: a do programa e depois as que servem ao tamanho dele. A casa inteira num
 * cômodo e as camas em fila ficam de fora (24/12/2026: a esteira de dormir da casa de um cômodo aparecia, solta, na sala
 * da casa de família), a não ser que o programa as peça.
 */
function variantesDasTentativas(recorte: GradeDaSala, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, { epoca, padrao }: PedidoDoComodo): string[] {
  // O quintal da cidade não cai no da base, que tem o poço.
  if (comodo.variante === QUINTAL_SEM_POCO) return [comodo.variante]
  const outras = variantesQueServem(recorte, modelo, epoca, padrao).filter((v) => v.foraDoSorteio !== true && !FORA_DA_PLANTA.has(v.id))
  return [comodo.variante, ...outras.map((v) => v.id)]
}

/**
 * As casas coladas às portas do cômodo, como se um móvel já estivesse nelas: quem entra precisa de onde pisar (24/12/2026:
 * a cama de casal e a cadeira a mais paravam ali).
 */
const frentesDasPortas = (g: GradeDaSala): ContextoDaPosicao['outras'] =>
  [...new Set(g.portas.flatMap((p) => p.frente[0] ?? []))].map((i) => {
    const meio = { x: g.quadro.origem.x + ((i % g.colunas) + 0.5) * g.lado, y: g.quadro.origem.y + (Math.floor(i / g.colunas) + 0.5) * g.lado }
    return { ...doQuadroAoMundo(g.quadro, meio), largura: g.lado, altura: g.lado, giro: g.quadro.giro }
  })

/** O que barra uma peça nova neste cômodo: as paredes, as portas e a frente delas, o que já estava e as outras peças. */
const ondeCabe = (recorte: GradeDaSala, fixos: ContextoDaPosicao['outras']): OndeFicamAsCamas => {
  const cx = contextoDaGrade(recorte)
  return { contexto: cx === null ? null : { ...cx, lado: recorte.lado, outras: [...fixos, ...frentesDasPortas(recorte)] }, lado: recorte.lado, naoBarra: (p) => p.emCima === true || ehMovelDoChao(p.tipo) || ehMovelDeCimaDaMesa(p.tipo) }
}

/** As faltas de quem tirou móvel demais: um a mais na parede resolve. */
const CHAO_VAZIO: ReadonlySet<string> = new Set(['ocupacaoMinima', 'maiorVazio'])

export interface PedidoDaMesa {
  readonly pede: number
  /** A cadeira que se soma quando a mesa ainda não tem nenhuma. */
  readonly cadeira: TipoMobilia
  /** Os móveis de parede que enchem o cômodo que perdeu cadeiras. */
  readonly apoio: readonly TipoMobilia[]
  readonly epoca: PedidoDoComodo['epoca']
}

/**
 * O cômodo com `pede` lugares à mesa (`mesaDaCasa.ts`), já com as paredes no mapa, e as cadeiras dos dois lados dela. O
 * que sobra ou falta se acerta só quando toda cadeira continua à mão e a régua do Mobiliar não acusa nada a mais: senão
 * o cômodo fica como estava.
 */
export function* comAMesaDaCasa(mapa: MapaDaGrade, sala: Region, modelo: ModeloDeInterior, feita: SalaMobiliada, { pede, cadeira, apoio, epoca }: PedidoDaMesa): EmFatias<SalaMobiliada> {
  const comSala: MapaDaGrade = { ...mapa, regions: [...mapa.regions, sala] }
  const fixos = objetosDaSala(comSala, sala).map((p) => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 }))
  const { recorte, arranjo } = feita
  const cabem = ondeCabe(recorte, fixos)
  /** Quantas faltas o cômodo tem com estas peças, quantos assentos sem chegada, e se todas são de chão vazio demais. */
  const conferir = (pecas: readonly PecaPosta[]): { readonly faltas: number; readonly longe: number; readonly soVazio: boolean } => {
    const moveis = pecas.map((p, n) => movelDaPeca(p, mapa.grid, `conta-${n}`, recorte.piso))
    const daRegua = ehModeloDaRegua(modelo.id) ? (conferirSala({ mapa: { ...comSala, props: [...comSala.props, ...moveis] }, salaId: sala.id, modelo: modelo.id, epoca }) ?? []) : []
    const longe = assentosSemChegada(comSala, sala, moveis).size
    return { faltas: daRegua.length + longe, longe, soVazio: longe === 0 && daRegua.every((f) => CHAO_VAZIO.has(f.regra)) }
  }
  const antes = conferir(arranjo.pecas)
  /** Não piora o cômodo; e uma falta da régua a menos não paga um assento a que ninguém chega. */
  const serve = (conta: { readonly faltas: number; readonly longe: number }): boolean => conta.faltas <= antes.faltas && conta.longe <= antes.longe
  function* pronta(pecas: readonly PecaPosta[]): EmFatias<SalaMobiliada> {
    for (const emVolta of jeitosDasCadeiras(pecas, cabem)) {
      const conta = conferir(emVolta)
      yield
      if (serve(conta)) return { ...feita, arranjo: { ...arranjo, pecas: emVolta } }
    }
    return { ...feita, arranjo: { ...arranjo, pecas } }
  }
  const distancia = (n: number): number => Math.abs(n - pede)
  const atual = mesaPrincipal(arranjo.pecas, recorte.lado)?.lugares ?? 0
  // Do certo para o mais perto dele que couber, e só o que melhora.
  for (const n of Array.from({ length: Math.max(pede, atual) }, (_, k) => k + 1).filter((n) => distancia(n) < distancia(atual)).sort((a, b) => distancia(a) - distancia(b))) {
    for (const jeito of jeitosDaMesa(arranjo.pecas, n, cadeira, cabem)) {
      const pecas = semTapeteSolto(recorte, comOQueSaiu(arranjo.pecas, jeito))
      const conta = conferir(pecas)
      yield
      if (serve(conta)) return yield* pronta(pecas)
      if (!conta.soVazio) continue
      for (const cheio of comMaisUmNaParede(pecas, apoio, cabem)) {
        const comApoio = conferir(cheio)
        yield
        if (serve(comApoio)) return yield* pronta(cheio)
      }
    }
  }
  return yield* pronta(arranjo.pecas)
}

/** As peças de depois, sem o que estava em cima de quem saiu. */
function comOQueSaiu(antes: readonly PecaPosta[], depois: readonly PecaPosta[]): PecaPosta[] {
  const sairam = antes.filter((p) => p.emCima !== true && !depois.includes(p))
  return depois.filter((p) => p.emCima !== true || !sairam.some((s) => embaixoDe(p, s) && !depois.some((q) => q.emCima !== true && embaixoDe(p, q))))
}

/** Os assentos do cômodo em que ninguém chega a pé da porta dele, pela conta de quem senta no jogo (`vida/assentos.ts`). */
function assentosSemChegada(mapa: MapaDaGrade, sala: Region, moveis: readonly Prop[]): ReadonlySet<string> {
  const daqui = new Set(moveis.filter((p) => p.mobilia !== undefined && usoDoObjeto(p.mobilia)?.lugares !== undefined).map((p) => p.id))
  if (daqui.size === 0) return daqui
  const doJogo = { ...createEmptyMap('conta', '', 1, 1, mapa.grid), regions: mapa.regions, walls: mapa.walls, props: [...mapa.props, ...moveis] }
  const sentam = new Set(lugaresDoPiso(doJogo, sala.piso ?? 0).map((l) => l.objeto))
  for (const a of assentosDaSala(doJogo, sala.id)) sentam.delete(a.objeto)
  return new Set([...sentam].filter((id) => daqui.has(id)))
}

/**
 * Mobilia o cômodo pelos passos do Mobiliar: a variante do programa primeiro, depois as outras que servem. Para no
 * primeiro arranjo sem falta na régua dele e com todo assento à mão; sem nenhum, fica o de menos faltas, sem o assento a
 * que não se chega. `mapa` já tem as paredes da planta. O jantar usa o modelo da sala de estar, e quem o arruma é a
 * planta: a mesa no meio, sem o grupo da sala. No jantar rico pequeno a mesa de banquete não cabe, e da 2ª tentativa em
 * diante a mesa é a da casa média. O cômodo de trabalho alterna com o arranjo da planta (`mobiliaDoComodo.ts`), que
 * encosta caixas e barris na parede vazia: a oficina de uma bancada só ficava com o meio nu. O quintal, não.
 */
export function* mobiliarComoSala(mapa: MapaDaGrade, sala: Region, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDaSalaDoComodo): EmFatias<SalaMobiliada | null> {
  const comSala: MapaDaGrade = { ...mapa, regions: [...mapa.regions, sala] }
  const recorte = gradeDaSala(comSala, sala.id)
  if (recorte === null) return null
  const { epoca, padrao } = pedido
  const fixos = objetosDaSala(comSala, sala).map((p) => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 }))
  const jantar = comodo.uso === 'jantar'
  // O quintal já tem a horta, o poço e a lenha dele: caixas e barris de apoio encostados no muro eram tralha.
  const deTrabalho = ANEXOS_DE_TRABALHO.has(comodo.uso) && (comodo.uso !== 'quintal' || pedido.aprovada === true)
  const variantes = variantesDasTentativas(recorte, modelo, comodo, pedido)
  const daRegua = ehModeloDaRegua(modelo.id) ? modelo.id : null
  let melhor: { feita: SalaMobiliada; faltas: number; semChegada: ReadonlySet<number> } | null = null
  for (let t = 0; t < TENTATIVAS_POR_COMODO; t += 1) {
    const semente = pedido.semente + t
    const daPlanta = jantar || (deTrabalho && t % 2 === 1)
    const arranjo = daPlanta ? mobiliarOComodo(recorte, modelo, comodo, { epoca, padrao: t > 0 && padrao === 'rico' ? 'medio' : padrao, semente, comApoio: deTrabalho }) : saidaDaVez(recorte, modelo, { epoca, padrao, variante: variantes[t % variantes.length] }, semente)
    yield
    const conferidas = conferirNoMundo(recorte, arranjo.pecas, arranjo.pecas.map((p) => ehMovelDoChao(p.tipo)), fixos, true).pecas
    const comMeio = comOMeioDaSala(recorte, conferidas, { modeloId: modelo.id, variante: arranjo.variante, epoca, padrao, semente, fixos, ...(jantar ? { semTipos: FORA_DO_JANTAR } : {}) })
    yield
    const comCamas = pedido.aprovada === true ? comMeio : comAsCamasCertas(comMeio, comodo.variante, ondeCabe(recorte, fixos))
    const pecas = acabarNoMundo(recorte, comCamas, { modeloId: modelo.id, variante: arranjo.variante, epoca, padrao, semente, fixos, ajustes: pedido.ajustes })
    yield
    const moveis = pecas.map((p, n) => movelDaPeca(p, mapa.grid, `conta-${n}`, recorte.piso))
    const props = [...comSala.props, ...moveis]
    const cercados = assentosSemChegada(comSala, sala, moveis)
    yield
    const semMesa = jantar && !pecas.some((p) => usoDoObjeto(p.tipo)?.papel === 'mesa')
    const faltas = (daRegua === null ? 0 : (conferirSala({ mapa: { ...comSala, props }, salaId: sala.id, modelo: daRegua, epoca })?.length ?? 0)) + (semMesa ? JANTAR_SEM_MESA : 0) + cercados.size + (pedido.aprovada === true ? 0 : faltasDeCama(pecas, comodo.variante, recorte.lado))
    if (melhor === null || faltas < melhor.faltas) melhor = { feita: { recorte, arranjo: { ...arranjo, pecas } }, faltas, semChegada: new Set(moveis.flatMap((p, n) => (cercados.has(p.id) ? [n] : []))) }
    if (faltas === 0) break
    yield
  }
  if (melhor === null) return null
  const { feita, semChegada } = melhor
  const pecas = semTapeteSolto(recorte, comOQueEstavaEmCima(feita.arranjo.pecas, (_, n) => !semChegada.has(n)))
  return pecas.length === feita.arranjo.pecas.length ? feita : { ...feita, arranjo: { ...feita.arranjo, pecas } }
}
