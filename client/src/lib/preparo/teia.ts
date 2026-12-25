import { naCampanha } from './enciclopedia'
import { ehLugarDentroDeLugar, TIPOS_QUE_SE_LIGAM } from './ligacoes'
import { estaNaLixeira } from './lixeira'
import type { Ponto } from './posicoesDaTeia'
import type { Ligacao, Teia, TipoDeVerbete, Verbete } from './tipos'

/**
 * A TEIA SEM TELA (plano de 25/12/2026, parte 3): quem está na parede, os fios
 * entre eles e a cor de cada fio. Tudo sai das ligações que já existem, as
 * mesmas do verbete e do quadro; daqui só é próprio o lugar de cada rosto
 * (`posicoesDaTeia.ts`).
 */

/** As cores de lã dos fios; a tela dá o tom de cada uma na parede clara e na escura. */
export type CorDoFio = 'verde' | 'ouro' | 'ceu' | 'vermelho' | 'agua' | 'rosa' | 'oliva' | 'cru'
/** O tracejado não está aqui: ele é só da ligação secreta. */
export type TracoDoFio = 'fino' | 'firme' | 'duplo' | 'pontilhado'

export interface EstiloDoFio {
  readonly cor: CorDoFio
  readonly traco: TracoDoFio
}

const CONHECIDOS: ReadonlyMap<string, EstiloDoFio> = new Map<string, EstiloDoFio>([
  ['conhece', { cor: 'cru', traco: 'fino' }],
  ['aliado de', { cor: 'verde', traco: 'firme' }],
  ['protege', { cor: 'verde', traco: 'fino' }],
  ['família de', { cor: 'ouro', traco: 'duplo' }],
  ['mentor de', { cor: 'ouro', traco: 'firme' }],
  ['inimigo de', { cor: 'vermelho', traco: 'firme' }],
  ['teme', { cor: 'vermelho', traco: 'fino' }],
  ['deve favor a', { cor: 'rosa', traco: 'firme' }],
  ['procura', { cor: 'rosa', traco: 'fino' }],
  ['mora em', { cor: 'agua', traco: 'firme' }],
  ['frequenta', { cor: 'agua', traco: 'fino' }],
  ['carrega', { cor: 'oliva', traco: 'firme' }],
  ['guarda', { cor: 'oliva', traco: 'fino' }],
  ['forjou', { cor: 'oliva', traco: 'duplo' }],
])
/** Para o tipo que o mestre inventou: nenhum destes é de um tipo conhecido. */
const INVENTADOS: readonly EstiloDoFio[] = [
  { cor: 'ceu', traco: 'firme' },
  { cor: 'ceu', traco: 'duplo' },
  { cor: 'cru', traco: 'firme' },
  { cor: 'rosa', traco: 'duplo' },
  { cor: 'ceu', traco: 'fino' },
  { cor: 'vermelho', traco: 'duplo' },
  { cor: 'verde', traco: 'duplo' },
  { cor: 'agua', traco: 'duplo' },
]

/** "Aliado de" e "aliado de " são o mesmo tipo na legenda. */
export function chaveDoTipo(tipo: string): string {
  return tipo.trim().toLocaleLowerCase('pt-BR')
}

/** O estilo sai só do nome do tipo: o mesmo tipo tem a mesma cor em toda parede, sempre. */
export function estiloDoTipo(tipo: string): EstiloDoFio {
  const chave = chaveDoTipo(tipo)
  const conhecido = CONHECIDOS.get(chave)
  if (conhecido !== undefined) return conhecido
  let conta = 7
  for (const letra of chave) conta = (conta * 31 + (letra.codePointAt(0) ?? 0)) % 100_003
  return INVENTADOS[conta % INVENTADOS.length] ?? { cor: 'cru', traco: 'firme' }
}

/** O fio do lugar dentro de lugar: a hierarquia, que não é uma ligação. */
export const DENTRO = 'dentro de'
const ESTILO_DE_DENTRO: EstiloDoFio = { cor: 'agua', traco: 'pontilhado' }

export interface RostoDaTeia {
  readonly id: string
  readonly nome: string
  readonly tipo: TipoDeVerbete
  /** O retrato (`midia/<sha>.<ext>`), se houver. */
  readonly midia: string | undefined
  /** Quantos se ligam a ele: quem tem mais fios aparece maior. */
  readonly grau: number
}

export interface FioNaParede extends EstiloDoFio {
  readonly id: string
  readonly de: string
  readonly para: string
  readonly tipo: string
  readonly segredo: boolean
  /** Quanto o fio se afasta da reta, para dois fios do mesmo par não se cobrirem. */
  readonly desvio: number
  /** Não é ligação: não se muda nem se apaga aqui. */
  readonly dentro: boolean
}

export interface ParedeDaTeia {
  readonly rostos: readonly RostoDaTeia[]
  readonly fios: readonly FioNaParede[]
}

