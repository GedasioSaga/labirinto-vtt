/**
 * DO CONSTRUTOR PARA O MAPA: o que ele mexeu vira casa, rua, água e muralha das de hoje, que é o que o desenho, as paredes, a gente da
 * rua e o recorte da jogadora leem. O que ele não tocou continua a mesma peça, e o que hoje não tem onde morar volta na lista
 * `soNoConstrutor`. A ida é `deHoje.ts`. Puro.
 */
import { areaComSinal, invertido } from '../../lib/agua/aneis'
import { COR_PRONTA_DO_TIPO, corProntaDaAgua, LARGURA_DO_RIO, TETO_DA_LARGURA_DO_RIO } from '../../lib/agua/dados'
import { pontosDoCorredor } from '../../lib/floorSdf'
import type { Agua, FloorPiece, MapData, RegionPoint } from '../../types/map'
import type { BairroDoMapa, CasaLeve, CidadeDoMapa, MuralhaDoMapa, PaletaDoBairro, PracaDoBairro, RuaDoBairro } from '../../types/mapa/cidade'
import { casasAbertas } from '../cidade/abertas'
import { LARGURA_DO_BECO, PRIMEIRA_CHAVE_DE_BECO } from '../cidade/becos'
import { zonaDoQuintal } from '../cidade/blocosDoGesto'
import { caixaDosPontos, caixasSeTocam, comprimento, numeroDoTexto, type Caixa, type Ponto } from '../cidade/contas'
import { temMoinhoDaMao } from '../cidade/moinho'
import { curva } from '../cidade/mar/curvas'
import { comAsObras } from '../cidade/mar/travessias'
import { BAIRRO, COR, MARCAS, MARCA_ABERTA, MODELO, N, ehVila, modeloDaMedida, PALETAS, PINTURA, temRoupaPropria } from '../cidade/modelos'
import { cenaDoMapa, cidadeComQuintal, comACidade, comAsRuas } from '../cidade/noMapa'
import { comAsMuralhas } from '../cidade/portoes'
import { quintalDaCidade } from '../cidade/quintal'
import { assinaturaDaRua, pecaDaRua } from '../cidade/ruas'
import { comOsCanhoesDoMuro } from './canhoesDoMuro'
import type { Cidade } from './cidade'
import { pontosQueSeguem } from './curvaDeHoje'
import { comOConstrutor } from './combinar'
import { emDados, type DadosDaCidade } from './dados'
import { DA_PRACA, materialDoChao, TRAVESSIAS_DE_HOJE, type EloDaCidade, type EmComum } from './deHoje'
import { meioDoContorno } from './arruar'
import { comOsFaroisNaPonta } from './farolNaPonta'
import { comOsPortoesLevados } from './portoesLevados'
import { temSoDele } from './guardado'
import { juntarCaixas } from './indice'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, temForma, type ZonaComForma } from './lugares'
import { corDoTelhado, MARCA_DA_MAO, MARCA_TRANCADA, pinturaDoTelhado } from './roupaDeHoje'
import { TABELAS, type AguaDaCidade, type Area, type Casa, type Escolhido, type Muro, type Obra, type Planta, type Registros, type Rua, type Tabela, type Zona } from './tipos'

export interface DeVolta extends EmComum {
  readonly map: MapData
  /** O próximo número livre: a casa que nasceu em cima de uma ponte gastou alguns. */
  readonly proximo: number
  /** O que só o Construtor guarda e desenha. */
  readonly soNoConstrutor: readonly Escolhido[]
}

// ---------------------------------------------------------------- o que mudou

/** O que muda o quintal que o Construtor faz (`quintal.ts`), mesmo quando o mapa não sabe de nada disto. */
const NO_QUINTAL = {
  casas: ({ x, y, giro, w, d, q, uso, semente, verde, solta, caminho, telhado: { forma, material } }: Casa) => [x, y, giro, w, d, q, uso, semente, verde, solta, caminho, forma, material],
  areas: (a: Area) => [a],
  plantas: ({ peca, x, y, giro, tam }: Planta) => [peca, x, y, giro, tam],
}
/** Só o que o mapa de hoje sabe de cada coisa: a beira pintada e o endereço na rua são do Construtor. */
const NO_MAPA = {
  ruas: ({ p, largura, chao, reta, travessia, da }: Rua) => [p, largura, chao, reta, travessia, da],
  obras: ({ p, largura, chao, reta }: Obra) => [p, largura, chao, reta],
  zonas: ({ p, curva: suave, nome, semente, aperto, torto, tamanho, cores, quintal }: Zona) => [p, suave, nome, semente, aperto, torto, tamanho, cores, quintal],
  casas: ({ x, y, giro, w, d, zona, mao, trancada, andares, telhado }: Casa) => [x, y, giro, w, d, zona, mao, trancada, andares, telhado],
  areas: ({ p }: Area) => [p],
  aguas: ({ p, raio, nome, beira }: AguaDaCidade) => [p, raio, nome, beira],
  muros: ({ p, fechada, largura, cadaTorre, quina, tiradas, postas, portoes, paraNaAgua, canhoes }: Muro) => [p, fechada, largura, cadaTorre, quina, tiradas, postas, portoes, paraNaAgua === true, canhoes],
} as const satisfies { readonly [T in Exclude<Tabela, 'plantas' | 'npcs'>]: (r: Registros[T]) => readonly unknown[] } // as const: cada tabela fica com a conta dela

