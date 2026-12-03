// @vitest-environment node
/**
 * L6g do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6f" (a)), o caso do robô (regra do
 * dono: toda mecânica nova entra no balanceador; linha `bando` em `COBERTURA_DO_REVIVER`, `coberturaDoRobo.ts`): com o
 * "Entra no bando de quem ergueu" DESLIGADO na peça Reviver do Erguer, o robô ergue o caído e ele joga pela carta própria,
 * com o Erguido, do lado do Morvath (nunca tira vida do lado dele); ninguém entra no bando. Arquivo à parte do
 * `roboDoControle.test.ts` (trilha do Balanceador) para não mexer no caso LAD deles.
 */
import { describe, expect, it } from 'vitest'
import type { BandoDoErguido } from '../batalha/mecanica/modelo'
import { cartaDaVez } from '../batalha/turnos'
import { brakka, comAs, ERGUIDO, morvath, recruta, rosa, SISTEMA_DO_LABORATORIO, tecnica, yume } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3012
const LUTAS = 10

/** O Erguer do Morvath (o da persona) com o "Entra no bando de quem ergueu" trocado. */
function erguerCom(bando: BandoDoErguido): CartaoDaFicha {
  return tecnica('Erguer', morvath.ficha, (reviver) => ({
    ...reviver,
    custos: [],
    alvo: { ...reviver.alvo, quem: 'inimigos', alcance: 12 },
    efeitos: [...reviver.efeitos.map((efeito) => (efeito.tipo === 'reviver' ? { ...efeito, bando } : efeito)), { tipo: 'selo', nome: ERGUIDO.nome, duracao: 'ateTirar', propria: ERGUIDO }],
  }), 'reviver')
}

function vidaDe(luta: LutaEmAndamento, nomes: readonly string[]): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  return nomes.reduce((soma, nome) => {
    const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
    const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
    return soma + (vida?.atual ?? 0)
  }, 0)
}

/** A vez de agora é a carta PRÓPRIA de quem tem o Erguido? O nome dele. */
function erguidoNaCartaPropria(luta: LutaEmAndamento): string | null {
  const { turnos } = luta.cena()
  const vez = cartaDaVez(turnos)
  if (vez === null || vez.bando !== undefined) return null
  if (!(turnos.selos ?? []).some((selo) => selo.tokenId === vez.tokenId && selo.nome === ERGUIDO.nome)) return null
  return luta.mesa().personagens().find((personagem) => personagem.id === vez.personagemId)?.nome ?? null
}

describe('L6g: o robô e o "Entra no bando de quem ergueu" desligado', () => {
  it('o erguido joga pela carta própria, do lado do Morvath, e ninguém entra no bando', () => {
    const ladoA = ['Yume', 'Morvath']
    const morvathQueErgue = comAs(morvath.ficha, [erguerCom(false)])
    const conta = { erguer: 0, vezesNaCartaPropria: 0, linhasDoErguido: 0, tirouDeA: 0, passosComErguidoNoBando: 0 }
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: yume.ficha, lado: 'a' }, { ficha: morvathQueErgue, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }, { ficha: brakka.ficha, lado: 'b' }, { ficha: recruta.ficha, lado: 'b' }])
      // A Simples, como o caso LAD do roboDoControle: o caso mede onde o erguido joga, não a escolha do alvo.
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: { ...OPCOES_DO_BALANCEADOR, estrategia: 'simples' } })
      while (luta.resumo() === null) {
        const erguido = erguidoNaCartaPropria(luta)
        const linhasAntes = new Set(luta.cena().registro.map((linha) => linha.id))
        const antesA = vidaDe(luta, ladoA)
        luta.passo()
        if ((luta.cena().turnos.invocados ?? []).some((invocado) => invocado.erguido !== undefined)) conta.passosComErguidoNoBando++
        if (erguido === null) continue
        conta.vezesNaCartaPropria++
        conta.tirouDeA += Math.max(0, antesA - vidaDe(luta, ladoA))
        conta.linhasDoErguido += luta.cena().registro.filter((linha) => !linhasAntes.has(linha.id) && linha.texto.startsWith(`${erguido} `)).length
      }
      const resumo = luta.resumo()
      if (resumo === null) throw new Error('a luta não acabou')
      conta.erguer += resumo.registro.filter((linha) => /Erguer(?! Esqueleto)/.test(linha)).length
    }
    expect(conta.erguer, 'o robô ergue').toBeGreaterThan(0)
    expect(conta.passosComErguidoNoBando, 'com a opção desligada, ninguém entra no bando').toBe(0)
    expect(conta.vezesNaCartaPropria, 'o erguido joga pela carta própria').toBeGreaterThan(0)
    expect(conta.linhasDoErguido, 'o robô joga o erguido na carta dele').toBeGreaterThan(0)
    expect(conta.tirouDeA, 'luta pelo Morvath: nunca tira vida do lado dele').toBe(0)
  }, 300_000)
})
