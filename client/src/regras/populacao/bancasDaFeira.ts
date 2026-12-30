import { criarMovel } from '../../lib/doMobilia/catalogo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { lugarDaZona } from '../../lib/vida/gente/pedaco'
import { dentroDaSala, noPedaco, salaDaVida, type SalaDaVida, salaOnde } from '../../lib/vida/sala'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import type { ArrumacaoGuardada } from '../../types/mapa/festaNoMapa'
import type { ManchaDeGente } from '../../types/mapa/manchaDeGente'
import { BANCAS_DA_FEIRA } from '../../types/populacao'
import { casinhaDe, comodoFechado, type EspacoDoPiso, espacoDoPiso } from '../moradia/espacoDeParedes'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import { comGuardadas, guardadaDe, temOLugar } from './arrumacaoGuardada'
import type { ZonasDaCampanha } from './efetivo'
import { bancasPorSala, USO_DA_FEIRA } from './eventos'
import { casasDaMancha, ehRua, pontoNaPintura } from './rua/mancha'
import { areaDaRua, ruaViva } from './rua/ruaViva'
import { type Caixa, caixaDoObjeto, frenteDasPortas, ocupado, seTocam, tapaUmaBoca, vaoNaRua } from './vaoLivre'

/*
 * AS BANCAS DA FEIRA (Cidade viva, parte 2, B8, 27/12/2026): com a feira ligada, cada Sala do Comércio ganha umas barracas em fileira; ao
 * desligar, elas saem. São objetos de verdade do mapa (`MapData.props`), e `MapData.bancasDaFeira` guarda só quais são da feira. Dentro de
 * casa e de loja, nunca: no Mercado que tem lojinhas feitas de paredes, elas ficam do lado de fora das paredes. A cama ou o balcão que ninguém
 * usa não conta. Sem um vão livre, nenhuma. Puro: quem aplica nas cenas, fora do Ctrl+Z, é `stores/bancasDaFeira.ts`.
 *
 * O mestre arruma a feira (move uma banca, apaga outra), e tirar a rua ou a Sala dela não pode perder isso: a mudança roda também nos mapas do
 * Ctrl+Z, e cada um só perde as bancas que ELE não quer mais. Desfazer devolve as mesmas, nos mesmos lugares. A feira desligada também as
 * guarda (`arrumacaoGuardada.ts`), e religada no mesmo lugar põe as mesmas; mudar "Bancas por sala" só soma ou tira as últimas.
 *
 * A rua pintada do Comércio (B5) também ganha as dela, nas casas da rua, uma fileira a cada tanto de casas: a pintura cresce traço a traço,
 * e as bancas que faltam vêm com ela, sem mexer nas que o mestre já arrumou.
 */

/** As que se revezam na fileira. São peças do catálogo que "atendem" (`lib/vida/jeitos/moveis.ts`), então a gente faz fila nelas. */
const TIPOS_DE_BANCA = ['barraca', 'bancaDeFrutas', 'barracaDeEspeciarias'] as const satisfies readonly TipoMobilia[]
const EH_BANCA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(TIPOS_DE_BANCA)

/** O vão que a fileira pede, em casas: em volta (e entre uma e outra) e na frente, onde fica a fila. */
const LIVRE_EM_VOLTA_CASAS = 1
const LIVRE_NA_FRENTE_CASAS = 3
/** Atrás e na frente da fileira, em casas. Na rua o vão encolhe até caber: a rua de 4 casas de largura também tem banca. */
interface Vao {
  readonly atras: number
  readonly frente: number
}
const VAO_DA_SALA: Vao = { atras: LIVRE_EM_VOLTA_CASAS, frente: LIVRE_NA_FRENTE_CASAS }
const MENOR_FRENTE_CASAS = 2
const VAOS_DA_RUA: readonly Vao[] = [VAO_DA_SALA, { atras: 0, frente: LIVRE_NA_FRENTE_CASAS }, { atras: 0, frente: MENOR_FRENTE_CASAS }]
/** A parede da casa ao lado passa bem na beira da rua: o vão rente a ela, com este recuo em casas, ainda está livre. */
const RECUO_DO_VAO_CASAS = 0.05
/** Na rua, uma fileira a cada tantas casas, até o máximo de fileiras (`BANCAS_DA_FEIRA.fileirasNaRua`). */
export const CASAS_POR_FILEIRA = 120
/** Os lugares que se tentam, dos mais perto do meio da sala para fora: a sala enorme não paga por todas as casas dela. */
const LUGARES_TENTADOS = 2500

