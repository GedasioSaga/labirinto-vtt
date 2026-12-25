/**
 * CADA UM VÊ UMA PARTE (24/12/2026): a conta do painel. O contrato e a ideia do
 * jogo estão em `doTipos/olhares.ts`; de quem é cada pedaço, em `quemVeOQue.ts`.
 *
 * Por que cor e marcas: a tecla certa é a única que junta as duas, e cada uma
 * sozinha deixa duas a quatro candidatas. Assim todo pedaço é necessário em
 * toda etapa, e a conversa anda sempre do mesmo jeito: quem tem a placa pede
 * ("vermelha com 3 marcas"), quem vê as cores diz as vermelhas pelo símbolo, e
 * quem vê as marcas escolhe entre elas.
 *
 * SEMPRE TEM SOLUÇÃO: as etapas são teclas do próprio painel, sem repetir, e o
 * embaralho só troca as cores e as marcas de lugar.
 *
 * Puro: sem React, sem rede, sem relógio, sem sorteio solto (tudo sai da semente).
 */
import {
  CORES_DOS_OLHARES,
  EMBARALHOS_MAX,
  ETAPAS_MAX,
  ETAPAS_MIN,
  ETAPAS_PADRAO,
  JEITOS_DE_FALTAR_GENTE,
  MARCAS_MAX,
  MATERIAIS_DOS_OLHARES,
  PEDACOS_DOS_OLHARES,
  SIMBOLOS_DOS_OLHARES,
  TAMANHOS_DOS_OLHARES,
  TECLAS_PADRAO,
} from '../tipos'
import type {
  CorDosOlhares,
  MaterialDosOlhares,
  OlharDeQuemVe,
  OlharesDoPuzzle,
  OlharesNaVista,
  OlharesNoProgresso,
  PedacosDosOlhares,
  ProgressoDoPuzzle,
  Puzzle,
  QuemMexe,
  SimboloDosOlhares,
  TeclaDosOlhares,
  VeuDosOlhares,
} from '../tipos'

export const NOME_DOS_OLHARES = 'Cada um vê uma parte'

/**
 * Se o tipo aparece na lista do editor. Fica desligado até a jornada de mestre
 * e duas jogadoras passar; o puzzle salvo abre e joga do mesmo jeito.
 */
export const OLHARES_NO_EDITOR = false

export const NOME_DO_SIMBOLO: Readonly<Record<SimboloDosOlhares, string>> = {
  sol: 'Sol',
  lua: 'Lua',
  estrela: 'Estrela',
  chave: 'Chave',
  coroa: 'Coroa',
  olho: 'Olho',
  peixe: 'Peixe',
  cobra: 'Cobra',
  torre: 'Torre',
  ancora: 'Âncora',
  folha: 'Folha',
  chama: 'Chama',
  gota: 'Gota',
  mao: 'Mão',
  espada: 'Espada',
  sino: 'Sino',
}

/** No feminino: é a cor de uma tecla. */
export const NOME_DA_COR: Readonly<Record<CorDosOlhares, string>> = { vermelho: 'Vermelha', azul: 'Azul', verde: 'Verde', amarelo: 'Amarela' }

export const NOME_DO_MATERIAL_DOS_OLHARES: Readonly<Record<MaterialDosOlhares, string>> = { cofre: 'Cofre de latão', pedra: 'Porta de pedra' }

export function textoDasMarcas(marcas: number): string {
  return marcas === 1 ? '1 marca' : `${marcas} marcas`
}

// ------------------------------------------------------------------ os pedaços

const VEUS_POR_PEDACO: Readonly<Record<PedacosDosOlhares, readonly (readonly VeuDosOlhares[])[]>> = {
  // Com dois, o cruzado: quem vê a cor das teclas não sabe qual cor a placa pede.
  2: [
    ['corDaTecla', 'marcasDaPlaca'],
    ['marcasDaTecla', 'corDaPlaca'],
  ],
  3: [['corDaTecla'], ['marcasDaTecla'], ['corDaPlaca', 'marcasDaPlaca']],
  4: [['corDaTecla'], ['marcasDaTecla'], ['corDaPlaca'], ['marcasDaPlaca']],
}

