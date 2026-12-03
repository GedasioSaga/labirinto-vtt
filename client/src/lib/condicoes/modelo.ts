import type { CorteDoAnula, ExcecaoDoAnula } from '../batalha/anulaODano'
import type { GatilhoDaCondicao } from '../itens/modelo'
import type { ValeEmDoGolpe } from '../batalha/requisitos/modelo'
import type { DesenhoNovoDeCondicao } from '../condicoesProprias'

/**
 * O MODELO DA CONDIÇÃO MONTADA COM PEÇAS (rework das condições, docs/design/condicoes-rework/PLANO.md §2,
 * etapa E1). Uma condição, um lugar: a regra mora só na condição (o tipo, as peças, o prazo e as
 * saídas); quem a põe (técnica, item, forma, mestre) escolhe só qual e por quantos turnos.
 *
 * Tudo aqui é ADITIVO: a `CondicaoPropria` de antes (`types/map.ts`) continua válida. Sem `pecas`, a
 * leitura monta as peças da `regra`, do `n` e do `gatilho` de antes (`montadaDaAntiga.ts`), sem gravar.
 * As chaves são as do `pecaNova` e do `saidaNova` do protótipo (prototipo.html:575-600), guardando só o
 * que difere do padrão: a marca opcional `true` (`direto`, `rouba`, `espalha`) e o campo do Dano e cura
 * só quando ligado; ausente = desligado.
 *
 * Folha pura: só tipos de fora (sem store, sem Tauri, sem `lib/batalha/condicoes.ts`). O Worker do Lobby
 * a embute pelo motor da batalha.
 *
 * API pública (estável para E2 a E7): `TipoDeDano`, `TipoDoGolpe`, `TIPOS_DE_DANO`, `NOMES_DOS_TIPOS_DE_DANO`,
 * `TipoDaCondicao`, `TIPO_PADRAO_DA_CONDICAO`, `FamiliaDaPecaDaCondicao`, `FAMILIAS_DA_CONDICAO`,
 * `BloqueioDaCondicao`, `BLOQUEIOS_DA_CONDICAO`, `PecaDaCondicao`, `PecaDaCondicaoDa`, `EfeitoNaVez`,
 * `ModoDoPrazo`, `DeNovoDaCondicao`, `PrazoDaCondicao`, `PRAZO_PADRAO`, `TETO_DE_PILHAS_PADRAO`,
 * `SaidaDaCondicao`, `TipoDaSaida`, `TIPOS_DE_SAIDA`, `CondicaoMontada`, os tetos (`*_MAX`, `*_MIN`),
 * `chaveDaCondicao`, `ehIdDeCondicao`, `turnosDoPrazo`, `tetoDePilhasDo`.
 *
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md §3, E1), tudo opcional e aditivo (ausente =
 * o de antes): a peça `nota`; no bloqueio, `desviaTira` e `alvoMas`; a Marca x1 sem vantagem; no prazo,
 * `pilhasMultiplicam` e `tiraComAjuda`; a força (`FORCA_MIN`, `FORCA_MAX`); a variação (`AjusteDaCondicao`,
 * `AjusteDoPrazo`, `CAMPOS_DO_PRAZO`) e a condição própria da habilidade (`CondicaoNaHabilidade`). Mais na API:
 * `ReacaoQueONaoDesviaTira`, `REACOES_QUE_O_NAO_DESVIA_TIRA`, `AlvoMasDoBloqueio`, `FamiliaQueAsPilhasMultiplicam`,
 * `FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM`, `PILHAS_MULTIPLICAM_PADRAO`, `pilhasMultiplicamDo`, `NOTA_DA_CONDICAO_MAX`,
 * `ROTULO_DA_VARIACAO_MAX`.
 */

// ─── Tipos de dano ─────────────────────────────────────────────────────────

/** De que tipo é um dano: o do golpe (arma, Pergunta, Imbuir) e o que a condição agrava ou a tira. `qualquer` = todo dano. */
export type TipoDeDano = 'qualquer' | 'impacto' | 'cortante' | 'perfurante' | 'fogo' | 'gelo' | 'eletricidade' | 'veneno' | 'luz' | 'trevas' | 'vento'

/** O tipo que um golpe carrega (`GolpeDaBatalha.tipos`): todo tipo menos o "qualquer". Golpe sem tipo conta como qualquer. */
export type TipoDoGolpe = Exclude<TipoDeDano, 'qualquer'>

/** Os tipos na ordem da tela (`TIPOS_DE_DANO` do protótipo). */
export const TIPOS_DE_DANO: readonly TipoDeDano[] = ['qualquer', 'impacto', 'cortante', 'perfurante', 'fogo', 'gelo', 'eletricidade', 'veneno', 'luz', 'trevas', 'vento']

