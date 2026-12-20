/**
 * Aceite da T3b, RODADA 2 (plano 10, seção 6, linha T3b, item 2: as cadeias novas do NORTE e do OESTE), escrito antes
 * da construção. Sem navegador:
 * (1) as Linhas Norte e Oeste com 5 elos, provadas ELO POR ELO pela busca (`validateTokenMove`): o elo 1 não se alcança
 *     com o Esgoto Parado; cada elo k só depois do k-1; no fim a tranca solta e a luz dela acende (a lista, pelo toque);
 * (2) a ventilação: a tiragem desliga o gás das 3 câmaras de ar (3 bolsões) pelo `rodarToque`;
 * (3) a cadeia da represa: a descarga de emergência seca o anel (a ilha se alcança) e enche a galeria da Montante (a casa
 *     da água deixa de se alcançar); o ralo da galeria a seca (as duas se alcançam);
 * (4) cada lista nova ou mudada, tocada 2 vezes, volta ao arquivo; os painéis do norte e do oeste leem um estado (a
 *     catraca `PAINEIS_SEM_LISTA` desce); a chave-mestra abre cada porta de mão única pela lista (do lado que não abria);
 * (5) as ligações à mão em blocos na meta; os rótulos que se atropelavam, separados pela folga mínima; nenhum rótulo
 *     novo em cima de outro; o piso sobe; o teto de palavras; nenhum nome de personagem nem de criatura.
 */
import { sideOfWall } from '../../src/lib/doorReach'
import type { EstadoDoMundo } from '../../src/lib/estadoDoMundo'
import type { Cronometro } from '../../src/regras/cronometro'
import { novoMundo } from '../../src/regras/automacao/mundo'
import { planoDoToque } from '../../src/regras/automacao/plano'
import { automacaoNoMapa, rodarToque, type AcionavelNoMapa } from '../../src/regras/automacao/toque'
import type { EfeitoDaAutomacao, MapData } from '../../src/types/map'
import { casaDoPonto, MUDANCAS } from './busca'
import { CASA } from './geometria'
import {
  AGUA_DA_GALERIA,
  CAIXA_DO_NORTE,
  CAIXA_DO_OESTE,
  CASA_DA_AGUA_DA_GALERIA,
  ESCALA_DA_FOTO,
  ESTADOS_DA_T3B2,
  FOLGA_MINIMA_ENTRE_ROTULOS,
  GAS_DAS_CAMARAS,
  NOME_DA_CHAVE_MESTRA,
  PAINEIS_QUE_LEEM,
  PINOS_NOVOS_DA_T3B2,
  PISO_DA_RODADA_1,
  PONTO_DA_ILHA,
  PREFIXO_DA_CHAVE_MESTRA,
  RALO_DA_GALERIA,
  REGISTRO_DA_TIRAGEM,
  ROTULOS_QUE_ATROPELAVAM,
  type RefDoRotulo,
} from './pecasDaT3b2'
import { META_DE_BLOCOS_A_MAO, PAINEIS_SEM_LISTA } from './pecasDaT3b'
import { blocosAMao, calcularPiso, duracao, maosDoMapa, tabelaDoPiso } from './piso-de-tempo'
import { idasEVoltas } from './provasDaT3b'
import { contarPalavras, PARTE_1, PARTE_2, TETO_DO_MAPA } from './provasDaT1b'
import { analisar, type Analise, type Estado } from './provas'
import { LINHA_OESTE, type Elo } from './provasDaT2'
import { LINHA_NORTE, nomesProibidos } from './provasDaT3'

export interface ProvaDaT3b2 {
  linhas: string[]
  falhas: string[]
}

/** Os painéis que a rodada 2 tem de tirar do limite conhecido (o máximo que pode sobrar: 6 menos estes 3). */
export const PAINEIS_QUE_SAEM = PAINEIS_QUE_LEEM.map((p) => p.objeto)
export const TETO_DE_PAINEIS_SEM_LISTA = 3
/** As listas que a rodada 2 cria ou muda (além das fechaduras da chave-mestra): todas mudam e voltam. */
const LISTAS_MUDADAS = ['registro-da-descarga', 'registro-do-fundo', 'valvula-da-linha-norte', 'registro-do-resfriamento', 'valvula-do-vapor', 'valvula-da-linha-oeste', 'descarga-de-emergencia', ...PINOS_NOVOS_DA_T3B2, ...PAINEIS_QUE_SAEM]

