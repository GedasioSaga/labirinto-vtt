/**
 * A TELA DO MAPA DO MUNDO aberta no editor: o que está na mão, o que foi escolhido e a viagem que se planeja. Nada daqui vai para o
 * arquivo; o que se grava é `map.mundo`. O mapa (canvas) e as páginas do livro conversam por aqui.
 */
import { create } from 'zustand'
import { type Escolhido, type IdDaFerramenta, OPCOES_DE_FABRICA, type OpcoesDaMao } from '../../mundo/ferramentas'
import type { CaixaNaTela } from '../../mundo/formaEscolhida'
import type { PasseioDoGrupo } from '../../mundo/viagemNaTela'
import type { Mudanca } from '../../regras/mundo/naMao'
import type { Mundo } from '../../regras/mundo/tipos'
import type { PlanoDeViagem } from '../../regras/mundo/viagem'
import type { ModoDeViagem, PontoDoMundo } from '../../types/mapa/mundo'

export interface Recado { texto: string; ruim: boolean }
/** O nome que se troca em cima do mapa, e onde a caixa aparece, em px da tela dele. */
export interface NomeEmTroca { id: string; nome: string; x: number; y: number }

/** O que o livro e as barras pedem ao mapa. */
export interface PalcoDoMundo {
  trocarFerramenta: (id: IdDaFerramenta) => void
  mudarOpcoes: (o: Partial<OpcoesDaMao>) => void
  escolher: (q: Escolhido | null) => void
  /** Muda o que está escolhido, num passo só do Ctrl+Z. `juntar`: os ajustes seguidos da mesma régua contam como um. */
  mexerNoEscolhido: (m: Mudanca, juntar?: string) => void
  /** Mostra como ficaria, sem gravar; `null` volta ao que está no mapa. */
  ensaiar: (m: Mudanca | null) => void
  copiarEscolhido: () => void
  apagarEscolhido: () => void
  /** Onde o ponteiro está, em `u`. */
  onde: (e: { clientX: number; clientY: number }) => [number, number]
  /** Conta, a cada quadro, onde está o que foi escolhido, em px do mapa; `null` quando a mão o puxa. Devolve como parar. */
  seguir: (f: (caixa: CaixaNaTela | null) => void) => () => void
  /** O próximo clique responde: devolve o ponto e o reino de baixo dele, ou -1. */
  perguntar: (texto: string, responder: (p: PontoDoMundo, reino: number) => void) => void
  planejar: (alvo: PlanoDeViagem['alvo']) => Promise<void>
  trocarModo: (m: ModoDeViagem) => void
  /** Viaja com esta ficha-veículo da campanha; `null` = um qualquer, sem ficha. */
  escolherVeiculo: (ficha: string | null) => void
  /** Sem número, até o fim do caminho. */
  andar: (dias?: number) => void
  desistirDaViagem: () => void
  /** Põe o grupo no destino sem gastar dia. */
  porGrupo: (p: PontoDoMundo) => void
  medirDe: (p: PontoDoMundo) => void
  /** Troca o nome no mapa e fecha a caixa; `null` só fecha. */
  guardarNome: (nome: string | null) => void
  verComo: (jogadora: boolean) => void
  aproximar: (fator: number) => void
  folhaInteira: () => void
  recado: (texto: string, ruim?: boolean) => void
  /** O PNG da folha inteira, com 4096 px de largura. */
  exportar: () => Promise<Uint8Array>
}

interface TelaDoMundo {
  palco: PalcoDoMundo | null
  /** O mundo da cena aberta, já erguido; `null` enquanto o primeiro não fica pronto. */
  mundo: Mundo | null
  fazendo: boolean
  ferramenta: IdDaFerramenta
  opcoes: OpcoesDaMao
  escolhido: Escolhido | null
  recado: Recado | null
  editando: NomeEmTroca | null
  plano: PlanoDeViagem | null
  /** O passo que está na tela. A viagem já está gravada quando ele começa. */
  passeio: PasseioDoGrupo | null
  verComo: boolean
}
const FECHADA = { palco: null, mundo: null, fazendo: false, ferramenta: 'mao', opcoes: OPCOES_DE_FABRICA, escolhido: null, recado: null, editando: null, plano: null, passeio: null, verComo: false } satisfies TelaDoMundo
export const useTelaDoMundo = create<TelaDoMundo>(() => FECHADA)
export const fecharTelaDoMundo = (): void => useTelaDoMundo.setState(FECHADA)
