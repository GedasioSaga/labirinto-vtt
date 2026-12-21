/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: OS 6 MODELOS PRONTOS (fatia d2, 20/12/2026; plano
 * `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §4, "Modelos prontos"). O modelo é DADO: as vagas que ele
 * pede, uma por vez ("Clique na água que baixa... agora na que sobe"), e o evento que cada alvo apontado vira. O mestre
 * só aponta no mapa; `listaDoModelo` monta a lista, e a ficha a grava num passo só do Ctrl+Z.
 * Pura: sem React, Pixi, rede nem store.
 */
import type { EfeitoDaAutomacao, EmperradaQuando } from '../../types/map'
import type { AlvoDoClique } from './frases'

/** O efeito sem o alvo e sem o liga/desliga: o que a vaga põe em cada alvo apontado. */
type SemAlvo<T> = T extends unknown ? Omit<T, 'alvo' | 'ligado'> : never
export type MoldeDoEfeito = SemAlvo<EfeitoDaAutomacao>

/** O que a vaga aceita do clique no mapa; `aguaQueEnche` é a água com a "sala que inunda". */
export type PedidoDaVaga = 'porta' | 'agua' | 'aguaQueEnche' | 'comporta' | 'sala' | 'luz' | 'ralo'

export interface VagaDoModelo {
  pede: PedidoDaVaga
  /** O aviso sobre o mapa enquanto a vaga espera ("Clique na água que baixa"). */
  pergunta: string
  /** Quantos alvos a vaga leva: o "Pronto" aparece a partir do mínimo; no máximo, a vaga fecha sozinha. */
  minimo: number
  maximo: number
  molde: MoldeDoEfeito
}

export interface ModeloPronto {
  id: string
  /** O nome no menu "Modelos". */
  nome: string
  /** O que ele pede, curto ("1 porta", "2 águas"). */
  pede: string
  vagas: readonly VagaDoModelo[]
  /** O modelo liga o "emperrada quando" (pede o estado e a frase em "Mais opções"). */
  emperrada?: true
}

const uma = (pede: PedidoDaVaga, pergunta: string, molde: MoldeDoEfeito): VagaDoModelo => ({ pede, pergunta, minimo: 1, maximo: 1, molde })

/** Os 6 do plano, na ordem dele, e o 7º, o ralo (21/12/2026). */
export const MODELOS_PRONTOS: readonly ModeloPronto[] = [
  { id: 'porta', nome: 'Abre e fecha uma porta', pede: '1 porta', vagas: [uma('porta', 'Clique na porta que esta alavanca abre', { tipo: 'porta', valor: 'abrir' })] },
  {
    id: 'desvio',
    nome: 'Desvio: baixa uma água e sobe outra',
    pede: '2 águas',
    vagas: [uma('agua', 'Clique na água que baixa', { tipo: 'nivel', valor: 'baixa' }), uma('agua', 'Agora na água que sobe', { tipo: 'nivel', valor: 'alta' })],
  },
  {
    id: 'comportaEEnchente',
    nome: 'Fecha a comporta e segura a sala que inunda',
    pede: '1 comporta e 1 água que enche',
    vagas: [uma('comporta', 'Clique na comporta que fecha', { tipo: 'comporta', valor: 'fechar' }), uma('aguaQueEnche', 'Agora na água da sala que inunda', { tipo: 'enchente', valor: 'pausar' })],
  },
  {
    id: 'vaporEPortas',
    nome: 'Liga o vapor e fecha as portas',
    pede: '1 sala e até 3 portas',
    vagas: [uma('sala', 'Clique na sala que enche de vapor', { tipo: 'perigo', valor: 'por', perigo: 'vapor' }), { pede: 'porta', pergunta: 'Agora nas portas que fecham', minimo: 1, maximo: 3, molde: { tipo: 'porta', valor: 'fechar' } }],
  },
  { id: 'luzes', nome: 'Acende as luzes', pede: '1 a 6 luzes', vagas: [{ pede: 'luz', pergunta: 'Clique nas luzes que acendem', minimo: 1, maximo: 6, molde: { tipo: 'luz', valor: 'acender' } }] },
  { id: 'emperrada', nome: 'Emperrada até o estado X', pede: 'um estado e a frase', vagas: [], emperrada: true },
  // 7 (21/12/2026, o ralo que suga o gás; plano `docs/planos/ralo-que-suga/PLANO.md` §2).
  { id: 'ralo', nome: 'O ralo suga o gás', pede: '1 ralo', vagas: [uma('ralo', 'Clique no ralo que suga o gás', { tipo: 'ralo', valor: 'sugar' })] },
]

/** O alvo do clique serve à vaga: o tipo certo, e a água da sala que inunda tem a cheia. */
export function alvoServeAVaga(vaga: VagaDoModelo, alvo: AlvoDoClique): boolean {
  switch (vaga.pede) {
    case 'aguaQueEnche':
      return alvo.tipo === 'agua' && alvo.enche
    default:
      return alvo.tipo === vaga.pede
  }
}

/** A lista do modelo com os alvos de cada vaga (na ordem das vagas; repetido e acima do máximo ficam de fora). */
export function listaDoModelo(modelo: ModeloPronto, escolhas: readonly (readonly string[])[]): EfeitoDaAutomacao[] {
  return modelo.vagas.flatMap((vaga, i) => [...new Set(escolhas[i] ?? [])].slice(0, vaga.maximo).map((alvo) => ({ ligado: true, alvo, ...vaga.molde }) as EfeitoDaAutomacao))
}

/**
 * O "emperrada quando" do modelo: o primeiro estado, num valor que não é o de agora (senão ela já nasceria emperrada
 * sem o mestre ver); a frase vazia e desligada para o jogador, como a de `OpcoesDoAcionavel`. `null` = sem estado.
 */
export function emperradaDoModelo(estados: readonly { id: string; valores: readonly string[]; atual: string }[]): EmperradaQuando | null {
  const estado = estados[0]
  if (estado === undefined) return null
  return { ligada: true, quando: { tipo: 'estado', estadoId: estado.id, valor: estado.valores.find((v) => v !== estado.atual) ?? estado.atual }, frase: '', fraseAoJogador: false }
}