/** O que ele pôs e tirou à mão no muro, nos campos do mapa. A água em que ele para se mede depois, com o muro no lugar. */
function aMaoNoMuro({ tiradas = [], postas = [], portoes = [], paraNaAgua }: Muro, naAgua: MuralhaDoMapa['naAgua'] = []): Pick<MuralhaDoMapa, 'tiradas' | 'postas' | 'portoesPostos' | 'naAgua'> {
  return { ...(tiradas.length === 0 ? {} : { tiradas }), ...(postas.length === 0 ? {} : { postas }), ...(portoes.length === 0 ? {} : { portoesPostos: portoes }), ...(paraNaAgua === true ? { naAgua } : {}) }
}

interface OQueMudou<R> {
  readonly novos: readonly R[]
  readonly mudados: ReadonlyMap<number, { readonly antes: R; readonly depois: R }>
  readonly sairam: ReadonlyMap<number, R>
}
function oQueMudou<R extends { readonly id: number }>(antes: readonly R[], agora: readonly R[], noMapa: (r: R) => readonly unknown[]): OQueMudou<R> {
  const eram = new Map(antes.map((r) => [r.id, r]))
  const ficaram = new Set(agora.map((r) => r.id))
  const mudados = new Map<number, { readonly antes: R; readonly depois: R }>()
  for (const depois of agora) {
    const velho = eram.get(depois.id)
    if (velho !== undefined && velho !== depois && !iguais(noMapa(velho), noMapa(depois))) mudados.set(depois.id, { antes: velho, depois })
  }
  return { novos: agora.filter((r) => !eram.has(r.id)), mudados, sairam: new Map(antes.filter((r) => !ficaram.has(r.id)).map((r) => [r.id, r])) }
}
const iguais = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)
/** A mesa troca o registro por outro quando muda alguma coisa nele: o mesmo objeto é o mesmo conteúdo. */
const mesmosRegistros = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((r, k) => r === b[k])
const nada = ({ novos, mudados, sairam }: OQueMudou<unknown>): boolean => novos.length + mudados.size + sairam.size === 0
const todos = <R>({ novos, mudados, sairam }: OQueMudou<R>): readonly R[] => [...novos, ...sairam.values(), ...[...mudados.values()].flatMap(({ antes, depois }) => [antes, depois])]

/** Um id de texto que não conta à mesa quantas coisas a cidade já teve. */
function idNovo(prefixo: string, semente: number, id: number, ocupados: Set<string>): string {
  for (let vez = 0; ; vez += 1) {
    const nome = `${prefixo}-${numeroDoTexto(`${semente}|${id}|${vez}`).toString(36)}`
    if (ocupados.has(nome)) continue
    ocupados.add(nome)
    return nome
  }
}

// ---------------------------------------------------------------- as ruas e as obras na água

const umDecimo = (v: number): number => Math.round(v * 10) / 10
const emPx = (p: readonly Ponto[], grade: number): RegionPoint[] => p.map(([x, y]) => ({ x: umDecimo(x * grade), y: umDecimo(y * grade) }))

function formaDaRua(r: Pick<Rua, 'p' | 'largura' | 'reta'>, grade: number): FloorPiece['shape'] {
  const comLargura = (p: readonly Ponto[]): { x: number; y: number; width: number }[] => emPx(p, grade).map((v) => ({ ...v, width: r.largura * grade }))
  if (r.reta === true || r.p.length < 3) return { kind: 'corridor', points: comLargura(r.p), ...(r.reta === true ? {} : { suave: true }) }
  const noMapa = (p: readonly Ponto[]): readonly Ponto[] => pontosDoCorredor({ kind: 'corridor', suave: true, points: comLargura(p) }).map((v): Ponto => [v.x / grade, v.y / grade])
  return { kind: 'corridor', suave: true, points: comLargura(pontosQueSeguem(r.p, linhaDaRua(r), noMapa)) }
}