/** O nome de cada tipo na frase ("de Fogo"); o "qualquer" some da frase (`deTipo` em `frasesDaCondicao.ts`). */
export const NOMES_DOS_TIPOS_DE_DANO: Readonly<Record<TipoDeDano, string>> = {
  qualquer: 'qualquer tipo',
  impacto: 'Impacto',
  cortante: 'Cortante',
  perfurante: 'Perfurante',
  fogo: 'Fogo',
  gelo: 'Gelo',
  eletricidade: 'Eletricidade',
  veneno: 'Veneno',
  luz: 'Luz',
  trevas: 'Trevas',
  vento: 'Vento',
}

// ─── A condição ────────────────────────────────────────────────────────────

/** Negativa (prejudica) ou positiva (ajuda). Não muda regra nenhuma: separa a lista e o "Tira condições" (só as negativas). */
export type TipoDaCondicao = 'negativa' | 'positiva'

/** Ausente = negativa, como toda condição de antes deste campo. */
export const TIPO_PADRAO_DA_CONDICAO: TipoDaCondicao = 'negativa'

/**
 * As 8 famílias de peça (`PECAS` do protótipo), a Intangível (`anula`, pedido de 27/11/2026), do kit magnético (E4) o
 * Ataca com e o Deslocamento, e das condições personalizáveis (D7) a Nota (`nota`).
 */
export type FamiliaDaPecaDaCondicao = 'vez' | 'atributo' | 'bloqueio' | 'ataque' | 'deslocamento' | 'acoes' | 'agarra' | 'danoCura' | 'anula' | 'gatilho' | 'marca' | 'aura' | 'contra' | 'nota'

/**
 * As famílias na ordem da tela (`ORDEM_DAS_PECAS` do protótipo; a Intangível ao lado do Dano e cura): o que o "Pôr
 * peça" oferece. A Nota, por último, entrou na E5 das condições personalizáveis (a tela dela). L6 do laboratório (ACO):
 * as Ações na vez, ao lado do Deslocamento.
 */
export const FAMILIAS_DA_CONDICAO: readonly FamiliaDaPecaDaCondicao[] = ['vez', 'atributo', 'bloqueio', 'ataque', 'deslocamento', 'acoes', 'agarra', 'danoCura', 'anula', 'gatilho', 'marca', 'aura', 'contra', 'nota']

/**
 * O que quem está com a condição não pode fazer (`BLOQUEIOS` do protótipo). L6 do laboratório (PRO): `soMiraQuemPos` = o
 * Provocar forte: o golpe de alvo escolhido (não a área, não a ajuda) só mira quem pôs a condição. L6 (LAD): `lutaPorQuemPos`
 * = o Encantar e o Erguer: enquanto durar, quem tem luta do lado de quem pôs (`lutamPorQuemPos`, lido por `quemLutaPeloDono`).
 */
export type BloqueioDaCondicao = 'perdeVez' | 'naoReage' | 'reageDesv' | 'naoDesvia' | 'naoMove' | 'naoTecnica' | 'soSimples' | 'naoAlvo' | 'soMiraQuemPos' | 'lutaPorQuemPos'

/** Os bloqueios na ordem da tela e da frase. */
export const BLOQUEIOS_DA_CONDICAO: readonly BloqueioDaCondicao[] = ['perdeVez', 'naoReage', 'reageDesv', 'naoDesvia', 'naoMove', 'naoTecnica', 'soSimples', 'naoAlvo', 'soMiraQuemPos', 'lutaPorQuemPos']

/** L6 do laboratório (ACO): as ações da vez que a peça Ações na vez muda. */
export type AcaoDaVezDaCondicao = 'simples' | 'bonus' | 'mov'

/** Na ordem da tela. */
export const ACOES_DA_VEZ_DA_CONDICAO: readonly AcaoDaVezDaCondicao[] = ['simples', 'bonus', 'mov']

/** O teto de cada linha da peça Ações na vez, para mais e para menos (+3 Simples; −3 Movimento). */
export const ACOES_DA_CONDICAO_MAX = 3

/** As reações que o bloqueio "Não pode desviar" tira (§1 linha 12): a Esquiva e o Contra-ataque (Defender e Receber ficam). */
export type ReacaoQueONaoDesviaTira = 'esquiva' | 'contra'

/** As duas, na ordem da tela: o padrão de sempre (ausente = as duas). */
export const REACOES_QUE_O_NAO_DESVIA_TIRA: readonly ReacaoQueONaoDesviaTira[] = ['esquiva', 'contra']

/** O "Não pode ser alvo" também aqui: `area: false` = a área também não pega; `ajuda: false` = a ajuda também não. */
export interface AlvoMasDoBloqueio {
  area?: false
  ajuda?: false
}

