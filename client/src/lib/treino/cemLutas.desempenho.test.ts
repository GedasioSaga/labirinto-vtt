// @vitest-environment node
/**
 * O TEMPO DAS 100 LUTAS (LOBBY v2, fatia T4; aceite em
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2): tempo impresso, alvo
 * ≤ 5 s, teto 15 s. Grupo `desempenho` do vitest (client/vitest.projetos.json):
 * roda sozinho e em série, porque tempo medido sob carga mente.
 *
 * Mede o atendimento do worker (`atenderPedido`: relê o pedido e roda as
 * lutas), sem a thread. Dois casos: o 2×1 de sempre e o 6×6 em espelho (as
 * 12 vagas, lado contra lado do mesmo tamanho: lutas longas, que acabam por
 * nocaute).
 *
 * Fora daqui, o pior caso (6×6 que só acaba no teto de 30 rodadas, 1440
 * passos por luta) mediu 4,8 s com o processo em prioridade alta e 20 a 40 s
 * em prioridade normal (06/11/2026): neste Windows o processo de segundo
 * plano é rebaixado depois de ~3 s de CPU, e qualquer laço fica ~8× mais
 * lento. Um teste com ele reprovaria pela máquina, não pelo código.
 *
 * B7 do balanceador (o (3) do plano, o portão de tempo do mapa): as mesmas 100 lutas 6×6 em espelho pelo motor
 * (`lutaAutomatica`), sem e com a opção `mapa`, uma depois da outra: o com mapa até 1,4× o sem mapa medido junto (a
 * razão aguenta a carga de fora melhor que o número solto, que mente sob carga: B1, "Ficou da B1" (c)).
 */