const NOMES_DOS_PEDACOS: Readonly<Record<PedacosDosOlhares, readonly string[]>> = {
  2: ['Cores das teclas e marcas da placa', 'Marcas das teclas e cores da placa'],
  3: ['Cores das teclas', 'Marcas das teclas', 'A placa'],
  4: ['Cores das teclas', 'Marcas das teclas', 'Cores da placa', 'Marcas da placa'],
}

export function nomeDoPedaco(pedacos: PedacosDosOlhares, pedaco: number): string {
  return NOMES_DOS_PEDACOS[pedacos][pedaco] ?? `Parte ${pedaco + 1}`
}

/** O que dizer na mesa, para quem vê estes pedaços: é a instrução inteira do jogo. */
const COMO_FALAR: Readonly<Record<PedacosDosOlhares, readonly string[]>> = {
  2: ['Você vê as cores das teclas e as marcas da placa: diga as marcas e pergunte a cor.', 'Você vê as marcas das teclas e as cores da placa: diga a cor e pergunte as marcas.'],
  3: ['Você vê as cores das teclas: diga quais símbolos são da cor pedida.', 'Você vê as marcas das teclas: diga qual dos símbolos tem as marcas pedidas.', 'Você vê a placa: diga a cor e as marcas da próxima tecla.'],
  4: ['Você vê as cores das teclas: diga quais símbolos são da cor pedida.', 'Você vê as marcas das teclas: diga qual dos símbolos tem as marcas pedidas.', 'Você vê as cores da placa: diga a cor da próxima tecla.', 'Você vê as marcas da placa: diga quantas marcas tem a próxima tecla.'],
}

export function comoFalar(pedacos: PedacosDosOlhares, vejo: readonly number[]): string {
  if (vejo.length >= pedacos) return 'Você vê todas as partes.'
  if (vejo.length > 1) return `Falta gente, e você vê também a parte de quem não está: ${vejo.map((pedaco) => nomeDoPedaco(pedacos, pedaco).toLowerCase()).join('; ')}.`
  return COMO_FALAR[pedacos][vejo[0] ?? -1] ?? 'Espere: a sua parte ainda não chegou.'
}

export function veusDoPedaco(pedacos: PedacosDosOlhares, pedaco: number): readonly VeuDosOlhares[] {
  return VEUS_POR_PEDACO[pedacos][pedaco] ?? []
}

/** Todos os pedaços abertos: o quadro do editor, onde o mestre vê tudo. */
export function olharDoMestre(pedacos: PedacosDosOlhares): OlharDeQuemVe {
  return { meu: null, vejo: Array.from({ length: pedacos }, (_, i) => i), livres: [], quem: [] }
}

// ------------------------------------------------------------------ o sorteio

