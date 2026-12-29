// @vitest-environment node
/**
 * B1 DO BALANCEADOR (docs/design/balanceador-completo/PLANO.md §6, B1): a otimização do motor do treino não muda
 * regra nenhuma. 20 sementes 2×1 e 6×6 no treino (`comecarLuta`, passo a passo), no duelo (`aplicarJogada`) e na
 * luta v4 (`aplicarJogadaNaLuta`): o hash de cada passo, do registro e do fim tem de ser igual ao gravado na main
 * ANTES da otimização (30/11/2026, sobre 5988dd7c0).
 *
 * As mecânicas que nasceram depois do plano entram pelo 6×6 e pelos 2×1 das personas do laboratório, com o robô do
 * balanceador: o Devolve (Revide do Brakka), o "Age fora da vez" (o comando da Mira na Presa), a Guarda (Bastião na
 * Clériga) e a condição criada do catálogo (Ferida Aberta, do comando da Mira).
 *
 * Hash diferente = a otimização mudou a regra (risco 2 do plano). Só regrave as constantes quando uma etapa que
 * MUDA a regra (não a B1) pedir, e diga no commit qual mudança de regra foi.
 *
 * B5 (o robô com os itens, "Ficou da B1" (b)): o caso `itens2x1` põe item no hash: o Zé com a Poção Pequena, o Frasco de
 * Ácido (dano e a condição do item) e a Pluma do Retorno, a Lia com a Granada de Clarão (condição sem dano), contra o
 * Marinheiro, com o robô do balanceador (o hash dele gravado na B5, 30/11/2026). Os 8 hashes de antes NÃO mudaram: as
 * opções novas da B5, ligadas só no `OPCOES_DO_BALANCEADOR`, não mudam nenhuma escolha das personas (nenhuma tem item,
 * Imbuir ligado, arma montada, custo perguntado com valor de partida nem alvo proibido no começo da vez, e a "vários
 * (até N)" não sai nas 20 sementes); o site, o duelo e a luta v4 seguem com as opções desligadas.
 */
import { describe, expect, it } from 'vitest'
import { chaveDaVez } from '../batalha/combate'
import { CONDICOES_DO_LABORATORIO, PERSONAS, presa, SISTEMA_DO_LABORATORIO, bastiao, brakka, cleriga, mira, kael, morvath, yume, sombra, geomante, lyra, rosa } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { sementeDaLuta } from './cemLutas'
import { aplicarJogada, criarDuelo, type DueloGravado, type JogadaDoDuelo, type MotorDoDuelo } from './duelo'
import { doisContraUm, LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { aplicarJogadaNaLuta, criarLuta, type EstadoDaLuta, type InscricaoNaLuta } from './luta'
import { comecarLuta, type PassoDaLuta, type PedidoDeLuta } from './lutaAutomatica'
import { ladosDosCaminhos, ladosDosCaminhosB10e, RESPOSTA_DA_ESPERTA, TECNICAS_DOS_CAMINHOS, TECNICAS_DOS_CAMINHOS_B10E } from './caminhosDaEsperta.testkit'
import type { EscolhaDaVaga, LadoDoTreino } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, OPCOES_DO_TREINO, type OpcoesDoRobo } from './opcoesDoRobo'
import { guardarMecanica } from '../batalha/mecanica/modelos'
import { mecanicaDoModeloDeItem, type IdDoModeloDeItem } from '../batalha/mecanica/modelosDeItem'
import type { CarriedItem, PecasDoEfeito } from '../../types/map'
import { paraJson } from '../nuvem/json'
import { jogadaDoRobo } from './robo'
import { criarSorteio } from './sorteio'

const SEMENTES = Array.from({ length: 20 }, (_, indice) => sementeDaLuta(1, indice))
/** Um passo a mais que o teto do treino: o duelo e a luta v4 acabam sozinhos antes (o teto deles é o mesmo). */
const JOGADAS_MAX = 20_000
const TETO_DO_TESTE_MS = 600_000
/**
 * B9, 01/12/2026: a Esperta virou o padrão do `OPCOES_DO_BALANCEADOR`. Os hashes de antes sempre foram o robô Simples, então
 * `COM_O_MAPA` e `SEM_O_MAPA` dizem `estrategia: 'simples'` e NÃO mudam (nenhum foi regravado por isto). A Esperta tem o
 * hash dela, `personas6x6Esperta` (as personas sem mapa, com a Esperta), gravado na B9.
 */
