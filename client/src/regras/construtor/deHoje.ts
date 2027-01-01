/**
 * A CIDADE DO MAPA NO CONSTRUTOR: lê as casas, as ruas, a água e as muralhas de hoje e devolve a cidade que o Construtor mexe. Nada muda
 * ao abrir: cada lote que hoje está sem casa entra como vazio de propósito, e a casa de hoje fica onde está. O caminho de volta é
 * `paraHoje.ts`. Puro, e aos pedaços: a tela não para.
 */
import { areaComSinal } from '../../lib/agua/aneis'
import { larguraDoRio } from '../../lib/agua/dados'
import { pontosDoCorredor } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisos'
import type { Agua, FloorPiece, MapData } from '../../types/map'
import type { BairroDoMapa, CasaLeve, CidadeDoMapa, PaletaDoBairro } from '../../types/mapa/cidade'
import type { UsoDaZona, Zona as ZonaDaPopulacao } from '../../types/populacao'
import { casasAbertas } from '../cidade/abertas'
import { CHAVE_DA_VOLTA_DA_PRACA, CHAVE_DO_MIOLO_DA_PRACA, LARGURA_DO_BECO } from '../cidade/becos'
import { medirLinha, numeroDoTexto, type Ponto } from '../cidade/contas'
import { curva } from '../cidade/mar/curvas'
import { ehBeira } from '../cidade/mar/obraDaRua'
import { BAIRRO, COR, GIRO, MARCAS, MODELO, N, PINTURA, X, Y, ehVila, medidaDoModelo, naPonte, temRoupaPropria } from '../cidade/modelos'
import { assinaturaDaRua, CHAOS_DA_RUA, chaoDosLugares, serveDeRua } from '../cidade/ruas'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import { tomarChao } from './bairro'
import { paletaPadrao } from './catalogo'
import type { Cidade } from './cidade'
import { pontosQueSeguem } from './curvaDeHoje'
import { dosDados, emDados, type DadosDaCidade } from './dados'
import { circulo, contornoEnxuto, pontosCurtos } from './indice'
import { linhaDaRua, VAGO } from './lugares'
import { MARCA_DA_MAO, MARCA_TRANCADA, telhadoDaCor, telhadoDaPintura } from './roupaDeHoje'
import type { AguaDaCidade, Area, Casa, EstiloDaCasa, Muro, Obra, Rua, TipoDeLote, TravessiaPedida, Zona } from './tipos'
import { vestirCasa } from './vestir'
import { pintarFaixa } from './zonas'

/** Quem é quem dos dois lados, para as peças que hoje têm nome em texto. A casa, o bairro e a muralha têm o mesmo número nos dois. */
export interface EloDaCidade {
  readonly grade: number
  /** Da rua, do cais, do píer e do quebra-mar: o id da peça de chão. */
  readonly pecas: ReadonlyMap<number, string>
  /** `anel` = qual das terras (ou lagoas) do mar ela é. Ausente = a água inteira. */
  readonly aguas: ReadonlyMap<number, { readonly agua: string; readonly anel?: number }>
  /** De que bairro é cada praça. */
  readonly pracas: ReadonlyMap<number, number>
  /** Os bairros que nasceram no Construtor: o quintal deles é o de `quintal.ts`. */
  readonly nascidos: ReadonlySet<number>
}
/** O que o mapa e o Construtor tinham em comum da última vez: o que difere disto é o que ele mexeu. */
export interface EmComum {
  readonly foto: DadosDaCidade['tabelas']
  readonly elo: EloDaCidade
}
export interface NoConstrutor extends EmComum {
  readonly cidade: Cidade
}

/** A travessia que o Construtor pede, para as de hoje. A de casas, a balsa e o barco não têm par: ficam como estão enquanto ele não escolhe outra. */
export const TRAVESSIAS_DE_HOJE: readonly (readonly [hoje: NonNullable<ObraDaRua['travessia']>, daqui: TravessiaPedida])[] = [['madeira', 'madeira'], ['pedra', 'pedra'], ['casas', 'casas'], ['torres', 'castelo'], ['nada', 'nada']]

