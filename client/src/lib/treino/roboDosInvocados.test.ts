/**
 * L2 parte 2 (laboratório de mecânicas §6, L2, teste 3): o robô do treino INVOCA. Kael (Espírito 50) com a Armadura
 * Viva da peça v8 (vida "Espírito x 3" = 150, 2 por uso, no máximo 2, desvia sozinho com d20 + 5) contra 2
 * Marinheiros, 20 lutas com as opções do balanceador (`OPCOES_DO_TREINO`): ele invoca, o bando golpeia na carta dele e
 * o dano das Armaduras soma na linha do Kael (a linha delas fica em 0). A mesma semente dá a mesma luta. Com a opção
 * desligada (`OPCOES_DE_HOJE`, o site), ninguém invoca e o registro é o de antes da L2, letra por letra (os números
 * foram gravados em 29/11/2026 com o robô de HEAD efc3d3c7, antes desta parte). Dados inventados; 2 testes.
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { hashEstavel } from '../itens/conversao/comum'
import { kael } from '../laboratorio/personas.testkit'
import { numeroDaFicha, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, lutaAutomatica, lutaContada, type LutaEmAndamento, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DE_HOJE, OPCOES_DO_TREINO, type OpcoesDoRobo } from './opcoesDoRobo'

const ARMADURA_V8: MecanicaGuardada = {
  versao: 8,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Armadura', vida: { formula: 'Espírito x 3' }, dano: 40, casas: 3, max: 2, concentracao: 0, ultra: false, carga: 3, porUso: 2, reage: { mod: 5 } }],
}

const ARMADURA_VIVA: CartaoDaFicha = {
  id: 'tec_armadura_viva_do_robo',
  nome: 'Armadura Viva',
  campos: camposComTextoGerado({}, ARMADURA_V8, SISTEMA_DO_TESTE, 'tecnica'),
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: ARMADURA_V8,
}

/** 20 lutas passo a passo e mais 20 contadas (~9 s numa máquina carregada): acima dos 5 s de sempre do vitest. */
const TEMPO_DAS_20_LUTAS_MS = 60_000

const KAEL: Personagem = { ...kael.ficha, abas: { ...kael.ficha.abas, [ABA_DAS_TECNICAS]: [ARMADURA_VIVA] } }

function pedido(semente: number, opcoes: OpcoesDoRobo): PedidoDeLuta {
  return { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: KAEL, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }, { ficha: MARINHEIRO, lado: 'b' }]), semente, opcoes }
}

/** A Armadura Viva com o Ultra da peça v8 (carga 3, 3 vezes o comum, "Colosso"), como o editor grava com "Tem Ultra". */
const ARMADURA_COM_ULTRA: MecanicaGuardada = {
  versao: 8,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Armadura', vida: { formula: 'Espírito x 3' }, dano: 40, casas: 3, max: 2, concentracao: 0, ultra: true, carga: 3, porUso: 2, reage: { mod: 5 }, ultraForca: { vezes: 3 }, ultraNome: 'Colosso' }],
}
const KAEL_COM_ULTRA: Personagem = { ...KAEL, abas: { ...KAEL.abas, [ABA_DAS_TECNICAS]: [{ ...ARMADURA_VIVA, mecanica: ARMADURA_COM_ULTRA }] } }

/** Uma ficha do Lado A contra 1 Marinheiro, com as opções do balanceador. */
function contraUmMarinheiro(ficha: Personagem, semente: number): PedidoDeLuta {
  return { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), semente, opcoes: OPCOES_DO_TREINO }
}

/** HP + Escudo do Lado B (os 2 Marinheiros), como os contadores do balanceador contam. */
function defesaDoLadoB(luta: LutaEmAndamento): number {
  const mesa = luta.mesa()
  const recurso = recursoDeVida(mesa.sistema())
  return mesa
    .vagas()
    .filter((vaga) => vaga.lado === 'b')
    .reduce((soma, vaga) => {
      const copia = mesa.personagens().find((personagem) => personagem.id === vaga.personagemId)
      if (copia === undefined || recurso === null) return soma
      return soma + (vidaDoPersonagem(copia, recurso)?.atual ?? 0) + Math.max(0, numeroDaFicha(copia.recursos, 'escudo') || 0)
    }, 0)
}

