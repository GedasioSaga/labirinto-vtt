import type { CanhoesDaLuta } from './canhaoNaLuta'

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
   * Passivas: ativar a passiva cujo gatilho bateu, o "Ativar" do lembrete e a Preparação para a Batalha, e deixar valer a
   * que dispara sozinha no motor (o "Anula o dano", a forma que liga ao ser atingido; B26). Desligada: nada disso vale,
   * nem a Preparação; a passiva que vale sempre (o atributo, a raça) continua. O "a cada turno" (o custo da forma e da técnica mantida, o Sangrando, o Queimando) e o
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
   * B8 do balanceador: os COMPANIONS DA FICHA. Ligada, a mesa da luta de teste põe na grade os companions que o dono leva
   * (`criarMesaEmMemoria` com `comCompanions`; as cópias vêm de `comOsCompanionsDasFichas`): antes da 1ª vez, cada dono
   * leva a escolha de sempre da ficha, cada companion ganha vaga (`a1c1`) e carta própria e o robô joga por ele; o dano
   * soma na linha do dono ("Rei Lázaro (com companions)"). Desligada: o dono luta sozinho, como antes.
   */
  readonly companions: boolean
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
  /**
   * B5: os ITENS CONSUMÍVEIS E AS BALAS (`roboDosItens.ts`). Ligada, o consumível de cura entra no lugar da técnica de cura
   * que falta (o mesmo limiar de 60% e 30%), o de dano é golpe candidato, o de condição sai como o Debuff sem dano, o de
   * reviver vai no aliado caído (com `reviver`), e o Atacar com a arma de balas leva a de mais dano que a mochila tem.
   * Desligada: nunca usa item nem escolhe bala, como antes.
   */
  readonly consumiveis: boolean
  /**
   * B5: o IMBUIR (a peça da "Ligar e manter" ligada). Ligada, o golpe responde o elemento de mais dano que ele paga com o
   * SP que sobra depois do custo da técnica mais forte dele. Desligada: sempre "Não", como antes.
   */
  readonly imbuir: boolean
  /**
   * B5: o CUSTO PERGUNTADO NA HORA. Ligada, a técnica de custo que a tela perguntaria é paga pelo valor de partida da tela
   * (a sugestão da ficha, "10% do SP"); sem valor de partida (a tela começaria vazia) continua de fora. Desligada: pula.
   */
  readonly custoPerguntado: boolean
  /** B5: VÁRIOS ALVOS. Ligada, a técnica "vários (até N)" acerta os N inimigos mais feridos. Desligada: só o alvo sugerido. */
  readonly variosAlvos: boolean
  /** B5: TROCAR O ALVO RECUSADO. Ligada, o inimigo que "não pode ser alvo" dá lugar ao próximo. Desligada: o robô perde a vez. */
  readonly trocarAlvo: boolean
  /** B5: REVIVER. Ligada, a técnica de reviver (e, com `consumiveis`, o item) vai no aliado caído. Desligada: nunca revive. */
  readonly reviver: boolean
  /** B5: a ARMA MONTADA (peças). Ligada, o Atacar com ela entra pelo dano das peças. Desligada: o robô não ataca com ela. */
  readonly armaMontada: boolean
  /**
   * B7: o MAPA SIMPLES (a grade 12 x 8 da Arena, sem paredes). Ligada, cada ficha tem casa na mesa da luta de teste: o
   * robô anda até o alvo (o limite de casas da vez), o golpe só sai no alcance, a área mira o centro e a direção que pegam
   * mais inimigos, e a aura, a zona e o empurrão valem. Desligada: a luta sem posição, como antes.
   */
  readonly mapa: boolean
  /**
   * B10i ("Ficou da B10-robô" (b) do balanceador, bloco 17): PISA NA ARMADILHA À VISTA. Com o mapa, o robô evita a
   * armadilha que vê (a casa dela conta como ocupada, `casasDasArmadilhasQueEvita`), e contra ele a armadilha à vista era
   * parede: quem se cerca de uma nunca apanhava de quem bate de perto. Ligada: quando nenhum golpe sai sem pisar e o disparo
   * de todas as armadilhas à vista não o derruba, ele pisa (anda por elas e toma o disparo), como gente na mesa. Desligada: a
   * parede de antes. Só no balanceador; o site, o duelo, a luta v4 e as 100 lutas da Arena seguem sem (e sem mapa).
   */
  readonly pisaNaArmadilha: boolean
  /**
   * O DANO A CÉU ABERTO (a chuva de fogo da mecânica 7, 15/12/2026, e as pedras do vulcão, 30/12/2026): a arena é toda a céu aberto. Ligada, quem começa a vez perde o "Dano a céu
   * aberto" da cena aberta (`PedidoDeLuta.danoDoCeu`, o mesmo `condicoesDaVez` da mesa). Sem dano no pedido, nada muda.
   */
  readonly chuvaDeFogo: boolean
  /** O valor da opção `chuvaDeFogo`: o "Dano a céu aberto" da cena aberta (`danoQueCaiDoCeu`). Ausente ou 0 = nada cai. */
  readonly danoDoCeu?: number
  /**
   * O RAIO DO MESTRE (31/12/2026): ligada, com "O raio que eu soltar machuca" ligado na atmosfera da cena aberta, um raio cai por rodada, em média,
   * em quem a semente sortear no começo da vez (`ceuDaLuta.ts`). Sem dano no pedido, nada muda.
   */
  readonly raio: boolean
  /** O valor da opção `raio`: o dano de um raio na cena aberta. Ausente ou 0 = nenhum. */
  readonly danoDoRaio?: number
  /**
   * OS RAIOS NUMA ÁREA (31/12/2026): ligada, com uma área que machuca na cena aberta, um raio dela pega um por rodada, em média, em quem a semente
   * sortear no começo da vez. Soma ao raio do mestre. Sem dano no pedido, nada muda.
   */
  readonly raiosNaArea: boolean
  /** O valor da opção `raiosNaArea`: o maior dano de um raio das áreas da cena aberta (`danoDosRaiosNaArea`). Ausente ou 0 = nenhum. */
  readonly danoDosRaiosNaArea?: number
  /**
   * A LAVA QUE FERE (31/12/2026): ligada, com uma lava que fere na cena aberta, ela pega um por rodada, em média, em quem a semente sortear no
   * começo da vez (a arena não tem lava no chão). Sem dano no pedido, nada muda.
   */
  readonly lava: boolean
  /** O valor da opção `lava`: o maior dano de uma lava da cena aberta (`danoDaLavaNaCena`). Ausente ou 0 = nenhuma. */
  readonly danoDaLava?: number
  /**
   * O CANHÃO (25/12/2026): ligada, cada lado usa o canhão dele na cena aberta (`canhaoNaLuta.ts`), um tiro por rodada, na
   * vez de quem ganha mais atirando do que golpeando; o tiro gasta a Simples, como na mesa. Sem canhão no pedido, nada muda.
   */
  readonly canhao: boolean
  /** O valor da opção `canhao`: o dano de um tiro de cada lado (`canhoesDaCena`). Ausente = sem canhão na cena. */
  readonly canhoes?: CanhoesDaLuta
  /**
   * A QUEDA DO VEÍCULO (30/12/2026): ligada, com um veículo no ar na cena aberta e o dano da queda ligado nele, todos começam a luta tendo
   * caído uma vez (`quedaNaLuta.ts`). Sem dano no pedido, nada muda.
   */
  readonly quedaDoVeiculo: boolean
  /** O valor da opção `quedaDoVeiculo`: o que a queda tira na cena aberta (`danoDaQuedaNaCena`). Ausente ou 0 = ninguém caiu. */
  readonly danoDaQueda?: number
  /**
   * Bloco 18 ("Para o bloco 18: o robô parado no mapa", do balanceador): DÁ A VOLTA. Com o mapa, o robô anda para a casa
   * que fica mais perto do alvo na conta do xadrez; quando nenhuma fica (as do meio ocupadas, a ficha caída inclusive, que
   * segue na casa dela como na Arena), ele passava a vez parado, e a luta empatava no teto (o Bastião contra 6 Presas
   * fracas: 10 de 10 lutas no teto de 30 rodadas). Ligada: anda pela distância a pé, dando a volta nas casas ocupadas
   * (`destinoDoAndar` em movimentoDoRobo.ts). Desligada: fica, como antes. Só no balanceador; o site, o duelo, a luta v4 e
   * as 100 lutas da Arena seguem sem (e sem mapa).
   */
  readonly contornar: boolean
  /**
   * A peça "De pé" (28/12): quem chega a 0 de vida com a técnica aberta a ativa (a primeira que a mesa aceitar) e paga as
   * condições de cada vez. Desligada, responde "Cair". Nasce ligada em todas as listas: sem a peça na ficha não há pergunta,
   * e a luta sai igual.
   */
  readonly queda: boolean
  /**
   * B10f (a) do balanceador, opção desde a R1 do bloco 15 (04/12/2026; regra do dono: o hash antigo do guarda não muda): o
   * ESCUDO ACIMA DO MÁXIMO. Ligada, a Esperta lê o Escudo como o motor o guarda (`escudoDeAgora` em roboEsperto.ts): o
   * número da ficha sem o teto do máximo, porque a Barreira do motor soma sem teto (`curaDoRecurso.ts`) e o dano gasta o
   * número inteiro. Vale no "sem Escudo" da Barreira e no que falta para cair do abate. Desligada: o Escudo limitado ao
   * máximo, como antes da B10f (o Escudo Fino com 231 de 1 fica "sem Escudo" e a Barreira volta para ele em toda vez).
   * Ligada em todas as opções de fábrica (o robô de hoje já lia assim desde a B10f); só o guarda antigo a desliga.
   */
  readonly escudoAcimaDoMaximo: boolean
  /**
   * B9: a ESTRATÉGIA do robô (`roboEsperto.ts`). `simples` = o robô de sempre (bate no mais ferido em %, o golpe de mais
   * dano cru, o apoio só na rodada ímpar). `esperta` = a Simples mais: o alvo que cai com um golpe primeiro (abate), o dano
   * esperado com o que o alvo anula, resiste e recebe a mais, o apoio sem a regra da rodada ímpar quando não há abate, a
   * Pergunta na hora pela resposta de mais dano e o Buff com número de dano como golpe. L9 do laboratório (ROB): o papel
   * pelas peças (não pelo Tipo escrito), a cura pelo recurso (SP, Escudo, tirar condições) e o preparo do golpe barrado
   * que vale 2x o melhor de agora. Não é chave liga/desliga: é o seletor embaixo das chaves.
   */
  readonly estrategia: EstrategiaDoRobo
}

