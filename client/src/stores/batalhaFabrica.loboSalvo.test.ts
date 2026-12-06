// @vitest-environment node
/**
 * Transformações, rodada 2, Fechamento (docs/design/transformacoes/PLANO.md, pendência 30): o 1º dano do invocado sobrevive à
 * batalha salva. A batalha vai ao `batalha-em-andamento.json` (`textoDaBatalhaSalva`) e volta pelo "Retomar a batalha"
 * (`batalhaSalvaDoTexto` + `retomar`); a ficha temporária do Lobo fica na mesa, como as fichas salvas. Gravada antes do 1º golpe,
 * o `jaBateu: false` volta e o 1º golpe ainda troca o Golpe para 20; gravada depois, o `jaBateu: true` volta e o 2º golpe fica em 20.
 */
import { describe, expect, it } from 'vitest'
import { batalhaSalvaDoTexto, textoDaBatalhaSalva } from '../lib/batalha/batalhaSalva'
import { lerInvocacao, numeroNaFicha } from '../lib/batalha/invocacao'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import type { PecaInvocacao } from '../lib/batalha/mecanica/pecas'
import { camposComTextoGerado } from '../lib/batalha/mecanica/textoGerado'
import { cartaDaVez, combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import type { CartaoDaFicha, MecanicaGuardada } from '../lib/personagem'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DEPOIS = 20

function lobosDoZe(): CartaoDaFicha {
  const peca: PecaInvocacao = { tipo: 'invocacao', nome: 'Lobo', vida: 60, dano: DEPOIS, casas: 1, max: 2, concentracao: 0, ultra: false, carga: 3, primeiroDano: { formula: 'Percepção' } }
  const mecanica: MecanicaGuardada = { versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [peca] }
  return { id: 'tec_lobos_do_ze', nome: 'Lobos', campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_TESTE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

function mesaDoZe() {
  const lobos = lobosDoZe()
  const doZe = ze(60)
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: { ...doZe, abas: { ...doZe.abas, [ABA_DAS_TECNICAS]: [lobos] } }, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
  return { mesa, lobos }
}

type Mesa = ReturnType<typeof mesaDoZe>['mesa']

function lojaDa(mesa: Mesa) {
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const cena = () => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('sem a cena')
    return atual
  }
  return { loja, cena }
}

/** Grava a cena como o app grava e a devolve numa store nova sobre a mesma mesa (o "Retomar a batalha" depois de reabrir). */
function gravadaERetomada(mesa: Mesa, deAntes: ReturnType<typeof lojaDa>) {
  const texto = textoDaBatalhaSalva({ mesaId: 'mesa_do_teste', salvaEm: 1, cenas: { [CENA]: deAntes.cena() } })
  const lida = batalhaSalvaDoTexto(texto)
  if (!lida.ok) throw new Error(`a batalha salva não voltou: ${lida.motivo}`)
  const voltou = lida.salva.cenas[CENA]
  if (voltou === undefined) throw new Error('a cena não voltou')
  const nova = lojaDa(mesa)
  expect(nova.loja.getState().retomar(CENA, voltou), 'retomar').toBe(true)
  return nova
}

/** Passa a vez até a do bando e o Lobo golpeia o Marinheiro com o Golpe que a ficha temporária tem agora. */
function golpeDoLobo(mesa: Mesa, { loja, cena }: ReturnType<typeof lojaDa>, doMarinheiro: string) {
  for (let passe = 0; passe < 4 && cartaDaVez(cena().turnos)?.bando === undefined; passe += 1) loja.getState().passarVez(CENA)
  const doBando = cartaDaVez(cena().turnos)
  const lobo = (cena().turnos.invocados ?? [])[0]
  const golpe = mesa.personagens().find((personagem) => personagem.id === lobo?.personagemId)?.abas[ABA_DAS_TECNICAS]?.[0]
  if (doBando === null || doBando.bando === undefined || lobo === undefined || golpe === undefined) throw new Error('sem a vez do bando ou sem o Lobo')
  const usou = golpe.campos.dano
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpe.id, armaId: null, alvos: [{ tokenId: doMarinheiro, dano: Number(usou) }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agirComInvocado(CENA, { cartaId: doBando.id, rodada: cena().turnos.rodada }, lobo.tokenId, pedido), 'golpe do Lobo').toBe(true)
  const esperando = cena().turnos.golpes?.[0]
  if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: doMarinheiro }), 'não reagir').toBe(true)
  const depois = mesa.personagens().find((personagem) => personagem.id === lobo.personagemId)?.abas[ABA_DAS_TECNICAS]?.[0]?.campos.dano
  return { usou, golpeDepois: depois, jaBateu: (cena().turnos.invocados ?? [])[0]?.jaBateu }
}

describe('Fechamento da rodada 2 (pendência 30): o 1º dano do invocado e a batalha salva', () => {
  it('gravada antes do 1º golpe, o Lobo ainda bate com a Percepção e troca para 20; gravada depois, o 2º golpe fica em 20', () => {
    const { mesa, lobos } = mesaDoZe()
    const primeira = lojaDa(mesa)
    const tokens = mesa.tokens()
    primeira.loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const zeNaMesa = mesa.personagens().find((personagem) => personagem.nome === 'Zé')
    const doZeToken = tokens.find((token) => token.characterId === zeNaMesa?.id)?.id
    const doMarinheiro = tokens.find((token) => token.name === 'Marinheiro')?.id
    if (zeNaMesa === undefined || doZeToken === undefined || doMarinheiro === undefined) throw new Error('sem o Zé ou o Marinheiro')
    for (let passe = 0; passe < 4 && cartaDaVez(primeira.cena().turnos)?.tokenId !== doZeToken; passe += 1) primeira.loja.getState().passarVez(CENA)
    const opcao = lerInvocacao(lobos, { personagem: zeNaMesa, sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]
    if (opcao === undefined) throw new Error('a peça não leu')
    expect(primeira.loja.getState().invocar(CENA, MESTRE, { tipo: 'invocar', tokenId: doZeToken, cartaoId: lobos.id, opcao: opcao.chave, custo: null, acao: 'simples' }), 'invocar').toBe(true)
    const pendente = primeira.cena().turnos.invocacoes?.[0]
    if (pendente === undefined) throw new Error('sem a pendência')
    expect(primeira.loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 }), 'colocar').not.toBeNull()
    const percepcao = String(numeroNaFicha({ formula: 'Percepção' }, { personagem: zeNaMesa, sistema: SISTEMA_DO_TESTE, carga: 0 }))

    const segunda = gravadaERetomada(mesa, primeira)
    const voltouAntes = (segunda.cena().turnos.invocados ?? [])[0]?.jaBateu
    const primeiroGolpe = golpeDoLobo(mesa, segunda, doMarinheiro)
    const terceira = gravadaERetomada(mesa, segunda)
    const voltouDepois = (terceira.cena().turnos.invocados ?? [])[0]?.jaBateu
    // A vez do bando já usou a ação do Lobo: o 2º golpe é na volta seguinte.
    terceira.loja.getState().passarVez(CENA)
    const segundoGolpe = golpeDoLobo(mesa, terceira, doMarinheiro)

    expect([percepcao !== String(DEPOIS), voltouAntes, primeiroGolpe, voltouDepois, segundoGolpe]).toEqual([
      true,
      false,
      { usou: percepcao, golpeDepois: String(DEPOIS), jaBateu: true },
      true,
      { usou: String(DEPOIS), golpeDepois: String(DEPOIS), jaBateu: true },
    ])
  })
})
