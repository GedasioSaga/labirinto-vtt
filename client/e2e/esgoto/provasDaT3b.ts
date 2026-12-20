/**
 * Aceite da T3b, RODADA 1 (plano 10, seção 6, linha T3b, item 1: religar o que era à mão com a automação), escrito
 * antes da construção. Sem navegador:
 * (1) cada válvula, alavanca e painel do mapa tem lista (fora os corpos de válvula-pino e os painéis do limite
 *     conhecido, nomeados) e, tocada 2 vezes pelo `rodarToque` + volta, devolve o arquivo: o mapa, os estados e o
 *     relógio, com a Grande Comporta aberta e fechada (as duas metades da Parte 2);
 * (2) o relógio, a onda, o bolsão, o sifão, o kit e a trava da Grande Comporta rodam pela lista (o que a cola mandava
 *     o mestre fazer), e as ligações à mão em blocos ficam na meta do plano (`maosDoMapa`, em `piso-de-tempo.ts`);
 * (3) a busca (`validateTokenMove`) não acha o Tri só com a chave do acampamento nem sem a roda na Grande Comporta;
 * (4) o retorno dos manômetros, os nomes distintos, a porta de ferro inequívoca, a válvula vermelha, os rótulos
 *     afastados e o teto de palavras.
 */
import { aplicarEstadoNoMapa } from '../../src/lib/estadoDoMundo'
import { serializeMap } from '../../src/lib/mapFile'
import { type Cronometro } from '../../src/regras/cronometro'
import { objetoMudaOMundo } from '../../src/regras/mundoQueMuda'
import { novoMundo, type MundoDaAutomacao } from '../../src/regras/automacao/mundo'
import { planoDoToque } from '../../src/regras/automacao/plano'
import { automacaoNoMapa, rodarPassoAtrasado, rodarToque, type AcionavelNoMapa } from '../../src/regras/automacao/toque'
import type { EstadoDoMundo } from '../../src/lib/estadoDoMundo'
import type { EfeitoDaAutomacao, MapData } from '../../src/types/map'
import {
  AGUA_DO_BOLSAO,
  ALAVANCA_DA_GRANDE_COMPORTA,
  CANO_DA_ENFERMARIA,
  COMPORTA_ABERTA,
  COMPORTA_FECHADA,
  COMPORTA_MESTRA,
  CORPOS_SEM_LISTA,
  ESTADO_COLETOR_B,
  ESTADO_GRANDE_COMPORTA,
  ESTADOS_DA_T3B,
  GRADE_DO_BOLSAO,
  KIT_DE_REMENDO,
  MANOMETROS,
  META_DE_BLOCOS_A_MAO,
  ONDA,
  PAINEIS_SEM_LISTA,
  RELOGIO_DA_CHEIA,
  SEGUNDOS_POR_MARCA,
  TABELA_DO_RELOGIO,
  VALVULA_VERMELHA,
} from './pecasDaT3b'
import { ESTADO_ESGOTO, ESGOTO_FUNCIONANDO } from './pecasDaT1b'
import { blocosAMao, maosDoMapa } from './piso-de-tempo'
import { contarPalavras, PARTE_1, primeiraDiferenca, TETO_DO_MAPA, TETO_POR_PINO } from './provasDaT1b'
import { analisar, type Estado } from './provas'
import { LINHAS_DO_ESGOTO, PARTE_2_T3 } from './provasDaT3'

/** Os ids dos acionáveis do mapa: todo pino Alavanca e todo objeto do catálogo que muda o mundo. */
export function acionaveisDoMapa(mapa: MapData): AcionavelNoMapa[] {
  return [
    ...mapa.pins.filter((p) => p.kind === 'alavanca').map((p): AcionavelNoMapa => ({ tipo: 'pino', id: p.id })),
    ...mapa.props.filter((o) => objetoMudaOMundo(o.mobilia)).map((o): AcionavelNoMapa => ({ tipo: 'objeto', id: o.id })),
  ]
}