/** `BancasNaSala.casas` de quando a pintura mudou: nenhuma rua tem zero casas, então o vigia olha essa de novo. */
const POR_CONFERIR = 0

/** O ponto está na rua: fora de todo cômodo fechado por paredes. */
type NaRua = (piso: number, x: number, y: number) => boolean

/** Quem responde `NaRua` nesta cena; cada cômodo é medido uma vez só. */
function ruaDaCena(map: MapData): NaRua {
  const pisos = new Map<number, { readonly espaco: EspacoDoPiso; readonly fechadas: Set<number> }>()
  return (piso, x, y) => {
    const { espaco, fechadas } = pisos.get(piso) ?? { espaco: espacoDoPiso(map, piso), fechadas: new Set<number>() }
    pisos.set(piso, { espaco, fechadas })
    const casinha = casinhaDe(espaco, x, y)
    if (fechadas.has(casinha)) return false
    const comodo = comodoFechado(espaco, casinha)
    for (const c of comodo ?? []) fechadas.add(c)
    return comodo === null
  }
}

/** Um pedaço da Sala está na rua: ela é a praça em volta das lojinhas, e não a loja. */
function temRua(map: MapData, salaId: string, naRua: NaRua): boolean {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) return false
  const [xs, ys] = [sala.points.map((p) => p.x), sala.points.map((p) => p.y)]
  const meia = map.grid / 2
  for (let y = (Math.floor(Math.min(...ys) / meia) + 0.5) * meia; y < Math.max(...ys); y += meia) {
    for (let x = (Math.floor(Math.min(...xs) / meia) + 0.5) * meia; x < Math.max(...xs); x += meia) {
      if (pointInPolygonInclusive({ x, y }, sala.points) && naRua(pisoDe(sala), x, y)) return true
    }
  }
  return false
}

/** As Salas em que há uma loja aberta, com as de dentro e as dos outros andares. */
function salasComLoja(map: MapData): ReadonlySet<string> {
  return new Set(moradiaDaCena(map).lojas.flatMap(({ lugar }) => (lugar?.partes ?? []).flatMap((p) => (p.tipo === 'sala' ? p.salas.map((s) => s.id) : []))))
}

/** Quantas bancas a zona quer em cada lugar, sem olhar se ele virou casa ou loja: a conta barata, que roda em cada mapa do Ctrl+Z. */
function pedidasPelaZona(map: MapData, zonas: ZonasDaCampanha): Map<string, number> {
  const pedidas = new Map<string, number>()
  for (const area of map.gente ?? []) {
    const achada = area.zona === undefined ? undefined : zonas.get(area.zona)
    if (achada?.emEvento === undefined || achada.zona.uso !== USO_DA_FEIRA) continue
    const quantas = bancasPorSala(achada.emEvento)
    if (quantas > 0 && temOLugar(map, area.sala)) pedidas.set(area.sala, quantas)
  }
  return pedidas
}

/** Quantas bancas a feira quer em cada Sala agora. A casa com moradores e a loja aberta ficam fora: nelas já mora ou trabalha alguém. */
export function bancasPedidas(map: MapData, zonas: ZonasDaCampanha): ReadonlyMap<string, number> {
  // A casa sem loja já saiu daqui, como para a gente de fundo.
  const pedidas = pedidasPelaZona(semGenteNasCasas(map), zonas)
  if (pedidas.size === 0) return pedidas
  const naRua = ruaDaCena(map)
  for (const sala of salasComLoja(map)) if (pedidas.has(sala) && !temRua(map, sala, naRua)) pedidas.delete(sala)
  for (const { loja, lugar, posto } of moradiaDaCena(map).lojas) {
    const balcao = lugar?.balcoes.find((b) => b.id === (posto?.propId ?? loja.balcao))
    // O balcão sem parede em volta: a loja é a própria Sala dele.
    const sala = balcao !== undefined && naRua(pisoDe(balcao), balcao.x, balcao.y) ? salaOnde(map, balcao, pisoDe(balcao)) : null
    if (sala !== null) pedidas.delete(sala)
  }
  return pedidas
}

/** A fileira não cabe: `vao` é ela com o que fica livre em volta, e `bancas` são as peças postas nele. */
type Tapado = (vao: Caixa, bancas: readonly Prop[]) => boolean