/** O que cada uso da População vira no bairro. O que não tem par é casa simples. */
const TIPO_DO_USO: Readonly<Record<UsoDaZona, TipoDeLote>> = { moradia: 'simples', comercio: 'comercio', porto: 'porto', obra: 'oficina', parque: 'simples', industria: 'oficina', templo: 'templo', militar: 'simples', campo: 'simples', servico: 'comercio' }
const TIPO_DA_CLASSE: Readonly<Record<NonNullable<BairroDoMapa['classe']>, TipoDeLote>> = { nobres: 'nobre', comerciantes: 'comercio', artesaos: 'oficina', povo: 'simples', estrangeiros: 'simples' }
/** A riqueza de um bairro ligado é o padrão da zona dele. */
export const RIQUEZA = { rico: 0.9, medio: 0.45, pobre: 0.15 } as const // as const: os três padrões, cada um com o seu número
const PALETA_SEM_BAIRRO: PaletaDoBairro = 'barro'

/** As cores de cada estilo do Construtor: a da capital vem do estilo dela. */
const coresDaqui = (estilo: EstiloDaCasa, { imperio }: Partial<Pick<CidadeDoMapa, 'imperio'>>): string => imperio?.estilo ?? paletaPadrao(estilo)
const estiloDaqui = ({ imperio, estilo }: Partial<Pick<CidadeDoMapa, 'imperio' | 'estilo'>>): EstiloDaCasa => (imperio !== undefined ? 'imperio' : estilo !== undefined ? 'costeiro' : 'medieval')

function tipoDoBairro({ classe }: BairroDoMapa, zona: ZonaDaPopulacao | undefined): TipoDeLote {
  if (zona !== undefined) return zona.uso === 'moradia' && zona.padrao === 'rico' ? 'nobre' : TIPO_DO_USO[zona.uso]
  return classe === undefined ? 'simples' : TIPO_DA_CLASSE[classe]
}

function zonaDoBairro(b: BairroDoMapa, estilo: EstiloDaCasa, cores: string, ordem: number, daPopulacao: ZonaDaPopulacao | undefined): Zona {
  const { aperto, torto, tamanho, becos, patio } = b.escolhas
  return {
    id: b.id, tipo: tipoDoBairro(b, daPopulacao), nome: b.nome ?? '', estilo, cores: estilo === 'medieval' ? b.paleta : cores, andares: null,
    tamanho, aperto, torto, quintal: patio ? 0.5 : 0, semente: b.semente, tracado: becos ? 'torto' : 'nenhum', ordem, p: pontosCurtos(b.contorno),
    gente: b.quemMora === undefined ? null : { porCasa: [b.quemMora.porCasa, b.quemMora.porCasa], ...(daPopulacao === undefined ? {} : { riqueza: RIQUEZA[daPopulacao.padrao] }) },
  }
}
/** A casa cujo bairro já não existe ainda precisa de quem a vista. */
const zonaSolta = (id: number, estilo: EstiloDaCasa, cores: string): Zona => ({ id, tipo: 'simples', nome: '', estilo, cores, andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: id, gente: null })

const emCasas = (pontos: readonly { readonly x: number; readonly y: number }[], grade: number): Ponto[] => pontosCurtos(pontos.map((p): Ponto => [p.x / grade, p.y / grade]))

/** O asfalto do Construtor no catálogo de texturas do programa. Os outros chãos têm lá o mesmo nome. */
const ASFALTO_DE_HOJE = 'asfalto-com-oleo'
export const materialDoChao = (chao: Rua['chao']): string => (chao === 'asfalto' ? ASFALTO_DE_HOJE : chao)
/** O caminho de um material que a cidade não calça é desenhado como está; só o dia em que ele trocar o chão o muda. */
export const chaoDoMaterial = (material: string | undefined): Rua['chao'] => (material === ASFALTO_DE_HOJE ? 'asfalto' : (CHAOS_DA_RUA.find((c) => c === material) ?? 'paralelepipedo'))