/** B9: as duas estratégias do seletor "Estratégia do robô". */
export type EstrategiaDoRobo = 'simples' | 'esperta'

/** B9: o nome da estratégia na tela e no resultado ("Estratégia: Esperta"). */
export const NOMES_DAS_ESTRATEGIAS: Readonly<Record<EstrategiaDoRobo, string>> = { simples: 'Simples', esperta: 'Esperta' }

/** B9: o seletor, na ordem da tela, com a frase de cada estratégia. */
export const ESTRATEGIAS_NO_MENU: readonly { readonly estrategia: EstrategiaDoRobo; readonly frase: string }[] = [
  { estrategia: 'simples', frase: 'bate no mais ferido com o golpe de mais dano, e o apoio só na rodada ímpar' },
  // B10h ("Fica para a publicação" (2) e "Ficou da B10f" (d)): a frase cita tudo o que a Esperta faz além da Simples.
  {
    estrategia: 'esperta',
    frase:
      'derruba primeiro quem cai com um golpe (o de vários alvos pelo que tira do principal), conta o que o alvo anula e resiste, o "Só se" de cada alvo e o Escudo como a luta o guarda, apoia em qualquer rodada, tira os reforços do inimigo, guarda o SP do golpe que derruba, lê o que a técnica faz pelas peças, devolve SP e Escudo a quem falta, prepara o golpe que vale o dobro (também com o apoio em si que gasta SP), troca e desfaz a forma pelo que dá mais, gasta o acumulador na hora só no abate, escolhe a resposta da tabela à mão de mais dano e, com o mapa, faz a troca de lugar, o Resgate, a Muralha e a armadilha e escolhe o alvo pelos saltos, na ordem das cartas',
  },
]

