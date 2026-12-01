/**
 * AS CONDIÇÕES DO MESTRE NO BALANCEADOR (B4 do balanceador completo, PLANO §2.6 e §3.1; aviso do laboratório §5): a
 * técnica que põe a condição criada no catálogo ("Ferida Aberta", Efeito na vez 5). Com a opção `condicoesDoMestre`
 * ligada, a mesa do treino oferece o catálogo do pedido por `catalogoDeCondicoes` e a ferida tira 5 no começo da vez de
 * quem a carrega; desligada, a condição entra só pelo nome e não tira nada. No balanço, a opção desligada muda o
 * resultado e aparece em "Desligado por você".
 */
import { describe, expect, it } from 'vitest'
import { bastiao, CONDICOES_DO_LABORATORIO, FERIDA_ABERTA, mira, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { rodarBalanco } from './balanceador'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const LUTADORES = lutadoresDe([
  { ficha: mira.ficha, lado: 'a' },
  { ficha: bastiao.ficha, lado: 'b' },
])
const LIGADA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false }
const DESLIGADA: OpcoesDoRobo = { ...LIGADA, condicoesDoMestre: false }

function hpDoBastiao(luta: LutaEmAndamento): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === bastiao.ficha.nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error('sem a vida do Bastião')
  return vida.atual
}

/** A luta inteira: quantas vezes a Ferida Aberta entrou e quanto cada "Aplicar" dela tirou do Bastião. */
function feridasNaLuta(opcoes: OpcoesDoRobo): { postas: number; tirou: number[] } {
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: LUTADORES, semente: 7, opcoes, catalogo: CONDICOES_DO_LABORATORIO })
  const postas = new Set<string>()
  const tirou: number[] = []
  while (luta.resumo() === null) {
    const feridas = (luta.cena().turnos.selos ?? []).filter((selo) => selo.nome.startsWith(FERIDA_ABERTA.nome)).map((selo) => selo.id)
    for (const id of feridas) postas.add(id)
    const antes = hpDoBastiao(luta)
    const passo = luta.passo()
    if (passo?.tipo === 'passiva' && passo.pedido.tipo === 'lembrete' && feridas.includes(passo.pedido.cartaoId)) tirou.push(antes - hpDoBastiao(luta))
  }
  return { postas: postas.size, tirou }
}

describe('as condições do mestre no treino (B4)', () => {
  it('a Ferida Aberta do catálogo tira 5 com a opção ligada e só o nome vale com ela desligada; no balanço, desligar muda o resultado', () => {
    const ligada = feridasNaLuta(LIGADA)
    expect(ligada.postas).toBeGreaterThan(0)
    expect(ligada.tirou.length).toBeGreaterThan(0)
    expect(ligada.tirou.every((tirado) => tirado === 5)).toBe(true)

    const desligada = feridasNaLuta(DESLIGADA)
    expect(desligada.postas).toBeGreaterThan(0)
    expect(desligada.tirou).toEqual([])

    const pedido = { sistema: SISTEMA_DO_LABORATORIO, lutadores: LUTADORES, semente: 3, n: 5, catalogo: CONDICOES_DO_LABORATORIO }
    const comAs = rodarBalanco({ ...pedido, opcoes: LIGADA })
    const soONome = rodarBalanco({ ...pedido, opcoes: DESLIGADA })
    const sofrido = (balanco: typeof comAs) => balanco.vagas.find((vaga) => vaga.nome === bastiao.ficha.nome)?.danoSofrido ?? 0
    expect(sofrido(comAs)).toBeGreaterThan(sofrido(soONome))
    // B7d (a): o Mapa ligado por padrão (era desligado da B7 à B7c), então não aparece em "Desligado por você".
    expect(soONome.cobertura.desligadas).toEqual(['Invocação', 'Condições do mestre'])
    expect(comAs.cobertura.desligadas).toEqual(['Invocação'])
  })
})
