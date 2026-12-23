import { ehFechaduraDeObjeto, fechaduraDoObjeto, NOME_DO_OBJETO, type MobiliaComConteudo } from '../lib/conteudoDoObjeto'
import { combinacaoLida, duracaoFalada, fechaduraEmDia, rodadasFaladas, seloDaFechadura, senhaConfere, senhaTravada } from '../lib/fechaduras/fechadura'
import type { TentativaNaFechadura } from '../lib/fechaduras/tentativas'
import { NUMEROS_NO_DISCO_DO_COFRE, type Fechadura } from '../lib/fechaduras/tipos'
import { progressoInicial } from '../puzzles/motor'
import type { Prop } from '../types/map'
import { erroDaSenha } from './fechaduraNoHost'
import type { TrancaDoObjetoNoFio } from './protocoloDoObjeto'
import type { AppliedPuzzle } from './puzzleNoHost'

/**
 * O COFRE COM SENHA NO HOST (23/12/2026): quem confere a senha (e a combinação do disco) do cofre e do baú. As contas
 * são puras; a sessão (`sessao/puzzlesNaSessao.ts`) acha o objeto e o jogador e chama daqui.
 *
 * SEGREDO: ao contrário da porta, cujo disco leva a combinação para poder clicar, daqui só sai qual tela abrir, a dica
 * e quantos números o disco tem. O jogador gira às cegas, manda a tentativa inteira, e a resposta é só "errada".
 *
 * O freio é o da porta (`erroDaSenha`, `senhaTravada`), com o intervalo do cadeado do pino entre duas tentativas.
 */

/** Quando se tenta: o relógio do mestre e, na trava por rodadas, a batalha da cena. */
export interface QuandoSeTenta {
  agora: number
  rodada?: number
  batalha?: string
}

/** Quantos números o disco aceita a mais ou a menos de cada um da combinação: no Fácil a mão pode errar por um. */
const FOLGA_DO_DISCO: Readonly<Record<Fechadura['dificuldade'], number>> = { facil: 1, normal: 0, dificil: 0 }

/** O tamanho do disco sem combinação gravada (mapa mexido à mão): a tela abre, e nada abre o objeto. */
const NUMEROS_SEM_COMBINACAO = 3

const TEXTO_CEDO_DEMAIS = 'Calma. Espere um instante e tente de novo.'

/** O que vai ao jogador do objeto trancado; `null` = o objeto não pede senha. */
export function trancaParaOJogador(prop: Pick<Prop, 'mobilia' | 'conteudo'>): TrancaDoObjetoNoFio | null {
  const fechadura = fechaduraDoObjeto(prop)
  if (fechadura === null || !ehFechaduraDeObjeto(fechadura)) return null
  const { tipo, dificuldade, dica } = fechadura
  const tranca: TrancaDoObjetoNoFio = { tipo, dificuldade, ...(dica === undefined ? {} : { dica }) }
  return tipo === 'senha' ? tranca : { ...tranca, quantos: fechadura.combinacao?.length ?? NUMEROS_SEM_COMBINACAO }
}

/** A tentativa abre? Senha ou combinação que ninguém gravou nunca abre. */
export function tentativaAbre(fechadura: Fechadura, tentativa: string): boolean {
  if (fechadura.tipo === 'senha') return senhaConfere(fechadura, tentativa)
  const certa = fechadura.combinacao
  const dela = combinacaoLida(tentativa)
  if (certa === undefined || dela === null || dela.length !== certa.length) return false
  const folga = FOLGA_DO_DISCO[fechadura.dificuldade]
  return certa.every((numero, i) => {
    const distancia = Math.abs(numero - (dela[i] ?? Number.NaN))
    // O disco dá a volta: do 39 ao 0 é um passo só.
    return Math.min(distancia, NUMEROS_NO_DISCO_DO_COFRE - distancia) <= folga
  })
}

/** O que o jogador lê no objeto travado; `null` = não está travado. */
export function textoDaTrava(fechadura: Fechadura, quando: QuandoSeTenta): string | null {
  const emDia = fechaduraEmDia(fechadura, quando.agora, quando.rodada, quando.batalha)
  if (!senhaTravada(emDia, quando.agora, quando.rodada, quando.batalha)) return null
  if (emDia.travaRodadas !== undefined && emDia.travadaNaRodada !== undefined) return `Travou por ${rodadasFaladas(emDia.travaRodadas)}. Espere a batalha andar.`
  if (emDia.travadaAte !== undefined) return `Travou. Tente de novo em ${duracaoFalada(Math.max(1, Math.ceil((emDia.travadaAte - quando.agora) / 1000)))}.`
  return 'Travou. Só o mestre destrava.'
}

export type RespostaDaSenha =
  | { tipo: 'abriu' }
  /** Nem foi conferida: travado, em rajada, ou sem senha nenhuma (a tela antiga, que só diz "venci"). */
  | { tipo: 'recusada'; motivo: 'trancado' | 'indisponivel'; texto?: string }
  | { tipo: 'errada'; texto: string; aplicado: Omit<AppliedPuzzle, 'sceneId'>; registro: Pick<TentativaNaFechadura, 'resultado' | 'texto'> }

export interface TentativaNoObjeto extends QuandoSeTenta {
  prop: Prop
  jogo: MobiliaComConteudo
  fechadura: Fechadura
  /** Ausente = o jogador disse que venceu sem mandar senha. */
  senha: string | undefined
  /** Tentou há menos que o intervalo mínimo. */
  cedoDemais: boolean
  nomeDoJogador: string
}

export function tentarSenhaNoObjeto(t: TentativaNoObjeto): RespostaDaSenha {
  if (t.senha === undefined) return { tipo: 'recusada', motivo: 'indisponivel' }
  const travada = textoDaTrava(t.fechadura, t)
  if (travada !== null) return { tipo: 'recusada', motivo: 'trancado', texto: travada }
  if (t.cedoDemais) return { tipo: 'recusada', motivo: 'trancado', texto: TEXTO_CEDO_DEMAIS }
  // A trava que já passou devolve as tentativas cheias antes de contar esta.
  const fechadura = fechaduraEmDia(t.fechadura, t.agora, t.rodada, t.batalha)
  if (tentativaAbre(fechadura, t.senha)) return { tipo: 'abriu' }
  const oQue = fechadura.tipo === 'senha' ? 'senha' : 'combinação'
  const { nova, travou, texto, linhas } = erroDaSenha(fechadura, t, { oQue, onde: 'na ficha do objeto' })
  const nome = t.prop.playerLabel?.trim() || NOME_DO_OBJETO[t.jogo]
  return {
    tipo: 'errada',
    texto,
    aplicado: {
      // O selo não é desafio do mapa: o progresso não grava nada, e o "Ver" do aviso abre a lista das tentativas.
      desafioId: seloDaFechadura(t.prop.id),
      progresso: progressoInicial({ encaixes: [] }),
      personagens: [],
      mochilasDosBonecos: [],
      fechaduraDoObjeto: { propId: t.prop.id, fechadura: nova },
      aviso: { desafioId: seloDaFechadura(t.prop.id), tipo: 'errou', titulo: `${t.nomeDoJogador} errou a ${oQue}`, linhas: [`${nome}.`, ...linhas] },
    },
    registro: { resultado: travou ? 'travou' : 'senha_errada', texto: `${nome}: ${texto}` },
  }
}