/** Um sorteio repetível (mulberry32): a mesma semente dá sempre o mesmo painel. */
export function sorteioDaSemente(semente: number): () => number {
  let estado = semente >>> 0
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

export function embaralhar<T>(lista: readonly T[], sorteio: () => number): T[] {
  const saida = [...lista]
  for (let i = saida.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    ;[saida[i], saida[j]] = [saida[j], saida[i]]
  }
  return saida
}

/** Painéis de 6 e 9 teclas usam 3 cores e até 3 marcas; os de 12 e 16, as 4. */
function ladoDosPares(teclas: number): number {
  return teclas <= 9 ? 3 : MARCAS_MAX
}

/**
 * O painel da semente. Cada par de cor e marcas aparece uma vez só. No de 6 e
 * no de 12 falta um par por cor e por marca (uma permutação), então toda cor e
 * toda quantidade ficam com o mesmo número de teclas.
 */
export function gerarOlhares(semente: number, teclas: number, etapas: number): { teclas: TeclaDosOlhares[]; passos: number[] } {
  const quantas = TAMANHOS_DOS_OLHARES.includes(teclas) ? teclas : TECLAS_PADRAO
  const lado = ladoDosPares(quantas)
  const sorteio = sorteioDaSemente(semente)
  const cores = embaralhar(CORES_DOS_OLHARES, sorteio).slice(0, lado)
  const falta = quantas < lado * lado ? embaralhar(Array.from({ length: lado }, (_, i) => i), sorteio) : null
  const pares = cores.flatMap((cor, c) => Array.from({ length: lado }, (_, m) => m).flatMap((m) => (falta !== null && falta[c] === m ? [] : [{ cor, marcas: m + 1 }])))
  const simbolos = embaralhar(SIMBOLOS_DOS_OLHARES, sorteio)
  const feitas = embaralhar(pares, sorteio).map((par, i): TeclaDosOlhares => ({ simbolo: simbolos[i], cor: par.cor, marcas: par.marcas }))
  const passos = embaralhar(feitas.map((_, i) => i), sorteio).slice(0, Math.min(quantas, inteiro(etapas, ETAPAS_MIN, ETAPAS_MAX, ETAPAS_PADRAO)))
  return { teclas: feitas, passos }
}

// ------------------------------------------------------------------ os prontos

export interface ProntoDosOlhares {
  id: string
  nome: string
  /** Quando usar, em meia frase. */
  quando: string
  semente: number
  teclas: number
  etapas: number
  pedacos: PedacosDosOlhares
}

/** Os de fábrica: a semente é fixa, então o painel é sempre o mesmo. */
export const PRONTOS_DOS_OLHARES: readonly ProntoDosOlhares[] = [
  { id: 'dupla', nome: 'Dupla', quando: '2 pessoas, uns 3 minutos', semente: 1207, teclas: 9, etapas: 5, pedacos: 2 },
  { id: 'trio-curto', nome: 'Trio curto', quando: '3 pessoas, uns 3 minutos', semente: 2412, teclas: 9, etapas: 5, pedacos: 3 },
  { id: 'trio', nome: 'Trio', quando: '3 pessoas, uns 5 minutos', semente: 3131, teclas: 12, etapas: 7, pedacos: 3 },
  { id: 'quarteto', nome: 'Quarteto', quando: '4 pessoas, uns 7 minutos', semente: 4747, teclas: 16, etapas: 7, pedacos: 4 },
]

const PRONTO_PADRAO = 'trio'

export function olharesPadrao(): OlharesDoPuzzle {
  const pronto = PRONTOS_DOS_OLHARES.find((p) => p.id === PRONTO_PADRAO) ?? PRONTOS_DOS_OLHARES[0]
  return {
    tipo: 'olhares',
    material: 'cofre',
    ...gerarOlhares(pronto.semente, pronto.teclas, pronto.etapas),
    pedacos: pronto.pedacos,
    semente: pronto.semente,
    embaralhaNoErro: true,
    recomecaNoErro: true,
    naOrdem: true,
    mostraQuem: true,
    faltaGente: 'troca',
  }
}

/** O mesmo puzzle com o painel de um pronto (as regras e o visual do mestre ficam). */
export function comOPronto(olhares: OlharesDoPuzzle, pronto: ProntoDosOlhares): OlharesDoPuzzle {
  return { ...olhares, ...gerarOlhares(pronto.semente, pronto.teclas, pronto.etapas), semente: pronto.semente, pedacos: pronto.pedacos }
}

/** Qual pronto está na ficha; `null` = gerado ou montado. */
export function prontoDosOlhares(olhares: OlharesDoPuzzle): ProntoDosOlhares | null {
  return (
    PRONTOS_DOS_OLHARES.find((pronto) => {
      if (pronto.semente !== olhares.semente || pronto.pedacos !== olhares.pedacos) return false
      return mesmoPainel(gerarOlhares(pronto.semente, pronto.teclas, pronto.etapas), olhares)
    }) ?? null
  )
}

/** O painel é o da semente dele, sem nada mudado à mão. */
export function painelDaSemente(olhares: OlharesDoPuzzle): boolean {
  return mesmoPainel(gerarOlhares(olhares.semente, olhares.teclas.length, olhares.passos.length), olhares)
}

function mesmoPainel(a: Pick<OlharesDoPuzzle, 'teclas' | 'passos'>, b: Pick<OlharesDoPuzzle, 'teclas' | 'passos'>): boolean {
  return a.teclas.length === b.teclas.length && a.passos.length === b.passos.length && a.passos.every((passo, i) => passo === b.passos[i]) && a.teclas.every((tecla, i) => tecla.simbolo === b.teclas[i].simbolo && tecla.cor === b.teclas[i].cor && tecla.marcas === b.teclas[i].marcas)
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiro(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, Math.round(valor))) : padrao
}