/** Uma linha de 5 elos provada pela busca, com uma análise só (cada cenário = os elos já feitos). */
function provarElos(mapa: MapData, a: Analise, nome: string, elos: readonly Elo[], tranca: string, falhas: string[]): string[] {
  const linhas: string[] = []
  const faltam = elos.filter((e) => !mapa.pins.some((p) => p.id === e.valvula) || MUDANCAS[e.mudanca] === undefined).map((e) => e.valvula)
  if (elos.length < 5) falhas.push(`Linha ${nome}: ${elos.length} elos (quer 5)`)
  if (faltam.length > 0) {
    falhas.push(`Linha ${nome}: elos fora do mapa ou da busca: ${faltam.join(', ')}`)
    return linhas
  }
  const casa = (id: string): number => {
    const p = mapa.pins.find((q) => q.id === id)
    return p ? casaDoPonto(a.grade, p.x, p.y) : -1
  }
  const noParado = a.rodar(PARTE_1).dist[casa(elos[0].valvula)]
  linhas.push(`Linha ${nome}, ${elos[0].valvula} com o Esgoto Parado: ${noParado}`)
  if (noParado >= 0) falhas.push(`Linha ${nome}: ${elos[0].valvula} alcançável com o Esgoto Parado`)
  const corridas = elos.map((_, j) => a.rodar([...PARTE_2, ...elos.slice(0, j).map((e) => e.mudanca)]).dist)
  elos.forEach((e, k) => {
    const com = corridas[k][casa(e.valvula)]
    const sem = k === 0 ? -1 : corridas[k - 1][casa(e.valvula)]
    linhas.push(`Linha ${nome}, elo ${k + 1} ${e.valvula}: sem o elo ${k} ${k === 0 ? '-' : sem}, com ${com}`)
    if (com < 0 || sem >= 0) falhas.push(`Linha ${nome}, elo ${k + 1} ${e.valvula}: sem o anterior ${sem}, com ${com}`)
  })
  const depois = elos.reduce((m, e) => MUDANCAS[e.mudanca](m), mapa)
  const porta = depois.walls.find((w) => w.id === tranca)?.door
  const luz = depois.lights.find((l) => l.id === `luz-${tranca}`)
  const solta = porta?.open === true && porta.locked !== true && luz !== undefined && luz.apagada !== true
  linhas.push(`Linha ${nome}, fim: ${tranca} ${solta ? 'solta, luz acesa' : 'PRESA ou luz apagada'}`)
  if (!solta) falhas.push(`Linha ${nome}: a ${tranca} não solta com a luz`)
  return linhas
}

/** Bolsões (casas ligadas pelos lados) de um gás pintado; 0 se o gás estiver desligado ou não existir. */
export function bolsoesDoGas(mapa: MapData, id: string): number {
  const g = mapa.gas?.gases.find((x) => x.id === id)
  if (!g || g.desligado === true || !mapa.gas) return 0
  const colunas = mapa.gas.colunas
  const bits = Uint8Array.from(atob(g.casas[0]?.bits ?? ''), (c) => c.charCodeAt(0))
  const total = colunas * mapa.gas.linhas
  const visto = new Uint8Array(total)
  const tem = (i: number): boolean => ((bits[i >> 3] ?? 0) & (1 << (i & 7))) !== 0
  let n = 0
  for (let i = 0; i < total; i += 1) {
    if (!tem(i) || visto[i] === 1) continue
    n += 1
    const pilha = [i]
    visto[i] = 1
    while (pilha.length > 0) {
      const c = pilha.pop() ?? 0
      const x = c % colunas
      for (const v of [c - colunas, c + colunas, x > 0 ? c - 1 : -1, x < colunas - 1 ? c + 1 : -1]) if (v >= 0 && v < total && visto[v] === 0 && tem(v)) (visto[v] = 1), pilha.push(v)
    }
  }
  return n
}