/** A linha e a largura de uma peça de rua, como o Construtor guarda. */
function linhaDaPeca({ shape, material }: FloorPiece, grade: number): Pick<Rua, 'p' | 'largura' | 'chao' | 'reta'> | null {
  if (shape.kind !== 'corridor' || shape.points.length < 2) return null
  const pontos = emCasas(shape.points, grade)
  return {
    p: shape.suave === true && pontos.length > 2 ? pontosQueSeguem(pontos, emCasas(pontosDoCorredor(shape), grade), (p) => curva(p)) : pontos, largura: Math.round((Math.max(...shape.points.map((p) => p.width)) / grade) * 100) / 100,
    chao: chaoDoMaterial(material), reta: shape.suave !== true,
  }
}

const tipoDaRua = (largura: number, chao: Rua['chao']): string => (largura <= LARGURA_DO_BECO ? 'beco' : chao === 'cascalho' ? 'cascalho' : largura > 4 ? 'avenida' : 'pedra')

/** Cada água do térreo: o contorno dela e, no mar, cada terra e cada lagoa por cima. */
function aguasDoMapa(aguas: readonly Agua[], grade: number, grid: number, novo: () => number): { readonly registros: AguaDaCidade[]; readonly elo: EloDaCidade['aguas'] } {
  const elo = new Map<number, { readonly agua: string; readonly anel?: number }>()
  const registros: AguaDaCidade[] = []
  const por = (forma: Omit<AguaDaCidade, 'id' | 'ordem'>, agua: string, anel?: number): void => {
    const id = novo()
    registros.push({ ...forma, id, ordem: registros.length + 1 })
    elo.set(id, { agua, ...(anel === undefined ? {} : { anel }) })
  }
  for (const a of aguas) {
    if (pisoDe(a) !== 0 || a.pontos.length < 2) continue
    const nome = a.nome === undefined ? {} : { nome: a.nome }
    if (a.tipo === 'rio') por({ qual: 'rio', faz: 'agua', p: emCasas(a.pontos, grade), raio: (larguraDoRio(a) * grid) / grade / 2, beira: a.beira === 'pedra' ? 'cais' : 'praia', ...nome }, a.id)
    else por({ qual: a.tipo, faz: 'agua', p: emCasas(a.pontos, grade), folga: 0, beira: 'praia', ...nome }, a.id)
    // O anel de fora anda num sentido e o buraco dele no outro: o primeiro diz qual é qual.
    const deFora = Math.sign(areaComSinal(a.ilhas?.[0] ?? []))
    for (const [k, anel] of (a.ilhas ?? []).entries()) {
      const pontos = Array.from({ length: anel.length / 2 }, (_, i): Ponto => [anel[i * 2] / grade, anel[i * 2 + 1] / grade])
      if (pontos.length < 3) continue
      const terra = Math.sign(areaComSinal(anel)) === deFora
      por({ qual: terra ? 'terra' : 'lago', faz: terra ? 'terra' : 'agua', p: contornoEnxuto(pontos, PONTOS_DA_ILHA), folga: 0, beira: 'praia' }, a.id, k)
    }
  }
  return { registros, elo }
}
/** O máximo de pontos que ele puxa numa ilha: a margem de hoje tem centenas. */
const PONTOS_DA_ILHA = 60

/** As peças de chão que são rua ou obra na água, com o bairro que fez cada uma e continua dono dela. */
function ruasDaqui(map: MapData, grade: number, novo: () => number): { readonly ruas: Rua[]; readonly obras: Obra[]; readonly pecas: Map<number, string> } {
  const donos = new Map((map.cidade?.bairros ?? []).flatMap((b) => b.ruasDele.map(([id, chave, assinatura]) => [id, { bairro: b.id, chave, assinatura }] as const))) // as const: o par vira entrada do Map
  const doLugar = chaoDosLugares(map)
  const pecas = new Map<number, string>()
  const ruas: Rua[] = []
  const obras: Obra[] = []
  for (const peca of map.floor) {
    const dono = donos.get(peca.id)
    if (!serveDeRua(peca) || doLugar.has(peca.id) || peca.largo !== undefined || (dono !== undefined && DA_PRACA.has(dono.chave))) continue
    const linha = linhaDaPeca(peca, grade)
    if (linha === null) continue
    const id = novo()
    const feitio = peca.obra?.feitio
    pecas.set(id, peca.id)
    if (feitio !== undefined && !ehBeira(feitio)) obras.push({ id, feitio, ...linha, reta: linha.reta === true })
    else {
      const intacta = dono !== undefined && dono.assinatura === assinaturaDaRua(peca)
      ruas.push({ id, ...linha, tipo: tipoDaRua(linha.largura, linha.chao), travessia: TRAVESSIAS_DE_HOJE.find(([hoje]) => hoje === peca.obra?.travessia)?.[1] ?? 'auto', faixas: { e: [], d: [] }, ...(intacta ? { da: dono.bairro } : {}) })
    }
  }
  return { ruas, obras, pecas }
}
/** As duas lajes da praça são o chão dela, e não rua. */
export const DA_PRACA: ReadonlySet<number> = new Set([CHAVE_DA_VOLTA_DA_PRACA, CHAVE_DO_MIOLO_DA_PRACA])
const LADOS_DA_PRACA = 20