export function cabeNaTeia(verbete: Verbete, campanhaId: string | null): boolean {
  return TIPOS_QUE_SE_LIGAM.includes(verbete.tipo) && !estaNaLixeira(verbete) && naCampanha(verbete, campanhaId)
}

/** Os fios que se veem: das duas pontas, nenhuma na Lixeira nem fora da campanha. A conta do menu e a da parede são esta. */
export function ligacoesNaParede(ligacoes: readonly Ligacao[], cabe: (id: string) => boolean): Ligacao[] {
  return ligacoes.filter(({ de, para }) => de !== para && cabe(de) && cabe(para))
}

const ENTRE_FIOS = 34

interface EntradaDaTeia {
  /** Só os que cabem na Teia (`cabeNaTeia`). */
  readonly verbetes: ReadonlyMap<string, Verbete>
  readonly ligacoes: readonly Ligacao[]
  /** Quem já tem lugar na parede fica nela mesmo sem nenhum fio (o mestre o pôs ali). */
  readonly lugares: ReadonlyMap<string, Ponto>
  /** Desenhar também o lugar dentro de lugar, entre os que estão na parede. */
  readonly comDentro: boolean
  readonly retratoDe: (verbete: Verbete) => string | undefined
}

export function montarTeia({ verbetes, ligacoes, lugares, comDentro, retratoDe }: EntradaDaTeia): ParedeDaTeia {
  const vizinhos = new Map<string, Set<string>>()
  const ligar = (a: string, b: string) => vizinhos.set(a, (vizinhos.get(a) ?? new Set()).add(b))
  const doPar = new Map<string, number>()
  const fios: Omit<FioNaParede, 'desvio'>[] = []
  for (const { id, de, para, tipo, segredo } of ligacoesNaParede(ligacoes, (id) => verbetes.has(id))) {
    ligar(de, para)
    ligar(para, de)
    fios.push({ id, de, para, tipo: tipo.trim(), segredo, dentro: false, ...estiloDoTipo(tipo) })
  }
  const rostos = [...verbetes.values()]
    .filter((verbete) => vizinhos.has(verbete.id) || lugares.has(verbete.id))
    .map((verbete): RostoDaTeia => ({ id: verbete.id, nome: verbete.titulo || 'Sem nome', tipo: verbete.tipo, midia: retratoDe(verbete), grau: vizinhos.get(verbete.id)?.size ?? 0 }))
  if (comDentro) {
    const naParede = new Set(rostos.map((rosto) => rosto.id))
    for (const id of naParede) {
      const filho = verbetes.get(id)
      const pai = filho?.paiId === undefined || !naParede.has(filho.paiId) ? undefined : verbetes.get(filho.paiId)
      if (filho !== undefined && pai !== undefined && ehLugarDentroDeLugar(filho, pai)) fios.push({ id: `dentro:${id}`, de: id, para: pai.id, tipo: DENTRO, segredo: false, dentro: true, ...ESTILO_DE_DENTRO })
    }
  }
  const chaveDoPar = ({ de, para }: { de: string; para: string }) => (de < para ? `${de} ${para}` : `${para} ${de}`)
  const quantos = new Map<string, number>()
  for (const fio of fios) quantos.set(chaveDoPar(fio), (quantos.get(chaveDoPar(fio)) ?? 0) + 1)
  return {
    rostos,
    fios: fios.map((fio) => {
      const chave = chaveDoPar(fio)
      const vez = doPar.get(chave) ?? 0
      doPar.set(chave, vez + 1)
      // O lado da curva depende de quem é o "de": medido sempre do mesmo lado do par.
      const desvio = (vez - ((quantos.get(chave) ?? 1) - 1) / 2) * ENTRE_FIOS
      return { ...fio, desvio: fio.de < fio.para ? desvio : -desvio }
    }),
  }
}

/** A Teia do Grimório guardava frações da moldura; na parede do Prelúdio elas viram o começo do arranjo, no tamanho em que os nomes cabem. */
const MOLDURA_DO_GRIMORIO = { largura: 1700, altura: 1050 }

/** Onde cada rosto está: o que a parede guardou ou, na primeira vez, o que o mestre já tinha arrumado no Grimório. */
export function lugaresGuardados(teia: Teia | null): ReadonlyMap<string, Ponto> {
  if (teia === null) return new Map()
  if (teia.posicoes !== undefined) return new Map(Object.entries(teia.posicoes))
  const doCofre = teia.porEscopo.cofre ?? Object.values(teia.porEscopo)[0] ?? {}
  return new Map(Object.entries(doCofre).map(([id, { x, y }]) => [id, { x: Math.round((x - 0.5) * MOLDURA_DO_GRIMORIO.largura), y: Math.round((y - 0.5) * MOLDURA_DO_GRIMORIO.altura) }]))
}
