/**
 * POÇAS DE LÍQUIDO: a regra, igual para o mestre e o jogador (`types/mapa/pocas.ts`).
 * Pura: entra dado, sai resposta. Quem chama está no `CLAUDE.md` desta pasta.
 */
import type { EfeitosDaPoca, LiquidoDaPoca, Poca } from '../types/mapa/pocas'

export const RAIO_MINIMO_DA_POCA = 0.3
export const RAIO_MAXIMO_DA_POCA = 3
export const RAIO_PADRAO_DA_POCA = 1
/** Mais poças que isto num mapa vira peso na tela do jogador sem ganho para a mesa (o arquivo corta, a ferramenta recusa). */
export const TETO_DE_POCAS = 300

/** A faixa de um efeito com valor, e o valor com que ele liga da primeira vez. */
export interface FaixaDoEfeito {
  readonly minimo: number
  readonly maximo: number
  readonly padrao: number
}

export const ESCORREGA: FaixaDoEfeito = { minimo: 1, maximo: 5, padrao: 1 }
export const DANO: FaixaDoEfeito = { minimo: 1, maximo: 99, padrao: 2 }

export interface DadosDoLiquido {
  nome: string
  /** A cor do Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): contida, nunca neon. */
  cor: string
  /** Brilha (reflexo de líquido) ou é fosco (a lama, com torrões). */
  brilho: boolean
  /** Contorno fino: óleo e lama já são escuros e foscos, e o contorno cheio pesava como um aro (volta 2 do conselho). */
  contornoFino: boolean
  /** A opacidade do corpo: a água deixa ver mais o chão. */
  corpo: number
  /** O fundo é um miolo mais claro, da própria cor (a lava); sem ele, o fundo é mais escuro. */
  miolo: boolean
}

export const LIQUIDOS_DA_POCA: Readonly<Record<LiquidoDaPoca, DadosDoLiquido>> = {
  agua: { nome: 'Água', cor: '#6f9fbf', brilho: true, contornoFino: false, corpo: 0.78, miolo: false },
  sangue: { nome: 'Sangue', cor: '#9a3a3c', brilho: true, contornoFino: false, corpo: 0.92, miolo: false },
  oleo: { nome: 'Óleo', cor: '#45413b', brilho: true, contornoFino: true, corpo: 0.92, miolo: false },
  lama: { nome: 'Lama', cor: '#8a6b4a', brilho: false, contornoFino: true, corpo: 0.92, miolo: false },
  // Ácido e lava baixados na volta 2 do conselho (regra 5: pastel, nunca neon): eram #93b85a (verde-limão) e
  // #d27a3e, croma OKLCH 0,13; agora 0,08 e 0,095, perto da água (0,07).
  acido: { nome: 'Ácido', cor: '#8aa26c', brilho: true, contornoFino: false, corpo: 0.92, miolo: false },
  lava: { nome: 'Lava', cor: '#ae6e4c', brilho: true, contornoFino: false, corpo: 0.92, miolo: true },
}

/** A ordem dos botões no painel. */
export const ORDEM_DOS_LIQUIDOS: readonly LiquidoDaPoca[] = ['agua', 'sangue', 'oleo', 'lama', 'acido', 'lava']

const COR_LIVRE = /^#[0-9a-f]{6}$/i

export function ehLiquidoDaPoca(valor: unknown): valor is LiquidoDaPoca {
  return typeof valor === 'string' && Object.hasOwn(LIQUIDOS_DA_POCA, valor)
}

export function ehCorDaPoca(valor: unknown): valor is string {
  return typeof valor === 'string' && COR_LIVRE.test(valor)
}

/** O raio dentro da faixa, em décimos de casa (o arrasto não grava 1,2371). */
export function limitarRaioDaPoca(casas: number): number {
  if (!Number.isFinite(casas)) return RAIO_PADRAO_DA_POCA
  const dentro = Math.min(RAIO_MAXIMO_DA_POCA, Math.max(RAIO_MINIMO_DA_POCA, casas))
  return Math.round(dentro * 10) / 10
}

/** O valor de um efeito dentro da faixa dele, inteiro. */
export function limitarValor(valor: number, faixa: FaixaDoEfeito): number {
  if (!Number.isFinite(valor)) return faixa.padrao
  return Math.min(faixa.maximo, Math.max(faixa.minimo, Math.round(valor)))
}

