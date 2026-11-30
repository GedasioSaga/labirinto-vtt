/**
 * O inimigo do botão "Técnicas" do "Achar os números" (pedido do dono de 30/11): o Brutamontes, NPC de HP 600 cujo dano
 * vem do Golpe Esmagador montado (o Atacar dele é a Força 20, sem arma). Só dados de teste: o teste do resolvedor
 * (`balanceadorTecnicas.test.ts`) e a jornada por cliques (`e2e/p4-tecnicas-no-balanceador.spec.ts`).
 */
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'

/**
 * O Brutamontes com o SP pedido e o Golpe Esmagador que `golpe` monta a partir do modelo "golpe" do editor, com o texto
 * do cartão gerado da mecânica como o app grava (o Comparar e o "golpe" da mesa leem o Dano do texto).
 */
export function brutamontes(sp: number, golpe: (modelo: MecanicaV1) => MecanicaV1): Personagem {
  const base: Personagem = { ...ficha('Brutamontes', { forca: 20 }, { hp: 600, sp, escudo: 0 }, {}), tipo: 'npc' }
  const montado = tecnica('Golpe Esmagador', base, golpe)
  const cartao = { ...montado, campos: camposComTextoGerado(montado.campos, montado.mecanica, SISTEMA_DO_LABORATORIO, 'tecnica') }
  return { ...base, abas: { ...base.abas, habilidades: [cartao] } }
}

/** O Golpe Esmagador de 800 fixo, sem custo: um golpe derruba qualquer aliado do 2×1. */
export function brutamontesDe800(): Personagem {
  return brutamontes(0, (modelo) => ({ ...modelo, custos: [], dano: comDano(modelo, 800) }))
}
