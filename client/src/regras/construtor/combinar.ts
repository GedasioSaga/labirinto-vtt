/**
 * O CONSTRUTOR E O MAPA COMBINADOS. `comOConstrutor` grava os dois no mesmo passo. `abrirDoMapa` abre: se nada mudou desde então, os dados
 * voltam como estavam; se outra ferramenta mexeu, o mapa é lido de novo, e cada registro que sobrou mantém, pelo número, o que só o
 * Construtor sabe dele (o nome, a beira pintada, a loja, quem mora). Puro, e aos pedaços.
 */
import type { Agua, MapData } from '../../types/map'
import type { BairroDoMapa, CasaLeve, MuralhaDoMapa } from '../../types/mapa/cidade'
import type { Cidade as CidadeDaPopulacao, Zona as ZonaDaPopulacao } from '../../types/populacao'
import { casasAbertas } from '../cidade/abertas'
import { comprimento, numeroDoTexto, type Ponto } from '../cidade/contas'
import { COR, GIRO, MODELO, N, PALETAS, PINTURA, PINTURAS, X, Y, medidaDoModelo } from '../cidade/modelos'
import { assinaturaDaRua, chaoDosLugares, serveDeRua } from '../cidade/ruas'
import { pisoDe } from '../../lib/pisos'
import { aneisNoLugar } from './aneisNoLugar'
import { meioDoContorno } from './arruar'
import { dosDados, emDados, type DadosDaCidade } from './dados'
import { segurarOsConhecidos } from './genteDoMapa'
import { guardarOsVazios, noConstrutor, type EloDaCidade, type NoConstrutor } from './deHoje'
import { eloAberto, type ConstrutorNoMapa, type EloGuardado } from './guardado'
import { VAGO } from './lugares'
import { pinturaDoTelhado, telhadoDaCor, telhadoDaPintura } from './roupaDeHoje'
import type { AguaDaCidade, Area, Casa, Faixa, Muro, Rua, Tabela, Zona } from './tipos'

// ---------------------------------------------------------------- as marcas

const resumo = (v: unknown): string => {
  const texto = JSON.stringify(v)
  return `${texto.length.toString(36)}.${numeroDoTexto(texto).toString(36)}`
}
/** Campo por campo, na mesma ordem sempre: o mapa que voltou do disco tem os campos noutra ordem. */
const marcaDoBairro = ({ contorno }: BairroDoMapa): string => resumo(contorno)
/** Muro em que ele não pôs nem tirou nada à mão tem a marca de sempre: o mapa de antes não se relê. */
const marcaDoMuro = ({ p, fechada, largura, cadaTorre, quina, tiradas, postas, portoesPostos, naAgua }: MuralhaDoMapa): string => {
  const aMao = tiradas ?? postas ?? portoesPostos ?? naAgua
  return resumo([p, fechada, largura, cadaTorre, quina, ...(aMao === undefined ? [] : [[tiradas, postas, portoesPostos, naAgua !== undefined]])])
}
const marcaDaAgua = ({ tipo, pontos, largura, ilhas, nome }: Agua, anel: number): string => resumo(anel < 0 ? [tipo, pontos.map((p) => [p.x, p.y]), largura, nome] : ilhas?.[anel])

/** O resumo de tudo o que `noConstrutor` lê do mapa. Não leva id de peça: a cópia da cena troca todos e continua a mesma cidade. */
export function marcaDoMapa(map: MapData): string {
  const { cidade } = map
  const doLugar = chaoDosLugares(map)
  return resumo([
    map.grid, map.width, map.height, cidade?.grade ?? map.grid, cidade?.imperio?.estilo, cidade?.estilo !== undefined,
    (cidade?.bairros ?? []).map((b) => [b.id, b.nome, marcaDoBairro(b), b.semente, b.paleta, b.classe, b.escolhas.aperto, b.escolhas.torto, b.escolhas.tamanho, b.escolhas.becos, b.escolhas.patio, b.praca?.x, b.praca?.y, b.praca?.raio, b.ruasDele.map(([, chave, assinatura]) => [chave, assinatura])]),
    cidade?.casas ?? [], casasAbertas(map).map((a) => a.c), (cidade?.muralhas ?? []).map((m) => [m.id, marcaDoMuro(m)]),
    map.floor.filter((p) => serveDeRua(p) && !doLugar.has(p.id)).map((p) => [assinaturaDaRua(p), p.largo]),
    (map.aguas ?? []).filter((a) => pisoDe(a) === 0).map((a) => [marcaDaAgua(a, -1), a.beira, a.ilhas]),
  ])
}