/**
 * Uma peça da condição. Os números são sempre positivos: o verbo (`faz`) diz o sentido. Só o Dano e
 * cura guarda número com sinal (−20 = toma 20% a menos), cada campo ausente = aquele corte desligado.
 *  - `vez`: ao entrar, no começo ou no fim de cada vez de quem tem, tira ou dá `v` de vida, SP ou
 *    Escudo (fixo, ou % da máxima ou da atual); `direto` = a vida tirada passa do Escudo; `rouba` = quem
 *    pôs a condição ganha o mesmo. Agarrão completo (pedido de 30/11/2026, parte 1): `conta: 'atributo'` = o atributo
 *    `atr` de QUEM PÔS vezes `v` (Força de quem agarrou x1); o número congela quando a condição pega (`vezEmNumeros`,
 *    lib/batalha/condicoes.ts); posta pelo mestre (sem quem pôs) não tira nada.
 *  - `atributo`: tira, soma, prende (`fica`) ou limita (`maximo`) um atributo (o id do sistema, ou
 *    `velocidade`, `ca`, `dano`, `alcance`); de uma vez, a cada turno (`cada`) ou a partir do turno
 *    `aPartirN`; `tetoN` = o total que a soma não passa (ausente = sem teto).
 *  - `bloqueio`: os bloqueios ligados (só os `true` ficam gravados). Condições personalizáveis (§1 linhas 12 e 13):
 *    `desviaTira` = as reações que o "Não pode desviar" tira, quando não são as duas (ausente = Esquiva e
 *    Contra-ataque); `alvoMas` = o "Não pode ser alvo" também na área (`area: false`) ou também na ajuda
 *    (`ajuda: false`); ausente = a área pega e a ajuda pode. Os dois ficam gravados com o bloqueio desligado, para
 *    voltar quando o mestre o liga de novo.
 *  - `danoCura`: dano recebido % (`recV`, só do `recTipo`; ausente = qualquer), dano causado %
 *    (`cauV`), cura recebida % (`curaV`) e cura de % do dano causado (`cddV`). L3 do laboratório (GUA): `guarda` =
 *    parte do dano que quem tem recebe vai para quem pôs (`GuardaDaCondicao`). Pedido de 30/11/2026: `emNumero` = as
 *    linhas em número, não em % (recebe +10 por golpe; causa −5; cura +8; recupera 6 por golpe que acerta); ausente =
 *    todas em %, como a condição gravada antes.
 *  - `gatilho`: o "Depois de X turnos" da 0.6.4, igual (`GatilhoDaCondicao`, lib/itens/modelo.ts).
 *  - `marca`: o próximo golpe nele dá `mult` vezes o dano (de todos, ou só de quem pôs); `sai` = a
 *    marca sai com esse golpe; `desvDesv` = quem tem desvia com desvantagem. `mult` 1 = não multiplica (vale com e,
 *    desde as condições personalizáveis, sem o "com vantagem"; sem nada ligado, o cartão avisa).
 *  - `aura`: quem estiver a até `casas` casas (aliados, inimigos ou todos) pega `cond` (o id de uma
 *    condição do catálogo, ou `esta`) enquanto ficar perto; `espalha` = quem pegou passa adiante.
 *  - `contra`: ao entrar, apaga as condições `apaga` (ids do catálogo); `impede` = enquanto durar, elas
 *    não pegam nele.
 *  - `anula` (Intangível, pedido de 27/11/2026): quem tem toma 0 de dano do golpe, a não ser que o golpe
 *    tenha `exceto` (um tipo ou um nome, como Haki); a mesma regra da peça Dispara sozinha
 *    (lib/batalha/anulaODano.ts). Kit magnético (E4): `so` = o contrário do `exceto`: só anula o golpe que passa no
 *    filtro de golpe (o projétil Metálico à distância fica suspenso).
 *  - `ataque` (kit magnético, E4): quem tem ataca com desvantagem (o alvo reage com vantagem) ou com vantagem (o
 *    alvo reage com desvantagem); `se` = só no golpe que passa no filtro ("com arma Metálico"). Ausente = todo golpe.
 *    L6 do laboratório (PRO, o Provocar leve): `naoQuemPos` = só contra quem não é quem pôs a condição.
 *  - `acoes` (L6 do laboratório, ACO): enquanto durar, a vez de quem tem ganha (+N) ou perde (−N) ações Simples, Bônus e
 *    de Movimento; cada linha de −`ACOES_DA_CONDICAO_MAX` a +`ACOES_DA_CONDICAO_MAX`, a 0 ausente. Não multiplica pelas
 *    pilhas nem pela força (decisão do Claude, 30/11: +1 Simples por pilha desandaria a vez).
 *  - `deslocamento` (kit magnético, E4): os blocos da vez de quem tem mudam em % (−50 = metade, −100 = nada);
 *    `se` = só se quem tem leva a etiqueta (na ficha ou num item equipado: "com armadura Metálico").
 *  - `agarra` (Agarrão completo, pedidos de 30/11/2026, partes 2, 4 e 5): o laço entre quem tem e QUEM PÔS. `segura` = o
 *    nome da condição que quem pôs fica tendo enquanto esta durar ("Segurando"): as duas são ligadas, uma sai e a outra
 *    sai; `arrasta` = quem pôs anda e quem tem vai junto; `soltaAoCair` = quem pôs cai (vida 0) e esta sai;
 *    `soltaComDano` = quem pôs toma N ou mais de dano num golpe só e esta sai. Cada um ausente = desligado. Posta pelo
 *    mestre (sem quem pôs), nenhum vale.
 *  - `nota` (condições personalizáveis, D7): só lembra o mestre de algo que nenhuma peça faz (`texto`, até
 *    `NOTA_DA_CONDICAO_MAX`); o app não aplica nada, e o cartão e a pílula dizem isso às claras.
 */