/**
 * Bloco 18 (05/12/2026, o robô parado no mapa): a opção `contornar` ("Dá a volta") ligou no `OPCOES_DO_BALANCEADOR` e muda
 * o andar das lutas com mapa (o `personas6x6Mapa` e o `personas6x6EspertaMapa` mudavam: as personas também se cercam de
 * caídos). Regra do dono: o hash antigo não muda; as constantes daqui dizem `contornar: false` (o andar de antes). Nenhum
 * hash foi regravado por isto.
 */
const ANDAR_DE_ANTES: Pick<OpcoesDoRobo, 'contornar'> = { contornar: false }
const SIMPLES: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, ...ANDAR_DE_ANTES, estrategia: 'simples' }
/** B7b: o robô do balanceador com o mapa ligado. */
const COM_O_MAPA = { ...SIMPLES, mapa: true }
/**
 * B7d (a), 01/12/2026: o robô do balanceador SEM o mapa. O mapa virou padrão no `OPCOES_DO_BALANCEADOR`; os hashes
 * `personas6x6`, `personas2x1` e `itens2x1` sempre foram as lutas sem posição (o mapa tem os dele, com `COM_O_MAPA`),
 * então eles dizem `mapa: false` e NÃO mudam. Nenhum hash foi regravado por isto.
 */
const SEM_O_MAPA = { ...SIMPLES, mapa: false }
/** B9: a Esperta sem o mapa (o padrão da tela, menos o mapa: o caso mede a escolha, como o `personas6x6`). */
const ESPERTA_SEM_O_MAPA = { ...OPCOES_DO_BALANCEADOR, ...ANDAR_DE_ANTES, mapa: false }
/** B10c: o padrão da tela inteiro, a Esperta com o mapa (o `COM_O_MAPA` é a Simples desde a B9). */
const ESPERTA_COM_O_MAPA = { ...OPCOES_DO_BALANCEADOR, ...ANDAR_DE_ANTES, mapa: true }

/** Os hashes gravados na main antes da B1 (5988dd7c0, 30/11/2026). */
const GRAVADO = {
  treino2x1: 'f8970f74c88467bd39ef4eb02afeb3d1dfdf3e8ffbca687fc1e83cf5eb367356',
  treino6x6: '260c7658901c7338b0d6731634a7aa99e0d12017954fe03418c71356efcbcc6b',
  /**
   * Regravado em 01/12/2026 (L6e (j)): `36c9d873d` (L5e GUA (h)) muda a regra de propósito: o dano que a guarda manda
   * a quem a pôs (o Bastião) agora passa pelo `saidasDoDano` (tira dele o selo que sai com dano). Era `03312af8…`.
   */
  personas6x6: '08fd8f183f837345acd7839a58022bd69c7f0927e49090ceb3af715203b1f3a2',
  personas2x1: '7686ef85aa13d7fa84bb52d5f6f85c2e32e5b43ca7f45938b007f011e34bac73',
  /** B5: o Zé e a Lia com itens contra o Marinheiro (o robô do balanceador); gravado na B5, não antes da B1. */
  itens2x1: '74fc7e1a63b0df98fcade7d1d319d0754c97223aa2fa64083cf20529a9aa8334',
  // O duelo e a luta v4 em times dão o mesmo hash: a luta v4 joga pelo mesmo motor do duelo (jogarNaMesa).
  duelo2x1: '1fe4b344946e47249240242f6a6280a381729202dd8809c183446bbe6d5a4cf1',
  duelo6x6: '1ea2663c7baf4116b93bd7b5090e622dfcaf03fec127dc2654fdf7904732a2f5',
  lutaV4_2x1: '1fe4b344946e47249240242f6a6280a381729202dd8809c183446bbe6d5a4cf1',
  lutaV4_6x6: '1ea2663c7baf4116b93bd7b5090e622dfcaf03fec127dc2654fdf7904732a2f5',
  /**
   * B7b: os mesmos casos com a opção `mapa` (gravados na B7b, 01/12/2026): o andar, a área, a frente e o arrasto. O dos
   * itens dá o mesmo hash do itens2x1: as fichas do SISTEMA_DO_TESTE não têm alcance definido, e o golpe sem alcance sai de
   * qualquer casa (como no host), então ninguém anda; as personas do laboratório têm, e a luta muda.
   * Regravado em 01/12/2026 (L6e (j)): o `personas6x6Mapa` mudou 3 vezes, todas de propósito: `36c9d873d` (GUA (h), como o
   * personas6x6; `e125bcea…` para `d0f6aa0a…`), `818d05834` (B7c (b), o robô anda até o aliado; `3c6b16ed…`) e
   * `242122a47` (B7c (b2), quem pôs a Guarda fica perto do guardado; o de agora).
   */
  personas6x6Mapa: '6a694562e924dc2aa000657ef82395697b74e816c8d49a83334135396c297d24',
  itens2x1Mapa: '74fc7e1a63b0df98fcade7d1d319d0754c97223aa2fa64083cf20529a9aa8334',
  /** B9: as personas do 6×6 sem mapa com a Esperta (gravado na B9, 01/12/2026, não antes da B1). */
  personas6x6Esperta: 'fb505f0aeec478b93d47043f96503d3d3fbe7c1e51291c73e8bbceac99bf453f',
}

