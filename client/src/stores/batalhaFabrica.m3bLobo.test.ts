// @vitest-environment node
/**
 * Transformações, etapa M3b (docs/design/transformacoes/PLANO.md, pendência 7, D4): o 1º dano do invocado. O Lobo da Caçada
 * dá a Percepção de quem invoca no 1º golpe e 20 depois. A ficha temporária nasce com o Golpe no 1º dano; o 1º golpe dele
 * troca o Golpe para o dano de depois e marca `InvocadoNaBatalha.jaBateu`, na mesma linha; o Desfazer dela devolve os dois.
 * Sem `primeiroDano`, o de antes (nem `jaBateu`).
 */
import { describe, expect, it } from 'vitest'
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

function lobosCom(partes: Partial<PecaInvocacao>): CartaoDaFicha {
  const peca: PecaInvocacao = { tipo: 'invocacao', nome: 'Lobo', vida: 60, dano: 20, casas: 1, max: 2, concentracao: 0, ultra: false, carga: 3, ...partes }
  const mecanica: MecanicaGuardada = { versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [peca] }
  return { id: 'tec_lobos_do_ze', nome: 'Lobos', campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_TESTE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

/** O Zé invoca 1 Lobo, o mestre o põe no mapa e a vez passa ao bando: o Lobo golpeia o Marinheiro. */
function primeiroGolpeDoLobo(lobos: CartaoDaFicha) {
  const doZe = ze(60)
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: { ...doZe, abas: { ...doZe.abas, [ABA_DAS_TECNICAS]: [lobos] } }, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = () => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('sem a cena')
    return atual
  }
  const zeNaMesa = mesa.personagens().find((personagem) => personagem.nome === 'Zé')
  const doZeToken = tokens.find((token) => token.characterId === zeNaMesa?.id)?.id
  const doMarinheiro = tokens.find((token) => token.name === 'Marinheiro')?.id
  if (zeNaMesa === undefined || doZeToken === undefined || doMarinheiro === undefined) throw new Error('sem o Zé ou o Marinheiro')
  for (let passe = 0; passe < 4 && cartaDaVez(cena().turnos)?.tokenId !== doZeToken; passe += 1) loja.getState().passarVez(CENA)
  const opcao = lerInvocacao(lobos, { personagem: zeNaMesa, sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]
  if (opcao === undefined) throw new Error('a peça não leu')
  expect(loja.getState().invocar(CENA, MESTRE, { tipo: 'invocar', tokenId: doZeToken, cartaoId: lobos.id, opcao: opcao.chave, custo: null, acao: 'simples' }), 'invocar').toBe(true)
  const pendente = cena().turnos.invocacoes?.[0]
  if (pendente === undefined) throw new Error('sem a pendência')
  const doLobo = loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 })
  const lobo = () => (cena().turnos.invocados ?? [])[0]
  const golpe = () => mesa.personagens().find((personagem) => personagem.id === lobo()?.personagemId)?.abas[ABA_DAS_TECNICAS]?.[0]
  const golpeAntes = golpe()
  if (doLobo === null || golpeAntes === undefined) throw new Error('o Lobo não nasceu')
  const nasceu = { dano: golpeAntes.campos.dano, jaBateu: lobo()?.jaBateu }
  loja.getState().passarVez(CENA)
  const doBando = cartaDaVez(cena().turnos)
  if (doBando === null || doBando.bando === undefined) throw new Error('a vez não é do bando')
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpeAntes.id, armaId: null, alvos: [{ tokenId: doMarinheiro, dano: Number(golpeAntes.campos.dano) }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agirComInvocado(CENA, { cartaId: doBando.id, rodada: cena().turnos.rodada }, doLobo, pedido), 'golpe do Lobo').toBe(true)
  // O Marinheiro não reage: o golpe resolve e a linha fica pronta para o Desfazer.
  const esperando = cena().turnos.golpes?.[0]
  if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: doMarinheiro }), 'não reagir').toBe(true)
  const depois = { dano: golpe()?.campos.dano, jaBateu: lobo()?.jaBateu }
  const linha = cena().registro.find((candidata) => candidata.tipo === 'habilidade' && candidata.texto.startsWith('Lobo 1 usa Golpe'))
  expect(loja.getState().desfazer(CENA, linha?.id ?? '', MESTRE), 'desfazer').toBe(true)
  const desfeito = { dano: golpe()?.campos.dano, jaBateu: lobo()?.jaBateu }
  const percepcao = numeroNaFicha({ formula: 'Percepção' }, { personagem: zeNaMesa, sistema: SISTEMA_DO_TESTE, carga: 0 })
  return { nasceu, depois, desfeito, percepcao }
}

describe('M3b (pendência 7): o 1º dano do invocado', () => {
  it('o Lobo nasce com o Golpe na Percepção do Zé; o 1º golpe troca para 20 e marca jaBateu; o Desfazer devolve os dois', () => {
    const { nasceu, depois, desfeito, percepcao } = primeiroGolpeDoLobo(lobosCom({ primeiroDano: { formula: 'Percepção' } }))
    expect([percepcao !== 20, nasceu, depois, desfeito]).toEqual([true, { dano: String(percepcao), jaBateu: false }, { dano: '20', jaBateu: true }, { dano: String(percepcao), jaBateu: false }])
  })

  it('sem o 1º dano, o de antes: o Golpe fica em 20 do começo ao fim e o invocado não leva jaBateu', () => {
    const { nasceu, depois } = primeiroGolpeDoLobo(lobosCom({}))
    expect([nasceu, depois]).toEqual([{ dano: '20', jaBateu: undefined }, { dano: '20', jaBateu: undefined }])
  })
})
