/** OS SALTOS DA HORA (22/12/2026, item 44): para onde vão "+1 h", "Amanhecer", "Meio-dia", "Anoitecer" e "Dia seguinte". Pura. */
import { momentoNoMinuto, minutoDoMomento, type MomentoDaMesa } from '../../lib/agendaDaCampanha'
import { solDoDia } from './data'
import { DIA_MAXIMO, MINUTOS_DO_DIA } from './limitesDaAgenda'
import type { CalendarioDaCampanha } from './tipos'

const MEIO_DIA = 720

/** A hora `minutos` depois. No último dia que a agenda aceita, para no fim dele. */
export function maisMinutos(agora: MomentoDaMesa, minutos: number): MomentoDaMesa {
  const corridos = (agora.dia - 1) * MINUTOS_DO_DIA + minutoDoMomento(agora) + minutos
  const dia = Math.floor(corridos / MINUTOS_DO_DIA) + 1
  return dia > DIA_MAXIMO ? momentoNoMinuto(DIA_MAXIMO, MINUTOS_DO_DIA - 1) : momentoNoMinuto(dia, corridos % MINUTOS_DO_DIA)
}

/** O próximo minuto `doDia(dia)`: ainda hoje, ou no dia seguinte se hoje já passou. */
function proximo(agora: MomentoDaMesa, doDia: (dia: number) => number): MomentoDaMesa {
  const hoje = doDia(agora.dia)
  if (hoje > minutoDoMomento(agora) || agora.dia >= DIA_MAXIMO) return momentoNoMinuto(agora.dia, Math.max(hoje, minutoDoMomento(agora)))
  return momentoNoMinuto(agora.dia + 1, doDia(agora.dia + 1))
}

export const proximoAmanhecer = (calendario: CalendarioDaCampanha, agora: MomentoDaMesa): MomentoDaMesa => proximo(agora, (dia) => solDoDia(calendario, dia).nascer)
export const proximoMeioDia = (agora: MomentoDaMesa): MomentoDaMesa => proximo(agora, () => MEIO_DIA)
export const proximoAnoitecer = (calendario: CalendarioDaCampanha, agora: MomentoDaMesa): MomentoDaMesa => proximo(agora, (dia) => solDoDia(calendario, dia).por)
