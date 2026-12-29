/**
 * O robô com a peça "De pé" (pedido de 28/12/2026): 200 lutas de semente fixa com a técnica e 200 sem. Nenhuma trava na
 * pergunta da queda, ninguém fica de pé além dos turnos da peça, e a técnica ajuda quem a tem sem virar vitória certa.
 */
import { describe, expect, it } from 'vitest'
import { comOsRequisitosDoModelo } from '../../components/batalha/editor/requisitosDoCartao'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA } from '../batalha/mecanica/modelosDaQueda'
import { guardarMecanica } from '../batalha/mecanica/modelos'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { novoCartao, type Personagem } from '../personagem'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'

const LUTAS = 200
/** O modelo segura 3 turnos: a vez em que ativou não conta, então o selo passa no máximo por 3 vezes da ficha. */
const TURNOS_DO_MODELO = 3
const PASSOS_MAX = 3_000

function comATecnica(ficha: Personagem): Personagem {
  const mecanica = guardarMecanica(mecanicaDoModeloDaQueda('segurarAQueda', SISTEMA_DO_TESTE))
  const base = novoCartao('Última Força')
  const cartao = comOsRequisitosDoModelo({ ...base, mecanica, campos: camposComTextoGerado(base.campos, mecanica, SISTEMA_DO_TESTE, 'tecnica') }, MODELOS_DA_QUEDA[0]?.requisitos ?? [])
  return { ...ficha, abas: { ...ficha.abas, [ABA_DAS_TECNICAS]: [...(ficha.abas[ABA_DAS_TECNICAS] ?? []), cartao] } }
}

interface Conta {
  vitorias: number
  ativou: number
  semFim: number
  maisTurnos: number
}

/** `LUTAS` lutas do Zé contra o Marinheiro, passo a passo, contando por quantas vezes dele o selo durou. */
function lutar(doZe: Personagem): Conta {
  const conta: Conta = { vitorias: 0, ativou: 0, semFim: 0, maisTurnos: 0 }
  for (let semente = 1; semente <= LUTAS; semente += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: doZe, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), semente })
    let passos = 0
    let turnosDePe = 0
    while (luta.fim() === null && passos < PASSOS_MAX) {
      const feito = luta.passo()
      passos += 1
      if (feito?.tipo === 'queda' && feito.pedido.cartaoId !== null) conta.ativou += 1
      if (feito?.tipo !== 'passarVez') continue
      const { turnos } = luta.cena()
      const deQuem = turnos.cartas.find((carta) => carta.id === turnos.vez)?.tokenId
      if ((turnos.selos ?? []).some((selo) => selo.dePe !== undefined && selo.tokenId === deQuem)) turnosDePe += 1
      conta.maisTurnos = Math.max(conta.maisTurnos, turnosDePe)
    }
    const fim = luta.fim()
    if (fim === null) conta.semFim += 1
    else if (luta.resumo()?.lutadores.some((lutador) => lutador.lado === 'b' && (lutador.vida?.atual ?? 1) <= 0) === true) conta.vitorias += 1
  }
  return conta
}

describe('200 lutas com e sem a técnica que segura a queda', () => {
  it('todas acabam, ninguém fica de pé além da conta, e quem tem a técnica ganha mais vezes', () => {
    const forca = 75
    const sem = lutar(ze(forca))
    const com = lutar(comATecnica(ze(forca)))
    expect([sem.semFim, com.semFim, sem.ativou, sem.maisTurnos]).toEqual([0, 0, 0, 0])
    expect(com.ativou).toBeGreaterThan(20)
    expect(com.maisTurnos).toBeGreaterThan(0)
    expect(com.maisTurnos).toBeLessThanOrEqual(TURNOS_DO_MODELO)
    expect(com.vitorias).toBeGreaterThan(sem.vitorias)
    expect(com.vitorias).toBeLessThan(LUTAS)
  }, 120_000)
})