export type PecaDaCondicao =
  | { tipo: 'vez'; quando: 'entrar' | 'comeco' | 'fim'; faz: 'tira' | 'da'; v: number; conta: ContaDaVez; atr?: string; recurso: 'vida' | 'sp' | 'escudo'; direto?: true; rouba?: true }
  | { tipo: 'atributo'; atr: string; faz: 'tira' | 'soma' | 'fica' | 'maximo'; v: number; conta: 'fixo' | 'pct'; ritmo: 'umaVez' | 'cada' | 'aPartir'; aPartirN?: number; tetoN?: number }
  | { tipo: 'bloqueio'; itens: Readonly<Partial<Record<BloqueioDaCondicao, true>>>; desviaTira?: readonly ReacaoQueONaoDesviaTira[]; alvoMas?: AlvoMasDoBloqueio }
  | { tipo: 'danoCura'; recV?: number; recTipo?: TipoDeDano; cauV?: number; curaV?: number; cddV?: number; emNumero?: LinhasEmNumero; guarda?: GuardaDaCondicao }
  | { tipo: 'gatilho'; gatilho: GatilhoDaCondicao }
  | ({ tipo: 'marca'; mult: number; quem: 'todos' | 'quemPos'; sai: boolean; desvDesv: boolean; vantagem?: true; so?: ValeEmDoGolpe } & CriticoDaPecaDaCondicao)
  | { tipo: 'aura'; casas: number; quem: 'aliados' | 'inimigos' | 'todos'; cond: string; espalha?: true }
  | { tipo: 'contra'; apaga: readonly string[]; impede: boolean }
  | { tipo: 'anula'; exceto?: ExcecaoDoAnula; corte?: CorteDoAnula; so?: ValeEmDoGolpe }
  | ({ tipo: 'ataque'; faz: 'desvantagem' | 'vantagem' | 'normal'; se?: ValeEmDoGolpe; naoQuemPos?: true } & CriticoDaPecaDaCondicao)
  | { tipo: 'deslocamento'; porcento: number; se?: { etiqueta: string } }
  | { tipo: 'acoes'; simples?: number; bonus?: number; mov?: number }
  | { tipo: 'agarra'; segura?: string; arrasta?: true; soltaAoCair?: true; soltaComDano?: number }
  | { tipo: 'nota'; texto: string }

/** Como o Efeito na vez conta: fixo, % da máxima, % da atual, ou o atributo `atr` de quem pôs vezes `v` (Agarrão completo). */
export type ContaDaVez = 'fixo' | 'pctMax' | 'pctAtual' | 'atributo'

/** As linhas da peça Dano e cura: o dano que recebe, o que causa, a cura que recebe e o "recupera do dano que causa". */
export type LinhaDoDanoCura = 'recV' | 'cauV' | 'curaV' | 'cddV'

/** Na ordem da tela. */
export const LINHAS_DO_DANO_CURA: readonly LinhaDoDanoCura[] = ['recV', 'cauV', 'curaV', 'cddV']

/** As linhas do Dano e cura em número (só as `true` ficam gravadas); a ausente é em %. */
export type LinhasEmNumero = Readonly<Partial<Record<LinhaDoDanoCura, true>>>

/** A linha `linha` da peça está em número (não em %)? */
export function linhaEmNumero(peca: { emNumero?: LinhasEmNumero }, linha: LinhaDoDanoCura): boolean {
  return peca.emNumero?.[linha] === true
}

/** A peça de uma família ("a peça `vez`"). */
export type PecaDaCondicaoDa<F extends FamiliaDaPecaDaCondicao> = Extract<PecaDaCondicao, { tipo: F }>

/** O Efeito na vez sem o `tipo`: o que a tradução congela no selo (`RegrasDoSelo.vez`) quando o motor de hoje não o faz. */
export type EfeitoNaVez = Omit<PecaDaCondicaoDa<'vez'>, 'tipo'>

/** O Agarrão sem o `tipo`: o que a tradução congela no selo (`RegrasDoSelo.agarra`). */
export type AgarraDaCondicao = Omit<PecaDaCondicaoDa<'agarra'>, 'tipo'>

/** O valor de `aura.cond` que quer dizer "esta mesma condição". */
export const AURA_DESTA_MESMA = 'esta'

/** Quanto a condição dura. */
export type ModoDoPrazo = 'turnos' | 'proximoGolpe' | 'ateTirar' | 'batalha'

/** Se quem tem ganha a mesma condição de novo: o prazo recomeça, soma uma pilha, ou nada muda (não valem juntos). */
export type DeNovoDaCondicao = 'renova' | 'pilha' | 'nada'

/**
 * Prazo, pilhas e saída (a seção fixa, não peça). `n` = os turnos no modo `turnos` (ausente = 3);
 * `teto` = o teto de pilhas no `pilha` (ausente = 3). Os dois ficam gravados mesmo fora do modo deles,
 * para o número voltar quando o mestre volta ao modo.
 */