interface Fileira {
  readonly bancas: readonly Prop[]
  /** As bancas e a fila na frente delas: a fileira seguinte não entra aqui. */
  readonly ocupa: Caixa
}

/**
 * Quem procura lugar para fileiras de `n` bancas, do vão livre mais perto do meio da Sala para fora, todas de frente para baixo; `null` = não
 * cabe (mais nenhuma). A pergunta seguinte continua de onde a outra parou: o que já não servia segue sem servir. `naRua`: só do lado de fora
 * das paredes; `null` = em qualquer vão.
 */
function procurarFileiras(map: MapData, sala: SalaDaVida, tapado: Tapado, naRua: NaRua | null, n: number, { atras, frente: naFrente }: Vao, novoId: () => string): () => Fileira | null {
  const g = map.grid
  const moldes = Array.from({ length: n }, (_, k) => criarMovel(TIPOS_DE_BANCA[k % TIPOS_DE_BANCA.length] ?? 'barraca', { x: 0, y: 0 }, g, ''))
  const volta = LIVRE_EM_VOLTA_CASAS * g
  const largura = moldes.reduce((soma, m) => soma + m.width, 0) + volta * (n - 1)
  const fundo = Math.max(...moldes.map((m) => m.height))
  const { points } = sala.sala
  const [x1, x2] = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))]
  const [y1, y2] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))]
  const meio = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }
  const lugares: { x: number; frente: number; longe: number }[] = []
  const noLugar = (x: number, frente: number): boolean => {
    const centro = { x: x + largura / 2, y: frente - fundo / 2 }
    return noPedaco(sala, centro) && (sala.rua === undefined || dentroDaSala(sala, centro))
  }
  // As bancas caem nas casas da grade, como as que o mestre põe.
  for (let x = Math.ceil(x1 / g) * g + volta; x + largura + volta <= x2; x += g) {
    for (let frente = Math.ceil(y1 / g) * g + atras * g + fundo; frente + naFrente * g <= y2; frente += g) {
      // A caixa da rua comprida é quase toda de fora: sem este corte, os lugares tentados acabavam antes de chegar nela.
      if (noLugar(x, frente)) lugares.push({ x, frente, longe: Math.hypot(x + largura / 2 - meio.x, frente - fundo / 2 - meio.y) })
    }
  }
  lugares.sort((a, b) => a.longe - b.longe || a.frente - b.frente || a.x - b.x)
  const postasEm = ({ x, frente }: { x: number; frente: number }): Prop[] => {
    let esquerda = x
    return moldes.map((m) => {
      const banca = { ...m, x: esquerda + m.width / 2, y: frente - m.height / 2 }
      esquerda += m.width + volta
      return banca
    })
  }
  const servem = ({ x, frente }: { x: number; frente: number }): boolean => {
    const centro = { x: x + largura / 2, y: frente - fundo / 2 }
    const vao = { x1: x - volta, y1: frente - fundo - atras * g, x2: x + largura + volta, y2: frente + naFrente * g }
    const recuo = RECUO_DO_VAO_CASAS * g
    if (sala.rua !== undefined) return vaoNaRua(sala, vao) && !tapado({ x1: vao.x1 + recuo, y1: vao.y1 + recuo, x2: vao.x2 - recuo, y2: vao.y2 - recuo }, postasEm({ x, frente }))
    // A zona que só tem um pedaço da Sala põe as bancas inteiras nele.
    if (sala.pedaco !== undefined && !vaoNaRua(sala, { x1: x, y1: frente - fundo, x2: x + largura, y2: frente })) return false
    // Nenhuma parede corta o vão, então o meio dele diz se todo ele está na rua.
    return dentroDaSala(sala, centro) && !tapado(vao, postasEm({ x, frente })) && salaOnde(map, centro, sala.piso) === sala.sala.id && (naRua === null || naRua(sala.piso, centro.x, centro.y))
  }
  let proximo = 0
  return () => {
    for (; proximo < Math.min(lugares.length, LUGARES_TENTADOS); proximo += 1) {
      const lugar = lugares[proximo]
      if (lugar === undefined || !servem(lugar)) continue
      proximo += 1
      const bancas = postasEm(lugar).map((b): Prop => ({ ...b, id: novoId(), ...(sala.piso === 0 ? {} : { piso: sala.piso }) }))
      return { bancas, ocupa: { x1: lugar.x, y1: lugar.frente - fundo, x2: lugar.x + largura, y2: lugar.frente + naFrente * g } }
    }
    return null
  }
}

