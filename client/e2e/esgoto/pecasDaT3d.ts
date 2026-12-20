/**
 * T3d do esgoto abandonado (plano 10, seção 4 e seção 6, linha T3d): os DADOS dos 12 selos, do cofre dos selos, dos 6
 * desafios opcionais e do segundo caminho. Só dados (sem busca nem montagem): o montador (`t3d.ts`), a busca
 * (`busca.ts`) e o aceite (`provasDaT3d.ts`) leem daqui, sem import em ciclo.
 *
 * Tudo com prefixo `t3d-` (portas, puzzles, prêmios) é OPCIONAL: o piso e a contagem da T3c não o contam como peça da
 * rota (o piso põe os desafios numa linha à parte). Os selos contam como coleção.
 */
import type { DificuldadeDaFechadura } from '../../src/lib/fechaduras/tipos'

export const PREFIXO_DA_T3D = 't3d-'
export const PREFIXO_DO_AVISO_DO_DESAFIO = 'aviso-t3d-'
export const NOME_DA_COLECAO = 'Selos de manobra'
export const TOTAL_DE_SELOS = 12
/** A combinação do cofre dos selos (disco de 0 a 39): a frase que a coleção completa mostra. */
export const COMBINACAO_DO_COFRE: readonly number[] = [7, 22, 35]
export const FRASE_DOS_SELOS = `Cofre dos selos, sob a tribuna: ${COMBINACAO_DO_COFRE.join(' ')}.`
export const PORTA_DO_COFRE_DOS_SELOS = 't3d-porta-do-cofre-dos-selos'
export const SALA_DO_COFRE_DOS_SELOS = 'm-cofre-dos-selos'
export const CHAVE_MESTRA = 't3d-premio-chave-mestra'
/** O segundo caminho do escritório: a janela gradeada (gazua), no lugar da bolinha da `porta-m-9`. */
export const JANELA_DO_ESCRITORIO = 't3d-janela-do-escritorio'
export const PORTA_DA_BOLINHA = 'porta-m-9'
/** A porta dos blocos da cisterna (T3c), achada pelo id do desafio dela. */
export const DESAFIO_DOS_BLOCOS_DA_CISTERNA = 't3c-blocos-da-cisterna'
export const AGUA_DA_CAMARA = 'camara-que-enche'

/** O que guarda o selo: o gás (o ponto tem gás), uma água em Alta (a travessia) ou portas (desafio ou fechadura). */
export type Guarda = { tipo: 'gas' } | { tipo: 'agua'; agua: string } | { tipo: 'portas'; portas: readonly string[] }

export interface Selo {
  n: number
  id: string
  /** Onde está e o que é: um nome por lugar (a jogadora cega confundiu nomes iguais). */
  nome: string
  x: number
  y: number
  guarda: Guarda
}

const selo = (n: number, lugar: string, x: number, y: number, guarda: Guarda): Selo => ({ n, id: `selo-${n}`, nome: `Selo ${n}: ${lugar}`, x, y, guarda })

/** 2 por setor (centro, M, N, O, E, R), sempre atrás de uma ação. Os de número 1, 2, 11 e 12 são prêmio de desafio. */
export const SELOS: readonly Selo[] = [
  selo(1, 'despensa do gás', 37.5, 53.5, { tipo: 'gas' }),
  selo(2, 'nicho dos fios', 63, 20.5, { tipo: 'portas', portas: ['t3d-porta-do-nicho-dos-fios'] }),
  selo(3, 'enfermaria', 34.5, 20.5, { tipo: 'gas' }),
  selo(4, 'escritório', 40.5, 7, { tipo: 'portas', portas: [PORTA_DA_BOLINHA, JANELA_DO_ESCRITORIO] }),
  selo(5, 'tanque baixo', 118, 9, { tipo: 'agua', agua: 'tanque-baixo' }),
  selo(6, 'depósito do croque', 63.5, 12.5, { tipo: 'gas' }),
  selo(7, 'corredor do vapor', 20.5, 38.5, { tipo: 'gas' }),
  selo(8, 'casa das bombas', 12.5, 45.5, { tipo: 'agua', agua: 'canal-do-resfriamento' }),
  selo(9, 'câmara do gás', 116.5, 40.5, { tipo: 'gas' }),
  selo(10, 'câmara 2', 134.5, 23.5, { tipo: 'agua', agua: 'canal-da-camara-2' }),
  selo(11, 'nicho da margem', 43, 74.5, { tipo: 'portas', portas: ['t3d-porta-do-nicho-da-margem'] }),
  selo(12, 'câmara que enche', 107, 73.5, { tipo: 'agua', agua: AGUA_DA_CAMARA }),
]