export interface PrazoDaCondicao {
  modo: ModoDoPrazo
  n?: number
  deNovo: DeNovoDaCondicao
  teto?: number
  /**
   * Kit magnético (lacuna 7): no modo `turnos`, os turnos descontam no fim da vez de QUEM PÔS, não na de quem
   * tem; a vez em que nasceu não conta ("até o fim do próximo turno de quem pôs" = 1 turno). Quem pôs é um
   * personagem; a posta pelo mestre conta na vez de quem tem. Ausente = na vez de quem tem, como sempre.
   */
  contaNaVez?: 'quemPos'
  /** Kit magnético (lacuna 8): quem pôs a mantém num alvo só: pôr em outro tira do anterior. Ausente = em quantos quiser. */
  umAlvo?: true
  /**
   * Condições personalizáveis (§1 linha 15, D6): que famílias as pilhas (e a força da técnica) multiplicam: os números do
   * Efeito na vez, do Muda atributo e as % do Dano e cura. Ausente = `PILHAS_MULTIPLICAM_PADRAO` (a vez e o atributo, o
   * de sempre); lista vazia = nada multiplica.
   */
  pilhasMultiplicam?: readonly FamiliaQueAsPilhasMultiplicam[]
  /** Condições personalizáveis (§1 linha 16): no modo `proximoGolpe`, sai também com golpe de ajuda (a Redoma). Ausente = não. */
  tiraComAjuda?: true
}

/** As famílias cujos números as pilhas e a força podem multiplicar. */
export type FamiliaQueAsPilhasMultiplicam = 'vez' | 'atributo' | 'danoCura'

/** Na ordem da tela. */
export const FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM: readonly FamiliaQueAsPilhasMultiplicam[] = ['vez', 'atributo', 'danoCura']

/** Sem `pilhasMultiplicam`: o Efeito na vez e o Muda atributo (rework D7), nunca as % do Dano e cura. */
export const PILHAS_MULTIPLICAM_PADRAO: readonly FamiliaQueAsPilhasMultiplicam[] = ['vez', 'atributo']

/** O que as pilhas multiplicam nesta condição (o padrão, se ausente). */
export function pilhasMultiplicamDo(prazo: PrazoDaCondicao): readonly FamiliaQueAsPilhasMultiplicam[] {
  return prazo.pilhasMultiplicam ?? PILHAS_MULTIPLICAM_PADRAO
}

/**
 * Cada campo do prazo: `fixo` nunca falta (o modo e o "se ganhar de novo"); `opcional` pode faltar (o ajuste o tira
 * com `null`). Um `Record` sobre `keyof PrazoDaCondicao`: campo novo no prazo sem entrada aqui não compila.
 */
export const CAMPOS_DO_PRAZO: Readonly<Record<keyof PrazoDaCondicao, 'fixo' | 'opcional'>> = {
  modo: 'fixo',
  n: 'opcional',
  deNovo: 'fixo',
  teto: 'opcional',
  contaNaVez: 'opcional',
  umAlvo: 'opcional',
  pilhasMultiplicam: 'opcional',
  tiraComAjuda: 'opcional',
}

type CampoOpcionalDoPrazo = Exclude<keyof PrazoDaCondicao, 'modo' | 'deNovo'>

/** A seção do prazo mexida numa variação, campo a campo: ausente = o da base; `null` = o campo opcional some (o padrão). */
export type AjusteDoPrazo = Partial<Pick<PrazoDaCondicao, 'modo' | 'deNovo'>> & { [C in CampoOpcionalDoPrazo]?: Exclude<PrazoDaCondicao[C], undefined> | null }

/** Os turnos de partida de uma condição sem prazo próprio. */
export const TURNOS_PADRAO_DA_CONDICAO = 3
/** O teto de pilhas de partida. */
export const TETO_DE_PILHAS_PADRAO = 3

/** Sem `prazo`: 3 turnos e "o prazo recomeça", o `porCondicao` de hoje (lib/condicoes/naFicha.ts). */
export const PRAZO_PADRAO: PrazoDaCondicao = { modo: 'turnos', n: TURNOS_PADRAO_DA_CONDICAO, deNovo: 'renova' }

/**
 * Um jeito de sair antes do prazo (basta um):
 *  - `teste`: no fim de cada vez dele, d20 + mod do atributo `atr` contra a CD;
 *  - `pagar`: na vez dele, "Tentar sair": só pagar, só o teste, pagar E o teste, ou pagar OU o teste
 *    (quem tem como pagar paga; quem não tem, rola); paga SP, vida (os dois com `v`) ou a ação simples;
 *  - `cura`: ao receber qualquer cura; `dano`: ao tomar dano do tipo; `agir`: ao atacar ou usar técnica.
 * Agarrão completo (pedido de 30/11/2026, parte 3): `contra` no teste = teste resistido: quem pôs rola d20 + o
 * modificador do atributo `contra` dele (a Força contra a Força), e quem tem sai só se passar desse total (o empate
 * segura). A CD fica gravada para quando o mestre volta à CD fixa. Ausente, ou posta pelo mestre (sem quem pôs) = a CD.
 */
