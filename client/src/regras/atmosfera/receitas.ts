import type { VentoDaCena } from '../../types/mapa/ambiente'
import type { EscolhaDaAtmosfera, IdDaAtmosfera, NumerosDaAtmosfera, OndeCaiORaio } from '../../types/mapa/atmosfera'

/**
 * AS ATMOSFERAS PRONTAS (31/12/2026): os números de fábrica de cada uma. A escolha do mestre grava só o que ele mudou por cima daqui: se uma
 * receita melhorar numa versão nova, a cena que não a ajustou melhora junto.
 */

/** Nada: nenhuma cor, nenhuma nuvem, nada caindo. É também o ponto de partida de toda mudança aos poucos. */
export const NADA: Readonly<NumerosDaAtmosfera> = {
  forca: 1,
  corDaLuz: '#ffffff', luz: 0,
  nuvens: 0, tamanhoDaNuvem: 0.6, velocidadeDaNuvem: 0.25,
  nevoa: 0, densidadeDaNevoa: 0.5, alturaDaNevoa: 'chao', corDaNevoa: '#dfe5ea',
  chuva: 0, neve: 0, cinzas: 0, brasas: 0, areia: 0, fumacaAlta: 0,
  brancura: 0, corDaBrancura: '#e6edf5',
  raiosPorMinuto: 0, clarao: 0.6, tremor: 0,
  vinheta: 0, corDaVinheta: '#101014', geada: 0,
  fachos: 0, aurora: 0, sol: 0, eclipse: 0,
  som: 0, volume: 0.7,
}

export interface ReceitaDaAtmosfera {
  readonly nome: string
  /** O que se vê, em poucas palavras: é o balão do cartão. */
  readonly frase: string
  readonly numeros: Readonly<NumerosDaAtmosfera>
  readonly vento: VentoDaCena | null
  readonly onde: OndeCaiORaio
}

const receita = (nome: string, frase: string, vento: VentoDaCena | null, mudancas: Partial<NumerosDaAtmosfera>, onde: OndeCaiORaio = 'altos'): ReceitaDaAtmosfera => ({ nome, frase, vento, onde, numeros: { ...NADA, ...mudancas } })

/** Na ordem dos cartões. */
export const RECEITAS: Readonly<Record<IdDaAtmosfera, ReceitaDaAtmosfera>> = {
  tempestadeRoxa: receita('Tempestade roxa', 'Nuvens pesadas, névoa lilás e raios no que é alto', { direcao: 'SE', forca: 55 }, {
    corDaLuz: '#7a50b2', luz: 0.95, nuvens: 0.75, tamanhoDaNuvem: 0.7, velocidadeDaNuvem: 0.45,
    nevoa: 0.6, densidadeDaNevoa: 0.7, alturaDaNevoa: 'cintura', corDaNevoa: '#8078a0',
    chuva: 0.45, raiosPorMinuto: 7, clarao: 0.8, tremor: 0.35, vinheta: 0.45, corDaVinheta: '#1a1230', som: 0.8,
  }),
  ceuDeFabrica: receita('Céu de fábrica', 'Luz ocre, fumaça preta no alto e fuligem caindo', { direcao: 'L', forca: 30 }, {
    corDaLuz: '#b27224', luz: 0.95, nuvens: 0.6, tamanhoDaNuvem: 0.55, velocidadeDaNuvem: 0.25,
    nevoa: 0.4, densidadeDaNevoa: 0.6, alturaDaNevoa: 'chao', corDaNevoa: '#7a6430',
    fumacaAlta: 0.7, cinzas: 0.45, vinheta: 0.4, corDaVinheta: '#1c150a', som: 0.6,
  }),
  ceuVermelho: receita('Céu vermelho', 'Tudo rubro e parado, com poeira no ar', { direcao: 'O', forca: 25 }, {
    corDaLuz: '#c4181c', luz: 0.95, nuvens: 0.45, tamanhoDaNuvem: 0.8, velocidadeDaNuvem: 0.12,
    nevoa: 0.6, densidadeDaNevoa: 0.75, alturaDaNevoa: 'chao', corDaNevoa: '#8e2a26',
    areia: 0.22, vinheta: 0.5, corDaVinheta: '#1d0506', som: 0.15,
  }),
  holofotes: receita('Noite de holofotes', 'Noite azul varrida por fachos de luz', { direcao: 'S', forca: 15 }, {
    corDaLuz: '#2c4690', luz: 0.95, nuvens: 0.35, tamanhoDaNuvem: 0.6, velocidadeDaNuvem: 0.15,
    nevoa: 0.2, densidadeDaNevoa: 0.35, alturaDaNevoa: 'cintura', corDaNevoa: '#5f7da0',
    chuva: 0.18, fachos: 0.7, vinheta: 0.45, corDaVinheta: '#0a1222', som: 0.4,
  }),
  nevasca: receita('Nevasca', 'Neve deitada pelo vento e quase nada à vista', { direcao: 'L', forca: 95 }, {
    corDaLuz: '#a3a6dc', luz: 0.75, nuvens: 0.25, tamanhoDaNuvem: 0.6, velocidadeDaNuvem: 0.7,
    nevoa: 0.7, densidadeDaNevoa: 0.9, alturaDaNevoa: 'acima', corDaNevoa: '#dfe7f1',
    neve: 0.95, brancura: 0.85, corDaBrancura: '#e6edf5', geada: 0.6, som: 0.9,
  }),
  aurora: receita('Noite de aurora', 'Cortinas verdes e violetas sobre a noite fria', { direcao: 'N', forca: 5 }, {
    corDaLuz: '#304790', luz: 0.92, aurora: 0.75, nuvens: 0.08, tamanhoDaNuvem: 0.8, velocidadeDaNuvem: 0.1,
    neve: 0.1, vinheta: 0.25, corDaVinheta: '#070d1f', som: 0.2,
  }),
  pantano: receita('Neblina do pântano', 'Névoa verde e baixa; só os telhados saem dela', { direcao: 'L', forca: 8 }, {
    corDaLuz: '#747a58', luz: 0.78, nuvens: 0.2, tamanhoDaNuvem: 0.7, velocidadeDaNuvem: 0.1,
    nevoa: 0.8, densidadeDaNevoa: 0.85, alturaDaNevoa: 'cintura', corDaNevoa: '#93a184',
    vinheta: 0.2, corDaVinheta: '#141a10', som: 0.6,
  }),
  areia: receita('Tempestade de areia', 'Areia deitada em ondas e o ar cor de barro', { direcao: 'L', forca: 90 }, {
    corDaLuz: '#c9803a', luz: 0.7, areia: 0.9, brancura: 0.8, corDaBrancura: '#c49a62', nuvens: 0.2, tamanhoDaNuvem: 0.5, velocidadeDaNuvem: 0.8,
    nevoa: 0.6, densidadeDaNevoa: 0.85, alturaDaNevoa: 'acima', corDaNevoa: '#c0925c', vinheta: 0.4, corDaVinheta: '#2a1a0a', som: 0.9,
  }),
  cinzas: receita('Cinzas do vulcão', 'Cinza caindo sem parar e brasas soltas', { direcao: 'SE', forca: 35 }, {
    corDaLuz: '#8a4f44', luz: 0.85, nuvens: 0.65, tamanhoDaNuvem: 0.75, velocidadeDaNuvem: 0.2,
    nevoa: 0.5, densidadeDaNevoa: 0.7, alturaDaNevoa: 'chao', corDaNevoa: '#5e4f4a',
    cinzas: 0.7, brasas: 0.25, vinheta: 0.35, corDaVinheta: '#170d0a', som: 0.45,
  }),
  entardecer: receita('Entardecer dourado', 'Raios de sol baixos e luz de fim de tarde', { direcao: 'L', forca: 15 }, {
    corDaLuz: '#f28a3c', luz: 0.65, nuvens: 0.35, tamanhoDaNuvem: 0.6, velocidadeDaNuvem: 0.12, sol: 0.5, som: 0.15,
  }),
  eclipse: receita('Eclipse', 'O sol tapado: penumbra e luzes em meia-lua', { direcao: 'SE', forca: 0 }, {
    corDaLuz: '#3a2a4e', luz: 0.92, eclipse: 0.8, vinheta: 0.5, corDaVinheta: '#a3501f', som: 0,
  }),
  limpo: receita('Limpo', 'Sem atmosfera: a cena como ela é', null, {}),
}

