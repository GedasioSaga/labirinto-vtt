import { ROTULO_DO_CARTAO as O_DIA_DELE } from '../vida/rotulosDaVida'
import type { Andar, Marca } from './oQueVale'

/** Os textos do cartão "Anda e vigia" da ficha (a patrulha, a rotina, o dia dele e a vigia). Nenhum vai ao jogador. */

export const TITULO_DO_CARTAO = 'Anda e vigia'
export const COMO_ANDA = 'Como anda'

export const NOME_DO_ANDAR: Readonly<Record<Andar, string>> = { patrulha: 'Patrulha', rotina: 'Rotina', dia: O_DIA_DELE }

export const FRASE_DO_ANDAR: Readonly<Record<Andar, string>> = {
  patrulha: 'Anda pelos pontos que você marcar no mapa.',
  rotina: 'Vai ao posto de cada turno quando o Estado do mundo muda, e aí larga a patrulha.',
  dia: 'Vive de Dia, de Tarde e de Noite pelo jeito dele. O Guarda corre atrás de quem vê.',
}

export const NOME_DA_MARCA: Readonly<Record<Marca, string>> = { vale: 'Vale agora', andando: 'Andando agora', parada: 'Parada', espera: 'Na próxima troca', guardada: 'Guardada' }

/** Com o dia dele, a patrulha e a rotina não andam: a que tem algo gravado está guardada, a vazia só não anda. */
export const GUARDADA = 'Guardada: agora vale O dia dele, e ela não anda por aqui. Ctrl+Z traz o dia de volta.'
export const VAZIA_COM_O_DIA = 'Agora vale O dia dele, e ela não anda por aqui. Ctrl+Z traz o dia de volta.'

/** Embaixo da Rotina sem estado do mundo: ela depende de um, e ele se cria noutra página. */
export const ESTADOS_NA_AVENTURA = 'Os estados do mundo ficam na página Aventura.'
export const IR_PARA_AVENTURA = 'Ir para Aventura'

export const AO_VER_UM_JOGADOR = 'Ao ver um jogador'
export const VIGIA_DESLIGADA = 'Desligada, não reage. Ligada, só avisa: mostra ? ou ! e não sai do lugar.'
export const VIGIA_LIGADA = 'Só avisa: mostra ? ou ! e não sai do lugar.'
export const FAZER_CORRER_ATRAS = 'Fazer correr atrás'
export const VIRA_GUARDA = 'Vira Guarda: anda, olha e corre atrás de quem vê. A patrulha e a rotina ficam guardadas. Ctrl+Z desfaz.'
export const trocaPorGuarda = (jeito: string) => `Troca ${jeito} por Guarda: anda, olha e corre atrás de quem vê. Ctrl+Z desfaz.`
export const E_GUARDA = 'É Guarda: quem manda é o Ao flagrar dele.'
export const VER_O_DIA_DELE = 'Ver O dia dele'
export const VIGIA_CALADA = 'A vigia está calada: quem manda é o Guarda.'
export const DESLIGAR_A_VIGIA = 'Desligar a vigia'