function eloGuardado(map: MapData, { pecas, aguas, pracas, nascidos }: EloDaCidade): EloGuardado {
  const chao = new Map(map.floor.map((p) => [p.id, p]))
  const daAgua = new Map((map.aguas ?? []).map((a) => [a.id, a]))
  return {
    pecas: [...pecas].map(([id, peca]) => {
      const noChao = chao.get(peca)
      return [id, peca, noChao === undefined ? '' : assinaturaDaRua(noChao)]
    }),
    aguas: [...aguas].map(([id, { agua, anel = -1 }]) => {
      const noMapa = daAgua.get(agua)
      return [id, agua, anel, noMapa === undefined ? '' : marcaDaAgua(noMapa, anel)]
    }),
    pracas: [...pracas], bairros: (map.cidade?.bairros ?? []).map((b) => [b.id, marcaDoBairro(b)]), muros: (map.cidade?.muralhas ?? []).map((m) => [m.id, marcaDoMuro(m)]), nascidos: [...nascidos],
  }
}

/** O mapa com o Construtor gravado nele. Sem registro nenhum não há o que gravar. `pronto` falso = o mapa ainda vai mudar neste passo, e a marca fica para depois. */
export function comOConstrutor(map: MapData, elo: EloDaCidade, dados: DadosDaCidade, pronto = true): MapData {
  if (Object.values(dados.tabelas).every((lista) => lista.length === 0)) {
    if (map.cidade?.construtor === undefined) return map
    const { construtor: _saiu, ...cidade } = map.cidade
    return { ...map, cidade }
  }
  const construtor: ConstrutorNoMapa = { dados, elo: eloGuardado(map, elo), marca: pronto ? marcaDoMapa(map) : '' }
  const cidade = map.cidade ?? { grade: elo.grade, proximo: dados.proximo, bairros: [], casas: [], quintal: [] }
  return { ...map, cidade: { ...cidade, construtor } }
}

// ---------------------------------------------------------------- abrir

/** `cidades` = as da População: dizem de que tipo é o bairro que o Construtor ainda não conhece, e quem o grupo já conhece não sai da casa dele. */
export function* abrirDoMapa(map: MapData, cidades: readonly CidadeDaPopulacao[] = []): Generator<undefined, NoConstrutor, undefined> {
  const aberto = yield* lerOMapa(map, cidades.flatMap((c) => c.zonas))
  const { cidade } = aberto
  yield* cidade.reconhecerAsApertadas()
  cidade.mesa.abre('Abrir a cidade')
  const prendeu = segurarOsConhecidos(cidade, { map, cidades })
  cidade.mesa.fecha()
  cidade.mesa.feitos = []
  // A foto já leva as famílias presas: abrir não muda o mapa, e o próximo gesto as grava.
  return prendeu ? { ...aberto, foto: emDados(cidade).tabelas } : aberto
}
function* lerOMapa(map: MapData, zonas: readonly ZonaDaPopulacao[]): Generator<undefined, NoConstrutor, undefined> {
  const guardado = map.cidade?.construtor
  if (guardado === undefined) return yield* noConstrutor(map, zonas)
  const elo = eloAberto(guardado.elo, map.cidade?.grade ?? map.grid)
  const noMapa = new Set([...map.floor, ...(map.aguas ?? [])].map((p) => p.id))
  const inteiro = [...elo.pecas.values()].every((id) => noMapa.has(id)) && [...elo.aguas.values()].every(({ agua }) => noMapa.has(agua))
  if (!inteiro || guardado.marca !== marcaDoMapa(map)) return yield* lerDeNovo(map, guardado, zonas)
  const cidade = yield* dosDados(guardado.dados)
  return { cidade, foto: emDados(cidade).tabelas, elo }
}