function comATravessia(peca: FloorPiece, travessia: Rua['travessia']): FloorPiece {
  const hoje = TRAVESSIAS_DE_HOJE.find(([, daqui]) => daqui === travessia)?.[0]
  const { obra, ...semObra } = peca
  const { travessia: _antes, deAntes: _deAntes, ...resto } = obra ?? { trechos: [] }
  return hoje === undefined && obra === undefined ? semObra : { ...semObra, obra: { ...resto, ...(hoje === undefined ? {} : { travessia: hoje }) } }
}

type NoChao = Rua | Obra
const ehObra = (r: NoChao): r is Obra => 'feitio' in r
const travessiaDe = (r: NoChao): Rua['travessia'] => (ehObra(r) ? 'auto' : r.travessia)

function pecaMudada(peca: FloorPiece, antes: NoChao, depois: NoChao, grade: number): FloorPiece {
  const mesmaForma = iguais([antes.p, antes.largura, antes.reta], [depois.p, depois.largura, depois.reta])
  const comForma: FloorPiece = mesmaForma ? peca : { ...peca, shape: formaDaRua(depois, grade) }
  const comChao: FloorPiece = antes.chao === depois.chao ? comForma : { ...comForma, material: materialDoChao(depois.chao), rua: true }
  return travessiaDe(antes) === travessiaDe(depois) ? comChao : comATravessia(comChao, travessiaDe(depois))
}

function pecaNova(r: NoChao, id: string, grade: number): FloorPiece | null {
  const crua = pecaDaRua(id, r.p, r.largura, materialDoChao(r.chao), grade, true)
  if (crua === null) return null
  const peca: FloorPiece = { ...crua, shape: formaDaRua(r, grade) }
  return ehObra(r) ? { ...peca, obra: { feitio: r.feitio, trechos: [] } } : comATravessia(peca, r.travessia)
}

// ---------------------------------------------------------------- os bairros e as praças

const ehPaleta = (cores: string): cores is PaletaDoBairro => PALETAS.some((p) => p.id === cores)
/** Acima de quanto quintal as casas têm pátio. */
const COM_PATIO = 0.3

function bairroNovo(z: ZonaComForma): BairroDoMapa {
  const { id, nome, semente, aperto, torto = 0.5, tamanho, tracado = 'torto', quintal, cores } = z
  return { id, ...(nome === '' ? {} : { nome }), contorno: contornoDoBairro(z), semente, escolhas: { aperto, torto, tamanho, becos: tracado !== 'nenhum', patio: quintal > COM_PATIO }, paleta: ehPaleta(cores) ? cores : 'barro', vazios: [], ruasDele: [] }
}
function bairroMudado(b: BairroDoMapa, antes: Zona, depois: Zona): BairroDoMapa {
  const { nome: _nome, ...semNome } = b
  const { aperto, torto = b.escolhas.torto, tamanho, semente, nome, cores, quintal } = depois
  return { ...semNome, ...(nome === '' ? {} : { nome }), contorno: temForma(depois) && !iguais([antes.p, antes.curva], [depois.p, depois.curva]) ? contornoDoBairro(depois) : b.contorno, semente, escolhas: { ...b.escolhas, aperto, torto, tamanho, ...(quintal === antes.quintal ? {} : { patio: quintal > COM_PATIO }) }, paleta: cores !== antes.cores && ehPaleta(cores) ? cores : b.paleta }
}

/** O meio e o raio da praça que ele puxou: hoje ela é sempre redonda. */
function rodaDaPraca(p: readonly Ponto[]): Pick<PracaDoBairro, 'x' | 'y' | 'raio'> {
  const [x, y] = meioDoContorno(p)
  return { x, y, raio: p.reduce((soma, [a, b]) => soma + comprimento(a - x, b - y), 0) / p.length }
}
/** As lajes da praça andam e crescem com ela. */
function lajeNoLugar(peca: FloorPiece, de: Pick<PracaDoBairro, 'x' | 'y' | 'raio'>, para: Pick<PracaDoBairro, 'x' | 'y' | 'raio'>, grade: number): FloorPiece {
  if (peca.shape.kind !== 'corridor') return peca
  const vezes = para.raio / de.raio
  return { ...peca, shape: { ...peca.shape, points: peca.shape.points.map((v) => ({ x: umDecimo((v.x - de.x * grade) * vezes + para.x * grade), y: umDecimo((v.y - de.y * grade) * vezes + para.y * grade), width: v.width * vezes })) } }
}

// ---------------------------------------------------------------- as casas e a água