const ehBanca = (p: Prop): boolean => p.mobilia !== undefined && EH_BANCA.has(p.mobilia)

/** Quantas barracas de feira a Sala tem, da feira ou do mestre, fora as de `menos`. */
const barracasNaSala = (map: MapData, sala: SalaDaVida, menos: readonly string[] = []): number =>
  mapaDoPiso(map, sala.piso).props.filter((p) => ehBanca(p) && !menos.includes(p.id) && dentroDaSala(sala, p)).length

/** Uma fileira de até `quantas` bancas novas na Sala; menos, se não couberem todas. */
function filaNaSala(map: MapData, sala: SalaDaVida, quantas: number, naRua: NaRua | null, novoId: () => string): readonly Prop[] {
  if (quantas <= 0) return []
  const tapado = ocupado(map, sala)
  for (let n = quantas; n > 0; n -= 1) {
    const achada = procurarFileiras(map, sala, tapado, naRua, n, VAO_DA_SALA, novoId)()
    if (achada !== null) return achada.bancas
  }
  return []
}

/** As bancas novas do lugar: as que faltam para `pedidas`, contando as barracas que o mestre já tinha ali e as `postas` pela feira. */
function bancasDoLugar(map: MapData, sala: SalaDaVida, pedidas: number, postas: readonly string[], naRua: NaRua | null, novoId: () => string): readonly Prop[] {
  if (sala.rua !== undefined) return bancasDaRua(map, sala, sala.rua.quantas, pedidas, postas, novoId)
  return filaNaSala(map, sala, pedidas - postas.length - barracasNaSala(map, sala, postas), naRua, novoId)
}

/** Quantas bancas a feira quer numa rua de `casas` casas: `porFileira` a cada tanto de casas. */
const quantasNaRua = (porFileira: number, casas: number): number => porFileira * Math.min(BANCAS_DA_FEIRA.fileirasNaRua, Math.max(1, Math.round(casas / CASAS_POR_FILEIRA)))

/**
 * As bancas que faltam na rua, em fileiras de até `porFileira`, contando as `postas` pela feira (a que o mestre apagou também: ela não volta)
 * e as barracas do mestre.
 */
function bancasDaRua(map: MapData, sala: SalaDaVida, casas: number, porFileira: number, postas: readonly string[], novoId: () => string): Prop[] {
  let faltam = quantasNaRua(porFileira, casas) - postas.length - barracasNaSala(map, sala, postas)
  if (faltam <= 0) return []
  const chao = ocupado(map, sala)
  // A fila na frente da banca que já está lá também é dela.
  const filas = mapaDoPiso(map, sala.piso).props.filter((p) => ehBanca(p) && (p.rotation ?? 0) === 0).map(caixaDoObjeto).map((c) => ({ ...c, y2: c.y2 + MENOR_FRENTE_CASAS * map.grid }))
  const portas = frenteDasPortas(map, sala.piso)
  const novas: Fileira[] = []
  const tapado: Tapado = (vao, bancas) =>
    filas.some((f) => seTocam(f, vao)) || novas.some((f) => seTocam(f.ocupa, vao)) || chao(vao) ||
    bancas.map(caixaDoObjeto).some((b) => portas.some((p) => seTocam(p, b)) || tapaUmaBoca(chao, b, map.grid))
  for (let n = Math.min(porFileira, faltam); n > 0; n -= 1) {
    for (const vao of VAOS_DA_RUA) {
      if (faltam < n) break
      const proxima = procurarFileiras(map, sala, tapado, null, n, vao, novoId)
      while (faltam >= n) {
        const achada = proxima()
        if (achada === null) break
        novas.push(achada)
        faltam -= n
      }
    }
  }
  return novas.flatMap((f) => f.bancas)
}

/** O que a rua tinha quando a feira procurou lugar nela: as casas e a pintura. `null` = o lugar é uma Sala. */
interface RuaDaConta {
  readonly casas: number
  readonly mancha: ManchaDeGente
}

function ruaDaConta(map: MapData, id: string): RuaDaConta | null {
  const mancha = areaDaRua(map, id)
  return mancha === null ? null : { mancha, casas: ruaViva(map, id)?.quantas ?? 0 }
}

