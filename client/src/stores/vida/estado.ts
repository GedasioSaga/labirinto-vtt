import type { ConeDaFicha } from '../../lib/vida/cones'
import type { FichaComVida } from '../../lib/vida/fichas'
import type { FurtividadeDaFicha } from '../../lib/vida/furtividade'
import type { BarulhoNaCena, OuvidosDoGuarda } from '../../lib/vida/barulho'
import type { VistosDosGuardas } from '../../lib/vida/juizes'
import type { LutaDaCena } from '../../lib/vida/luta'
import type { SuspeitaDeUm } from '../../lib/vida/suspeita'
import type { AvisosDaCena } from '../../lib/vida/tiro'
import type { Figurante, Ponto } from '../../lib/vida/tipos'
import type { OcupacaoDosAssentos } from '../../regras/vida/assentos'
import type { AlarmeDaCena, NivelDaCena } from '../../regras/vida/alarme'
import type { FurtividadeNoFio, PorQueNaoPedra } from '../../regras/vida/furtividade'
import type { JuizDaFicha } from '../../regras/vida/juiz'
import type { ModoDoBarulho } from '../../types/mapa/vida'

/** O tipo da store da vida (`stores/vidaStore.ts`, o relógio da rotina de NPC). Só tipos. */
export interface VidaState {
  /** Os figurantes de cada cena (id da cena; `''` no mapa solto). */
  gente: ReadonlyMap<string, readonly Figurante[]>
  /**
   * Cidade viva, C3: a ocupação dos assentos de cada cena (`regras/vida/assentos.ts`), refeita a cada passo da gente.
   * Da sessão: nunca vai ao mapa, ao arquivo nem à jogadora.
   */
  assentos: ReadonlyMap<string, OcupacaoDosAssentos>
  /** O passeio de cada ficha com vida (a sala, o alvo, o trecho, a espera). */
  fichas: ReadonlyMap<string, FichaComVida>
  /** O cone de cada ficha com vida, por cena (R0.3), refeito a cada tique. */
  cones: ReadonlyMap<string, readonly ConeDaFicha[]>
  /** As marcas "?"/"!" e as ondas do barulho no ar, por cena (R0.3). */
  avisos: ReadonlyMap<string, AvisosDaCena>
  /** R3.2: a suspeita de cada guarda (id da ficha) sobre cada ficha de jogador. Da sessão: nunca vai ao jogador nem ao arquivo. */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  /** R3.1: o que cada guarda ouviu e até quando está arisco. Da sessão. */
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  /**
   * R4.2, O JUIZ DE CADA FICHA DE JOGADOR (`regras/vida/juiz.ts`, o mesmo da prova das 200 perseguições): o alcance que
   * espera o mestre e a "pega" (presa ou na luta). Da sessão. Só a "pega" chega à jogadora (a ficha presa fica
   * congelada), e só depois da decisão do mestre.
   */
  juizes: ReadonlyMap<string, JuizDaFicha>
  /** R4.1, "Só me avisa": quem viu quem, até quando a linha fica no cartão do mestre. */
  vistos: VistosDosGuardas
  /**
   * R4.3, O ALARME E O NÍVEL DE CADA CENA (`regras/vida/alarme.ts`): Calmo, Atento ou Caçada, o alarme que toca e as cordas
   * cortadas. Da sessão: nunca vai ao mapa, ao arquivo nem ao jogador. Cena ausente = calma.
   */
  alarmes: ReadonlyMap<string, AlarmeDaCena>
  /** R4.3: muda o alarme da cena (calar, cortar a corda, consertar) na hora, mesmo com o relógio andando. */
  mudarOAlarme: (mudar: (a: AlarmeDaCena, agora: number) => AlarmeDaCena, sceneId?: string) => void
  /** R4.3: o mestre põe a cena num nível; a Caçada manda os guardas ao último lugar visto (se houver). */
  mudarNivel: (nivel: NivelDaCena, sceneId?: string) => void
  /** R4.3: o mestre toca o alarme `objeto` (a corda cortada não toca). Devolve se tocou. */
  tocarAlarme: (objeto: string, sceneId?: string) => boolean
  /** R4.3, "Acalmar também": todos esquecem (as presas ficam soltas) e a cena volta a Calmo, sem som. */
  acalmarACena: (sceneId?: string) => void
  /**
   * R4.4, A LUTA DE CADA CENA (`lib/vida/luta.ts`): onde, desde quando, os guardas que ouviram e os que entraram. Da
   * sessão: nunca vai ao mapa, ao arquivo nem ao jogador. Enquanto dura, os NPCs com vida da cena param.
   */
  lutas: ReadonlyMap<string, LutaDaCena>
  /** R4.4: a luta começa junto da ficha `ficha` ("Abrir batalha"); `dentro` = os guardas que já estão nela. */
  comecarALuta: (ficha: string, dentro: readonly string[], sceneId?: string) => void
  /** R4.4: o mestre decide se os guardas que ouviram entram. */
  guardasDaLuta: (entram: boolean, sceneId?: string) => void
  /** R4.4, "A luta acabou": quem estava nela volta à rotina e ninguém mais fica parado. */
  terminarALuta: (sceneId?: string) => void
  /**
   * R4.2, A MÃO DO MESTRE NOS GUARDAS: aplica uma ação pura de `lib/vida/guarda.ts` (prender, soltar, deixar passar,
   * parar...) no estado de agora; `folga` zera a suspeita de todos os guardas sobre essa ficha (solto por um, solto por
   * todos). O juiz e a ficha presa se acertam na hora.
   */
  mudarOsGuardas: (mudar: (fichas: ReadonlyMap<string, FichaComVida>, agora: number) => Map<string, FichaComVida>, folga?: readonly string[]) => void
  /** R3.2: as fichas dos jogadores da sala (quem a doApp diz que joga): só elas enchem a suspeita. */
  fichasDosJogadores: ReadonlySet<string>
  definirFichasDosJogadores: (ids: ReadonlySet<string>) => void
  /** Um tiro (o pico do R0.3) em `origem`, na cena `sceneId` (padrão: a aberta). Devolve quantos ouviram. */
  tiro: (origem: Ponto, opcoes?: { sceneId?: string; piso?: number; alcance?: number; sustoMs?: number }) => { gente: number; fichas: number }
  /**
   * R3.3, O RUÍDO DO MESTRE: o barulho numa cena com vida, com o mesmo alcance do som dos jogadores. A linha da Cena
   * (Não, Me avisa, Ouvem) diz se os NPCs reagem; `jogadoresQueOuviram` vira a causa das marcas. `null` = cena sem vida.
   */
  barulho: (origem: Ponto, opcoes: { alcance: number; jogadoresQueOuviram: readonly string[]; sceneId?: string; piso?: number; deixado?: boolean; modo?: ModoDoBarulho }) => BarulhoNaCena | null
  /**
   * R5.1, A FURTIVIDADE DE CADA FICHA DE JOGADOR (`lib/vida/furtividade.ts`): o passo que soa, a pedra, a lanterna, a
   * borda e o "Te viram". Da sessão: nunca vai ao mapa nem ao arquivo; ao jogador vai só o que a tela dele mostra.
   */
  furtividade: ReadonlyMap<string, FurtividadeDaFicha>
  /** R5.2: a tela da furtividade de cada ficha de jogador, por cena (`telasDaFurtividade`). Sai só pelo `net/vidaNoHost.ts`. */
  telasDaFurtividade: ReadonlyMap<string, ReadonlyMap<string, FurtividadeNoFio>>
  /** R5.1: a ficha joga uma pedra em `alvo` (até 6 casas, onde ela vê, uma a cada 10 s); o barulho sai onde ela cai. */
  jogarPedra: (tokenId: string, alvo: Ponto, opcoes?: { sceneId?: string; jogadoresQueOuviram?: readonly string[] }) => { ok: true; esperaS: number } | { ok: false; porque: PorQueNaoPedra | 'semCena'; faltaMs?: number }
  /** R5.1: acende ou apaga a lanterna da ficha (só vale com a Furtividade ligada na cena). */
  acenderLanterna: (tokenId: string, acesa: boolean) => void
  /** Um tique do relógio. */
  darPasso: () => void
  /** R2.3, "Já estar lá": cada ficha com dia aparece no lugar da hora da sessão de agora. Devolve quantas mudaram. */
  porNaHora: () => number
  /**
   * R1.2, O SUSTO DA ÁREA (o botão do painel da gente): a gente dela corre para longe do meio da sala e volta aos poucos,
   * todos até o fim da volta da área (`AreaDeGente.susto`, 60 s); enquanto isso, ninguém nasce nela. Devolve quantos correram.
   */
  assustarAArea: (areaId: string, sceneId?: string) => number
  /** R1.2, "Falo com aquele ali": o figurante sai da multidão (virou ficha no mapa). */
  tirarFigurante: (id: number, sceneId?: string) => void
  /** Tira os figurantes e esquece os passeios (o mapa fica como está). */
  reset: () => void
}