/** A paleta de quem não tem bairro no mapa: a mesma da ida. */
const SEM_BAIRRO: PaletaDoBairro = 'barro'
const marcasDa = ({ mao, trancada, aberta }: Casa): number => (mao ? MARCA_DA_MAO : 0) + (trancada && !aberta ? MARCA_TRANCADA : 0)
const casaNova = (c: Casa, paleta: PaletaDoBairro): CasaLeve => [c.id, c.x, c.y, c.giro, modeloDaMedida(c.w, c.d), pinturaDoTelhado(c.telhado, c.andares), corDoTelhado(c.telhado, paleta), c.zona, marcasDa(c)]
/** `outraPaleta`: o número da cor conta dentro da paleta do bairro, e a dela mudou. */
function casaMudada(hoje: CasaLeve, antes: Casa, c: Casa, paleta: PaletaDoBairro, outraPaleta: boolean, doEstilo: boolean): CasaLeve {
  const mesmaMedida = antes.w === c.w && antes.d === c.d
  const mesmaForma = antes.andares === c.andares && iguais(antes.telhado, c.telhado) && (mesmaMedida || !ehVila(hoje[MODELO]))
  const mesmaCor = antes.telhado.cor === c.telhado.cor && antes.zona === c.zona && !outraPaleta
  // Quem a vestia era o estilo da cidade: saiu dele a forma ou a cor, a casa passa a trazer as duas.
  const [aForma, aCor] = doEstilo && !temRoupaPropria(hoje[PINTURA], hoje[COR]) ? [mesmaForma && mesmaCor, mesmaForma && mesmaCor] : [mesmaForma, mesmaCor]
  return [
    c.id, c.x, c.y, c.giro, mesmaMedida ? hoje[MODELO] : modeloDaMedida(c.w, c.d), aForma ? hoje[PINTURA] : pinturaDoTelhado(c.telhado, c.andares),
    aCor ? hoje[COR] : corDoTelhado(c.telhado, paleta), c.zona === antes.zona ? hoje[BAIRRO] : c.zona, (hoje[MARCAS] & ~(MARCA_DA_MAO | MARCA_TRANCADA)) | marcasDa(c),
  ]
}

/** A terra (ou a lagoa) que ele puxou, na curva em que se vê, andando para o lado que o anel de antes andava. */
function anelDaTerra(p: readonly Ponto[], sinal: number, grade: number): number[] {
  const anel = curva([...p, p[0]], 1).slice(0, -1).flatMap(([x, y]) => [umDecimo(x * grade), umDecimo(y * grade)])
  return Math.sign(areaComSinal(anel)) === sinal ? anel : invertido(anel)
}
function aguaNova({ qual, p, raio = 0, nome, beira }: AguaDaCidade, id: string, grade: number, grid: number): Agua {
  const tipo = qual === 'rio' || qual === 'mar' ? qual : 'lago'
  const corPronta = COR_PRONTA_DO_TIPO[tipo]
  // A água da cidade segura quem anda a pé: por cima dela passa a ponte. as const: a beira é uma palavra da lista.
  return { id, tipo, pontos: emPx(p, grade), cor: corProntaDaAgua(corPronta), corPronta, barra: true, ...(tipo === 'rio' ? { largura: larguraNoMapa(raio, grade, grid), ...(beira === 'cais' ? { beira: 'pedra' as const } : {}) } : {}), ...(nome === undefined || nome === '' ? {} : { nome }) }
}
const larguraNoMapa = (raio: number, grade: number, grid: number): number => Math.min(TETO_DA_LARGURA_DO_RIO, Math.max(LARGURA_DO_RIO.min, (raio * 2 * grade) / grid))

function aguaMudada(a: Agua, antes: AguaDaCidade, depois: AguaDaCidade, grade: number, grid: number): Agua {
  const { nome: _nome, beira, ...resto } = a
  const daBeira = a.tipo === 'rio' && antes.beira !== depois.beira ? (depois.beira === 'cais' ? { beira: 'pedra' as const } : {}) : beira === undefined ? {} : { beira } // as const: a beira é uma palavra da lista
  return {
    ...resto, ...daBeira, ...(iguais(antes.p, depois.p) ? {} : { pontos: emPx(depois.p, grade) }),
    ...(a.tipo === 'rio' && antes.raio !== depois.raio ? { largura: larguraNoMapa(depois.raio ?? 0, grade, grid) } : {}), ...(depois.nome === undefined || depois.nome === '' ? {} : { nome: depois.nome }),
  }
}