/** Os campos de relógio (a hora de cada linha e do duelo): mudam de uma execução para outra, não são regra. */
const CAMPOS_DE_RELOGIO = new Set(['quando', 'ausenteDesde', 'criadoEm', 'atualizadoEm'])
/** Os ids sorteados (`crypto.randomUUID`): viram o número da primeira aparição, por luta. */
const ID_SORTEADO = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

/**
 * 29/12/2026: o empurrão que não leva a lugar nenhum ganhou uma frase só no registro (`NAO_SAIU_DO_LUGAR`, lib/batalha/deslocamento.ts).
 * Mudou a frase, não a luta: com a de antes no lugar, os hashes com o mapa são os mesmos, e nenhum foi regravado por isto.
 */
const FRASE_DE_AGORA = 'não saiu do lugar'
const FRASE_DE_ANTES = 'não tinha para onde ser empurrado'

/** O texto de tudo o que a luta mostrou (para o sha256), sem a hora e com os ids sorteados na ordem em que apareceram; `novaLuta` zera a numeração. */
function novoRegistro(): { somar: (valor: unknown) => void; novaLuta: () => void; fim: () => string } {
  const linhas: string[] = []
  let ids = new Map<string, string>()
  const semRelogio = (chave: string, valor: unknown): unknown => (CAMPOS_DE_RELOGIO.has(chave) ? undefined : valor)
  const somar = (valor: unknown): void => {
    const texto = (JSON.stringify(valor, semRelogio) ?? 'undefined').replace(ID_SORTEADO, (id) => {
      const visto = ids.get(id) ?? `#${ids.size}`
      ids.set(id, visto)
      return visto
    })
    linhas.push(`${texto.replaceAll(FRASE_DE_AGORA, FRASE_DE_ANTES)}\n`)
  }
  return { somar, novaLuta: () => { ids = new Map() }, fim: () => linhas.join('') }
}