/** O lugar em que a feira queria mais bancas do que couberam. A que o mestre apagou conta como posta: ele a tirou porque quis. */
export interface FaltaDeVao {
  readonly sala: string
  readonly pediu: number
  readonly coube: number
}

/** Os lugares em que faltou vão para as bancas, com as barracas que o mestre já tinha ali descontadas do pedido. */
export function faltasDeVao(map: MapData): FaltaDeVao[] {
  return (map.bancasDaFeira ?? []).flatMap(({ sala: id, pedidas, ids, casas }) => {
    const sala = salaDaVida(map, id)
    if (sala === null) return []
    // A anotação de antes do tamanho da rua é de uma fileira só.
    const querem = sala.rua === undefined || casas === undefined ? pedidas : quantasNaRua(pedidas, casas === POR_CONFERIR ? sala.rua.quantas : casas)
    const pediu = querem - barracasNaSala(map, sala, ids)
    return pediu > ids.length ? [{ sala: id, pediu, coube: ids.length }] : []
  })
}

/** As Salas em que a feira quis bancas e nenhuma coube. A que já tinha barracas do mestre não está aqui. */
export function salasSemVao(map: MapData): string[] {
  return (map.bancasDaFeira ?? []).flatMap(({ sala: id, ids }) => {
    const sala = ids.length === 0 ? salaDaVida(map, id) : null
    return sala === null || barracasNaSala(map, sala) > 0 ? [] : [id]
  })
}

/** As bancas que a feira guardou deste lugar, prontas para voltar: a que ficou fora dele (a parede mudou) procura outro vão, ou não volta. */
function bancasQueVoltam(map: MapData, sala: SalaDaVida, { feira, props }: Extract<ArrumacaoGuardada, { evento: 'feira' }>, naRua: NaRua | null, novoId: () => string): { readonly posta: BancasNaSala; readonly bancas: readonly Prop[] } {
  const cabe = (p: Prop): boolean => pisoDe(p) === sala.piso && dentroDaSala(sala, p)
  const [ficam, fora] = [props.filter(cabe), props.filter((p) => !cabe(p))]
  if (fora.length === 0) return { posta: feira, bancas: props }
  const deFora = new Set(fora.map((p) => p.id))
  const semElas = feira.ids.filter((id) => !deFora.has(id))
  const lugares = bancasDoLugar({ ...map, props: [...map.props, ...ficam] }, sala, feira.pedidas, semElas, naRua, novoId)
  const mudaram = fora.flatMap((p, i): Prop[] => {
    const lugar = lugares[i]
    if (lugar === undefined) return []
    const { piso: _antes, ...resto } = p
    return [{ ...resto, x: lugar.x, y: lugar.y, ...(lugar.piso === undefined ? {} : { piso: lugar.piso }) }]
  })
  return { posta: { ...feira, ids: [...semElas, ...mudaram.map((p) => p.id)] }, bancas: [...ficam, ...mudaram] }
}

/** O que faz de um lugar uma casa ou uma loja. */
type ChaoDaCena = Pick<MapData, 'moradia' | 'walls' | 'regions'>

/** Um lugar cujas bancas saem. */
interface LugarSemFeira {
  readonly sala: string
  /** A zona ainda as pede ali, mas neste chão o lugar virou casa ou loja; `null` = a zona não as pede mais. */
  readonly virouCasa: ChaoDaCena | null
}

/** O que muda nas bancas de uma cena. */
export interface MudancaDasBancas {
  readonly tira: readonly LugarSemFeira[]
  /** As bancas que o lugar ganha, e a anotação dele. `volta` = o que ele guardava da última feira, e que volta aqui; `null` = bancas novas. */
  readonly poe: readonly { readonly posta: BancasNaSala; readonly bancas: readonly Prop[]; readonly rua: RuaDaConta | null; readonly volta: ArrumacaoGuardada | null }[]
  /** O lugar que já tem as dele e quer outro número, ou a rua pintada que mudou de tamanho: as que ele ganha e as que saem, sem mexer nas outras. */
  readonly mais: readonly { readonly sala: string; readonly pedidas: number; readonly bancas: readonly Prop[]; readonly saem: readonly string[]; readonly rua: RuaDaConta | null }[]
}

/**
 * A feira procura lugar de novo nesta rua? Só a que mudou de tamanho desde a última vez. A anotação sem o tamanho é de mapa de antes dele: as
 * bancas de lá abrem como estavam, até a pintura mudar, e só a feira que não tinha posto nenhuma tenta de novo.
 */
