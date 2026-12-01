// @vitest-environment node
/**
 * L6 do laboratório (PRO e ACO, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6), o caso do robô (regra do dono: toda
 * mecânica nova entra no balanceador; linhas `soMiraQuemPos`, `naoQuemPos` e `acoes` em `coberturaDoRobo.ts`):
 *  1. o Bastião Provocador provoca a Rosa: enquanto o Provocado (forte) dura, a vez da Rosa nunca tira vida da Clériga ferida
 *     (o alvo de sempre, a mais ferida) e bate no Bastião; com o leve, a Rosa ainda mira a Clériga, com desvantagem.
 *  2. a Inspirar Pressa da Clériga: quem começa a vez com a Pressa gasta 2 Simples nela.
 *  3. L6d (h): o caído não reage ao Erguer (a regra do host, `reacaoDasPecas`, vale no robô).
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { cartaDaVez } from '../batalha/turnos'
import { bastiaoProvocador, cleriga, comAs, encantar, erguer, inspirarPressa, morvath, provocar, PROVOCADO_LEVE, recruta, rosa, SISTEMA_DO_LABORATORIO, brakka, yume } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3012
const LUTAS = 5

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

/** A vez de agora é de `nome`, e ele começa o passo com um selo que começa com `selo`? */
function vezDeComSelo(luta: LutaEmAndamento, nome: string | null, selo: string): { nome: string; vezId: string } | null {
  const { turnos } = luta.cena()
  const vez = cartaDaVez(turnos)
  const dono = vez === null ? undefined : luta.mesa().personagens().find((personagem) => personagem.id === vez.personagemId)
  if (vez === null || dono === undefined || (nome !== null && dono.nome !== nome)) return null
  return (turnos.selos ?? []).some((umSelo) => umSelo.tokenId === vez.tokenId && umSelo.nome.startsWith(selo)) ? { nome: dono.nome, vezId: vez.id } : null
}

/** L6f: a vez de agora é a carta do bando com um erguido (o Brakka erguido pelo Morvath)? O nome dele. */
function erguidoNaVezDoBando(luta: LutaEmAndamento): string | null {
  const { turnos } = luta.cena()
  const bando = cartaDaVez(turnos)?.bando
  const membro = bando === undefined ? undefined : (turnos.invocados ?? []).find((invocado) => invocado.donoTokenId === bando.donoTokenId && invocado.erguido !== undefined)
  return membro === undefined ? null : (luta.mesa().personagens().find((personagem) => personagem.id === membro.personagemId)?.nome ?? null)
}

/** Os nomes de quem tem agora um selo que começa com `selo`. */
function nomesComSelo(luta: LutaEmAndamento, selo: string): string[] {
  const { turnos } = luta.cena()
  const tokens = new Set((turnos.selos ?? []).filter((umSelo) => umSelo.nome.startsWith(selo)).map((umSelo) => umSelo.tokenId))
  const ids = new Set(turnos.cartas.filter((carta) => tokens.has(carta.tokenId)).map((carta) => carta.personagemId))
  return luta.mesa().personagens().filter((personagem) => ids.has(personagem.id)).map((personagem) => personagem.nome)
}

/** A Clériga ferida (250 de 500): a mais ferida, o alvo que a Rosa escolheria sem o Provocar. */
const clerigaFerida: Personagem = { ...cleriga.ficha, recursos: { ...cleriga.ficha.recursos, hp: 250 } }

