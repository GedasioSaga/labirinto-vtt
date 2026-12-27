import type { ForaNoFio } from '../../net/protocoloDaVista'
import { ehFundoDaCena } from '../../regras/fundoDaCena'

interface FundoDoPiso {
  readonly fundoDaCena?: ForaNoFio
  readonly fundoNoEscuro: boolean
}

/** O fundo da cena, quando é um dos 15 desenhos (as três vistas do alto entram por outro caminho, em DOM). */
export const fundoDaCenaDe = (fora: ForaNoFio | undefined): ForaNoFio | undefined => (fora !== undefined && ehFundoDaCena(fora.paisagem) ? fora : undefined)

/**
 * Atrás do piso em que ela está. Com o piso de baixo por trás (num andar de cima), quem leva o fundo é ele, e o "Fundo no
 * lugar do escuro" não vale em nenhum dos dois (27/12/2026): o nunca visto deste piso cobria com o fundo o chão de baixo que
 * ela já tinha visto. Fica o escuro de sempre, igual ao da opção desligada.
 */
export const fundoDoPisoDela = (fora: ForaNoFio | undefined, comPisoDeBaixo: boolean): FundoDoPiso =>
  comPisoDeBaixo ? { fundoNoEscuro: false } : { fundoDaCena: fundoDaCenaDe(fora), fundoNoEscuro: fora?.noEscuro === true }
