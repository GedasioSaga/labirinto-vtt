/**
 * A FURTIVIDADE DA CENA (R5.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §5 e §7): o que o jogador
 * ganha para passar escondido. Desligada de fábrica: o mestre liga em Cena › Furtividade, cena por cena
 * (`ROTINA-NO-PROGRAMA.md`, decisão 3). Desligada, nada disso aparece na tela do jogador e o guarda que a flagra só
 * avisa o mestre (`DESENHO.md` §4, "Furtividade desligada só avisa").
 *
 * Cada efeito liga e desliga, com valor (regra do dono). Mora em `MapData.vidaDaCena.furtividade`, lido pelo leitor
 * tolerante (`regras/vida/furtividade.ts`, `lerFurtividade`). Nunca vai ao jogador: ele recebe só o que a tela dele
 * mostra (o anel, o medidor, "Te viram", a borda), montado no mestre.
 *
 * Esconderijo fica FORA até o dono dizer sim (goal de 15/12/2026).
 */

/** Fôlego: "Sempre: 5 casas a cada 3 s" (a opção recomendada do `DESENHO.md` §5). Desligado, ela anda sem teto. */
export interface FolegoDaFurtividade {
  ligado: boolean
  /** Casas que ela pode andar na janela. */
  casas: number
  /** A janela, em segundos. */
  segundos: number
}

/** A pedra: jogar faz barulho onde ela cai, pela mesma onda do Ruído do mestre (R3). */
export interface PedraDaFurtividade {
  ligada: boolean
  /** O alcance do barulho, em casas (o "Pedra jogada" do protótipo: 10). */
  alcance: number
  /** Até quantas casas ela joga (6), e só onde vê. */
  distancia: number
  /** Segundos entre uma pedra e a outra (10). */
  esperaS: number
}

/** A lanterna: quem a leva acesa não está no escuro (o 0,3 da suspeita some); o guarda de noite leva a dele. */
export interface LanternaDaFurtividade {
  ligada: boolean
  /** Até quantas casas a lanterna do guarda clareia quem está perto (3). */
  raio: number
}

/** O anel do passo: o andar faz barulho conforme o jeito de andar (devagar 1, andando 3, correndo 7 casas). */
export interface AnelDaFurtividade {
  ligado: boolean
}

/** A borda vermelha: acende com o perseguidor na tela dela e some tantos segundos depois que ele sai dela. */
export interface BordaDaFurtividade {
  ligada: boolean
  segundos: number
}

export interface FurtividadeDaCena {
  ligada: boolean
  folego?: FolegoDaFurtividade
  pedra?: PedraDaFurtividade
  lanterna?: LanternaDaFurtividade
  anel?: AnelDaFurtividade
  borda?: BordaDaFurtividade
  /** "Contar ao jogador como foi visto": a frase longa ("Te viram: a 4 casas, no claro, correndo."). Desligada. */
  contarComoFoiVisto?: boolean
}

export const FURTIVIDADE_PADRAO: Readonly<Required<FurtividadeDaCena>> = {
  ligada: false,
  folego: { ligado: true, casas: 5, segundos: 3 },
  pedra: { ligada: true, alcance: 10, distancia: 6, esperaS: 10 },
  lanterna: { ligada: true, raio: 3 },
  anel: { ligado: true },
  borda: { ligada: true, segundos: 4 },
  contarComoFoiVisto: false,
}

/** Os limites de cada valor (o leitor tolerante e os campos da Cena usam os mesmos). */
export const LIMITES_DA_FURTIVIDADE = {
  folegoCasas: { min: 1, max: 30 },
  folegoSegundos: { min: 1, max: 10 },
  pedraAlcance: { min: 1, max: 30 },
  pedraDistancia: { min: 1, max: 12 },
  pedraEsperaS: { min: 0, max: 60 },
  lanternaRaio: { min: 1, max: 10 },
  bordaSegundos: { min: 1, max: 15 },
} as const

/** A furtividade com os padrões no que falta (ausente = desligada). */
export function furtividadeCompleta(f: FurtividadeDaCena | undefined): Readonly<Required<FurtividadeDaCena>> {
  return f === undefined ? FURTIVIDADE_PADRAO : { ...FURTIVIDADE_PADRAO, ...f }
}