export type SaidaDaCondicao =
  | { tipo: 'teste'; atr: string; cd: number; contra?: string }
  | { tipo: 'pagar'; como: 'pagar' | 'teste' | 'e' | 'ou'; paga: 'sp' | 'vida' | 'acao'; v?: number; atr?: string; cd?: number; contra?: string }
  | { tipo: 'cura' }
  | { tipo: 'dano'; dano: TipoDeDano }
  | { tipo: 'agir' }

export type TipoDaSaida = SaidaDaCondicao['tipo']

/** As saídas na ordem da tela (`SAIDAS` do protótipo). */
export const TIPOS_DE_SAIDA: readonly TipoDaSaida[] = ['teste', 'pagar', 'cura', 'dano', 'agir']

// ─── As escolhas de cada campo (a ordem da tela; o leitor aceita só estas) ───

type PecaDaVez = PecaDaCondicaoDa<'vez'>
type PecaDoAtributo = PecaDaCondicaoDa<'atributo'>
type SaidaPagando = Extract<SaidaDaCondicao, { tipo: 'pagar' }>

export const TIPOS_DA_CONDICAO: readonly TipoDaCondicao[] = ['negativa', 'positiva']
export const QUANDO_DA_VEZ: readonly PecaDaVez['quando'][] = ['entrar', 'comeco', 'fim']
export const FAZ_DA_VEZ: readonly PecaDaVez['faz'][] = ['tira', 'da']
export const CONTA_DA_VEZ: readonly ContaDaVez[] = ['fixo', 'pctMax', 'pctAtual', 'atributo']
export const RECURSOS_DA_VEZ: readonly PecaDaVez['recurso'][] = ['vida', 'sp', 'escudo']
export const FAZ_DO_ATRIBUTO: readonly PecaDoAtributo['faz'][] = ['tira', 'soma', 'fica', 'maximo']
export const CONTA_DO_ATRIBUTO: readonly PecaDoAtributo['conta'][] = ['fixo', 'pct']
export const RITMOS_DO_ATRIBUTO: readonly PecaDoAtributo['ritmo'][] = ['umaVez', 'cada', 'aPartir']
export const QUEM_DA_MARCA: readonly PecaDaCondicaoDa<'marca'>['quem'][] = ['todos', 'quemPos']
export const FAZ_DO_ATAQUE: readonly PecaDaCondicaoDa<'ataque'>['faz'][] = ['desvantagem', 'vantagem', 'normal']

/**
 * L10 do laboratório (CRI): o crítico da Marca e do Ataca com. `critaAte` = o alvo crita com o d20 natural de 1 a N
 * (de 2 a `CRITA_ATE_MAX`; ausente = só o 1, como sempre); `critico` = o crítico vale xM (de `CRITICO_VEZES_MIN` a
 * `CRITICO_VEZES_MAX`; ausente = o x1,5 de sempre). Cada um é uma opção liga/desliga da peça. Na Marca, vale no golpe
 * que aproveita a marca; no Ataca com, no golpe de quem tem que passa no filtro. Quem lê é `criticoDaReacao`
 * (lib/batalha/condicoes.ts).
 */
export interface CriticoDaPecaDaCondicao {
  critaAte?: number
  critico?: number
}
/**
 * Alguma peça traz o crítico de peça (o "crita com 1 a N" ou o "crítico x M" na Marca ou no Ataca com)? Um lugar só para a
 * versão 3 do `condicoes.json` (`temCriticoDePeca`) e a 13 da técnica que põe a condição (`criticoNaCondicaoDaTecnica`).
 */
export function pecasComCritico(pecas: readonly PecaDaCondicao[] | undefined): boolean {
  return (pecas ?? []).some((peca) => (peca.tipo === 'marca' || peca.tipo === 'ataque') && (peca.critaAte !== undefined || peca.critico !== undefined))
}
export const CRITA_ATE_MAX = 10
export const CRITICO_VEZES_MIN = 2
export const CRITICO_VEZES_MAX = 5
export const QUEM_DA_AURA: readonly PecaDaCondicaoDa<'aura'>['quem'][] = ['aliados', 'inimigos', 'todos']
export const MODOS_DO_PRAZO: readonly ModoDoPrazo[] = ['turnos', 'proximoGolpe', 'ateTirar', 'batalha']
export const DE_NOVO_DA_CONDICAO: readonly DeNovoDaCondicao[] = ['renova', 'pilha', 'nada']
export const COMO_SE_PAGA: readonly SaidaPagando['como'][] = ['pagar', 'teste', 'e', 'ou']
export const O_QUE_SE_PAGA: readonly SaidaPagando['paga'][] = ['sp', 'vida', 'acao']

/**
 * A condição já com os padrões: o que as frases, a tradução e o boneco leem. A de fábrica é assim de
 * nascença (`fabrica.ts`); a criada passa por `montarCondicao` (`montadaDaAntiga.ts`). Só leitura: nunca
 * é o que se grava (quem grava guarda a `CondicaoPropria` como o mestre a deixou).
 */
