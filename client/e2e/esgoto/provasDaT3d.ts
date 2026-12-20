/**
 * Aceite da T3d (plano 10, seção 4 e seção 6, linha T3d): os 12 selos, o cofre dos selos, os 6 desafios opcionais e o
 * segundo caminho. `contarT3d` só conta (rápido, sem busca); `provarT3d` anda com a regra de passo do app
 * (`validateTokenMove`, pela busca de `busca.ts`): cada selo e cada prêmio se alcançam com tudo resolvido e NÃO se
 * alcançam sem a ação que os guarda; o segundo caminho existe e não dispensa as 4 linhas nem a comporta-mestra.
 */
import { comNivelDaAgua } from '../../src/lib/lever'
import { gasEm } from '../../src/regras/gas'
import type { MapData } from '../../src/types/map'
import { casaDoPonto, fecharPortas, grafoDeSalas, gradeDoMapa, MUDANCAS, type Grade } from './busca'
import { CASA } from './geometria'
import {
  CHAVE_MESTRA,
  COMBINACAO_DO_COFRE,
  DESAFIO_DOS_BLOCOS_DA_CISTERNA,
  DESAFIOS,
  FRASE_DOS_SELOS,
  JANELA_DO_ESCRITORIO,
  NOME_DA_COLECAO,
  PILAR_RISCADO,
  PORTA_DA_BOLINHA,
  PORTA_DO_COFRE_DOS_SELOS,
  PREFIXO_DA_T3D,
  PREFIXO_DO_AVISO_DO_DESAFIO,
  SALA_DO_COFRE_DOS_SELOS,
  SELOS,
  TOTAL_DE_SELOS,
} from './pecasDaT3d'
import { analisar, CENARIOS, type Estado } from './provas'
import { ligacoesAMao } from './provasDaT2'
import { LINHAS_DO_ESGOTO, PARTE_2_T3 } from './provasDaT3'
import { SETORES, setorDaSala } from './provasDaT3c'

export const META_DE_SELOS = 12
export const META_DE_DESAFIOS = 6
/** As mudanças da busca que a T3d acrescenta ao cenário "tudo" (`busca.ts`). */
export const MUDANCAS_DA_T3D = ['desafiosDaT3d', 'cofreDosSelos', 'janela'] as const
/** Ligações à mão por setor novo (aceite i, até a T3b). */
export const TETO_DE_MAOS = 2

function salaDoPonto(grade: Grade, xPx: number, yPx: number): string | null {
  if (xPx < 0 || yPx < 0 || xPx >= grade.largura * CASA || yPx >= grade.altura * CASA) return null
  const i = grade.salaDaCasa[casaDoPonto(grade, xPx, yPx)]
  return i >= 0 ? grade.salas[i].id : null
}

function repetidosContra(nossos: readonly string[], todos: readonly string[]): string[] {
  return [...new Set(nossos.filter((n) => todos.filter((t) => t === n).length > 1))]
}

export interface ContagemDaT3d {
  selos: number
  desafios: number
  linhas: string[]
  falhas: string[]
}