function ruaPorConferir(map: MapData, { sala: id, pedidas, ids, casas }: BancasNaSala, rua: RuaDaConta | null): boolean {
  if (rua === null || casas !== undefined) return casas !== rua?.casas
  const sala = ids.length === 0 ? salaDaVida(map, id) : null
  return sala !== null && barracasNaSala(map, sala) < pedidas
}

/**
 * O que falta para a cena ter as bancas que a feira quer; `null` = nada. A Sala com o número certo fica como está: a banca que o mestre
 * moveu fica onde ele a pôs, e a que ele apagou não volta. A rua pintada que mudou de tamanho só ganha as que faltam. O lugar que guardou a
 * arrumação volta com o número de bancas que tinha: se agora o mestre quer outro, a conferida seguinte acerta.
 */
export function bancasQueFaltam(map: MapData, zonas: ZonasDaCampanha, novoId: () => string): MudancaDasBancas | null {
  const [pedidas, pelaZona] = [bancasPedidas(map, zonas), pedidasPelaZona(map, zonas)]
  const postas = map.bancasDaFeira ?? []
  const tira = postas.filter((b) => !pedidas.has(b.sala)).map((b): LugarSemFeira => ({ sala: b.sala, virouCasa: pelaZona.has(b.sala) ? map : null }))
  const faltam = [...pedidas].filter(([sala]) => !postas.some((b) => b.sala === sala))
  const mudaram = postas.flatMap((posta) => {
    const [querem, rua] = [pedidas.get(posta.sala), ruaDaConta(map, posta.sala)]
    return querem !== undefined && (querem !== posta.pedidas || ruaPorConferir(map, posta, rua)) ? [{ posta, rua, querem }] : []
  })
  if (tira.length === 0 && faltam.length === 0 && mudaram.length === 0) return null
  const limpo = semAsBancasDe(map, new Set(tira.map(({ sala }) => sala)))
  const comLoja = salasComLoja(limpo)
  const naRua = ruaDaCena(limpo)
  const soNaRua = (sala: string): NaRua | null => (comLoja.has(sala) ? naRua : null)
  const lugarDaFeira = (sala: string): SalaDaVida | null => lugarDaZona(limpo, sala, (a) => a.zona !== undefined && zonas.get(a.zona)?.zona.uso === USO_DA_FEIRA)
  return {
    tira,
    poe: faltam.map(([sala, quantas]) => {
      const [lugar, rua, volta] = [lugarDaFeira(sala), ruaDaConta(limpo, sala), guardadaDe(limpo, 'feira', sala)]
      if (lugar !== null && volta !== null) return { ...bancasQueVoltam(limpo, lugar, volta, soNaRua(sala), novoId), rua, volta }
      const bancas = lugar === null ? [] : bancasDoLugar(limpo, lugar, quantas, [], soNaRua(sala), novoId)
      return { posta: { sala, pedidas: quantas, ids: bancas.map((b) => b.id), ...(rua === null ? {} : { casas: rua.casas }) }, bancas, rua, volta: null }
    }),
    mais: mudaram.map(({ posta, rua, querem }) => {
      const { sala, ids, pedidas: queria } = posta
      const lugar = lugarDaFeira(sala)
      if (lugar === null) return { sala, rua, pedidas: querem, bancas: [], saem: [] }
      const cabem = rua === null ? querem : quantasNaRua(querem, rua.casas)
      const saem = querem < queria ? ids.slice(Math.max(0, cabem - barracasNaSala(limpo, lugar, ids))) : []
      // A Sala só procura quando o mestre pede mais; a rua, também quando a pintura muda.
      const procura = rua === null ? querem > queria : saem.length === 0
      return { sala, rua, pedidas: querem, saem, bancas: procura ? bancasDoLugar(limpo, lugar, querem, ids, soNaRua(sala), novoId) : [] }
    }),
  }
}

function semAsBancasDe(map: MapData, salas: ReadonlySet<string>): MapData {
  const saem = (map.bancasDaFeira ?? []).filter((b) => salas.has(b.sala))
  if (saem.length === 0) return map
  const ids = new Set(saem.flatMap((b) => b.ids))
  const { bancasDaFeira = [], ...resto } = map
  const ficam: BancasNaSala[] = bancasDaFeira.filter((b) => !salas.has(b.sala))
  return { ...resto, props: ids.size === 0 ? map.props : map.props.filter((p) => !ids.has(p.id)), ...(ficam.length === 0 ? {} : { bancasDaFeira: ficam }) }
}