/** As chaves liga/desliga do menu (todas as opções menos a estratégia, que é o seletor). */
export type ChaveDoMenu = Exclude<keyof OpcoesDoRobo, 'estrategia' | 'danoDoCeu' | 'danoDoRaio' | 'danoDosRaiosNaArea' | 'danoDaLava' | 'canhoes' | 'danoDaQueda'>

/** Exatamente o robô de hoje (tudo o que ele já fazia, ligado): o site, a Arena e a aba das 100 lutas usam este. */
export const OPCOES_DE_HOJE: OpcoesDoRobo = { cura: true, apoio: true, concentrar: true, passivas: true, marca: true, formas: true, invocacao: false, companions: false, condicoesDoMestre: false, reacoes: false, contraAtaque: false, consumiveis: false, imbuir: false, custoPerguntado: false, variosAlvos: false, trocarAlvo: false, reviver: false, armaMontada: false, mapa: false, pisaNaArmadilha: false, chuvaDeFogo: false, raio: false, raiosNaArea: false, lava: false, canhao: false, quedaDoVeiculo: false, contornar: false, queda: true, escudoAcimaDoMaximo: true, estrategia: 'simples' }

/**
 * O balanceador e as 100 lutas da Arena (L2): o robô de hoje mais a invocação e as condições do mestre (estas só valem
 * quando o pedido leva o catálogo: as 100 lutas da Arena não levam, e ficam iguais). O site segue com `OPCOES_DE_HOJE`.
 */
