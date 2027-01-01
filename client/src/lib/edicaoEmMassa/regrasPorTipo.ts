/**
 * O QUE CADA TIPO ACEITA NA EDIÇÃO EM MASSA (22/12/2026, item 26): a cor, o tamanho, o cadeado e a camada que o segura.
 * Uma linha por tipo, exaustiva pelo compilador; cada mudança grava como a ficha daquele tipo grava, nos mesmos limites.
 * Nada mudou: o MESMO item (a store não empilha passo vazio no Ctrl+Z).
 */
import { tamanhoNaturalDoTipo } from '../../carimbos/catalogo'
import { bitolaValida } from '../../regras/ferrovia/tabelas'
import { limitarRaioDaPoca } from '../../regras/pocas'
import type { BrilhoDoAbismo, CamadaId, Drawing, Light, MapData, Pin, Prop, Region, Stair, Token, Wall } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { CAMADA_DO_ABISMO } from '../abismo'
import { LARGURA_DO_RIO, larguraDoRio } from '../agua/dados'
import { faixaDoTamanhoDoCarimbo } from '../alcasDoCarimbo'
import { camadaTravada, camadaTravadaDoItem } from '../camadas/trava'
import { comMudancaDoCarimbo } from '../carimbos'
import { isLocked } from '../itemTransform'
import { comAparenciaDoMovel, mesmaAparenciaDoMovel, normalizarCorDoMovel } from '../mobilia'
import { aceitaPintura, camposDaPintura, type PinturaDoObjeto } from '../mobilia/pinturaDoObjeto'
import { PIN_ESCALA_MAX, PIN_ESCALA_MIN, corDoPinoParaGravar, escalaDoPino, escalaDoPinoParaGravar, normalizarCorDoPino } from '../pins'
import { unidadeDoRelevo } from '../relevo'
import type { EntidadePorTipo } from '../tiposDoEditor'
import { aguaPresaNoLugar, CAMADA_DA_AGUA, CAMADA_DO_BARRANCO } from '../terrenoNaSelecao'
import { selectedTokenColor } from '../tokenColor'
import { TOKEN_SIZE_MIN_SQUARES, tetoDoTamanho, tokenSizeInSquares } from '../tokenSize'
import { CAMADA_DOS_TRILHOS } from '../trilhosNaSelecao'
import { CAMADA_DO_QUE_ESTA_NO_CHAO } from '../noChaoDaSelecao'
import { abismoNoTamanho, aguaNoTamanho, riscoNoTamanho, zonaNoTamanho } from './formaNoTamanho'
import { movelAceitaCor } from './materialDoMovel'

export interface RegraDaCor<T> {
  readonly aceita: (item: T) => boolean
  /** A cor gravada em `#rrggbb`; `null` = a de fábrica. */
  readonly agora: (item: T) => string | null
  /** O tipo tem cor de fábrica: `null` tira a cor escolhida. Sem isto, `null` não muda nada. */
  readonly temFabrica: boolean
  readonly com: (item: T, cor: string | null) => T
}

export interface RegraDoTipo<T> {
  readonly cor?: RegraDaCor<T>
  /** As duas tintas de quem tem cor à escolha; quem não tem volta o MESMO item. */
  readonly pintura?: (item: T, pintura: PinturaDoObjeto) => T
  /** O brilho no fundo, que é a cor do abismo; `null` = sem brilho. */
  readonly brilho?: (item: T, brilho: BrilhoDoAbismo | null) => T
  readonly tamanho?: {
    readonly aceita: (item: T) => boolean
    /** O tamanho deste item é só a largura dele: o rio e o trilho, que mantêm o traçado. */
    readonly ehLargura?: (item: T) => boolean
    readonly com: (item: T, fator: number, map: MapData) => T
  }
  /** Ausente = o tipo não tem cadeado (a zona, a água, o barranco, o abismo e o trilho). */
  readonly cadeado?: { readonly travado: (item: T) => boolean; readonly com: (item: T, travado: boolean) => T }
  /** A camada travada que segura o item, ou `null`. */
  readonly camadaQueSegura: (map: MapData, item: T) => CamadaId | null
}