export interface CondicaoMontada {
  id: string
  nome: string
  tipo: TipoDaCondicao
  pecas: readonly PecaDaCondicao[]
  prazo: PrazoDaCondicao
  saidas: readonly SaidaDaCondicao[]
}

// ─── A variação e a condição própria da habilidade (condições personalizáveis, D4) ───

/**
 * "Ajustar só nesta habilidade": o que a técnica mexeu na condição base, só as seções mexidas. O tipo, as peças e as
 * saídas vão inteiros quando mexidos; o prazo, campo a campo (`null` = o campo volta ao padrão: o §3 dizia
 * `Partial<PrazoDaCondicao>`, que não sabe dizer "tirei o teto"). A variação herda da base de agora o que não mexeu
 * (`aplicarAjuste`, lib/condicoes/variacao.ts). `rotulo` = o nome da técnica ("Punho Tóxico").
 */
export interface AjusteDaCondicao {
  rotulo: string
  tipo?: TipoDaCondicao
  pecas?: readonly PecaDaCondicao[]
  prazo?: AjusteDoPrazo
  saidas?: readonly SaidaDaCondicao[]
}

/** "+ Criar condição nova" na técnica: a condição inteira, morando nela (a pastilha e a regra; sem id de catálogo). */
export interface CondicaoNaHabilidade {
  nome: string
  /** `#rrggbb` minúsculo. */
  cor: string
  /** O desenho de reserva (`SimboloDeCondicao`). */
  simbolo: string
  /**
   * LC-2 (PENDENCIAS das condições personalizáveis, nº 9): o símbolo digitado na pastilha (até 2 caracteres, como o
   * `CondicaoPropria.texto`). Ausente = vale o desenho; a técnica gravada antes segue igual.
   */
  texto?: string
  desenho?: DesenhoNovoDeCondicao
  tipo: TipoDaCondicao
  pecas: readonly PecaDaCondicao[]
  prazo: PrazoDaCondicao
  saidas: readonly SaidaDaCondicao[]
}

// ─── Tetos ─────────────────────────────────────────────────────────────────

/** Peças numa condição. */
export const PECAS_DA_CONDICAO_MAX = 10
/** Peças Muda atributo numa condição: cada uma vira um mod do selo (`MODS_POR_SELO_MAX`, lib/batalha/combate.ts). */
export const ATRIBUTOS_DA_CONDICAO_MAX = 4
/** Saídas numa condição. */
export const SAIDAS_DA_CONDICAO_MAX = 4
/** Turnos do prazo (o campo do protótipo vai de 1 a 20). */
export const TURNOS_DO_PRAZO_MAX = 20
/** Pilhas: de 2 a 10. */
export const PILHAS_MIN = 2
export const PILHAS_MAX = 10
/** Número fixo do Efeito na vez (vida, SP ou Escudo): o mesmo teto da regra `vida` de antes (`N_DA_VIDA_MAX`). */
export const VALOR_DA_VEZ_MAX = 999
/** O "x N" do Efeito na vez pelo atributo de quem pôs (Força x1 a x10). */
export const VEZES_DO_ATRIBUTO_DA_VEZ_MAX = 10
/** O atributo de partida do Efeito na vez pelo atributo de quem pôs (o agarrão: a Força de quem agarrou). */
export const ATRIBUTO_DA_VEZ_DE_PARTIDA = 'forca'
/** Uma linha do Dano e cura em número (recebe +10, causa −5, cura +8): de −999 a +999; o "recupera" de 1 a 999. */
export const VALOR_DO_DANO_CURA_MAX = VALOR_DA_VEZ_MAX
/** Número de atributo (o valor, o "fica em", o "no máximo" e o teto). */
export const VALOR_DO_ATRIBUTO_MAX = 999
/** Porcentagem de uma vez (Efeito na vez e Muda atributo em %). */
export const PORCENTO_MAX = 100
/** O "a partir do turno N". */
export const A_PARTIR_DO_TURNO_MAX = TURNOS_DO_PRAZO_MAX
/** O N do "a partir do turno N" sem número gravado (o `aPartirN` de partida do protótipo). */
export const A_PARTIR_DO_TURNO_PADRAO = 2
/** Dano recebido, dano causado e cura recebida, em %: de −100 (nada) a +300. */
export const PORCENTO_DO_DANO_MIN = -100
export const PORCENTO_DO_DANO_MAX = 300
/**
 * Multiplicador da Marca (`SeloDaBatalha.marcaVezes`): o x2 de partida do editor e o do selo sem `marcaVezes`; o teto
 * é o x5. O menor que se lê é o x1 (`MULT_DA_MARCA_COM_VANTAGEM_MIN`).
 */
export const MULT_DA_MARCA_MIN = 2
export const MULT_DA_MARCA_MAX = 5
/**
 * O x1 da Marca (1 = não multiplica). Kit magnético (lacuna 6): nasceu junto do "com vantagem"; condições
 * personalizáveis (§1 linha 4): vale também sem ela (a marca que só faz desviar com desvantagem). Sem nada ligado, o
 * cartão avisa (`avisosDe`).
 */