/** O toque do mestre ("Acionar agora") com os estados dados: o mundo depois, ou o motivo da recusa. */
function tocarComEstados(mapa: MapData, acionavel: AcionavelNoMapa, estados: readonly EstadoDoMundo[], cronometros: readonly Cronometro[]): ReturnType<typeof novoMundo> | string {
  const automacao = automacaoNoMapa(mapa, acionavel)
  if (automacao === undefined) return 'sem lista'
  const plano = planoDoToque(automacao, { origem: 'mestre', estados, mochila: [], perto: true, agoraMs: 0 })
  if ('recusa' in plano) return `recusou (${plano.recusa})`
  return rodarToque(acionavel, automacao, plano, novoMundo(mapa, 0, { estados, cronometros })).mundo
}

/** A caixa do rótulo em casas, na escala da foto (ver `ESCALA_DA_FOTO`); `null` se a coisa não existe ou não tem nome. */
export function caixaDoRotulo(mapa: MapData, [tipo, id]: RefDoRotulo): { x0: number; x1: number; y0: number; y1: number; texto: string } | null {
  const e = ESCALA_DA_FOTO
  const casas = (px: number): number => px / e.pxPorCasa
  const meiaAltura = casas(e.alturaPx) / 2
  const deIcone = (x: number, y: number, texto: string): { x0: number; x1: number; y0: number; y1: number; texto: string } => ({ x0: x - casas(e.iconePx) / 2, x1: x + casas(e.iconePx) / 2 + casas(2 + texto.length * e.pxPorLetra), y0: y - meiaAltura, y1: y + meiaAltura, texto })
  if (tipo === 'pino') {
    const p = mapa.pins.find((q) => q.id === id)
    return p && (p.nome ?? '') !== '' ? deIcone(p.x / CASA, p.y / CASA, p.nome ?? '') : null
  }
  if (tipo === 'desafio') {
    const d = (mapa.desafios ?? []).find((q) => q.id === id)
    return d && d.lugar.tipo === 'ponto' ? deIcone(d.lugar.x / CASA, d.lugar.y / CASA, d.nome) : null
  }
  const r = mapa.regions.find((q) => q.id === id)
  const nome = r?.room?.name ?? ''
  if (!r || nome === '') return null
  const xs = r.points.map((p) => p.x / CASA)
  const ys = r.points.map((p) => p.y / CASA)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2 + e.salaAbaixoDoMeio
  const meia = casas(8 + nome.length * e.pxPorLetra) / 2
  return { x0: cx - meia, x1: cx + meia, y0: cy - meiaAltura, y1: cy + meiaAltura, texto: nome }
}

/** A folga entre 2 caixas (casas): positiva = separadas por esse tanto num dos eixos; negativa = uma em cima da outra. */
export function folgaEntre(a: { x0: number; x1: number; y0: number; y1: number }, b: { x0: number; x1: number; y0: number; y1: number }): number {
  return Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1)
}