/** O sha256 (hex) do texto inteiro: o mesmo que somar linha a linha num hash só. */
async function sha256(texto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const seisDe = (ficha: Personagem, lado: LadoDoTreino): EscolhaDaVaga[] => Array.from({ length: 6 }, () => ({ ficha, lado }))
const lado = (fichas: readonly Personagem[], deQual: LadoDoTreino): EscolhaDaVaga[] => fichas.map((ficha) => ({ ficha, lado: deQual }))

/**
 * O treino passo a passo: cada passo, a linha nova do registro e o resumo do fim. `aoPassar` (B10c) só lê cada passo
 * cru (com os ids de verdade), sem mudar o texto do hash.
 */
function textoDoTreino(pedidoDa: (semente: number) => PedidoDeLuta, aoPassar?: (passo: PassoDaLuta | null) => void): string {
  const hash = novoRegistro()
  for (const semente of SEMENTES) {
    hash.novaLuta()
    const luta = comecarLuta(pedidoDa(semente))
    while (luta.fim() === null) {
      const passo = luta.passo()
      aoPassar?.(passo)
      const registro = luta.cena().registro
      hash.somar([passo, registro.length, registro[registro.length - 1]?.texto ?? null])
    }
    hash.somar(luta.resumo())
  }
  return hash.fim()
}

const CONTA_A = 'conta_a'
const CONTA_B = 'conta_b'
const daConta = (ficha: Personagem, contaId: string): Personagem => ({ ...ficha, dono: contaId })

function motorDa(sistema: SistemaDeRpg, semente: number): MotorDoDuelo {
  const sorteio = criarSorteio(semente)
  return { sistema, rolarD20: () => sorteio.d20() }
}

function contaDoToken(duelo: DueloGravado, tokenId: string): string {
  const vaga = duelo.lutadores.vagas.find((candidata) => candidata.tokenId === tokenId)
  if (vaga === undefined) throw new Error(`token ${tokenId} sem vaga`)
  return duelo.jogadores[vaga.lado].contaId
}

/** O duelo jogado pelos dois robôs (como `duelarComRobos` de duelo.test.ts): o hash de cada estado e do fim. */
function textoDoDuelo(a: readonly Personagem[], b: readonly Personagem[]): string {
  const hash = novoRegistro()
  for (const semente of SEMENTES) {
    hash.novaLuta()
    const motor = motorDa(SISTEMA_DO_TESTE, semente)
    const criado = criarDuelo({ id: 'duelo_igual', a: { contaId: CONTA_A, nome: 'Ana', fichas: a.map((ficha) => daConta(ficha, CONTA_A)) }, b: { contaId: CONTA_B, nome: 'Bia', fichas: b.map((ficha) => daConta(ficha, CONTA_B)) } }, motor)
    if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
    let duelo = criado.duelo
    let golpesDaVez: { chave: string; golpes: number } | null = null
    for (let jogadas = 0; duelo.fim === null; jogadas += 1) {
      if (jogadas > JOGADAS_MAX) throw new Error('o duelo não acabou')
      const { turnos, regras } = duelo.cena
      const chaveDeAgora = turnos.vez === null ? null : chaveDaVez(turnos.rodada, turnos.vez)
      const golpesNaVez: number = golpesDaVez !== null && golpesDaVez.chave === chaveDeAgora ? golpesDaVez.golpes : 0
      const jogada = jogadaDoRobo({ turnos, regras, vagas: duelo.lutadores.vagas, personagens: duelo.lutadores.personagens, sistema: motor.sistema, golpesNaVez })
      if (jogada === null) throw new Error('o robô ficou sem jogada')
      let tentativas: JogadaDoDuelo[]
      let conta: string
      if (jogada.tipo === 'reagir') {
        conta = contaDoToken(duelo, jogada.pedido.tokenId)
        tentativas = [{ tipo: 'reagir', seq: duelo.seq, pedido: jogada.pedido }]
      } else {
        conta = contaDoToken(duelo, jogada.tokenId)
        tentativas = [...jogada.golpes.map((pedido): JogadaDoDuelo => ({ tipo: 'agir', seq: duelo.seq, vez: jogada.esperado, pedido })), { tipo: 'passar', seq: duelo.seq, vez: jogada.esperado }]
      }
      const atual: DueloGravado = duelo
      const feita = tentativas.map((tentativa) => ({ tentativa, resultado: aplicarJogada(atual, motor, conta, tentativa) })).find(({ resultado }) => resultado.ok)
      if (feita === undefined || !feita.resultado.ok) throw new Error('nenhuma jogada do robô foi aceita')
      if (feita.tentativa.tipo === 'agir' && jogada.tipo === 'vez') golpesDaVez = { chave: chaveDaVez(jogada.esperado.rodada, jogada.esperado.cartaId), golpes: golpesNaVez + 1 }
      duelo = feita.resultado.duelo
      hash.somar([feita.tentativa, duelo.passos, duelo.cena.registro.length, duelo.cena.registro[duelo.cena.registro.length - 1]?.texto ?? null])
    }
    hash.somar([duelo.fim, duelo.passos, duelo.cena.turnos.rodada, duelo.cena.registro.map((linha) => linha.texto), duelo.lutadores.personagens])
  }
  return hash.fim()
}

/** A luta v4 em times, as duas contas jogadas pelo robô (como `proximaDoRobo` de luta.test.ts). */
function textoDaLutaV4(a: readonly Personagem[], b: readonly Personagem[]): string {
  const hash = novoRegistro()
  const inscricao = (contaId: string, nome: string, deQual: LadoDoTreino, fichas: readonly Personagem[]): InscricaoNaLuta => ({ contaId, nome, papel: 'jogador', lado: deQual, fichas: fichas.map((ficha) => daConta(ficha, contaId)) })
  for (const semente of SEMENTES) {
    hash.novaLuta()
    const motor = motorDa(SISTEMA_DO_TESTE, semente)
    const criada = criarLuta({ id: 'luta_igual', modo: 'times', inscricoes: [inscricao(CONTA_A, 'Ana', 'a', a), inscricao(CONTA_B, 'Bia', 'b', b)] }, motor)
    if (!criada.ok) throw new Error(`luta recusada: ${JSON.stringify(criada)}`)
    let luta: EstadoDaLuta = criada.luta
    for (let jogadas = 0; luta.fim === null; jogadas += 1) {
      if (jogadas > JOGADAS_MAX) throw new Error('a luta v4 não acabou')
      const { turnos, regras } = luta.cena
      const jogada = jogadaDoRobo({ turnos, regras, vagas: luta.lutadores.vagas, personagens: luta.lutadores.personagens, sistema: SISTEMA_DO_TESTE, golpesNaVez: 0 })
      if (jogada === null) throw new Error('o robô ficou sem jogada na luta v4')
      const tokenId = jogada.tipo === 'reagir' ? jogada.pedido.tokenId : jogada.tokenId
      const contaId = luta.lutadores.vagas.find((vaga) => vaga.tokenId === tokenId)?.contaId
      if (contaId === undefined) throw new Error(`token ${tokenId} sem conta`)
      const { seq } = luta
      const tentativas: JogadaDoDuelo[] = jogada.tipo === 'reagir'
        ? [{ tipo: 'reagir', seq, pedido: jogada.pedido }]
        : [...jogada.golpes.map((pedido): JogadaDoDuelo => ({ tipo: 'agir', seq, vez: jogada.esperado, pedido })), { tipo: 'passar', seq, vez: jogada.esperado }]
      const atual: EstadoDaLuta = luta
      const feita = tentativas.map((tentativa) => ({ tentativa, resultado: aplicarJogadaNaLuta(atual, motor, contaId, tentativa) })).find(({ resultado }) => resultado.ok)
      if (feita === undefined || !feita.resultado.ok) throw new Error('nenhuma jogada do robô foi aceita na luta v4')
      luta = feita.resultado.luta
      hash.somar([feita.tentativa, luta.passos, luta.cena.registro.length, luta.cena.registro[luta.cena.registro.length - 1]?.texto ?? null])
    }
    hash.somar([luta.fim, luta.passos, luta.cena.turnos.rodada, luta.cena.registro.map((linha) => linha.texto), luta.lutadores.personagens])
  }
  return hash.fim()
}

const MARINHEIROS = Array.from({ length: 6 }, () => MARINHEIRO)

/** As peças do modelo de item como o Acervo as guarda na vaga (JSON puro, `PecasDoEfeito`). */
function pecasDoModelo(id: IdDoModeloDeItem): PecasDoEfeito {
  const json = paraJson(guardarMecanica(mecanicaDoModeloDeItem(id, SISTEMA_DO_TESTE)))
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new Error(`o modelo ${id} não virou peças`)
  return json
}

/** B5: o item do modelo na mochila, com efeito (como o Acervo o dá). */
function itemDoModelo(id: IdDoModeloDeItem, nome: string, quantidade: number): CarriedItem {
  return { id: `vaga_${id}`, nome, quantidade, tipo: 'consumivel', efeito: { mecanica: pecasDoModelo(id), gasta: 'um', onde: 'sempre' } }
}

/** B5: o Zé e a Lia com itens de cura, dano, condição e reviver. */
function comItens(ficha: Personagem, itens: readonly CarriedItem[]): Personagem {
  return { ...ficha, mochila: [...(ficha.mochila ?? []), ...itens] }
}
const ZE_COM_ITENS = comItens(ze(60), [itemDoModelo('pocaoPequena', 'Poção Pequena', 2), itemDoModelo('frascoDeAcido', 'Frasco de Ácido', 1), itemDoModelo('plumaDoRetorno', 'Pluma do Retorno', 1)])
const LIA_COM_ITENS = comItens(LIA, [itemDoModelo('granadaDeClarao', 'Granada de Clarão', 1)])

describe('B1: a otimização não muda a luta (hash de 20 sementes)', () => {
  it('as personas do laboratório estão todas no 6×6', () => {
    expect(new Set([...PERSONAS, presa].map((persona) => persona.ficha.nome)).size).toBe(12)
  })

  it('treino, duelo e luta v4: o mesmo hash de antes', { timeout: TETO_DO_TESTE_MS }, async () => {
    const conteudos = {
      treino2x1: textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: doisContraUm(), semente, opcoes: OPCOES_DO_TREINO })),
      treino6x6: textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([...seisDe(MARINHEIRO, 'a'), ...seisDe(MARINHEIRO, 'b')]), semente, opcoes: OPCOES_DO_TREINO })),
      personas6x6: textoDoTreino((semente) => ({
        sistema: SISTEMA_DO_LABORATORIO,
        lutadores: lutadoresDe([
          ...lado([kael, morvath, yume, mira, presa, sombra].map((persona) => persona.ficha), 'a'),
          ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => persona.ficha), 'b'),
        ]),
        semente,
        opcoes: SEM_O_MAPA,
        catalogo: CONDICOES_DO_LABORATORIO,
      })),
      personas2x1: textoDoTreino((semente) => ({
        sistema: SISTEMA_DO_LABORATORIO,
        lutadores: semente % 2 === 0
          ? lutadoresDe([...lado([mira.ficha, presa.ficha], 'a'), ...lado([bastiao.ficha], 'b')])
          : lutadoresDe([...lado([bastiao.ficha, cleriga.ficha], 'a'), ...lado([brakka.ficha], 'b')]),
        semente,
        opcoes: SEM_O_MAPA,
        catalogo: CONDICOES_DO_LABORATORIO,
      })),
      itens2x1: textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([...lado([ZE_COM_ITENS, LIA_COM_ITENS], 'a'), ...lado([MARINHEIRO], 'b')]), semente, opcoes: SEM_O_MAPA })),
      personas6x6Mapa: textoDoTreino((semente) => ({
        sistema: SISTEMA_DO_LABORATORIO,
        lutadores: lutadoresDe([
          ...lado([kael, morvath, yume, mira, presa, sombra].map((persona) => persona.ficha), 'a'),
          ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => persona.ficha), 'b'),
        ]),
        semente,
        opcoes: COM_O_MAPA,
        catalogo: CONDICOES_DO_LABORATORIO,
      })),
      itens2x1Mapa: textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([...lado([ZE_COM_ITENS, LIA_COM_ITENS], 'a'), ...lado([MARINHEIRO], 'b')]), semente, opcoes: COM_O_MAPA })),
      personas6x6Esperta: textoDoTreino((semente) => ({
        sistema: SISTEMA_DO_LABORATORIO,
        lutadores: lutadoresDe([
          ...lado([kael, morvath, yume, mira, presa, sombra].map((persona) => persona.ficha), 'a'),
          ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => persona.ficha), 'b'),
        ]),
        semente,
        opcoes: ESPERTA_SEM_O_MAPA,
        catalogo: CONDICOES_DO_LABORATORIO,
      })),
      duelo2x1: textoDoDuelo([ze(60), LIA], [MARINHEIRO]),
      duelo6x6: textoDoDuelo(MARINHEIROS, MARINHEIROS),
      lutaV4_2x1: textoDaLutaV4([ze(60), LIA], [MARINHEIRO]),
      lutaV4_6x6: textoDaLutaV4(MARINHEIROS, MARINHEIROS),
    }
    const visto = Object.fromEntries(await Promise.all(Object.entries(conteudos).map(async ([nome, texto]) => [nome, await sha256(texto)] as const)))
    console.info(`[B1 igual] ${JSON.stringify(visto)}`)
    expect(visto).toEqual(GRAVADO)
  })
})