export const MULT_DA_MARCA_COM_VANTAGEM_MIN = 1
/** Kit magnético (E4): o Deslocamento em %, de −100 (não anda) a +100 (o dobro); 0 não muda nada. */
export const PORCENTO_DO_DESLOCAMENTO_MIN = -100
export const PORCENTO_DO_DESLOCAMENTO_MAX = 100
/** Agarrão completo: o nome de partida da condição de quem segura, e o teto do nome (o do selo, `NOME_DO_SELO_MAX`). */
export const SEGURA_DE_PARTIDA = 'Segurando'
export const NOME_DO_SEGURA_MAX = 24
/** Agarrão completo: o dano num golpe só que faz quem pôs soltar; de 1 a 9999, e o número com que liga no editor. */
export const DANO_QUE_SOLTA_MAX = 9999
export const DANO_QUE_SOLTA_DE_PARTIDA = 50
/** Casas da Aura (o campo do protótipo vai de 1 a 6). */
export const CASAS_DA_AURA_MAX = 6

/**
 * L3 do laboratório (GUA, docs/design/laboratorio-de-mecanicas/PLANO.md §6): no Dano e cura, "parte do dano que eu recebo
 * vai para quem pôs a condição: `porcento`%, se estiver a até `casas` casas" (100% = interceptar; 50% = elo vital). Sem
 * posição (o treino sem mapa, a Arena) vale sempre. A parte vai direto para quem pôs, pelo Escudo e pelos cortes dele, sem
 * reação; a pilha e a força não a multiplicam.
 */
export interface GuardaDaCondicao {
  porcento: number
  casas: number
}
export const PORCENTO_DA_GUARDA_MIN = 1
export const PORCENTO_DA_GUARDA_MAX = 100
export const CASAS_DA_GUARDA_MIN = 1
export const CASAS_DA_GUARDA_MAX = CASAS_DA_AURA_MAX
/** O número com que a guarda liga no editor: o interceptar do Bastião (tudo, colado). */
export const GUARDA_DE_PARTIDA: GuardaDaCondicao = { porcento: 100, casas: 1 }
/** Condições que uma Contra-condição apaga. */
export const APAGA_MAX = 10
/** CD dos testes de saída. */
export const CD_MIN = 5
export const CD_MAX = 30
/** O que se paga para sair (SP ou vida). */
export const PAGA_MAX = 9999
/** O texto do "Confira" de uma condição lida torta. */
export const CONFIRA_DA_CONDICAO_MAX = 300
/**
 * Condições personalizáveis (D7): o texto da Nota. O plano dizia 200; ficou no teto do "Confira" (300) porque o lembrete
 * de hoje do Campo de Contenção (a Nota das fichas) tem 235 letras, e o "Usar como modelo" precisa relê-lo inteiro.
 */
export const NOTA_DA_CONDICAO_MAX = CONFIRA_DA_CONDICAO_MAX
/** Condições personalizáveis (D6): a força xN da técnica, de 1 (nada muda) a 5. */
export const FORCA_MIN = 1
export const FORCA_MAX = 5
/** Condições personalizáveis (D4): o rótulo da variação é o nome da técnica (o mesmo teto, `NOME_DA_HABILIDADE_MAX`). */
export const ROTULO_DA_VARIACAO_MAX = 40

// ─── Chaves e ids ──────────────────────────────────────────────────────────

/**
 * A chave de um nome: sem acento, sem caixa, espaços enxugados. "Caído", " caido " e "CAIDO" são a
 * mesma condição. Chave de chave é ela mesma. Mora aqui (e `lib/condicaoPorNome.ts` a reexporta) para a
 * fábrica achar pelo nome sem ciclo de import.
 */
export function chaveDaCondicao(nome: string): string {
  return nome.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim()
}

const ID_DE_CONDICAO = /^[\w-]{1,64}$/

/** Um id de condição do catálogo (`cond_<uuid>` da criada, `queimando` da de fábrica). */
export function ehIdDeCondicao(valor: unknown): valor is string {
  return typeof valor === 'string' && ID_DE_CONDICAO.test(valor)
}

// ─── Leitura dos padrões ───────────────────────────────────────────────────

/** Os turnos do prazo no modo `turnos` (ausente = 3); `null` nos outros modos (até o golpe, até tirarem, a batalha toda). */
export function turnosDoPrazo(prazo: PrazoDaCondicao): number | null {
  return prazo.modo === 'turnos' ? (prazo.n ?? TURNOS_PADRAO_DA_CONDICAO) : null
}

/** Quantas pilhas a condição junta: o teto no `pilha` (ausente = 3), 1 nos outros (não soma). */
export function tetoDePilhasDo(prazo: PrazoDaCondicao): number {
  return prazo.deNovo === 'pilha' ? (prazo.teto ?? TETO_DE_PILHAS_PADRAO) : 1
}