function teclaLida(valor: unknown, i: number): TeclaDosOlhares {
  const bruto = isRecord(valor) ? valor : {}
  return {
    simbolo: umDaLista(SIMBOLOS_DOS_OLHARES, bruto.simbolo) ?? SIMBOLOS_DOS_OLHARES[i % SIMBOLOS_DOS_OLHARES.length],
    cor: umDaLista(CORES_DOS_OLHARES, bruto.cor) ?? 'vermelho',
    marcas: inteiro(bruto.marcas, 1, MARCAS_MAX, 1),
  }
}

/** As etapas que existem no painel, sem repetir; faltando, as primeiras teclas livres completam (nunca um puzzle sem solução). */
function passosLidos(valor: unknown, teclas: number): number[] {
  const lidos = (Array.isArray(valor) ? valor : []).filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < teclas)
  const passos = [...new Set(lidos)].slice(0, ETAPAS_MAX)
  for (let i = 0; passos.length < ETAPAS_MIN; i++) if (!passos.includes(i)) passos.push(i)
  return passos
}

/** O puzzle guardado, campo a campo (campo torto vira o padrão). `null` = é de outra mecânica. */
export function lerOlhares(valor: unknown): OlharesDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'olhares') return null
  const padrao = olharesPadrao()
  const brutas = Array.isArray(valor.teclas) ? valor.teclas : []
  // Um número de teclas que não fecha as fileiras desce para o tamanho de baixo.
  const tamanho = [...TAMANHOS_DOS_OLHARES].reverse().find((n) => n <= brutas.length)
  const teclas = tamanho === undefined ? padrao.teclas : brutas.slice(0, tamanho).map(teclaLida)
  const liga = (campo: unknown, seFaltar: boolean): boolean => (typeof campo === 'boolean' ? campo : seFaltar)
  return {
    tipo: 'olhares',
    material: umDaLista(MATERIAIS_DOS_OLHARES, valor.material) ?? padrao.material,
    teclas,
    passos: tamanho === undefined ? padrao.passos : passosLidos(valor.passos, teclas.length),
    pedacos: umDaLista(PEDACOS_DOS_OLHARES, valor.pedacos) ?? padrao.pedacos,
    semente: inteiro(valor.semente, 0, Number.MAX_SAFE_INTEGER, padrao.semente),
    embaralhaNoErro: liga(valor.embaralhaNoErro, true),
    recomecaNoErro: liga(valor.recomecaNoErro, true),
    naOrdem: liga(valor.naOrdem, true),
    mostraQuem: liga(valor.mostraQuem, true),
    faltaGente: umDaLista(JEITOS_DE_FALTAR_GENTE, valor.faltaGente) ?? 'troca',
  }
}

export function olharesDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): OlharesDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'olhares') return null
  return lerOlhares(futuro)
}

// ------------------------------------------------------------------ o que a ficha avisa

/** O que pode estragar a conversa num painel montado à mão. Vazio = tudo certo. */
export function avisosDosOlhares(olhares: OlharesDoPuzzle): string[] {
  const avisos: string[] = []
  const simbolos = new Map<string, number>()
  for (const tecla of olhares.teclas) simbolos.set(tecla.simbolo, (simbolos.get(tecla.simbolo) ?? 0) + 1)
  for (const simbolo of SIMBOLOS_DOS_OLHARES) {
    const vezes = simbolos.get(simbolo) ?? 0
    if (vezes > 1) avisos.push(`${NOME_DO_SIMBOLO[simbolo]} está em ${vezes} teclas: ao falar, ninguém sabe qual delas é.`)
  }
  olhares.passos.forEach((passo, i) => {
    const alvo = olhares.teclas[passo]
    const daCor = olhares.teclas.filter((tecla) => tecla.cor === alvo.cor)
    const dasMarcas = olhares.teclas.filter((tecla) => tecla.marcas === alvo.marcas)
    const iguais = daCor.filter((tecla) => tecla.marcas === alvo.marcas)
    if (iguais.length > 1) avisos.push(`Etapa ${i + 1}: ${iguais.length} teclas têm a mesma cor e as mesmas marcas. Qualquer uma serve.`)
    else if (daCor.length === 1) avisos.push(`Etapa ${i + 1}: só uma tecla é ${NOME_DA_COR[alvo.cor].toLowerCase()}. Ela se acha sem as marcas.`)
    else if (dasMarcas.length === 1) avisos.push(`Etapa ${i + 1}: só uma tecla tem ${textoDasMarcas(alvo.marcas)}. Ela se acha sem as cores.`)
  })
  return avisos
}

