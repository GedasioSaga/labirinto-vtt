/**
 * A OBRA DA CIDADE PRONTA (P35): ergue a planta no mapa com os gestos que o mestre faz à mão, na ordem ruas, bairros e muralha. O que
 * já está no mapa fica: a rua e o muro se partem onde há sala, parede, água ou objeto, e o bairro que cairia quase todo em cima deles
 * não nasce. Ela anda um passo por vez (`conta.worker.ts`), e cada leva traz só o que nasceu desde a outra. Pura.
 */
import type { FloorPiece, MapData } from '../../../types/map'
import type { BairroDoMapa, BlocoDoQuintal, CasaLeve, CidadeDoMapa, CidadePronta, MuralhaDoMapa } from '../../../types/mapa/cidade'
import type { MarDaCidade, TerraDoMar } from '../../../types/mapa/cidadeDoMar'
import type { EscolhasDosMoinhos, EstiloBranco } from '../../../types/mapa/estiloDaCidade'
import type { EscolhasDoImperio } from '../../../types/mapa/imperio'
import { mesmasObras } from '../imperio/pilhasDaCidade'
import { comAsPortasDasObras, portasPedidas, type PortaPedida } from '../imperio/portasDasObras'
import type { TerrenoDaCidade } from '../../../types/mapa/terrenoDaCidade'
import { gravarQuintal, idDoBloco, type PecaDoQuintal } from '../blocoDoQuintal'
import { blocosDepoisDoGesto, naOrdem } from '../blocosDoGesto'
import { LARGURA_DA_RUA, LARGURA_DO_BECO } from '../becos'
import { BARRADO, LIVRE, areaDoContorno, comprimento, curto, milesimo, naMalha, novaMalha, type Caixa, type Ponto } from '../contas'
import { TETO_DE_CASAS } from '../encher'
import { fazerGesto, type GestoDaCidade } from '../gestos'
import { linhaPuxada } from '../gestosDaMuralha'
import { porMais } from '../gestosDosMoinhos'
import { enfeitesDoMar } from '../mar/escolhas'
import { comAsObras } from '../mar/travessias'
import { BAIRRO, N, X, Y } from '../modelos'
import { aparenciaDe, asObras, capitalDe, comAsRuas } from '../noMapa'
import { comAsMuralhas, comAsPortas, type PortasDoGesto } from '../portoes'
import { vidaDaPraca } from '../praca'
import { quintalDaCidade, quintalDoBairro } from '../quintal'
import { riscarOBarrado, type Barrado, type CenaDaCidade } from '../terreno'
import { comOMar, corDaAguaDaCidade, erguerOMar, idDaRua, type MarDaLeva } from './marDaObra'
import { emendaQueFalta, podar, ruasIlhadas, semMurosVazios, soCaiNaRuaDele } from './poda'
import type { PlantaDaCidade } from './plano'
import { pedacosSecos, temChao, type Seco } from './terraSeca'

/** O que nasceu desde a leva anterior. */
export interface LevaDaObra {
  /** Só na primeira leva da cidade com mar. */
  readonly mar?: MarDaLeva
  /** O que o cartão de cada ilha já sabe dela. Vai em toda leva: na primeira o mapa ainda não tem cidade onde guardar. */
  readonly terras?: readonly TerraDoMar[]
  readonly casas: readonly CasaLeve[]
  /** A praça de um bairro pode tirar a casa de outro. */
  readonly casasQueSaem: readonly number[]
  readonly bairros: readonly BairroDoMapa[]
  /** As ruas da cidade, que ficam por cima das que os bairros criam. */
  readonly ruasTrocadas: readonly FloorPiece[]
  readonly ruasNovas: readonly FloorPiece[]
  readonly ruasQueSaem: readonly string[]
  readonly blocos: readonly BlocoDoQuintal[]
  /** Só na última: `blocos` é o quintal da cidade toda, e nesta parte do mapa ele substitui o que há. */
  readonly zona?: Caixa
  readonly muralhas?: readonly MuralhaDoMapa[]
  readonly portas?: PortasDoGesto
  /** O estilo das casas, o terreno em volta e, na última, os moinhos. */
  readonly aparencia: Pick<CidadeDoMapa, 'estilo' | 'moinhos' | 'terreno'>
  /** Vai até a leva que faz a cidade no mapa, e de novo na última: no meio nada disto muda, e copiar tudo a cada leva segurava a tela. Vazia fora do império. */
  readonly capital: Pick<CidadeDoMapa, 'imperio' | 'monumentos' | 'aquedutos' | 'obras'>
  /** As portas dos monumentos, com o lugar de cada parte em `capital.obras`. Contadas no worker: na página elas seguravam a tela por mais de 150 ms. */
  readonly portasDasObras?: readonly { readonly porta: PortaPedida['porta']; readonly partes: readonly number[] }[]
  readonly avisos?: readonly string[]
  /** Só na última da cidade com formato: o quadro dos bairros do cartão. Fica com o mestre. */
  readonly manchas?: CidadePronta['manchas']
  readonly proximo: number
  readonly fim: boolean
}

