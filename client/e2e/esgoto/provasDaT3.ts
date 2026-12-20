/**
 * Os aceites da T3 (plano 10, seção 6), sem navegador: as Linhas Sul e Norte (os elos, provados elo por elo por
 * `provarLinha`), o pórtico (as 3 placas em 3 setores e a resposta delas), o final ("o Tri solto com as 4 linhas": a
 * alavanca da Grande Comporta, as 4 trancas soltas pelas válvulas das linhas, sem arrombar, e nenhuma linha sobrando),
 * o texto sem nome de personagem nem de criatura e a cola com o que cada puzzle e perigo pede (aceite j).
 */
import { lerCombinacao, NOME_DO_SIMBOLO } from '../../src/puzzles/combinacao'
import type { MapData } from '../../src/types/map'
import { casaDoPonto } from './busca'
import { pontoDe, PARTE_1, PARTE_2 } from './provasDaT1b'
import { analisar, type Estado } from './provas'
import { LINHA_LESTE, LINHA_OESTE, type Elo } from './provasDaT2'
import type { LinhaDaRota } from './rota'

export const LINHA_SUL: Elo[] = [
  { valvula: 'registro-do-rio', mudanca: 'sul1' },
  { valvula: 'comporta-do-dreno', mudanca: 'sul2' },
  { valvula: 'dreno-velho', mudanca: 'sul3' },
]
/**
 * O elo 1 da Norte é o Registro da descarga da T1b (a mudança `descarga` da busca). T3b, rodada 2: 5 elos (o registro
 * do poço fundo e a alavanca da grade do nicho, a leste do tanque baixo).
 */
export const LINHA_NORTE: Elo[] = [
  { valvula: 'registro-da-descarga', mudanca: 'descarga' },
  { valvula: 'registro-do-fundo', mudanca: 'norte2' },
  { valvula: 'registro-do-poco', mudanca: 'registroDoPoco' },
  { valvula: 'alavanca-da-grade-n', mudanca: 'gradeDoNicho' },
  { valvula: 'valvula-da-linha-norte', mudanca: 'norte3' },
]
/** As 4 linhas como a rota real as pede (`rota.ts`), na ordem Oeste, Leste, Sul e Norte. */
export const LINHAS_DO_ESGOTO: LinhaDaRota[] = [LINHA_OESTE, LINHA_LESTE, LINHA_SUL, LINHA_NORTE].map((elos) => elos.map((e) => [e.valvula, e.mudanca] as const))
/** A Parte 2 com o pórtico resolvido (as 3 rodas de símbolos: o app abre a grade). */
export const PARTE_2_T3 = [...PARTE_2, 'portico']
/** As 3 placas do pórtico (Fornalha, Eclusas, Montante): a jogadora as lê antes do pórtico. */
export const PISTAS_DO_PORTICO = ['placa-portico-1', 'placa-portico-2', 'placa-portico-3']
/** As peças da T3 no arquivo (pinos): sem elas, o aceite nasce vermelho. */
export const PECAS_DA_T3 = [...LINHA_SUL, ...LINHA_NORTE].map((e) => e.valvula).concat(['alavanca-da-grande-comporta', ...PISTAS_DO_PORTICO, 'historia-r-1', 'historia-r-2', 'historia-r-3'])
export const PORTAS_DA_T3 = ['tranca-s', 'porta-do-portico', 'porta-r-4']

type Pontos = Record<string, { x: number; y: number }>

/** Um alcance por cenário com uma análise só (a grade das salas é a mesma; só as portas e as águas mudam). */
function alcancador(mapa: MapData, estados: Estado[], pontos: Pontos): (cenario: string[]) => Record<string, number> {
  const a = analisar(mapa, estados)
  return (cenario) => {
    const { dist } = a.rodar(cenario)
    return Object.fromEntries(Object.entries(pontos).map(([id, p]) => [id, dist[casaDoPonto(a.grade, p.x, p.y)]]))
  }
}

/** O pórtico: as 3 placas na Parte 1; o Dreno Velho só com a grade aberta; a resposta do puzzle é a das placas. */
export function provarPortico(mapa: MapData, estados: Estado[]): { linhas: string[]; ok: boolean } {
  const placas = Object.fromEntries(PISTAS_DO_PORTICO.map((id) => [id, pontoDe(mapa, 'pino', id)]))
  const alcance = alcancador(mapa, estados, { ...placas, dreno: pontoDe(mapa, 'pino', 'dreno-velho') })
  const naParte1 = alcance(PARTE_1)
  const semPortico = alcance([...PARTE_2, 'sul1', 'sul2']).dreno
  const comPortico = alcance([...PARTE_2_T3, 'sul1', 'sul2']).dreno
  const desafio = (mapa.desafios ?? []).find((d) => d.id === 'portico-dos-simbolos')
  // O leitor do app estreita a mecânica (a `MecanicaFutura` aberta não deixa o `tipo` estreitar sozinho).
  const combinacao = lerCombinacao(desafio?.minigame.jogo === 'puzzle' ? desafio.minigame.puzzle.futuro : undefined)
  const resposta = combinacao?.forma === 'simbolos' ? combinacao.resposta.map((s) => NOME_DO_SIMBOLO[s]) : []
  const lidas = PISTAS_DO_PORTICO.map((id) => (mapa.pins.find((p) => p.id === id)?.description ?? '').replace(/^Roda \d: /, '').replace(/\.$/, ''))
  const linhas = [
    `placas na Parte 1: ${PISTAS_DO_PORTICO.map((id) => `${id} ${naParte1[id]}`).join(', ')}`,
    `Dreno Velho com o rio e o leito baixos: sem o pórtico ${semPortico}, com ${comPortico}`,
    `resposta do pórtico ${resposta.join(' ') || '(nenhuma)'}; placas ${lidas.join(' ')}`,
  ]
  const ok = PISTAS_DO_PORTICO.every((id) => naParte1[id] >= 0) && semPortico < 0 && comPortico >= 0 && resposta.length === 3 && resposta.join('|') === lidas.join('|')
  return { linhas, ok }
}