/** Só contagem: os selos e a coleção, o cofre, os desafios (aviso, sala, porta, trava, prêmio), a janela e os nomes. */
export function contarT3d(mapa: MapData): ContagemDaT3d {
  const grade = gradeDoMapa(mapa)
  const falhas: string[] = []
  const linhas: string[] = []
  const pino = (id: string): MapData['pins'][number] | undefined => mapa.pins.find((p) => p.id === id)
  const porta = (id: string): MapData['walls'][number] | undefined => mapa.walls.find((w) => w.id === id && w.door)
  const salaDoPino = (id: string): string | null => {
    const p = pino(id)
    return p ? salaDoPonto(grade, p.x, p.y) : null
  }

  // Os selos: a coleção (nome, parte, total e a frase com a combinação), 2 por setor.
  const daColecao = mapa.pins.filter((p) => p.colecao?.nome === NOME_DA_COLECAO)
  for (const s of SELOS) {
    const p = pino(s.id)
    const c = p?.colecao
    if (!p || !c) falhas.push(`${s.id}: não está no mapa (ou sem coleção)`)
    else if (c.parte !== s.n || c.total !== TOTAL_DE_SELOS || c.inteira !== FRASE_DOS_SELOS) falhas.push(`${s.id}: coleção errada (${c.parte}/${c.total}, "${c.inteira ?? ''}")`)
  }
  const partes = new Set(daColecao.map((p) => p.colecao?.parte))
  if (daColecao.length !== TOTAL_DE_SELOS || partes.size !== TOTAL_DE_SELOS) falhas.push(`coleção: ${daColecao.length} peças, ${partes.size} números diferentes (meta ${TOTAL_DE_SELOS})`)
  const porSetor = new Map<string, string[]>()
  for (const p of daColecao) {
    const setor = setorDaSala(salaDoPonto(grade, p.x, p.y) ?? '') ?? '?'
    porSetor.set(setor, [...(porSetor.get(setor) ?? []), p.id])
  }
  linhas.push(`selos por setor: ${SETORES.map((s) => `${s} ${(porSetor.get(s) ?? []).length}`).join(', ')}${porSetor.has('?') ? `; fora de setor: ${(porSetor.get('?') ?? []).join(', ')}` : ''}`)
  for (const s of SETORES) if ((porSetor.get(s) ?? []).length < 2) falhas.push(`setor ${s}: ${(porSetor.get(s) ?? []).length} selos (2 ou mais)`)

  // O cofre dos selos: disco com a combinação da frase; a chave-mestra dentro.
  const cofre = porta(PORTA_DO_COFRE_DOS_SELOS)?.door?.fechadura
  const combinacao = cofre?.combinacao ?? []
  if (cofre?.tipo !== 'cofre' || combinacao.join(' ') !== COMBINACAO_DO_COFRE.join(' ')) falhas.push(`cofre dos selos: porta ${cofre ? `${cofre.tipo} ${combinacao.join(' ')}` : 'ausente'} (quer cofre ${COMBINACAO_DO_COFRE.join(' ')})`)
  if (!FRASE_DOS_SELOS.includes(combinacao.join(' ')) || combinacao.length === 0) falhas.push('a frase da coleção não mostra a combinação do cofre')
  if (pino(CHAVE_MESTRA)?.item === undefined || salaDoPino(CHAVE_MESTRA) !== SALA_DO_COFRE_DOS_SELOS) falhas.push(`chave-mestra: ${pino(CHAVE_MESTRA) ? `na sala ${salaDoPino(CHAVE_MESTRA)}` : 'ausente'} (quer item em ${SALA_DO_COFRE_DOS_SELOS})`)

  // Os desafios: aviso, sala, porta, trava e prêmio dentro da sala.
  const avisos = mapa.pins.filter((p) => p.id.startsWith(PREFIXO_DO_AVISO_DO_DESAFIO))
  const porSetorDesafio = new Map<string, number>()
  for (const d of DESAFIOS) {
    const problemas: string[] = []
    if (!pino(`${PREFIXO_DO_AVISO_DO_DESAFIO}${d.id}`)) problemas.push('sem aviso')
    if (!mapa.regions.some((r) => r.id === d.sala.id)) problemas.push(`sem a sala ${d.sala.id}`)
    const w = porta(d.porta.id)
    if (!w) problemas.push(`sem a porta ${d.porta.id}`)
    if (salaDoPino(d.premio) !== d.sala.id) problemas.push(`prêmio ${d.premio} ${pino(d.premio) ? `em ${salaDoPino(d.premio)}` : 'ausente'}`)
    const t = d.trava
    if (t.tipo === 'puzzle' && !(mapa.desafios ?? []).some((x) => x.id === `${PREFIXO_DA_T3D}${d.id}` && x.portaLigada === d.porta.id)) problemas.push('sem o puzzle na porta')
    if (t.tipo === 'agua' && !(mapa.aguas ?? []).some((a) => a.id === t.agua && a.nivel === 'alta' && a.barra === true)) problemas.push(`sem a água ${t.agua} em Alta`)
    if (t.tipo === 'fechadura' && w?.door?.fechadura?.tipo !== t.fechadura.tipo) problemas.push(`sem a fechadura ${t.fechadura.tipo}`)
    const premio = pino(d.premio)
    if (t.tipo === 'gas' && (!premio || mapa.gas === undefined || gasEm(mapa.gas, { x: premio.x, y: premio.y }, 0) === null)) problemas.push('o prêmio não está no gás')
    if (problemas.length > 0) falhas.push(`desafio ${d.id}: ${problemas.join('; ')}`)
    else porSetorDesafio.set(d.setor, (porSetorDesafio.get(d.setor) ?? 0) + 1)
  }
  linhas.push(`desafios: ${avisos.length} avisos; prontos por setor: ${[...porSetorDesafio].map(([s, n]) => `${s} ${n}`).join(', ') || 'nenhum'}; [A], opcional e à mão até a T3b: ${DESAFIOS.flatMap((d) => (d.esperaDaT3b === undefined ? [] : [`${d.nome} (${d.esperaDaT3b})`])).join(', ')}`)

  // O segundo caminho do escritório e a pista do teclado.
  if (porta(JANELA_DO_ESCRITORIO)?.door?.fechadura?.tipo !== 'lockpick') falhas.push('janela do escritório: sem a porta com gazua')
  const pilar = pino(PILAR_RISCADO.id)
  const senha = DESAFIOS.flatMap((d) => (d.trava.tipo === 'fechadura' && d.trava.fechadura.senha !== undefined ? [d.trava.fechadura.senha] : []))
  if (!pilar || !senha.every((s) => pilar.description.replace(/\D/g, '') === s)) falhas.push('o pilar riscado não traz a senha do nicho da escada')

  // Nomes únicos: cada pino, sala, dica e item da T3d diferente de todo o resto do mapa.
  const idsDaT3d = new Set([...SELOS.map((s) => s.id), ...DESAFIOS.flatMap((d) => [d.premio, `${PREFIXO_DO_AVISO_DO_DESAFIO}${d.id}`]), CHAVE_MESTRA, PILAR_RISCADO.id])
  const nomesDePino = mapa.pins.map((p) => p.nome ?? '').filter((n) => n !== '')
  const nossosPinos = mapa.pins.filter((p) => idsDaT3d.has(p.id)).map((p) => p.nome ?? '')
  const nomesDeSala = mapa.regions.map((r) => r.room?.name ?? '')
  const nossasSalas = [...DESAFIOS.map((d) => d.sala.nome), 'M: Cofre dos selos']
  const dicas = mapa.walls.map((w) => w.door?.fechadura?.dica ?? '').filter((d) => d !== '')
  const nossasDicas = mapa.walls.filter((w) => w.id.startsWith(PREFIXO_DA_T3D)).map((w) => w.door?.fechadura?.dica ?? '').filter((d) => d !== '')
  const itens = mapa.pins.flatMap((p) => (p.item ? [p.item.nome] : []))
  const nossosItens = mapa.pins.filter((p) => idsDaT3d.has(p.id) && p.item).map((p) => p.item?.nome ?? '')
  const repetidos = [...repetidosContra(nossosPinos, nomesDePino), ...repetidosContra(nossasSalas, nomesDeSala), ...repetidosContra(nossasDicas, dicas), ...repetidosContra(nossosItens, itens)]
  if (repetidos.length > 0) falhas.push(`nomes repetidos: ${repetidos.join(', ')}`)
  return { selos: daColecao.length, desafios: avisos.length, linhas, falhas }
}