export interface ObraDaCidade {
  /** Dá um passo; `false` = não há mais o que erguer. */
  readonly passo: () => boolean
  readonly leva: () => LevaDaObra
  /** Acaba onde está: o quintal do que nasceu se acerta, e a muralha que ainda não veio não vem. */
  readonly fechar: () => LevaDaObra
  /** Tudo o que está de pé, sem os portões: quem ergue uma ilha só acerta as muralhas junto com as do mapa. */
  readonly feita: () => { readonly cena: CenaDaCidade; readonly trocadas: readonly FloorPiece[]; readonly novas: readonly FloorPiece[] }
}

/** Entre a rua e a parede da sala, em casas. */
const FOLGA_DA_LINHA = 0.5
/** Sem teto na planta, quanto da parte de cada bairro que falta fica guardado: o de casas maiores não segura quem veio antes. */
const PARTE_GUARDADA = 0.6
/** As casas a até isto da calçada da praça são a frente dela, e não saem. */
const FRENTE_DA_PRACA = 9
/** Chão que o bairro pede em volta de cada ponto dele, em casas. */
const FOLGA_DO_BAIRRO = 1
/** O estilo é da cidade toda: trocado, o quintal da que já estava no mapa também se refaz. */
const O_MAPA_TODO: Caixa = [-1e6, -1e6, 1e6, 1e6]

/** Quantas ruas curtas a obra põe para ligar os pedaços soltos, e a menor delas, em casas. */
const [EMENDAS, MENOR_EMENDA] = [40, 5]

/** O que a cidade veste ao nascer. */
export interface AparenciaPedida {
  readonly imperio?: EscolhasDoImperio
  readonly terreno?: TerrenoDaCidade
  readonly estilo?: EstiloBranco
  readonly moinhos?: EscolhasDosMoinhos
}

function ondeHaChao({ barrado, terreno }: CenaDaCidade, [x0, y0, x1, y1]: Caixa, comPassageiros: boolean): Seco | null {
  const todos: Barrado = { linhas: [...barrado.linhas, ...(terreno?.barrado.linhas ?? [])], areas: [...barrado.areas, ...(terreno?.barrado.areas ?? [])] }
  if (todos.linhas.length === 0 && todos.areas.length === 0) return null
  const M = novaMalha([x0, y0, x1, y1])
  M.m.fill(LIVRE)
  riscarOBarrado(M, todos, { contorno: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] }, comPassageiros)
  const livre = (x: number, y: number): boolean => naMalha(M, x, y) !== BARRADO
  return (x, y, folga) => livre(x, y) && Array.from({ length: 8 }, (_, k) => (k / 8) * Math.PI * 2).every((a) => livre(x + Math.cos(a) * folga, y + Math.sin(a) * folga))
}

/** O bairro com `cabem` casas, no máximo. As que saem ficam espaçadas pela rua, na ordem em que nasceram, e o lote delas vira quintal. */
function desbastar(cena: CenaDaCidade, { id, praca }: BairroDoMapa, cabem: number): CenaDaCidade {
  const nasceram = cena.casas.filter((c) => c[BAIRRO] === id)
  const sobram = nasceram.length - Math.max(0, cabem)
  if (sobram <= 0) return cena
  const naPraca = (c: CasaLeve): boolean => praca !== undefined && comprimento(c[X] - praca.x, c[Y] - praca.y) < praca.raio + FRENTE_DA_PRACA
  const [comuns, daPraca] = [nasceram.filter((c) => !naPraca(c)), nasceram.filter(naPraca)]
  // As da praça só entram na conta se tirar todas as outras não bastar.
  const podem = comuns.length >= sobram ? comuns : [...comuns, ...daPraca]
  const saem = new Set(podem.filter((_, i) => Math.floor(((i + 1) * sobram) / podem.length) > Math.floor((i * sobram) / podem.length)))
  return { ...cena, casas: cena.casas.filter((c) => !saem.has(c)) }
}

