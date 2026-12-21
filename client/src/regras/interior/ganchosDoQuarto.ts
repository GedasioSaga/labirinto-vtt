import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDoQuarto } from './modelos'

/*
 * O QUARTO: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/quarto.md` (§4 as regras Q-1 a Q-15, §6 a densidade); quem os usa é
 * `arrumacaoQuarto.ts` e `grupoDoQuarto.ts`. Tudo é opção com valor (`OpcoesDoQuarto`, em `OpcoesDoArranjo.quarto`);
 * ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDoQuarto {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças de chão por 100 casas (o tapete conta; o que pende da parede e o closet embutido não), por
 * riqueza (§6, no catálogo): o piso 14 = Q28 (Alturiak, o quarto rico, ~12, o mais vazio) + a margem de 2; o teto 36 =
 * Q24 (a planta da USDA, o mais cheio fora o dormitório); o alvo, entre os dois: 24 no pobre (Q26, 22, e o catre com o
 * baú), 28 no médio (perto de Q24 e Q26) e 26 no rico (o rico tem peças maiores: a cama de dossel, o guarda-roupa).
 */
export const DENSIDADE_DO_QUARTO: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 14, alvo: 24, teto: 36 },
  medio: { piso: 14, alvo: 28, teto: 36 },
  rico: { piso: 14, alvo: 26, teto: 36 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DO_QUARTO: FaixaDoQuarto = { min: 10, max: 40, padrao: 0 }
/** Q-2 e Q-3: a passagem de um lado comprido da cama, em casas (fora a faixa do criado-mudo). */
export const LADO_LIVRE: FaixaDoQuarto = { min: 0.6, max: 1.5, padrao: 0.75 }
/** Q-4: a passagem no pé da cama (ou no pé do baú do pé), em casas. */
export const PE_LIVRE: FaixaDoQuarto = { min: 0.6, max: 2, padrao: 1 }
/** O berço no quarto de casal médio ou rico de `QUARTO_DO_BERCO` casas para cima: a chance, em %. */
export const CHANCE_DO_BERCO: FaixaDoQuarto = { min: 0, max: 100, padrao: 35 }
/** O quarto a partir disto (casas) é grande: o pobre põe 2 camas, o médio de solteiro põe as gêmeas, o casal o berço. */
export const QUARTO_GRANDE = 30

export interface OpcoesDoQuarto {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DO_QUARTO`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A passagem do lado da cama (`LADO_LIVRE`). */
  readonly ladoLivre?: number
  /** A passagem do pé da cama (`PE_LIVRE`). */
  readonly peLivre?: number
  /** A chance do berço no quarto de casal grande, em % (`CHANCE_DO_BERCO`). */
  readonly berco?: number
  /** As 2 camas do quarto pobre grande (Q28, Q29); ausente = ligado. */
  readonly duasCamas?: boolean
  /** O tapete sob a cama (Q-10); ausente = ligado. */
  readonly tapete?: boolean
  /**
   * Os objetos de imagem do catálogo (3ª volta, 20/12/2026, `lote2DoQuarto.ts`, as regras L-1 a L-16 de `quarto.md`);
   * ausente = ligado; `false` = o quarto de antes.
   */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDoQuarto = 'paredeLateral' | 'aoLadoDaCama' | 'cabeceira' | 'naFrenteDaCama' | 'paredePertoDaPorta' | 'cama' | 'debaixoDaCama' | 'dentroDaParede'

/** Uma peça que a arrumação do quarto QUER e o catálogo ainda não tem (quarto.md §5, QF1 a QF11). */
export interface GanchoDoQuarto {
  /** O código da §5. */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, lotes 1 e 2). */
  readonly id: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo. */
  readonly medida: readonly [number, number]
  readonly lugar: LugarDoGanchoDoQuarto
  /** As arrumações que a pedem. */
  readonly arrumacoes: readonly ArrumacaoDoQuarto[]
  readonly referencias: string
  /** Conta como peça de chão na régua e barra o passo; o closet (dentro da faixa da parede) e o penico, não. */
  readonly pegadaDoMovel: boolean
  /** A regra de encaixe que a arte entregou, quando há. */
  readonly encaixe?: string
}

/**
 * OS GANCHOS: o que cada arrumação quer e o catálogo não tinha. Os 16 objetos foram DESENHADOS no estúdio (lotes 1 e
 * 2) e entraram no catálogo em 20/12/2026 (`lib/mobilia/doMovelDeImagem/quarto.ts`). Desde a 3ª volta (20/12/2026),
 * 13 entram no arranjo pelas regras L-1 a L-12 de `quarto.md` ("Lote 1 e 2: onde cada objeto vai"), em
 * `lote2DoQuarto.ts`, e a linha de cada um aqui diz a arrumação e a medida DO CATÁLOGO (o cabide tem 0,3 de fundo, não
 * 0,15; a penteadeira, 0,85 com o banquinho, não 0,5). Ficam fora a cama-armário (L-13: pede a alcova de 3 lados) e os
 * 2 estrados (L-14, L-15: o catálogo não os tem em `ehMovelDoChao`, e o mapa os desenharia por cima da cama).
 */
export const GANCHOS_DO_QUARTO: readonly GanchoDoQuarto[] = [
  { codigo: 'QF1', id: 'comoda', objeto: 'Cômoda de gavetas', medida: [1, 0.5], lugar: 'paredeLateral', arrumacoes: ['casalComCriados'], referencias: 'Q15, Q24, Q26, Q28', pegadaDoMovel: true },
  { codigo: 'QF1', id: 'comodaComEspelho', objeto: 'Cômoda com espelho', medida: [1, 0.5], lugar: 'paredeLateral', arrumacoes: ['ferroPobre'], referencias: 'Q15', pegadaDoMovel: true },
  { codigo: 'QF2', id: 'penteadeiraComBanquinho', objeto: 'Penteadeira com banquinho', medida: [1.25, 0.85], lugar: 'paredeLateral', arrumacoes: ['casalComCriados'], referencias: 'Q18, Q20, Q9', pegadaDoMovel: true, encaixe: 'o banquinho na frente, dentro da pegada' },
  { codigo: 'QF3', id: 'penico', objeto: 'Penico de louça', medida: [0.3, 0.3], lugar: 'aoLadoDaCama', arrumacoes: ['dossel'], referencias: 'Q4', pegadaDoMovel: false, encaixe: 'sem pegadaDoMovel: a 0-0,5 do lado de descer (Q-13)' },
  { codigo: 'QF3', id: 'penicoDeFerro', objeto: 'Penico de ferro esmaltado', medida: [0.3, 0.3], lugar: 'aoLadoDaCama', arrumacoes: ['ferroPobre'], referencias: 'Q4', pegadaDoMovel: false, encaixe: 'sem pegadaDoMovel: a 0-0,5 do lado de descer (Q-13)' },
  { codigo: 'QF4', id: 'camaArmario', objeto: 'Cama-armário (bedstee)', medida: [2, 1.4], lugar: 'cama', arrumacoes: ['dossel'], referencias: 'Q5, Q10, Q4', pegadaDoMovel: true, encaixe: '3 lados na parede (Q-12), o berço na frente' },
  { codigo: 'QF5', id: 'bercoDeBalanco', objeto: 'Berço de balanço com capota', medida: [1, 0.55], lugar: 'naFrenteDaCama', arrumacoes: ['dossel'], referencias: 'Q8, Q5', pegadaDoMovel: true },
  { codigo: 'QF5', id: 'bercoDeVime', objeto: 'Cesto-berço de vime', medida: [1, 0.55], lugar: 'naFrenteDaCama', arrumacoes: ['dossel'], referencias: 'Q5', pegadaDoMovel: false, encaixe: 'sem pegadaDoMovel' },
  { codigo: 'QF6', id: 'cabideDeParede', objeto: 'Cabide de parede com roupa', medida: [1.5, 0.3], lugar: 'paredePertoDaPorta', arrumacoes: ['catreNoCanto', 'ferroPobre'], referencias: 'Q13, Q5, Q15, Q21', pegadaDoMovel: false, encaixe: 'de parede (Q-15): não conta na régua' },
  { codigo: 'QF7', id: 'closetEmbutido', objeto: 'Closet embutido', medida: [2, 0.6], lugar: 'dentroDaParede', arrumacoes: ['casalComCriados'], referencias: 'Q24, Q25, Q12', pegadaDoMovel: false, encaixe: 'encostado, com a frente livre: a parede do jogo (0,19 a 0,5) não o cabe DENTRO; conta na régua, como o guarda-roupa que ele troca (L-6)' },
  { codigo: 'QF8', id: 'estradoDeDossel', objeto: 'Estrado da cama de casal', medida: [2.6, 2.3], lugar: 'debaixoDaCama', arrumacoes: ['dossel'], referencias: 'Q3', pegadaDoMovel: true, encaixe: 'para a camaDeCasal: a cama centrada em x e encostada ao norte do estrado' },
  { codigo: 'QF8', id: 'estradoDeDosselGrande', objeto: 'Estrado da cama de dossel', medida: [2.8, 2.9], lugar: 'debaixoDaCama', arrumacoes: ['dossel'], referencias: 'Q3', pegadaDoMovel: true, encaixe: 'para a camaDeDossel: a cama centrada em x e encostada ao norte do estrado' },
  { codigo: 'QF9', id: 'esquentadorDeCama', objeto: 'Esquentador de cama', medida: [0.3, 0.8], lugar: 'paredePertoDaPorta', arrumacoes: ['dossel'], referencias: 'Q5', pegadaDoMovel: false, encaixe: 'de parede, junto da cama' },
  { codigo: 'QF10', id: 'mala', objeto: 'Mala de viagem', medida: [0.8, 0.5], lugar: 'paredeLateral', arrumacoes: ['ferroPobre'], referencias: 'Q21, Q15', pegadaDoMovel: true },
  { codigo: 'QF11', id: 'criadoMudoModerno', objeto: 'Criado-mudo moderno com abajur', medida: [0.6, 0.5], lugar: 'cabeceira', arrumacoes: ['casalComCriados'], referencias: 'Q20, Q24', pegadaDoMovel: true, encaixe: '2 PNG: o do abajur a leste da cama vai a leste' },
  { codigo: 'QF11', id: 'criadoMudoModernoEspelhado', objeto: 'Criado-mudo moderno (espelhado)', medida: [0.6, 0.5], lugar: 'cabeceira', arrumacoes: ['casalComCriados'], referencias: 'Q20, Q24', pegadaDoMovel: true, encaixe: 'o espelhado vai a oeste da cama' },
]