/**
 * B10c (o guarda, achados do auditor do bloco 11; gravados em 02/12/2026, não antes da B1). Dois buracos:
 *
 * (1) Desde a B9 o `COM_O_MAPA` é a Simples, então a Esperta com o mapa (a B7c, a B10-robô do mapa e a L8c (d), que só rodam
 * nela) não tinha hash. `personas6x6EspertaMapa` = as personas do 6×6 com o padrão da tela inteiro (Esperta e mapa).
 *
 * (2) O `personas6x6Esperta` não mudou com a B9b, a L9 nem a L10, e a razão é que nenhuma persona tem as peças que essas
 * etapas ensinaram: a Esperta só se separa da Simples nesses caminhos quando a ficha tem dissipar puro, reação de rolar,
 * Debuff montado só com condição, golpe com requisito, Barreira de Escudo ou Pergunta com preço. O guarda só morde no
 * caminho que as fichas dele andam. `caminhosDaEsperta3x3` leva uma ficha por caminho (`caminhosDaEsperta.testkit.ts`),
 * e o teste confere que cada técnica desses caminhos SAIU em alguma das 20 lutas e que o Pacto saiu com a resposta que
 * só a Esperta paga: sem isso, o hash podia ficar igual por não passar por lá, como o das personas.
 */