describe('L6 do laboratório: o robô e o controle', () => {
  it('PRO: provocada pelo Bastião, a Rosa não tira vida da Clériga e bate nele; com o leve, mira a Clériga com desvantagem', () => {
    let vezesProvocada = 0
    let tirouDaCleriga = 0
    let tirouDoBastiao = 0
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: bastiaoProvocador.ficha, lado: 'a' }, { ficha: clerigaFerida, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      while (luta.resumo() === null) {
        const provocada = vezDeComSelo(luta, 'Rosa', 'Provocado') !== null
        const antes = { cleriga: hpDe(luta, 'Clériga'), bastiao: hpDe(luta, 'Bastião Provocador') }
        luta.passo()
        if (!provocada) continue
        vezesProvocada++
        tirouDaCleriga += Math.max(0, antes.cleriga - hpDe(luta, 'Clériga'))
        tirouDoBastiao += Math.max(0, antes.bastiao - hpDe(luta, 'Bastião Provocador'))
      }
    }
    expect(vezesProvocada).toBeGreaterThan(0)
    expect(tirouDaCleriga).toBe(0)
    expect(tirouDoBastiao).toBeGreaterThan(0)

    // O leve: a Rosa segue no alvo de sempre (a Clériga), e a reação dela sai com vantagem ("ataca com desvantagem").
    const bastiaoLeve: Personagem = { ...bastiaoProvocador.ficha, abas: { ...bastiaoProvocador.ficha.abas, [ABA_DAS_TECNICAS]: [provocar(bastiaoProvocador.ficha, PROVOCADO_LEVE)] } }
    let comDesvantagem = false
    for (let n = 0; n < LUTAS && !comDesvantagem; n++) {
      const lutadores = lutadoresDe([{ ficha: bastiaoLeve, lado: 'a' }, { ficha: clerigaFerida, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      while (luta.resumo() === null && !comDesvantagem) {
        luta.passo()
        comDesvantagem = luta.cena().registro.some((linha) => linha.texto.includes('Provocado (leve): ataca com desvantagem'))
      }
    }
    expect(comDesvantagem).toBe(true)
  }, 120_000)

  it('ACO: quem começa a vez com a Pressa da Inspirar Pressa gasta 2 Simples nela', () => {
    const clerigaComPressa = comAs(cleriga.ficha, [inspirarPressa(cleriga.ficha)])
    let vezesComPressa = 0
    let maisSimples = 0
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: clerigaComPressa, lado: 'a' }, { ficha: rosa.ficha, lado: 'a' }, { ficha: brakka.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      // As vezes que começaram com a Pressa (rodada e carta) e as Simples que cada uma gastou.
      const gastasNaVez = new Map<string, number>()
      while (luta.resumo() === null) {
        const { turnos } = luta.cena()
        const vez = cartaDaVez(turnos)
        const chave = vez === null ? null : `${turnos.rodada}:${vez.id}`
        if (chave !== null && vezDeComSelo(luta, null, 'Pressa') !== null && !gastasNaVez.has(chave)) gastasNaVez.set(chave, 0)
        luta.passo()
        if (vez === null || chave === null || !gastasNaVez.has(chave)) continue
        gastasNaVez.set(chave, Math.max(gastasNaVez.get(chave) ?? 0, luta.cena().turnos.gastos[vez.id]?.simples ?? 0))
      }
      vezesComPressa += gastasNaVez.size
      maisSimples += [...gastasNaVez.values()].filter((simples) => simples >= 2).length
    }
    expect(vezesComPressa).toBeGreaterThan(0)
    expect(maisSimples).toBeGreaterThan(0)
  }, 120_000)

  it('LAD: o robô encanta e ergue; o encantado bate no antigo colega e volta no prazo, o erguido luta pelo Morvath; o placar fecha', () => {
    const LUTAS_DO_LAD = 20
    const yumeQueEncanta = comAs(yume.ficha, [encantar(yume.ficha)])
    const morvathQueErgue = comAs(morvath.ficha, [erguer(morvath.ficha)])
    const ladoA = ['Yume', 'Morvath']
    const ladoB = ['Rosa', 'Brakka', 'Recruta']
    const vidaDe = (luta: LutaEmAndamento, nomes: readonly string[]): number => nomes.reduce((soma, nome) => soma + hpDe(luta, nome), 0)
    const placar = { a: 0, b: 0, outros: 0 }
    const conta = { encantar: 0, erguer: 0, vezesEncantado: 0, tirouDeAEncantado: 0, tirouDeBEncantado: 0, voltas: 0, vezesErguido: 0, tirouDeAErguido: 0, linhasDoErguido: 0, tirouDoEncantadoPeloColega: 0 }
    for (let n = 0; n < LUTAS_DO_LAD; n++) {
      const lutadores = lutadoresDe([{ ficha: yumeQueEncanta, lado: 'a' }, { ficha: morvathQueErgue, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }, { ficha: brakka.ficha, lado: 'b' }, { ficha: recruta.ficha, lado: 'b' }])
      // B9 (01/12): com a Esperta (o padrão novo do balanceador), o antigo colega tirou 0 de vida do encantado nas 20 lutas
      // (o alvo dela passa pelo abate e pelo dano esperado, não pelo mais ferido em %): o caso mede o lado de agora (L6c), não
      // a escolha do alvo, então joga com a Simples, como antes da B9 (como o `mapa: false` da B7d).
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: { ...OPCOES_DO_BALANCEADOR, estrategia: 'simples' } })
      const jaEncantados = new Set<string>()
      while (luta.resumo() === null) {
        const encantado = vezDeComSelo(luta, null, 'Encantado')
        // L6f: o erguido não tem mais carta própria; joga na carta do bando do Morvath.
        const erguido = erguidoNaVezDoBando(luta)
        const linhasAntes = new Set(luta.cena().registro.map((linha) => linha.id))
        const vez = cartaDaVez(luta.cena().turnos)
        // L6c: na vez do antigo colega (do Lado B, de pé, sem o selo), quanto ele tira de quem está encantado agora.
        const daVez = vez === null ? undefined : luta.mesa().personagens().find((personagem) => personagem.id === vez.personagemId)?.nome
        const encantadosAgora = nomesComSelo(luta, 'Encantado')
        const doColega = encantado === null && daVez !== undefined && ladoB.includes(daVez) && encantadosAgora.length > 0
        const antes = { a: vidaDe(luta, ladoA), b: vidaDe(luta, ladoB), encantados: vidaDe(luta, encantadosAgora) }
        luta.passo()
        if (doColega) conta.tirouDoEncantadoPeloColega += Math.max(0, antes.encantados - vidaDe(luta, encantadosAgora))
        const tirouDeA = Math.max(0, antes.a - vidaDe(luta, ladoA))
        if (encantado !== null && vez !== null) {
          jaEncantados.add(vez.tokenId)
          conta.vezesEncantado++
          conta.tirouDeAEncantado += tirouDeA
          conta.tirouDeBEncantado += Math.max(0, antes.b - vidaDe(luta, ladoB))
        } else if (erguido !== null) {
          conta.vezesErguido++
          conta.tirouDeAErguido += tirouDeA
          conta.linhasDoErguido += luta.cena().registro.filter((linha) => !linhasAntes.has(linha.id) && linha.texto.startsWith(`${erguido} `)).length
        }
        // O prazo: o encantado de antes sem o Encantado volta ao lado dele (o lado sai do selo, `quemLutaPeloDono`).
        const selos = luta.cena().turnos.selos ?? []
        for (const tokenId of jaEncantados) {
          if (selos.some((umSelo) => umSelo.tokenId === tokenId && umSelo.nome.startsWith('Encantado'))) continue
          jaEncantados.delete(tokenId)
          conta.voltas++
        }
      }
      const resumo = luta.resumo()
      if (resumo === null) throw new Error('a luta não acabou')
      conta.encantar += resumo.registro.filter((linha) => linha.includes('Encantar')).length
      conta.erguer += resumo.registro.filter((linha) => /Erguer(?! Esqueleto)/.test(linha)).length
      if (resumo.fim.tipo === 'vitoria') placar[resumo.fim.vencedor]++
      else placar.outros++
    }
    expect(conta.encantar).toBeGreaterThan(0)
    expect(conta.erguer).toBeGreaterThan(0)
    // Encantado: não tira vida do lado da Yume e bate no antigo colega; no prazo, o Encantado sai e ele volta ao lado dele.
    expect(conta.vezesEncantado).toBeGreaterThan(0)
    expect(conta.tirouDeAEncantado).toBe(0)
    expect(conta.tirouDeBEncantado).toBeGreaterThan(0)
    expect(conta.voltas).toBeGreaterThan(0)
    // L6c: o antigo colega mira o encantado pelo lado de agora (o alvo sugerido lê `ladoNaBatalha`, a regra do host).
    expect.soft(conta.tirouDoEncantadoPeloColega, 'o antigo colega tira vida do encantado').toBeGreaterThan(0)
    // Erguido: luta pelo Morvath até o fim (nunca tira vida do lado dele). L6f: na carta do bando, e o robô o joga lá.
    expect(conta.vezesErguido).toBeGreaterThan(0)
    expect(conta.linhasDoErguido, 'o robô do bando joga o erguido').toBeGreaterThan(0)
    expect(conta.tirouDeAErguido).toBe(0)
    // O placar fecha: as 20 lutas acabam, e o tempo não leva nenhuma (o lado do erguido não fica "de pé" só com ele).
    expect(placar.a + placar.b + placar.outros).toBe(LUTAS_DO_LAD)
    expect(placar.outros).toBe(0)
  }, 300_000)

  it('LAD (L6d, h): o caído não reage ao Erguer do robô; toda linha do Erguer sai "sem reação" e levanta o caído', () => {
    const morvathQueErgue = comAs(morvath.ficha, [erguer(morvath.ficha)])
    const linhasDoErguer: string[] = []
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: morvathQueErgue, lado: 'a' }, { ficha: yume.ficha, lado: 'a' }, { ficha: brakka.ficha, lado: 'b' }, { ficha: recruta.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      while (luta.resumo() === null) luta.passo()
      const resumo = luta.resumo()
      if (resumo === null) throw new Error('a luta não acabou')
      linhasDoErguer.push(...resumo.registro.filter((linha) => /Erguer(?! Esqueleto)/.test(linha)))
    }
    expect(linhasDoErguer.length).toBeGreaterThan(0)
    expect(linhasDoErguer.filter((linha) => !linha.includes('sem reação') || !linha.includes('levantou com'))).toEqual([])
  }, 120_000)
})