/** A trava do desafio: puzzle de tela na porta, água em Alta na sala (à mão até a T3b), fechadura ou gás na sala. */
export type Trava =
  | { tipo: 'puzzle'; jogo: 'deslizantes' | 'fios'; semente: number }
  | { tipo: 'agua'; agua: string; retangulo: readonly [number, number, number, number] }
  | { tipo: 'fechadura'; fechadura: { tipo: 'lockpick' | 'senha'; dificuldade: DificuldadeDaFechadura; dica: string; senha?: string; travaApos?: number; travaS?: number } }
  | { tipo: 'gas'; retangulo: readonly [number, number, number, number] }

export interface SalaNova {
  id: string
  nome: string
  x0: number
  y0: number
  x1: number
  y1: number
  escura?: true
}

export interface DesafioOpcional {
  id: string
  /** O nome da cola e do puzzle: onde está e o que é. */
  nome: string
  setor: 'centro' | 'r'
  sala: SalaNova
  /** A sala de quem chega (onde ficam o aviso e o puzzle). */
  salaDeFora: string
  porta: { id: string; x: number; y: number; grade?: true }
  /** De que lado da porta fica quem chega: o aviso e o puzzle ficam a 1,3 casa da parede, para esse lado. */
  ladoDeFora: 'n' | 's' | 'l' | 'o'
  trava: Trava
  /** O id do pino do prêmio (um selo ou um item). */
  premio: string
  aviso: { nome: string; texto: string }
  /** [A]: a parte que depende da automação (T3b). Até lá fica à mão e é OPCIONAL: o desafio funciona sem ela. */
  esperaDaT3b?: string
}

