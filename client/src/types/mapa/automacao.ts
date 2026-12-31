/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS (fatia a, 19/12/2026; plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md`
 * §3): a lista de efeitos que uma alavanca, válvula, roda ou o pino Alavanca roda sozinha quando alguém a aciona.
 * Mora no mapa (`Prop.automacao`, `Pin.automacao`), como o `mudaOMundo`. A regra é `regras/automacao.ts`; a leitura
 * tolerante, `lib/doMapFile/automacaoDoArquivo.ts`. NUNCA sai no recorte do jogador: ele só vê o mundo depois.
 *
 * Tudo é opção do mestre, com valor; nada vai embutido na peça (regra de 28/11, "tudo personalizável").
 */

/** Quem aciona: só o mestre; o jogador toca e o mestre aprova; o jogador toca e roda sozinho (o padrão). */
export type QuemAciona = 'mestre' | 'aprova' | 'sozinho'

/** Puxar de novo, com a lista já puxada: volta tudo (o padrão), faz a lista de novo, ou nada (vale uma vez só). */
export type DeNovoDaLista = 'volta' | 'repete' | 'nada'

/** Um estado da aventura num valor (`EstadoDoMundo.id` e um dos `valores`). */
export interface EstadoNoValor {
  estadoId: string
  valor: string
}

/** Quando o acionável emperra: um estado num valor, ou falta um item na mochila de quem tocou. */
export type QuandoEmperra = ({ tipo: 'estado' } & EstadoNoValor) | { tipo: 'semItem'; item: string }

/** "Emperrada quando": o acionável não faz nada, e quem tocou pode ler uma frase. */
export interface EmperradaQuando {
  /** Liga/desliga sem apagar. */
  ligada: boolean
  quando: QuandoEmperra
  /** A frase que o jogador lê ("A válvula não gira: o eixo-mestre está parado."). */
  frase: string
  /**
   * Liga/desliga: a frase vai a quem tocou. DESLIGADA por padrão (plano §7, "Vazamento"): a frase conta que o
   * objeto faz algo. Desligada, a recusa é a de sempre, sem texto.
   */
  fraseAoJogador: boolean
}

/** Os 24 tipos de efeito (os 12 da v1, plano §3, o ralo de 21/12/2026, a passagem de 26/12/2026, os 9 dos pinos e o vulcão, de 31/12/2026). União fechada: tipo novo entra aqui e no leitor. */
export type TipoDeEfeito =
  | 'estado'
  | 'nivel'
  | 'enchente'
  | 'comporta'
  | 'porta'
  | 'luz'
  | 'perigo'
  | 'gas'
  | 'esteira'
  | 'relogio'
  | 'avisar'
  | 'versao'
  | 'ralo'
  | 'passagem'
  | 'mostrar'
  | 'som'
  | 'darItem'
  | 'guardar'
  | 'aparecer'
  | 'batalha'
  | 'avisarMestre'
  | 'revelar'
  | 'levar'
  | 'vulcao'

/** O que todo efeito tem. `antes` e `usado` são marcas gravadas pela regra, nunca pela ficha. */
export interface BaseDoEfeito {
  /** Liga/desliga sem apagar. */
  ligado: boolean
  /**
   * O alvo: o id de uma coisa da MESMA cena (porta, água, luz, sala, gás, objeto), o id do estado (`estado`) ou do
   * cronômetro (`relogio`). Vazio só no `avisar` a quem tocou.
   */
  alvo: string
  /** Depois de quantos segundos roda (1 a 60). Ausente = na hora. */
  atrasoS?: number
  /** Só roda se este estado valer este valor agora. */
  soSe?: EstadoNoValor
  /** Roda uma vez só na vida do acionável; a volta não o desfaz. */
  umaVezSo?: true
  /** O valor do alvo antes da última ida (o `valorDeAgora` do aplicador). A volta devolve este. */
  antes?: string
  /** O "uma vez só" já rodou. */
  usado?: true
}

/**
 * Um efeito da lista. O `valor` é o verbo do efeito (o que a ficha mostra como botão que alterna) ou o valor que ele
 * põe; os números ficam em campos com nome.
 */
export type EfeitoDaAutomacao =
  /** 1. Trocar estado: o estado `alvo` passa a `valor`. */
  | (BaseDoEfeito & { tipo: 'estado'; valor: string })
  /** 2. Água: o nível da água `alvo`. */
  | (BaseDoEfeito & { tipo: 'nivel'; valor: 'alta' | 'baixa' | 'inverter' })
  /** 3. Sala que inunda, a enchente da água `alvo`. `ate` (0 a 100) só no começar; ausente = o "até onde" dela. */
  | (BaseDoEfeito & { tipo: 'enchente'; valor: 'comecar' | 'pausar' | 'esvaziar'; ate?: number })
  /** 4. Comporta: o objeto comporta `alvo`. */
  | (BaseDoEfeito & { tipo: 'comporta'; valor: 'abrir' | 'fechar' })
  /** 5. Porta: a parede-porta `alvo`. */
  | (BaseDoEfeito & { tipo: 'porta'; valor: 'abrir' | 'fechar' | 'trancar' | 'destrancar' })
  /** 6. Luz: a luz `alvo`. */
  | (BaseDoEfeito & { tipo: 'luz'; valor: 'acender' | 'apagar' })
  /** 7. Vapor ou fumaça na sala `alvo`. */
  | (BaseDoEfeito & { tipo: 'perigo'; valor: 'por' | 'tirar'; perigo: 'vapor' | 'fumaca' })
  /** 8. Gás pintado `alvo`. */
  | (BaseDoEfeito & { tipo: 'gas'; valor: 'ligar' | 'desligar' })
  /** 9. Esteira da sala `alvo`: anda `rodadas` vezes (1 = uma vez), uma a cada `cadaS` segundos. */
  | (BaseDoEfeito & { tipo: 'esteira'; valor: 'avancar'; rodadas: number; cadaS: number })
  /** 10. Relógio (cronômetro `alvo`): soma `segundos` (negativo tira), começa ou pausa. */
  | (BaseDoEfeito & { tipo: 'relogio'; valor: 'somar' | 'comecar' | 'pausar'; segundos?: number })
  /** 11. Avisar: a frase a quem tocou (`alvo` vazio) ou a quem está na sala `alvo`; `som` opcional, de uma vez. */
  | (BaseDoEfeito & { tipo: 'avisar'; valor: 'quemTocou' | 'sala'; frase: string; som?: string })
  /** 12. Versão do objeto `alvo` (a roda gira, a alavanca baixa): `valor` é o id da versão. */
  | (BaseDoEfeito & { tipo: 'versao'; valor: string })
  /** 13. Ralo (21/12/2026, `regras/ralo.ts`): o ralo `alvo` suga o gás em volta ou para. */
  | (BaseDoEfeito & { tipo: 'ralo'; valor: 'sugar' | 'parar' })
  /** 14. Passagem (26/12/2026, `regras/abreEFecha/`): a grade, a jaula ou o portão `alvo` abre ou fecha. */
  | (BaseDoEfeito & { tipo: 'passagem'; valor: 'abrir' | 'fechar' })
  /*
   * OS DOS PINOS (31/12/2026, `regras/automacao/efeitos/registroE.ts`). O alvo vazio é o próprio pino. Só o pino os oferece.
   */
  /** 15. Mostrar o cartão, o texto por partes ou a foto na tela toda. */
  | (BaseDoEfeito & { tipo: 'mostrar'; valor: 'cartao' | 'partes' | 'foto' })
  /** 16. Som: um dos seis de fábrica (`SONS_DO_PINO`) ou o id de um da biblioteca do mestre (`daBiblioteca`). */
  | (BaseDoEfeito & { tipo: 'som'; valor: string; daBiblioteca?: true })
  /** 17. Dar um item a quem tocou: o nome, ou a coisa do Acervo `itemId`. */
  | (BaseDoEfeito & { tipo: 'darItem'; valor: string; itemId?: string })
  /** 18. Guardar no diário (o Caderno de pistas dela). */
  | (BaseDoEfeito & { tipo: 'guardar'; valor: 'diario' })
  /** 19. O pino escondido aparece. */
  | (BaseDoEfeito & { tipo: 'aparecer'; valor: 'aparecer' })
  /** 20. Batalha: o mestre recebe o aviso com o botão que abre a escolha. Nunca abre sozinha. */
  | (BaseDoEfeito & { tipo: 'batalha'; valor: 'comecar' })
  /** 21. Avisar só o mestre. */
  | (BaseDoEfeito & { tipo: 'avisarMestre'; valor: 'avisar' })
  /** 22. Revelar a sala `alvo`: a zona oculta se revela e a sala secreta deixa de ser. */
  | (BaseDoEfeito & { tipo: 'revelar'; valor: 'revelar' })
  /** 23. Levar pela viagem do próprio pino (`Pin.destination`). */
  | (BaseDoEfeito & { tipo: 'levar'; valor: 'levar' })
  /** 24. Vulcão (31/12/2026, `regras/automacao/efeitos/vulcao.ts`): o vulcão `alvo` (`andar:forma`) solta uma erupção agora, ou adormece. */
  | (BaseDoEfeito & { tipo: 'vulcao'; valor: 'soltar' | 'adormecer' })

/** A automação de um acionável (`Prop.automacao`, `Pin.automacao`). */
export interface AutomacaoDoAcionavel {
  quem: QuemAciona
  /** Só de perto: precisa de uma ficha de quem tocou encostada (a regra de alcance de hoje). Padrão ligado. */
  soDePerto: boolean
  deNovo: DeNovoDaLista
  /** A trava, em segundos (0 a 10, padrão 2): toques dentro dela não fazem nada. */
  travaS: number
  emperrada?: EmperradaQuando
  /** Até 12 efeitos, na ordem em que rodam. */
  efeitos: EfeitoDaAutomacao[]
  /** A ida valeu e a volta ainda não. Gravado pela regra, nunca pela ficha. */
  puxada?: true
}
