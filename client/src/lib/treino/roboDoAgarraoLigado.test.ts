// @vitest-environment node
/**
 * PEDIDOS DO DONO DE 30/11/2026 (Agarrão completo, partes 2, 3 e 5; e a espera da mantida) na luta automática do
 * balanceador (regra do dono: toda mecânica nova entra no robô). O Juggernaut (Força 40) usa o Abraço Armado, que põe o
 * Agarrado com a peça Agarrão: ele fica "Segurando" (`COBERTURA_DAS_OPCOES_DO_AGARRA.segura`), o Goblin tenta sair pela
 * Força contra a Força (`COBERTURA_DAS_OPCOES_DA_SAIDA.contra`), e o golpe forte do Ogro faz o Juggernaut soltar
 * (`soltaComDano`), com o "Segurando" saindo junto. A mantida com "a espera começa ao usar" (`COBERTURA_DA_MANTIDA
 * .esperaAoUsar`) volta a ser usada com o Agarrado ainda no Goblin; com "quando parar", não.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { CAMPO_DO_TEMPO } from '../batalha/leituraDaFicha'
import type { Custo, Efeito } from '../batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade, PecaDaCondicao, SaidaDaCondicao } from '../condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const OPCOES: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false }
const SEMENTE = 30
const PASSOS_MAX = 400
/** A vida do Juggernaut no caso do "solta ao cair": o Abraço sai primeiro (Agilidade 60), e o Ogro o derruba logo depois. */
const VIDA_DO_FRAGIL = 120

const ENRAIZADO = condicaoDaFabrica('enraizado')

function agarrado(pecas: readonly PecaDaCondicao[], saidas: readonly SaidaDaCondicao[]): CondicaoNaHabilidade {
  return { nome: 'Agarrado', cor: ENRAIZADO?.cor ?? '#888888', simbolo: ENRAIZADO?.simbolo ?? 'x', tipo: 'negativa', pecas, prazo: { modo: 'ateTirar', deNovo: 'renova' }, saidas }
}

/** O Abraço bate mais que o Atacar dele: o robô o escolhe primeiro; na espera de 3, ataca. */
function juggernaut(condicao: CondicaoNaHabilidade, custosAMais: readonly Custo[] = []) {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 40 }, { hp: 2000, sp: 600, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: condicao }
  const cartao = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }, ...custosAMais],
    limite: { recarga: 3 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 200),
    efeitos: [agarra],
  }))
  return comAs(base, [{ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

function lutar(lados: Parameters<typeof lutadoresDe>[0], ate: (textos: readonly string[]) => boolean): string[] {
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(lados), semente: SEMENTE, opcoes: OPCOES })
  const textos = (): string[] => luta.cena().registro.map((linha) => linha.texto)
  for (let passo = 0; passo < PASSOS_MAX && luta.resumo() === null && !ate(textos()); passo += 1) luta.passo()
  return textos()
}

const goblin = () => ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 9000, sp: 200, escudo: 0 }, {})

describe('o robô e o agarrão ligado', () => {
  it('o Juggernaut fica Segurando, o Goblin tenta sair pela Força contra a Força, e o golpe forte do Ogro o faz soltar', () => {
    const resistido: SaidaDaCondicao = { tipo: 'pagar', como: 'teste', paga: 'sp', atr: 'forca', cd: 15, contra: 'forca' }
    const segura = juggernaut(agarrado([{ tipo: 'agarra', segura: 'Segurando' }], [resistido]))
    const segurou = (texto: string): boolean => texto.startsWith('Juggernaut usa Abraço Armado') && texto.includes('Juggernaut fica Segurando')
    const tentou = (texto: string): boolean => texto.includes('contra Força de Juggernaut')
    const textos = lutar([{ ficha: segura, lado: 'a' }, { ficha: goblin(), lado: 'b' }], (lidos) => lidos.some(segurou) && lidos.some(tentou))
    expect(textos.some(segurou), textos.join('\n')).toBe(true)
    expect(textos.some(tentou), textos.join('\n')).toBe(true)

    const solta = juggernaut(agarrado([{ tipo: 'agarra', segura: 'Segurando', soltaComDano: 30 }], []))
    const ogro = ficha('Ogro', { forca: 60, agilidade: 20, resistencia: 30 }, { hp: 9000, sp: 200, escudo: 0 }, {})
    const soltou = (texto: string): boolean => texto.includes('soltou') && texto.includes('(Agarrado saiu:') && texto.includes('Segurando saiu de Juggernaut (o par saiu)')
    const depois = lutar([{ ficha: solta, lado: 'a' }, { ficha: goblin(), lado: 'b' }, { ficha: ogro, lado: 'b' }], (lidos) => lidos.some(soltou))
    expect(depois.some(soltou), depois.join('\n')).toBe(true)
  })

  it('a mantida com "a espera começa ao usar" espera 3 rodadas desde o uso, com o Agarrado ainda no Goblin; com "quando parar", não espera', () => {
    const preso = agarrado([], [])
    const mantida = (esperaAoUsar: boolean): Custo => ({ recurso: 'sp', quanto: { fixo: 5 }, quando: 'porTurno', paraComACondicao: true, ...(esperaAoUsar ? { esperaAoUsar: true } : {}) })
    const usos = (textos: readonly string[]): number => textos.filter((texto) => texto.startsWith('Juggernaut usa Abraço Armado')).length
    const LINHAS = 120
    const aoUsar = lutar([{ ficha: juggernaut(preso, [mantida(true)]), lado: 'a' }, { ficha: goblin(), lado: 'b' }], (lidos) => lidos.length > LINHAS).slice(0, LINHAS)
    const aoParar = lutar([{ ficha: juggernaut(preso, [mantida(false)]), lado: 'a' }, { ficha: goblin(), lado: 'b' }], (lidos) => lidos.length > LINHAS).slice(0, LINHAS)
    // "Quando parar": mantida, não espera nada (usa de novo na vez seguinte). "Ao usar": volta depois das 3 rodadas, ainda mantida.
    expect(usos(aoUsar), aoUsar.join('\n')).toBeGreaterThanOrEqual(2)
    expect(usos(aoUsar), aoUsar.join('\n')).toBeLessThan(usos(aoParar))
    expect(aoUsar.some((texto) => texto.startsWith('Juggernaut mantém Abraço Armado')), aoUsar.join('\n')).toBe(true)
  })

  it('com "solta ao cair", o Juggernaut quase sem vida agarra, cai no golpe seguinte e o agarrado sai do Agarrado', () => {
    const fragil = juggernaut(agarrado([{ tipo: 'agarra', soltaAoCair: true }], []))
    const quaseSemVida = { ...fragil, recursos: { ...fragil.recursos, hp: VIDA_DO_FRAGIL } }
    const ogro = ficha('Ogro', { forca: 60, agilidade: 20, resistencia: 30 }, { hp: 9000, sp: 200, escudo: 0 }, {})
    const soltou = (texto: string): boolean => /Agarrado saiu de (Goblin|Ogro) \(quem segurava caiu\)/.test(texto)
    const textos = lutar([{ ficha: quaseSemVida, lado: 'a' }, { ficha: goblin(), lado: 'b' }, { ficha: ogro, lado: 'b' }], (lidos) => lidos.some(soltou))
    expect(textos.some((texto) => texto.startsWith('Juggernaut usa Abraço Armado')), textos.join('\n')).toBe(true)
    expect(textos.some(soltou), textos.join('\n')).toBe(true)
  })
})
