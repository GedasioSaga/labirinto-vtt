/**
 * O PISO DE TEMPO do esgoto abandonado (plano 10, seção 2 e T4): lê o mapa e imprime a parte firme (andar, ler,
 * gestos) e o piso com a régua de resolver, cada duração marcada "conta" (calculada de casas, palavras, gestos e
 * puzzles do mapa, com a velocidade da régua) ou "PALPITE" (a régua sem medida), e o que falta no mapa de hoje.
 * Piso calculado não é duração real: o jogador procura, erra e pergunta, e o mestre narra a história dele.
 */
import { gasEm } from '../../src/regras/gas'
import { automacaoNoMapa, type AcionavelNoMapa } from '../../src/regras/automacao/toque'
import type { EfeitoDaAutomacao, MapData } from '../../src/types/map'
import { casaDoPonto, gradeDoMapa, MUDANCAS } from './busca'
import type { Estado } from './provas'
import { ALAVANCA_DA_GRANDE_COMPORTA, COMPORTA_MESTRA, ESTADO_GRANDE_COMPORTA, KIT_DE_REMENDO, META_DE_BLOCOS_A_MAO, ONDA, RELOGIO_DA_CHEIA, TABELA_DO_RELOGIO } from './pecasDaT3b'
import { AGUA_DA_CAMARA, CHAVE_MESTRA, DESAFIOS, NOME_DA_COLECAO, PREFIXO_DA_T3D, PREFIXO_DO_AVISO_DO_DESAFIO } from './pecasDaT3d'
import { CADEIAS_ENTRE_SETORES, ELOS_PARA_SER_CADEIA } from './pecasDaT3b2'
import { contarPalavras, PARTE_1 } from './provasDaT1b'
import { LINHAS_DO_ESGOTO, PARTE_2_T3, PISTAS_DO_PORTICO } from './provasDaT3'
import { rotaDoTri } from './rota'

/** A régua do plano 10, seção 2 (tudo PALPITE: nenhuma medida de um jogador sozinho). */
export const REGUA = {
  casasPorSegundo: 2, // a patrulha do app anda 2 casas/s (09, linha 3); o arrasto do jogador não foi medido
  palavrasPorMinuto: 200,
  gestoSegundos: { pino: 4, porta: 3, item: 5, valvula: 10, fechadura: 30, puzzle: 60 },
  resolverMinutos: { achado: 1, gas: 2, fechadura: 2, valvula: 2, travessia: 4, puzzle: 6, cadeia: 8, gradeDasEclusas: 15, selo: 1, desafio: 8 },
} as const

/** As metas de contagem do fim das 4 camadas (plano 10, seção 2) e o alvo da T4. */
export const METAS = { engrenagens: 6, valvulas: 40, travessias: 24, gas: 16, puzzles: 14, fechaduras: 16, cadeias: 7, selos: 12, desafios: 6 } as const
export const ALVO_FIRME_MIN = 95
export const ALVO_PISO_MIN = 390

export type Marca = 'conta' | 'PALPITE' | 'falta'
/** As peças OPCIONAIS da T3d (os desafios, o cofre dos selos e a janela do escritório) ficam fora da rota e do piso. */
const opcional = (id: string): boolean => id.startsWith(PREFIXO_DA_T3D) || id.startsWith(PREFIXO_DO_AVISO_DO_DESAFIO)
/** O gás de um desafio opcional (a despensa): fora dos bolsões do piso. */
const gasDeDesafio = (x: number, y: number): boolean => DESAFIOS.some((d) => d.trava.tipo === 'gas' && x >= d.trava.retangulo[0] && x < d.trava.retangulo[2] && y >= d.trava.retangulo[1] && y < d.trava.retangulo[3])
export interface LinhaDoPiso {
  /** 'opcional' (os desafios da T3d) sai na tabela mas não soma no piso. */
  parte: 'firme' | 'resolver' | 'opcional'
  oQue: string
  quantidade: number | null
  minutos: number | null
  marca: Marca
  nota: string
}
export interface Piso {
  linhas: LinhaDoPiso[]
  contagem: Record<keyof typeof METAS, number | null>
  firme: number
  piso: number
  rota: string
}