function casaDoMapa(c: CasaLeve, zona: Zona, paleta: PaletaDoBairro, aberta: boolean): Casa {
  const [w, d] = medidaDoModelo(c[MODELO])
  const semente = numeroDoTexto(`casa|${c[N]}`)
  const { andares, ...forma } = telhadoDaPintura(c[PINTURA])
  const daqui = vestirCasa(zona, { w, d, semente })
  // A forma da casa branca e da casa da capital é de quem desenha, e a cor da branca também: a tupla delas só diz o que ele mudou à mão.
  const roupa = { ...daqui.telhado, ...(zona.estilo === 'medieval' || andares > 0 ? forma : ehVila(c[MODELO]) ? { forma: 'patio' as const } : {}), ...(zona.estilo === 'costeiro' && !temRoupaPropria(c[PINTURA], c[COR]) ? {} : telhadoDaCor(c[COR], paleta)) } // as const: a forma é uma das do tipo
  const trancada = aberta || (c[MARCAS] & MARCA_TRANCADA) !== 0
  return { id: c[N], rua: 0, lado: 'e', t: 0, x: c[X], y: c[Y], giro: c[GIRO], w, d, q: 0, zona: zona.id, uso: zona.tipo, semente, mao: (c[MARCAS] & MARCA_DA_MAO) !== 0, trancada, aberta, andares: andares > 0 ? andares : daqui.andares, telhado: roupa }
}

/** As casas entram com a rua da frente delas. A que só dá para o cais fica como mexida à mão: nenhuma rua a segura, e ela não some. */
function* porAsCasas(c: Cidade, casas: readonly Casa[]): Generator<undefined, void, undefined> {
  for (const [k, casa] of casas.entries()) {
    const rua = c.ruaDaPorta(casa)
    c.mesa.poe('casas', rua === null ? { ...casa, mao: true, solta: true, semRua: true } : { ...casa, ...rua })
    if (k % POR_VEZ === POR_VEZ - 1) yield
  }
}
const POR_VEZ = 200

/** O lote que hoje não tem casa continua sem: nada nasce ao abrir, e "Encher vazios" e "Refazer" continuam valendo. */
export function* guardarOsVazios(c: Cidade): Generator<undefined, void, undefined> {
  for (let vez = 0; vez < VEZES_DE_VAGO; vez += 1) {
    yield* c.lotesAosPoucos()
    const vagas = c.vagas()
    if (vagas.length === 0) return
    for (const vaga of vagas) {
      const { rua: id, lado, s, w } = vaga
      const rua = c.exige('ruas', id)
      const { total } = medirLinha(linhaDaRua(rua))
      // Da segunda vez em diante sobra só nesga entre dois vazios: a beira inteira em volta dela se fecha mais larga a cada vez.
      const meia = (w / 2 + vez * w) / total
      const beira = pintarFaixa(rua.faixas[lado], s / total - meia, s / total + meia, () => [VAGO, 0])
      c.mesa.troca('ruas', id, { faixas: lado === 'e' ? { ...rua.faixas, e: beira } : { ...rua.faixas, d: beira } })
      // Sem isto o lote que este espremia só aparecia no primeiro gesto, e uma casa nascia longe da mão dele.
      c.largarOLote(vaga)
    }
    yield
  }
}
const VEZES_DE_VAGO = 12