/**
 * Os efeitos como vão para o mapa e o arquivo: "Avisa ao pisar" só quando ligado
 * (desligado não deixa `false` gravado) e o efeito com valor só quando existe.
 * Nada ligado nem guardado = `{}`.
 */
export function efeitosLimpos(efeitos: EfeitosDaPoca): EfeitosDaPoca {
  return {
    ...(efeitos.avisaAoPisar === true ? { avisaAoPisar: true } : {}),
    ...(efeitos.escorrega === undefined ? {} : { escorrega: efeitos.escorrega }),
    ...(efeitos.dano === undefined ? {} : { dano: efeitos.dano }),
  }
}

/** A cor que pinta a poça: a livre, se o mestre escolheu; senão a do líquido. */
export function corDaPoca(poca: Pick<Poca, 'liquido' | 'cor'>): string {
  return poca.cor ?? LIQUIDOS_DA_POCA[poca.liquido].cor
}

/** Raio em px do mundo. */
export function raioEmPx(poca: Pick<Poca, 'raio'>, grid: number): number {
  return poca.raio * grid
}

/** A poça de cima (a última da lista, a desenhada por último) que cobre o ponto, no piso dado. */
export function pocaEm(pocas: readonly Poca[] | undefined, ponto: { x: number; y: number }, grid: number, piso: number): Poca | null {
  if (pocas === undefined) return null
  for (let i = pocas.length - 1; i >= 0; i--) {
    const poca = pocas[i]
    if (poca === undefined || (poca.piso ?? 0) !== piso) continue
    if (Math.hypot(ponto.x - poca.x, ponto.y - poca.y) <= raioEmPx(poca, grid)) return poca
  }
  return null
}

export type EfeitoLigado = { tipo: 'avisa' } | { tipo: 'escorrega'; casas: number } | { tipo: 'dano'; valor: number }

/** Os efeitos ligados, na ordem do painel. Ausente ou desligado não entra. */
export function efeitosLigados(efeitos: EfeitosDaPoca | undefined): EfeitoLigado[] {
  if (efeitos === undefined) return []
  const ligados: EfeitoLigado[] = []
  if (efeitos.avisaAoPisar === true) ligados.push({ tipo: 'avisa' })
  if (efeitos.escorrega?.ligado === true) ligados.push({ tipo: 'escorrega', casas: limitarValor(efeitos.escorrega.valor, ESCORREGA) })
  if (efeitos.dano?.ligado === true) ligados.push({ tipo: 'dano', valor: limitarValor(efeitos.dano.valor, DANO) })
  return ligados
}

/**
 * A poça em que a ficha ENTROU neste passo: ela está numa poça com algum efeito
 * ligado agora e não estava nessa mesma poça antes. Ficar parado nela, ou andar
 * dentro dela, não conta de novo.
 */
export function pocaPisada(
  antes: { x: number; y: number },
  depois: { x: number; y: number },
  pocas: readonly Poca[] | undefined,
  grid: number,
  piso: number,
): Poca | null {
  const agora = pocaEm(pocas, depois, grid, piso)
  if (agora === null || efeitosLigados(agora.efeitos).length === 0) return null
  return pocaEm(pocas, antes, grid, piso)?.id === agora.id ? null : agora
}

function textoDoEfeito(efeito: EfeitoLigado): string | null {
  if (efeito.tipo === 'escorrega') return efeito.casas === 1 ? 'escorrega 1 casa' : `escorrega ${efeito.casas} casas`
  if (efeito.tipo === 'dano') return `${efeito.valor} de dano`
  return null
}

/** A linha da Caixa do mestre: "Ana pisou na poça de óleo: escorrega 2 casas, 3 de dano." */
export function avisoDaPisada(nomeDaFicha: string, poca: Pick<Poca, 'liquido' | 'efeitos'>): string {
  const dados = LIQUIDOS_DA_POCA[poca.liquido]
  const nome = nomeDaFicha.trim() === '' ? 'Uma ficha' : nomeDaFicha.trim()
  const detalhes = efeitosLigados(poca.efeitos).flatMap((e) => {
    const texto = textoDoEfeito(e)
    return texto === null ? [] : [texto]
  })
  const onde = `pisou na poça de ${dados.nome.toLowerCase()}`
  return detalhes.length === 0 ? `${nome} ${onde}.` : `${nome} ${onde}: ${detalhes.join(', ')}.`
}