/** "Arrumar de novo": as bancas desta cena postas outra vez, como se a feira começasse agora. Sem bancas aqui, o MESMO mapa. */
export function bancasArrumadasDeNovo(map: MapData, zonas: ZonasDaCampanha, novoId: () => string): MapData {
  if (map.bancasDaFeira === undefined) return map
  const limpo = semAsBancasDe(map, new Set(map.bancasDaFeira.map((b) => b.sala)))
  const mudanca = bancasQueFaltam(limpo, zonas, novoId)
  return mudanca === null ? limpo : comMudancaDasBancas(limpo, mudanca, zonas)
}

/** A anotação de uma Sala, que não tem o tamanho da rua. */
function semCasas({ casas: _sai, ...posta }: BancasNaSala): BancasNaSala {
  return posta
}

const mesmoChao = (a: ChaoDaCena, b: ChaoDaCena): boolean => a.moradia === b.moradia && a.walls === b.walls && a.regions === b.regions

/**
 * O mapa com a mudança. Serve também aos mapas do Ctrl+Z, e cada um responde por si: o que ainda tem a feira naquele lugar guarda as bancas dele
 * como o mestre as arrumou (nada a mudar: o MESMO mapa); o que não a tem ali não ganha banca, e o que já as tem não as repete. Neles a rua pode
 * ter outra pintura: a que já tem as dela fica como está, e a que as ganha agora só fica com as que caem em casa pintada dali, até o vigia a
 * conferir.
 */
export function comMudancaDasBancas(map: MapData, { tira, poe, mais }: MudancaDasBancas, zonas: ZonasDaCampanha): MapData {
  const pedidas = pedidasPelaZona(map, zonas)
  const saem = tira.filter(({ sala, virouCasa }) => !pedidas.has(sala) || (virouCasa !== null && mesmoChao(virouCasa, map)))
  // Cada mapa guarda as bancas como estavam NELE. A que não coube não tem o que guardar.
  const guardadas = saem.flatMap(({ sala, virouCasa }): ArrumacaoGuardada[] => {
    const feira = virouCasa === null ? map.bancasDaFeira?.find((b) => b.sala === sala) : undefined
    return feira === undefined || feira.ids.length === 0 ? [] : [{ evento: 'feira', sala, feira, props: map.props.filter((p) => feira.ids.includes(p.id)) }]
  })
  const limpo = comGuardadas(semAsBancasDe(map, new Set(saem.map(({ sala }) => sala))), 'feira', guardadas, new Set())
  const bancasNovas: Prop[] = []
  const tiradas = new Set<string>()
  const crescem = new Map(mais.map((m) => [m.sala, m] as const))
  const postas = (limpo.bancasDaFeira ?? []).map((b) => {
    const m = crescem.get(b.sala)
    if (m === undefined || (m.rua !== null && areaDaRua(limpo, b.sala) !== m.rua.mancha)) return b
    const chegam = m.bancas.filter((banca) => !b.ids.includes(banca.id))
    bancasNovas.push(...chegam)
    for (const id of m.saem) tiradas.add(id)
    return { ...(m.rua === null ? semCasas(b) : { ...b, casas: m.rua.casas }), pedidas: m.pedidas, ids: [...b.ids.filter((id) => !m.saem.includes(id)), ...chegam.map((banca) => banca.id)] }
  })
  const novas = poe.filter(({ posta: { sala } }) => pedidas.has(sala) && !postas.some((b) => b.sala === sala)).map(({ posta, bancas, rua, volta }): BancasNaSala => {
    const daqui = guardadaDe(limpo, 'feira', posta.sala)
    if (daqui !== null && daqui !== volta) {
      bancasNovas.push(...daqui.props)
      return daqui.feira
    }
    const aqui = rua === null ? null : areaDaRua(limpo, posta.sala)
    const cabem = rua === null || aqui === null || aqui === rua.mancha ? bancas : bancas.filter((banca) => pontoNaPintura(aqui, banca))
    bancasNovas.push(...cabem)
    if (cabem === bancas && (rua === null || aqui !== null)) return posta
    const naoCabem = new Set(bancas.filter((banca) => !cabem.includes(banca)).map((banca) => banca.id))
    return { ...semCasas(posta), ids: posta.ids.filter((id) => !naoCabem.has(id)), ...(aqui === null ? {} : { casas: POR_CONFERIR }) }
  })
  if (novas.length === 0 && crescem.size === 0) return limpo
  const props = tiradas.size === 0 ? limpo.props : limpo.props.filter((p) => !tiradas.has(p.id))
  const comElas = { ...limpo, props: bancasNovas.length === 0 ? props : [...props, ...bancasNovas], bancasDaFeira: [...postas, ...novas] }
  return comGuardadas(comElas, 'feira', [], new Set(novas.map((b) => b.sala)))
}