/** `zonas` = as da População, para o bairro já chegar com o tipo de quem mora nele. */
export function* noConstrutor(map: MapData, zonas: readonly ZonaDaPopulacao[] = []): Generator<undefined, NoConstrutor, undefined> {
  const { cidade } = map
  const grade = cidade?.grade ?? map.grid
  const bairros = cidade?.bairros ?? []
  const muralhas = cidade?.muralhas ?? []
  const abertas = new Set(casasAbertas(map).map((a) => a.c[N]))
  const casas = [...(cidade?.casas ?? []), ...casasAbertas(map).map((a) => a.c)].filter((c) => !naPonte(c))
  let proximo = Math.max(cidade?.proximo ?? 1, ...bairros.map((b) => b.id + 1), ...muralhas.map((m) => m.id + 1))
  const novo = (): number => proximo++
  const estilo = estiloDaqui(cidade ?? {})
  const cores = coresDaqui(estilo, cidade ?? {})
  const porId = new Map(zonas.map((z) => [z.id, z]))
  const asZonas = new Map(bairros.map((b, k) => [b.id, zonaDoBairro(b, estilo, cores, k + 1, porId.get(b.quemMora?.zona ?? ''))]))
  const semBairro = new Map<number, Zona>()
  for (const c of casas) if (!asZonas.has(c[BAIRRO]) && !semBairro.has(c[BAIRRO])) semBairro.set(c[BAIRRO], zonaSolta(c[BAIRRO] > 0 ? c[BAIRRO] : novo(), estilo, cores))
  const aguas = aguasDoMapa(map.aguas ?? [], grade, map.grid, novo)
  const { ruas, obras, pecas } = ruasDaqui(map, grade, novo)
  const pracas = new Map<number, number>()
  const areas = bairros.flatMap(({ id, semente, praca }): Area[] => {
    if (praca === undefined) return []
    const area: Area = { id: novo(), tipo: 'praca', semente, p: pontosCurtos(circulo(praca.x, praca.y, praca.raio, LADOS_DA_PRACA)) }
    pracas.set(area.id, id)
    return [area]
  })
  const muros = muralhas.map(({ id, p, fechada, largura, cadaTorre, quina, tiradas, postas, portoesPostos, naAgua }): Muro => ({
    id, p: pontosCurtos(p), fechada, largura, cadaTorre, quina, nome: '',
    ...(tiradas === undefined ? {} : { tiradas }), ...(postas === undefined ? {} : { postas }), ...(portoesPostos === undefined ? {} : { portoes: portoesPostos }), ...(naAgua === undefined ? {} : { paraNaAgua: true }),
  }))
  const lado = (casasDoMapa: number): number => (casasDoMapa * map.grid) / grade
  const dados: DadosDaCidade = {
    versao: 1, largura: lado(map.width), altura: lado(map.height), semente: cidade?.pronta?.semente ?? 1, proximo,
    tabelas: { ruas, zonas: [...asZonas.values(), ...semBairro.values()], casas: [], areas, aguas: aguas.registros, obras, muros, plantas: [], npcs: [] },
  }
  const c = yield* dosDados(dados)
  c.mesa.abre('Abrir a cidade')
  // A beira de cada rua de dentro é do bairro: é nela que as casas dele nascem quando ele refizer ou puxar a rua.
  for (const { zona } of [...c.bairros.values()]) {
    tomarChao(c, zona, () => true)
    yield
  }
  const paletas = new Map(bairros.map((b) => [b.id, b.paleta]))
  yield* porAsCasas(c, casas.flatMap((casa) => {
    const zona = asZonas.get(casa[BAIRRO]) ?? semBairro.get(casa[BAIRRO])
    return zona === undefined ? [] : [casaDoMapa(casa, zona, paletas.get(casa[BAIRRO]) ?? PALETA_SEM_BAIRRO, abertas.has(casa[N]))]
  }))
  yield* guardarOsVazios(c)
  c.mesa.fecha()
  c.mesa.feitos = []
  return { cidade: c, foto: emDados(c).tabelas, elo: { grade, pecas, aguas: aguas.elo, pracas, nascidos: new Set() } }
}
