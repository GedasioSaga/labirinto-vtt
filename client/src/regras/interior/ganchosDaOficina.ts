import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDaOficina } from './modelos'

/*
 * A OFICINA: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/oficina.md` (§4 as regras O-1 a O-21, §6 a densidade); quem os usa é
 * `arrumacaoOficina.ts` e `pecasDaOficina.ts`. Tudo é opção com valor (`OpcoesDaOficina`, em `OpcoesDoArranjo.oficina`);
 * ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDaOficina {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças que barram o passo por 100 casas (§6, no catálogo): o piso 9 = D2 (a oficina de bancas, o meio
 * livre para trabalhar e carregar); o teto 16 = D1 (o oleiro, potes em grupos nas paredes). O canto do fogo é denso (23
 * a 33 em F02 e F03), mas o resto da sala fica nas paredes: a régua é da sala inteira.
 */
export const DENSIDADE_DA_OFICINA: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 9, alvo: 11, teto: 16 },
  medio: { piso: 9, alvo: 12, teto: 16 },
  rico: { piso: 9, alvo: 14, teto: 16 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DA_OFICINA: FaixaDaOficina = { min: 9, max: 16, padrao: 0 }
/** O-1 e O-4: a boca da forja livre (o lugar do ferreiro) e a distância da beira da forja à da bigorna (1 a 1,5). */
// O teto é 1,4: a bigorna anda até 1,45 da forja (`pecasDaOficina.ts`); com a boca maior, ela caía dentro da boca
// guardada e o canto do fogo não saía (achado no smoke de 20/12/2026, com a boca em 1,5).
export const BOCA_DA_FORJA: FaixaDaOficina = { min: 1, max: 1.4, padrao: 1.02 }
/** O-5: o giro livre em volta da bigorna, nos 3 lados que não olham a forja. */
export const GIRO_DA_BIGORNA: FaixaDaOficina = { min: 1, max: 2, padrao: 1.02 }
/** O-7 e O-12: a frente livre da banca e da máquina (o lugar de quem trabalha). */
export const FRENTE_DA_BANCA: FaixaDaOficina = { min: 1, max: 2, padrao: 1.02 }
/** O-8: o corredor de cada lado comprido da banca do meio. */
export const LADO_DA_BANCA_DO_MEIO: FaixaDaOficina = { min: 1.5, max: 3, padrao: 1.52 }
/** O-20: a folga de cada lado comprido do carro. */
export const LADO_DO_CARRO: FaixaDaOficina = { min: 1, max: 2, padrao: 1.02 }

export interface OpcoesDaOficina {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DA_OFICINA`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A boca livre da forja e a distância até a bigorna (`BOCA_DA_FORJA`). */
  readonly boca?: number
  /** O giro livre da bigorna (`GIRO_DA_BIGORNA`). */
  readonly giro?: number
  /** A frente livre da banca e da máquina (`FRENTE_DA_BANCA`). */
  readonly frente?: number
  /** O corredor dos lados da banca do meio (`LADO_DA_BANCA_DO_MEIO`). */
  readonly ladoDaBanca?: number
  /** A folga dos lados do carro (`LADO_DO_CARRO`). */
  readonly ladoDoCarro?: number
  /** A água de têmpera junto da forja (O-6); ausente = ligada. */
  readonly agua?: boolean
  /** A banca solta no meio da sala grande (O-8); ausente = ligada. */
  readonly bancaDoMeio?: boolean
  /** O banquinho de quem trabalha na banca (B e C); ausente = ligado. */
  readonly assentos?: boolean
  /** Os objetos de imagem da oficina (3ª volta, `lote2DaOficina.ts`); ausente = ligados, `false` = a oficina de antes. */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDaOficina = 'parede' | 'forja' | 'banca' | 'canto' | 'meio' | 'teto' | 'patio'

/** Uma peça que a arrumação da oficina QUER e o catálogo ainda não tem (oficina.md §5, OF1 a OF16, e os lotes 1 e 2 do estúdio). */
export interface GanchoDaOficina {
  /** O código da §5 (ou a regra da §4, quando a §5 não o lista). */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, `oficina-lote1` e `oficina-lote2`). */
  readonly id: string
  readonly objeto: string
  /** A pegada no catálogo, em casas: largura x fundo (o `casas` do JSON do estúdio). */
  readonly medida: readonly [number, number]
  readonly lugar: LugarDoGanchoDaOficina
  /** As arrumações que a pedem (oficina.md §2 e §3); vazio = nenhuma de dentro (o curtume é de pátio, O-21). */
  readonly arrumacoes: readonly ArrumacaoDaOficina[]
  /** A regra da §4 que a põe. */
  readonly regra: string
}

/**
 * Os 21 objetos do estúdio (`~/jogos/texturas-labirinto/exportado/oficina-lote1` e `-lote2`, rascunhos que o dono ainda
 * não aprovou). NENHUM entra no mapa nem no catálogo: quando entrar, a arrumação o põe no lugar que já está aqui. A
 * pegada é a do JSON. Divergência anotada (20/12/2026): o JSON dos painéis de parede (a e a2) diz "a altura encurtada a
 * 0,62" e não traz `pecaDeParede`; o README do lote 1 diz 0,72 (a 3ª volta) e `pecaDeParede: true`. A pegada (2 x 0,3) é
 * a mesma nos dois.
 */
export const GANCHOS_DA_OFICINA: readonly GanchoDaOficina[] = [
  { codigo: 'OF1', id: 'painelDeFerreiro', objeto: 'Painel de ferraduras e tenazes (de parede)', medida: [2, 0.3], lugar: 'parede', arrumacoes: ['ferraria', 'mestre'], regra: 'O-10: de parede, acima da forja ou da banca; não pisa o chão' },
  { codigo: 'OF1', id: 'painelDeCarpinteiro', objeto: 'Painel de ferramentas do carpinteiro (de parede)', medida: [2, 0.3], lugar: 'parede', arrumacoes: ['banca', 'mestre'], regra: 'O-10: centrado acima da banca' },
  { codigo: 'OF2', id: 'morsaDePoste', objeto: 'Morsa de poste (de perna)', medida: [0.5, 0.5], lugar: 'forja', arrumacoes: ['ferraria', 'mestre'], regra: 'O-9: na quina da forja ou no pé da banca, a 0-0,5' },
  { codigo: 'OF3', id: 'tornoDeVolante', objeto: 'Torno de volante (de pedal)', medida: [2, 0.8], lugar: 'banca', arrumacoes: ['banca', 'mestre'], regra: 'O-12: costas a 0-0,5, ao lado ou na ponta da banca, frente livre 1' },
  { codigo: 'OF4', id: 'furadeiraDeColuna', objeto: 'Furadeira de coluna', medida: [0.8, 0.8], lugar: 'banca', arrumacoes: ['banca', 'mestre', 'garagem'], regra: 'O-12: de costas na parede, na ponta da banca' },
  { codigo: 'OF5', id: 'escaninhoDeBarras', objeto: 'Escaninho de barras', medida: [2, 0.6], lugar: 'parede', arrumacoes: ['mestre', 'ferraria'], regra: 'O-11: costas a 0 na parede' },
  { codigo: 'OF5', id: 'suporteDeBarrasDoTeto', objeto: 'Suporte de barras do teto', medida: [2, 0.5], lugar: 'teto', arrumacoes: ['mestre', 'ferraria'], regra: 'O-11: pende das vigas, sobre o salão' },
  { codigo: 'OF6', id: 'bancaDeCarpinteiro', objeto: 'Banca de carpinteiro comprida (A)', medida: [3, 1], lugar: 'banca', arrumacoes: ['banca'], regra: 'O-7: costas a 0, sob a janela; a do meio, solta (O-8)' },
  { codigo: 'OF6', id: 'bancaDeCarpinteiroB', objeto: 'Banca de carpinteiro comprida (B)', medida: [3, 1], lugar: 'banca', arrumacoes: ['banca'], regra: 'O-7: a 2ª banca, sem repetir o carimbo' },
  { codigo: 'OF7', id: 'tabuasEncostadas', objeto: 'Tábuas encostadas na parede', medida: [2, 0.4], lugar: 'parede', arrumacoes: ['banca'], regra: 'O-11: costas a 0' },
  { codigo: 'OF8', id: 'rodaDeOleiro', objeto: 'Roda de oleiro de chute com o banco', medida: [1, 1], lugar: 'parede', arrumacoes: ['mestre'], regra: 'O-18: de costas na parede, o banco para dentro' },
  { codigo: 'OF9', id: 'fornoDeOleiro', objeto: 'Forno de oleiro', medida: [1, 2], lugar: 'forja', arrumacoes: ['mestre'], regra: 'O-18: de costas na parede de fora, a boca para a oficina' },
  { codigo: 'OF10', id: 'fornalhaDeAlquimista', objeto: 'Fornalha de alquimista com alambique', medida: [1.5, 1], lugar: 'forja', arrumacoes: ['mestre'], regra: 'O-19: de costas a 0, a prateleira de frascos acima, os vasos a até 1,5' },
  { codigo: 'OF11', id: 'eixoDeTransmissao', objeto: 'Eixo de transmissão (módulo de 4)', medida: [4, 0.3], lugar: 'parede', arrumacoes: ['banca'], regra: 'preso à parede comprida, acima das máquinas (F10)' },
  { codigo: 'OF12', id: 'carrinhoDeFerramentas', objeto: 'Carrinho de ferramentas', medida: [1, 0.6], lugar: 'meio', arrumacoes: ['garagem'], regra: 'O-20: solto, junto do carro ou da banca' },
  { codigo: 'OF13', id: 'guinchoDeMotor', objeto: 'Guincho de motor (girafa)', medida: [2, 1], lugar: 'meio', arrumacoes: ['garagem'], regra: 'O-20: solto, perto da banca' },
  { codigo: 'OF14', id: 'pilhaDePneus', objeto: 'Pilha de pneus', medida: [1, 1], lugar: 'canto', arrumacoes: ['garagem'], regra: 'no canto ou junto da parede' },
  { codigo: 'OF14', id: 'estanteDePneus', objeto: 'Estante de pneus', medida: [2, 0.6], lugar: 'parede', arrumacoes: ['garagem'], regra: 'de costas na parede (G3)' },
  { codigo: 'OF15', id: 'cavaleteDeRasparCouro', objeto: 'Cavalete de raspar couro', medida: [2, 0.7], lugar: 'patio', arrumacoes: [], regra: 'O-21: de pátio ou alpendre, fora da oficina' },
  { codigo: 'OF16', id: 'suporteDeTenazes', objeto: 'Suporte de tenazes', medida: [0.5, 0.3], lugar: 'forja', arrumacoes: ['ferraria', 'mestre'], regra: 'encostado na lateral ou na frente da forja (F03)' },
  { codigo: 'O-17', id: 'tearGrande', objeto: 'Tear grande de 4 colunas', medida: [3, 3], lugar: 'parede', arrumacoes: ['banca'], regra: 'O-17: a 0-0,5 da parede da janela, a roda de fiar colada; o de hoje (1,4 x 1,6) é pequeno' },
]