/** Todos os rótulos (pinos, desafios, salas) cujo ponto cai na caixa [x0, y0, x1, y1) em casas. */
export function rotulosNaCaixa(mapa: MapData, [x0, y0, x1, y1]: readonly [number, number, number, number]): RefDoRotulo[] {
  const na = (x: number, y: number): boolean => x >= x0 && x < x1 && y >= y0 && y < y1
  const salas = mapa.regions.filter((r) => {
    const xs = r.points.map((p) => p.x / CASA)
    const ys = r.points.map((p) => p.y / CASA)
    return na((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2)
  })
  return [
    ...mapa.pins.filter((p) => na(p.x / CASA, p.y / CASA)).map((p): RefDoRotulo => ['pino', p.id]),
    ...(mapa.desafios ?? []).filter((d) => d.lugar.tipo === 'ponto' && na(d.lugar.x / CASA, d.lugar.y / CASA)).map((d): RefDoRotulo => ['desafio', d.id]),
    ...salas.map((r): RefDoRotulo => ['sala', r.id]),
  ]
}

/** Os pares de rótulos encavalados (folga negativa) na caixa. */
export function rotulosEncavalados(mapa: MapData, caixa: readonly [number, number, number, number]): Array<{ a: RefDoRotulo; b: RefDoRotulo; folga: number }> {
  const refs = rotulosNaCaixa(mapa, caixa).flatMap((ref) => {
    const c = caixaDoRotulo(mapa, ref)
    return c ? [{ ref, c }] : []
  })
  const saida: Array<{ a: RefDoRotulo; b: RefDoRotulo; folga: number }> = []
  for (let i = 0; i < refs.length; i += 1) for (let j = i + 1; j < refs.length; j += 1) {
    const f = folgaEntre(refs[i].c, refs[j].c)
    if (f < 0) saida.push({ a: refs[i].ref, b: refs[j].ref, folga: f })
  }
  return saida
}

const mostrar = (r: RefDoRotulo): string => `${r[0]} ${r[1]}`

/** O aceite inteiro da rodada 2. */
export function provarT3b2(mapa: MapData, estados: Estado[], estadosDoMundo: readonly EstadoDoMundo[], cronometros: readonly Cronometro[]): ProvaDaT3b2 {
  const linhas: string[] = []
  const falhas: string[] = []
  for (const e of ESTADOS_DA_T3B2) if (!estados.some((x) => x.id === e.id)) falhas.push(`estado ${e.id} fora da aventura`)

  // (1) As Linhas Norte e Oeste, 5 elos cada, pela busca.
  const a = analisar(mapa, estados)
  linhas.push(...provarElos(mapa, a, 'Norte', LINHA_NORTE, 'tranca-n', falhas))
  linhas.push(...provarElos(mapa, a, 'Oeste', LINHA_OESTE, 'tranca-o', falhas))

  // (2) A ventilação: 3 bolsões nas câmaras; a tiragem os desliga.
  const antes = bolsoesDoGas(mapa, GAS_DAS_CAMARAS)
  const tiragem = tocarComEstados(mapa, { tipo: 'pino', id: REGISTRO_DA_TIRAGEM }, estadosDoMundo, cronometros)
  const depois = typeof tiragem === 'string' ? -1 : bolsoesDoGas(tiragem.mapa, GAS_DAS_CAMARAS)
  linhas.push(`ventilação: ${GAS_DAS_CAMARAS} com ${antes} bolsões; depois da tiragem ${typeof tiragem === 'string' ? tiragem : depois}`)
  if (antes !== 3 || depois !== 0) falhas.push(`a tiragem não desliga os 3 bolsões das câmaras (antes ${antes}, depois ${typeof tiragem === 'string' ? tiragem : depois})`)

  // (3) A cadeia da represa: a ilha (Mercado) e a casa da água da galeria (Montante), elo por elo.
  const ilha = mapa.pins.find((p) => p.id === PONTO_DA_ILHA)
  const temCadeia = (mapa.aguas ?? []).some((x) => x.id === AGUA_DA_GALERIA) && mapa.pins.some((p) => p.id === RALO_DA_GALERIA)
  if (!ilha || !temCadeia) falhas.push(`a cadeia da represa: ${!ilha ? `sem o pino ${PONTO_DA_ILHA}` : `sem a ${AGUA_DA_GALERIA} ou o ${RALO_DA_GALERIA}`}`)
  else {
    const cIlha = casaDoPonto(a.grade, ilha.x, ilha.y)
    const cAgua = casaDoPonto(a.grade, CASA_DA_AGUA_DA_GALERIA.x * CASA, CASA_DA_AGUA_DA_GALERIA.y * CASA)
    const ralo = mapa.pins.find((p) => p.id === RALO_DA_GALERIA)
    const cRalo = ralo ? casaDoPonto(a.grade, ralo.x, ralo.y) : -1
    const d0 = a.rodar(PARTE_2).dist
    const d1 = a.rodar([...PARTE_2, 'emergencia']).dist
    const d2 = a.rodar([...PARTE_2, 'emergencia', 'represa']).dist
    linhas.push(`cadeia da represa: antes ilha ${d0[cIlha]}, galeria ${d0[cAgua]}; descarga: ilha ${d1[cIlha]}, galeria ${d1[cAgua]}, ralo ${d1[cRalo]}; ralo: ilha ${d2[cIlha]}, galeria ${d2[cAgua]}`)
    if (d0[cIlha] >= 0 || d0[cAgua] < 0) falhas.push('cadeia da represa: na Parte 2 a ilha já se alcança ou a galeria já está cortada')
    if (d1[cIlha] < 0 || d1[cAgua] >= 0 || d1[cRalo] < 0) falhas.push('cadeia da represa: a descarga não seca o anel, não enche a galeria ou o ralo fica fora de alcance')
    if (d2[cIlha] < 0 || d2[cAgua] < 0) falhas.push('cadeia da represa: o ralo não seca a galeria')
  }

  // (4) As listas novas e mudadas: mudam e voltam.
  const chaves = mapa.pins.filter((p) => p.id.startsWith(PREFIXO_DA_CHAVE_MESTRA)).map((p) => p.id)
  const voltas = idasEVoltas(mapa, estadosDoMundo, cronometros)
  for (const id of [...LISTAS_MUDADAS, ...chaves]) {
    const v = voltas.find((x) => x.id === id)
    if (!v || !v.muda || !v.volta) falhas.push(`lista ${id}: ${!v ? 'sem lista' : `${v.muda ? 'muda' : 'NÃO MUDA'} e ${v.volta ? 'volta' : 'NÃO VOLTA'} ${v.nota}`}`)
  }
  linhas.push(`listas da rodada 2 tocadas 2 vezes: ${LISTAS_MUDADAS.length + chaves.length}; do mapa todo: ${voltas.length}, voltam ${voltas.filter((v) => v.volta).length}`)

  // (4) Os painéis do norte e do oeste leem um estado que uma válvula mexe; a catraca desce.
  for (const p of PAINEIS_QUE_LEEM) {
    if (PAINEIS_SEM_LISTA[p.objeto] !== undefined) falhas.push(`painel ${p.objeto} ainda no limite conhecido`)
    const leituras = Object.keys(p.frases).map((valor) => {
      const mundo = tocarComEstados(mapa, { tipo: 'objeto', id: p.objeto }, estadosDoMundo.map((e) => (e.id === p.estado ? { ...e, atual: valor } : e)), cronometros)
      return typeof mundo === 'string' ? mundo : mundo.eventos.flatMap((ev) => (ev.tipo === 'avisar' ? [ev.frase] : [])).join(' ')
    })
    const mexe = [...mapa.pins.map((x) => x.automacao), ...mapa.props.map((x) => x.automacao)].some((l) => (l?.efeitos ?? []).some((ef: EfeitoDaAutomacao) => ef.tipo === 'estado' && ef.alvo === p.estado))
    linhas.push(`painel ${p.objeto} (${p.estado}): ${leituras.map((l) => `"${l}"`).join(' / ')}; uma válvula mexe o estado: ${mexe}`)
    if (leituras.some((l) => l === '' || l.startsWith('sem lista') || l.startsWith('recusou')) || new Set(leituras).size !== leituras.length || !mexe) falhas.push(`painel ${p.objeto} não lê ${p.estado}`)
  }
  const semLista = Object.keys(PAINEIS_SEM_LISTA).length
  linhas.push(`LIMITE CONHECIDO, painéis sem estado: ${semLista} (${Object.keys(PAINEIS_SEM_LISTA).join(', ')})`)
  if (semLista > TETO_DE_PAINEIS_SEM_LISTA) falhas.push(`painéis sem estado: ${semLista} (teto ${TETO_DE_PAINEIS_SEM_LISTA})`)

  // (4) A chave-mestra pela lista: em cada porta de mão única, a fechadura do lado que não abre a abre.
  for (const w of mapa.walls.filter((x) => x.door?.opensFrom !== undefined)) {
    const fechadura = mapa.pins.find((p) => p.id.startsWith(PREFIXO_DA_CHAVE_MESTRA) && p.automacao?.emperrada?.quando.tipo === 'semItem' && p.automacao.emperrada.quando.item === NOME_DA_CHAVE_MESTRA && p.automacao.efeitos.some((e) => e.tipo === 'porta' && e.alvo === w.id && e.valor === 'abrir'))
    const lado = fechadura ? sideOfWall({ x: fechadura.x, y: fechadura.y }, w) : null
    const toque = fechadura ? tocarComEstados(mapa, { tipo: 'pino', id: fechadura.id }, estadosDoMundo, cronometros) : 'sem fechadura'
    const abre = typeof toque !== 'string' && toque.mapa.walls.some((x) => x.id === w.id && x.door?.open === true)
    linhas.push(`chave-mestra na porta ${w.id}: ${fechadura ? `${fechadura.id}, lado ${lado} (a porta abre do ${w.door?.opensFrom}), abre ${abre}` : 'SEM fechadura'}`)
    if (!fechadura || lado === null || lado === w.door?.opensFrom || !abre) falhas.push(`chave-mestra: a porta ${w.id} não abre pela lista do lado de lá`)
  }

  // (5) As ligações à mão em blocos.
  const blocos = blocosAMao(maosDoMapa(mapa))
  linhas.push(`ligações à mão: ${blocos.length} blocos (meta ${META_DE_BLOCOS_A_MAO}): ${blocos.join('; ')}`)
  if (blocos.length > META_DE_BLOCOS_A_MAO) falhas.push(`ligações à mão: ${blocos.length} blocos`)
  if (blocos.some((b) => /chave-mestra/.test(b))) falhas.push('a chave-mestra ainda é ligação à mão')

  // (5) Os rótulos que se atropelavam e os novos.
  for (const [ra, rb] of ROTULOS_QUE_ATROPELAVAM) {
    const ca = caixaDoRotulo(mapa, ra)
    const cb = caixaDoRotulo(mapa, rb)
    const f = ca && cb ? folgaEntre(ca, cb) : Number.NaN
    linhas.push(`rótulos ${mostrar(ra)} "${ca?.texto ?? '?'}" e ${mostrar(rb)} "${cb?.texto ?? '?'}": folga ${f.toFixed(2)} casa`)
    if (!(f >= FOLGA_MINIMA_ENTRE_ROTULOS)) falhas.push(`rótulos atropelados: ${mostrar(ra)} e ${mostrar(rb)}, folga ${f.toFixed(2)} (quer ${FOLGA_MINIMA_ENTRE_ROTULOS})`)
  }
  const novos = new Set([...PINOS_NOVOS_DA_T3B2, ...chaves, 'valvula-da-linha-norte', 'valvula-da-linha-oeste', 'mecanismo-do-portao', 'pino-portao-castelo', 'placa-da-regua-oeste', 'placa-da-regua-leste'])
  for (const caixa of [CAIXA_DO_NORTE, CAIXA_DO_OESTE]) {
    const encavalados = rotulosEncavalados(mapa, caixa)
    const comNovo = encavalados.filter((x) => novos.has(x.a[1]) || novos.has(x.b[1]) || x.a[1].startsWith('n-poco-fundo') || x.b[1].startsWith('o-camara'))
    linhas.push(`rótulos encavalados na caixa ${caixa.join(',')}: ${encavalados.length} (${encavalados.map((x) => `${x.a[1]}/${x.b[1]}`).join('; ') || 'nenhum'})`)
    for (const x of comNovo) falhas.push(`rótulo novo ou mexido encavalado: ${mostrar(x.a)} e ${mostrar(x.b)} (${x.folga.toFixed(2)})`)
  }

  // (5) O piso sobe, sem inflar (as marcas estão na tabela do piso).
  const piso = calcularPiso(mapa, estados)
  linhas.push(`piso: parte firme ${duracao(piso.firme)} (rodada 1 ${duracao(PISO_DA_RODADA_1.firmeMin)}); com a régua ${duracao(piso.piso)} (rodada 1 ${duracao(PISO_DA_RODADA_1.pisoMin)}); cadeias ${piso.contagem.cadeias ?? 'não contadas'}; válvulas ${piso.contagem.valvulas}; travessias ${piso.contagem.travessias}`)
  linhas.push(...tabelaDoPiso(piso).map((l) => `piso ${l}`))
  if (piso.firme <= PISO_DA_RODADA_1.firmeMin || piso.piso <= PISO_DA_RODADA_1.pisoMin) falhas.push('o piso não subiu')
  if (piso.contagem.cadeias === null || piso.contagem.cadeias < 3) falhas.push(`cadeias contadas: ${piso.contagem.cadeias ?? 'nenhuma'} (quer 3: Norte, Oeste, represa)`)

  // (5) O texto.
  const palavras = contarPalavras(mapa)
  const nomes = nomesProibidos(mapa)
  linhas.push(`palavras ${palavras.total} (teto ${TETO_DO_MAPA}); acima do teto por pino: ${palavras.acima.join(', ') || 'nenhum'}; nomes proibidos: ${nomes.length}`)
  if (palavras.total > TETO_DO_MAPA || palavras.acima.length > 0 || nomes.length > 0) falhas.push(`texto: ${palavras.total} palavras; ${palavras.acima.join(', ')}; ${nomes.join('; ')}`)
  return { linhas, falhas }
}
