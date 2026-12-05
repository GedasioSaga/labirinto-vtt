// A entrada da medida intercalada (ver build.mjs): copiada para client/src/lib/treino do commit medido, nunca importada no app.
// As personas 6x6 do laboratório com a Simples, como o "B7 (3)" de cemLutas.desempenho.test.ts.
import { lutaAutomatica } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import { bastiao, brakka, cleriga, CONDICOES_DO_LABORATORIO, geomante, kael, lyra, mira, morvath, presa, rosa, sombra, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const lado = <T,>(fichas: readonly T[], ladoDaVaga: EscolhaDaVaga['lado']) => fichas.map((ficha) => ({ ficha, lado: ladoDaVaga }))
const personas = lutadoresDe([
  ...lado([kael, morvath, yume, mira, presa, sombra].map((p) => p.ficha), 'a'),
  ...lado([bastiao, cleriga, geomante, brakka, lyra, rosa].map((p) => p.ficha), 'b'),
] as EscolhaDaVaga[])

/** Uma luta: a semente, com ou sem o mapa; `extra` são opções a mais (ex.: { contornar: false } para o andar de antes). */
export function luta(semente: number, mapa: boolean, extra: Record<string, unknown> = {}): { rodada: number; texto: string } {
  // A chave 'estrategia' entra mesmo nos commits de antes dela (01/12): lá o robô só tinha a Simples.
  const opcoes = { ...OPCOES_DO_BALANCEADOR, estrategia: 'simples', mapa, ...extra } as typeof OPCOES_DO_BALANCEADOR
  const r = lutaAutomatica({ sistema: SISTEMA_DO_LABORATORIO, lutadores: personas, semente, opcoes, catalogo: CONDICOES_DO_LABORATORIO })
  return { rodada: r.rodada, texto: JSON.stringify(r) }
}
