/**
 * ONDE O TEXTO DO MESTRE APARECE NA PEÇA DE HOJE (28/12/2026, lotes M2 e M3 da Cidade viva): o nome na placa de rua e o do letreiro
 * luminoso; desde 29/12/2026, também o nome na plaqueta do radar e o texto do visor da bancada de rádio. O texto mora em `Prop.luminoso.texto`, como o do letreiro de néon do Cassino (`luminosos.ts`), que já é limpo, gravado
 * e mandado à jogadora com a peça; a peça que ela não recebe não leva o nome a lugar nenhum. Vazio de fábrica: a placa nasce lisa.
 *
 * A chapa sai do desenho SEM letra, e quem escreve por cima é `pixi/luzesQueAndam.ts`. As medidas daqui são as do desenho de cada
 * versão (`texturas/meioTermo/moveis/placaDeRua.ts` e `letreiroLuminoso.ts`); `letreiros.test.ts` as confere com ele. Pura.
 */
import type { TipoMobilia } from '../../types/mapa/objetos'
import { grafemas } from '../camadas/arquivo'
import { rotationTrig } from '../roomRotation'
import { DESTRUIDO } from './destrocos'
import { versaoEmVigor } from './versoes'

/** O retângulo da letra, em casas a partir do meio da peça (y para baixo), no tamanho de fábrica. */
export interface LugarDoLetreiro {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  /** A altura da chapa: quanto a letra sobe na tela na vista 3/4. */
  readonly alto: number
  /** O quanto a chapa pende, em rad. */
  readonly giro: number
  /**
   * O que cresce com a peça esticada, como no desenho: `inteiro` = a chapa toda, com a mesma margem; `oeste` = só para a esquerda (o
   * buraco do quebrado fica onde está). Ausente = a chapa tem tamanho certo, e o que sobra da pegada fica vazio.
   */
  readonly estica?: 'inteiro' | 'oeste'
}

export interface LetreiroDoTipo {
  /** Como a ficha chama o campo. */
  readonly rotulo: string
  /** `pintada`: branca na chapa, sem brilho. `caixa`: escura no acrílico, e só clareia com a luz ligada. `visor`: verde no vidro escuro, e acinzentada sem luz. */
  readonly estilo: 'pintada' | 'caixa' | 'visor'
  /** Letras que a pessoa vê, no máximo. */
  readonly letras: number
  readonly deFabrica: string
  /** A letra leva o tom claro da 1ª cor da peça, quando o mestre ou o lugar pronto a pintou. */
  readonly naCorDaPeca?: true
  readonly lugares: Readonly<Record<string, LugarDoLetreiro>>
}

/** O nome fica no mesmo lugar nas três versões que voam; no destruído, no pedaço de casco que sobrou inteiro. */
const nomeNoCasco = (lugar: LugarDoLetreiro, caido: LugarDoLetreiro): LetreiroDoTipo => ({ rotulo: 'Nome no casco', estilo: 'pintada', letras: 24, deFabrica: '', lugares: { novo: lugar, gasto: lugar, avariado: lugar, [DESTRUIDO]: caido } })

/** Quantas letras cabem na placa do pórtico da base: é também o tamanho do nome dela. */
export const LETRAS_DO_PORTICO = 28
const NA_PLACA_DO_PORTICO: LugarDoLetreiro = { x: 0, y: 0.18, largura: 2.86, altura: 0.5, alto: 1.27, giro: 0 }
/** A tábua do portal do passeio, por dentro das lâmpadas. */
const NA_TABUA: LugarDoLetreiro = { x: 0, y: -0.04, largura: 3.5, altura: 0.6, alto: 0.93, giro: 0 }

/** O painel liso do letreiro déco (`texturas/meioTermo/moveis/dieselpunk/deco.ts`, `PAINEL`). */
const NO_PAINEL: LugarDoLetreiro = { x: 0, y: 0, largura: 3.7, altura: 0.56, alto: 0.4, giro: 0 }

/** A do portal de madeira é mais alta, e não tem lâmpada em volta: o nome toma a tábua toda. */
const NA_TABUA_DE_MADEIRA: LugarDoLetreiro = { x: 0, y: -0.01, largura: 3.68, altura: 0.8, alto: 0.93, giro: 0 }

/** O quadro escuro do placar (`QUADRO_DO_PLACAR`, no desenho). */
const NO_PLACAR: LugarDoLetreiro = { x: 0, y: 0, largura: 3.9, altura: 0.62, alto: 0.98, giro: 0 }