/** O texto do mapa sem as marcas do toque (`antes`, `usado`), com as chaves em ordem (a volta reordena campos). */
function semMarcas(valor: unknown): string {
  const ordenar = (v: unknown): unknown => (Array.isArray(v) ? v.map(ordenar) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'antes' && k !== 'usado').sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenar(x)])) : v)
  return JSON.stringify(ordenar(valor))
}
const fotoDoMundo = (m: MundoDaAutomacao): string => semMarcas({ mapa: JSON.parse(serializeMap(m.mapa)), estados: m.estados, cronometros: m.cronometros })

/** Um toque do mestre ("Acionar agora", com os estados do mundo) e os passos com atraso, cada um na hora dele. */
function tocarNoMundo(acionavel: AcionavelNoMapa, mundo: MundoDaAutomacao): MundoDaAutomacao | string {
  const automacao = automacaoNoMapa(mundo.mapa, acionavel)
  if (automacao === undefined) return 'sem lista'
  const plano = planoDoToque(automacao, { origem: 'mestre', estados: mundo.estados, mochila: [], perto: true, agoraMs: mundo.agoraMs })
  if ('recusa' in plano) return `recusou (${plano.recusa})`
  const feito = rodarToque(acionavel, automacao, plano, mundo)
  return feito.depois.reduce((m, passo) => rodarPassoAtrasado(acionavel, passo, { ...m, agoraMs: mundo.agoraMs + passo.atrasoS * 1000 }), feito.mundo)
}

/** Os estados da aventura com estes valores trocados. */
function estadosCom(estados: readonly EstadoDoMundo[], valores: Record<string, string>): EstadoDoMundo[] {
  return estados.map((e) => (valores[e.id] !== undefined ? { ...e, atual: valores[e.id] } : e))
}

/** As 2 metades da Parte 2 em que a ida e a volta se provam: a Grande Comporta aberta e fechada. */
const METADES = [
  { nome: 'Parte 2, Grande Comporta aberta', valores: { [ESTADO_ESGOTO]: ESGOTO_FUNCIONANDO, [ESTADO_GRANDE_COMPORTA]: COMPORTA_ABERTA } },
  { nome: 'Parte 2, Grande Comporta fechada', valores: { [ESTADO_ESGOTO]: ESGOTO_FUNCIONANDO, [ESTADO_GRANDE_COMPORTA]: COMPORTA_FECHADA } },
]

export interface IdaEVolta {
  id: string
  /** Em alguma metade a ida mudou o arquivo (mapa, estados ou relógio) ou deixou um evento (aviso, esteira). */
  muda: boolean
  /** Em todas as metades, a volta devolveu o arquivo. */
  volta: boolean
  nota: string
  /** O relógio depois da ida, na metade com a Grande Comporta aberta (ms; `null` = sem relógio). */
  relogioDepoisDaIda: number | null
  eventosDaIda: MundoDaAutomacao['eventos']
}

/** (1) Cada acionável com lista, tocado 2 vezes em cada metade da Parte 2, volta ao arquivo. */
export function idasEVoltas(mapa: MapData, estados: readonly EstadoDoMundo[], cronometros: readonly Cronometro[]): IdaEVolta[] {
  return acionaveisDoMapa(mapa).filter((a) => automacaoNoMapa(mapa, a) !== undefined).map((a) => {
    let muda = false
    let volta = true
    const notas: string[] = []
    let relogioDepoisDaIda: number | null = null
    let eventosDaIda: MundoDaAutomacao['eventos'] = []
    for (const metade of METADES) {
      // O mapa coerente com a metade (portas, luzes e grades amarradas aos estados dela), como o app o teria.
      const mapaDaMetade = Object.entries(metade.valores).reduce((m, [id, valor]) => aplicarEstadoNoMapa(m, id, valor), mapa)
      const antes = novoMundo(mapaDaMetade, 0, { estados: estadosCom(estados, metade.valores), cronometros })
      const ida = tocarNoMundo(a, antes)
      if (typeof ida === 'string') {
        // O "só se" que não vale nesta metade (a comporta-mestra com a Grande Comporta aberta): nada roda, nada a voltar.
        notas.push(`${metade.nome}: ${ida}`)
        if (ida !== 'recusou (semEfeitos)') volta = false
        continue
      }
      if (fotoDoMundo(ida) !== fotoDoMundo(antes) || ida.eventos.length > 0) muda = true
      if (metade.valores[ESTADO_GRANDE_COMPORTA] === COMPORTA_ABERTA) {
        relogioDepoisDaIda = ida.cronometros.find((c) => c.id === RELOGIO_DA_CHEIA)?.restanteMs ?? null
        eventosDaIda = ida.eventos
      }
      const depois = tocarNoMundo(a, { ...ida, eventos: [] })
      if (typeof depois === 'string' || fotoDoMundo(depois) !== fotoDoMundo(antes)) {
        volta = false
        notas.push(`${metade.nome}: NÃO VOLTA (${typeof depois === 'string' ? depois : primeiraDiferenca(JSON.parse(fotoDoMundo(antes)), JSON.parse(fotoDoMundo(depois)), '')})`)
      }
    }
    return { id: a.id, muda, volta, nota: notas.join('; '), relogioDepoisDaIda, eventosDaIda }
  })
}

