/**
 * AS CONDIÇÕES DA LC NA LUTA DE TESTE (lacunas do auditor do bloco 2, M0; docs/design/laboratorio-de-mecanicas/PLANO.md,
 * LC): o robô luta com o que a LC abriu, e o dano tirado muda com a opção da condição.
 *
 *  - LC item 1 (`alvoMas`, linha em `COBERTURA_DAS_OPCOES_DO_BLOQUEIO`): a Névoa (o "Não pode ser alvo" criado na
 *    técnica, posto em quem usa) deixa a área da Explosão pegar; com "a área também não pega", ela não tira nada de
 *    quem está na Névoa.
 *  - LC-2 (nº 5, o `ajuste` na condição das peças, linha `ajuste` em `COBERTURA_DA_CONDICAO_POSTA`): o Envenenado da
 *    1ª resposta da Pergunta (a que o robô escolhe), ajustado para tirar 9 na vez, tira 9 por pilha; o de fábrica, 3.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { Efeito } from '../batalha/mecanica/modelo'
import type { CondicaoDaPeca } from '../batalha/mecanica/pecas'
import { condicaoDaFabrica, type CondicaoDeFabrica } from '../condicoes/fabrica'
import type { AlvoMasDoBloqueio, CondicaoNaHabilidade, PecaDaCondicao } from '../condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const OPCOES: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false }
const SEMENTE = 7

/** Atributos de 20 e a vida pedida, sem Escudo: o dano tirado é o HP que sai. */
function lutador(nome: string, hp: number): Personagem {
  return ficha(nome, { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

function selosChamados(luta: LutaEmAndamento, nome: string): string[] {
  return (luta.cena().turnos.selos ?? []).filter((selo) => selo.nome.startsWith(nome)).map((selo) => selo.id)
}

// ─── LC item 1: a área e o "Não pode ser alvo" ───────────────────────────────

/** A de fábrica pelo id; sem ela, o teste não tem o que medir. */
function daFabrica(id: string): CondicaoDeFabrica {
  const condicao = condicaoDaFabrica(id)
  if (condicao === null) throw new Error(`sem a ${id} de fábrica`)
  return condicao
}

const INVISIVEL = daFabrica('invisivel')

/** O "Não pode ser alvo" criado na técnica, sem a saída "ao agir" (a Névoa fica enquanto o dono bate). */
function nevoa(alvoMas: AlvoMasDoBloqueio | undefined): CondicaoNaHabilidade {
  const bloqueio: PecaDaCondicao = alvoMas === undefined ? { tipo: 'bloqueio', itens: { naoAlvo: true } } : { tipo: 'bloqueio', itens: { naoAlvo: true }, alvoMas }
  return { nome: 'Névoa', cor: INVISIVEL.cor, simbolo: INVISIVEL.simbolo, tipo: 'positiva', pecas: [bloqueio], prazo: INVISIVEL.prazo, saidas: [] }
}

const ARTILHEIRO = 'Artilheiro'
const VELADO = 'Velado'

/** A luta: o Artilheiro só tem a Explosão (área em volta dele) além do Atacar; o Velado bate e se cobre de Névoa. */
function danoNaNevoa(alvoMas: AlvoMasDoBloqueio | undefined): { vezesNaNevoa: number; tirado: number } {
  const artilheiroBase = lutador(ARTILHEIRO, 400)
  const artilheiro = comAs(artilheiroBase, [
    tecnica('Explosão', artilheiroBase, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2 } }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30) })),
  ])
  const veladoBase = lutador(VELADO, 500)
  const veu: Efeito = { tipo: 'selo', nome: 'Névoa', duracao: 3, em: 'quemUsa', propria: nevoa(alvoMas) }
  const velado = comAs(veladoBase, [tecnica('Golpe Velado', veladoBase, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 45), efeitos: [veu] }))])
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: artilheiro, lado: 'a' }, { ficha: velado, lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES })
  let vezesNaNevoa = 0
  let tirado = 0
  while (luta.resumo() === null) {
    const naNevoa = selosChamados(luta, 'Névoa').length > 0
    const antes = hpDe(luta, VELADO)
    luta.passo()
    if (!naNevoa) continue
    vezesNaNevoa++
    tirado += antes - hpDe(luta, VELADO)
  }
  return { vezesNaNevoa, tirado }
}

// ─── LC-2 nº 5: o Ajustar na condição da peça ────────────────────────────────

const ENVENENADO = daFabrica('envenenado')
const VENENO_DA_VEZ = 3
const VENENO_AJUSTADO = 9