function dentro(px: number, py: number, pontos: readonly { x: number; y: number }[]): boolean {
  let sim = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) sim = !sim
  }
  return sim
}

/** Os bolsões de gás: casas com gás (regra do app, `gasEm`) ligadas pelos lados. */
function bolsoesDeGas(mapa: MapData): number {
  if (mapa.gas === undefined) return 0
  const g = mapa.grid
  const com = new Uint8Array(mapa.width * mapa.height)
  for (let y = 0; y < mapa.height; y += 1) for (let x = 0; x < mapa.width; x += 1) if (!gasDeDesafio(x, y) && gasEm(mapa.gas, { x: (x + 0.5) * g, y: (y + 0.5) * g }, 0) !== null) com[y * mapa.width + x] = 1
  let bolsoes = 0
  for (let i = 0; i < com.length; i += 1) {
    if (com[i] !== 1) continue
    bolsoes += 1
    const pilha = [i]
    com[i] = 2
    while (pilha.length > 0) {
      const c = pilha.pop() ?? 0
      const cx = c % mapa.width
      for (const v of [c - mapa.width, c + mapa.width, cx > 0 ? c - 1 : -1, cx < mapa.width - 1 ? c + 1 : -1]) if (v >= 0 && v < com.length && com[v] === 1) (com[v] = 2), pilha.push(v)
    }
  }
  return bolsoes
}

/**
 * As cadeias de água construídas (T3b, rodada 2): as linhas com 4 elos ou mais e as cadeias entre setores, cada uma com
 * todos os pinos no mapa. A prova elo por elo é do aceite (`provasDaT3b2.ts`); aqui só se conta.
 */
export function contarCadeias(mapa: MapData): string[] {
  const temTodos = (elos: ReadonlyArray<readonly [string, string]>): boolean => elos.every(([pino]) => mapa.pins.some((p) => p.id === pino))
  const NOMES_DAS_LINHAS = ['Linha Oeste', 'Linha Leste', 'Linha Sul', 'Linha Norte']
  const linhas = LINHAS_DO_ESGOTO.flatMap((l, i) => (l.length >= ELOS_PARA_SER_CADEIA && temTodos(l) ? [`${NOMES_DAS_LINHAS[i] ?? `linha ${i + 1}`} (${l.length} elos)`] : []))
  return [...linhas, ...CADEIAS_ENTRE_SETORES.filter((c) => temTodos(c.elos)).map((c) => `${c.nome} (${c.elos.length} elos)`)]
}

/** As casas da rota obrigatória (busca com a regra de passo do app, `rota.ts`); a parte que falta vai na nota. */
function casasDaRota(mapa: MapData, estados: Estado[]): { casas: number; nota: string; completa: boolean; falta: string } {
  const engrenagens = mapa.pins.filter((p) => /^engrenagem-\d+$/.test(p.id)).map((p) => p.id)
  // A mudança do cenário que pede peça ainda não construída (porta de um setor em obra) sai, e vai para o que falta.
  const existe = (nome: string): boolean => {
    try {
      MUDANCAS[nome]?.(mapa)
      return true
    } catch {
      return false
    }
  }
  const fora = PARTE_2_T3.filter((n) => !existe(n))
  const semFora = (lista: string[]): string[] => lista.filter((n) => !fora.includes(n))
  const ausentes = fora.length > 0 ? `; cenário sem ${fora.join(', ')} (peça ainda não está no mapa)` : ''
  // T3: as linhas de válvulas elo por elo (sem elas a rota parava na 2ª válvula de cada linha) e as placas do pórtico;
  // só as que estão inteiras no mapa.
  const temPino = (id: string): boolean => mapa.pins.some((p) => p.id === id)
  const linhas = LINHAS_DO_ESGOTO.filter((l) => l.every(([pino]) => temPino(pino)))
  const pistas = PISTAS_DO_PORTICO.filter(temPino)
  try {
    const rota = rotaDoTri(mapa, estados, engrenagens, semFora(PARTE_1), semFora(PARTE_2_T3), linhas, pistas)
    const casas = rota.pernas.reduce((s, p) => s + p.passos, 0)
    const completa = rota.falhou === null && fora.length === 0
    return { casas, completa, nota: `${rota.pernas.length} pernas, ${engrenagens.length} engrenagens${ausentes}`, falta: rota.falhou === null ? ausentes.slice(2) : `a rota parou: ${rota.falhou}${ausentes}` }
  } catch (erro) {
    return { casas: 0, completa: false, nota: 'sem rota', falta: `${erro instanceof Error ? erro.message : String(erro)}${ausentes}` }
  }
}

