import type { ComponentType, LazyExoticComponent } from 'react'
import type { AjudaDoAtributo } from '../lib/fechaduras/atributo'
import type { MetaDeDificuldade, PartidaDoRobo, RoboDeGente } from '../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura, TipoDeFechadura } from '../lib/fechaduras/tipos'

/**
 * O CONTRATO DE CADA TIPO DE FECHADURA (docs/design/fechaduras/PLANO.md,
 * "Contrato de cada tipo"). A moldura (`MolduraDaFechadura`) é comum: abrir,
 * fechar, desistir, venceu, falhou. Cada tipo põe só a tela do jogo e o robô,
 * na pasta dele (`fechaduras/<tipo>/`).
 */

/** Como o jogo acabou na tela. */
export type FimDaTela = { tipo: 'venceu' } | { tipo: 'falhou' }

/** O último aviso do host (ou do teste do mestre) enquanto se joga: "Senha errada. Restam 2 tentativas." */
export interface AvisoNaTela {
  id: number
  texto: string
}

export interface PropsDaTela {
  /** A fechadura; no jogador, sem o segredo (`fechaduraParaOJogador`). */
  fechadura: Fechadura
  /** A semente desta tentativa: a partida da tela sai dela. */
  semente: number
  /** Movimento reduzido do sistema: sem tremor, sem flash. */
  reduzido: boolean
  /** Chamar UMA vez quando a tentativa acaba. */
  aoTerminar: (fim: FimDaTela) => void
  /** Só a Senha: manda a tentativa para conferir (o host, ou o teste local do mestre). */
  aoTentarSenha: (tentativa: string) => void
  aviso: AvisoNaTela | null
  /**
   * A ajuda do atributo (`lib/fechaduras/atributo.ts`) na ficha de quem joga,
   * tirada ao abrir a tentativa; a tela passa o `alargarDoAtributo` à lógica,
   * e o mesmo alargar vai ao host no "venceu". `null` = nenhuma (o "Testar"
   * do mestre, a porta sem atributo, a ficha sem ele).
   */
  atributo: AjudaDoAtributo | null
  /** Mecanismo com peça que falta: a ficha de quem joga tem a peça na mochila? `null` = não falta peça, ou não se sabe (o "Testar" do mestre). */
  temAPeca: boolean | null
  /** "Ver como é": a mão (`<tipo>/mao.ts`) joga esta tela sozinha, com a fechadura do exemplo. */
  demonstracao?: boolean
  /** Só o disco: quantos números o jogador grava sem a página saber a combinação (o cofre do mapa). Ausente = o jogo da porta. */
  asCegas?: number
}

/** O robô do tipo: joga a `logica.ts` sem tela, pedindo ao robô de gente quando reagir e se errar. */
export type RoboDaFechadura = (fechadura: Fechadura, robo: RoboDeGente) => PartidaDoRobo

/** As metas do tipo: com relógio, por dificuldade; sem relógio (Senha, Mecanismo), `null` (mede passos e erros). */
export type MetasDoTipo = Readonly<Record<DificuldadeDaFechadura, MetaDeDificuldade>> | null

export interface DefinicaoDaFechadura {
  tipo: TipoDeFechadura
  nome: string
  /** O que o jogador faz, em uma linha (o editor mostra). */
  resumo: string
  /** A porta para que ele foi pensado. */
  portaSugerida: string
  Tela: LazyExoticComponent<ComponentType<PropsDaTela>>
  /** `null` = o robô do tipo ainda não foi feito. */
  robo: RoboDaFechadura | null
  metas: MetasDoTipo
}

/** A fase da moldura. `conferindo` = a tela acabou e espera o host. */
export type EstadoDaMoldura =
  | { fase: 'jogando' }
  | { fase: 'conferindo' }
  | { fase: 'venceu'; texto: string }
  | { fase: 'falhou'; texto: string }
  | { fase: 'recusado'; texto: string }