export const OPCOES_DO_TREINO: OpcoesDoRobo = { ...OPCOES_DE_HOJE, invocacao: true, condicoesDoMestre: true }

/**
 * B4: o padrão da tela "O que considerar" (tudo ligado) e do pedido ao worker do balanceador sem opções. B6: as reações e o
 * contra-ataque ligam só aqui; as 100 lutas da Arena (`OPCOES_DO_TREINO`) seguem defendendo só com o d20, sem menu para mudar.
 */
export const OPCOES_DO_BALANCEADOR: OpcoesDoRobo = {
  ...OPCOES_DO_TREINO,
  reacoes: true,
  contraAtaque: true,
  // B8 (01/12): os companions da ficha só no balanceador; o site, o duelo, a luta v4 e as 100 lutas da Arena seguem sem.
  companions: true,
  // B5: como as reações, só no balanceador; o site, o duelo, a luta v4 e as 100 lutas da Arena seguem sem.
  consumiveis: true,
  imbuir: true,
  custoPerguntado: true,
  variosAlvos: true,
  trocarAlvo: true,
  reviver: true,
  armaMontada: true,
  // B7d (a) (01/12): o mapa LIGADO por padrão no balanceador (era desligado desde a B7, 30/11). As fichas começam a 8-11
  // casas e andam o rank de Agilidade por vez; os testes do robô que esperam o golpe na 1ª vez foram revistos um a um
  // (os que testam outra coisa dizem `mapa: false` com o porquê). O site, o duelo, a luta v4 e as 100 lutas seguem sem posição.
  mapa: true,
  // B10i (bloco 17): a armadilha à vista deixa de ser parede contra o robô, só aqui.
  pisaNaArmadilha: true,
  // Mecânica 7 (15/12): o dano da chuva de fogo da cena aberta conta na luta de teste, só aqui.
  chuvaDeFogo: true,
  // 31/12: o raio que o mestre solta e fere, só aqui.
  raio: true,
  // 31/12: a área em que fica caindo raio e fere, só aqui.
  raiosNaArea: true,
  // 31/12: a lava que fere da cena aberta, só aqui.
  lava: true,
  // 25/12: o canhão ligado na cena aberta, só aqui.
  canhao: true,
  // 30/12: a queda do veículo que está no ar na cena aberta, só aqui.
  quedaDoVeiculo: true,
  // Bloco 18: o robô que não acha casa mais perto dá a volta nas ocupadas (o robô parado no mapa), só aqui.
  contornar: true,
  // B9 (01/12): a Esperta é o padrão da tela (PLANO §3.1); o site, o duelo, a luta v4 e as 100 lutas da Arena seguem Simples.
  estrategia: 'esperta',
}