const GRAVADO_DA_B10C = {
  personas6x6EspertaMapa: '52ae8409be654c921c9bfb6bef48b46df2b57fd70dbb8e95aca6112fc5595c1c',
  caminhosDaEsperta3x3: '71c2f16caff82d551b55e834e867f4276551b913aadad01e0b481398ab353790',
}

/**
 * R1 do bloco 15 (04/12/2026; regra do dono: hash antigo do guarda nunca muda). A B10f (a) (03/12) trocou o hash antigo do
 * `caminhosDaEsperta3x3`: o robô passou a ler o Escudo como o motor o guarda (`escudoComoOMotor`), sem o limite do máximo.
 * A leitura nova foi para trás da opção `escudoAcimaDoMaximo` ("Escudo acima do máximo" no "O que considerar", ligada por
 * padrão); o 3x3 da B10c roda com ela DESLIGADA, o robô de antes da B10f, e o hash gravado na B10c volta a valer. O
 * comportamento novo tem o hash acrescentado em `GRAVADO_DA_R1`, abaixo.
 */
const ESCUDO_ATE_O_MAXIMO: OpcoesDoRobo = { ...ESPERTA_SEM_O_MAPA, escudoAcimaDoMaximo: false }

/** As técnicas dos caminhos do 3x3 que saíram nas 20 lutas (e a resposta que só a Esperta paga), lidas passo a passo. */
function tecnicasQueSaem(lados: readonly EscolhaDaVaga[]): { saiu: Set<string>; lerPasso: (passo: PassoDaLuta | null) => void } {
  const idsDosCaminhos = new Map(Object.values(TECNICAS_DOS_CAMINHOS).map((nome) => {
    const id = lados.flatMap((escolha) => escolha.ficha.abas.habilidades ?? []).find((cartao) => cartao.nome === nome)?.id
    if (id === undefined) throw new Error(`sem a técnica ${nome}`)
    return [id, nome] as const
  }))
  const saiu = new Set<string>()
  const lerPasso = (passo: PassoDaLuta | null): void => {
    const cru = JSON.stringify(passo) ?? ''
    for (const [id, nome] of idsDosCaminhos) if (cru.includes(id)) saiu.add(nome)
    if (cru.includes(`"${RESPOSTA_DA_ESPERTA}"`)) saiu.add(RESPOSTA_DA_ESPERTA)
  }
  return { saiu, lerPasso }
}