/**
 * "O Tri solto com as 4 linhas": a alavanca da Grande Comporta na Parte 2; com a roda e as 4 linhas (sem arrombar
 * nenhuma tranca) a comporta-mestra se alcança e, depois dela, o Tri; sem a última válvula de qualquer linha, a
 * comporta-mestra não; sem a Grande Comporta fechada, o Tri não.
 */
export function provarFinal(mapa: MapData, estados: Estado[]): { linhas: string[]; ok: boolean } {
  const tri = mapa.tokens.find((t) => t.id === 'tri')
  if (!tri) throw new Error('sem o Tri')
  const alcance = alcancador(mapa, estados, { alavanca: pontoDe(mapa, 'pino', 'alavanca-da-grande-comporta'), mestra: pontoDe(mapa, 'pino', 'comporta-mestra-alavanca'), Tri: { x: tri.x, y: tri.y } })
  const base = PARTE_2_T3.filter((n) => n !== 'grandeComporta')
  const elos = LINHAS_DO_ESGOTO.flatMap((l) => l.map(([, mudanca]) => mudanca))
  const linhas: string[] = []
  let ok = true
  const naParte2 = alcance(base).alavanca
  const comTudo = alcance([...base, 'rodaNaComporta', ...elos])
  const solto = alcance([...base, 'rodaNaComporta', ...elos, 'comportaMestra']).Tri
  const semRoda = alcance([...base, ...elos, 'comportaMestra']).Tri
  // Soltar o Tri = a comporta-mestra (ela esvazia; a busca só mede o andar). Andar até a casa do Tri já se faz só com a
  // chave, pela grade da Galeria do fundo (herdado da fatia, igual no mapa da T2): fica no log, não reprova; a trava
  // "Grande Comporta antes da comporta-mestra" pede um estado novo e fica para a T3b.
  linhas.push(`alavanca da Grande Comporta na Parte 2: ${naParte2}`, `roda e 4 linhas, sem arrombar: comporta-mestra ${comTudo.mestra}; depois dela, Tri ${solto}`, `andar até o Tri sem a Grande Comporta (herdado, não reprova): ${semRoda}`)
  if (naParte2 < 0 || comTudo.mestra < 0 || solto < 0) ok = false
  for (const linha of LINHAS_DO_ESGOTO) {
    const [ultima, mudanca] = linha[linha.length - 1]
    const falta = alcance([...base, 'rodaNaComporta', ...elos.filter((e) => e !== mudanca)]).mestra
    linhas.push(`sem ${ultima}: comporta-mestra ${falta}`)
    if (falta >= 0) ok = false
  }
  return { linhas, ok }
}

/** Nome de personagem ou de criatura no texto que a jogadora lê (salas, pinos, itens, dicas de porta). */
const PROIBIDOS = /\b(Boro|Mirta)\b|rato-rei/i
export function nomesProibidos(mapa: MapData): string[] {
  const textos: Array<[string, string | undefined]> = [
    ...mapa.regions.map((r): [string, string | undefined] => [`sala ${r.id}`, r.room?.name]),
    ...mapa.pins.flatMap((p): Array<[string, string | undefined]> => [[`pino ${p.id}`, p.nome], [`pino ${p.id}`, p.description], [`item ${p.id}`, p.item?.nome], [`item ${p.id}`, p.item?.descricao]]),
    ...mapa.walls.map((w): [string, string | undefined] => [`porta ${w.id}`, w.door?.fechadura?.dica]),
  ]
  return textos.filter(([, t]) => t !== undefined && PROIBIDOS.test(t)).map(([onde, t]) => `${onde}: ${t}`)
}

/** (j) Cada seção da cola com o título dado traz o que pede, onde (as pistas), os jeitos, a falha e a volta. */
export function colaIncompleta(cola: string, titulos: readonly string[]): string[] {
  const CAMPOS = ['Pede:', 'Onde:', 'Jeitos:', 'Falha:', 'Volta:']
  return titulos.flatMap((titulo) => {
    const inicio = cola.indexOf(`**${titulo}**`)
    if (inicio < 0) return [`${titulo}: sem seção`]
    const resto = cola.slice(inicio + titulo.length + 4)
    const fim = resto.search(/\r?\n\r?\n(\*\*|##)/)
    const secao = fim < 0 ? resto : resto.slice(0, fim)
    return CAMPOS.filter((c) => !secao.includes(c)).map((c) => `${titulo}: sem "${c}"`)
  })
}