/** O menor lado do objeto, em px de mundo: o mesmo da alça de canto (`resizePropCornerLive`). */
const LADO_MIN_DO_OBJETO = 1
/** O tamanho da letra do texto, em px: a faixa do controle da ficha (`TextLabelControls`). */
const LETRA_MIN = 8
const LETRA_MAX = 48

const sempre = (): boolean => true
const duasCasas = (valor: number): number => Math.round(valor * 100) / 100

/**
 * O valor vezes o fator, dentro da faixa. Quem JÁ está fora dela (o carimbo do spray, o mapa de antes) nunca anda ao
 * contrário do pedido: aumentar não encolhe o que passou do teto.
 */
function escalado(valor: number, fator: number, min: number, max: number): number {
  const novo = duasCasas(valor * fator)
  return fator < 1 ? Math.max(novo, Math.min(valor, min)) : Math.min(novo, Math.max(valor, max))
}

/** O cadeado gravado em `locked`, como nas fichas de todos os tipos. */
function cadeadoComum<T extends { locked?: boolean }>() {
  return {
    travado: (item: T): boolean => isLocked(item),
    com: (item: T, travado: boolean): T => (isLocked(item) === travado ? item : { ...item, locked: travado }),
  }
}

/** A cor obrigatória de um campo (luz, desenho): não há de fábrica para voltar. */
function corDoCampo<T extends { color: string }>(): RegraDaCor<T> {
  return {
    aceita: sempre,
    agora: (item) => item.color.toLowerCase(),
    temFabrica: false,
    com: (item, cor) => (cor === null || cor === item.color ? item : { ...item, color: cor }),
  }
}

