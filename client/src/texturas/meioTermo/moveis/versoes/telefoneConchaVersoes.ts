/** Os outros TELEFONES-CONCHA: o caracol dormindo, o búzio e o náutilo, cada um acordado e dormindo. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { porTelefoneConcha } from '../telefoneConcha'
import type { VersoesDesenhadas } from '.'

export const versoesDoTelefoneConcha = {
  caracolDormindo: naPegada(0.7, 0.6, porTelefoneConcha('caracol', true)),
  buzio: naPegada(0.7, 0.6, porTelefoneConcha('buzio', false)),
  buzioDormindo: naPegada(0.7, 0.6, porTelefoneConcha('buzio', true)),
  nautilo: naPegada(0.7, 0.6, porTelefoneConcha('nautilo', false)),
  nautiloDormindo: naPegada(0.7, 0.6, porTelefoneConcha('nautilo', true)),
} as const satisfies VersoesDesenhadas