describe('B10c: a Esperta com o mapa e pelos caminhos que as personas não andam', () => {
  it('os hashes da Esperta, e as técnicas dos caminhos saem', { timeout: TETO_DO_TESTE_MS }, async () => {
    const lados = ladosDosCaminhos()
    const { saiu, lerPasso } = tecnicasQueSaem(lados)
    const conteudos = {
      personas6x6EspertaMapa: textoDoTreino((semente) => ({
        sistema: SISTEMA_DO_LABORATORIO,
        lutadores: lutadoresDe([
          ...lado([kael, morvath, yume, mira, presa, sombra].map((persona) => persona.ficha), 'a'),
          ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => persona.ficha), 'b'),
        ]),
        semente,
        opcoes: ESPERTA_COM_O_MAPA,
        catalogo: CONDICOES_DO_LABORATORIO,
      })),
      // R1: o robô de antes da B10f (o Escudo lido até o máximo), o do hash gravado na B10c.
      caminhosDaEsperta3x3: textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe(lados), semente, opcoes: ESCUDO_ATE_O_MAXIMO }), lerPasso),
    }
    const visto = Object.fromEntries(await Promise.all(Object.entries(conteudos).map(async ([nome, texto]) => [nome, await sha256(texto)] as const)))
    console.info(`[B10c igual] ${JSON.stringify(visto)}`)
    // O Dissipar NÃO saiu nas 20 lutas (nem com o Fortalecido do Defensor, uma positiva de fábrica): o porquê não foi achado
    // na B10c e está no plano do balanceador (B10e). O caminho dele segue coberto só pelo `roboEsperto.sobras` (1).
    // B10e (g) achou o porquê (o Escudo lido até o máximo), e com o `escudoAcimaDoMaximo` ligado ele sai (`GRAVADO_DA_R1`).
    const queSaem = Object.values(TECNICAS_DOS_CAMINHOS).filter((nome) => nome !== TECNICAS_DOS_CAMINHOS.dissipar)
    expect([...saiu].sort()).toEqual([...queSaem, RESPOSTA_DA_ESPERTA].sort())
    expect(visto).toEqual(GRAVADO_DA_B10C)
  })
})