// ------------------------------------------------------------------ o jogo

export function comecoDosOlhares(olhares: OlharesDoPuzzle): OlharesNoProgresso {
  return { arranjo: olhares.teclas.map((_, i) => i), feitos: olhares.passos.map(() => -1), embaralhos: 0, ultima: null }
}

/** O painel agora. O progresso de outro tamanho (o mestre refez o painel) recomeça. */
export function olharesNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'olhares'>, olhares: OlharesDoPuzzle): OlharesNoProgresso {
  const guardado = progresso.olhares
  const quantas = olhares.teclas.length
  if (guardado === undefined || guardado.arranjo.length !== quantas || guardado.feitos.length !== olhares.passos.length) return comecoDosOlhares(olhares)
  if (new Set(guardado.arranjo).size !== quantas || guardado.arranjo.some((n) => n < 0 || n >= quantas)) return comecoDosOlhares(olhares)
  const acesas = guardado.feitos.filter((lugar) => lugar !== -1)
  if (new Set(acesas).size !== acesas.length || acesas.some((lugar) => lugar < 0 || lugar >= quantas)) return comecoDosOlhares(olhares)
  return guardado
}

/** A cor e as marcas que estão no lugar `lugar` agora. */
export function parNoLugar(olhares: OlharesDoPuzzle, jogo: OlharesNoProgresso, lugar: number): { cor: CorDosOlhares; marcas: number } {
  const { cor, marcas } = olhares.teclas[jogo.arranjo[lugar]]
  return { cor, marcas }
}

/** Os lugares que valem na etapa agora (mais de um só no painel montado com pares repetidos). */
export function certasDaEtapa(olhares: OlharesDoPuzzle, jogo: OlharesNoProgresso, etapa: number): number[] {
  const alvo = olhares.teclas[olhares.passos[etapa]]
  return olhares.teclas.flatMap((_, lugar) => {
    if (jogo.feitos.includes(lugar)) return []
    const par = parNoLugar(olhares, jogo, lugar)
    return par.cor === alvo.cor && par.marcas === alvo.marcas ? [lugar] : []
  })
}

/** Alguém apertou a tecla do lugar `lugar`. `null` = ela já está acesa. */
export function apertarTecla(olhares: OlharesDoPuzzle, jogo: OlharesNoProgresso, lugar: number, por: QuemMexe): { certa: boolean; jogo: OlharesNoProgresso } | null {
  if (jogo.feitos.includes(lugar)) return null
  const pendentes = olhares.passos.map((_, etapa) => etapa).filter((etapa) => jogo.feitos[etapa] === -1)
  const etapa = (olhares.naOrdem ? pendentes.slice(0, 1) : pendentes).find((n) => certasDaEtapa(olhares, jogo, n).includes(lugar))
  if (etapa !== undefined) {
    return { certa: true, jogo: { ...jogo, feitos: jogo.feitos.map((antes, i) => (i === etapa ? lugar : antes)), ultima: { tecla: lugar, certa: true, por } } }
  }
  const feitos = olhares.recomecaNoErro ? jogo.feitos.map(() => -1) : jogo.feitos
  const embaralhos = olhares.embaralhaNoErro ? Math.min(EMBARALHOS_MAX, jogo.embaralhos + 1) : jogo.embaralhos
  const arranjo = olhares.embaralhaNoErro ? arranjoEmbaralhado(olhares.semente, embaralhos, jogo.arranjo, feitos) : jogo.arranjo
  return { certa: false, jogo: { arranjo, feitos, embaralhos, ultima: { tecla: lugar, certa: false, por } } }
}

