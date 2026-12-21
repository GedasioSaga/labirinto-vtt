import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDaLoja } from './modelos'

/*
 * A LOJA: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/loja.md` (§4 as regras L-1 a L-16, §6 a densidade); quem os usa é `arrumacaoLoja.ts` e
 * `pecasDaLoja.ts`. Tudo é opção com valor (`OpcoesDaLoja`, em `OpcoesDoArranjo.loja`); ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDaLoja {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças que barram o passo por 100 casas (§6, no catálogo): o piso 10 = D4 (a rica de balcão de parede
 * a parede, a mais vazia); o teto 25 = D3 (a de ilha, 23) com a gôndola de 2 faces, que são 2 módulos; o alvo entre os
 * dois, perto de H1 (20) e D1 (17). A loja é mais vazia no chão que a cozinha: a mercadoria mora na parede e no teto.
 */
export const DENSIDADE_DA_LOJA: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 10, alvo: 15, teto: 25 },
  medio: { piso: 10, alvo: 18, teto: 25 },
  rico: { piso: 10, alvo: 21, teto: 25 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DA_LOJA: FaixaDaLoja = { min: 10, max: 25, padrao: 0 }
/** L-4: a passagem do cliente na frente do balcão, em casas (1,5; o comum é de 2 a 4). */
export const PASSAGEM_DO_CLIENTE: FaixaDaLoja = { min: 1.2, max: 4, padrao: 1.52 }
/** L-2: o mínimo da faixa do dono reservado logo atrás do balcão (a faixa toda é a casa entre a prateleira e o balcão). */
export const FAIXA_DO_DONO: FaixaDaLoja = { min: 0.6, max: 1, padrao: 0.78 }
/** L-5: o corredor da gôndola (1,5; o mínimo 1,2). */
export const CORREDOR_DA_GONDOLA: FaixaDaLoja = { min: 1.2, max: 2.5, padrao: 1.22 }
/** L-8: o cofre a esta distância da porta, ou mais. */
export const COFRE_DA_PORTA = 3.05

export interface OpcoesDaLoja {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DA_LOJA`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A passagem do cliente na frente do balcão (`PASSAGEM_DO_CLIENTE`). */
  readonly passagem?: number
  /** O mínimo da faixa do dono atrás do balcão (`FAIXA_DO_DONO`). */
  readonly faixaDoDono?: number
  /** O corredor da gôndola (`CORREDOR_DA_GONDOLA`). */
  readonly corredor?: number
  /** As prateleiras na parede atrás do balcão (L-3); ausente = ligado. */
  readonly prateleiraAtras?: boolean
  /** O cofre do lado do dono na loja rica (L-8); ausente = ligado. */
  readonly cofre?: boolean
  /** A loja de janela (A) na loja pequena medieval pobre; ausente = ligada. Desligada = o armazém (B). */
  readonly janela?: boolean
  /**
   * Os objetos de imagem da loja (3ª volta, 21/12/2026, `lote2DaLoja.ts`; as regras L-1 a L-19 do `loja.md`, "Lote 1 e
   * 2"); ausente = ligados. Desligados = a loja de antes, byte a byte (nada do lote gasta a sorte).
   */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDaLoja = 'balcao' | 'sobreOBalcao' | 'pontaDoBalcao' | 'atrasDoBalcao' | 'paredeDoFundo' | 'fileira' | 'pontaDaFileira' | 'fachada' | 'teto' | 'parede'

/** Uma peça que a arrumação da loja QUER e o catálogo ainda não tem (loja.md §5, LF1 a LF17, e os lotes 1 e 2 do estúdio). */
export interface GanchoDaLoja {
  /** O código da §5. */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, `loja-lote1` e `loja-lote2`). */
  readonly id: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo (o `casas` do JSON do estúdio). */
  readonly medida: readonly [number, number]
  readonly lugar: LugarDoGanchoDaLoja
  /** O lado que encosta (o norte do desenho de costas na parede, ou nada: solta). */
  readonly encosta: 'norte' | 'nenhum'
  /** Quem emenda com ela na mesma linha (o módulo seguinte, as pontas). */
  readonly emenda?: readonly string[]
  /** As arrumações que a pedem. */
  readonly arrumacoes: readonly ArrumacaoDaLoja[]
  /** A peça do catálogo de hoje que faz o papel dela (≈), quando há. */
  readonly noLugarDe?: string
  readonly referencias: string
  /** Conta como peça de chão na régua e barra o passo; a de cima do balcão e a do teto, não. */
  readonly deChao: boolean
  /** Já desenhada no estúdio (lote 1 ou 2), sem o OK do dono. */
  readonly desenhado: boolean
  readonly encaixe: string
}

/**
 * OS GANCHOS: o que cada arrumação quer e o catálogo de hoje não tem. 26 estão DESENHADOS no estúdio
 * (`~/jogos/texturas-labirinto/exportado/loja-lote1` e `-lote2`), sem o OK do dono; o mostruário em degraus (LF7)
 * nem isso. Nenhum entra no arranjo. Quando entrarem, o lugar já existe na regra: o balcão-vitrine e as pontas na linha
 * do `balcao` (`linhaDoBalcao`), a registradora, a balança de mostrador e o fatiador em cima dele (falta peça sobre
 * peça), a gôndola e a ponta no lugar do par de `prateleiraDeDeposito` (`gondolas`), a vitrine refrigerada e a geladeira
 * de vidro na fila da parede do fundo, o gaveteiro e o armário-vitrine na parede atrás do balcão.
 */
export const GANCHOS_DA_LOJA: readonly GanchoDaLoja[] = [
  { codigo: 'LF1', id: 'balcaoVitrine', objeto: 'Balcão-vitrine de vidro (módulo)', medida: [2, 0.6], lugar: 'balcao', encosta: 'nenhum', emenda: ['balcaoVitrine', 'balcaoVitrineB', 'pontaDeBalcaoVitrineOeste', 'pontaDeBalcaoVitrineLeste'], arrumacoes: ['armazem', 'rica'], noLugarDe: 'balcao', referencias: 'L23, L25, L28, L29, L33, L42, I1', deChao: true, desenhado: true, encaixe: 'paralelo à parede de trás, a faixa do dono atrás (L-1, L-2); os módulos emendam a oeste e a leste' },
  { codigo: 'LF1', id: 'balcaoVitrineB', objeto: 'Balcão-vitrine de vidro, versão B', medida: [2, 0.6], lugar: 'balcao', encosta: 'nenhum', emenda: ['balcaoVitrine'], arrumacoes: ['armazem', 'rica'], noLugarDe: 'balcao', referencias: 'L23, L42', deChao: true, desenhado: true, encaixe: 'o mesmo do balcão-vitrine, alternado na linha' },
  { codigo: 'LF1', id: 'pontaDeBalcaoVitrineOeste', objeto: 'Ponta do balcão-vitrine (oeste)', medida: [0.25, 0.6], lugar: 'balcao', encosta: 'nenhum', emenda: ['balcaoVitrine'], arrumacoes: ['armazem', 'rica'], referencias: 'L23, L28', deChao: true, desenhado: true, encaixe: 'colada na ponta oeste da linha; não conta como módulo' },
  { codigo: 'LF1', id: 'pontaDeBalcaoVitrineLeste', objeto: 'Ponta do balcão-vitrine (leste)', medida: [0.25, 0.6], lugar: 'balcao', encosta: 'nenhum', emenda: ['balcaoVitrine'], arrumacoes: ['armazem', 'rica'], referencias: 'L23, L28', deChao: true, desenhado: true, encaixe: 'colada na ponta leste da linha; não conta como módulo' },
  { codigo: 'LF2', id: 'caixaRegistradora', objeto: 'Caixa registradora de latão (c. 1900-1925)', medida: [0.5, 0.5], lugar: 'sobreOBalcao', encosta: 'nenhum', arrumacoes: ['armazem', 'rica', 'autosservico'], referencias: 'L40, I3, I4', deChao: false, desenhado: true, encaixe: 'em cima do balcão, a até 1 casa da ponta do lado da porta (L-7)' },
  { codigo: 'LF2', id: 'caixaRegistradoraModerna', objeto: 'Caixa moderna (gaveta, tela, leitor)', medida: [0.5, 0.5], lugar: 'sobreOBalcao', encosta: 'nenhum', arrumacoes: ['autosservico'], referencias: 'L31', deChao: false, desenhado: true, encaixe: 'em cima do caixa, na ponta do lado da porta (L-7)' },
  { codigo: 'LF3', id: 'gondola', objeto: 'Gôndola de 2 faces (módulo)', medida: [2, 1], lugar: 'fileira', encosta: 'nenhum', emenda: ['gondola', 'gondolaB', 'pontaDeGondola'], arrumacoes: ['autosservico'], noLugarDe: 'prateleiraDeDeposito', referencias: 'L27, L30, L31', deChao: true, desenhado: true, encaixe: 'solta, em fileira paralela, corredor de 1,5 (mínimo 1,2) e 2 casas da frente do balcão (L-5)' },
  { codigo: 'LF3', id: 'gondolaB', objeto: 'Gôndola de 2 faces, versão B', medida: [2, 1], lugar: 'fileira', encosta: 'nenhum', emenda: ['gondola'], arrumacoes: ['autosservico'], noLugarDe: 'prateleiraDeDeposito', referencias: 'L27', deChao: true, desenhado: true, encaixe: 'a mesma da gôndola, alternada na fileira' },
  { codigo: 'LF3', id: 'pontaDeGondola', objeto: 'Ponta de gôndola (a pirâmide e o cartaz de oferta)', medida: [1, 0.5], lugar: 'pontaDaFileira', encosta: 'nenhum', emenda: ['gondola'], arrumacoes: ['autosservico'], referencias: 'L27, L30', deChao: true, desenhado: true, encaixe: 'colada na ponta da fileira, virada para o corredor de fora' },
  { codigo: 'LF4', id: 'vitrineRefrigerada', objeto: 'Vitrine refrigerada aberta de parede (módulo)', medida: [2, 0.8], lugar: 'paredeDoFundo', encosta: 'norte', emenda: ['vitrineRefrigerada', 'vitrineRefrigeradaB', 'pontaDeVitrineRefrigeradaOeste', 'pontaDeVitrineRefrigeradaLeste'], arrumacoes: ['autosservico'], noLugarDe: 'geladeira', referencias: 'L30, L27', deChao: true, desenhado: true, encaixe: 'costas a 0 na parede do fundo, os módulos emendados' },
  { codigo: 'LF4', id: 'vitrineRefrigeradaB', objeto: 'Vitrine refrigerada, versão B', medida: [2, 0.8], lugar: 'paredeDoFundo', encosta: 'norte', emenda: ['vitrineRefrigerada'], arrumacoes: ['autosservico'], noLugarDe: 'geladeira', referencias: 'L30', deChao: true, desenhado: true, encaixe: 'a mesma, alternada na fila' },
  { codigo: 'LF4', id: 'pontaDeVitrineRefrigeradaOeste', objeto: 'Ponta da vitrine refrigerada (oeste)', medida: [0.2, 0.8], lugar: 'paredeDoFundo', encosta: 'norte', emenda: ['vitrineRefrigerada'], arrumacoes: ['autosservico'], referencias: 'L30', deChao: true, desenhado: true, encaixe: 'colada na ponta oeste da fila' },
  { codigo: 'LF4', id: 'pontaDeVitrineRefrigeradaLeste', objeto: 'Ponta da vitrine refrigerada (leste)', medida: [0.2, 0.8], lugar: 'paredeDoFundo', encosta: 'norte', emenda: ['vitrineRefrigerada'], arrumacoes: ['autosservico'], referencias: 'L30', deChao: true, desenhado: true, encaixe: 'colada na ponta leste da fila' },
  { codigo: 'LF4', id: 'geladeiraDePortaDeVidro', objeto: 'Geladeira vertical de porta de vidro', medida: [0.8, 0.7], lugar: 'paredeDoFundo', encosta: 'norte', emenda: ['geladeiraDePortaDeVidro'], arrumacoes: ['armazem', 'autosservico'], noLugarDe: 'geladeira', referencias: 'L42, L45', deChao: true, desenhado: true, encaixe: 'costas a 0, em fila na parede do fundo; a porta abre para o corredor' },
  { codigo: 'LF5', id: 'armarioVitrine', objeto: 'Armário-vitrine de parede (portas de vidro)', medida: [1.5, 0.5], lugar: 'atrasDoBalcao', encosta: 'norte', arrumacoes: ['rica'], noLugarDe: 'estanteDePocoes', referencias: 'L08, L28, L29, L11', deChao: true, desenhado: true, encaixe: 'costas a 0 na parede atrás do balcão (L-3)' },
  { codigo: 'LF6', id: 'gaveteiroDeBoticario', objeto: 'Gaveteiro de boticário', medida: [2, 0.5], lugar: 'atrasDoBalcao', encosta: 'norte', arrumacoes: ['rica', 'armazem'], noLugarDe: 'prateleiraDePotes', referencias: 'L29, L34, L43, I1', deChao: true, desenhado: true, encaixe: 'costas a 0, atrás do balcão do boticário (L-3)' },
  { codigo: 'LF7', id: 'mostruarioEmDegraus', objeto: 'Mostruário em degraus', medida: [1.5, 1], lugar: 'parede', encosta: 'norte', arrumacoes: ['rica'], referencias: 'L10, L40, L23', deChao: true, desenhado: false, encaixe: 'costas a 0, ou solto no meio da loja rica (L-16)' },
  { codigo: 'LF8', id: 'balancaDeMostrador', objeto: 'Balança de mostrador de balcão', medida: [0.5, 0.5], lugar: 'sobreOBalcao', encosta: 'nenhum', arrumacoes: ['armazem', 'autosservico'], referencias: 'L39, L40, L41', deChao: false, desenhado: true, encaixe: 'em cima do balcão, ao lado da registradora ou no meio (L-7)' },
  { codigo: 'LF9', id: 'tabuaDeJanela', objeto: 'Tábua de janela medieval (peitoril dobrável)', medida: [2, 0.4], lugar: 'fachada', encosta: 'norte', arrumacoes: ['janela'], referencias: 'D5, D3, L05, L22, L35', deChao: true, desenhado: true, encaixe: 'fora, costas a 0 da fachada, sob a janela, a 0,5 ou mais da porta (L-14)' },
  { codigo: 'LF10', id: 'escrivaninhaAlta', objeto: 'Escrivaninha alta do caixeiro', medida: [1, 0.6], lugar: 'parede', encosta: 'norte', arrumacoes: ['rica'], referencias: 'L13, L19, L32', deChao: true, desenhado: true, encaixe: 'costas a 0, perto da janela; o banquinho alto desenhado nela' },
  { codigo: 'LF11', id: 'escadaDeTrilho', objeto: 'Escada de trilho', medida: [1, 0.6], lugar: 'parede', encosta: 'norte', arrumacoes: ['rica'], noLugarDe: 'escadaDeMao', referencias: 'L26, L13', deChao: true, desenhado: true, encaixe: 'na frente da estante, corre ao longo dela' },
  { codigo: 'LF12', id: 'balcaoDeSoda', objeto: 'Balcão de soda (anos 1950)', medida: [3, 0.8], lugar: 'parede', encosta: 'norte', arrumacoes: ['rica'], referencias: 'L29', deChao: true, desenhado: true, encaixe: 'costas a 0 (a fonte); o balcão solto paralelo, com os banquinhos na frente' },
  { codigo: 'LF12', id: 'banquetaDeSoda', objeto: 'Banquinho de balcão de soda', medida: [0.5, 0.5], lugar: 'balcao', encosta: 'nenhum', arrumacoes: ['rica'], noLugarDe: 'banqueta', referencias: 'L29, L24', deChao: true, desenhado: true, encaixe: 'colado na frente do balcão de soda (L-12)' },
  { codigo: 'LF12', id: 'banquetaDeSodaMadeira', objeto: 'Banquinho de balcão de madeira e palhinha (c. 1900)', medida: [0.5, 0.5], lugar: 'balcao', encosta: 'nenhum', arrumacoes: ['rica', 'armazem'], noLugarDe: 'banqueta', referencias: 'L29, L24', deChao: true, desenhado: true, encaixe: 'colado na frente do balcão (L-12)' },
  { codigo: 'LF13', id: 'expositorGiratorio', objeto: 'Expositor giratório de cartões', medida: [0.6, 0.6], lugar: 'pontaDaFileira', encosta: 'nenhum', arrumacoes: ['autosservico'], referencias: 'L31, L30, L26', deChao: true, desenhado: true, encaixe: 'solto, na ponta da gôndola' },
  { codigo: 'LF14', id: 'almofarizDeChao', objeto: 'Almofariz grande de bronze sobre o cepo', medida: [0.6, 0.6], lugar: 'pontaDoBalcao', encosta: 'nenhum', arrumacoes: ['rica'], referencias: 'L43, L44, L34, L14', deChao: true, desenhado: true, encaixe: 'junto do balcão, do lado do dono ou no nicho' },
  { codigo: 'LF15', id: 'fatiador', objeto: 'Fatiador de frios de manivela', medida: [0.5, 0.5], lugar: 'sobreOBalcao', encosta: 'nenhum', arrumacoes: ['armazem'], referencias: 'L41', deChao: false, desenhado: true, encaixe: 'em cima do balcão' },
  { codigo: 'LF16', id: 'engradados', objeto: 'Engradados de bebida empilhados', medida: [1, 0.7], lugar: 'pontaDoBalcao', encosta: 'nenhum', arrumacoes: ['armazem'], noLugarDe: 'pilhaDeCaixas', referencias: 'L45', deChao: true, desenhado: true, encaixe: 'colados na ponta do balcão do lado do cliente (L-11)' },
  { codigo: 'LF17', id: 'varaDePendurar', objeto: 'Vara de pendurar (presunto, cebola, velas)', medida: [2, 0.4], lugar: 'teto', encosta: 'nenhum', arrumacoes: ['janela', 'armazem'], referencias: 'L35, L02, L45, L10', deChao: false, desenhado: true, encaixe: 'presa ao teto acima do balcão ou da faixa do dono, sem pisar o chão (L-15)' },
]