/**
 * As ligações à mão por setor novo: as do mapa (gás e arrombar) e a chave-mestra (Mercado) contam; a parte [A] dos
 * desafios vai à parte, porque é opcional (o desafio funciona sem ela) e some com a T3b.
 */
export function maosPorSetor(mapa: MapData): Array<{ setor: string; maos: string[]; opcionais: string[] }> {
  const grade = gradeDoMapa(mapa)
  // T3b, rodada 2: a chave-mestra sai da mão quando toda porta de mão única tem a fechadura dela (o pino com a lista).
  const comFechadura = (porta: string): boolean => mapa.pins.some((p) => p.id.startsWith(`${PREFIXO_DA_T3D}chave-mestra-`) && (p.automacao?.efeitos ?? []).some((e) => e.tipo === 'porta' && e.alvo === porta))
  const chaveAMao = mapa.pins.some((p) => p.id === CHAVE_MESTRA) && mapa.walls.some((w) => w.door?.opensFrom !== undefined && !comFechadura(w.id))
  return ['m', 'n', 'o', 'e', 'r'].map((setor) => ({
    setor,
    maos: [...ligacoesAMao(mapa, grade, `${setor}-`), ...(setor === 'm' && chaveAMao ? ['a chave-mestra nas portas de mão única (à mão até a T3b)'] : [])],
    opcionais: DESAFIOS.flatMap((d) => (d.esperaDaT3b !== undefined && d.setor === setor ? [`${d.nome}: ${d.esperaDaT3b}`] : [])),
  }))
}