interface AguasDeVolta {
  readonly aguas: readonly Agua[]
  readonly elo: EloDaCidade['aguas']
  readonly semLugar: readonly Escolhido[]
}
function aguasDeVolta(map: MapData, elo: EloDaCidade, mudou: OQueMudou<AguaDaCidade>, nomear: (id: number) => string): AguasDeVolta {
  const { grade } = elo
  const doMapa = new Map<string, { readonly id: number; readonly anel?: number }[]>()
  for (const [id, { agua, anel }] of elo.aguas) doMapa.set(agua, [...(doMapa.get(agua) ?? []), { id, anel }])
  const novoElo = new Map(elo.aguas)
  for (const id of mudou.sairam.keys()) novoElo.delete(id)
  const terras = mudou.novos.filter((a) => a.qual === 'terra')
  const comTerra = (map.aguas ?? []).find((a) => a.tipo === 'mar' && a.ilhas !== undefined)?.id
  const aguas = (map.aguas ?? []).flatMap((a): Agua[] => {
    const dela = doMapa.get(a.id) ?? []
    const inteira = dela.find(({ anel }) => anel === undefined)
    if (inteira !== undefined && mudou.sairam.has(inteira.id)) return []
    const troca = inteira === undefined ? undefined : mudou.mudados.get(inteira.id)
    const nova: Agua = troca === undefined ? a : aguaMudada(a, troca.antes, troca.depois, grade, map.grid)
    const porAnel = new Map(dela.flatMap(({ id, anel }) => (anel === undefined ? [] : [[anel, id] as const]))) // as const: o par vira entrada do Map
    const entram = a.id === comTerra ? terras : []
    if (entram.length === 0 && ![...porAnel.values()].some((id) => mudou.sairam.has(id) || mudou.mudados.has(id))) return [nova]
    const deFora = Math.sign(areaComSinal(a.ilhas?.[0] ?? [])) || 1
    const ilhas: number[][] = []
    for (const [k, anel] of (a.ilhas ?? []).entries()) {
      const id = porAnel.get(k)
      if (id !== undefined && mudou.sairam.has(id)) continue
      const puxada = id === undefined ? undefined : mudou.mudados.get(id)
      if (id !== undefined) novoElo.set(id, { agua: a.id, anel: ilhas.length })
      ilhas.push(puxada === undefined ? anel : anelDaTerra(puxada.depois.p, Math.sign(areaComSinal(anel)), grade))
    }
    for (const t of entram) {
      novoElo.set(t.id, { agua: a.id, anel: ilhas.length })
      ilhas.push(anelDaTerra(t.p, deFora, grade))
    }
    return [{ ...nova, ilhas }]
  })
  const soltas = mudou.novos.filter((a) => a.qual !== 'terra').map((a) => {
    const id = nomear(a.id)
    novoElo.set(a.id, { agua: id })
    return aguaNova(a, id, grade, map.grid)
  })
  return { aguas: [...aguas, ...soltas], elo: novoElo, semLugar: comTerra === undefined ? terras.map((a): Escolhido => ({ tabela: 'aguas', id: a.id })) : [] }
}

// ---------------------------------------------------------------- a volta