const efeitosDe = (mapa: MapData, a: AcionavelNoMapa): EfeitoDaAutomacao[] => automacaoNoMapa(mapa, a)?.efeitos ?? []
const temEfeito = (mapa: MapData, a: AcionavelNoMapa, ok: (e: EfeitoDaAutomacao) => boolean): boolean => efeitosDe(mapa, a).some(ok)

export interface ProvaDaT3b {
  linhas: string[]
  falhas: string[]
}

/** O aceite inteiro da rodada 1 (as listas, o relógio, a trava, os rótulos e o texto); a busca vai em `provarTrava`. */
export function provarT3b(mapa: MapData, estados: readonly EstadoDoMundo[], cronometros: readonly Cronometro[]): ProvaDaT3b {
  const linhas: string[] = []
  const falhas: string[] = []
  const pino = (id: string): AcionavelNoMapa => ({ tipo: 'pino', id })

  // Os estados novos na aventura.
  for (const e of ESTADOS_DA_T3B) if (!estados.some((x) => x.id === e.id)) falhas.push(`estado ${e.id} fora da aventura`)

  // (1) Cobertura: todo acionável tem lista, fora os corpos e os painéis do limite conhecido.
  const acionaveis = acionaveisDoMapa(mapa)
  const semLista = acionaveis.filter((a) => automacaoNoMapa(mapa, a) === undefined)
  const corpos = semLista.filter((a) => CORPOS_SEM_LISTA[a.id] !== undefined)
  const paineis = semLista.filter((a) => PAINEIS_SEM_LISTA[a.id] !== undefined)
  const faltam = semLista.filter((a) => CORPOS_SEM_LISTA[a.id] === undefined && PAINEIS_SEM_LISTA[a.id] === undefined)
  linhas.push(`acionáveis: ${acionaveis.length}; com lista ${acionaveis.length - semLista.length}; corpos de válvula-pino ou de puzzle ${corpos.length}; LIMITE CONHECIDO, painéis sem estado para ler ${paineis.length}: ${paineis.map((a) => `${a.id} (${PAINEIS_SEM_LISTA[a.id]})`).join('; ')}`)
  if (faltam.length > 0) falhas.push(`sem lista: ${faltam.map((a) => a.id).join(', ')}`)
  const duplos = [...mapa.pins.filter((p) => p.automacao !== undefined && (p.aguaLigada !== undefined || p.mudaOMundo !== undefined)).map((p) => p.id), ...mapa.props.filter((o) => o.automacao !== undefined && o.mudaOMundo !== undefined).map((o) => o.id)]
  if (duplos.length > 0) falhas.push(`lista e ligação antiga juntas (rodaria 2 vezes): ${duplos.join(', ')}`)

  // (1) Ida e volta.
  const voltas = idasEVoltas(mapa, estados, cronometros)
  for (const v of voltas) if (!v.muda || !v.volta) falhas.push(`lista ${v.id}: ${v.muda ? 'muda' : 'NÃO MUDA'} e ${v.volta ? 'volta' : 'NÃO VOLTA'}${v.nota ? ` (${v.nota})` : ''}`)
  linhas.push(`listas tocadas 2 vezes nas 2 metades da Parte 2: ${voltas.length}; voltam ${voltas.filter((v) => v.volta).length}; mudam ${voltas.filter((v) => v.muda).length}`)

  // (2) O relógio da tabela: cada linha da cola soma as marcas dela, só com a Grande Comporta aberta (congela fechada).
  const relogio = cronometros.find((c) => c.id === RELOGIO_DA_CHEIA)
  if (relogio === undefined) falhas.push(`sem o cronômetro ${RELOGIO_DA_CHEIA} na aventura`)
  for (const t of TABELA_DO_RELOGIO) {
    const ok = temEfeito(mapa, t.acionavel, (e) => e.tipo === 'relogio' && e.alvo === RELOGIO_DA_CHEIA && e.valor === 'somar' && e.segundos === -t.marcas * SEGUNDOS_POR_MARCA && e.soSe?.estadoId === ESTADO_GRANDE_COMPORTA && e.soSe.valor === COMPORTA_ABERTA)
    const depois = voltas.find((v) => v.id === t.acionavel.id)?.relogioDepoisDaIda ?? null
    const anda = relogio !== undefined && depois !== null && depois === relogio.restanteMs - t.marcas * SEGUNDOS_POR_MARCA * 1000
    if (!ok || !anda) falhas.push(`relógio: ${t.acionavel.id} (${t.oQue}, ${t.marcas > 0 ? '+' : ''}${t.marcas}) ${ok ? '' : 'sem o efeito'}${anda ? '' : ` o cronômetro não andou (${depois ?? 'sem relógio'})`}`)
  }
  // A onda anda sozinha: a ida deixa a esteira da galeria.
  const onda = voltas.find((v) => v.id === ONDA.acionavel)?.eventosDaIda.some((e) => e.tipo === 'esteira' && e.salaId === ONDA.sala && e.rodadas === ONDA.rodadas)
  if (onda !== true) falhas.push(`a onda: ${ONDA.acionavel} não anda a esteira de ${ONDA.sala}`)

  // (2) A Grande Comporta trava a comporta-mestra; o bolsão para e esvazia; o sifão com a Válvula de B; o kit.
  const mestra = automacaoNoMapa(mapa, pino(COMPORTA_MESTRA))
  const travada = mestra?.emperrada?.ligada === true && mestra.emperrada.quando.tipo === 'estado' && mestra.emperrada.quando.estadoId === ESTADO_GRANDE_COMPORTA && mestra.emperrada.quando.valor === COMPORTA_ABERTA
  const soFechada = (mestra?.efeitos ?? []).length > 0 && (mestra?.efeitos ?? []).every((e) => e.soSe?.estadoId === ESTADO_GRANDE_COMPORTA && e.soSe.valor === COMPORTA_FECHADA)
  if (!travada || !soFechada) falhas.push(`a comporta-mestra não fica travada com a Grande Comporta aberta (emperrada ${travada}, efeitos só com ela fechada ${soFechada})`)
  if (!temEfeito(mapa, pino(ALAVANCA_DA_GRANDE_COMPORTA), (e) => e.tipo === 'estado' && e.alvo === ESTADO_GRANDE_COMPORTA && e.valor === COMPORTA_FECHADA)) falhas.push('a alavanca da Grande Comporta não põe o estado em Fechada')
  if (!temEfeito(mapa, pino(ALAVANCA_DA_GRANDE_COMPORTA), (e) => e.tipo === 'enchente' && e.alvo === AGUA_DO_BOLSAO && e.valor === 'pausar')) falhas.push('a Grande Comporta não para o bolsão')
  if (!temEfeito(mapa, pino(COMPORTA_MESTRA), (e) => e.tipo === 'enchente' && e.alvo === AGUA_DO_BOLSAO && e.valor === 'esvaziar')) falhas.push('a comporta-mestra não esvazia o bolsão')
  if (!temEfeito(mapa, pino(COMPORTA_MESTRA), (e) => e.tipo === 'porta' && e.alvo === GRADE_DO_BOLSAO && e.valor === 'abrir')) falhas.push(`a comporta-mestra não abre a ${GRADE_DO_BOLSAO}`)
  if (!temEfeito(mapa, pino('valvula-de-b'), (e) => e.tipo === 'nivel' && e.alvo === 'sifao' && e.valor === 'baixa')) falhas.push('a Válvula de B não baixa o sifão (era à mão na busca)')
  const kit = automacaoNoMapa(mapa, pino(CANO_DA_ENFERMARIA))
  if (kit?.emperrada?.quando.tipo !== 'semItem' || kit.emperrada.quando.item !== KIT_DE_REMENDO || !(kit.efeitos ?? []).some((e) => e.tipo === 'gas' && e.valor === 'desligar')) falhas.push(`o ${CANO_DA_ENFERMARIA}: o kit de remendo não desliga o gás`)
  if (!mapa.walls.some((w) => w.id === GRADE_DO_BOLSAO && w.door?.locked === true)) falhas.push(`sem a ${GRADE_DO_BOLSAO} trancada`)

  // (2) As ligações à mão em blocos: a meta do plano depois da T3b.
  const maos = maosDoMapa(mapa)
  const blocos = blocosAMao(maos)
  linhas.push(`ligações à mão: ${blocos.length} blocos (meta ${META_DE_BLOCOS_A_MAO} ou menos): ${blocos.join('; ')}`)
  if (blocos.length > META_DE_BLOCOS_A_MAO) falhas.push(`ligações à mão: ${blocos.length} blocos, meta ${META_DE_BLOCOS_A_MAO}`)

  // (4) O retorno dos manômetros: nomes distintos, lista, e a leitura do B muda com a Válvula de B.
  const nomesDasPlacas = MANOMETROS.map((m) => mapa.pins.find((p) => p.id === m.placa)?.nome ?? '')
  if (new Set(nomesDasPlacas).size !== MANOMETROS.length || nomesDasPlacas.some((n, i) => n !== MANOMETROS[i].nome)) falhas.push(`manômetros: placas ${nomesDasPlacas.join(' | ')} (quer ${MANOMETROS.map((m) => m.nome).join(' | ')})`)
  const leitura = (valor: string): string => {
    const mundo = novoMundo(mapa, 0, { estados: estadosCom(estados, { [ESTADO_COLETOR_B]: valor }), cronometros })
    const ida = tocarNoMundo({ tipo: 'objeto', id: MANOMETROS[1].objeto }, mundo)
    return typeof ida === 'string' ? ida : ida.eventos.flatMap((e) => (e.tipo === 'avisar' ? [e.frase] : [])).join(' ')
  }
  const [alto, baixo] = [leitura('Alto'), leitura('Baixo')]
  linhas.push(`manômetro B: com o coletor alto "${alto}", baixo "${baixo}"`)
  if (alto === '' || baixo === '' || alto === baixo) falhas.push('o manômetro B não lê o coletor B (o retorno)')
  if (!temEfeito(mapa, pino('valvula-de-b'), (e) => e.tipo === 'estado' && e.alvo === ESTADO_COLETOR_B && e.valor === 'Baixo')) falhas.push('a Válvula de B não move o ponteiro do manômetro B')

  // (4) Nomes de item distintos (as 2 "Máscara de fuga"), a porta de ferro inequívoca, a válvula vermelha.
  const itens = mapa.pins.flatMap((p) => (p.item ? [p.item.nome] : []))
  const itensRepetidos = [...new Set(itens.filter((n, i) => itens.indexOf(n) !== i))]
  if (itensRepetidos.length > 0) falhas.push(`itens com o mesmo nome: ${itensRepetidos.join(', ')}`)
  const ferro = mapa.pins.find((p) => p.id === 'porta-de-ferro')
  if (!ferro || !/norte/i.test(ferro.nome ?? '')) falhas.push(`a placa da porta de ferro não diz qual porta ("${ferro?.nome ?? 'ausente'}")`)
  const vermelha = pino(VALVULA_VERMELHA)
  if (!temEfeito(mapa, vermelha, (e) => e.tipo === 'nivel') || !temEfeito(mapa, vermelha, (e) => e.tipo === 'relogio')) falhas.push('sem a válvula vermelha (alaga a ponte e soma 1 marca)')
  const vermelhas = mapa.pins.filter((p) => /vermelh/i.test(`${p.nome ?? ''} ${p.description}`)).map((p) => p.id)
  if (vermelhas.length !== 1) falhas.push(`"vermelha" em ${vermelhas.length} pinos (só a válvula vermelha): ${vermelhas.join(', ')}`)

  // (4) Os rótulos que se atropelavam nas fotos da T3d: afastados.
  const PARES: ReadonlyArray<readonly [string, string]> = [['selo-4', 'roda-da-grande-comporta'], ['selo-4', 'engrenagem-3'], ['roda-da-grande-comporta', 'engrenagem-3'], ['selo-6', 'engrenagem-4'], ['selo-5', 'valvula-da-linha-norte'], ['porta-de-ferro', ALAVANCA_DA_GRANDE_COMPORTA]]
  for (const [a, b] of PARES) {
    const pa = mapa.pins.find((p) => p.id === a)
    const pb = mapa.pins.find((p) => p.id === b)
    const d = pa && pb ? Math.hypot(pa.x - pb.x, pa.y - pb.y) / 64 : 0
    if (d < 1.5) falhas.push(`rótulos atropelados: ${a} e ${b} a ${d.toFixed(2)} casa (quer 1,5 ou mais)`)
  }

  // (4) O teto de palavras.
  const palavras = contarPalavras(mapa)
  linhas.push(`palavras: ${palavras.total} (teto ${TETO_DO_MAPA}); acima de ${TETO_POR_PINO} por pino: ${palavras.acima.join(', ') || 'nenhum'}; pinos ${mapa.pins.length}`)
  if (palavras.total > TETO_DO_MAPA || palavras.acima.length > 0) falhas.push(`texto acima do teto: ${palavras.total} palavras; ${palavras.acima.join(', ')}`)
  return { linhas, falhas }
}