export const REGRAS_POR_TIPO: { readonly [K in SelectionKind]: RegraDoTipo<EntidadePorTipo[K]> } = {
  prop: {
    cor: {
      aceita: movelAceitaCor,
      agora: (prop) => normalizarCorDoMovel(prop.mobiliaCor) ?? null,
      temFabrica: true,
      com: (prop, cor) => {
        const pintado = comAparenciaDoMovel(prop, { cor })
        return mesmaAparenciaDoMovel(prop, pintado) ? prop : pintado
      },
    },
    pintura: (prop, pintura) => {
      if (!aceitaPintura(prop.mobilia, prop.mobiliaVersao)) return prop
      const pintado = comAparenciaDoMovel(prop, camposDaPintura(pintura, prop.mobilia))
      return mesmaAparenciaDoMovel(prop, pintado) ? prop : pintado
    },
    tamanho: {
      aceita: sempre,
      com: (prop, fator) => {
        // Os dois lados pelo MESMO fator: parar um deles no mínimo deformaria o móvel.
        const seguro = fator < 1 ? Math.max(fator, Math.min(1, LADO_MIN_DO_OBJETO / Math.min(prop.width, prop.height))) : fator
        const width = duasCasas(prop.width * seguro)
        const height = duasCasas(prop.height * seguro)
        return width === prop.width && height === prop.height ? prop : { ...prop, width, height }
      },
    },
    cadeado: cadeadoComum<Prop>(),
    camadaQueSegura: (map, prop) => camadaTravadaDoItem(map, 'objeto', prop),
  },
  token: {
    cor: {
      aceita: sempre,
      agora: selectedTokenColor,
      temFabrica: true,
      com: (token, cor) => ((token.color ?? null) === cor ? token : { ...token, color: cor }),
    },
    tamanho: {
      aceita: sempre,
      com: (token, fator) => {
        const agora = tokenSizeInSquares(token)
        const size = escalado(agora, fator, TOKEN_SIZE_MIN_SQUARES, tetoDoTamanho(token))
        return size === agora ? token : { ...token, size }
      },
    },
    cadeado: cadeadoComum<Token>(),
    camadaQueSegura: (map, token) => camadaTravadaDoItem(map, 'ficha', token),
  },
  carimbo: {
    tamanho: {
      aceita: sempre,
      com: (carimbo, fator, map) => {
        const { min, max } = faixaDoTamanhoDoCarimbo(tamanhoNaturalDoTipo(carimbo.tipo, unidadeDoRelevo(map), map.grid), carimbo.tamanho)
        return comMudancaDoCarimbo(carimbo, { tamanho: escalado(carimbo.tamanho, fator, min, max) })
      },
    },
    cadeado: { travado: isLocked, com: (carimbo, travado) => comMudancaDoCarimbo(carimbo, { locked: travado }) },
    camadaQueSegura: (map, carimbo) => camadaTravadaDoItem(map, 'carimbo', carimbo),
  },
  light: {
    cor: corDoCampo<Light>(),
    tamanho: {
      aceita: sempre,
      com: (luz, fator, map) => {
        const radius = escalado(luz.radius, fator, map.grid / 2, Infinity)
        return radius === luz.radius ? luz : { ...luz, radius }
      },
    },
    cadeado: cadeadoComum<Light>(),
    camadaQueSegura: (map, luz) => camadaTravadaDoItem(map, 'luz', luz),
  },
  pin: {
    cor: {
      aceita: sempre,
      agora: (pino) => normalizarCorDoPino(pino.cor) ?? null,
      temFabrica: true,
      com: (pino, pedida) => {
        const cor = corDoPinoParaGravar(pedida)
        if (cor === normalizarCorDoPino(pino.cor)) return pino
        const { cor: _antes, ...resto } = pino
        return cor === undefined ? resto : { ...resto, cor }
      },
    },
    tamanho: {
      aceita: sempre,
      com: (pino, fator) => {
        const agora = escalaDoPino(pino)
        const depois = escalado(agora, fator, PIN_ESCALA_MIN, PIN_ESCALA_MAX)
        if (depois === agora) return pino
        const escala = escalaDoPinoParaGravar(depois)
        const { escala: _antes, ...resto } = pino
        return escala === undefined ? resto : { ...resto, escala }
      },
    },
    cadeado: cadeadoComum<Pin>(),
    camadaQueSegura: (map, pino) => camadaTravadaDoItem(map, 'pino', pino),
  },
  drawing: {
    cor: corDoCampo<Drawing>(),
    tamanho: {
      // Só o texto tem um tamanho que é um número só; a forma se estica pelas alças.
      aceita: (desenho) => desenho.kind === 'text',
      com: (desenho, fator) => {
        if (desenho.kind !== 'text') return desenho
        const fontSize = Math.round(escalado(desenho.fontSize, fator, LETRA_MIN, LETRA_MAX))
        return fontSize === desenho.fontSize ? desenho : { ...desenho, fontSize }
      },
    },
    cadeado: cadeadoComum<Drawing>(),
    camadaQueSegura: (map, desenho) => camadaTravadaDoItem(map, 'desenho', desenho),
  },
  wall: {
    cor: {
      aceita: sempre,
      agora: (parede) => parede.color?.toLowerCase() ?? null,
      temFabrica: true,
      com: (parede, cor) => {
        if ((parede.color ?? null) === cor) return parede
        const { color: _antes, ...resto } = parede
        return cor === null ? resto : { ...resto, color: cor }
      },
    },
    cadeado: cadeadoComum<Wall>(),
    camadaQueSegura: (map, parede) => camadaTravadaDoItem(map, 'parede', parede),
  },
  region: {
    cor: {
      aceita: sempre,
      agora: (sala) => sala.fillColor.toLowerCase(),
      temFabrica: false,
      com: (sala, cor) => (cor === null || cor === sala.fillColor ? sala : { ...sala, fillColor: cor }),
    },
    cadeado: cadeadoComum<Region>(),
    camadaQueSegura: (map, sala) => camadaTravadaDoItem(map, 'regiao', sala),
  },
  floor: {
    cor: {
      // O buraco não tem cor, e a peça com terreno sai pela textura dele.
      aceita: (peca) => peca.op === 'add' && peca.material === undefined,
      agora: (peca) => peca.fillColor?.toLowerCase() ?? null,
      temFabrica: true,
      com: (peca, cor) => {
        if ((peca.fillColor ?? null) === cor) return peca
        const { fillColor: _antes, ...resto } = peca
        return cor === null ? resto : { ...resto, fillColor: cor }
      },
    },
    cadeado: {
      travado: isLocked,
      com: (peca, travado) => {
        if (isLocked(peca) === travado) return peca
        const { locked: _antes, ...resto } = peca
        return travado ? { ...resto, locked: true } : resto
      },
    },
    camadaQueSegura: (map, peca) => camadaTravadaDoItem(map, 'peca', peca),
  },
  stair: { cadeado: cadeadoComum<Stair>(), camadaQueSegura: (map, escada) => camadaTravadaDoItem(map, 'escada', escada) },
  zone: { tamanho: { aceita: sempre, com: (zona, fator, map) => zonaNoTamanho(zona, fator, map.grid) }, camadaQueSegura: () => null },
  agua: {
    cor: {
      aceita: sempre,
      agora: (agua) => agua.cor.toLowerCase(),
      temFabrica: false,
      com: (agua, cor) => {
        if (cor === null || cor === agua.cor) return agua
        const { corPronta: _antes, ...resto } = agua
        return { ...resto, cor }
      },
    },
    tamanho: {
      // A da sala que inunda tem o desenho da sala.
      aceita: (agua) => agua.enchente === undefined,
      ehLargura: (agua) => agua.tipo === 'rio',
      com: (agua, fator, map) => {
        if (aguaPresaNoLugar(map, agua.id)) return agua
        if (agua.tipo !== 'rio') return aguaNoTamanho(agua, fator, map.grid)
        const largura = escalado(larguraDoRio(agua), fator, LARGURA_DO_RIO.min, Math.max(LARGURA_DO_RIO.max, larguraDoRio(agua)))
        return largura === larguraDoRio(agua) ? agua : { ...agua, largura }
      },
    },
    camadaQueSegura: (map) => camadaTravada(map, CAMADA_DA_AGUA),
  },
  barranco: { tamanho: { aceita: sempre, com: (risco, fator, map) => riscoNoTamanho(risco, fator, map.grid) }, camadaQueSegura: (map) => camadaTravada(map, CAMADA_DO_BARRANCO) },
  abismo: {
    brilho: (abismo, brilho) => {
      if ((abismo.brilho ?? null) === brilho) return abismo
      const { brilho: _antes, ...resto } = abismo
      return brilho === null ? resto : { ...resto, brilho }
    },
    tamanho: { aceita: sempre, com: (abismo, fator, map) => abismoNoTamanho(abismo, fator, map.grid) },
    camadaQueSegura: (map) => camadaTravada(map, CAMADA_DO_ABISMO),
  },
  trilho: {
    tamanho: {
      aceita: sempre,
      ehLargura: sempre,
      com: (trilho, fator) => {
        const bitola = bitolaValida(trilho.bitola * fator)
        return bitola === trilho.bitola ? trilho : { ...trilho, bitola }
      },
    },
    camadaQueSegura: (map) => camadaTravada(map, CAMADA_DOS_TRILHOS),
  },
  poca: {
    cor: {
      aceita: sempre,
      agora: (poca) => poca.cor?.toLowerCase() ?? null,
      temFabrica: true,
      com: (poca, cor) => {
        if ((poca.cor ?? null) === cor) return poca
        const { cor: _antes, ...resto } = poca
        return cor === null ? resto : { ...resto, cor }
      },
    },
    tamanho: {
      aceita: sempre,
      com: (poca, fator) => {
        const raio = limitarRaioDaPoca(poca.raio * fator)
        return raio === poca.raio ? poca : { ...poca, raio }
      },
    },
    camadaQueSegura: (map) => camadaTravada(map, CAMADA_DO_QUE_ESTA_NO_CHAO),
  },
  plataforma: { camadaQueSegura: (map) => camadaTravada(map, CAMADA_DO_QUE_ESTA_NO_CHAO) },
  gente: { camadaQueSegura: (map) => camadaTravada(map, CAMADA_DO_QUE_ESTA_NO_CHAO) },
}
