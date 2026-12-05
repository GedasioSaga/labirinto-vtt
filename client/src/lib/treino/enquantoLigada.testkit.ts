import { trocarUso } from '../batalha/mecanica/modelos'
import type { PecaStatus } from '../batalha/mecanica/pecas'
import { brakka, comAs, comDano, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'

/**
 * Bloco 18 (linhas 9 e 9b do laboratório, a parte do robô e do duelo do (e)): o "Enquanto a técnica X estiver ligada" de
 * uma passiva, que só liga com a ordem da batalha (`retratoDoDono` com as ligadas, 9b-SOS (d)). A Força da Fúria do Brakka
 * soma +20 de Força enquanto a Fúria estiver ligada (a Fúria nos `cartoesAtivos`, como a forma ativa do
 * `enquantoLigada.test.ts` do motor). Usado pelo caso do robô (`roboDoEnquanto.test.ts`) e pelo do duelo do site
 * (`duelo.enquanto.test.ts`).
 */

/** A técnica ligada do "Enquanto" (só o id e o nome: o "Enquanto" a lê pelos `cartoesAtivos`). */
export const FURIA = { id: 'c-furia-do-brakka', nome: 'Fúria' }
/** O que a Força da Fúria soma na Força. */
export const FORCA_DA_FURIA = 20
/** O dano do "Força + 25" do Brakka sem a Fúria: a Força dele (60) + 25. */
export const DANO_DA_FORCA = 85
/** O golpe de dano fixo entre os dois: acima dos 85 sem a Fúria, abaixo dos 105 com ela. */
export const DANO_DO_GOLPE_FIRME = 95

const FORCA_DA_FURIA_NA_PECA: PecaStatus = {
  tipo: 'status',
  quem: 'si',
  itens: [{ atributo: 'forca', modo: 'fixo', valor: FORCA_DA_FURIA, porcento: 0, de: 'forca', dura: 'batalha', turnos: 1 }],
  soSe: [{ id: 's1', tipo: 'ligada', cartao: FURIA }],
}

/** A passiva montada com o "Enquanto a Fúria estiver ligada". */
function forcaDaFuria(dono: Personagem): CartaoDaFicha {
  return tecnica('Força da Fúria', dono, (modelo) => ({ ...trocarUso(modelo, 'passiva'), pecas: [FORCA_DA_FURIA_NA_PECA] }))
}

/** O Brakka com a Força da Fúria, os `golpes` e a Fúria ligada ou não. */
function brakkaDaFuria(golpes: (dono: Personagem) => CartaoDaFicha[], ligada: boolean): Personagem {
  const ficha = comAs(brakka.ficha, [forcaDaFuria(brakka.ficha), ...golpes(brakka.ficha)])
  return { ...ficha, cartoesAtivos: ligada ? [FURIA.id] : [] }
}

/** Para o robô: o Golpe da Força (montado, "Força + 25") e o Golpe Firme (montado, 95 fixo), os dois sem custo. */
export function brakkaDaFuriaComDoisGolpes(ligada: boolean): Personagem {
  return brakkaDaFuria(
    (dono) => [
      tecnica('Golpe da Força', dono, (modelo) => {
        if (modelo.dano === undefined) throw new Error('o modelo golpe veio sem dano')
        return { ...modelo, custos: [], dano: { ...modelo.dano, base: { formula: 'Força + 25' } } }
      }),
      tecnica('Golpe Firme', dono, (modelo) => ({ ...modelo, custos: [], dano: comDano(modelo, DANO_DO_GOLPE_FIRME) })),
    ],
    ligada,
  )
}

/** A técnica antiga (sem mecânica montada: o dano é o da ficha, lido do texto), "Força + 25", sem custo. */
export const GOLPE_ANTIGO: CartaoDaFicha = { ...novoCartao('Golpe Antigo da Força'), campos: { acao: 'Ação Simples', custo: '-', tempo: '-', dano: 'Força + 25' } }

/**
 * Para o duelo do site: a técnica antiga, porque o dano da montada a regra refaz pelas peças (com as passivas); o da antiga
 * vem do que o duelo recalcula (`tecnicaRecalculada`, em duelo.ts).
 */
export function brakkaDaFuriaComOGolpeAntigo(ligada: boolean): Personagem {
  return brakkaDaFuria(() => [GOLPE_ANTIGO], ligada)
}
