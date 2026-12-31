/**
 * AS ONZE INTENÇÕES (31/12/2026): o mestre escolhe o que o pino É, e ele já nasce com forma, cor, ícone e comportamento. Tudo se troca depois.
 * Os valores são os do protótipo aprovado; mudar um deles muda o pino que nasce, nunca o que já está no mapa.
 */
import type { FormaDoPino, GrupoDePinos, IntencaoDoPino, MaterialDoPino } from '../../types/mapa/pinosDeIntencao'

/** Os sete modelos do botão, e os que só vêm com a intenção. */
export type ModeloDoPino = 'bau' | 'armadilha' | 'carta' | 'placa' | 'conversa' | 'secreta' | 'altar'
export type ComportamentoDeNascenca = ModeloDoPino | 'pista' | 'perigo' | 'passagem' | 'missao' | 'som'

export interface DadosDaIntencao {
  nome: string
  curto?: string
  tecla: string
  forma: FormaDoPino
  cor: string
  material: MaterialDoPino
  icone: string
  grupo: GrupoDePinos
  modelo: ComportamentoDeNascenca | null
  dica: string
}

export const INTENCOES: Readonly<Record<IntencaoDoPino, DadosDaIntencao>> = {
  algo: { nome: 'Tem algo aqui', curto: 'Algo aqui', tecla: '1', forma: 'alfinete', cor: '#d59a3a', material: 'esmalte', icone: 'exclamacao', grupo: 'geral', modelo: 'placa', dica: 'O pino de sempre: ela toca e lê.' },
  pista: { nome: 'Pista', tecla: '2', forma: 'papel', cor: '#4f6f9c', material: 'esmalte', icone: 'lupa', grupo: 'pistas', modelo: 'pista', dica: 'Quem lê guarda no diário.' },
  tesouro: { nome: 'Tesouro', tecla: '3', forma: 'moeda', cor: '#d59a3a', material: 'latao', icone: 'bau', grupo: 'geral', modelo: 'bau', dica: 'Dá um item e vira lembrança.' },
  perigo: { nome: 'Perigo', tecla: '4', forma: 'placa', cor: '#a94a40', material: 'madeira', icone: 'caveira', grupo: 'geral', modelo: 'perigo', dica: 'Avisa assim que alguém chega perto.' },
  passagem: { nome: 'Passagem para outro lugar', curto: 'Passagem', tecla: '5', forma: 'bandeira', cor: '#4d8a93', material: 'madeira', icone: 'passagem', grupo: 'geral', modelo: 'passagem', dica: 'Leva para outra cena.' },
  alguem: { nome: 'Alguém', tecla: '6', forma: 'alfinete', cor: '#7a5b93', material: 'latao', icone: 'fala', grupo: 'geral', modelo: 'conversa', dica: 'Um NPC que fala por partes.' },
  loja: { nome: 'Loja', tecla: '7', forma: 'placa', cor: '#c9774a', material: 'latao', icone: 'balanca', grupo: 'comercio', modelo: 'placa', dica: 'O balcão de hoje, com uma placa que se vê de longe.' },
  missao: { nome: 'Missão', tecla: '8', forma: 'lacre', cor: '#8a4a63', material: 'esmalte', icone: 'pergaminho', grupo: 'pistas', modelo: 'missao', dica: 'Entra no diário e no caminho.' },
  nota: { nome: 'Só minha nota', curto: 'Minha nota', tecla: '9', forma: 'papel', cor: '#6b6f76', material: 'ferro', icone: 'pena', grupo: 'segredos', modelo: null, dica: 'Nunca aparece para ninguém além de você.' },
  som: { nome: 'Som', tecla: '0', forma: 'cristal', cor: '#4d8a93', material: 'esmalte', icone: 'nota', grupo: 'geral', modelo: 'som', dica: 'Toca para quem chega perto.' },
  emboscada: { nome: 'Emboscada', tecla: '-', forma: 'runa', cor: '#a94a40', material: 'pedra', icone: 'espadas', grupo: 'segredos', modelo: 'armadilha', dica: 'Escondida até alguém pisar.' },
}

/** Na ordem da bandeja, que é a das teclas. */
export const IDS_DE_INTENCAO: readonly IntencaoDoPino[] = ['algo', 'pista', 'tesouro', 'perigo', 'passagem', 'alguem', 'loja', 'missao', 'nota', 'som', 'emboscada']

export const ehIntencao = (valor: unknown): valor is IntencaoDoPino => IDS_DE_INTENCAO.some((id) => id === valor)
export const nomeCurto = (id: IntencaoDoPino): string => INTENCOES[id].curto ?? INTENCOES[id].nome
/** A intenção da tecla; `null` = a tecla não é de nenhuma. */
export const intencaoDaTecla = (tecla: string): IntencaoDoPino | null => IDS_DE_INTENCAO.find((id) => INTENCOES[id].tecla === tecla) ?? null

/** As camadas dos pinos, na ordem da lista. */
export const GRUPOS_DE_PINOS: readonly { id: GrupoDePinos; nome: string; cor: string }[] = [
  { id: 'geral', nome: 'Lugares', cor: '#d59a3a' },
  { id: 'pistas', nome: 'Pistas', cor: '#6f91bd' },
  { id: 'segredos', nome: 'Segredos', cor: '#c4675b' },
  { id: 'comercio', nome: 'Comércio', cor: '#d98a5c' },
]
export const ehGrupoDePinos = (valor: unknown): valor is GrupoDePinos => GRUPOS_DE_PINOS.some(({ id }) => id === valor)

/** A régua do tamanho no cartão: cabe na faixa que o pino já aceitava. */
export const TAMANHO_DO_PINO = { minimo: 0.6, maximo: 2.2, passo: 0.05 } as const
export const CORES_DO_PINO_NOVO: readonly string[] = ['#d59a3a', '#c9774a', '#a94a40', '#8a4a63', '#7a5b93', '#4f6f9c', '#4d8a93', '#55805a', '#8c8f4a', '#8a6a4a', '#6b6f76', '#e2d3ae']
export const CORES_DE_TRILHA: readonly string[] = ['#b4473d', '#d59a3a', '#4f8f7a', '#5d7fb4', '#8d62a5']
