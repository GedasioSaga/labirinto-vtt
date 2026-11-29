/**
 * AS OPÇÕES DO ROBÔ DO TREINO (balanceador completo, docs/design/balanceador-completo/PLANO.md §3, B3): o que o robô
 * considera numa luta. Cada chave liga ou desliga uma coisa que ele já sabe fazer; desligada, ele faz como o comentário
 * diz e o resto da luta segue igual. Puro: sem React, sem store.
 *
 * Só entram aqui as opções já construídas: cada etapa do plano acrescenta as dela (consumíveis, reações, mapa...), com
 * a linha em `coberturaDoRobo.ts`. O site, a Arena e a aba das 100 lutas jogam com `OPCOES_DE_HOJE` (o robô de antes da
 * B3); a tela "O que considerar" (B4) monta as dela.
 */
export interface OpcoesDoRobo {
  /** Curar aliados (a técnica que cura o mais ferido abaixo de 60%). Desligada: o robô nunca cura. */
  readonly cura: boolean
  /** Buff e Debuff sem dano (a técnica de apoio, a "Ligar e manter" com selo). Desligada: nunca usa técnica de apoio. */
  readonly apoio: boolean
  /** Concentrar (de graça na 3ª carga, ou esperando a recarga da técnica forte). Desligada: nunca concentra. */
  readonly concentrar: boolean
  /**
   * Passivas: ativar a passiva cujo gatilho bateu, o "Ativar" do lembrete e a Preparação para a Batalha. Desligada: nunca
   * ativa nem aplica a Preparação. O "a cada turno" (o custo da forma e da técnica mantida, o Sangrando, o Queimando) e o
   * "Tentar sair" da condição continuam respondidos: são regra e custo, e o "Agora não" neles tiraria o dano e o custo.
   */
  readonly passivas: boolean
  /**
   * A marca (o "Marcar o alvo?" do Olhar Artístico): o teste com CD; sem CD (o "rolei fora") ou sem custo, o "Passou"
   * (o robô dá o teste por passado); senão o SP. Desligada: responde "Agora não" (o teto de baixo da passiva).
   */
  readonly marca: boolean
  /** Transformações (a forma desligada que ele paga). Desligada: nunca ativa forma. */
  readonly formas: boolean
  /**
   * L2 (laboratório de mecânicas §3.3): a INVOCAÇÃO. Ligada, a mesa da luta de teste cria o invocado (`criarMesaEmMemoria`
   * com `comInvocados`), o robô invoca quando o máximo não está cheio e ele paga (o Ultra primeiro: com a carga cheia,
   * ele vale) e joga a carta do bando (cada membro no alvo sugerido); o dano do bando soma na linha do dono. Desligada:
   * a técnica de invocação fica de fora, como antes (o duelo e a luta do site ainda não invocam).
   */
  readonly invocacao: boolean
}

/** Exatamente o robô de hoje (tudo o que ele já fazia, ligado): o site, a Arena e a aba das 100 lutas usam este. */
export const OPCOES_DE_HOJE: OpcoesDoRobo = { cura: true, apoio: true, concentrar: true, passivas: true, marca: true, formas: true, invocacao: false }

/** O balanceador e as 100 lutas da Arena (L2): o robô de hoje mais a invocação. O site segue com `OPCOES_DE_HOJE`. */
export const OPCOES_DO_TREINO: OpcoesDoRobo = { ...OPCOES_DE_HOJE, invocacao: true }