/** Os números da leitura nova trocados pelos de antes, peça por peça. O que é novo ganha um número que ninguém usou. */
function numerosDeAntes(antes: EloDaCidade, proximo: number): { readonly troca: (daqui: ReadonlyMap<number, unknown>) => ReadonlyMap<number, number>; readonly proximo: () => number } {
  let livre = proximo
  const chave = (v: unknown): string => JSON.stringify(v)
  const deAntes = new Map([...antes.pecas, ...antes.aguas, ...antes.pracas].map(([id, peca]) => [chave(peca), id]))
  return { troca: (daqui) => new Map([...daqui].map(([id, peca]) => [id, deAntes.get(chave(peca)) ?? livre++])), proximo: () => livre }
}

function* lerDeNovo(map: MapData, { dados, elo: guardado }: ConstrutorNoMapa, zonas: readonly ZonaDaPopulacao[]): Generator<undefined, NoConstrutor, undefined> {
  const lido = yield* noConstrutor(map, zonas)
  const agora = emDados(lido.cidade)
  const { tabelas: t } = agora
  const { tabelas: eram } = dados
  const deAntes = eloAberto(guardado, lido.elo.grade)
  const numeros = numerosDeAntes(deAntes, Math.max(dados.proximo, agora.proximo))
  const [ruaOuObra, aguas, pracas] = [numeros.troca(lido.elo.pecas), numeros.troca(aneisNoLugar(lido.elo.aguas, t.aguas, deAntes.aguas, eram.aguas)), numeros.troca(lido.elo.pracas)]
  const noMapa = (id: number, troca: ReadonlyMap<number, number>): number => troca.get(id) ?? id

  const mesma = marcasIguais(map, guardado)
  const velha = <T extends Tabela>(tabela: T): ReadonlyMap<number, DadosDaCidade['tabelas'][T][number]> => new Map(eram[tabela].map((r) => [r.id, r]))
  const [asRuas, asObras, asZonas, asCasas, asAreas, asAguas, osMuros] = [velha('ruas'), velha('obras'), velha('zonas'), velha('casas'), velha('areas'), velha('aguas'), velha('muros')]

  const zonasDepois = t.zonas.map((z) => zonaDepois(asZonas.get(z.id), z, mesma.bairros.has(z.id)))
  const ficaram = new Set(zonasDepois.map((z) => z.id))
  // A beira só pintada não está no mapa: fica. O bairro com contorno que sumiu de lá, alguém apagou.
  zonasDepois.push(...eram.zonas.filter((z) => z.p === undefined && !ficaram.has(z.id)))
  const comDono = new Set(zonasDepois.map((z) => z.id))

  const ruas = t.ruas.map((r): Rua => ruaDepois(asRuas.get(noMapa(r.id, ruaOuObra)), { ...r, id: noMapa(r.id, ruaOuObra) }, mesma.pecas, comDono))
  const mesmas = new Set(ruas.filter((r) => mesma.pecas.has(r.id)).map((r) => r.id))
  const paletas = new Map((map.cidade?.bairros ?? []).map((b) => [b.id, b.paleta]))
  const tuplas = new Map([...(map.cidade?.casas ?? []), ...casasAbertas(map).map((a) => a.c)].map((c) => [c[N], c]))
  const casas = t.casas.map((c): Casa => {
    const [antes, tupla] = [asCasas.get(c.id), tuplas.get(c.id)]
    const nova = { ...c, rua: noMapa(c.rua, ruaOuObra) }
    return antes === undefined || tupla === undefined ? nova : casaDepois(antes, nova, tupla, telhadoDaCor(tupla[COR], paletas.get(c.zona) ?? 'barro').cor, mesmas)
  })
  const quemMora = new Set(casas.map((c) => c.id))
  const daPraca = new Set(guardado.pracas.map(([area]) => area))
  const semElo = new Set(guardado.aguas.map(([id]) => id))
  const ultimaAgua = Math.max(0, ...eram.aguas.map((a) => a.ordem))

  const cidade = yield* dosDados({
    ...agora, semente: dados.semente, proximo: numeros.proximo(),
    tabelas: {
      ruas, zonas: zonasDepois, casas,
      areas: [...t.areas.map((a): Area => pracaDepois(asAreas.get(noMapa(a.id, pracas)), { ...a, id: noMapa(a.id, pracas) })), ...eram.areas.filter((a) => !daPraca.has(a.id))],
      aguas: [...t.aguas.map((a, k): AguaDaCidade => aguaDepois(asAguas.get(noMapa(a.id, aguas)), { ...a, id: noMapa(a.id, aguas), ordem: ultimaAgua + k + 1 }, mesma.aguas)), ...eram.aguas.filter((a) => !semElo.has(a.id))],
      obras: t.obras.map((o) => {
        const id = noMapa(o.id, ruaOuObra)
        const antes = asObras.get(id)
        return antes !== undefined && mesma.pecas.has(id) ? antes : { ...antes, ...o, id }
      }),
      muros: t.muros.map((m): Muro => {
        const antes = osMuros.get(m.id)
        return antes === undefined ? m : mesma.muros.has(m.id) ? antes : { ...antes, ...m, nome: antes.nome }
      }),
      plantas: eram.plantas, npcs: eram.npcs.map((n) => (n.casa === 0 || quemMora.has(n.casa) ? n : { ...n, casa: 0 })),
    },
  })
  // O lote da casa que a outra ferramenta tirou fica vazio, como em toda abertura.
  cidade.mesa.abre('Abrir a cidade')
  yield* guardarOsVazios(cidade)
  cidade.mesa.fecha()
  cidade.mesa.feitos = []
  const comONumero = <V>(daqui: ReadonlyMap<number, V>, troca: ReadonlyMap<number, number>): ReadonlyMap<number, V> => new Map([...daqui].map(([id, v]) => [noMapa(id, troca), v]))
  return { cidade, foto: emDados(cidade).tabelas, elo: { grade: lido.elo.grade, pecas: comONumero(lido.elo.pecas, ruaOuObra), aguas: comONumero(lido.elo.aguas, aguas), pracas: comONumero(lido.elo.pracas, pracas), nascidos: new Set(guardado.nascidos.filter((id) => ficaram.has(id))) } }
}