/** As cores e as marcas das teclas apagadas trocam de lugar; as acesas ficam. Nenhuma troca fica igual à de antes. */
function arranjoEmbaralhado(semente: number, embaralhos: number, arranjo: readonly number[], feitos: readonly number[]): number[] {
  const apagadas = arranjo.map((_, lugar) => lugar).filter((lugar) => !feitos.includes(lugar))
  if (apagadas.length < 2) return [...arranjo]
  // Uma volta só passando por todas: cada tecla muda de cor e marcas, e nenhuma pista velha segue valendo.
  const volta = embaralhar(apagadas, sorteioDaSemente(semente + embaralhos * 7919))
  const saida = [...arranjo]
  volta.forEach((lugar, i) => {
    saida[lugar] = arranjo[volta[(i + 1) % volta.length]]
  })
  return saida
}

export function olharesResolvidos(jogo: OlharesNoProgresso): boolean {
  return jogo.feitos.every((lugar) => lugar !== -1)
}

/** A resposta de agora, para o mestre: o símbolo de cada etapa (a tecla acesa, ou a que vale). */
export function solucaoDosOlhares(olhares: OlharesDoPuzzle, jogo: OlharesNoProgresso): SimboloDosOlhares[] {
  return olhares.passos.map((passo, etapa) => {
    const lugar = jogo.feitos[etapa] !== -1 ? jogo.feitos[etapa] : (certasDaEtapa(olhares, jogo, etapa)[0] ?? passo)
    return olhares.teclas[lugar].simbolo
  })
}

/** O painel com todas as etapas feitas (o "Ver resolvido" do editor). */
export function olharesFeitos(olhares: OlharesDoPuzzle): OlharesNoProgresso {
  return { ...comecoDosOlhares(olhares), feitos: [...olhares.passos] }
}

// ------------------------------------------------------------------ a vista

/** Sem ninguém dizer quem vê, nada se abre: quem esquece de dizer mostra um painel mudo, nunca o segredo. */
const NENHUM_OLHAR: OlharDeQuemVe = { meu: null, vejo: [], livres: [], quem: [] }

/** O painel para quem vê, por lista branca: cor e marcas só dos pedaços abertos para ele. */
export function olharesNaVista(olhares: OlharesDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'olhares' | 'resolvido'>, olhar: OlharDeQuemVe = NENHUM_OLHAR): OlharesNaVista {
  const jogo = olharesNoProgresso(progresso, olhares)
  const pedacos = Array.from({ length: olhares.pedacos }, (_, i) => i)
  const vejo = pedacos.filter((pedaco) => olhar.vejo.includes(pedaco))
  const aberto = new Set(vejo.flatMap((pedaco) => veusDoPedaco(olhares.pedacos, pedaco)))
  const resolvido = progresso.resolvido !== null
  const vista: OlharesNaVista = {
    material: olhares.material,
    pedacos: olhares.pedacos,
    meu: olhar.meu !== null && pedacos.includes(olhar.meu) ? olhar.meu : null,
    vejo,
    livres: resolvido ? [] : pedacos.filter((pedaco) => olhar.livres.includes(pedaco)),
    teclas: olhares.teclas.map((tecla, lugar) => {
      const par = parNoLugar(olhares, jogo, lugar)
      return {
        simbolo: tecla.simbolo,
        acesa: jogo.feitos.includes(lugar),
        ...(aberto.has('corDaTecla') ? { cor: par.cor } : {}),
        ...(aberto.has('marcasDaTecla') ? { marcas: par.marcas } : {}),
      }
    }),
    placa: olhares.passos.map((passo, etapa) => {
      const alvo = olhares.teclas[passo]
      return {
        feita: jogo.feitos[etapa] !== -1,
        ...(aberto.has('corDaPlaca') ? { cor: alvo.cor } : {}),
        ...(aberto.has('marcasDaPlaca') ? { marcas: alvo.marcas } : {}),
      }
    }),
    naOrdem: olhares.naOrdem,
    embaralha: olhares.embaralhaNoErro,
    embaralhos: jogo.embaralhos,
    ultima: jogo.ultima === null ? null : { tecla: jogo.ultima.tecla, certa: jogo.ultima.certa, por: jogo.ultima.por.nome },
  }
  if (olhares.mostraQuem) vista.quem = pedacos.map((pedaco) => [...(olhar.quem[pedaco] ?? [])])
  return vista
}