/**
 * (3) A busca: o Tri NÃO se alcança só com a chave do acampamento (a grade da Galeria do fundo) nem com a comporta-mestra
 * girada sem a roda na Grande Comporta; com a roda, as 4 linhas e a comporta-mestra, sim.
 */
export function provarTrava(mapa: MapData, estados: Estado[]): ProvaDaT3b {
  const a = analisar(mapa, estados)
  const tri = (cenario: string[]): number => a.rodar(cenario).dist[a.alvos.Tri]
  const base = PARTE_2_T3.filter((n) => n !== 'grandeComporta')
  const elos = LINHAS_DO_ESGOTO.flatMap((l) => l.map(([, mudanca]) => mudanca))
  const soChave = tri(['chave'])
  const parte1 = tri(PARTE_1.filter((n) => n !== 'grandeComporta'))
  const semRoda = tri([...base, ...elos, 'comportaMestra'])
  const comRoda = tri([...base, 'rodaNaComporta', ...elos, 'comportaMestra'])
  const linhas = [`Tri: só a chave ${soChave}; Parte 1 inteira sem a Grande Comporta ${parte1}; Parte 2 e as 4 linhas sem a roda ${semRoda}; com a roda ${comRoda}`]
  const falhas: string[] = []
  if (soChave >= 0) falhas.push(`o Tri se alcança só com a chave do acampamento (${soChave} passos)`)
  if (parte1 >= 0) falhas.push(`o Tri se alcança na Parte 1 (${parte1} passos)`)
  if (semRoda >= 0) falhas.push(`o Tri se alcança sem a roda na Grande Comporta (${semRoda} passos)`)
  if (comRoda < 0) falhas.push('o Tri não se alcança com a roda, as 4 linhas e a comporta-mestra')
  return { linhas, falhas }
}