const LETREIROS: Readonly<Partial<Record<TipoMobilia, LetreiroDoTipo>>> = {
  placaDeRua: {
    rotulo: 'Nome da rua',
    estilo: 'pintada',
    letras: 32,
    deFabrica: '',
    lugares: {
      noPoste: { x: 0, y: -0.09, largura: 1.55, altura: 0.4, alto: 0.8, giro: 0 },
      naParede: { x: 0, y: 0, largura: 1.42, altura: 0.4, alto: 0.5, giro: 0 },
      // A quina dobrada e a ferrugem ficam de fora.
      torta: { x: -0.035, y: -0.084, largura: 1.28, altura: 0.31, alto: 0.8, giro: 0.14 },
    },
  },
  letreiroLuminoso: {
    rotulo: 'Texto do letreiro',
    estilo: 'caixa',
    letras: 32,
    deFabrica: '',
    lugares: {
      caixa: { x: 0, y: 0.014, largura: 1.74, altura: 0.32, alto: 0.6, giro: 0, estica: 'inteiro' },
      bandeira: { x: 0, y: 0.029, largura: 0.6, altura: 0.3, alto: 0.6, giro: 0 },
      // O pedaço de acrílico que ficou inteiro, à esquerda do buraco.
      quebrado: { x: -0.4, y: 0.01, largura: 0.96, altura: 0.32, alto: 0.6, giro: 0.02, estica: 'oeste' },
    },
  },
  // A plaqueta embaixo da tela. O radar é visto de frente e não sobe na 3/4: a letra fica na altura 0. O grande é o mesmo desenho, uma vez e meia.
  // As letras são poucas nos dois porque o lugar é pequeno: com mais, elas encolhem até não se lerem no zoom 100% (`letreiros.test.ts`).
  radarDeParede: {
    rotulo: 'Nome do radar',
    estilo: 'pintada',
    letras: 14,
    deFabrica: '',
    lugares: {
      medio: { x: 0, y: 0.602, largura: 1.54, altura: 0.23, alto: 0, giro: 0 },
      grande: { x: 0, y: 0.903, largura: 2.31, altura: 0.345, alto: 0, giro: 0 },
      quebrado: { x: 0, y: 0.602, largura: 1.54, altura: 0.23, alto: 0, giro: 0 },
    },
  },
  bancadaDeRadio: {
    rotulo: 'Texto do visor',
    estilo: 'visor',
    letras: 10,
    deFabrica: '',
    lugares: {
      ligada: { x: 0, y: -0.26, largura: 1.06, altura: 0.24, alto: 0.79, giro: 0 },
      desligada: { x: 0, y: -0.26, largura: 1.06, altura: 0.24, alto: 0.79, giro: 0 },
      deMetal: { x: 0, y: -0.26, largura: 1.06, altura: 0.24, alto: 0.79, giro: 0 },
    },
  },
  // O NOME NO CASCO de quem voa (30/12/2026): na beira de baixo do convés da proa ou no dorso do balão, na linha do comprimento.
  dirigivelDeGomos: nomeNoCasco({ x: -0.62, y: 0.86, largura: 3.6, altura: 0.5, alto: 1.2, giro: 0 }, { x: 3.37, y: -0.71, largura: 1.6, altura: 0.32, alto: 0.4, giro: 0.4 }),
  dirigivelPequeno: nomeNoCasco({ x: -0.6, y: 0.42, largura: 1.9, altura: 0.32, alto: 0.9, giro: 0 }, { x: 0.63, y: 1, largura: 0.85, altura: 0.34, alto: 0.3, giro: -0.13 }),
  dirigivelDeCarga: nomeNoCasco({ x: -1, y: 1.86, largura: 3.6, altura: 0.5, alto: 1.1, giro: 0 }, { x: -3.55, y: -0.3, largura: 1.5, altura: 0.36, alto: 0.2, giro: 0.2 }),
  dirigivelDeGuerra: nomeNoCasco({ x: -2.4, y: 0.86, largura: 3, altura: 0.5, alto: 1.2, giro: 0 }, { x: -4.88, y: 0.35, largura: 1.35, altura: 0.4, alto: 0.8, giro: 0.075 }),
  balaoDeCesto: nomeNoCasco({ x: 0.21, y: 1.02, largura: 2, altura: 0.36, alto: 1, giro: 0 }, { x: -0.45, y: 1.32, largura: 1, altura: 0.3, alto: 0.2, giro: -0.75 }),
  planadorAVapor: nomeNoCasco({ x: 0.5, y: 0.02, largura: 0.9, altura: 0.2, alto: 0.4, giro: 0 }, { x: 1.1, y: 0.13, largura: 0.65, altura: 0.2, alto: 0.2, giro: 0.15 }),
  // O nome da base na placa do pórtico (31/12/2026): é por ele que a base da Marinha escreve o nome no mapa.
  porticoDeEntrada: {
    rotulo: 'Nome da base',
    estilo: 'pintada',
    letras: LETRAS_DO_PORTICO,
    deFabrica: '',
    lugares: { comPlaca: NA_PLACA_DO_PORTICO, gasto: { ...NA_PLACA_DO_PORTICO, giro: 0.07 } },
  },
  // O nome do passeio na tábua do portal (30/12/2026): é por ele que o lugar pronto escreve o nome no mapa.
  portalDoPasseio: {
    rotulo: 'Nome do lugar',
    estilo: 'pintada',
    letras: 24,
    deFabrica: '',
    lugares: { comLuzes: NA_TABUA, comBandeiras: NA_TABUA, madeira: NA_TABUA_DE_MADEIRA },
  },
  // O placar do estádio (31/12/2026): o mestre escreve o que quiser, e a letra clara acende com as lâmpadas.
  placarDoEstadio: {
    rotulo: 'Texto do placar',
    estilo: 'visor',
    letras: 32,
    deFabrica: '',
    lugares: { eletrico: NO_PLACAR, madeira: NO_PLACAR, quebrado: NO_PLACAR },
  },
  // O nome na fachada dos lugares do dieselpunk (31/12/2026). No quebrado, o pedaço à esquerda do rombo.
  letreiroDeco: {
    rotulo: 'Texto do letreiro',
    estilo: 'pintada',
    letras: 24,
    deFabrica: '',
    naCorDaPeca: true,
    lugares: { aceso: NO_PAINEL, gasto: NO_PAINEL, apagado: { ...NO_PAINEL, x: -0.45, largura: 2.7 } },
  },
}