/** `em` = o que os dois tinham em comum da última vez. Nada mudou: o próprio mapa. O que volta já leva o Construtor guardado nele. */
export function paraHoje(map: MapData, em: EmComum, cidade: Cidade): DeVolta {
  const dados = emDados(cidade)
  const foto = dados.tabelas
  const { grade } = em.elo
  const ruas = oQueMudou(em.foto.ruas, foto.ruas, NO_MAPA.ruas)
  const obras = oQueMudou(em.foto.obras, foto.obras, NO_MAPA.obras)
  const zonas = oQueMudou(em.foto.zonas, foto.zonas, NO_MAPA.zonas)
  const casas = oQueMudou(em.foto.casas, foto.casas, NO_MAPA.casas)
  const areas = oQueMudou(em.foto.areas, foto.areas, NO_MAPA.areas)
  const aguas = oQueMudou(em.foto.aguas, foto.aguas, NO_MAPA.aguas)
  const muros = oQueMudou(em.foto.muros, foto.muros, NO_MAPA.muros)
  const soDaqui = (daAgua: readonly Escolhido[]): readonly Escolhido[] => [...daAgua, ...soDoConstrutor(foto, em.elo.pracas)]
  const noQuintal = [oQueMudou(em.foto.casas, foto.casas, NO_QUINTAL.casas), oQueMudou(em.foto.areas, foto.areas, NO_QUINTAL.areas), oQueMudou(em.foto.plantas, foto.plantas, NO_QUINTAL.plantas)] as const // as const: cada tabela com o seu registro
  const comum = { foto, proximo: cidade.mesa.proximo }
  if ([ruas, obras, zonas, casas, areas, aguas, muros, ...noQuintal].every(nada)) {
    // Só o que é do Construtor mudou (um nome, a loja, quem mora): as casas e o chão continuam as mesmas peças.
    const soGuarda = TABELAS.some((t) => !mesmosRegistros(em.foto[t], foto[t]))
    return { ...comum, map: soGuarda ? comOConstrutor(map, em.elo, dados) : map, elo: em.elo, soNoConstrutor: soDaqui([]) }
  }

  const semente = map.cidade?.pronta?.semente ?? 1
  const ocupados = new Set([...map.floor.map((p) => p.id), ...(map.aguas ?? []).map((a) => a.id)])
  const daAgua: AguasDeVolta = nada(aguas) ? { aguas: map.aguas ?? [], elo: em.elo.aguas, semLugar: [] } : aguasDeVolta(map, em.elo, aguas, (id) => idNovo('agua', semente, id, ocupados))

  // O chão: as peças que saem, as que mudam e as que nascem.
  const pecas = new Map(em.elo.pecas)
  const noChao = new Map(map.floor.map((p) => [p.id, p]))
  const saem: string[] = []
  const trocadas: FloorPiece[] = []
  const novas: FloorPiece[] = []
  for (const id of [...ruas.sairam.keys(), ...obras.sairam.keys()]) {
    saem.push(pecas.get(id) ?? '')
    pecas.delete(id)
  }
  const todasAsMudadas: readonly (readonly [number, { readonly antes: NoChao; readonly depois: NoChao }])[] = [...ruas.mudados, ...obras.mudados]
  for (const [id, { antes, depois }] of todasAsMudadas) {
    const peca = noChao.get(pecas.get(id) ?? '')
    if (peca === undefined) continue
    const nova = pecaMudada(peca, antes, depois, grade)
    if (nova !== peca) trocadas.push(nova)
  }
  for (const r of [...ruas.novos, ...obras.novos]) {
    const id = idNovo('cidade-rua', semente, r.id, ocupados)
    const peca = pecaNova(r, id, grade)
    if (peca === null) continue
    pecas.set(r.id, id)
    novas.push(peca)
  }

  // Os bairros, com as ruas que cada um abriu e a praça que ele puxou.
  const pracas = new Map(em.elo.pracas)
  const daPraca = new Map([...pracas].map(([area, bairro]) => [bairro, area]))
  const agoraNoChao = new Map([...noChao, ...[...trocadas, ...novas].map((p) => [p.id, p] as const)]) // as const: o par vira entrada do Map
  const donoDaRua = new Map(foto.ruas.flatMap((r) => (r.da === undefined || r.da === 0 ? [] : [[pecas.get(r.id) ?? '', r] as const]))) // as const: o par vira entrada do Map
  const comAsRuasDele = (b: BairroDoMapa): BairroDoMapa => {
    const ficam = b.ruasDele.filter(([id, chave]) => DA_PRACA.has(chave) || donoDaRua.get(id)?.da === b.id)
    const ja = new Set(ficam.map(([id]) => id))
    const entram = [...donoDaRua].flatMap(([id, r]): BairroDoMapa['ruasDele'] => {
      const peca = agoraNoChao.get(id)
      return r.da !== b.id || ja.has(id) || peca === undefined ? [] : [[id, (r.id % TETO_DA_CHAVE) + (r.largura <= LARGURA_DO_BECO ? PRIMEIRA_CHAVE_DE_BECO : 0), assinaturaDaRua(peca)]]
    })
    return entram.length === 0 && ficam.length === b.ruasDele.length ? b : { ...b, ruasDele: [...ficam, ...entram] }
  }
  const comAPraca = (b: BairroDoMapa): BairroDoMapa => {
    const area = daPraca.get(b.id)
    if (area === undefined || b.praca === undefined) return b
    const lajes = b.ruasDele.filter(([, chave]) => DA_PRACA.has(chave)).map(([id]) => id)
    if (areas.sairam.has(area)) {
      pracas.delete(area)
      saem.push(...lajes)
      const { praca: _saiu, ...resto } = b
      return { ...resto, escolhas: { ...b.escolhas, praca: false }, ruasDele: b.ruasDele.filter(([id]) => !lajes.includes(id)) }
    }
    const puxada = areas.mudados.get(area)
    if (puxada === undefined) return b
    const para = rodaDaPraca(puxada.depois.p)
    const { praca } = b
    const noLugar = new Map(lajes.flatMap((id) => {
      const peca = noChao.get(id)
      return peca === undefined ? [] : [[id, lajeNoLugar(peca, praca, para, grade)] as const] // as const: o par vira entrada do Map
    }))
    trocadas.push(...noLugar.values())
    return { ...b, praca: { ...praca, ...para }, ruasDele: b.ruasDele.map((r): RuaDoBairro => {
      const laje = noLugar.get(r[0])
      return laje === undefined ? r : [r[0], r[1], assinaturaDaRua(laje)]
    }) }
  }
  // O bairro apagado deixa as casas que ele mexeu, com a zona delas sem contorno: no mapa, bairro é só o que tem contorno.
  const comContorno = new Map(foto.zonas.filter(temForma).map((z) => [z.id, z]))
  const jaNoMapa = new Set((map.cidade?.bairros ?? []).map((b) => b.id))
  const bairros = [
    ...(map.cidade?.bairros ?? []).flatMap((b) => {
      const troca = zonas.mudados.get(b.id)
      if (!comContorno.has(b.id)) {
        // A praça vai com o bairro dela.
        saem.push(...b.ruasDele.filter(([, chave]) => DA_PRACA.has(chave)).map(([id]) => id))
        const area = daPraca.get(b.id)
        if (area !== undefined) pracas.delete(area)
        return []
      }
      return [comAPraca(comAsRuasDele(troca === undefined ? b : bairroMudado(b, troca.antes, troca.depois)))]
    }),
    ...[...comContorno.values()].filter((z) => !jaNoMapa.has(z.id)).map((z) => comAsRuasDele(bairroNovo(z))),
  ]

  // As casas: a tupla de quem não mudou é a mesma.
  const paletas = new Map(bairros.map((b) => [b.id, b.paleta]))
  const abertas = casasAbertas(map).map((a) => a.c).filter((c) => !casas.sairam.has(c[N]))
  const casasDepois = [
    ...(map.cidade?.casas ?? []).filter((c) => !casas.sairam.has(c[N])).map((c) => {
      const troca = casas.mudados.get(c[N])
      const pintura = zonas.mudados.get(c[BAIRRO])
      const trocouDePaleta = pintura !== undefined && pintura.antes.cores !== pintura.depois.cores
      if (troca === undefined && !trocouDePaleta) return c
      const casa = troca?.depois ?? cidade.pega('casas', c[N])
      return casa === null ? c : casaMudada(c, troca?.antes ?? casa, casa, paletas.get(casa.zona) ?? SEM_BAIRRO, trocouDePaleta, map.cidade?.estilo !== undefined)
    }),
    ...casas.novos.map((c) => casaNova(c, paletas.get(c.zona) ?? SEM_BAIRRO)),
  ]
  const muralhas = [
    ...(map.cidade?.muralhas ?? []).filter((m) => !muros.sairam.has(m.id)).map((m): MuralhaDoMapa => {
      const troca = muros.mudados.get(m.id)
      if (troca === undefined) return m
      const { p, fechada, largura, cadaTorre, quina } = troca.depois
      const { tiradas: _tiradas, postas: _postas, portoesPostos: _portoes, naAgua, ...resto } = m
      return { ...resto, p, fechada, largura, cadaTorre, quina, ...aMaoNoMuro(troca.depois, naAgua) }
    }),
    ...muros.novos.map((muro): MuralhaDoMapa => ({ id: muro.id, p: muro.p, fechada: muro.fechada, largura: muro.largura, cadaTorre: muro.cadaTorre, quina: muro.quina, ...aMaoNoMuro(muro), pecas: [], portoes: [] })),
  ]

  const deAntes: CidadeDoMapa = map.cidade ?? { grade, proximo: 1, bairros: [], casas: [], quintal: [] }
  const { muralhas: _muralhas, ...daqui } = deAntes
  const elo: EloDaCidade = { grade, pecas, aguas: daAgua.elo, pracas, nascidos: new Set(bairros.flatMap((b) => (em.elo.nascidos.has(b.id) || !jaNoMapa.has(b.id) ? [b.id] : []))) }
  const comCidade: CidadeDoMapa = { ...daqui, proximo: cidade.mesa.proximo, bairros, casas: casasDepois, ...(muralhas.length === 0 ? {} : { muralhas }) }
  const semAgua = comOConstrutor({ ...map, cidade: comCidade, floor: comAsRuas(map.floor, { cidade: comCidade, ruasNovas: novas, ruasTrocadas: trocadas, ruasQueSaem: saem }) }, elo, dados, false)
  const posto: MapData = nada(aguas) ? semAgua : { ...semAgua, aguas: [...daAgua.aguas] }
  // A ponte do rio nasce na rua que ele mexeu e na que passa pela água que ele mexeu; as outras ficam como estão.
  const daAguaMexida = todos(aguas).map(({ p, raio = 0 }) => caixaDosPontos(p, raio + PERTO_DA_AGUA))
  const naAguaMexida = ({ p, largura }: Rua): boolean => daAguaMexida.some((c) => caixasSeTocam(c, caixaDosPontos(p, largura)))
  const comPonte = new Set([...ruas.novos, ...[...ruas.mudados.values()].map(({ depois }) => depois), ...foto.ruas.filter(naAguaMexida)].flatMap(({ id }) => pecas.get(id) ?? []))
  const pronto = comOQueSaiDaConta(posto, comPonte, map.cidade?.muralhas ?? [], caixaDoQueMudou([...todos(casas), ...todos(noQuintal[0])], todos(noQuintal[2]), [ruas, obras, zonas, areas, noQuintal[1], aguas, muros]), abertas)
  const comOsObjetos = comOsFaroisNaPonta(comOsCanhoesDoMuro(pronto, em.foto.muros, foto.muros), [...obras.mudados.values(), ...[...obras.sairam.values()].map((antes) => ({ antes }))])
  const proximo = pronto.cidade?.proximo ?? cidade.mesa.proximo
  // A marca é a do mapa pronto: com as pontes e os portões que saíram da conta.
  return { map: comOConstrutor(comOsObjetos, elo, { ...dados, proximo: Math.max(proximo, dados.proximo) }), foto, elo, proximo, soNoConstrutor: soDaqui(daAgua.semLugar) }
}
/** Quanto a curva da água e a margem passam dos pontos que ele puxa, em casas. */
const PERTO_DA_AGUA = 8
/** Fica longe das chaves que a praça e a rua principal usam. */
const TETO_DA_CHAVE = 9000