/**
 * A prova pela busca. Cada selo e cada prêmio: alcançável com tudo resolvido; inalcançável sem a ação que o guarda
 * (as portas fechadas, as águas em Alta; o gás se confere no ponto). O segundo caminho: o escritório sem a bolinha (pela
 * janela) e a comporta-mestra sem os blocos da cisterna (pelo sifão, com a água baixa), e, com os dois, a comporta-
 * mestra continua pedindo as 4 linhas. Os puzzles de tela ficam do lado de quem chega (alcançáveis com a porta deles
 * fechada).
 */
export function provarT3d(mapa: MapData, estados: Estado[]): { linhas: string[]; falhas: string[] } {
  const linhas: string[] = []
  const falhas: string[] = []
  const faltam = MUDANCAS_DA_T3D.filter((n) => MUDANCAS[n] === undefined)
  if (faltam.length > 0) return { linhas, falhas: [`a busca não conhece ${faltam.join(', ')}`] }
  const a = analisar(mapa, estados)
  const casaDe = (id: string): number => {
    const p = mapa.pins.find((q) => q.id === id)
    if (!p) throw new Error(`pino ${id} não está no mapa`)
    return casaDoPonto(a.grade, p.x, p.y)
  }
  const tudo = a.rodar(CENARIOS.tudo)
  const portasGuardas = [...new Set([...SELOS.flatMap((s) => (s.guarda.tipo === 'portas' ? s.guarda.portas : [])), ...DESAFIOS.filter((d) => d.trava.tipo === 'puzzle' || d.trava.tipo === 'fechadura').map((d) => d.porta.id), PORTA_DO_COFRE_DOS_SELOS])]
  const fechado = a.rodar(CENARIOS.tudo, [fecharPortas(portasGuardas)])
  const aguas = [...new Set(SELOS.flatMap((s) => (s.guarda.tipo === 'agua' ? [s.guarda.agua] : [])))]
  const cheio = a.rodar(CENARIOS.tudo, [(m) => aguas.reduce((acc, id) => comNivelDaAgua(acc, id, 'alta'), m)])
  const temGas = (id: string): boolean => {
    const p = mapa.pins.find((q) => q.id === id)
    return p !== undefined && mapa.gas !== undefined && gasEm(mapa.gas, { x: p.x, y: p.y }, 0) !== null
  }

  for (const s of SELOS) {
    const c = casaDe(s.id)
    const guardado = s.guarda.tipo === 'gas' ? temGas(s.id) : s.guarda.tipo === 'agua' ? cheio.dist[c] < 0 : fechado.dist[c] < 0
    const oQue = s.guarda.tipo === 'gas' ? 'gás no ponto' : s.guarda.tipo === 'agua' ? `${s.guarda.agua} em Alta: ${cheio.dist[c]}` : `portas fechadas: ${fechado.dist[c]}`
    linhas.push(`${s.nome}: tudo ${tudo.dist[c]}; ${oQue}`)
    if (tudo.dist[c] < 0) falhas.push(`${s.nome}: inalcançável com tudo resolvido`)
    if (!guardado) falhas.push(`${s.nome}: não está atrás da ação (${oQue})`)
  }

  const g = grafoDeSalas(a.grade, tudo.adj)
  for (const d of DESAFIOS) {
    const c = casaDe(d.premio)
    const t = d.trava
    const semAcao = t.tipo === 'gas' ? (temGas(d.premio) ? -1 : tudo.dist[c]) : t.tipo === 'agua' ? cheio.dist[c] : fechado.dist[c]
    const i = a.grade.salas.findIndex((s) => s.id === d.sala.id)
    const vizinhas = i < 0 ? [] : [...g[i]].map((j) => a.grade.salas[j].id)
    linhas.push(`desafio ${d.nome}: prêmio ${d.premio} tudo ${tudo.dist[c]}, sem a ação ${semAcao}; volta por ${vizinhas.join(', ') || 'nada'}`)
    if (tudo.dist[c] < 0) falhas.push(`${d.nome}: prêmio inalcançável`)
    if (semAcao >= 0) falhas.push(`${d.nome}: o prêmio sai sem a ação`)
    if (!vizinhas.includes(d.salaDeFora)) falhas.push(`${d.nome}: sem volta para ${d.salaDeFora}`)
  }
  const chave = casaDe(CHAVE_MESTRA)
  linhas.push(`chave-mestra: tudo ${tudo.dist[chave]}; sem a combinação ${fechado.dist[chave]}`)
  if (tudo.dist[chave] < 0 || fechado.dist[chave] >= 0) falhas.push('o cofre dos selos: a chave-mestra não depende da combinação')

  // O segundo caminho do escritório: sem a bolinha, pela janela.
  const semBolinha = a.rodar(CENARIOS.tudo, [fecharPortas([PORTA_DA_BOLINHA])])
  for (const id of ['engrenagem-3', 'selo-4']) {
    const c = casaDe(id)
    linhas.push(`segundo caminho, escritório: ${id} pela bolinha ${tudo.dist[c]}; sem a bolinha (pela janela) ${semBolinha.dist[c]}; sem as duas ${fechado.dist[c]}`)
    if (semBolinha.dist[c] < 0 || fechado.dist[c] >= 0) falhas.push(`segundo caminho do escritório (${id}): janela ${semBolinha.dist[c]}, sem as duas ${fechado.dist[c]}`)
  }

  // O segundo caminho da cisterna: sem os blocos, pelo sifão (a Válvula de B o baixa). Com os dois caminhos, a
  // comporta-mestra continua pedindo as 4 linhas (as 4 trancas ficam em fila na única passagem ao nicho).
  const blocos = (mapa.desafios ?? []).find((d) => d.id === DESAFIO_DOS_BLOCOS_DA_CISTERNA)?.portaLigada
  if (blocos === undefined) return { linhas, falhas: [...falhas, 'sem a porta dos blocos da cisterna'] }
  const mestra = casaDe('comporta-mestra-alavanca')
  const elos = LINHAS_DO_ESGOTO.flatMap((l) => l.map(([, mudanca]) => mudanca))
  const base = [...PARTE_2_T3.filter((n) => n !== 'grandeComporta'), ...MUDANCAS_DA_T3D, 'rodaNaComporta']
  const semOsGargalos = fecharPortas([blocos, PORTA_DA_BOLINHA])
  const comBlocos = a.rodar([...base, ...elos]).dist[mestra]
  const pelaAguaBaixa = a.rodar([...base, 'valvulaB', ...elos], [semOsGargalos]).dist[mestra]
  const semAguaBaixa = a.rodar([...base, ...elos], [semOsGargalos]).dist[mestra]
  linhas.push(`segundo caminho, cisterna: comporta-mestra pelos blocos ${comBlocos}; sem os blocos e com o sifão baixo ${pelaAguaBaixa}; sem os blocos e com o sifão alto ${semAguaBaixa}`)
  if (comBlocos < 0 || pelaAguaBaixa < 0) falhas.push(`segundo caminho da cisterna: pelos blocos ${comBlocos}, pelo sifão ${pelaAguaBaixa}`)
  for (const linha of LINHAS_DO_ESGOTO) {
    const [ultima, mudanca] = linha[linha.length - 1]
    const falta = a.rodar([...base, 'valvulaB', ...elos.filter((e) => e !== mudanca)], [semOsGargalos]).dist[mestra]
    linhas.push(`com o segundo caminho, sem ${ultima}: comporta-mestra ${falta}`)
    if (falta >= 0) falhas.push(`o segundo caminho dispensa a linha de ${ultima}`)
  }

  // Os puzzles de tela do lado de quem chega: com a porta DELE fechada, o puzzle continua alcançável.
  const puzzles = (mapa.desafios ?? []).flatMap((d) => (d.portaLigada !== undefined && d.lugar.tipo === 'ponto' ? [{ id: d.id, porta: d.portaLigada, x: d.lugar.x, y: d.lugar.y }] : []))
  const todosFechados = a.rodar(CENARIOS.tudo, [fecharPortas(puzzles.map((p) => p.porta))])
  for (const p of puzzles) {
    const c = casaDoPonto(a.grade, p.x, p.y)
    const sozinho = todosFechados.dist[c] >= 0 ? todosFechados.dist[c] : a.rodar(CENARIOS.tudo, [fecharPortas([p.porta])]).dist[c]
    if (sozinho < 0) falhas.push(`o puzzle ${p.id} fica do lado de dentro da porta ${p.porta}`)
  }
  linhas.push(`puzzles do lado de quem chega: ${puzzles.length} conferidos`)
  return { linhas, falhas }
}