import { describe, expect, it } from 'vitest'
import { atenderPedido } from './atendimentoDasLutas'
import type { PedidoDaSerie } from './cemLutas'
import { doisContraUm, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import { bastiao, brakka, cleriga, CONDICOES_DO_LABORATORIO, geomante, kael, lyra, mira, morvath, presa, rosa, sombra, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { lutaAutomatica, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DE_HOJE, OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'
import type { RespostaDoWorker } from './protocoloDasLutas'

const ALVO_MS = 5_000
const TETO_MS = 15_000
/** B7: o teto do mapa, em vezes o tempo das mesmas lutas sem ele (PLANO do balanceador §5.3). */
const TETO_DO_MAPA = 1.4
/**
 * T0 (auditor do bloco 8): a faixa do controle. Os Marinheiros (`SISTEMA_DO_TESTE`) não têm alcance e ninguém anda, então
 * com e sem o mapa é a mesma luta: a razão deles mede o viés da própria medida (a ordem, o JIT), não o mapa.
 */
const CONTROLE_MIN = 0.85
const CONTROLE_MAX = 1.25
/** A meta do §5 do PLANO do balanceador ("7 s ou menos"): só impressa, o portão é a razão. */
const META_DO_MAPA_MS = 7_000
const LUTAS = 100
/** As lutas de aquecimento antes de medir (o JIT). */
const AQUECIMENTO = 10
/**
 * B9b (k), B10c: o custo da Esperta (o abate lê os golpes em cada inimigo a cada vez; o `spLivreDaVaga` lê a carta fora da
 * vez) contra a Simples, nas personas sem mapa, por rodada. 20 lutas de cada (as personas na Esperta levam ~1 s por luta
 * nesta máquina: 100 de cada passariam dos 120 s do caso). Medido em 03/12/2026 com a CPU a 51% de fora: 1,52× por rodada
 * (Simples 13372 ms em 608 rodadas, Esperta 18835 ms em 564); o teto de 2,5× deixa folga para a carga (plano, B9b (k)).
 */
const LUTAS_DA_ESPERTA = 20
const AQUECIMENTO_DA_ESPERTA = 2
const TETO_DA_ESPERTA = 2.5

/** As 100 lutas pelo atendimento do worker: o tempo de fora (com a releitura do pedido). */
function medirSerie(nome: string, pedido: PedidoDaSerie): number {
  const finais: RespostaDoWorker[] = []
  const inicio = performance.now()
  atenderPedido({ tipo: 'serie', pedido }, (resposta) => {
    if (resposta.tipo !== 'progresso') finais.push(resposta)
  }, () => performance.now())
  const ms = performance.now() - inicio
  const [resposta] = finais
  if (finais.length !== 1 || resposta.tipo !== 'serie') throw new Error(`a série ${nome} não deu um resultado só: ${JSON.stringify(finais)}`)
  const situacao = ms <= ALVO_MS ? 'dentro do alvo' : ms <= TETO_MS ? 'ACIMA DO ALVO, abaixo do teto' : 'ACIMA DO TETO'
  console.info(`[T4 desempenho] 100 lutas ${nome}: ${Math.round(ms)} ms (${situacao}; alvo ${ALVO_MS} ms, teto ${TETO_MS} ms)`)
  return ms
}

describe('tempo das 100 lutas', () => {
  it('2×1 (Zé e Lia contra o Marinheiro): abaixo do teto', { timeout: TETO_MS * 2 }, () => {
    expect(medirSerie('2×1', { sistema: SISTEMA_DO_TESTE, lutadores: doisContraUm(), semente: 1 })).toBeLessThanOrEqual(TETO_MS)
  })

  it('6×6 em espelho (as 12 vagas): abaixo do teto', { timeout: TETO_MS * 2 }, () => {
    const lado = (ladoDaVaga: EscolhaDaVaga['lado']): EscolhaDaVaga[] => Array.from({ length: 6 }, () => ({ ficha: MARINHEIRO, lado: ladoDaVaga }))
    expect(medirSerie('6×6 em espelho', { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([...lado('a'), ...lado('b')]), semente: 1 })).toBeLessThanOrEqual(TETO_MS)
  })

  // B10c (B9b (k)): 240 s. Com a máquina dividida (03/12: CPU a 51% de fora) os Marinheiros levaram 19,5 s e as personas na
  // Simples 42 s por série: 156 s no total, acima dos 120 s de antes. O portão é a razão, não o tempo solto.
  it('B7 (3): com o mapa, as 100 lutas 6×6 ficam até 1,4× as mesmas sem o mapa (os Marinheiros da B1 e as personas)', { timeout: TETO_MS * 16 }, () => {
    const lado = <T,>(fichas: readonly T[], ladoDaVaga: EscolhaDaVaga['lado']) => fichas.map((ficha) => ({ ficha, lado: ladoDaVaga }))
    const marinheiros = lutadoresDe([...lado(Array.from({ length: 6 }, () => MARINHEIRO), 'a'), ...lado(Array.from({ length: 6 }, () => MARINHEIRO), 'b')])
    const personas = lutadoresDe([
      ...lado([kael, morvath, yume, mira, presa, sombra].map((persona) => persona.ficha), 'a'),
      ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => persona.ficha), 'b'),
    ])
    const casos = [
      { nome: 'Marinheiros (o 6×6 da B1)', pedido: (semente: number, mapa: boolean): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores: marinheiros, semente, opcoes: { ...OPCOES_DE_HOJE, mapa } }) },
      // B10c (B9b (k)): o B7 (3) mede o MAPA, então as personas jogam com a Simples (a Esperta, padrão da tela desde a B9a,
      // levava as 220 lutas acima dos 120 s do caso; o custo dela tem o caso próprio, abaixo).
      { nome: 'personas do laboratório', pedido: (semente: number, mapa: boolean): PedidoDeLuta => ({ sistema: SISTEMA_DO_LABORATORIO, lutadores: personas, semente, opcoes: { ...OPCOES_DO_BALANCEADOR, estrategia: 'simples', mapa }, catalogo: CONDICOES_DO_LABORATORIO }) },
    ]
    type Medida = { ms: number; rodadas: number }
    /**
     * T0 (auditor do bloco 8): sem e com o mapa INTERCALADOS luta a luta, a ordem trocando a cada semente (sem/com,
     * com/sem): a medida em blocos ("sem" sempre antes) dava ao "com" o JIT mais quente e saía ~20% a favor dele.
     */
    const medir = (pedido: (semente: number, mapa: boolean) => PedidoDeLuta, lutas: number): { sem: Medida; com: Medida } => {
      const sem: Medida = { ms: 0, rodadas: 0 }
      const com: Medida = { ms: 0, rodadas: 0 }
      for (let i = 0; i < lutas; i += 1) {
        for (const mapa of i % 2 === 0 ? [false, true] : [true, false]) {
          const inicio = performance.now()
          const rodadas = lutaAutomatica(pedido(1 + i, mapa)).rodada
          const medida = mapa ? com : sem
          medida.ms += performance.now() - inicio
          medida.rodadas += rodadas
        }
      }
      return { sem, com }
    }
    const razoes = casos.map(({ nome, pedido }) => {
      // O aquecimento (o JIT): sem ele, a primeira medida sai mais lenta só por ser a primeira.
      medir(pedido, AQUECIMENTO)
      const { sem, com } = medir(pedido, LUTAS)
      const razao = com.ms / sem.ms
      console.info(`[B7 desempenho] 100 lutas 6×6, ${nome}: sem mapa ${Math.round(sem.ms)} ms (${sem.rodadas} rodadas), com mapa ${Math.round(com.ms)} ms (${com.rodadas} rodadas): ${razao.toFixed(2)}× (teto ${TETO_DO_MAPA}×; meta da B7 ${META_DO_MAPA_MS} ms)`)
      return razao
    })
    const [controle] = razoes
    expect(controle, 'o controle (os Marinheiros não andam: com e sem o mapa é a mesma luta)').toBeGreaterThanOrEqual(CONTROLE_MIN)
    expect(controle, 'o controle (os Marinheiros não andam: com e sem o mapa é a mesma luta)').toBeLessThanOrEqual(CONTROLE_MAX)
    expect(razoes.every((razao) => razao <= TETO_DO_MAPA)).toBe(true)
  })

  it('B9b (k): a Esperta nas personas 6×6 sem mapa fica até TETO_DA_ESPERTA× a Simples nas mesmas lutas', { timeout: TETO_MS * 8 }, () => {
    const personas = lutadoresDe([
      ...[kael, morvath, yume, mira, presa, sombra].map((persona) => ({ ficha: persona.ficha, lado: 'a' as const })),
      ...[bastiao, cleriga, geomante, brakka, lyra, rosa].map((persona) => ({ ficha: persona.ficha, lado: 'b' as const })),
    ])
    const pedido = (semente: number, esperta: boolean): PedidoDeLuta => ({
      sistema: SISTEMA_DO_LABORATORIO,
      lutadores: personas,
      semente,
      opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: esperta ? 'esperta' : 'simples' },
      catalogo: CONDICOES_DO_LABORATORIO,
    })
    // Intercaladas luta a luta, a ordem trocando a cada semente (como o B7 (3)): a razão aguenta a carga de fora.
    const medir = (lutas: number): { simples: { ms: number; rodadas: number }; esperta: { ms: number; rodadas: number } } => {
      const simples = { ms: 0, rodadas: 0 }
      const esperta = { ms: 0, rodadas: 0 }
      for (let i = 0; i < lutas; i += 1) {
        for (const ehEsperta of i % 2 === 0 ? [false, true] : [true, false]) {
          const inicio = performance.now()
          const rodadas = lutaAutomatica(pedido(1 + i, ehEsperta)).rodada
          const medida = ehEsperta ? esperta : simples
          medida.ms += performance.now() - inicio
          medida.rodadas += rodadas
        }
      }
      return { simples, esperta }
    }
    medir(AQUECIMENTO_DA_ESPERTA)
    const { simples, esperta } = medir(LUTAS_DA_ESPERTA)
    // A Esperta joga outras lutas (outras rodadas): a razão é por rodada, não por luta.
    const razao = esperta.ms / Math.max(1, esperta.rodadas) / (simples.ms / Math.max(1, simples.rodadas))
    const cem = (ms: number): number => Math.round((ms * LUTAS) / LUTAS_DA_ESPERTA)
    console.info(`[B9b (k) desempenho] ${LUTAS_DA_ESPERTA} lutas 6×6 das personas sem mapa: Simples ${Math.round(simples.ms)} ms (${simples.rodadas} rodadas), Esperta ${Math.round(esperta.ms)} ms (${esperta.rodadas} rodadas): ${razao.toFixed(2)}× por rodada (teto ${TETO_DA_ESPERTA}×); 100 lutas ≈ Simples ${cem(simples.ms)} ms, Esperta ${cem(esperta.ms)} ms (meta da B1, a dos Marinheiros: ${ALVO_MS} ms)`)
    expect(razao).toBeLessThanOrEqual(TETO_DA_ESPERTA)
  })
})