describe('o robô dos invocados no treino (L2)', () => {
  it('Kael contra 2 Marinheiros, 20 lutas: ele invoca, o bando golpeia e o dano das Armaduras soma na linha do Kael', () => {
    let golpesDoBando = 0
    for (let semente = 1; semente <= 20; semente += 1) {
      const luta = comecarLuta(pedido(semente, OPCOES_DO_TREINO))
      let nasceram = 0
      let danoDoBando = 0
      let vidaDaArmadura: number | null = null
      while (luta.resumo() === null) {
        const antes = defesaDoLadoB(luta)
        const passo = luta.passo()
        if (passo?.tipo === 'invocar') {
          nasceram += passo.postos
          const armadura = luta.mesa().personagens().find((personagem) => personagem.combate?.invocadoPor !== undefined)
          const recurso = recursoDeVida(SISTEMA_DO_TESTE)
          if (armadura !== undefined && recurso !== null) vidaDaArmadura ??= vidaDoPersonagem(armadura, recurso)?.maximo ?? null
        }
        if (passo?.tipo === 'bando') {
          golpesDoBando += 1
          danoDoBando += antes - defesaDoLadoB(luta)
        }
      }
      // "2 por uso", com a vida da fórmula lida na ficha de quem invoca (Espírito 50 x 3).
      expect(nasceram).toBeGreaterThanOrEqual(2)
      expect(vidaDaArmadura).toBe(150)

      // A luta contada (a do balanceador) com a mesma semente: a invocação nas "mais usadas" do Kael e o dano do bando na linha dele.
      const contada = lutaContada(pedido(semente, OPCOES_DO_TREINO))
      const doKael = contada.contadores.find((contador) => contador.vaga === 'a1')
      expect(doKael?.usos[ARMADURA_VIVA.id] ?? 0).toBeGreaterThan(0)
      expect(doKael?.danoCausado ?? 0).toBeGreaterThanOrEqual(danoDoBando)
      const dasArmaduras = contada.contadores.filter((contador) => /^a1i\d+$/.test(contador.vaga))
      expect(dasArmaduras.length).toBeGreaterThanOrEqual(2)
      expect(dasArmaduras.map((contador) => contador.danoCausado)).toEqual(dasArmaduras.map(() => 0))
    }
    expect(golpesDoBando).toBeGreaterThan(0)

    // A mesma semente dá a mesma luta, invocação e bando inclusos.
    expect(lutaAutomatica(pedido(7, OPCOES_DO_TREINO)).registro).toEqual(lutaAutomatica(pedido(7, OPCOES_DO_TREINO)).registro)
  }, TEMPO_DAS_20_LUTAS_MS)

  it('Ultra: com as Armaduras em campo, Kael concentra até a carga 3 e chama o Colosso, e os comuns saem', () => {
    const lutas = [1, 2, 3, 4, 5].map((semente) => lutaAutomatica(contraUmMarinheiro(KAEL_COM_ULTRA, semente)).registro)
    for (const registro of lutas) {
      const colosso = registro.findIndex((linha) => linha.includes('Kael invocou 1 Colosso com Armadura Viva'))
      // A carga sobe vez a vez (a 3ª sem gastar ação) e o Colosso sai na mesma vez da 3ª.
      expect(colosso).toBeGreaterThan(registro.findIndex((linha) => linha.includes('Kael concentrou (carga 3, sem gastar ação)')))
      expect(registro.findIndex((linha) => linha.includes('Kael concentrou (carga 3'))).toBeGreaterThan(registro.findIndex((linha) => linha.includes('Kael concentrou (carga 2)')))
      expect(registro.some((linha) => /Colosso entrou no mapa · Armadura .*sa(iu|íram) do mapa/.test(linha))).toBe(true)
    }
  }, TEMPO_DAS_20_LUTAS_MS)

  it('o robô bate no invocado que cai em até 2 golpes: a Armadura cai e Kael invoca de novo (mais que o máximo por luta)', () => {
    for (const semente of [1, 2, 3]) {
      const luta = comecarLuta(contraUmMarinheiro(kael.ficha, semente))
      let invocacoes = 0
      let caiuAntesDaSegunda = false
      while (luta.resumo() === null) {
        const passo = luta.passo()
        if (passo?.tipo === 'invocar') invocacoes += 1
        if (passo?.tipo === 'agir' && invocacoes === 1 && luta.cena().registro.some((linha) => /Armadura.* saiu do mapa/.test(linha.texto))) caiuAntesDaSegunda = true
      }
      // A peça do Kael do laboratório é "no máximo 1": antes, ele invocava 1 vez por luta, porque o Marinheiro só batia nele.
      expect(caiuAntesDaSegunda).toBe(true)
      expect(invocacoes).toBeGreaterThanOrEqual(2)
    }
  }, TEMPO_DAS_20_LUTAS_MS)

  it('com a opção desligada (o robô do site), ninguém invoca e o registro é o de antes da L2, letra por letra', () => {
    const resumo = lutaAutomatica(pedido(7, OPCOES_DE_HOJE))
    expect(resumo.registro.filter((linha) => linha.includes('invocou'))).toEqual([])
    expect({ linhas: resumo.registro.length, hash: hashEstavel(JSON.stringify(resumo.registro)) }).toEqual({ linhas: 25, hash: '6532f163d98a250d' })
  })
})
