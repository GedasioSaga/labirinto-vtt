import { create } from 'zustand'
import { abrirAoLado, darLugarAJanela, prefereAoLado } from '../aoLado/estado'
import type { AlvoDaCitacao } from '../editor/citacao'
import type { OndeEsta } from '../estado/lugar'
import { rascunhoAberto } from '../estado/rascunhos'
import type { AbrirNaMesa } from '../mesa/ponte'
import type { AbaDoVerbete } from './protocolo'

/**
 * A PORTA DO PRELÚDIO NO EDITOR, no pacote principal (pequena de propósito):
 * o fio inteiro (`mesaDoPreludio.ts`) só baixa no primeiro "Abrir o Prelúdio".
 * O Prelúdio abre num lugar por vez: na janela própria ou ao lado do mapa (P7).
 */

/** Um verbete (a sessão, com o quadro dela). */
interface FocoNoVerbete {
  readonly verbeteId: string
  readonly aba: AbaDoVerbete | null
  /** A seção do pino ligado (P3): a janela rola até ela e a marca. */
  readonly secaoId?: string
}

/** Onde o Prelúdio abre: num verbete, no ponto de um quadro que o roteiro cita, ou no lugar em que a outra tela dele estava. */
export type FocoNoPreludio = FocoNoVerbete | AlvoDaCitacao | OndeEsta

/** O que só o App sabe fazer pela janela do Prelúdio. */
export interface DepsDaMesa {
  /** Abre o mapa do link na cena e no pino. Com trabalho não salvo em outro mapa, faz o que `naoSalvo` diz (o padrão pergunta aqui mesmo). */
  readonly abrirNaMesa: AbrirNaMesa
  readonly avisar: (texto: string) => void
}

/** Para o painel ao lado do mapa saber que o Prelúdio está na janela. */
export const useJanelaDoPreludio = create<{ readonly aberta: boolean }>()(() => ({ aberta: false }))

/** Há janela do Prelúdio aberta, até onde a principal sabe? (A tela do Prelúdio na principal não abre junto: os dois editariam os mesmos verbetes.) */
export function janelaDoPreludioAberta(): boolean {
  return useJanelaDoPreludio.getState().aberta
}

/** Só o fio (`mesaDoPreludio.ts`) chama. */
export function marcarJanelaDoPreludio(estado: boolean): void {
  useJanelaDoPreludio.setState({ aberta: estado })
}

let depsDoApp: DepsDaMesa | null = null

/** O App entrega, ao montar, como abrir um link na mesa e avisar: a ficha do pino ligado abre o Prelúdio sem receber isso por propriedade. */
export function registrarDepsDaMesa(deps: DepsDaMesa | null): void {
  depsDoApp = deps
}

/** "Abrir no Prelúdio" de uma coisa do mapa (P3): o Prelúdio no verbete e na seção. */
export function abrirNoPreludio(foco: FocoNoPreludio): void {
  if (depsDoApp === null) return
  abrirOPreludio(foco, depsDoApp)
}

/** Um link do mapa: vai para onde o Prelúdio já está; fechado, para onde o mestre o usou por último (a janela, se nunca escolheu). */
export function abrirOPreludio(foco: FocoNoPreludio | null, deps: DepsDaMesa): void {
  if (!janelaDoPreludioAberta() && prefereAoLado()) abrirAoLado({ foco })
  else abrirOPreludioEmJanela(foco, deps)
}

const PAINEL_NAO_GRAVOU = 'O Prelúdio não gravou a última mudança: ele continua ao lado do mapa, com o "Tentar de novo".'
const NAO_ABRIU = 'O Prelúdio não abriu em janela. Feche e abra o Labirinto de novo.'

/** "Trazer para cá": a janela grava e fecha. `null` = pode abrir ao lado; senão, o motivo. */
export async function fecharAJanela(): Promise<string | null> {
  if (depsDoApp === null) return 'A mesa ainda não está pronta.'
  const deps = depsDoApp
  const fio = await import('./mesaDoPreludio').catch(() => null)
  return fio === null ? NAO_ABRIU : fio.mesaDoPreludio(deps).fechar()
}

/** "Mostrar a janela" e "Pôr em janela", do painel (que não recebe as portas do App). */
export function mostrarAJanela(foco: FocoNoPreludio | null): void {
  if (depsDoApp !== null) abrirOPreludioEmJanela(foco, depsDoApp)
}

/** Abre a janela do Prelúdio, ou traz para a frente a que existe, e leva ao `foco` (`null` = onde ela está). */
export function abrirOPreludioEmJanela(foco: FocoNoPreludio | null, deps: DepsDaMesa): void {
  // O que ainda não foi salvo só existe na tela do painel, que vai sair: ele fica, e o mestre decide.
  const porSalvar = rascunhoAberto()
  if (porSalvar !== null) return deps.avisar(porSalvar)
  // Dois Prelúdios não ficam abertos juntos: o painel ao lado do mapa grava e sai antes.
  void darLugarAJanela().then((saiu) => {
    if (!saiu) return deps.avisar(PAINEL_NAO_GRAVOU)
    return import('./mesaDoPreludio').then(
      ({ mesaDoPreludio }) => mesaDoPreludio(deps).abrir(foco),
      () => deps.avisar(NAO_ABRIU),
    )
  })
}