/**
 * O pincel e a borracha de zona, no mesmo passo do Ctrl+Z: a banca da feira segue a rua que tem a casa dela agora, na mesma zona e andar. A que
 * ficou sem rua (apagada, ou pintada com outra zona) sai junto. A rua que se juntou a outra passa a ela todas as dela, as apagadas também; a que
 * foi cortada passa as que caem em cada pedaço. A que mudou fica por conferir. Desfazer devolve as bancas onde estavam.
 */
export function comBancasSoNaRua(antes: MapData, depois: MapData): MapData {
  const { bancasDaFeira } = depois
  if (bancasDaFeira === undefined || depois.gente === antes.gente) return depois
  const pecas = new Map(depois.props.map((p) => [p.id, p] as const))
  const saem = new Set<string>()
  const ficam = new Map(bancasDaFeira.map((b) => [b.sala, b] as const))
  for (const b of bancasDaFeira) {
    const [era, agora] = [areaDaRua(antes, b.sala), areaDaRua(depois, b.sala)]
    if (era === null || era === agora) continue
    const zona = antes.gente?.find((a) => a.sala === b.sala)?.zona
    const irmas = (depois.gente ?? []).filter(ehRua).filter((a) => a.zona === zona && pisoDe(a.mancha) === pisoDe(era))
    // Quem se juntou a outra deixou nela todas as casas, então a primeira diz qual é.
    const [coluna, linha] = casasDaMancha(era)[0] ?? [-1, -1]
    const herdeira = agora !== null ? b.sala : irmas.find((a) => pontoNaPintura(a.mancha, { x: (coluna + 0.5) * era.casa, y: (linha + 0.5) * era.casa }))?.sala
    const ruaDe = (id: string): string | undefined => {
      const banca = pecas.get(id)
      if (banca === undefined || pisoDe(banca) !== pisoDe(era) || !pontoNaPintura(era, banca)) return herdeira
      return irmas.find((a) => pontoNaPintura(a.mancha, banca))?.sala
    }
    const daqui = ficam.get(b.sala)
    if (agora === null) ficam.delete(b.sala)
    else if (daqui !== undefined) ficam.set(b.sala, { ...daqui, ids: daqui.ids.filter((id) => !b.ids.includes(id)), casas: POR_CONFERIR })
    for (const id of b.ids) {
      const rua = ruaDe(id)
      if (rua === undefined) saem.add(id)
      else {
        const dela = ficam.get(rua) ?? { sala: rua, pedidas: b.pedidas, ids: [] }
        ficam.set(rua, { ...dela, ids: [...dela.ids, id], casas: POR_CONFERIR })
      }
    }
  }
  const { bancasDaFeira: _antes, ...resto } = depois
  return { ...resto, props: saem.size === 0 ? depois.props : depois.props.filter((p) => !saem.has(p.id)), ...(ficam.size === 0 ? {} : { bancasDaFeira: [...ficam.values()] }) }
}

/** Quantas bancas da feira estão nas ruas pintadas desta zona; `sem-vao` = nenhuma coube; `null` = a feira não está em nenhuma delas. */
export function bancasNasRuas(map: MapData, zonaId: string): number | 'sem-vao' | null {
  if (map.bancasDaFeira === undefined) return null
  const ruas = new Set((map.gente ?? []).flatMap((a) => (a.zona === zonaId && a.mancha !== undefined ? [a.sala] : [])))
  const postas = map.bancasDaFeira.filter((b) => ruas.has(b.sala))
  if (postas.length === 0) return null
  const ids = new Set(postas.flatMap((b) => b.ids))
  // Sem banca dela e sem falta de vão: as barracas que o mestre já tinha ali bastam.
  if (ids.size === 0) return salasSemVao(map).some((id) => ruas.has(id)) ? 'sem-vao' : null
  return map.props.filter((p) => ids.has(p.id)).length
}