/** Começa a erguer `planta` com o canto dela em `origem`, em casas da grade da cidade. `inicial` = a cena já com o terreno e a grama. */
export function comecarAObra(inicial: CenaDaCidade, planta: PlantaDaCidade, [ox, oy]: Ponto, enfeites: Omit<MarDaCidade, 'agua'> = enfeitesDoMar({}), aparencia: AparenciaPedida = {}, semente?: number): ObraDaCidade {
  const zona: Caixa = [ox, oy, ox + planta.largura, oy + planta.altura]
  const noLugar = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]): Ponto => [curto(x + ox), curto(y + oy)])
  const { estilo: estiloDeAntes, emVolta: terrenoDeAntes, ...semEstilo } = inicial
  let cena: CenaDaCidade = { ...semEstilo, ...(aparencia.estilo === undefined ? {} : { estilo: aparencia.estilo }), ...(aparencia.terreno === undefined ? {} : { emVolta: aparencia.terreno }), ...(semente === undefined ? {} : { sementeDaCidade: semente }) }
  let enviada = inicial
  let avisos: readonly string[] = []
  const ruasDaCidade: FloorPiece[] = []
  const ruasDosBairros: FloorPiece[] = []
  let jaForam: readonly [number, number] = [0, 0]
  const sairam = new Set<string>()
  let saidasContadas = new Set<string>()
  const quintal = new Map<string, PecaDoQuintal[]>()
  const mexidos = new Set<string>()
  let portas: PortasDoGesto | undefined
  let quintalInteiro = false
  let mar: MarDaLeva | undefined
  const terras = planta.mar?.terras?.map((t): TerraDoMar => ({ ...t, x: curto(t.x + ox), y: curto(t.y + oy), r: curto(t.r), giro: milesimo(t.giro) }))
  let semPortoes: CenaDaCidade | undefined

  const fazer = (gesto: GestoDaCidade, r = fazerGesto(cena, gesto)): void => {
    cena = r.cena
    ruasDaCidade.push(...r.ruasTrocadas)
    ruasDosBairros.push(...r.ruasNovas)
    for (const id of r.ruasQueSaem) sairam.add(id)
  }
  const guardarQuintal = (pecas: readonly PecaDoQuintal[]): void => {
    for (const p of pecas) {
      const id = idDoBloco(p.x, p.y)
      const lista = quintal.get(id)
      if (lista === undefined) quintal.set(id, [p])
      else lista.push(p)
      mexidos.add(id)
    }
  }

  /** O muro segura as casas desde o começo, para nenhuma nascer no lugar dele: as torres e os portões vêm no fim, com as ruas prontas. */
  const reservarOsMuros = (): void => {
    const seco = ondeHaChao(cena, zona, true)
    const novas = planta.muralhas.flatMap(({ traco, medidas, degrau }) => pedacosSecos(noLugar(traco), seco, medidas.largura / 2 + FOLGA_DA_LINHA).flatMap((pedaco) => {
      const linha = linhaPuxada(pedaco)
      return linha === null ? [] : [{ ...linha, ...medidas, ...(degrau === undefined ? {} : { degrau }) }]
    })).map((m, i): MuralhaDoMapa => ({ id: cena.proximo + i, ...m, pecas: [], portoes: [] }))
    if (novas.length > 0) cena = { ...cena, proximo: cena.proximo + novas.length, muralhas: [...(cena.muralhas ?? []), ...novas] }
  }

  /** Os monumentos e o aqueduto seguram o chão deles antes da primeira casa. */
  const reservarACapital = (): void => {
    if (planta.monumentos === undefined || planta.monumentos.length === 0) return
    const monumentos = planta.monumentos.map((m, i) => ({ ...m, id: cena.proximo + i, x: curto(m.x + ox), y: curto(m.y + oy) }))
    const depois = cena.proximo + monumentos.length
    const aquedutos = (planta.aquedutos ?? []).map((a, i) => ({ ...a, id: depois + i, p: noLugar(a.p) }))
    cena = { ...cena, ...(aparencia.imperio === undefined ? {} : { imperio: aparencia.imperio }), monumentos: [...(cena.monumentos ?? []), ...monumentos], ...(aparencia.imperio === undefined ? {} : { aquedutos }), proximo: depois + aquedutos.length }
  }

  /** Nenhum pedaço da cidade fica sem caminho: o que a água, o muro e a poda separaram ganha uma rua curta até o vizinho. */
  const jaHavia = new Set(inicial.ruas.map((r) => r.id))
  const emendarAsRuas = (ocupados: Set<string>): void => {
    const semSaida = new Set<string>()
    for (let volta = 0; volta < EMENDAS; volta += 1) {
      const falta = emendaQueFalta(cena, jaHavia, semSaida)
      if (falta === null) return
      const [a, b] = falta.traco
      const d = comprimento(b[0] - a[0], b[1] - a[1])
      // A rua muito curta não nasce: ela entra um pouco nas duas que liga.
      const f = Math.max(1, (MENOR_EMENDA - d) / 2) / (d || 1)
      const [dx, dy] = d > 0 ? [(b[0] - a[0]) * f, (b[1] - a[1]) * f] : [MENOR_EMENDA / 2, 0]
      const traco: Ponto[] = [[curto(a[0] - dx), curto(a[1] - dy)], [curto(b[0] + dx), curto(b[1] + dy)]]
      const antes = cena.ruas.length
      fazer({ tipo: 'puxarRua', id: idDaRua(traco, [ox, oy], ocupados), traco, largura: falta.beco ? LARGURA_DO_BECO : LARGURA_DA_RUA, chao: falta.beco ? 'terra-batida' : 'paralelepipedo', reta: true })
      if (cena.ruas.length === antes) semSaida.add(falta.de)
    }
  }

  function* passos(): Generator<void, void, void> {
    const ocupados = new Set(cena.ruas.map((r) => r.id))
    if (planta.mar !== undefined) {
      const erguido = erguerOMar(cena, planta, planta.mar, enfeites, [ox, oy], ocupados)
      cena = erguido.cena
      mar = erguido.mar
      ruasDaCidade.push(...erguido.doCais)
      yield
    }
    reservarOsMuros()
    reservarACapital()
    const seco = ondeHaChao(cena, zona, false)
    for (const { traco, largura, chao, feitio, travessia, reta, largo } of planta.ruas) {
      if (feitio !== undefined) {
        // Com o mar da planta, o cais já nasceu junto com ele; na ilha que se refaz, ele é puxado como o mestre o puxa.
        if (planta.mar === undefined) fazer({ tipo: 'puxarRua', id: idDaRua(noLugar(traco), [ox, oy], ocupados), traco: noLugar(traco), largura, chao, feitio })
        continue
      }
      const pedacos = pedacosSecos(noLugar(traco), seco, largura / 2 + FOLGA_DA_LINHA)
      // A volta que se partiu não cerca mais praça nenhuma.
      const daVolta = largo === undefined || pedacos.length !== 1 || pedacos[0].length !== traco.length ? {} : { largo }
      for (const pedaco of pedacos) {
        fazer({ tipo: 'puxarRua', id: idDaRua(pedaco, [ox, oy], ocupados), traco: pedaco, largura, chao, ...(travessia === undefined ? {} : { travessia }), ...(reta === undefined ? {} : { reta }), ...daVolta })
      }
    }
    if (planta.doFormato === true) emendarAsRuas(ocupados)
    yield
    // As casas são divididas antes de começar, pela área de cada bairro: enchendo um depois do outro, os últimos ficavam sem nenhuma. A sobra de um passa ao seguinte.
    const bairros = planta.bairros.map((b) => ({ ...b, contorno: noLugar(b.contorno) })).filter(({ contorno }) => seco === null || temChao(contorno, seco, FOLGA_DO_BAIRRO))
    const areas = bairros.map(({ contorno }) => areaDoContorno(contorno))
    const areaToda = areas.reduce((soma, a) => soma + a, 0)
    const casasDeAntes = cena.casas.length
    const teto = Math.min(planta.teto ?? Infinity, TETO_DE_CASAS - casasDeAntes)
    let areaQueFalta = areaToda
    cena = { ...cena, semTeto: true }
    for (const [k, { contorno, semente, paleta, escolhas, classe }] of bairros.entries()) {
      const deAntes = cena.bairros
      areaQueFalta -= areas[k]
      const guardadas = (planta.teto === undefined ? PARTE_GUARDADA : 1) * teto * (areaQueFalta / areaToda)
      const cabem = Math.round(teto - (cena.casas.length - casasDeAntes) - guardadas)
      const gesto: GestoDaCidade = { tipo: 'contornar', contorno, semente, paleta, escolhas, ...(classe === undefined ? {} : { classe }) }
      // Bairro sem rua nenhuma abre uma só dele: se ela não chega às outras, ninguém chegaria naquelas casas.
      const feito = fazerGesto(cena, gesto)
      if (planta.doFormato === true && soCaiNaRuaDele(cena, feito.cena)) continue
      fazer(gesto, feito)
      const novo = cena.bairros[cena.bairros.length - 1]
      if (cena.bairros.length > deAntes.length) {
        cena = desbastar(cena, novo, cabem)
        const pecas: PecaDoQuintal[] = []
        quintalDoBairro(cena, novo, deAntes, pecas)
        if (novo.praca !== undefined) vidaDaPraca(novo.praca, pecas, cena.estilo)
        guardarQuintal(pecas)
      }
      yield
    }
    // A casa em cima da ponte é do bairro mais perto: ela espera todos estarem no lugar.
    cena = comAsObras(cena).cena
    // Os moinhos vêm por último: eles procuram o chão que a cidade deixou.
    if (aparencia.moinhos !== undefined) {
      const comEles = porMais(cena, aparencia.moinhos, aparencia.moinhos.quantos, zona)
      cena = comEles.cena
      avisos = comEles.avisos
    }
    avisos = [...(planta.avisos ?? []), ...avisos]
    if (planta.doFormato === true) {
      emendarAsRuas(ocupados)
      // O que nem assim se ligou não fica: sem a rua, a poda leva as casas dele.
      const ilhadas = new Set(ruasIlhadas(cena, jaHavia))
      for (const id of ilhadas) sairam.add(id)
      if (ilhadas.size > 0) cena = { ...cena, ruas: cena.ruas.filter((r) => !ilhadas.has(r.id)) }
      cena = semMurosVazios(podar(cena), inicial.muralhas ?? [])
    }
    semPortoes = cena
    const pronta = comAsMuralhas(cena)
    cena = pronta.cena
    portas = pronta.portas
    quintalInteiro = true
  }

  const blocosDaLeva = (): BlocoDoQuintal[] => {
    if (quintalInteiro) return gravarQuintal(quintalDaCidade(cena).pecas)
    const blocos = gravarQuintal([...mexidos].flatMap((id) => quintal.get(id) ?? []))
    mexidos.clear()
    return blocos
  }

  /** O que está de pé nos monumentos se conta no começo e se acerta na última leva, com os becos de todos os bairros no lugar. */
  let dePe: Pick<CidadeDoMapa, 'obras'> | undefined
  let capitalNoMapa = false
  const aCapital = (): Pick<LevaDaObra, 'capital' | 'portasDasObras'> => {
    if (capitalNoMapa && !quintalInteiro) return { capital: {} }
    capitalNoMapa = cena.bairros.length > 0
    dePe = quintalInteiro || dePe === undefined ? asObras(cena) : dePe
    const { obras } = dePe
    if (obras === undefined) return { capital: capitalDe(cena) }
    const lugar = new Map(obras.map((o, i) => [o, i]))
    const portasDasObras = portasPedidas(obras, cena.monumentos ?? [], cena.grade).map(({ porta, pilhas }) => ({ porta, partes: pilhas.flatMap((o) => lugar.get(o) ?? []) }))
    return { capital: { ...capitalDe(cena), obras }, portasDasObras }
  }
  const leva = (): LevaDaObra => {
    const [casasDeAntes, casasDeAgora, bairrosDeAntes] = [new Set(enviada.casas), new Set(cena.casas), new Set(enviada.bairros)]
    const viva = (p: FloorPiece): boolean => !sairam.has(p.id)
    const pronta: LevaDaObra = {
      ...(mar === undefined ? {} : { mar }),
      ...(terras === undefined ? {} : { terras }),
      casas: cena.casas.filter((c) => !casasDeAntes.has(c)),
      casasQueSaem: enviada.casas.filter((c) => !casasDeAgora.has(c)).map((c) => c[N]),
      bairros: cena.bairros.filter((b) => !bairrosDeAntes.has(b)),
      ruasTrocadas: ruasDaCidade.slice(jaForam[0]).filter(viva),
      ruasNovas: ruasDosBairros.slice(jaForam[1]).filter(viva),
      ruasQueSaem: [...sairam].filter((id) => !saidasContadas.has(id)),
      blocos: blocosDaLeva(),
      ...(quintalInteiro ? { zona: JSON.stringify([estiloDeAntes, terrenoDeAntes]) === JSON.stringify([aparencia.estilo, aparencia.terreno]) ? zona : O_MAPA_TODO, muralhas: cena.muralhas ?? [] } : {}),
      aparencia: aparenciaDe(cena),
      ...aCapital(),
      ...(avisos.length === 0 ? {} : { avisos }),
      ...(quintalInteiro && planta.manchas !== undefined ? { manchas: planta.manchas } : {}),
      ...(portas === undefined ? {} : { portas }),
      proximo: cena.proximo,
      fim: quintalInteiro,
    }
    enviada = cena
    mar = undefined
    jaForam = [ruasDaCidade.length, ruasDosBairros.length]
    saidasContadas = new Set(sairam)
    return pronta
  }

  const andando = passos()
  return {
    passo: () => andando.next().done !== true,
    leva,
    fechar: () => {
      if (!quintalInteiro) {
        // Só ficam as muralhas que já estavam no mapa.
        cena = { ...cena, muralhas: inicial.muralhas ?? [] }
        quintalInteiro = true
      }
      return leva()
    },
    feita: () => {
      const { semTeto: _daObra, ...pronta } = semPortoes ?? cena
      const viva = (p: FloorPiece): boolean => !sairam.has(p.id)
      return { cena: pronta, trocadas: ruasDaCidade.filter(viva), novas: ruasDosBairros.filter(viva) }
    },
  }
}