/** Os 6 desafios opcionais do plano (seção 3): 4 no Rio de Baixo e 2 no centro, cada um de um tipo. */
export const DESAFIOS: readonly DesafioOpcional[] = [
  {
    id: 'blocos-da-margem',
    nome: 'Blocos do nicho da margem',
    setor: 'r',
    sala: { id: 'r-nicho-da-margem', nome: 'R: Nicho da margem', x0: 41, y0: 73, x1: 45, y1: 76 },
    salaDeFora: 'r-margem',
    porta: { id: 't3d-porta-do-nicho-da-margem', x: 43, y: 76 },
    ladoDeFora: 's',
    trava: { tipo: 'puzzle', jogo: 'deslizantes', semente: 73 },
    premio: 'selo-11',
    aviso: { nome: 'Aviso: nicho da margem', texto: 'Blocos deslizantes. Abrem o nicho.' },
  },
  {
    id: 'camara-que-enche',
    nome: 'Câmara que enche da obra',
    setor: 'r',
    sala: { id: 'r-camara-que-enche', nome: 'R: Câmara que enche', x0: 105, y0: 73, x1: 109, y1: 76 },
    salaDeFora: 'r-patio',
    porta: { id: 't3d-porta-da-camara-que-enche', x: 107, y: 76 },
    ladoDeFora: 's',
    trava: { tipo: 'agua', agua: AGUA_DA_CAMARA, retangulo: [105, 74, 109, 75] },
    premio: 'selo-12',
    aviso: { nome: 'Registro da câmara que enche', texto: 'Alavanca. Baixa e sobe a água.' },
    // T3b: o tempo (a câmara enche de novo sozinha 2 rodadas depois) virou a lista do registro (`t3b.ts`).
  },
  {
    id: 'fenda-escura',
    nome: 'Grade da fenda escura',
    setor: 'r',
    sala: { id: 'r-fenda-escura', nome: 'R: Fenda escura', x0: 69, y0: 89, x1: 73, y1: 92, escura: true },
    salaDeFora: 'r-cogumelos',
    porta: { id: 't3d-porta-da-fenda-escura', x: 71, y: 89, grade: true },
    ladoDeFora: 'n',
    trava: { tipo: 'fechadura', fechadura: { tipo: 'lockpick', dificuldade: 'dificil', dica: 'Grade da fenda escura.' } },
    premio: 't3d-premio-lampiao',
    aviso: { nome: 'Aviso: fenda escura', texto: 'Grade com gazua. Escuro lá dentro.' },
  },
  {
    id: 'nicho-da-escada',
    nome: 'Teclado do nicho da escada',
    setor: 'r',
    sala: { id: 'r-nicho-da-escada', nome: 'R: Nicho da escada', x0: 106, y0: 64, x1: 110, y1: 67 },
    salaDeFora: 'r-escada-leste',
    porta: { id: 't3d-porta-do-nicho-da-escada', x: 110, y: 65.5 },
    ladoDeFora: 'l',
    trava: { tipo: 'fechadura', fechadura: { tipo: 'senha', dificuldade: 'normal', dica: 'Três números. Nicho da escada.', senha: '296', travaApos: 3, travaS: 60 } },
    premio: 't3d-premio-mascara',
    aviso: { nome: 'Aviso: nicho da escada', texto: 'Senha de três números.' },
  },
  {
    id: 'despensa-do-gas',
    nome: 'Gás da despensa dos fundos',
    setor: 'centro',
    sala: { id: 'c-despensa-do-gas', nome: 'C: Despensa do gás', x0: 35, y0: 52, x1: 39, y1: 55 },
    salaDeFora: 'c-fundos',
    porta: { id: 't3d-porta-da-despensa-do-gas', x: 37, y: 55 },
    ladoDeFora: 's',
    trava: { tipo: 'gas', retangulo: [35, 52, 39, 55] },
    premio: 'selo-1',
    aviso: { nome: 'Aviso: despensa do gás', texto: 'Gás. Com máscara, sem dano.' },
  },
  {
    id: 'fios-da-galeria-norte',
    nome: 'Fios do nicho da galeria norte',
    setor: 'centro',
    sala: { id: 'c-nicho-dos-fios', nome: 'C: Nicho dos fios', x0: 61, y0: 19, x1: 65, y1: 22 },
    salaDeFora: 'c-gal-norte',
    porta: { id: 't3d-porta-do-nicho-dos-fios', x: 63, y: 22 },
    ladoDeFora: 's',
    trava: { tipo: 'puzzle', jogo: 'fios', semente: 79 },
    premio: 'selo-2',
    aviso: { nome: 'Aviso: nicho dos fios', texto: 'Fios. Abrem o nicho.' },
  },
]

/** A pista do teclado do nicho da escada: os 3 números riscados num pilar do pátio (peça à vista, sem texto de história). */
export const PILAR_RISCADO = { id: 'pista-t3d-pilar-riscado', x: 106, y: 80, nome: 'Pilar riscado do pátio', texto: '2 9 6.' }

/** Os títulos da cola (aceite j): cada selo, cada desafio, o cofre e o segundo caminho. */
export const TITULOS_DA_COLA_DA_T3D: readonly string[] = [...SELOS.map((s) => s.nome), ...DESAFIOS.map((d) => d.nome), 'O cofre dos selos', 'O segundo caminho']
