/**
 * A PLANTA E A PEDRA SOLTAS (01/01/2027): as que nascem da conta no relevo e na caverna, depois que o mestre mexe numa delas. Ela vira um carimbo
 * do mapa com o MESMO desenho, e o tipo diz qual é: `solta-r-copa0` (relevo), `solta-q-pedra2` (a pedra escura do chão de vulcão),
 * `solta-c-folha1` (caverna), `solta-c-estalagmite0-a0907c` (com a cor da rocha) e `solta-p-cinza-4711` (a pedra da caverna, pela forma dela).
 * Estes tipos não entram no painel Carimbos. Puro, e sem importar quem desenha: o carimbo de cima e a jogadora também leem daqui.
 */
import type { RochaDaCaverna } from '../../types/mapa/caverna'

const PREFIXO = 'solta-'

/** As peças do relevo (`texturas/relevo/pecas.ts`) e o carimbo do programa de onde cada desenho saiu. */
export const DO_RELEVO = {
  copa0: 'copa-redonda', copa1: 'copa-redonda-oliva', copa2: 'copa-redonda-aneis', copa3: 'copa-grande', copa4: 'copa-grande-tres-lobulos',
  pinheiro0: 'pinheiro-de-cima', pinheiro1: 'pinheiro-de-cima-fino', nevado0: 'pinheiro-de-cima-nevado', nua0: 'arvore-nua-de-cima', nua1: 'arvore-nua-de-cima-grossa',
  moita0: 'moita-densa', moita1: 'moita-densa-comprida', moita2: 'moita-densa-cinza', tufo0: 'tufo-de-capim', tufo1: 'tufo-de-capim-oliva',
  raiz0: 'raiz-comprida-fina', raiz1: 'raiz-comprida-fina',
  pedra1: 'pedra-grande-gasta', pedra2: 'pedra-media', pedra3: 'pedra-media-ardosia', pedra4: 'pedra-miuda', pedra5: 'pedra-miuda-ardosia',
  arenito0: 'pedra-grande-areia', arenito1: 'pedra-media-areia',
} as const // as const: os nomes das peças viram o tipo `PecaDoRelevo`

/** As peças da caverna (`texturas/caverna/pecas.ts`). */
export const DA_CAVERNA = {
  musgo0: 'tapete-de-musgo-escuro', musgo1: 'tapete-de-musgo-escuro', musgo2: 'tapete-de-musgo-ralo', musgo3: 'tapete-de-musgo-almofada',
  cogumelo0: 'cogumelos-miudos-creme', cogumelo1: 'cogumelos-miudos', cogumelo2: 'cogumelos-miudos-creme',
  fungo0: 'fungo-aceso', fungo1: 'fungo-aceso-cacho', fungo2: 'fungo-aceso-tapete',
  hera0: 'hera-em-cacho-tufo', hera1: 'hera-em-cacho-pontas', hera2: 'hera-em-cacho-seca', hera3: 'hera-em-cacho',
  raiz0: 'raiz-comprida-fina', raiz1: 'raiz-comprida-musgo',
  folha0: 'planta-de-folha-larga', folha1: 'planta-de-folha-larga-recortada', folha2: 'planta-de-folha-larga-broto', folha3: 'planta-de-folha-larga-mostarda',
  estalagmite0: 'estalagmite-de-cima', estalagmite1: 'estalagmite-de-cima-trio', estalagmite2: 'estalagmite-de-cima-espinho',
  cristal: 'cristais-em-roseta-pedras', roseta0: 'cristais-em-roseta', roseta1: 'cristais-em-roseta-miudo', roseta2: 'cristais-em-roseta-lilas',
} as const // as const: os nomes das peças viram o tipo `PecaDaCaverna`

export type PecaDoRelevo = keyof typeof DO_RELEVO
export type PecaDaCaverna = keyof typeof DA_CAVERNA

const ROCHAS: readonly RochaDaCaverna[] = ['cinza', 'parda', 'vulcanica', 'gelo', 'arenito', 'cristal']
/** O lado do quadro da pedra da caverna, em casas, e o raio que ela tem nele: o resto é a sombra do pé. */
export const CASAS_DA_PEDRA = 2
export const RAIO_DA_PEDRA = 0.6
const FORMAS_DA_PEDRA = 65_536

export type SoltaLida =
  | { readonly de: 'relevo'; readonly peca: PecaDoRelevo; readonly queimada: boolean }
  | { readonly de: 'caverna'; readonly peca: PecaDaCaverna; /** `rrggbb`: a cor da rocha na estalagmite. */ readonly cor: string | null }
  | { readonly de: 'pedra'; readonly rocha: RochaDaCaverna; readonly jeito: number; /** `rrggbb`: a cor que o mestre deu à pedra da caverna. */ readonly cor: string | null }

const ehDoRelevo = (peca: string): peca is PecaDoRelevo => Object.hasOwn(DO_RELEVO, peca)
const ehDaCaverna = (peca: string): peca is PecaDaCaverna => Object.hasOwn(DA_CAVERNA, peca)
const COR = /^[0-9a-f]{6}$/
const JEITO = /^\d{1,5}$/

