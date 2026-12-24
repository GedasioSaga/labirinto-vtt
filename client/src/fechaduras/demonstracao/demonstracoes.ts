import type { Fechadura, TipoDeFechadura } from '../../lib/fechaduras/tipos'
import { EXEMPLO_DO_ARROMBAR } from '../arrombar/mao'
import { EXEMPLO_DO_COFRE, EXEMPLO_DO_COFRE_MUDO } from '../cofre/mao'
import { EXEMPLO_DO_LOCK_PICK } from '../lockpick/mao'
import { EXEMPLO_DO_MECANISMO } from '../mecanismo/mao'
import { EXEMPLO_DAS_RUNAS } from '../runas/mao'
import { EXEMPLO_DA_SENHA } from '../senha/mao'

export interface DemonstracaoDaFechadura {
  /** A fechadura que a demonstração abre: inventada, nunca a da porta (senha, combinação e selo do mestre ficam fora). */
  exemplo: Fechadura
  /** O que fazer, de 1 a 3 frases curtas. */
  frases: readonly string[]
}

/** O "Ver como é" de cada tipo; a "De mentira" (só das provas) não tem. */
export const DEMONSTRACOES: Readonly<Partial<Record<TipoDeFechadura, DemonstracaoDaFechadura>>> = {
  lockpick: { exemplo: EXEMPLO_DO_LOCK_PICK, frases: ['Segure para erguer o pino.', 'Quando ele estalar e brilhar, solte.', 'Um pino de cada vez, até o último.'] },
  arrombar: { exemplo: EXEMPLO_DO_ARROMBAR, frases: ['A marca vai e volta na barra.', 'Empurre quando ela passar pela zona clara.', 'Acerte seguido, até a porta ceder.'] },
  cofre: { exemplo: EXEMPLO_DO_COFRE, frases: ['Segure para girar o disco.', 'Quando ele clicar, solte.', 'O próximo número é para o outro lado.'] },
  runas: { exemplo: EXEMPLO_DAS_RUNAS, frases: ['Gire os anéis até as runas do selo ficarem na marca.', 'Um anel pode levar o vizinho junto.'] },
  mecanismo: { exemplo: EXEMPLO_DO_MECANISMO, frases: ['Ponha engrenagens nos eixos, da manivela até a trava.', 'Cada uma precisa encostar na próxima.', 'Depois puxe a alavanca.'] },
  senha: { exemplo: EXEMPLO_DA_SENHA, frases: ['Digite a senha que você achou na aventura.', 'Depois toque em OK.'] },
}

/** O disco que não clica se joga de outro jeito: para no número que a pessoa já sabe. */
const COFRE_MUDO: DemonstracaoDaFechadura = { exemplo: EXEMPLO_DO_COFRE_MUDO, frases: ['Segure para girar o disco.', 'Pare no número da combinação e solte.', 'O próximo número é para o outro lado.'] }

/** A demonstração desta fechadura; `null` = o tipo não tem. `asCegas`: o disco do cofre do mapa, que nunca clica. */
export function demonstracaoDe(fechadura: Fechadura, asCegas?: number): DemonstracaoDaFechadura | null {
  if (fechadura.tipo === 'cofre' && (asCegas !== undefined || fechadura.clique === false)) return COFRE_MUDO
  return DEMONSTRACOES[fechadura.tipo] ?? null
}
