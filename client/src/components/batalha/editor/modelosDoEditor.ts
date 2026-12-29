import { GRUPOS_DOS_MODELOS_DA_ARMA, MODELOS_DA_ARMA, mecanicaDoModeloDaArma } from '../../../lib/batalha/mecanica/arma'
import type { MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import { GRUPOS_DOS_MODELOS, MODELOS_NOVOS, MODELOS_PRONTOS, mecanicaDoModelo, mecanicaDoModeloNoCartao, mecanicaDoModeloNovo } from '../../../lib/batalha/mecanica/modelos'
import { MODELOS_DA_QUEDA, mecanicaDoModeloDaQueda } from '../../../lib/batalha/mecanica/modelosDaQueda'
import type { FamiliaDaPeca } from '../../../lib/batalha/mecanica/pecas'
import { GRUPOS_DOS_MODELOS_DE_ITEM, MODELOS_DE_ITEM, mecanicaDoModeloDeItem, ondeDoModeloDeItem } from '../../../lib/batalha/mecanica/modelosDeItem'
import type { FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import type { ObjetoJson } from '../../../lib/batalha/requisitos/modelo'
import type { CartaoDaFicha } from '../../../lib/personagem'
import type { EfeitoDoItem } from '../../../types/map'
import type { DoQueNoEditor } from './gravarNoCartao'
import { CARTOES_DO_KIT_MAGNETICO, NOME_DA_CARGA, NOME_DO_KIT_MAGNETICO } from './kitMagnetico'

/**
 * "COMEÇAR DE UM MODELO" para cada coisa que o editor monta (ED7): os 22 da técnica, os 20 da arma
 * (ARMAS-FONTE-UNICA §5) e os 25 do item ("O que ele faz", SISTEMA.md §5.1), cada um nos grupos de
 * sempre. Quem aplica (com o aviso e o Ctrl+Z) é o editor.
 */
export interface ModeloNoEditor {
  id: string
  nome: string
  /** O que ele monta, numa frase (a dica do botão). */
  dica: string
  grupo: string
  /** A mecânica do modelo neste cartão: o da técnica aproveita o custo, a ação e o dano escritos; o da arma soma o que ela soma no Atacar. */
  montar: (ficha: FichaDaPrevia, cartao: CartaoDaFicha) => MecanicaV1
  /** A mecânica do modelo sozinho, para a linha curta da lista. */
  previa: (ficha: FichaDaPrevia) => MecanicaV1
  /** Só no item: onde o modelo vale (a granada, só na batalha). */
  onde?: EfeitoDoItem['onde']
  /** D15: o modelo novo mostra o ícone e a cor da peça que ele monta. */
  familia?: FamiliaDaPeca
  /** O desenho do modelo que não monta peça nenhuma mas está entre os novos; ausente = o da `familia`, ou nenhum. */
  desenho?: { icone: string; cor: string }
  /** O modelo traz também o requisito que tranca a técnica (o "Só abre quando"); ausente = os requisitos ficam. */
  requisitos?: readonly ObjetoJson[]
}

export interface ModelosDoEditor {
  grupos: readonly { grupo: string; nome: string }[]
  modelos: readonly ModeloNoEditor[]
}

/** Pedidos de 28/12 e 29/12/2026: os que ficam fechados até a hora deles, como Overload ou não, no alto da lista. */
const GRUPO_DA_QUEDA = 'queda'
/** D15: o grupo dos 10 modelos com as mecânicas novas, antes dos 22 de hoje. */
const GRUPO_DAS_NOVAS = 'novas'
/** Pedido de 28/11/2026: os cartões do kit magnético de exemplo (kitMagnetico.ts), depois das mecânicas novas. */
const GRUPO_DO_KIT_MAGNETICO = 'kitMagnetico'

/** O golpe que não erra, sem peça: o estouro do Overload, na cor do dano. */
const DESENHO_DO_OVERLOAD = { icone: 'overload', cor: 'var(--lb-peca-dano)' }
/** O golpe comum que abre por derrubados, sem peça: a mira, na mesma cor. */
const DESENHO_DO_GOLPE = { icone: 'marca', cor: 'var(--lb-peca-dano)' }

const DA_TECNICA: ModelosDoEditor = {
  grupos: [{ grupo: GRUPO_DA_QUEDA, nome: 'Só abre numa hora' }, { grupo: GRUPO_DAS_NOVAS, nome: 'Com as mecânicas novas' }, { grupo: GRUPO_DO_KIT_MAGNETICO, nome: NOME_DO_KIT_MAGNETICO }, ...GRUPOS_DOS_MODELOS],
  modelos: [
    ...MODELOS_DA_QUEDA.map((modelo) => ({
      ...modelo,
      ...(modelo.familia === undefined ? { desenho: modelo.id === 'depoisDeDerrubar' ? DESENHO_DO_OVERLOAD : DESENHO_DO_GOLPE } : {}),
      grupo: GRUPO_DA_QUEDA,
      montar: (ficha: FichaDaPrevia) => mecanicaDoModeloDaQueda(modelo.id, ficha.sistema),
      previa: (ficha: FichaDaPrevia) => mecanicaDoModeloDaQueda(modelo.id, ficha.sistema),
    })),
    // Os novos não leem o texto do cartão: os números são os do exemplo (o nome e a descrição ficam).
    ...MODELOS_NOVOS.map((modelo) => ({
      id: modelo.id,
      nome: modelo.nome,
      dica: modelo.dica,
      grupo: GRUPO_DAS_NOVAS,
      familia: modelo.familia,
      montar: (ficha: FichaDaPrevia) => mecanicaDoModeloNovo(modelo.id, ficha.sistema),
      previa: (ficha: FichaDaPrevia) => mecanicaDoModeloNovo(modelo.id, ficha.sistema),
    })),
    // O kit de exemplo: a mecânica de cada cartão, com só o nome da Carga Magnética (a ficha liga pelo nome; os requisitos ficam).
    ...CARTOES_DO_KIT_MAGNETICO.map((doKit) => ({
      id: `kit_${doKit.id}`,
      nome: doKit.nome,
      dica: doKit.dica,
      grupo: GRUPO_DO_KIT_MAGNETICO,
      familia: doKit.familia,
      montar: (ficha: FichaDaPrevia) => doKit.mecanica(ficha.sistema, { nome: NOME_DA_CARGA }),
      previa: (ficha: FichaDaPrevia) => doKit.mecanica(ficha.sistema, { nome: NOME_DA_CARGA }),
    })),
    ...MODELOS_PRONTOS.map((modelo) => ({
      ...modelo,
      montar: (ficha: FichaDaPrevia, cartao: CartaoDaFicha) => mecanicaDoModeloNoCartao(modelo.id, ficha, cartao),
      previa: (ficha: FichaDaPrevia) => mecanicaDoModelo(modelo.id, ficha.sistema),
    })),
  ],
}

const DA_ARMA: ModelosDoEditor = {
  grupos: GRUPOS_DOS_MODELOS_DA_ARMA,
  modelos: MODELOS_DA_ARMA.map((modelo) => ({
    ...modelo,
    montar: (ficha, cartao) => mecanicaDoModeloDaArma(modelo.id, ficha.sistema, cartao),
    previa: (ficha) => mecanicaDoModeloDaArma(modelo.id, ficha.sistema),
  })),
}

const DO_ITEM: ModelosDoEditor = {
  grupos: GRUPOS_DOS_MODELOS_DE_ITEM,
  modelos: MODELOS_DE_ITEM.map((modelo) => ({
    ...modelo,
    montar: (ficha) => mecanicaDoModeloDeItem(modelo.id, ficha.sistema),
    previa: (ficha) => mecanicaDoModeloDeItem(modelo.id, ficha.sistema),
    onde: ondeDoModeloDeItem(modelo.id),
  })),
}

export function modelosDoEditor(doQue: DoQueNoEditor): ModelosDoEditor {
  return doQue === 'arma' ? DA_ARMA : doQue === 'item' ? DO_ITEM : DA_TECNICA
}