/**
 * R1 do bloco 15 (04/12/2026), hash ACRESCENTADO (nenhum de antes muda). `caminhosDaEsperta3x3EscudoAcimaDoMaximo` = o 3x3
 * da B10c com o padrão do balanceador, o `escudoAcimaDoMaximo` ligado (B10f (a)): o robô lê o Escudo como o motor o guarda,
 * a Barreira do motor soma sem teto (`curaDoRecurso.ts`) e o Escudo Fino (máximo 1) chega a 231; com a leitura até o
 * máximo ele ficava "sem Escudo" para sempre e a Barreira tomava a ação da Clériga em toda vez. Com a opção ligada ela para
 * quando ele tem Escudo, e o Dissipar sai. O hash é o que a B10f (a) gravou no lugar do antigo, em 03/12/2026.
 */
const GRAVADO_DA_R1 = {
  caminhosDaEsperta3x3EscudoAcimaDoMaximo: '5021d0f17699da0ea7068b72d743857c925629b9d972acda07515a880eefccd9',
}

describe('R1: o 3x3 da B10c com o Escudo acima do máximo (B10f (a), a opção ligada)', () => {
  it('o hash do 3x3 com a opção ligada, e o Dissipar sai', { timeout: TETO_DO_TESTE_MS }, async () => {
    const lados = ladosDosCaminhos()
    const { saiu, lerPasso } = tecnicasQueSaem(lados)
    const texto = textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe(lados), semente, opcoes: ESPERTA_SEM_O_MAPA }), lerPasso)
    const visto = { caminhosDaEsperta3x3EscudoAcimaDoMaximo: await sha256(texto) }
    console.info(`[R1 igual] ${JSON.stringify(visto)}`)
    expect([...saiu].sort()).toEqual([...Object.values(TECNICAS_DOS_CAMINHOS), RESPOSTA_DA_ESPERTA].sort())
    expect(visto).toEqual(GRAVADO_DA_R1)
  })
})

/**
 * B10e (g), o guarda que não mordeu (gravado em 03/12/2026; os hashes de antes não mudam). O Dissipar do
 * `caminhosDaEsperta3x3` nunca sai: o robô lê o Escudo do Escudo Fino pelo `vidaDoPersonagem`, que o limita ao máximo (1),
 * e a Barreira do motor soma sem teto (ele chega a 231); para o robô ele fica "sem Escudo" para sempre, e a Barreira, que é
 * cura e vem antes do preparo, toma a ação da Clériga em toda vez. O conserto do robô mudaria o hash antigo: fica no plano
 * (B10f; feito na B10f (a), atrás da opção `escudoAcimaDoMaximo` desde a R1: `GRAVADO_DA_R1` acima). `caminhosDaEsperta3x3b` (`ladosDosCaminhosB10e`) anda pelo Dissipar sem a Barreira na frente, pela postura (L9 (b)),
 * pelo "Um destes" que paga vida (L9 (c)) e pelas subidas "gasta SP" e "gasta reação" do acumulador (L9 (a), B10e), e o
 * teste confere que cada técnica desses caminhos SAIU em alguma das 20 lutas.
 */
const GRAVADO_DA_B10E = {
  caminhosDaEsperta3x3b: '4ffa7beecb69cc1279d881bb28f9cc933511fdf1c7ce1d5038e21d573d88486e',
}

describe('B10e: os caminhos que o 3x3 da B10c não anda', () => {
  it('o hash do 3x3b, e as técnicas dos caminhos saem', { timeout: TETO_DO_TESTE_MS }, async () => {
    const lados = ladosDosCaminhosB10e()
    const idsDosCaminhos = new Map(Object.values(TECNICAS_DOS_CAMINHOS_B10E).map((nome) => {
      const id = lados.flatMap((escolha) => escolha.ficha.abas.habilidades ?? []).find((cartao) => cartao.nome === nome)?.id
      if (id === undefined) throw new Error(`sem a técnica ${nome}`)
      return [id, nome] as const
    }))
    const saiu = new Set<string>()
    const lerPasso = (passo: PassoDaLuta | null): void => {
      if (passo?.tipo !== 'agir' || passo.pedido.tipo !== 'habilidade') return
      const nome = idsDosCaminhos.get(passo.pedido.cartaoId)
      if (nome !== undefined) saiu.add(nome)
    }
    const texto = textoDoTreino((semente) => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe(lados), semente, opcoes: ESPERTA_SEM_O_MAPA }), lerPasso)
    const visto = { caminhosDaEsperta3x3b: await sha256(texto) }
    console.info(`[B10e igual] ${JSON.stringify(visto)}`)
    expect([...saiu].sort()).toEqual(Object.values(TECNICAS_DOS_CAMINHOS_B10E).sort())
    expect(visto).toEqual(GRAVADO_DA_B10E)
  })
})