function ler(tipo: string): SoltaLida | null {
  const [familia, peca, a, b] = tipo.slice(PREFIXO.length).split('-')
  if (peca === undefined) return null
  if (familia === 'r' || familia === 'q') return a === undefined && ehDoRelevo(peca) ? { de: 'relevo', peca, queimada: familia === 'q' } : null
  if (familia === 'c') return ehDaCaverna(peca) && (a === undefined || COR.test(a)) ? { de: 'caverna', peca, cor: a ?? null } : null
  const rocha = ROCHAS.find((r) => r === peca)
  if (familia !== 'p' || rocha === undefined || a === undefined || !JEITO.test(a) || Number(a) >= FORMAS_DA_PEDRA || (b !== undefined && !COR.test(b))) return null
  return { de: 'pedra', rocha, jeito: Number(a), cor: b ?? null }
}

const lidas = new Map<string, SoltaLida | null>()

/** O que o tipo diz; `null` = não é uma planta nem uma pedra solta. */
export function lerSolta(tipo: string): SoltaLida | null {
  if (!tipo.startsWith(PREFIXO)) return null
  const pronta = lidas.get(tipo)
  if (pronta !== undefined) return pronta
  const lida = ler(tipo)
  lidas.set(tipo, lida)
  return lida
}

export const ehSolta = (tipo: string): boolean => lerSolta(tipo) !== null

export const tipoDoRelevo = (peca: PecaDoRelevo, queimada: boolean): string => `${PREFIXO}${queimada ? 'q' : 'r'}-${peca}`
export const tipoDaCaverna = (peca: PecaDaCaverna, cor: string | null): string => `${PREFIXO}c-${peca}${cor === null ? '' : `-${cor}`}`
export const tipoDaPedra = (rocha: RochaDaCaverna, jeito: number, cor: string | null): string => `${PREFIXO}p-${rocha}-${jeito}${cor === null ? '' : `-${cor}`}`

/** O carimbo do programa de onde o desenho dela saiu; `null` = a pedra da caverna, que tem desenho próprio. */
export const origemDaSolta = (s: SoltaLida): string | null => (s.de === 'pedra' ? null : s.de === 'relevo' ? DO_RELEVO[s.peca] : DA_CAVERNA[s.peca])

/** O nome de cada família, para a barrinha e a ficha. */
const NOMES: Readonly<Record<string, string>> = {
  copa: 'Árvore', pinheiro: 'Pinheiro', nevado: 'Pinheiro com neve', nua: 'Árvore seca', moita: 'Moita', tufo: 'Tufo de capim', raiz: 'Raiz', pedra: 'Pedra', arenito: 'Pedra',
  musgo: 'Musgo', cogumelo: 'Cogumelo', fungo: 'Cogumelo que brilha', hera: 'Trepadeira', folha: 'Planta', estalagmite: 'Ponta de pedra', cristal: 'Cristal', roseta: 'Cristal',
}
export const nomeDaSolta = (s: SoltaLida): string => (s.de === 'pedra' ? 'Pedra' : (NOMES[s.peca.replace(/\d$/, '')] ?? 'Planta'))

/** As que se trocam umas pelas outras, na ordem do botão Trocar. */
const IGUAIS_NO_RELEVO: readonly (readonly PecaDoRelevo[])[] = [
  ['copa0', 'copa1', 'copa2', 'copa3', 'copa4', 'pinheiro0', 'pinheiro1', 'nevado0', 'nua0', 'nua1'],
  ['moita0', 'moita1', 'moita2', 'tufo0', 'tufo1', 'raiz0', 'raiz1'],
  ['pedra1', 'pedra2', 'pedra3', 'pedra4', 'pedra5', 'arenito0', 'arenito1'],
]
const IGUAIS_NA_CAVERNA: readonly (readonly PecaDaCaverna[])[] = [
  ['folha0', 'folha1', 'folha2', 'folha3', 'hera0', 'hera1', 'hera2', 'hera3', 'musgo0', 'musgo2', 'musgo3', 'raiz0', 'raiz1'],
  ['cogumelo0', 'cogumelo1', 'cogumelo2', 'fungo0', 'fungo1', 'fungo2'],
  ['cristal', 'roseta0', 'roseta1', 'roseta2'],
  ['estalagmite0', 'estalagmite1', 'estalagmite2'],
]
const seguinte = <T>(grupos: readonly (readonly T[])[], peca: T): T => {
  const grupo = grupos.find((g) => g.includes(peca)) ?? [peca]
  return grupo[(grupo.indexOf(peca) + 1) % grupo.length]
}
/** O salto entre as formas da pedra da caverna: primo com o total, então passa por todas antes de repetir. */
const SALTO_DA_FORMA = 7919

/** A próxima do botão Trocar: outra da mesma família, com a mesma cor de rocha. */
export function outraDaFamilia(tipo: string): string {
  const s = lerSolta(tipo)
  if (s === null) return tipo
  if (s.de === 'pedra') return tipoDaPedra(s.rocha, (s.jeito + SALTO_DA_FORMA) % FORMAS_DA_PEDRA, s.cor)
  if (s.de === 'caverna') return tipoDaCaverna(seguinte(IGUAIS_NA_CAVERNA, s.peca), s.cor)
  return tipoDoRelevo(seguinte(IGUAIS_NO_RELEVO, s.peca), s.queimada)
}

/** A régua do relevo que manda nela: é por ela que o pincel de tirar a encontra. `null` = é da caverna. */
export const reguaDaSolta = (s: SoltaLida): 'arvores' | 'mato' | 'pedras' | null => (s.de !== 'relevo' ? null : (['arvores', 'mato', 'pedras'] as const)[IGUAIS_NO_RELEVO.findIndex((g) => g.includes(s.peca))]) // as const: a mesma ordem dos grupos acima
