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
  /**
   * B4: as CONDIÇÕES CRIADAS PELO MESTRE no catálogo. Ligada, a mesa da luta de teste oferece o catálogo que o pedido leva
   * (`catalogoDeCondicoes` da mesa, o contrato da Arena na L1; nunca `condicoesCriadas`, que guardaria a condição na
   * ficha) e a condição posta vale com as peças dela (o "Efeito na vez 5" tira 5). Desligada, ou sem catálogo no pedido:
   * vale só pelo nome, como antes.
   */
  readonly condicoesDoMestre: boolean
  /**
   * B6: as TÉCNICAS DE REAÇÃO (`roboDaReacao.ts`). Ligada, no golpe de Overload ou Surpresa a técnica que vale contra ele
   * defende; no golpe que tira 25% ou mais da vida de agora, a técnica que anula o golpe, se ele paga. Desligada: defende
   * só com o d20 (o Overload e a Surpresa entram cheios), como antes.
   */
  readonly reacoes: boolean
  /**
   * B6: o CONTRA-ATAQUE. Ligada, com o 20 no dado o robô escolhe "Contra-atacar" quando o melhor golpe dele vale mais que a
   * metade do dano que a esquiva evitaria, e usa o contra-ataque guardado com esse golpe (`contraDoRobo`, em robo.ts).
   * Desligada: nunca escolhe a saída contra, como antes.
   */
  readonly contraAtaque: boolean
}

/** Exatamente o robô de hoje (tudo o que ele já fazia, ligado): o site, a Arena e a aba das 100 lutas usam este. */
export const OPCOES_DE_HOJE: OpcoesDoRobo = { cura: true, apoio: true, concentrar: true, passivas: true, marca: true, formas: true, invocacao: false, condicoesDoMestre: false, reacoes: false, contraAtaque: false }

/**
 * O balanceador e as 100 lutas da Arena (L2): o robô de hoje mais a invocação e as condições do mestre (estas só valem
 * quando o pedido leva o catálogo: as 100 lutas da Arena não levam, e ficam iguais). O site segue com `OPCOES_DE_HOJE`.
 */
export const OPCOES_DO_TREINO: OpcoesDoRobo = { ...OPCOES_DE_HOJE, invocacao: true, condicoesDoMestre: true }

/**
 * B4: o padrão da tela "O que considerar" (tudo ligado) e do pedido ao worker do balanceador sem opções. B6: as reações e o
 * contra-ataque ligam só aqui; as 100 lutas da Arena (`OPCOES_DO_TREINO`) seguem defendendo só com o d20, sem menu para mudar.
 */
export const OPCOES_DO_BALANCEADOR: OpcoesDoRobo = { ...OPCOES_DO_TREINO, reacoes: true, contraAtaque: true }

/** Uma linha do menu "O que considerar": o rótulo da chave e a frase do que ela faz. */
export interface OpcaoNoMenu {
  readonly chave: keyof OpcoesDoRobo
  readonly rotulo: string
  readonly frase: string
}

/**
 * As linhas do menu, na ordem da tela (PLANO §3.1). Só as opções já construídas: cada etapa acrescenta a dela aqui e
 * em `OpcoesDoRobo`. O resultado ("Desligado por você") diz a opção pelo mesmo rótulo.
 */
export const OPCOES_NO_MENU: readonly OpcaoNoMenu[] = [
  { chave: 'cura', rotulo: 'Curar aliados', frase: 'cura o aliado mais ferido abaixo de 60% da vida' },
  { chave: 'apoio', rotulo: 'Buff e Debuff', frase: 'usa a técnica de apoio sem dano e a "Ligar e manter"' },
  { chave: 'concentrar', rotulo: 'Concentrar', frase: 'concentra de graça na 3ª carga ou esperando a técnica forte' },
  { chave: 'passivas', rotulo: 'Passivas e lembretes', frase: 'ativa a passiva cujo gatilho bateu e a Preparação' },
  { chave: 'marca', rotulo: 'Marca', frase: 'responde o "Marcar o alvo?" com o teste ou o SP' },
  { chave: 'formas', rotulo: 'Transformações', frase: 'ativa a forma que ele consegue pagar' },
  { chave: 'invocacao', rotulo: 'Invocação', frase: 'invoca e joga a carta do bando' },
  { chave: 'condicoesDoMestre', rotulo: 'Condições do mestre', frase: 'a condição criada no catálogo vale com as peças dela, não só pelo nome' },
  { chave: 'reacoes', rotulo: 'Técnicas de reação', frase: 'defende com a técnica que vale contra Overload e Surpresa, e anula o golpe forte' },
  // L3 (FORA): o "Age fora da vez" é o contra-ataque generalizado (uma coisa, um lugar): a mesma opção liga os dois.
  { chave: 'contraAtaque', rotulo: 'Contra-ataque e ação fora da vez', frase: 'com 20 no dado, contra-ataca quando o golpe dele vale mais que a metade do que evitaria; usa a técnica que dá a ação fora da vez (o comando no colega) e a ação guardada' },
]

/** As opções desligadas, pelo rótulo do menu (na ordem da tela): o "Desligado por você" do resultado. */
export function opcoesDesligadas(opcoes: OpcoesDoRobo): string[] {
  return OPCOES_NO_MENU.filter((linha) => !opcoes[linha.chave]).map((linha) => linha.rotulo)
}