interface MarcasIguais {
  readonly pecas: ReadonlySet<number>
  readonly aguas: ReadonlySet<number>
  readonly bairros: ReadonlySet<number>
  readonly muros: ReadonlySet<number>
}
/** Os registros cuja peça no mapa é a mesma da última vez. */
function marcasIguais(map: MapData, antes: EloGuardado): MarcasIguais {
  const agora = eloGuardado(map, eloAberto(antes, map.grid))
  const iguais = <L extends readonly [number, ...(string | number)[]]>(eram: readonly L[], sao: readonly L[]): ReadonlySet<number> => {
    const marcas = new Map(sao.map((l) => [l[0], l[l.length - 1]]))
    return new Set(eram.filter((l) => l[l.length - 1] !== '' && marcas.get(l[0]) === l[l.length - 1]).map((l) => l[0]))
  }
  return { pecas: iguais(antes.pecas, agora.pecas), aguas: iguais(antes.aguas, agora.aguas), bairros: iguais(antes.bairros, agora.bairros), muros: iguais(antes.muros, agora.muros) }
}

// ---------------------------------------------------------------- cada registro: o que o mapa diz, mais o que só o Construtor sabe

const TORTO_DE_QUEM_NAO_DISSE = 0.5
function zonaDepois(antes: Zona | undefined, agora: Zona, mesmoContorno: boolean): Zona {
  if (antes === undefined) return agora
  const { nome, semente, aperto, torto, tamanho, cores, p } = agora
  const deTelha = antes.estilo === 'medieval' && agora.estilo === 'medieval' && PALETAS.some((v) => v.id === antes.cores)
  const comum: Zona = { ...antes, nome, semente, aperto, tamanho, ...((antes.torto ?? TORTO_DE_QUEM_NAO_DISSE) === torto ? {} : { torto }), ...(deTelha ? { cores } : {}) }
  if (mesmoContorno) return comum
  const { p: _p, curva: _curva, ...semForma } = comum
  // Sem contorno na leitura: o bairro saiu do mapa e deixou casas, ou ela sempre foi só a beira pintada.
  return p === undefined ? (antes.p === undefined ? antes : semForma) : { ...semForma, p }
}