/** O que o mapa de hoje calcula em cima disto: as pontes, os portões com as portas e o quintal em volta do que mudou. `eram` = as muralhas de antes do gesto. */
function comOQueSaiDaConta(map: MapData, comPonte: ReadonlySet<string>, eram: readonly MuralhaDoMapa[], mexida: Caixa, abertas: readonly CasaLeve[]): MapData {
  const antes = cenaDoMapa(map)
  const naAgua = comAsObras(antes, antes, comPonte)
  const { cena, portas } = comAsMuralhas(comOsPortoesLevados(naAgua.cena, eram))
  const vazia = !temMoinhoDaMao(cena) && cena.bairros.length + cena.casas.length + (cena.muralhas ?? []).length + (cena.monumentos ?? []).length === 0 && (map.cidade?.construtor === undefined || !temSoDele(map.cidade.construtor))
  const abertasAinda = new Set(abertas.map((c) => c[N]))
  // A casa aberta que ele apagou sai da lista, e leva a sala dela.
  const semAsApagadas = { ...cena, casas: cena.casas.filter((c) => (c[MARCAS] & MARCA_ABERTA) === 0 || abertasAinda.has(c[N])) }
  return comACidade(map, {
    cidade: vazia ? null : cidadeComQuintal(semAsApagadas, quintalDaCidade(semAsApagadas, zonaDoQuintal(mexida)).pecas),
    ruasNovas: [], ruasTrocadas: [], ruasQueSaem: [], obras: naAgua.obras, ...(portas === undefined ? {} : { portas }), mexida,
    nasceram: 0, sairam: 0, avisos: [], patios: 0, igual: false,
  })
}