export function calcularPiso(mapa: MapData, estados: Estado[]): Piso {
  const r = REGUA
  const portas = mapa.walls.filter((w) => w.door && w.door.secret !== true && !opcional(w.id))
  const fechaduras = portas.filter((w) => w.door?.fechadura !== undefined).length
  const placas = mapa.pins.filter((p) => !opcional(p.id) && p.kind !== 'alavanca' && p.kind !== 'minigame' && (p.description.trim() !== '' || (p.nome ?? '').trim() !== '')).length
  const itens = mapa.pins.filter((p) => p.item !== undefined && !opcional(p.id)).length + mapa.props.filter((o) => o.item !== undefined).length
  // T3b, rodada 2: o painel ou manômetro que só lê (a lista só acende o mostrador e avisa) não é válvula: conta como
  // pino lido (a rodada 1 contava os 3 manômetros como válvula, 2 min de resolver cada: era inflar).
  const soLe = (efeitos: readonly EfeitoDaAutomacao[]): boolean => efeitos.every((e) => e.tipo === 'luz' || e.tipo === 'avisar')
  const leituras = mapa.props.filter((o) => o.automacao !== undefined && soLe(o.automacao.efeitos)).length
  const valvulas = mapa.pins.filter((p) => p.kind === 'alavanca' && !opcional(p.id)).length + mapa.props.filter((o) => o.automacao !== undefined && !soLe(o.automacao.efeitos)).length
  const cadeias = contarCadeias(mapa)
  const puzzles = (mapa.desafios ?? []).filter((d) => d.id !== 'eixo-mestre' && !opcional(d.id)).length
  const travessias = (mapa.aguas ?? []).filter((a) => a.barra === true && a.nivel === 'alta' && a.id !== AGUA_DA_CAMARA).length
  const selos = mapa.pins.filter((p) => p.colecao?.nome === NOME_DA_COLECAO).length
  const desafios = mapa.pins.filter((p) => p.id.startsWith(PREFIXO_DO_AVISO_DO_DESAFIO)).length
  const gas = bolsoesDeGas(mapa)
  const engrenagens = mapa.pins.filter((p) => /^engrenagem-\d+$/.test(p.id)).length
  const acionaveis = [...mapa.pins.filter((p) => p.kind === 'alavanca'), ...mapa.props.filter((o) => o.automacao !== undefined)]
  const eclusas = mapa.regions.some((reg) => /eclusa/i.test(reg.room?.name ?? '') && acionaveis.filter((a) => dentro(a.x, a.y, reg.points)).length >= 4)
  const rota = casasDaRota(mapa, estados)
  const palavras = contarPalavras(mapa).total
  const s = r.gestoSegundos
  const m = r.resolverMinutos
  const linhas: LinhaDoPiso[] = [
    { parte: 'firme', oQue: 'andar (casas da rota que existe)', quantidade: rota.casas, minutos: rota.casas / r.casasPorSegundo / 60, marca: 'conta', nota: `÷ ${r.casasPorSegundo} casas/s (régua PALPITE); ${rota.nota}` },
    ...(rota.completa ? [] : [{ parte: 'firme' as const, oQue: 'andar (o resto da rota)', quantidade: null, minutos: null, marca: 'falta' as const, nota: rota.falta }]),
    { parte: 'firme', oQue: 'ler (palavras do mapa)', quantidade: palavras, minutos: palavras / r.palavrasPorMinuto, marca: 'conta', nota: `÷ ${r.palavrasPorMinuto} palavras/min (régua PALPITE)` },
    { parte: 'firme', oQue: 'gesto: pino lido', quantidade: placas, minutos: (placas * s.pino) / 60, marca: 'conta', nota: `${s.pino} s cada (PALPITE)` },
    { parte: 'firme', oQue: 'gesto: porta', quantidade: portas.length, minutos: (portas.length * s.porta) / 60, marca: 'conta', nota: `${s.porta} s cada (PALPITE)` },
    { parte: 'firme', oQue: 'gesto: item', quantidade: itens, minutos: (itens * s.item) / 60, marca: 'conta', nota: `${s.item} s cada (PALPITE)` },
    { parte: 'firme', oQue: 'gesto: válvula/alavanca', quantidade: valvulas, minutos: (valvulas * s.valvula) / 60, marca: 'conta', nota: `${s.valvula} s cada (PALPITE)` },
    { parte: 'firme', oQue: 'gesto: painel ou manômetro lido', quantidade: leituras, minutos: (leituras * s.pino) / 60, marca: 'conta', nota: `${s.pino} s cada, como um pino (PALPITE); não é válvula: só lê` },
    { parte: 'firme', oQue: 'gesto: fechadura', quantidade: fechaduras, minutos: (fechaduras * s.fechadura) / 60, marca: 'conta', nota: `${s.fechadura} s cada (PALPITE)` },
    { parte: 'firme', oQue: 'gesto: puzzle de tela', quantidade: puzzles, minutos: (puzzles * s.puzzle) / 60, marca: 'conta', nota: `${s.puzzle} s cada (PALPITE); fora o eixo` },
    { parte: 'resolver', oQue: 'achado (item)', quantidade: itens, minutos: itens * m.achado, marca: 'PALPITE', nota: `${m.achado} min cada` },
    { parte: 'resolver', oQue: 'bolsão de gás', quantidade: gas, minutos: gas * m.gas, marca: 'PALPITE', nota: `${m.gas} min cada; bolsões = casas de gás ligadas` },
    { parte: 'resolver', oQue: 'fechadura', quantidade: fechaduras, minutos: fechaduras * m.fechadura, marca: 'PALPITE', nota: `${m.fechadura} min cada` },
    { parte: 'resolver', oQue: 'válvula solta', quantidade: valvulas, minutos: valvulas * m.valvula, marca: 'PALPITE', nota: `${m.valvula} min cada` },
    { parte: 'resolver', oQue: 'travessia de ponte inundada', quantidade: travessias, minutos: travessias * m.travessia, marca: 'PALPITE', nota: `${m.travessia} min cada; águas em Alta que barram (1 água = 1 travessia, PALPITE)` },
    { parte: 'resolver', oQue: 'puzzle de tela', quantidade: puzzles, minutos: puzzles * m.puzzle, marca: 'PALPITE', nota: `${m.puzzle} min cada` },
    { parte: 'resolver', oQue: 'selo da coleção (achar e pegar)', quantidade: selos, minutos: selos * m.selo, marca: 'PALPITE', nota: `${m.selo} min cada (régua do achado); o pino já conta como gesto` },
    { parte: 'opcional', oQue: 'desafio opcional (fora do piso)', quantidade: desafios, minutos: desafios * m.desafio, marca: 'PALPITE', nota: `${m.desafio} min cada (plano 10, C4: os 6 somam 48); o cofre dos selos e a janela também ficam de fora` },
    { parte: 'resolver', oQue: 'cadeia de água', quantidade: cadeias.length, minutos: cadeias.length * m.cadeia, marca: 'PALPITE', nota: `${m.cadeia} min cada (entender o que liga a quê); contadas: ${cadeias.join('; ') || 'nenhuma'}; linha de 3 elos não conta (o plano: 4 a 5)` },
    { parte: 'resolver', oQue: 'grade das Eclusas', quantidade: eclusas ? 1 : 0, minutos: eclusas ? m.gradeDasEclusas : null, marca: eclusas ? 'PALPITE' : 'falta', nota: `${m.gradeDasEclusas} min; ${eclusas ? 'sala das Eclusas com 4 válvulas ou mais' : 'sem a grade no mapa (T2)'}` },
  ]
  const soma = (parte: LinhaDoPiso['parte']): number => linhas.filter((l) => l.parte === parte).reduce((t, l) => t + (l.minutos ?? 0), 0)
  const firme = soma('firme')
  return {
    linhas,
    contagem: { engrenagens, valvulas, travessias, gas, puzzles, fechaduras, cadeias: cadeias.length, selos, desafios },
    firme,
    piso: firme + soma('resolver'),
    rota: rota.nota,
  }
}