function ruaDepois(antes: Rua | undefined, agora: Rua, iguais: ReadonlySet<number>, comDono: ReadonlySet<number>): Rua {
  const semOsQueSairam = (f: readonly Faixa[]): readonly Faixa[] => (f.every(([, , zona]) => zona <= 0 || comDono.has(zona)) ? f : f.map(([de, ate, zona, vez]): Faixa => [de, ate, zona <= 0 || comDono.has(zona) ? zona : VAGO, vez]))
  const r: Rua = antes === undefined ? agora : iguais.has(agora.id) ? { ...antes, da: agora.da } : { ...antes, ...agora, tipo: agora.tipo, faixas: agora.faixas }
  return { ...r, faixas: { e: semOsQueSairam(r.faixas.e), d: semOsQueSairam(r.faixas.d) } }
}

/** `cor` = a que a tupla mostra. `mesmas` = as ruas que ninguém mexeu: a casa nelas guarda o endereço. */
function casaDepois(antes: Casa, agora: Casa, tupla: CasaLeve, cor: string, mesmas: ReadonlySet<number>): Casa {
  const [w, d] = medidaDoModelo(tupla[MODELO])
  const noLugar = antes.x === tupla[X] && antes.y === tupla[Y] && antes.giro === tupla[GIRO]
  const endereco = noLugar && (antes.rua === 0 || mesmas.has(antes.rua)) ? {} : { rua: agora.rua, lado: agora.lado, t: agora.t, solta: agora.solta, semRua: agora.semRua, caminho: null }
  return {
    ...antes, x: agora.x, y: agora.y, giro: agora.giro, zona: agora.zona, trancada: agora.trancada, aberta: agora.aberta, mao: agora.mao || antes.mao, ...endereco,
    ...(Math.abs(w - antes.w) < CENTESIMO && Math.abs(d - antes.d) < CENTESIMO ? {} : { w, d }),
    ...(mesmoTelhado(antes, tupla, cor) ? {} : { telhado: { ...agora.telhado, h: antes.telhado.h }, andares: agora.andares }),
  }
}
const CENTESIMO = 0.011
function mesmoTelhado({ telhado, andares }: Casa, tupla: CasaLeve, cor: string): boolean {
  const pintura = tupla[PINTURA]
  // O número de hoje não guarda os andares, e a cor e a forma da cidade branca e da capital são de quem desenha.
  if (pintura < PINTURAS) return telhado.material === 'cal' || telhado.cor === cor || telhado.forma !== telhadoDaPintura(pintura).forma
  return pinturaDoTelhado(telhado, andares) === pintura && telhado.cor.toLowerCase() === cor.toLowerCase()
}

function pracaDepois(antes: Area | undefined, agora: Area): Area {
  if (antes === undefined) return agora
  return mesmaRoda(antes.p, agora.p) ? antes : { ...antes, p: agora.p }
}
/** A praça de bairro é sempre redonda no mapa: o que conta é o meio e o raio. */
function mesmaRoda(a: readonly Ponto[], b: readonly Ponto[]): boolean {
  const roda = (p: readonly Ponto[]): readonly [number, number, number] => {
    const [x, y] = meioDoContorno(p)
    return [x, y, p.reduce((soma, [u, v]) => soma + comprimento(u - x, v - y), 0) / p.length]
  }
  const [de, para] = [roda(a), roda(b)]
  return de.every((v, k) => Math.abs(v - para[k]) < PERTO_DA_RODA)
}
const PERTO_DA_RODA = 0.15

const aguaDepois = (antes: AguaDaCidade | undefined, agora: AguaDaCidade, iguais: ReadonlySet<number>): AguaDaCidade =>
  // A terra não se confia à marca: com a costa mexida, o anel que tem o número dela pode ser o de outra ilha.
  (antes === undefined ? agora : iguais.has(agora.id) && agora.faz !== 'terra' ? antes : { ...antes, ...agora, ordem: antes.ordem, beira: antes.beira })