/** Uma linha do menu "O que considerar": o rótulo da chave e a frase do que ela faz. */
export interface OpcaoNoMenu {
  readonly chave: ChaveDoMenu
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
  { chave: 'passivas', rotulo: 'Passivas e lembretes', frase: 'ativa a passiva cujo gatilho bateu, deixa valer a que dispara sozinha (o "Anula o dano") e faz a Preparação' },
  { chave: 'marca', rotulo: 'Marca', frase: 'responde o "Marcar o alvo?" com o teste ou o SP' },
  { chave: 'formas', rotulo: 'Transformações', frase: 'ativa a forma que ele consegue pagar' },
  { chave: 'invocacao', rotulo: 'Invocação', frase: 'invoca e joga a carta do bando' },
  { chave: 'companions', rotulo: 'Companions', frase: 'os companions da ficha entram ao lado do dono antes da 1ª vez e o dano deles soma na linha dele' },
  { chave: 'condicoesDoMestre', rotulo: 'Condições do mestre', frase: 'a condição criada no catálogo vale com as peças dela, não só pelo nome' },
  { chave: 'reacoes', rotulo: 'Técnicas de reação', frase: 'defende com a técnica que vale contra Overload e Surpresa, e anula o golpe forte' },
  // L3 (FORA): o "Age fora da vez" é o contra-ataque generalizado (uma coisa, um lugar): a mesma opção liga os dois.
  { chave: 'contraAtaque', rotulo: 'Contra-ataque e ação fora da vez', frase: 'com 20 no dado, contra-ataca quando o golpe dele vale mais que a metade do que evitaria; usa a técnica que dá a ação fora da vez (o comando no colega) e a ação guardada' },
  { chave: 'consumiveis', rotulo: 'Itens consumíveis e balas', frase: 'bebe a poção quando falta a técnica de cura, joga o item de dano ou de condição e atira com a melhor bala' },
  { chave: 'imbuir', rotulo: 'Imbuir', frase: 'responde o elemento de mais dano quando paga e sobra SP para a técnica mais forte' },
  { chave: 'custoPerguntado', rotulo: 'Custo perguntado na hora', frase: 'paga a técnica de custo perguntado pelo valor que a tela já mostra' },
  { chave: 'variosAlvos', rotulo: 'Vários alvos', frase: 'a técnica "vários (até N)" acerta os N inimigos mais feridos' },
  { chave: 'trocarAlvo', rotulo: 'Trocar o alvo recusado', frase: 'o inimigo que não pode ser alvo dá lugar ao próximo, sem perder a vez' },
  { chave: 'reviver', rotulo: 'Reviver aliados', frase: 'usa a técnica (ou o item) de reviver no aliado caído' },
  // Linhas 10 e 11c do laboratório (decisão 38 (b)): a opção fica, mas a frase diz que hoje ela não muda nada (`armasDaVaga` não leva `mecanica`).
  { chave: 'armaMontada', rotulo: 'Arma montada', frase: 'hoje não muda a luta: desde a E6a nenhuma arma da batalha é montada (quando houver, ataca pelo dano das peças dela)' },
  { chave: 'mapa', rotulo: 'Mapa', frase: 'anda até o alvo, só golpeia no alcance, mira a área nos inimigos juntos; a aura, a zona e o empurrão valem' },
  // B10i (bloco 17): o "Ficou da B10-robô" (b).
  { chave: 'pisaNaArmadilha', rotulo: 'Pisa na armadilha à vista', frase: 'com o mapa, pisa na armadilha que vê quando nenhum golpe sai sem pisar e o disparo não o derruba' },
  // Bloco 18: o robô parado no mapa ("Para o bloco 18" do balanceador).
  // Mecânica 7 (15/12): a chuva de fogo da cena aberta.
  { chave: 'chuvaDeFogo', rotulo: 'Chuva de fogo e vulcão', frase: 'com o "Dano a céu aberto" da chuva de fogo ou o dano das pedras do vulcão ligado na cena aberta, todo mundo perde esse dano no começo da vez (a arena não tem teto)' },
  { chave: 'raio', rotulo: 'Raio do mestre', frase: 'com "O raio que eu soltar machuca" ligado na atmosfera da cena aberta, um raio cai por rodada, em média, em quem estiver começando a vez (a arena não tem teto)' },
  { chave: 'raiosNaArea', rotulo: 'Raios numa área', frase: 'com uma área de raios que machuca na cena aberta, um raio dela pega um por rodada, em média, em quem estiver começando a vez (o maior dano das áreas da cena)' },
  { chave: 'lava', rotulo: 'Lava que fere', frase: 'com "Esta lava fere" ligado numa lava da cena aberta, alguém começa a vez nela uma vez por rodada, em média, e perde esse dano (a arena não tem lava no chão)' },
  { chave: 'canhao', rotulo: 'Canhão', frase: 'com um canhão ligado na cena aberta, cada lado atira com o dele uma vez por rodada, quando o tiro tira mais que o golpe (gasta a ação simples)' },
  { chave: 'quedaDoVeiculo', rotulo: 'Queda do dirigível', frase: 'com um veículo no ar na cena aberta e o dano da queda ligado nele, todo mundo começa a luta tendo caído uma vez' },
  { chave: 'contornar', rotulo: 'Dá a volta', frase: 'com o mapa, quando quem está no caminho (o caído também) tapa as casas mais perto do alvo, anda dando a volta em vez de passar a vez' },
  { chave: 'queda', rotulo: 'De pé na queda', frase: 'quem chega a 0 de vida com a técnica aberta a ativa e paga as condições de cada turno para ficar de pé; desligada, cai' },
  // R1 (bloco 15): a leitura do Escudo da B10f (a), atrás de opção para o guarda antigo voltar a passar desligado.
  { chave: 'escudoAcimaDoMaximo', rotulo: 'Escudo acima do máximo', frase: 'na Esperta, conta o Escudo que a Barreira pôs acima do máximo, como a luta o guarda, e não dá Barreira a quem ainda tem Escudo' },
]

/** As opções desligadas, pelo rótulo do menu (na ordem da tela): o "Desligado por você" do resultado. */
export function opcoesDesligadas(opcoes: OpcoesDoRobo): string[] {
  return OPCOES_NO_MENU.filter((linha) => !opcoes[linha.chave]).map((linha) => linha.rotulo)
}