/** Quanto o quintal passa da casa, em casas. */
const FUNDOS = 8
function caixaDoQueMudou(casas: readonly Casa[], plantas: readonly Planta[], outros: readonly OQueMudou<{ readonly p?: readonly Ponto[] }>[]): Caixa {
  return juntarCaixas([...casas.map((c) => caixaDosPontos([...cantosDaCasa(c), ...(c.caminho ?? [])], FUNDOS)), ...plantas.map(({ x, y }) => caixaDosPontos([[x, y]], 1)), ...outros.flatMap((o) => todos(o).flatMap(({ p }) => (p === undefined ? [] : [caixaDosPontos(p)])))])
}

/** O que o mapa de hoje não sabe guardar: a beira pintada sem contorno, a planta e a praça que ele desenhou, e quem ele escreveu. */
function soDoConstrutor({ zonas, areas, plantas, npcs }: DadosDaCidade['tabelas'], pracas: ReadonlyMap<number, number>): readonly Escolhido[] {
  return [
    ...zonas.filter((z) => !temForma(z)).map((z): Escolhido => ({ tabela: 'zonas', id: z.id })), ...areas.filter((a) => !pracas.has(a.id)).map((a): Escolhido => ({ tabela: 'areas', id: a.id })),
    ...plantas.map((p): Escolhido => ({ tabela: 'plantas', id: p.id })), ...npcs.map((n): Escolhido => ({ tabela: 'npcs', id: n.id })),
  ]
}
