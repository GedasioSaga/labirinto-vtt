/** O que se pede aos trabalhadores do mapa do mundo, e o que cada pedido devolve. */
import type { ConhecidoDoMundo, EstiloDoMundo, LigaDoMundo, ModoDeViagem, PontoDoMundo } from '../types/mapa/mundo'
import type { BeiraDoConhecido } from '../regras/mundo/conhecido'
import type { OQueVai } from '../regras/mundo/folha'
import type { Rotulo } from '../regras/mundo/rotulos'
import type { Mundo, ReceitaDoMundo } from '../regras/mundo/tipos'
import type { FotosDosReinos } from './pintor/pintor'

export interface CenaDoPintor {
  /** Cresce a cada troca: azulejo pedido para uma cena que já saiu volta vazio. */
  cena: number
  /** Só vai quando mudou: copiá-lo para cada pintor custa. */
  mundo?: Mundo
  estilo: EstiloDoMundo
  ligas: Record<LigaDoMundo, boolean> & { semPecas?: boolean }
  fotos: FotosDosReinos
  /** O chão é o mesmo de antes; mudou só o que se escreve. */
  soNomes: boolean
}
export interface PedidoDaFolha extends Omit<OQueVai, 'chao'> { receita: ReceitaDoMundo; conhecido?: readonly ConhecidoDoMundo[] }
/** A folha aberta, pronta para pintar. */
export interface FolhaAberta { mundo: Mundo; estilo: EstiloDoMundo; ligas: Record<LigaDoMundo, boolean>; brasoes: Record<number, string> }
export interface Azulejo { imagem: ImageBitmap }
export interface ParteDaImagem { x: number; y: number; imagem: ImageBitmap }

export interface Tarefas {
  mundo: { manda: { receita: ReceitaDoMundo }; volta: Mundo }
  caminhos: { manda: { receita: ReceitaDoMundo; a: PontoDoMundo; b: PontoDoMundo; modos: readonly ModoDeViagem[] }; volta: { achados: Partial<Record<ModoDeViagem, Float32Array | null>>; /** A frase de cada jeito que não chega lá. */ porQue: Partial<Record<ModoDeViagem, string>> } }
  /** A folha já cortada e fechada, do jeito que sai do mestre. */
  folha: { manda: PedidoDaFolha; volta: string }
  /** O mundo que a folha cortada conta: só com o que veio nela. */
  desdobrar: { manda: { fio: string }; volta: FolhaAberta }
  letras: { manda: { enderecos: Readonly<Record<string, string>> }; volta: null }
  cena: { manda: CenaDoPintor; volta: null }
  azulejo: { manda: { cena: number; x: number; y: number; lado: number; nivel: number; escala?: number }; volta: Azulejo | null }
  pecas: { manda: { cena: number; escala: number; noPapel: boolean }; volta: Azulejo | null }
  rotulos: { manda: { cena: number; nivel: number }; volta: Rotulo[] | null }
  /** A folha pequena da lista de cenas. */
  miniatura: { manda: { receita: ReceitaDoMundo } & Pick<CenaDoPintor, 'estilo' | 'ligas'>; volta: Blob }
  /** `dela`: a imagem da jogadora leva o papel em branco e, por cima dele, as peças da folha. */
  juntar: { manda: { largura: number; altura: number; partes: ParteDaImagem[]; dela?: { beira: BeiraDoConhecido; pecas: ImageBitmap } }; volta: Blob }
}
export type NomeDaTarefa = keyof Tarefas
export interface Pedido { id: number; tarefa: NomeDaTarefa; manda: Tarefas[NomeDaTarefa]['manda'] }
export type Resposta = { id: number; erro: string } | { id: number; erro?: undefined; volta: Tarefas[NomeDaTarefa]['volta'] }