/** O mapa com o que a leva trouxe. `grade` = a da cidade que está nascendo; `daCidade` = o mar dela, na costeira e no arquipélago. */
export function comALeva(antesDoMar: MapData, leva: LevaDaObra, grade: number, daCidade?: MarDaCidade): MapData {
  const map = leva.mar === undefined || daCidade === undefined ? antesDoMar : comOMar(antesDoMar, leva.mar, grade, daCidade, corDaAguaDaCidade(leva.mar, leva.capital.imperio !== undefined, leva.aparencia.estilo !== undefined))
  const antes: CidadeDoMapa = map.cidade ?? { grade, proximo: 1, bairros: [], casas: [], quintal: [] }
  const mudados = new Map(leva.bairros.map((b) => [b.id, b]))
  const deAntes = new Set(antes.bairros.map((b) => b.id))
  const bairros = [...antes.bairros.map((b) => mudados.get(b.id) ?? b), ...leva.bairros.filter((b) => !deAntes.has(b.id))]
  const floor = comAsRuas(map.floor, { ...leva, cidade: { bairros } })
  const walls = comAsPortas(map.walls, leva.portas)
  const { muralhas: jaErguidas = [], estilo: _estilo, moinhos: _moinhos, terreno: _terreno, ...resto } = antes
  const muralhas = leva.muralhas ?? jaErguidas
  // Sem bairro nem muralha não há cidade ainda, só as ruas.
  if (bairros.length === 0 && muralhas.length === 0) return { ...map, floor, walls }
  const saem = new Set(leva.casasQueSaem)
  const casas = [...(saem.size === 0 ? antes.casas : antes.casas.filter((c) => !saem.has(c[N]))), ...leva.casas]
  // A leva vem do worker em cópia. A parte de monumento que não mudou continua a MESMA: com outra a cada leva, as portas e os telhados de todos se refaziam, e a tela parava.
  const obras = mesmasObras(antes.obras ?? [], leva.capital.obras ?? [])
  return comAsPortasDasObras({ ...map, floor, walls, cidade: { ...resto, ...(daCidade === undefined ? {} : { mar: leva.terras === undefined ? daCidade : { ...daCidade, terras: leva.terras } }), proximo: leva.proximo, bairros, casas, quintal: comOsBlocos(antes.quintal, leva), ...(muralhas.length === 0 ? {} : { muralhas }), ...leva.aparencia, ...leva.capital, ...(leva.capital.obras === undefined ? {} : { obras }) } }, antes.obras, leva.portasDasObras?.map(({ porta, partes }) => ({ porta, pilhas: partes.map((i) => obras[i]) })))
}

function comOsBlocos(antes: readonly BlocoDoQuintal[], { blocos, zona }: LevaDaObra): readonly BlocoDoQuintal[] {
  if (zona !== undefined) return blocosDepoisDoGesto(antes, blocos, zona)
  if (blocos.length === 0) return antes
  const novos = new Map(blocos.map((b) => [b.id, b]))
  return naOrdem([...antes.filter((b) => !novos.has(b.id)), ...blocos])
}
