// @vitest-environment node
/**
 * O BOTÃO "TÉCNICAS" DO "ACHAR OS NÚMEROS" (pedido do dono de 30/11, ~10h15, PEDIDOS.md): o resolvedor escala os números
 * das técnicas do inimigo (o dano fixo e o da fórmula; o custo de SP quando o SP acaba antes). O Brutamontes bate 800 fixo
 * com o Golpe Esmagador: o botão Dano (a força do NPC, de ×0,5 a ×2) não leva os aliados a 60% de vitória; o Técnicas leva,
 * e a ficha ajustada é uma cópia com o golpe novo (a original não muda).
 */
import { describe, expect, it } from 'vitest'
import { lerMecanica } from '../batalha/mecanica/modelo'
import { comDano } from '../laboratorio/personas.testkit'
import { cartaoPorId } from '../habilidadeOculta'
import type { Personagem } from '../personagem'
import { acharNumeros, type PedidoDoAchar } from './balanceador'
import { ajustarFicha, type BotaoDoAjuste } from './balanceadorComum'
import { brutamontes, brutamontesDe800 } from './balanceadorTecnicas.testkit'
import { LIA, lutadoresDe, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const TETO_DO_TESTE_MS = 120_000
const NENHUM: Record<BotaoDoAjuste, boolean> = { hp: false, escudo: false, dano: false, atributos: false, tecnicas: false }

function pedido(inimigo: Personagem, botoes: Partial<Record<BotaoDoAjuste, boolean>>, vitoria: number): PedidoDoAchar {
  // B7d (a), 01/12: `mapa: false` porque a conta deste caso é sem posição. Com o mapa (agora padrão) o Zé e a Lia atiram de
  // longe enquanto o Brutamontes anda até eles, e os aliados vencem 98,5% já de partida: o "Dano no limite" não aparece.
  return { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: ze(60), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: inimigo, lado: 'b' }]), semente: 11, alvos: [inimigo.id], meta: { turnos: null, vitoria }, botoes: { ...NENHUM, ...botoes }, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false } }
}

/** O dano base e o custo de SP do Golpe Esmagador como a mecânica guardada os tem. */
function numerosDoGolpe(personagem: Personagem, cartaoId: string): { dano: unknown; custo: unknown } {
  const lida = lerMecanica(cartaoPorId(personagem, cartaoId)?.mecanica)
  if (lida.tipo !== 'pecas') throw new Error(`o Golpe Esmagador não leu: ${lida.tipo}`)
  return { dano: lida.mecanica.dano?.base, custo: lida.mecanica.custos.find((custo) => custo.recurso === 'sp')?.quanto }
}

describe('o botão Técnicas do "Achar os números"', () => {
  it('acha 60% de vitória num inimigo de golpe fixo onde o Dano bate no limite; o Aplicar escala o golpe na cópia', { timeout: TETO_DO_TESTE_MS }, () => {
    const inimigo = brutamontesDe800()
    const golpeId = inimigo.abas.habilidades[0].id

    const peloDano = acharNumeros(pedido(inimigo, { dano: true }, 0.6))
    expect(peloDano.avisos).toContainEqual({ tipo: 'limiteVitoria', botao: 'dano' })
    expect(peloDano.conferencia.vitoria).toBeLessThan(0.45)

    const pelasTecnicas = acharNumeros(pedido(inimigo, { tecnicas: true }, 0.6))
    expect(pelasTecnicas.avisos).toEqual([])
    expect(pelasTecnicas.ajuste.tecnicas).toBeLessThan(0.5)
    expect(Math.abs(pelasTecnicas.conferencia.vitoria - 0.6)).toBeLessThanOrEqual(0.1)
    // A técnica que pesa mais sai das lutas conferidas: o Golpe Esmagador foi usado.
    expect(pelasTecnicas.usosDasTecnicas[golpeId] ?? 0).toBeGreaterThan(0)
    // B9b (sobra 1 do P4): o "pesa mais" pelo dano real: o contador por técnica do `lutaContada` mediu o dano do golpe.
    expect(pelasTecnicas.danoDasTecnicas?.[golpeId] ?? 0).toBeGreaterThan(0)

    const copia = ajustarFicha(inimigo, pelasTecnicas.ajuste, SISTEMA_DO_TESTE)
    expect(numerosDoGolpe(copia, golpeId).dano).toEqual({ formula: String(Math.round(800 * pelasTecnicas.ajuste.tecnicas)) })
    expect(numerosDoGolpe(inimigo, golpeId).dano).toEqual({ formula: '800' })
  })

  it('o SP do inimigo acaba antes do fim: a proposta baixa o custo das técnicas e diz por quê', { timeout: TETO_DO_TESTE_MS }, () => {
    const inimigo = brutamontes(100, (modelo) => ({ ...modelo, custos: [{ recurso: 'sp', quanto: { fixo: 50 }, quando: 'aoUsar' }], dano: comDano(modelo, 150) }))
    const golpeId = inimigo.abas.habilidades[0].id
    const proposta = acharNumeros(pedido(inimigo, { tecnicas: true }, 0.3))
    expect(proposta.ajuste.custo).toBeLessThan(1)
    expect(proposta.avisos.some((aviso) => aviso.tipo === 'spAcaba')).toBe(true)
    const copia = ajustarFicha(inimigo, proposta.ajuste, SISTEMA_DO_TESTE)
    expect(numerosDoGolpe(copia, golpeId).custo).toEqual({ fixo: Math.max(1, Math.round(50 * proposta.ajuste.custo)) })
    expect(numerosDoGolpe(inimigo, golpeId).custo).toEqual({ fixo: 50 })
  })
})