export const IDS_DAS_ATMOSFERAS = Object.keys(RECEITAS).filter((id): id is IdDaAtmosfera => Object.hasOwn(RECEITAS, id))

/** Os campos que a força geral multiplica: tudo o que é quantidade. Tamanho, velocidade e volume são jeito, não quanto. */
export const CAMPOS_COM_FORCA = [
  'luz', 'nuvens', 'nevoa', 'chuva', 'neve', 'cinzas', 'brasas', 'areia', 'fumacaAlta', 'brancura', 'clarao', 'tremor', 'vinheta', 'geada', 'fachos', 'aurora', 'sol', 'eclipse', 'som',
] as const satisfies readonly (keyof NumerosDaAtmosfera)[]

/** Os números desta escolha antes da força geral: os que as réguas mostram. */
export function numerosDaEscolha({ pronta, ajustes }: Pick<EscolhaDaAtmosfera, 'pronta' | 'ajustes'>): NumerosDaAtmosfera {
  return { ...RECEITAS[pronta].numeros, ...ajustes }
}

/** Os números prontos para desenhar: a força geral já multiplicada, e nada passa do cheio. */
export function numerosNaTela(escolha: Pick<EscolhaDaAtmosfera, 'pronta' | 'ajustes'>): NumerosDaAtmosfera {
  const n = numerosDaEscolha(escolha)
  if (n.forca === 1) return n
  const comForca = { ...n, forca: 1 }
  for (const campo of CAMPOS_COM_FORCA) comForca[campo] = Math.min(1, n[campo] * n.forca)
  return comForca
}

/** Alguma coisa se vê, cai ou soa. Em "Limpo" nada: a tela dela pode parar de desenhar como se não houvesse atmosfera. */
export const fazAlgo = (n: NumerosDaAtmosfera): boolean => n.raiosPorMinuto > 0 || CAMPOS_COM_FORCA.some((campo) => campo !== 'clarao' && campo !== 'tremor' && n[campo] > 0)

export const ondeCai = ({ pronta, onde }: Pick<EscolhaDaAtmosfera, 'pronta' | 'onde'>): OndeCaiORaio => onde ?? RECEITAS[pronta].onde