/** O letreiro do tipo, ou `undefined`: o de néon do Cassino é de imagem e tem o texto dele em `doMovelDeImagem/`. */
export function letreiroDoTipo(tipo: string | undefined): LetreiroDoTipo | undefined {
  return tipo !== undefined && Object.hasOwn(LETREIROS, tipo) ? LETREIROS[tipo as TipoMobilia] : undefined // as: a chave existe na tabela
}

/** Onde a letra cai na versão gravada (sem versão gravada vale a 1ª). */
export function lugarDoLetreiro(tipo: TipoMobilia | undefined, versao: string | undefined): LugarDoLetreiro | undefined {
  const emVigor = versaoEmVigor(tipo, versao)
  return emVigor === undefined ? undefined : letreiroDoTipo(tipo)?.lugares[emVigor]
}

/** O lugar da letra na peça esticada: `folgaX` e `folgaY` = quanto a pegada passou da de fábrica de cada lado, em casas. */
export function lugarEsticado(lugar: LugarDoLetreiro, folgaX: number, folgaY: number): LugarDoLetreiro {
  if (lugar.estica === undefined) return lugar
  const altura = lugar.altura + 2 * folgaY
  if (lugar.estica === 'inteiro') return { ...lugar, largura: lugar.largura + 2 * folgaX, altura }
  return { ...lugar, x: lugar.x - (folgaX / 2) * Math.cos(lugar.giro), y: lugar.y - (folgaX / 2) * Math.sin(lugar.giro), largura: lugar.largura + folgaX, altura }
}

/** A largura média de uma letra e a altura de uma linha, no tamanho da letra: bastam para escolher onde quebrar. */
const LARGURA_DA_LETRA = 0.56
const ALTURA_DA_LINHA = 1.15

/** O tamanho que a letra teria no retângulo de altura 1 e largura `proporcao`. */
export const tamanhoDaLetra = (linhas: readonly string[], proporcao: number): number =>
  Math.min(proporcao / (Math.max(...linhas.map((linha) => grafemas(linha).length)) * LARGURA_DA_LETRA), 1 / (linhas.length * ALTURA_DA_LINHA))

/** O texto em 1 ou 2 linhas: parte no espaço mais perto do meio, e só se a letra ficar maior do que em uma linha. */
export function quebrarEmLinhas(texto: string, proporcao: number): string {
  let [melhor, maisLonga] = [[texto], Infinity]
  for (let i = texto.indexOf(' '); i !== -1; i = texto.indexOf(' ', i + 1)) {
    const linhas = [texto.slice(0, i), texto.slice(i + 1)]
    const longa = Math.max(...linhas.map((linha) => linha.length))
    if (linhas.every((linha) => linha.trim() !== '') && longa < maisLonga) [melhor, maisLonga] = [linhas, longa]
  }
  return tamanhoDaLetra(melhor, proporcao) > tamanhoDaLetra([texto], proporcao) ? melhor.join('\n') : texto
}

/**
 * Onde um ponto do alto da peça (`[x, y, alto]`, em casas) cai no nó dela, que gira com o objeto. A 3/4 é pintada no quarto de volta
 * mais perto (`pintado`, em graus), com o alto para cima na TELA: no nó, o "para cima" é girado ao contrário. A letra e as lâmpadas
 * (`pixi/luzesQueAndam.ts`) usam a mesma conta; vista de cima, `alto` = 0.
 */
export function lugarNaPeca([x, y, alto]: readonly [number, number, number], escalaX: number, escalaY: number, pintado: number): { x: number; y: number } {
  const { sin, cos } = rotationTrig(pintado)
  const sobe = alto * Math.min(escalaX, escalaY)
  return { x: x * escalaX - sobe * sin, y: y * escalaY - sobe * cos }
}