/**
 * Uma ligação à mão: o que o mestre faz no lugar do app. `bloco` é o tipo (o plano 10, seção 5, conta em blocos: o clique
 * do dano do gás é 1 bloco no mapa todo); `opcional` = só nos desafios opcionais.
 */
export interface MaoDoMapa {
  setor: string
  bloco: string
  oQue: string
  opcional: boolean
}

const SETORES_DO_MAPA = ['m', 'n', 'o', 'e', 'r'] as const
const setorDoId = (id: string | undefined): string => SETORES_DO_MAPA.find((s) => (id ?? '').startsWith(`${s}-`)) ?? 'centro'

/**
 * (i) AS LIGAÇÕES À MÃO, por setor e em blocos (T3b): lidas do mapa, cada uma some quando a lista de um acionável a
 * faz. Ficam sempre: o dano do gás (o app só pergunta ao mestre, `types/mapa/gas.ts`), o teste na mesa das portas
 * "arrombar" e o bolsão nas marcas 4, 6 e 8 (o cronômetro só tem gatilho ao zerar, `regras/cronometro.ts`).
 */
export function maosDoMapa(mapa: MapData): MaoDoMapa[] {
  const grade = gradeDoMapa(mapa)
  const salaEm = (x: number, y: number): string | undefined => {
    const i = grade.salaDaCasa[casaDoPonto(grade, x, y)]
    return i >= 0 ? grade.salas[i].id : undefined
  }
  const setorEm = (x: number, y: number): string => setorDoId(salaEm(x, y) ?? salaEm(x + 20, y + 20) ?? salaEm(x - 20, y - 20))
  const saida: MaoDoMapa[] = []
  const mao = (setor: string, bloco: string, oQue: string, opcional = false): void => {
    saida.push({ setor, bloco, oQue, opcional })
  }
  for (const g of mapa.gas?.gases ?? []) {
    const bits = Uint8Array.from(atob(g.casas[0]?.bits ?? ''), (c) => c.charCodeAt(0))
    const setores = new Set<string>()
    for (let i = 0; i < grade.largura * grade.altura; i += 1) if ((bits[i >> 3] ?? 0) & (1 << (i & 7)) && grade.salaDaCasa[i] >= 0) setores.add(setorDoId(grade.salas[grade.salaDaCasa[i]].id))
    for (const s of setores) mao(s, 'o dano do gás (clique do mestre)', g.id)
  }
  for (const w of mapa.walls) if (w.door?.fechadura?.tipo === 'arrombar') mao(setorEm((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2), 'o teste na mesa (arrombar)', w.id)
  mao('centro', 'o bolsão nas marcas 4, 6 e 8 (o relógio não tem gatilho por valor)', 'bolsao')
  const lista = (a: AcionavelNoMapa): EfeitoDaAutomacao[] => automacaoNoMapa(mapa, a)?.efeitos ?? []
  const ondeEsta = (a: AcionavelNoMapa): string => {
    const coisa = a.tipo === 'pino' ? mapa.pins.find((p) => p.id === a.id) : mapa.props.find((o) => o.id === a.id)
    return coisa ? setorEm(coisa.x, coisa.y) : 'centro'
  }
  for (const t of TABELA_DO_RELOGIO) if (!lista(t.acionavel).some((e) => e.tipo === 'relogio' && e.alvo === RELOGIO_DA_CHEIA)) mao(ondeEsta(t.acionavel), 'o relógio à mão', `${t.oQue} (${t.marcas > 0 ? '+' : ''}${t.marcas})`)
  const pino = (id: string): AcionavelNoMapa => ({ tipo: 'pino', id })
  if (!lista(pino(ONDA.acionavel)).some((e) => e.tipo === 'esteira')) mao('n', 'a onda ("Avançar esteiras" a cada rodada)', ONDA.acionavel)
  if (!lista(pino('valvula-de-b')).some((e) => e.tipo === 'nivel' && e.alvo === 'sifao')) mao('centro', 'o sifão em Baixa com a Válvula de B', 'valvula-de-b')
  const mestra = automacaoNoMapa(mapa, pino(COMPORTA_MESTRA))
  if (mestra?.emperrada?.quando.tipo !== 'estado' || mestra.emperrada.quando.estadoId !== ESTADO_GRANDE_COMPORTA) mao('centro', 'o final à mão', 'a Grande Comporta não trava a comporta-mestra (você decide)')
  if (!lista(pino(ALAVANCA_DA_GRANDE_COMPORTA)).some((e) => e.tipo === 'enchente' && e.valor === 'pausar')) mao('centro', 'o final à mão', 'pausar o bolsão com a Grande Comporta')
  if (!(mestra?.efeitos ?? []).some((e) => e.tipo === 'enchente' && e.valor === 'esvaziar')) mao('centro', 'o final à mão', 'esvaziar o bolsão com a comporta-mestra')
  const usaItem = (item: string): boolean => [...mapa.pins.map((p) => p.automacao), ...mapa.props.map((o) => o.automacao)].some((a) => a?.emperrada?.quando.tipo === 'semItem' && a.emperrada.quando.item === item)
  if (!usaItem(KIT_DE_REMENDO)) mao('m', 'o kit de remendo fecha o gás da enfermaria (gesto seu)', KIT_DE_REMENDO)
  // T3b, rodada 2: a chave-mestra sai da mão só se TODA porta de mão única tiver a fechadura dela (a lista que abre).
  const chave = mapa.pins.find((p) => p.id === CHAVE_MESTRA)?.item?.nome
  const abrePelaChave = (porta: string): boolean => [...mapa.pins.map((p) => p.automacao), ...mapa.props.map((o) => o.automacao)].some((a) => a?.emperrada?.quando.tipo === 'semItem' && a.emperrada.quando.item === chave && a.efeitos.some((e) => e.tipo === 'porta' && e.alvo === porta && e.valor === 'abrir'))
  const semFechadura = mapa.walls.filter((w) => w.door?.opensFrom !== undefined && !abrePelaChave(w.id)).map((w) => w.id)
  if (chave !== undefined && semFechadura.length > 0) mao('m', 'a chave-mestra nas portas de mão única', `${chave}: ${semFechadura.join(', ')}`)
  if (!lista(pino(`${PREFIXO_DO_AVISO_DO_DESAFIO}${AGUA_DA_CAMARA}`)).some((e) => e.tipo === 'nivel' && e.valor === 'alta' && (e.atrasoS ?? 0) > 0)) mao('r', 'a câmara que enche de novo', AGUA_DA_CAMARA, true)
  return saida
}

/** Os blocos (tipos distintos) das ligações à mão obrigatórias, no mapa todo: é o número da meta do plano. */
export function blocosAMao(maos: readonly MaoDoMapa[]): string[] {
  return [...new Set(maos.filter((m) => !m.opcional).map((m) => m.bloco))]
}

/** A tabela impressa: por setor, as ligações e o total em blocos contra a meta. */
export function tabelaDasMaos(maos: readonly MaoDoMapa[]): string[] {
  const linhas = ['| setor | ligações à mão | quantas |', '|---|---|---|']
  for (const s of ['centro', ...SETORES_DO_MAPA]) {
    const doSetor = maos.filter((m) => m.setor === s)
    linhas.push(`| ${s} | ${doSetor.map((m) => `${m.bloco}: ${m.oQue}${m.opcional ? ' (opcional)' : ''}`).join('; ') || '-'} | ${doSetor.filter((m) => !m.opcional).length} |`)
  }
  const blocos = blocosAMao(maos)
  linhas.push('', `Ligações à mão no mapa todo: ${blocos.length} blocos (meta do plano depois da T3b: ${META_DE_BLOCOS_A_MAO} ou menos); ${maos.filter((m) => !m.opcional).length} ligações. Blocos: ${blocos.join('; ')}.`)
  return linhas
}

/** 58 → "58 min"; 95 → "1h35". */
export function duracao(minutos: number): string {
  const total = Math.round(minutos)
  return total < 60 ? `${total} min` : `${Math.floor(total / 60)}h${String(total % 60).padStart(2, '0')}`
}

export function tabelaDoPiso(p: Piso): string[] {
  const linhas = ['| parte | o quê | quantos | minutos | marca | régua e nota |', '|---|---|---|---|---|---|']
  for (const l of p.linhas) linhas.push(`| ${l.parte} | ${l.oQue} | ${l.quantidade ?? '-'} | ${l.minutos === null ? '-' : l.minutos.toFixed(1)} | ${l.marca} | ${l.nota} |`)
  const faltaFirme = Math.max(0, ALVO_FIRME_MIN - p.firme)
  const faltaPiso = Math.max(0, ALVO_PISO_MIN - p.piso)
  linhas.push(
    '',
    `Parte firme hoje: ${duracao(p.firme)} (conta, com a régua de velocidade PALPITE). Alvo da T4: ${duracao(ALVO_FIRME_MIN)} ou mais; ${faltaFirme > 0 ? `falta ${duracao(faltaFirme)}` : 'alcançado'}.`,
    `Piso com a régua hoje: ${duracao(p.piso)} (PALPITE: a régua de resolver não foi medida). Alvo com as 4 camadas: ${duracao(ALVO_PISO_MIN)} ou mais; ${faltaPiso > 0 ? `falta ${duracao(faltaPiso)}` : 'alcançado'}.`,
    `Com os desafios opcionais: ${duracao(p.piso + p.linhas.filter((l) => l.parte === 'opcional').reduce((t, l) => t + (l.minutos ?? 0), 0))} (PALPITE).`,
    '',
    '| meta do plano (contagem por script) | hoje | meta | falta |',
    '|---|---|---|---|',
  )
  for (const [nome, meta] of Object.entries(METAS)) {
    const hoje = Object.entries(p.contagem).find(([k]) => k === nome)?.[1] ?? null
    linhas.push(`| ${nome} | ${hoje ?? 'não contado'} | ${meta} | ${hoje === null ? 'falta o contador' : Math.max(0, meta - hoje)} |`)
  }
  return linhas
}