const ENVENENADOR = 'Envenenador'
const ALVO = 'Alvo'

/** As peças do Envenenado com a vida por vez trocada para 9. */
const PECAS_DE_9 = ENVENENADO.pecas.map((peca) => (peca.tipo === 'vez' ? { ...peca, v: VENENO_AJUSTADO } : peca))
/** LC-3c (parte 5): a Gosma, criada na peça ("+ Criar condição nova"): o Envenenado de 9 por pilha, com outro nome. */
const GOSMA: CondicaoNaHabilidade = { nome: 'Gosma', cor: ENVENENADO.cor, simbolo: ENVENENADO.simbolo, tipo: ENVENENADO.tipo, pecas: PECAS_DE_9, prazo: ENVENENADO.prazo, saidas: ENVENENADO.saidas }

/** A luta: o Envenenador bate com o Corte Sujo, cuja Pergunta põe o Envenenado (o de fábrica, ou o ajustado para 9) ou a Gosma criada na peça. */
function tiquesDoVeneno(como: 'fabrica' | 'ajustado' | 'criada'): number[] {
  const condicao: CondicaoDaPeca =
    como === 'criada'
      ? { nome: GOSMA.nome, turnos: 2, propria: GOSMA }
      : { nome: ENVENENADO.nome, turnos: 2, ...(como === 'ajustado' ? { ajuste: { rotulo: 'Corte Sujo', pecas: PECAS_DE_9 } } : {}) }
  const envenenadorBase = lutador(ENVENENADOR, 400)
  const envenenador = comAs(envenenadorBase, [
    tecnica('Corte Sujo', envenenadorBase, (golpe) => ({
      ...golpe,
      custos: [],
      teste: { tipo: 'naoErra' },
      dano: comDano(golpe, 30),
      pecas: [{ tipo: 'pergunta', npc: 'primeira', perguntas: [{ texto: 'Como corta?', respostas: [{ nome: 'Sujo', dano: 0, condicao, perfuracao: 0 }, { nome: 'Limpo', dano: 0, perfuracao: 0 }] }] }],
    })),
  ])
  const alvo = lutador(ALVO, 500)
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: envenenador, lado: 'a' }, { ficha: alvo, lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES })
  const tiques: number[] = []
  while (luta.resumo() === null) {
    const venenos = selosChamados(luta, condicao.nome)
    const antes = hpDe(luta, ALVO)
    const passo = luta.passo()
    const depois = hpDe(luta, ALVO)
    // O tique que derruba tira só o que restava: fica de fora da conta por pilha.
    if (passo?.tipo === 'passiva' && passo.pedido.tipo === 'lembrete' && venenos.includes(passo.pedido.cartaoId) && depois > 0) tiques.push(antes - depois)
  }
  return tiques
}

describe('as condições da LC na luta de teste (M0, lacunas do auditor do bloco 2)', () => {
  it('LC item 1: na Névoa, a área da Explosão tira dano; com "a área também não pega", não tira nada', () => {
    const areaPega = danoNaNevoa(undefined)
    expect(areaPega.vezesNaNevoa).toBeGreaterThan(0)
    expect(areaPega.tirado).toBeGreaterThan(0)

    const areaNaoPega = danoNaNevoa({ area: false })
    expect(areaNaoPega.vezesNaNevoa).toBeGreaterThan(0)
    expect(areaNaoPega.tirado).toBe(0)
  })

  it('LC-2 nº 5: o Envenenado ajustado na Pergunta tira 9 por pilha na vez; o de fábrica, 3', () => {
    const deFabrica = tiquesDoVeneno('fabrica')
    expect(deFabrica.length).toBeGreaterThan(0)
    expect(deFabrica.every((tique) => tique > 0 && tique % VENENO_DA_VEZ === 0)).toBe(true)

    const ajustado = tiquesDoVeneno('ajustado')
    expect(ajustado.length).toBeGreaterThan(0)
    expect(ajustado.every((tique) => tique > 0 && tique % VENENO_AJUSTADO === 0)).toBe(true)
    expect(ajustado.reduce((soma, tique) => soma + tique, 0)).toBeGreaterThan(deFabrica.reduce((soma, tique) => soma + tique, 0))
  })

  it('LC-3c (parte 5): a Gosma criada na Pergunta ("+ Criar condição nova" na peça) tira 9 por pilha na vez', () => {
    const criada = tiquesDoVeneno('criada')
    expect(criada.length).toBeGreaterThan(0)
    expect(criada.every((tique) => tique > 0 && tique % VENENO_AJUSTADO === 0)).toBe(true)
  })
})
