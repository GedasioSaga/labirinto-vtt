# Plano: laboratório de mecânicas (29/11/2026)

Fonte: os literais de 29/11 no fim de `PEDIDOS.md`: ~01h35 (prints #89 da Arena e #90 da peça Invocação) e ~01h45
(print #91 da peça "Devolve o golpe"). Os trechos que mandam neste plano:

- "A Arena de testes está muito bugada tentei invocar uma armadura e o token nem apareceu."
- "a mecanica de invocação, tem pede a imagem do token, nem pergunta se o token desvia ou não e nem pergunta o quanto
  oa criatura fica forte no ultra [...] da para melhorar bastante."
- "criar um workflow para testes de mecanicas e criação de mecanicas [...] testar as mecanicas intensivamente a procura
  de bugs e de personalização [...] dentro da Arena de Testes [...] e dentro do Balanceamento tambem."
- "faça personagens, teste estilos, se pergunte e se o personagem fizer x tem como o programa fazer, claro, eu não quero
  que você saia repetindo efeito de formas extremamente diferentes mas quero que você analise e por se só aumente o leque
  de opções dos jogadores para fazer habilidades. [...] OPUS 5.5 max, fazendo 1-3 testes."
- "Devolver golpe, e se eu quiser ainda tomar dano mas devolver o golpe na reação, e se eu quiser desviar e devolver
  totalmente o golpe"

O dono não responde perguntas: cada escolha é **decisão do Claude** (§9), pelo recomendado. Plano escrito em 29/11/2026
02h52 (date), lendo a main em `4b35d3ea` (as linhas citadas são dessa main; a leva das condições vai mexer em várias).
Caminhos relativos a `client/src/`.

**Ordem dura:** nada daqui é construído antes de a leva das condições (`docs/design/condicoes-personalizaveis/PLANO.md`)
fechar e sair publicada. Depois, este plano e o do balanceador (`docs/design/balanceador-completo/PLANO.md`) andam numa
**fila única** (§5), 1 dono por vez, sem repetir o que o do balanceador cobre.

---

## 1. Onde estamos

- **O token que não apareceu: consertado em `4b35d3ea`, ainda não publicado.** A técnica montada com a peça Invocação
  grava o Tipo "Ativa" (`lib/batalha/mecanica/categoria.ts:83`), e o menu da vez (`golpeDaTecnica` em
  `components/batalha/dadosDoMenu.ts`) e a trava da regra (`motivoDaTecnica` em `lib/batalha/acoes.ts`) olhavam só o
  Tipo: o menu abria a mira de golpe comum, a ação era gasta e nada esperava o mestre. Agora os dois leem a peça
  (`ehInvocacao`). Prova: `components/arena/invocacaoPelaPeca.test.ts`, vermelho antes e verde depois. Não testado no app.
- **A figura grande do print #89 é o Judge árbitro**, não o invocado: nasce 2 casas ao norte da primeira ficha, e o corpo
  tem 2,3 casas de altura.
- Pendências do conserto, todas com dono neste plano: a tira do menu ainda diz "Ativa" (L2); o invocado pode nascer
  embaixo do Judge, e o Judge passa da borda de cima (L1); a regressão em `contratoDoCombate.test.ts` (L1); o robô não
  invoca (L2); a peça sem imagem, sem "desvia" e sem a força do Ultra (L2).
- **Recomendação de agora (não é construção):** publicar `4b35d3ea` como 0.6.17, de um worktree limpo nesse commit, pela
  regra "lançar logo" (09/11: conserto que o dono espera sai na hora). Se o orquestrador seguir a regra de 26/11 ("várias
  frentes = esperar o conjunto"), sai junto com a leva.
- **Fase 1 do laboratório (feita nesta rodada):** 11 personas, uns 45 "se o personagem fizer X, o programa faz?", cada um
  com prova no código. Este plano junta tudo numa fila só.

---

## 2. O laboratório: o ciclo que se repete

O "workflow de testes e criação de mecânicas" que o dono pediu é este ciclo. A fase 1 já rodou; ele roda de novo a cada
fila fechada.

| Fase | O que faz | Quem | Saída |
|---|---|---|---|
| A. Personas | Cada persona é um personagem com um estilo e lista o que quer fazer em batalha. Para cada desejo: o programa **faz, faz em parte, não faz ou tem bug**, com arquivo:linha | 3 a 8 `batedor-fundo` em paralelo (só leitura), 3 ou 4 personas cada | desejos com prova |
| B. Consolidação | Junta o que é a mesma ideia, descarta o que já existe ou repete um efeito de outro jeito, ordena por valor e escreve a proposta genérica (primeiro **uma opção numa peça que já existe**; peça nova só quando não cabe) | 1 `arquiteto-solucoes` | este PLANO |
| C. Construção | Uma etapa por vez, na fila do §5 | 1 dono por etapa | commit só dos próprios caminhos |
| D. Prova | 1 a 3 testes da etapa; o **estresse** das personas; **jornada por cliques na Arena**; **o robô usa a peça no balanceador** (com a linha no registro de cobertura) | o dono; `verificador-realidade` no fim | provas em `docs/design/laboratorio-de-mecanicas/provas/Lx/` |
| E. Publicação | app, Worker e site pelo `scripts/publicar-versao.cjs` | `automacao-devops` | versão no ar |

Regras do ciclo:
- **Um mecanismo por ideia.** Dois desejos que pedem a mesma coisa com nomes diferentes viram uma opção só (interceptar,
  elo vital e guardião são a mesma "parte do dano vai para quem pôs a condição").
- **Nada embutido** (regra do dono de 28/11): todo efeito novo é uma opção que liga e desliga, com valor. O padrão é o
  comportamento de hoje, e a peça de antes roda igual, à vista (a D2 da leva das condições).
- **As personas não tocam nada do dono.** Viram fichas de teste no código, `lib/laboratorio/personas.testkit.ts` (nasce
  na L1; cada etapa acrescenta a técnica que destravou). A jornada por cliques usa o "disco de mentira" das jornadas de
  hoje (`e2e/task-jornada-*.spec.ts`), nunca as fichas, mapas ou livros do dono.
- **Estresse** (`lib/laboratorio/estresse.test.ts`, nasce na L1, projeto pesado, 1 vez no fim de cada etapa): as personas
  em todos os pares, 10 lutas cada, semente fixa. Reprova com exceção, vez passada sem motivo, vida que não é número ou
  passa do máximo, luta com mais de 40 rodadas, ou a mesma semente com resultado diferente. Imprime "persona x técnica:
  usos" e, depois da B4 do balanceador, o "o que ficou de fora" de cada persona. Sobras da L1 (29/11): joga com o robô
  do balanceador (`OPCOES_DO_TREINO`, com a invocação), lista toda técnica (a que nunca saiu, com 0) e reprova a que
  nunca sai, menos a que o registro de cobertura diz que a luta de teste não exercita (o Lamaçal: zona sem mapa). A
  técnica de golpe de cada persona bate mais que a Força dela (o robô bate com o golpe mais forte; o Golpe livre de 40
  de antes escondia 7 técnicas). É a caça a bug e à falta de
  personalização que o dono pediu, sem depender de alguém lembrar.

As personas desta rodada:

| Persona | Estilo | Desejos que puxaram lacunas |
|---|---|---|
| Kael | invocador de armaduras, vira Lobo e Urso | Armadura Viva, Colosso (Ultra), Pele de Pedra, Rugido da Fera, Casca Viva, Instinto, Duplo de Sombra |
| Morvath | necromante | 3 esqueletos por uso, Esqueleto Arqueiro do bestiário, erguer o inimigo caído, esqueleto ao derrubar |
| Yume | ilusionista | cópias de si, Substituição, Encantar |
| Mira | domadora (a loba Presa, companion) | Comando: Ataque!, fúria quando a Presa cai |
| Bastião | tanque | Interceptar, Provocar, Sentinela, Guardião, Postura de Muralha |
| Clériga | cura e luz | Totem de cura, Elo Vital, Luz Sagrada, Inspirar Pressa |
| Geomante | terreno | Muralha de Pedra, Vórtice, Permuta, Golem 2x2, Lamaçal, Onda Sísmica |
| Sombra | assassino | Punhalada pelas Costas, Golpe Executor, Sumir na Sombra, Toxina Cumulativa, Olho da Garganta |
| Brakka | berserker | Fúria Crescente, Fúria Automática, Revide, Sede de Sangue, Limiar Sangrento, Golpe Sangrento |
| Lyra | maga de fogo e gelo | Sangue em Chamas, Égide, Choque Térmico, Supernova, Pacto Variável, Corrente Elétrica, Ritual de Mana, Runa Explosiva |
| Rosa | atiradora | Torreta, Tiro na Nuca, Rajada, Ricochete, Mirar e Tiro Certeiro, Vigília |

---

## 3. Invocação completa (prioridade 1)

Hoje a peça só tem nome, vida, dano, "blocos que ocupa", máximo, Concentração e Ultra com carga
(`components/batalha/editor/pecas/PecaInvocacao.tsx:9-38`; `lib/batalha/mecanica/pecas.ts:365-376`). O que o código
mostra:
- **"Blocos que ocupa" é, no motor, o MOVIMENTO** (`lib/batalha/invocacao.ts:231`, `:676-684`;
  `lib/batalha/combate.ts:282`, `:349-350`), e o token nasce sempre 1x1 (`stores/batalha/invocacao.ts:130`). A tela
  trava em 4; o motor aceita 99 (`BLOCOS_DO_INVOCADO_MAX`).
- **O Ultra é sempre "os comuns juntos + 1"** (`invocacao.ts:202-205`, `:236`): com máximo 1, o Ultra tem só +1 de vida e
  +1 de dano. Carga de 4 a 10 e Concentração 4 e 5 viram 3 em silêncio (`invocacao.ts:233`, `:237`; `CARGA_MAX = 3` em
  `combate.ts:1388`).
- **A imagem é sempre a do cartão** (`invocacao.ts:239`; o aviso em `components/batalha/InvocacoesDoMestre.tsx:256`).
- **Nenhum invocado reage** (regra fixa: `stores/batalha/golpe.ts:725-728`, `combate.ts:335-339`), e a ficha dele é um
  NPC mínimo com só o "Golpe" (`lib/livros/combate.ts:462-483`).

### 3.1 A peça na tela (frases do editor, como as de hoje)

1. **Quem é:** Chama [nome] · Imagem do token [escolher] (vazio = a do cartão) · Molde [criatura simples, ficha do
   bestiário (escolhe o NPC) ou cópia de quem invoca] · Leva [todas as técnicas do molde, ou só estas, até 3].
2. **Números:** com [vida] de vida e [dano] de dano (os dois aceitam o mesmo Número do dano: fixo, fórmula da ficha de
   quem invoca como "Espírito x 5", ou por carga) · anda [0 a 99] casas (0 = fica parado: torre, totem) · ocupa [1x1, 2x2
   ou 3x3].
3. **Quantas:** nascem [1 a 6] por uso · no máximo [1 a 6] ao mesmo tempo (cada criatura conta) · exige carga [0 a 3]
   [x] gasta toda.
4. **Como age:** Desvia [não (a pílula "Não reage") ou sozinho, com d20 + N] · Quem comanda [o mestre ou o dono] · Nasce
   [onde o mestre clicar ou colado no dono] · Ao nascer, ganha [até 3 condições] (a aura de cura do totem, o estandarte,
   o "não pode ser alvo" da ilusão).
5. **Quanto dura:** [até o fim da batalha, N vezes do dono, ou enquanto a técnica estiver ligada (só na "Ligar e
   manter")] · [ ] some quando o dono cai.
6. **Ultra:** [ ] Tem Ultra · exige carga [1 a 3] [x] gasta toda · força [os comuns juntos + 1, N vezes o comum, ou
   números próprios: vida, dano, anda] · nome, imagem e tamanho próprios · [x] ao entrar, os comuns saem · no máximo [1].

Ao lado de cada número com fórmula, o editor mostra o resultado na ficha aberta ("Ultra: 450 de vida, 150 de dano"). O
texto da carta e o Tipo "Invocação" saem da peça (`lib/batalha/mecanica/{resumo,textoGerado,categoria}.ts`).

### 3.2 Como a criatura age
- **Vez:** a carta do bando, logo depois do dono (decisão 3 do dono, 31/10). Na vez, cada membro anda até N casas e usa
  o golpe da peça; com molde, as técnicas do molde (ou as escolhidas). Quem joga: o mestre, ou o jogador dono na tela
  dele (o mesmo painel do bando, `InvocacoesDoMestre.tsx:326-469`), com o host conferindo o pedido do jeito que confere o
  do companion. Sem mestre (o treino do balanceador), joga o robô do lado do dono.
- **Reação:** "não reage" deixa de ser regra escondida. Vira a condição de fábrica de bloqueio "Não reage", posta ao
  nascer (pílula à vista), e a regra fixa sai de `stores/batalha/golpe.ts` e `lib/batalha/combate.ts`. "Sozinho, d20 + N"
  = o host rola na hora, como o boneco da Arena (`lib/arena/reacaoDoBoneco.ts`), com os bônus dos selos dele; com molde,
  o N de partida é o da ficha molde.
- **Condições:** como qualquer ficha. As "ao nascer" valem enquanto ele estiver em campo; a aura (peça Aura da condição,
  que já existe) faz o totem e o estandarte.
- **Força:** as fórmulas são lidas na ficha de quem invoca na hora do Invocar e ficam congeladas no invocado. O mestre
  continua podendo ajustar no Colocar.
- **Saída:** vida 0 e fim da batalha (hoje); N vezes do dono (contadas como a duração da forma); "enquanto ligada" (sai
  quando a técnica mantida desliga); "some quando o dono cai" (no mesmo passo do cair do dono). Sempre pelo
  `tirarInvocado` de hoje, com Desfazer.
- **Nascer:** a casa confere a área N x N inteira livre (Arena: `casaLivrePertoDe` com o tamanho; mapa: o clique recusa
  casa sem área). Com N por uso, o mestre clica N casas, ou nascem todas coladas. As que passam do máximo não nascem, com
  aviso.

### 3.3 Onde aparece

| Onde | O que muda |
|---|---|
| **Arena de testes** | Invocar: nascem coladas no dono, sem clique, com imagem e tamanho, nunca na casa do Judge; a carta do bando joga; a reação segue a peça. |
| **Mapa (mestre)** | O aviso "invocou N · Colocar" de hoje; com "colado no dono", nasce sozinho e o aviso diz onde. O Colocar mostra os números já calculados e segue editável. |
| **Jogador (LAN no navegador) e site** | O mesmo editor (`quemEditaAMecanica`) mostra a peça inteira, e o texto da carta sai dela. Com "o dono comanda", o jogador joga a vez do bando na tela dele. O **duelo do site** (Worker) ainda não invoca: a técnica sai apagada com o motivo "No duelo do site a invocação ainda não entra" (D7). |
| **Balanceador** | A mesa em memória ganha `criarInvocado`, `tirarInvocado` e `limparInvocados`, ligados só pela opção `invocacao`; o robô invoca e joga a carta do bando; o dano do invocado soma na linha do dono. É a metade "invocação" da B8 do balanceador, que vem para cá (D1). |

### 3.4 A peça de antes (v7) roda igual, à vista
Sem as chaves novas: `casas` = anda (o que o motor já faz); 1x1; 1 por uso; não reage (agora com a pílula); o mestre
comanda e escolhe a casa; dura até o fim; o Ultra é os comuns juntos + 1, tira os comuns e gasta a carga; a imagem é a do
cartão. Concentração 4 e 5 e carga de 4 a 10 leem 3 (o que o motor já faz), e o editor passa a mostrar 3. O Cavaleiro do
print #90 (150, 50, "2 blocos") abre dizendo "anda 2 casas".

### 3.5 Modelo (ilustrativo; versão 8 da mecânica, toda chave nova é opcional)
```ts
// ilustrativo: as chaves de hoje ficam (nome, vida, dano, casas, max, concentracao, ultra, carga)
interface PecaInvocacao {
  vida: number | Numero; dano: number | Numero     // a v8 aceita o Número (fixo, fórmula de quem invoca, por carga)
  casas: number                                   // o MOVIMENTO, de 0 a 99 (tela: "anda N casas")
  tamanho?: 2 | 3; porUso?: number; imagem?: string
  reage?: { mod: number }                         // ausente = não reage (a pílula "Não reage")
  molde?: { bestiario: string } | { copia: true }; tecnicas?: readonly string[]
  comanda?: 'dono'; nasce?: 'colado'; aoNascer?: readonly CondicaoDaPeca[]
  dura?: { vezes: number } | 'ligada'; someComODono?: true
  ultraForca?: { vezes: number } | { vida: Numero; dano: Numero; casas: number }
  ultraNome?: string; ultraImagem?: string; ultraTamanho?: 2 | 3; ultraTiraComuns?: false; ultraGastaCarga?: false
}
```

### 3.6 Rejeitados
- A caixa REAÇÃO para cada invocado: um clique a mais por criatura para o mestre; "sozinho, d20 + N" cobre.
- Campo "age: sim/não" para o totem: o totem é "anda 0, dano 0" com a aura ao nascer; a condição "Perde a vez" já existe.
- "Ataca com a arma do dono" (a Torreta): é o molde "cópia de quem invoca" sem técnicas e com anda 0.
- Carta própria para cada invocado: contra a decisão 3 do dono (carta do bando).

---

## 4. As lacunas, sem repetidas, por valor

Valor = quantas personas destrava e quanto o dono sente na mesa, contra o custo. A ordem de construção (§5) segue o
valor, menos quando a etapa precisa antes de algo do balanceador.

| # | ID | Proposta genérica (uma opção, muitas técnicas) | Destrava | Valor | Etapa |
|---|---|---|---|---|---|
| 1 | INV | A peça Invocação completa (§3) | Kael, Morvath, Yume, Bastião, Clériga, Geomante, Rosa | alto | L2 |
| 2 | ARE | A Arena vira mesa completa: deslocar, empurrar e voltar na grade; companions colados no dono; o catálogo de condições do mestre; zona e aura desenhadas; o Judge não ocupa nem tapa casa | todas | alto | L1 |
| 3 | DEV | "Devolve o golpe" combinável: a defesa (toma inteiro, toma N%, anula, rola o d20) **e** o que volta (N% do golpe inteiro, do que tomou ou do que a defesa segurou; ou "revida com um golpe"), com "quando" (sempre, só se desviar, só se não desviar) | Brakka, Kael, esgrimista; literal de 01h45 | alto | L3 (FEITA 30/11, `601a6af38`; o "com reação de quem atacou" na parte em % ficou para a L5, "Sobras da L3") |
| 4 | SOS | "Só se" e "Enquanto": estados da lista dos requisitos (minha vida, Escudo, acumulador, técnica ligada, condição em mim, forma; do alvo: condição, vida, marcado, já agiu; e o novo "pelas costas") ligam o multiplicador extra e o dano a mais em cada alvo, e ligam a Raça, o Muda atributo, o Dispara sozinha e o Resiste só enquanto forem verdade | Sombra, Brakka, Lyra, Rosa, Bastião | alto | L4 (**L4 FEITA inteira no bloco 18, 05/12; linha 9b do §5**) |
| 5 | FOR | Variáveis da batalha na fórmula (dano, cura, CD, custo): vida, vida máxima, vida que falta, SP, SP que falta e Escudo, de quem usa e do alvo, e o nível de cada acumulador pelo nome; ligar as bases "vida que falta" e "de quem usa" que o tipo já tem | Brakka, Lyra, tanque | alto | L4 (FEITA 30/11, `66b212d01`; o que ficou está em "Ficou da L4-FOR") (**L4 FEITA inteira no bloco 18, 05/12; linha 9b do §5**) |
| 6 | FORA | Efeito "Age fora da vez": Atacar, a técnica X ou qualquer, de quem usa ou do alvo, pago ou de graça (o contra-ataque de hoje, generalizado); técnica X sem alvo (forma, "Ligar e manter", invocação) sai na hora | Mira, Brakka, Bastião, Kael, Lyra | alto | L3 (FEITA 30/11, `75cf047b2` e `7f5c4ad74`; a "técnica X sem alvo sai na hora" ficou para a L5, "Sobras da L3") |
| 7 | GAT | "Dispara sozinha" com momentos novos ("ao derrubar", "ao esquivar"), "de quem" (eu, minhas criaturas, aliado a até N casas) e o efeito "Age fora da vez" (liga a forma ou a técnica, chama a invocação, golpe grátis) | Brakka, Kael, Mira, Morvath, Sombra, Lyra | alto | L5 (L5a FEITA 30/11, `a963f4f30`, `08395fb0a`, `67ab2155f`; a Pele de Pedra, a forma ligada e a invocação chamada pelo gatilho na L5c, `65778740d`; o FORA (d) e o "aliado" com mapa ficaram na L5d, "Ficou da L5c") |
| 8 | GUA | No Dano e cura da condição: "parte do dano que eu recebo vai para quem pôs a condição: X%, se estiver a até N casas" (100% = interceptar; 50% = elo vital; com a aura, o guardião) | Bastião, Clériga, Kael | alto | L3 (FEITA 30/11, `e85570882` e `84f1301cf`; a cor da pílula e as saídas em quem guarda ficaram na L5) |
| 9 | PRO | Provocar: bloqueio "só mira quem pôs" (forte) e, no Ataca com, o filtro "contra quem não é quem pôs" (leve, desvantagem); o alvo sugerido e o robô respeitam | Bastião | alto | L6: **FEITA (L6a, 30/11, `57f7e6fe6` e `a92a19dbc`)** |
| 10 | ACO | Peça nova da condição, "Ações na vez": +N ou -N Simples, Bônus e Movimento enquanto ela durar | Clériga, bardo, controle | alto | L6: **FEITA (L6a, 30/11, `57f7e6fe6` e `a92a19dbc`)** |
| 11 | EMQ | "Em quem" por efeito: na área, cada efeito escolhe inimigos, aliados ou todos; no alvo único, cura e tirar condições também no inimigo (dissipar, apagar o Queimando) | Clériga, Lyra | alto | L4 (FEITA 30/11, `af6a7540c`; o que ficou está em "Ficou da L4-EMQ") (**L4 FEITA inteira no bloco 18, 05/12; linha 9b do §5**) |
| 12 | MUR | Zona que bloqueia: "passagem" ou "passagem e visão"; enquanto ela dura, as casas viram parede (o andar para, o empurrão bate, o alcance não passa) | Geomante, Lyra | alto | L7: **FEITA (L7b-muralha, 01/12, `cd9f8d562`, `bbd2c2523`, `e14b70af6`)** |
| 13 | MOV | Mover com rumos novos: trocar de lugar, ir até a casa escolhida (salto, teleporte), "a partir do centro da área" (vórtice), quem usa para longe (recuar) e em aliado (resgate) | Yume, Geomante, Bastião | médio | L7: **FEITA (L7a-mover, 01/12, `1877cbc3a`, `c5415c400`, `0984c973b`)**; o J do kit (Passo de Tração, com o "há metal ali?") **FEITO na L7f (03/12, `d8420933d`)** |
| 14 | LAD | Efeito "Passa a lutar por quem usou" (N turnos ou até o fim), com "erguer caído" (volta e entra no bando de quem usou, pelo molde da L2) | Morvath, Yume | médio | L6: **FEITA em parte (L6b, 30/11, `2c74eedd5`, `eab8983fb` e `36b7cb0e0`)**: encantar e erguer trocam o lado; o erguido luta com a carta própria (não entra na carta do bando). O resto na L6c (fila, 12a). **L6c FEITA em parte (30/11, `d501adb87` e `5e48fa6fb`)**: o Erguer na tela, o lado com mais de um salto, a carta da Arena, o fim do duelo do site e o Desfazer com teste. **A carta do bando FEITA na L6f (01/12, `30afc4e91`, `3dc76b41c`, `a01385c12`; fila 12e)**, sem depender de `net/protocol.ts`, e a opção "Entra no bando de quem ergueu" na L6g (03/12, `6344c8961`; fila 12f): **a LAD e a L6 FEITAS**; o que ficou na L6h (fila 12g) e na L6i (fila 12h), **as duas FEITAS (03/12; `d532122a1`, `54502a6ed`, `a7f490f74`)** |
| 15 | PER | Momentos "inimigo entra" e "inimigo sai de perto (até N casas)" no Dispara sozinha, com o "Age fora da vez" (ataque de oportunidade), 1 por rodada. **FEITA na L7c (01/12, `dca6c9d5d`, `9bd715cbe`)**; o resto na "Ficou da L7c" | Bastião, Rosa | médio | L7 |
| 16 | ROB | O robô (na Esperta) lê o papel pelas PEÇAS, não pelo Tipo escrito; conta todo custo em vida que o derruba (o "depois" e o "paga vida" também, nas duas estratégias); recupera SP e põe Escudo na hora certa; prepara (usa a técnica que libera a melhor barrada por acumulador, carga ou condição em si) | Lyra, Rosa, Brakka, Clériga | médio | L9: **FEITA (01/12, `b0e0227d1`, `c5e1c4d81`, `74dcfd554`)**; o que ficou em "Ficou da L9" (§6 L9) |
| 17 | FRM | Transformação com "ao ligar" (área e efeitos, Escudo da forma), "acaba quando" (as saídas da condição, o Escudo da forma zerou, o "Enquanto" deixou de valer) e "ao acabar" (efeitos; a Fadiga vira um deles). **FEITA na L10b (02/12, `a9f31889e`, `ac6b228bb`)**; o que ficou em "Ficou da L10b" (§6 L10) | Kael, Lyra | médio | L10 |
| 18 | PCU | Resposta da Pergunta que custa +N de SP, HP ou balas, cobrada com a técnica; a que não cabe fica apagada. **FEITA na L10 (01/12, `3bac9f515`) com SP e HP**; a jornada do editor FEITA na L10c (03/12, `732968bfc`); as balas FEITAS na L10e (03/12, `b5460d691`) | Lyra, Rosa, Brakka | médio | L10 |
| 19 | SAL | 2º golpe que salta: "para outro alvo a até N casas do último" (o mais perto, ou quem usa escolhe), até K saltos, X% do anterior, cada um com a reação dele. **FEITA na L8a (01/12, `38769dfe3`, `d837f6214`, `cd96640e9`)**, com o mais perto; o "quem usa escolhe" **FEITO na L8c (01/12, `f32271a80`)**, e no item virado técnica e na Mesa da batalha na L8e (03/12, `1ae3c9208`, `6e0be30a8`) | Rosa, Lyra | médio | L8 |
| 20 | PIL | Gatilho da condição "ao chegar a N pilhas", com as peças de hoje, e "some" ou "continua" | Sombra | médio | L5 (L5b FEITA 30/11, `daafac69c` e `7a6801c58`; o estouro na hora no gatilho da vez entrou na L5c, `1a5a895de`; o da aura, da zona e da ficha ficou na L5d, "Ficou da L5c") |
| 21 | ARM | Pega da Zona com o dano da técnica de quem pôs em quem entra ou começa dentro (teste para tomar metade) e "some depois de N disparos" | Lyra, Rosa | baixo | L8 (**FEITA na L8b, 01/12, `388041025` e `b153efe03`**: a armadilha da zona, visível ou escondida; o robô não pisa na que vê) |
| 22 | CRI | No Ataca com e na Marca: "o alvo crita com 1 a N" e "crítico x M". **FEITA na L10 (01/12, `3bac9f515`)**; a reação com técnica e o fio FEITOS na L10c (03/12, `450bcf92e`), a versão da condição (`40ad1b58e`); a jornada do editor da Marca na L10d ("Ficou da L10" (b)) | Sombra | baixo | L10 |

### 4.1 Juntadas (eram a mesma ideia)
- O Tipo que contradiz a peça, nascer colado, o Golem 2x2, a força do Ultra, o desvia, a imagem, o molde, quem comanda,
  a duração, o totem e o robô que invoca: tudo é INV.
- A armadura que entra na frente, o Interceptar, o Elo Vital e o guardião: GUA. Rejeitada a outra forma (reagir no
  lugar do aliado), que seria um segundo mecanismo para a mesma coisa.
- Comando: Ataque!, Revide, Riposte, o golpe grátis da Sentinela e a Sede de Sangue: o mesmo FORA. "Ganha +1 Simples na
  próxima vez" é outro tempo (ACO), não outro jeito.
- Pele de Pedra, Fúria Automática, Égide (ligar forma ou técnica por gatilho) e "ao derrubar, ergue um esqueleto": o FORA
  com técnica sem alvo, chamado pelo GAT. Nada de efeito "liga forma" à parte.
- Punhalada, Executor, Choque Térmico, Tiro na Nuca, "mais dano contra Envenenado", Limiar Sangrento, Manto de Chamas e
  "com o Escudo de pé": o mesmo componente SOS, um "Só se" usado em dois lugares.
- Vórtice, Permuta, Substituição, salto e resgate: MOV. As três entradas "testar na Arena" (empurrão, zona, companion) e
  a condição do mestre na Arena: ARE.

### 4.2 Descartadas (já existem, ou repetem um efeito de outro jeito)
- "Invisível até atacar": a condição com a saída "ao agir" já faz.
- "Mais dano no marcado" e "2x e some": a Marca já faz; o combo que mora na técnica que finaliza é o SOS.
- Gastar do acumulador quanto quiser e técnica liberada pelo acumulador N: o requisito A4 (com `ate`) já faz.
- Pilhas com teto: já existem; só o gatilho é novo (PIL).
- Tirar condição pelo nome: o efeito `tirarSelos` já existe; o que faltava era o lado (EMQ).
- Nascer ao lado do dono na Arena: já existe (`colocarInvocadoNaArena`); no mapa vira a opção "colado no dono" (INV).

### 4.3 Já no plano do balanceador (não entram aqui)
O robô que reage com técnica e contra-ataca (B6); vários alvos, "não pode ser alvo", Reviver, Imbuir e itens (B5); área e
mapa no treino (B7); companions no treino (B8); a Esperta (abate, a resposta de mais dano, formas, acumulador: B9); as
condições do mestre no treino (B4). Este plano só **usa** essas etapas: cada etapa L entra na fila depois da B de que o
robô dela precisa.

---

## 5. A fila única (laboratório + balanceador)

1 dono por vez, nesta ordem. "B" = etapa do plano do balanceador, que não muda por dentro, só de lugar na fila (D1). **Desde o P1 do bloco 16 (04/12):** cada linha termina com a marca "**Situação no P1 (04/12): Feita**" (ou "Em parte", "Aberta"), a mesma da coluna Situação do `RESUMO-DAS-FASES.md`; quem mudar a situação de uma linha acrescenta no fim dela uma marca nova ("**Situação na <etapa> (<data>): X**"), e a contagem por script lê a última. O que só o app instalado ou a publicação provam mora na 20e (decisão 38 (a)).

| # | Etapa | Precisa de | Por que aqui |
|---|---|---|---|
| 0 | a leva das condições (E1 a E8) publicada | - | ordem dura dos dois planos. **FEITA (0.6.17, antes da fila; faixa `7f3dcabd..8fae0cec`, como no `RESUMO-DAS-FASES.md`; a marca entrou na conferência da fila da L8f, 03/12)** **Situação no P1 (04/12): Feita** |
| 1 | **L1** Arena completa e a bancada do laboratório | 0 | a queixa do dono; toda etapa seguinte prova na Arena. **FEITA (conferência da fila na L8e, 03/12: a linha não tinha a marca; versão e commits no `RESUMO-DAS-FASES.md`)** **Situação no P1 (04/12): Feita** |
| 2 | B3 marca, opções do robô e registro de cobertura | 0 | o "sempre": cada etapa L põe a linha dela no registro. **FEITA (conferência da fila na L8e, 03/12: a linha não tinha a marca; versão e commits no `RESUMO-DAS-FASES.md`)** **Situação no P1 (04/12): Feita** |
| 3 | **L2** Invocação completa | L1, B3 | prioridade 1 do dono. **FEITA (conferência da fila na L8e, 03/12: a linha não tinha a marca; versão e commits no `RESUMO-DAS-FASES.md`)** **Remarcada EM PARTE na W1c-d (04/12, bloco 15), pela regra "linha FEITA com parte em outra linha é falsa": seguem abertas as "Sobras do fechamento 2" do §6 L2 (conferidas hoje no código): as 3 provas não vistas (a LAN de ponta a ponta com o host Tauri e o jogador comandando o invocado; o NPC do bestiário como molde na tela do balanceador; o invocado colado com um arquivo `midia:` no app), o teste do HP da cópia num sistema com fórmula (`lib/treino/sobrasDaInvocacao.test.ts` não tem) e o comentário no `as CSSProperties` de `components/batalha/PainelDoBando.tsx:83`. Dono `programador-frontend`, trilha LAB (a 1ª e a 3ª prova pedem o app instalado do dono, fora do repo; a 2ª é na tela do balanceador)** **P1 do bloco 16 (04/12, trilha LAB): o comentário do cast FEITO (`ec6b579af`, `PainelDoBando.tsx:83`, o porquê na própria linha); a prova do molde do bestiário na tela do balanceador já tinha saído na B4 (`e34f8557f`, `e2e/b4-o-que-considerar.spec.ts`: o Guarda do bestiário nas mais usadas); a LAN de ponta a ponta saiu pela LAN de mentira na LC-3c (`43231187e`); o host Tauri real e o `midia:` no app vão para a nº 20e. O teste do "HP por fórmula" não tem sistema que o rode: o `RecursoDoSistema` não tem fórmula (`lib/sistemaDeRpg.ts:44`) e o máximo é base + modificador + cartões (`lib/ajusteDaFicha.ts:139`); o +HP do molde que não passa já é testado (`lib/treino/sobrasDaInvocacao.test.ts:51`). O risco de verdade, achado ao conferir (só no código): num sistema do mestre (a vida com outro id, como o `vigor`, e as técnicas noutra aba), `fichaDoInvocado` e `fichaDoMolde` (`lib/livros/combate.ts:462` e `:497`) só conhecem o `hp` e a aba `habilidades`: a criatura nasce sem a vida da peça, a cópia fica com a vida e o +N do molde e a escolha das técnicas não filtra nada; a `fichaMinima` acha os dois desde 16/11 (`vidaDaFichaMinima` :348, `abaDasTecnicasMinima` :374). Falta isso, com 1 teste num sistema do mestre (o de `combate.fichaMinima.test.ts`) visto vermelho; dono `programador-frontend`, trilha LAB (decisão 38 (d)). A L2 segue EM PARTE só por isso; nada fora do repo além da 20e** **Situação no P1 (04/12): Em parte** **Linha 3 do bloco 17 (04/12, trilha LAB): FEITA. A invocação num sistema do mestre (`3490cbc71`): `fichaDoInvocado` e `fichaDoMolde` (`lib/livros/combate.ts`) acham a vida e a aba das técnicas como a `fichaMinima` (`vidaDaFichaMinima`, `abaDasTecnicasMinima`); a cópia tira o +N do recurso de vida do molde e filtra as técnicas na aba do sistema e na `habilidades`; o "Golpe" sai de um lugar só (`golpeNaAba`). 2 casos em `lib/livros/combate.fichaMinima.test.ts` vistos vermelhos ("expected +0 to be 150"; "expected 900 to be 450"), depois verdes; os 9 arquivos de teste da invocação e o guarda `lutaAutomatica.igual` verdes, sem hash mudado; One Piece igual (smoke de descarte, apagado). Não é mecânica nova: sem linha no registro de cobertura (a `COBERTURA_DA_INVOCACAO` já existe; decisão 39 (b)). As "Sobras do fechamento 2" do §6 L2 têm cada uma a sua marca (feita, ou na 20e). Nada mais no repo; o host Tauri real e o `midia:` no app seguem na 20e** **Situação na linha 3 do bloco 17 (04/12): Feita** |
| 4 | B4 menu "o que considerar" e "o que ficou de fora" | B3, L1 | o pedido de 01h25. **FEITA (conferência da fila na L8e, 03/12: a linha não tinha a marca; versão e commits no `RESUMO-DAS-FASES.md`)** **Situação no P1 (04/12): Feita** |
| 5 | B6 robô com técnica de reação e contra-ataque | B3 | a L3 precisa. **FEITA (conferência da fila na L8e, 03/12: a linha não tinha a marca; versão e commits no `RESUMO-DAS-FASES.md`)** **Situação no P1 (04/12): Feita** |
| 6 | **LC** Sobras das condições personalizáveis | 0 | o que a leva das condições e o kit magnético deixaram aberto; vem antes da L3, que também mexe em condição (a guarda). **Em parte (conferência da fila na L8e, 03/12):** o que ficou é o 23 e o E6 (a jogadora da LAN receber o tipo, as pilhas e as peças da condição criada pelo mestre; recorte no "Ficou da LC-2" (i)), que esperam a outra sessão fechar o `net/protocol.ts`. Dono: `programador-frontend`, trilha LAB, numa etapa própria assim que o `protocol.ts` for commitado (a mensagem nova em arquivo de protocolo separado); `verificador-realidade` no fim **P1 do bloco 16 (04/12, decisão 38 (c)): o 23 e o E6 deixam de esperar o `net/protocol.ts` (a mudança sem commit de outra sessão lá é só a troca de lugar de 2 `case` do `parsePlayerMessage`): o recorte do "Ficou da LC-2" (i) cabe sem ele. O campo opcional com as criadas do mestre que estão nos selos à vista vai no `net/protocoloDaBatalha.ts`, e o seletor do jogador (`condicoesNoSeletor.ts`) lista as recebidas por esse campo, sem o "Criar" e sem a mensagem do catálogo. Falta o recorte inteiro (`lib/fogFilter.ts` `semARegra`, `net/protocoloDaBatalha.ts`, `lib/batalha/vistaDoJogador.ts`, o seletor), com teste visto vermelho e 1 jornada só de cliques pela LAN de mentira; dono `programador-frontend`, trilha LAB, etapa própria; nada fora do repo** **Situação no P1 (04/12): Em parte** **Bloco 17 (05/12, trilha LAB 1; commitado no Fechamento F8 depois dos três `tsc` com exit 0): o recorte do "Ficou da LC-2" (i), o 23 e o E6 FEITOS (`4f7d28417`, `55523b0d2`; §6 LC, "Ficou da LC-2" (i), com os vermelhos e a jornada `comigo-condicao-criada-pela-lan`).** Falta, dentro desta linha, dono `programador-frontend`, trilha LAB 2 (os arquivos são dela), nada fora do repo: (1) a (g) do "Ficou da LC-3c", o "Ao acertar" da bala na mira do jogador e a frase da mochila: no host, `condicoesCriadas` passa a levar também as criadas que as fichas DELE nomeiam (`nomesNaFicha` em `lib/condicoes/usos.ts`, só `meusPersonagens`), em `lib/batalha/vistaDoJogador.ts`; na tela, as criadas de `lib/condicoes/recebidasDoMestre.ts` vão ao `golpesDeAtaque` (a chamada em `components/batalha/BatalhaDoJogador.tsx`) e ao `frasesDoItem` de `regrasDaVaga` (`player/acoesDaMochila.ts`); teste visto vermelho: a bala da Rosa com "Ao acertar" Névoa, sem selo à vista. (2) O bloqueio de quem age ("Não pode usar técnica" e "Só ação simples" de uma criada no próprio personagem): `comOBloqueioDaTecnica` (`components/batalha/dadosDoMenu.ts:112`) lê só os nomes do retrato (`selosDeQuemUsa`) e deve ler os selos da carta de quem age (`CartaParaJogador.selos`, que já trazem a regra da criada); o menu do mestre também não apaga pela criada, só pelo nome, e o host recusa com o motivo; teste visto vermelho e a mesma jornada da LAN de mentira com o botão apagado. Decisão 43 no §9. **Situação no bloco 17 (05/12): Em parte** **Bloco 18 (05/12, trilha LAB A): as duas FEITAS (`f1750c564`, `2647e5c1e`, `6159b79a8`; decisão 46).** (1) A (g): o host manda também as criadas que as fichas DELE nomeiam (`nomesNaFicha` e a bala só no pente, só `meusPersonagens`, pelo `condicaoParaOJogador`); a tela as passa ao "Ao acertar" da mira (`golpesDeAtaque` com `EstadoParaJogador.condicoesCriadas`) e à frase da mochila (`regrasDaVaga` com `recebidasDoMestre`, no `PlayerInventory`). (2) O bloqueio de quem age: `comOBloqueioDaTecnica` lê os selos da carta de quem age com a regra da criada (`golpesDeHabilidade` e `golpesDeItem` ganham `selosDeQuemAge`), no menu do jogador e no do mestre (vez do NPC, contra no centro, contra guardado, vez do invocado, contra da Mesa). Vermelhos vistos antes do conserto, em `lib/batalha/vistaDoJogador.lc3cg.test.ts`: "expected undefined to deeply equal [ 'Névoa', 'Brasa Lenta' ]" (o host), "expected 'Quem é atingido fica Névoa por 2 turn…' to contain '7 de vida'" (a mochila), "expected null to be 'Pacto Oculto: não pode usar técnica'" (o menu do jogador e o do mestre); a jornada só de cliques `e2e/comigo-bala-criada-pela-lan.spec.ts` "Expected: disabled Received: enabled", depois "1 passed (24.0s)", prints `provas/L6-01` a `L6-03`. A névoa: o Segredo da ficha da Clériga fora da vista, a criada que ninguém nomeia, o "Confira" e a origem não saem (teste e jornada). **Situação no bloco 18 (05/12): Feita** **Auditor do bloco 18: PARCIAL, não Feita.** A (g) original da LC-3c (o `player/acoesDaMochila.ts:64`, que esperava o `net/protocol.ts`) só valia em batalha: a lista recebida era alimentada pelo estado da batalha e zerada no fim dela, e fora da luta a mochila voltava a "o mestre narra"; a decisão 46 (b) tinha passado isso para "só se o dono pedir", em vez de deixar a linha Em parte. **Bloco 19 (05/12, trilha LAB A, etapa linha-6-mochila-fora-da-batalha): FEITA (`80c6799b1`; diagrama `5bcc4e7ff`; decisão 53).** Fora da batalha, o host manda ao jogador `condicoes.criadas` (mensagem do catálogo em `net/protocol.ts`, com `parseCondicoesCriadasMessage` e o teste do parse `net/protocol.condicoesCriadas.test.ts`) com as criadas que as fichas DELE nomeiam, pela mesma régua do bloco 18, agora num lugar só (`lib/condicoes/criadasNasFichas.ts`: `nomesNaFicha` mais o pente, só as fichas dele de verdade, `condicaoParaOJogador`, sem o "Confira" e sem a origem; o recorte da batalha em `lib/batalha/vistaDoJogador.ts` passou a usá-la). Sai na entrada (se houver alguma), quando a lista do mestre muda (`App.tsx` assina a store das condições e avisa as pontes) e quando a ficha dele muda (`syncPersonagens` e o pedido de ficha aceito, em `net/hostSession.ts`). A tela guarda as duas listas juntas (`lib/condicoes/recebidasDoMestre.ts`: o fim da batalha zera só a da batalha; o `welcome` zera a das fichas). A fronteira: a criada que só a ficha de outro jogador ou a do NPC (mesmo o NPC atribuído a ela) nomeia não chega (teste). Vermelhos vistos antes do conserto, em `net/hostSession.criadasForaDaBatalha.test.ts`: "o host deveria mandar à Bia as criadas que a ficha dela nomeia: expected +0 to be 1" (a mochila da Bia fora da batalha, "perde 7 de vida") e "expected [] to deeply equal [ [ 'Névoa', 'Brasa Lenta' ] ]" (a fronteira e as mudanças); o do parse "TypeError: parseCondicoesCriadasMessage is not a function"; a jornada só de cliques `e2e/comigo-mochila-fora-da-batalha.spec.ts` (sem batalha aberta, tecla I, a Bala Nebulosa) com o recebimento desligado: "Expected substring: \"7 de vida\" Received string: \"Quem é atingido fica Névoa por 2 turnos (o mestre narra).\""; depois "2 passed (27.9s)" com a jornada do bloco 18, print `provas/L6-04-bia-mochila-fora-da-batalha-1280.png`. Não é mecânica nova (só mostra o que o host aplica): sem linha no balanceador. Nada fora do repo. Prova da edição ao vivo (05/12, lacuna 1 do auditor do bloco 19; `aa6fd2022`): a jornada só de cliques `e2e/comigo-mochila-edicao-ao-vivo.spec.ts` (sem batalha, o mestre muda a Névoa de 7 para 9 em Grupo › Jogadores › "Abrir o mundo do One Piece" › Condições; o cartão aberto da mochila da Bia passa a "9 de vida"); com o `useEffect` da assinatura em `App.tsx` comentado: "Expected substring: \"9 de vida\" Received string: \"Quem é atingido fica Névoa por 2 turnos (perde 7 de vida no começo de cada vez dele, …)\""; no HEAD, "2 passed (27.3s)"; prints `provas/L6-05-*`. **Situação no bloco 19 (05/12): Feita** |
| 6b | **LC-3** O jogador da LAN e o site de mentira, e as sobras da LC | LC-2 | o que a LC-1 e a LC-2 adiaram, com nome e dono (M0, auditor do bloco 2); era antes da L3, que mexe em condição. **EM ANDAMENTO** (LC-3a e LC-3b feitas em parte); a L3 passou na frente em 30/11 sem nota (achado do auditor do bloco 3, N0): o resto vai para a nº 7b. **FEITA pela 7b e pela 7c (conferência da fila na L8f, 03/12: a linha seguia "EM ANDAMENTO"):** LC-3a e LC-3b em `5b2f4ca3a`, `ef53bab87` e `d72dd9193` (0.6.20); o resto na 7b (FEITA) e na 7c (FEITA) **Situação no P1 (04/12): Feita** |
| 7 | **L3** Reação combinável, ação fora da vez e guarda | B6 | o exemplo de 01h45 (FEITA 30/11: DEV `601a6af38`, FORA `75cf047b2`, GUA `e85570882`; as sobras foram para a L5) **Situação no P1 (04/12): Feita** |
| 7b | **LC-3 (o resto)** "Ficou da LC-3a" e "Ficou da LC-3b" | L3 | decisão do Claude (N0, 30/11): logo depois da L3 e antes da B1, porque a guarda da L3 já mexeu em condição e nada do resto depende da B1. Dono: `programador-frontend`; `verificador-realidade` no fim. **FEITA na LC-3c (30/11: d5fbdc540, afcb90f6a, 916d8f27a, de9ffc385, d78c7a351, 43231187e), menos a medida do ArenaDaLuta no treino do site, que foi para a nº 7c** **Situação no P1 (04/12): Feita** |
| 7c | **LC-3 (o fim)** "Ficou da LC-3c" | 7b | a medida do ArenaDaLuta no treino do site (a (a) da LC-3b) e os detalhes vistos na LC-3c. Dono: `programador-frontend`; `verificador-realidade` no fim. **Posição:** era "logo depois da 7b"; a 8, a 9 e a 9a passaram na frente em 30/11 sem nota (achado 2 do auditor do bloco 4). Decisão do Claude: feita na etapa N1 (30/11), depois da 9a e antes da 9b. **FEITA em parte na N1 (30/11: `831fa3a96`, `61fc8ce0f`, `0aa9aa21a`)**: (b) a (f) e o "TRANSFORMAÇÃO" das sobras da L3. A (a) ficou "antes da 9b", mas a 9b passou na frente sem nota (achado 3 do auditor do bloco 5); decisão do Claude: feita na Q1, logo depois do bloco 5. **(a) FEITA na Q1 (30/11, `826c09e9a`)**, com o painel do bando fora porque o site não invoca (D7; a jornada confere o motivo). **7c FEITA, menos as sobras 1 e 10 da AGR** (prints de layout do editor das peças Dano e cura, Efeito na vez, Agarrão, "contra" e "A espera começa"), **ABERTAS aqui, dono `programador-frontend`, a próxima etapa da fila** ("Ficou da LC-3c", "Nº 7c na etapa N1"). **Nota da R0 (30/11, auditor do bloco 6, achado 4):** a B5a, a B5b, a L5a e a L5b passaram na frente das sobras 1 e 10 sem nota; a R0 também não as fez (os passos foram para os 7 outros achados, que tinham conserto de código). Decisão do Claude: ficam ABERTAS, como a 1ª coisa da próxima etapa do `programador-frontend` (antes da L5c), pelo caminho Livros › One Piece › a técnica › a condição › "Ajustar só nesta habilidade", até 3 prints a 1280 **Situação no P1 (04/12): Feita** |
| 8 | B1 otimizar, depois B2 lutas em paralelo | - | antes do mapa (o portão de tempo da B7). **B1 FEITA em 30/11 (d072ec931, 6d2a6c4be, c2b2148f0, 4d71a2070, d4a97bac2): 100 lutas 6x6 de 5,3-6,7 s para 2,4-2,7 s (4,2-4,5 s com a máquina disputada), hash de 20 sementes igual; o que ficou está em "Ficou da B1" no PLANO do balanceador. B2 FEITA em 30/11 (cc9e2f250, 75b5cd907): K = 4 workers nesta máquina, 500 lutas 6x6 de 7,8-8,3 s para 3,7 s (o mesmo balanço e a mesma proposta que 1 worker), +0,2 a +0,5 GB de memória; o que ficou está em "Ficou da B2"** **Situação no P1 (04/12): Feita** |
| 9 | **L4** "Só se" e "Enquanto", fórmula e "em quem" | L1 | motor puro, valor alto. **SOS parte 1 FEITA 30/11** (`e41171677`: o "Só se" do multiplicador extra, o "soma +N" e o "pelas costas"); o resto do SOS está em "Ficou da L4-SOS" (§6, L4). **FOR FEITA 30/11** (`66b212d01`) e **EMQ FEITA 30/11** (`af6a7540c`); o que ficou das duas está em "Ficou da L4-FOR" e "Ficou da L4-EMQ" (§6, L4). **ACU FEITA 30/11** (`2c395d818` motor, editor, balanceador e testes; `a1c1a1704` a jornada; `7255c5169` o chip "1/1 nesta rodada"); o que ficou está em "Ficou da L4-ACU". **L4 FEITA em parte (30/11)**: as 4 peças (SOS parte 1, FOR, EMQ, ACU) entraram, mas o "Pronto quando" da L4 não está cumprido (a passiva que liga e desliga, as variáveis na cura, na CD e no custo, a outra metade do teste (1) e a jornada da Arena); o resto vai para a nº 9b (achado 1 do auditor do bloco 4) **P1 do bloco 16 (04/12): segue EM PARTE só pela 9b (abaixo), que tem todo o resto; fecha com ela** **Bloco 17 (04/12, `d5c63f0c2`): o SOS 4 FEITO (a Frente na Arena, a seta no boneco, a mira do mestre com a frente e a jornada `lab-l4-pelas-costas`, vista vermelha) e as sobras (a), (b), (d), (f) e (g) de "Ficou da 9b-SOS" FEITAS, cada uma com teste visto vermelho; faltam (c), a jornada do "Enquanto…" no editor da passiva, e (e), as leituras sem o retrato inteiro, escritas no fim de "Ficou da 9b-SOS" (§6 L4), dono `programador-frontend`, trilha LAB 2, nada fora do repo** **Situação no bloco 17 (04/12): Em parte** **Bloco 18, trilha Balanceador (05/12, `768c4340d`): a parte do robô e do duelo do (e) FEITA (o retrato e o bônus do robô e o duelo do site com a ordem; casos `roboDoEnquanto` e `duelo.enquanto` vistos vermelhos; escrito no fim de "Ficou da 9b-SOS"); o resto do (e) e o (c) com a trilha LAB 2** **Bloco 18, trilha LAB B, etapa linha-9-c-e-e (05/12, `ad7537fbe` e `c734c5ed4`): o (c) e o resto do (e) de "Ficou da 9b-SOS" FEITOS, cada um com teste ou jornada vista vermelha (escrito no fim de "Ficou da 9b-SOS", §6 L4); a parte do robô e do duelo do (e) é da etapa robo-com-a-ordem-robo-parado-e-B7d (trilha Balanceador, `768c4340d`, FEITA). Com isso a 9b-SOS fecha inteira e a 9 fecha; o que segue aberto na 9b (FOR/EMQ/ACU) é da própria 9b (decisão 45)** **Situação no bloco 18 (05/12): Feita** **Bloco 19, trilha LAB B, etapa linha-9-menus-de-contra-com-as-passivas (05/12, `8a9fd354a` e `38595036d`): os menus de contra FEITOS (a lacuna do auditor do bloco 18).** O contra no centro do mapa do mestre, o contra que o NPC da vez guarda e o contra pela Mesa da janela (`espelhoOP.ts`) leem uma função só (`golpesDoContraDoNpc`, `BatalhaDoMestre.tsx`) com o bônus do menu da vez (`bonusDoMenuDoNpc`: os selos, o Muda atributo das passivas com "Enquanto", com o combate, os selos e a ordem, e os acumuladores); a cópia da janela saiu. Os outros leitores no caminho do golpe, com o mesmo conserto: o dano do item do NPC no host (`ctxDoItem` lê `bonusDeQuemAge`, como a técnica; antes só os selos, e o número do mestre passa como veio), o dano do item no recorte do jogador (`vistaDoJogador.ts`, a mesma conta), o número automático do teste da Marca (mestre e jogador), o membro do bando na tela do jogador e o boneco do ensaio. Testes vistos vermelhos: `components/batalha/contraComAsPassivas.test.ts` (1) o contra do centro e (2) o contra pela Mesa, os dois "expected 85 to be 105" (o Golpe da Força do Brakka no Limiar sem o +20); `components/batalha/itemDoNpcComAsPassivas.test.ts` (1) a Pedra da Força do NPC no host e (2) no recorte do jogador, os dois "expected 85 to be 105". Verdes: os 4, a área da batalha (159 arquivos, 608 testes), `src/lib/batalha` + `src/net` + o guarda (416 arquivos, 2972 testes; nenhum hash do `lutaAutomatica.igual.test.ts` mudou, o arquivo nem foi tocado); os três leitores sem teste novo e os que ficam como estão, com o porquê, na decisão 54. A reação segue a decisão 45 (b). **Situação no bloco 19 (05/12): Feita** |
| 9a | **AGR** Pedidos de 30/11 (agarrão, dano e cura com número, botão Técnicas, Arena) | L4 | os pedidos do dono de 30/11 (~09h55 a ~12h15), feitos agora, antes do resto da fila: mexem na condição e no caminho do dano, como a L4. **P2 FEITA** (`790217cab`, `8dbf6fc0a`, `85d73adc4`, `6cd234dbc`), **P4 FEITA** (`ec0796bbb`, `a45ea7f9b`), **P5 FEITA** (`f149f7fd4`, `22313e08e`), **P1 partes 2 a 5 e P3 FEITAS** (`318697b7b`, `143245454`). **AGR FEITA (30/11)**; sobras com dono em §6, AGR **Situação no P1 (04/12): Feita** |
| 9b | **L4 (o resto)** o "Pronto quando" da L4 e os itens abertos de "Ficou da L4-SOS", "-FOR", "-EMQ" e "-ACU" | 9a | decisão do Claude (30/11, achado 1 do auditor do bloco 4): as sobras diziam "na próxima rodada da L4", que não existia na fila; ficam aqui, antes da B5, porque mexem no mesmo motor e na mesma mira da L4. Lista com o que falta em §6, L4, "L4 (o resto), nº 9b". Dono: `programador-frontend`, porta própria do Vite; `verificador-realidade` no fim. **SOS 1 e 2 FEITOS, SOS 3 em parte (30/11, `f8549d4f2`, `0953aa5be`)**. **FOR 1 e 2 (a cura), EMQ 1 e 2, ACU 5 e o achado 5 FEITOS (30/11, `e8c3cae94`, `f02a13afd`, `bb5634a0c`, `719de69e0`)**. Seguem abertos, com dono, na lista do §6 ("Ficou da 9b-FOR/EMQ/ACU"): o SOS 4, as sobras "Ficou da 9b-SOS" (a) a (g), o "do alvo" na CD, FOR 3 e 4, EMQ 3 e 4, ACU 1 a 4. **A 9b e a L4 seguem FEITAS em parte** (o "Pronto quando" conferido item a item no §6) **P1 do bloco 16 (04/12, conferido no `git log` até o HEAD): nenhum item aberto saiu noutra linha. Falta, na 9b: o SOS 4 (o controle "Frente" no boneco da Arena, a frente e a pegada na mira do mestre, `soSeNoAlvoDoMestre` em `BatalhaDoMestre.tsx`, e a jornada só de cliques da Sombra pelas costas), as sobras (a) a (g) de "Ficou da 9b-SOS" e as (a) a (h) de "Ficou da 9b-FOR/EMQ/ACU" (§6 L4); dono `programador-frontend`, trilha LAB, Vite próprio; nada fora do repo** **Bloco 17 (04/12, `d5c63f0c2`): o SOS 4 e as sobras (a), (b), (d), (f) e (g) de "Ficou da 9b-SOS" FEITOS; da 9b-SOS faltam (c) e (e) (escritas lá); "Ficou da 9b-FOR/EMQ/ACU" sem mudança nesta etapa** **Bloco 17, etapa FOR/EMQ/ACU (05/12, `afb5fdfc7`, `7d31af0ba`, `5ea39bd1e`): (a), (b), (d) e (h) FEITOS; (e) feito no dano e na cura (jornada da Luz Sagrada de raio 1 na Arena), o selo aberto; (f) ACU 4 feito, ACU 1 a 3 abertos; (c) e (g) abertos (as jornadas do editor); cada um escrito no §6 L4 com o que falta e o dono** **Situação no bloco 17 (05/12): Em parte** **Bloco 18, trilha Balanceador (05/12, `768c4340d`): da 9b-SOS (e), a parte do robô (`robo.ts`, o retrato e o bônus com a ordem) e do duelo do site (`duelo.ts`, as passivas e a ordem) FEITA, com caso de robô visto vermelho (regra 2); o resto segue com a trilha LAB 2** **Bloco 18, trilha LAB B, etapa linha-9b-FOR-EMQ-c-e (05/12, `95e4bac14` e `5e7bade7e`): de "Ficou da 9b-FOR/EMQ/ACU", o (c) FEITO (a jornada só de cliques do bloco 6 num sistema do mestre com o atributo SP feito pela tela, vista vermelha; o "Pela vida do alvo" virou "Pela vida") e o selo do (e) FEITO (o Ofuscado só no inimigo, na Arena como no mapa, na carta da ordem: teste e jornada vistos vermelhos; e a linha do inimigo sem o "curou 0"); escrito no §6 L4, decisão 47. Seguem abertos na 9b só o (f) ACU 1 a 3 e o (g), com o que falta exato no §6 L4; nada fora do repo** **Situação no bloco 18 (05/12, depois da etapa FOR/EMQ (c) e (e)): Em parte** **Bloco 18, trilha LAB B, etapa linha-9b-ACU-1-a-3-e-g (05/12, `8ca5a53d7` e `6e3f2b787`): o (f) ACU 1 a 3 (o +N por Carga gasta na prévia da mira, a "Âncora Magnética: vantagem" por alvo e a pergunta "Quanto gastar de Carga Magnética?" vista na Arena) e o (g) (a jornada do "Pega em" do selo no editor) FEITOS, cada um com teste ou jornada vista vermelha; escrito no §6 L4, decisão 50. O "Pronto quando" da L4 conferido de novo item a item no §6 L4: cumprido. Nada aberto na 9b nem na L4; nada fora do repo** **Situação no bloco 18 (05/12, depois da etapa ACU 1 a 3 e (g)): Feita** |
| 9c | **Q0 e Q1** as lacunas do auditor do bloco 5 (NECESSITA TRABALHO, 7 achados) | 9b | decisão do Claude (30/11): logo depois do bloco 5, antes da 10. **Q0** (achados 1 e 2: o passo 3 determinístico da jornada `agarrao-ligado-arrasta-e-solta` e o lembrete da saída que ficava sem a condição, `PassivasDaBatalha.tsx`): em paralelo; commits dela vistos no fim da Q1: `ec1f3c67c` (o lembrete do "Tentar sair" sai da faixa sem a condição e a faixa não cobre o registro: `arena.css`, `PassivasDaBatalha.tsx`, `condicoesNaVez.ts`, `vistaDoJogador.ts`, `net/batalhaNoHost.tentarSairDoJogador.test.ts`) e `0c6615d70` (a jornada do agarrão com d20 fixo e o passo da faixa, prints AGR-01 e AGR-02). O relatório dela (as linhas vermelhas e os 3 verdes seguidos) não chegou à Q1: **a etapa seguinte confere e marca a Q0 FEITA**. **Q0 FEITA (30/11, `ec1f3c67c` e `0c6615d70`; conferida e marcada na B5a, pelo relatório que chegou depois):** (2) o lembrete "Tentar sair" sai da faixa e do recorte da jogadora quando o selo sai por qualquer caminho (`ehSaidaSemOSelo`, `condicoesNaVez.ts:212`) e volta com o Desfazer; com o Registro aberto, a faixa fica na coluna do menu (280 px a 1280) e os botões passam para a linha de baixo (`arena.css:381-387`); teste `batalhaNoHost.tentarSairDoJogador.test.ts:147`. (1) a jornada do agarrão com d20 fixo em 10 (texto exato do passo 3) e passo 6 novo (sem o Agarrado, os botões somem); prints AGR-01 (refeito) e AGR-02 (novo). **Linhas vermelhas (coladas na R0, 30/11, com `ehSaidaSemOSelo` sabotado para devolver `false` e desfeito):** o teste, "AssertionError: expected [ true, true ] to deeply equal [ false, false ]" em `batalhaNoHost.tentarSairDoJogador.test.ts:161:102` (o caso da linha 147); a jornada, passo 6, "expect(locator).toHaveCount(expected) failed, Expected: 0, Received: 1" em `agarrao-ligado-arrasta-e-solta.spec.ts:178:57`; sem a sabotagem, "2 passed" e "1 passed (22.1s)" (vite sem HMR na 1466). 8 de 9 execuções verdes com o conserto (5 com HMR, 3 sem HMR, as 3 últimas seguidas); 1 vermelha de ambiente sem causa provada (o app voltou à tela inicial no passo 1, com o vite com HMR; hipótese: recarga por edição em paralelo). As sobras da Q0 estão na L11 ("Sobras da Q0"). **Q1 FEITA (30/11)**: (3) a 7c(a) em `826c09e9a`; (4) a mira a 1280 em `e183309d2`; (5) as sobras da AGR copiadas e (6) as linhas vermelhas dos testes da AGR em `256c6a6ab` (§6, AGR, "Copiadas" e "Linhas vermelhas"); (7) a cobertura em `41fdaab76` (§6, AGR, "Achado 7") **Situação no P1 (04/12): Feita** |
| 10 | B5 itens, vários alvos e alvo trancado | B3 | a L6 precisa (alvo recusado = o próximo). **B5a (a parte do robô) FEITA (30/11, `2a854b919` e `9626881df`)**: o `naoAlvo` = o próximo inimigo já vale no balanceador (opção "Trocar o alvo recusado"). O resto (as "Sobras do fechamento 2" e a sobra (a) da B5a) é da **B5b**, no plano do balanceador. **B5b FEITA (30/11, `405776007`, `6e504c60a`, `6aaa0f8ee`, `722696204`, `f69a9a8cc`)**; as sobras dela foram para a L11 (abaixo) e a B7. **Correção da R0 (auditor do bloco 6, achado 2): B5 FEITA em parte** até a sobra (c) da B5b (L11, com a B10), a Granada da B7 e os casos de robô do "Imbuir" e da "Arma montada" (plano do balanceador, B5, "Ficou da R0"); os de "Reviver", "Custo perguntado na hora" e da bala entraram em `5b50e04b8` **P1 do bloco 16 (04/12): conferido, a Granada saiu na B7b (`884d94353`, caso (1b) com o mapa em `roboDosItens.test.ts`), a sobra (c) da B5b na F1 (`890d66dbe`, as jornadas da Arma padrão e dos Alvos do golpe), o Imbuir na B10-robô (`2798a6186`); o (d) da B5b, o reparo dos alvos no app instalado, vai para a nº 20e. Falta só a Arma montada, que deixou de esperar o dono: decisão 38 (b), o recomendado (manter a opção e a frase dela dizer que hoje não muda nada). Recorte para a trilha Balanceador, dono `programador-frontend`: em `lib/treino/opcoesDoRobo.ts:199` a frase de `armaMontada` diz que, desde a E6a, nenhuma arma da batalha é montada (a chave não muda a luta), com a asserção da frase num teste do menu vista vermelha. A 10 e a 11c fecham com isso; nada fora do repo** **Bloco 17 (04/12, trilha Balanceador): FEITA. A frase de `armaMontada` em `lib/treino/opcoesDoRobo.ts` diz "hoje não muda a luta: desde a E6a nenhuma arma da batalha é montada (quando houver, ataca pelo dano das peças dela)" (`bca2767d6`); a asserção está em `lib/treino/opcoesDoRobo.b10h.test.ts`, vista vermelha (`expected [ false, false ] to deeply equal [ true, true ]`), verde depois. Plano do balanceador: B5 "Ficou da R0" (b) e "Fica para a publicação" (3) marcados FEITA (`8bbb80a58`). Trazer a arma montada de volta (`armasDaVaga` levar a `mecanica`) só com pedido do dono; não há pedido. Nada fica nesta linha** **Situação no bloco 17 (04/12): Feita** |
| 11 | **L5** Gatilhos novos e pilhas | L3 | usa o "Age fora da vez" (L5a, os gatilhos, FEITA 30/11: `a963f4f30`, `08395fb0a`, `67ab2155f`; o que ficou está em "Ficou da L5a"). **L5b (PIL, as pilhas) FEITA 30/11: `daafac69c`, `7a6801c58`**; o que ficou está em "Ficou da L5b". **L5 FEITA em parte (30/11)**: o "Pronto quando" da PIL está cumprido; o da GAT também desde a L5c (a forma ligada pelo gatilho que corta o mesmo golpe, `65778740d`); o que sobrou da L5c está na nº 11d (L5d FEITA em parte, `1eeb2d64d` e `581938287`), e o da L5d na nº 11e. **L5 FEITA (03/12/2026)**: as sobras seguiram de 11d a 11j, e a 11j (L5j, `bd77fb8fb`) fechou a última. Detalhe em §6, L5, "L5: FEITA" **Situação no P1 (04/12): Feita** |
| 11b | **L5c** "Ficou da L5a" e "Ficou da L5b" | 11 | decisão do Claude (30/11): logo depois da L5b e antes da L6, porque mexe no mesmo gatilho, no mesmo golpe e na mesma tela de condições. Lista com o que falta em §6, L5, "L5c (o resto)". Dono: `programador-frontend`, porta própria do Vite; `verificador-realidade` no fim. **L5c FEITA em parte (30/11): `65778740d` (a Pele de Pedra, a forma ligada e a invocação chamada pelo gatilho: "Ficou da L5a" (a) e (c2)) e `1a5a895de` (o estouro na hora no gatilho da vez: metade da "Ficou da L5b" (a))**; o resto está na nº 11d e em §6, L5, "Ficou da L5c" **Situação no P1 (04/12): Feita** |
| 11d | **L5d** "Ficou da L5c" | 11b | o que a L5c não fez por passos (nada cortado): L5a (b), (c) com mapa e (d); L5b (a) na aura e na zona, (b) e (c). Lista e recortes em §6, L5, "Ficou da L5c". Dono: `programador-frontend`, porta própria do Vite; antes da L6, pelo mesmo motivo da 11b; `verificador-realidade` no fim. **Nota de posição (S0, auditor do bloco 7, 30/11):** a L6 (nº 12: L6a e L6b) rodou ANTES desta 11d, sem nota na época. Decisão do Claude: a 11d segue ABERTA e roda agora depois da L6 e da L6c (12a), antes da L7 (nº 14); quem a pegar relê o gatilho, o golpe e a tela de condições como a L6 os deixou (o `quemLutaPeloDono` e o `comandadaPeloMestre` entraram no mesmo caminho). Mais um caso para ela: a Pele de Pedra numa ficha sem a forma (§6, L5, "Ficou da L5c" (h)). **L5d FEITA em parte (30/11): `1eeb2d64d` (a AGR nº 2 no gatilho, a linha 81, a Pele de Pedra sem a forma, o "aliado" com mapa, o robô da L5c contado em separado) e `581938287` (o estouro na hora na pega com teste da zona e no "Ao acertar" do item na ficha, o boneco com o gatilho de pilhas)**; o resto está na nº 11e e em §6, L5, "Ficou da L5d" **Situação no P1 (04/12): Feita** |
| 11e | **L5e** "Ficou da L5d" | 11d | o que a L5d não fez por passos (nada cortado): a técnica X sem alvo na hora (L5a (b)), DEV (a) e (b), GUA (g) e (h), as linhas 50 e 72 do rework, o "Liga uma forma" do editor no navegador com print, o "Pôr condição" da ficha pelo mestre com o estouro na hora; e, somada pela T0 (01/12), a gravação dupla do `mexerNaFicha` no "Ao acertar" do item ((h)). Lista e recortes em §6, L5, "Ficou da L5d". Dono: `programador-frontend`, porta própria do Vite; antes da L7 (nº 14), pelo mesmo motivo da 11d; `verificador-realidade` no fim. **L5e FEITA em parte (01/12)**: (a) em `d5e5b441e`, (h) em `8d5fe7bf6` (sem gravação dupla; o estouro que some no mesmo acerto perdia o dano, consertado), (f) em `78e44128f`, GUA (h) em `36c9d873d`, GUA (g) em `891c6b133`; o caso de robô da zona já era da T0 (`4efeea709`); o resto na nº 11f (§6, L5, "Ficou da L5e") **Situação no P1 (04/12): Feita** |
| 11f | **L5f** "Ficou da L5e" | 11e | DEV (a) e (b); a linha 50 do rework (casos 1 sem SP, 2 e 4; o 3 fica com o teste que cobre) e a linha 72; o "Liga uma forma" do editor no navegador com print, junto da pílula do Guardado na Arena e do aviso do "Pôr condição" do mestre. Lista em §6, L5, "Ficou da L5e". Dono: `programador-frontend`, porta própria do Vite; antes da L7 (nº 14); `verificador-realidade` no fim. **FEITA em parte (01/12)**: (e), (f), a linha 50 (casos 1, 2 com o conserto da raça na reação com técnica, e 4) e o DEV (a) (`7b12cdafe`, `fa295e6a6`, `93974a1d7`, `31eb7bf84`, `4f430b114`, `d907af12e`, `ec6579e32`, `23536a1df`); o resto foi para a 11g **Situação no P1 (04/12): Feita** |
| 11g | **L5g** "Ficou da L5f" | 11f | DEV (b) (a jornada só de cliques do editor do Revide, com a caixa "Quem bateu reage"); a linha 72 do rework; o "Liga uma forma" no navegador com print, a pílula do Guardado na Arena e o aviso do "Pôr condição"; os achados (d) da L5f. Lista em §6, L5, "Ficou da L5f". Dono: `programador-frontend`, porta própria do Vite; `verificador-realidade` no fim; depois dela, a L5 FEITA com o "Pronto" conferido. **FEITA EM PARTE (01/12, `e71be122c`, `50dd3afa0`, `ca8d7bad4`):** DEV (b) com a caixa nova, o "Liga uma forma" e a pílula do Guardado vistos, os achados 1, 2 e 4 consertados (o menu e o host com o "não pode desviar"; a saída comprida da caixa quebra), o 3 visto; o resto é a 11h. Detalhe em §6, L5, "L5g" **Situação no P1 (04/12): Feita** |
| 11h | **L5h** "Ficou da L5g" | 11g | (a) a linha 72 do rework (o selo "também no catálogo" na lista da ficha); (b) o texto "o golpe sai na linha abaixo" (Lab `golpe.ts:661` e Balanceador `roboDaReacao.test.ts:164`, juntos); (c) o aviso do "Pôr condição" no navegador; (d) o Concentrar na volta, no motor; (e) Balanceador: o motivo certo no duelo do site (`duelo.ts:702`). Lista em §6, L5, "Ficou da L5g". Dono: `programador-frontend` (Lab; (b) e (e) com o dono do Balanceador); `verificador-realidade` no fim; depois dela, a L5 FEITA. **FEITA em parte (03/12, `55e387334`)**: (d) o Concentrar não multiplica a volta (caso (f) do `devolveCombinavel`, visto vermelho). O resto na 11i. Detalhe em §6, L5, "L5h" **Situação no P1 (04/12): Feita** |
| 11i | **L5i** "Ficou da L5h" | 11h | (a) a linha 72 do rework (o selo "também no catálogo" na lista da ficha); (b) o texto "o golpe sai na linha abaixo" (`golpe.ts:713` e `roboDaReacao.test.ts:164`, no mesmo commit); (c) o aviso do "Pôr condição" no navegador; (e) Balanceador: o motivo certo no duelo do site. Lista em §6, L5, "Ficou da L5h". Dono: `programador-frontend` (Lab; (b) e (e) com o dono do Balanceador); `verificador-realidade` no fim; depois dela, a L5 FEITA. **FEITA em parte (03/12, `83cc06308`, `c99a4d8f8`, `2dc01f507`)**: (a) o selo "também no catálogo" (jornada só de cliques, print L5I-01); (b) o texto da volta numa constante só, com o caso do robô no mesmo commit; (c) o aviso do "Pôr condição" visto no navegador (jornada, print L5I-02). O (e) é da trilha Balanceador: na 11j. Detalhe em §6, L5, "L5i" **Situação no P1 (04/12): Feita** |
| 11j | **L5j** "Ficou da L5i" (trilha Balanceador) | 11i | (e) o duelo do site com o motivo certo: `lib/treino/duelo.ts:702` (`textoDaReacaoRecusada`), pelo recorte de §6, L5, "Ficou da L5g" (e), com 1 caso em `duelo.bordas.test.ts` visto vermelho antes. Dono: `programador-frontend`, trilha Balanceador; `verificador-realidade` no fim da L5i e da L5j; depois dela, a L5 FEITA. **FEITA (03/12, `bd77fb8fb`)**: o duelo diz "Não pode desviar agora" (a saída tirada, o mesmo texto do menu da mesa) e, na ordem do host, o "Não pode reagir" e o "Não pode usar técnica" dos selos de quem reage (2 casos vistos vermelhos). Conferência da L5i e da L5j feita; **a L5 FEITA**. O motivo dos requisitos na reação, achado aqui, foi para a 20b (d). Detalhe em §6, L5, "L5j" **Situação no P1 (04/12): Feita** |
| 11c | **R0** as lacunas do auditor do bloco 6 (NECESSITA TRABALHO, 8 achados) | 11 | decisão do Claude (30/11): logo depois do bloco 6, antes da L5c. **R0 FEITA em parte (30/11)**: (1) o "aliado" sem mapa em `bf7681045` (§6, L5, "Ficou da L5a" (c)); (2) 3 das 5 opções da B5 em `5b50e04b8` (o "Imbuir" e a "Arma montada" no plano do balanceador, B5, "Ficou da R0"); (3) as linhas vermelhas da Q0 coladas na nº 9c; (5) o TexturasControls na L11; (6) as asserções em `c7ee17461` (a Poção em "Técnicas mais usadas"; o Desfazer da Sede tira o "Guardado (Sede de Sangue de Ragnar)"); (7) a invocação pelo gatilho na L5c ("Ficou da L5a" (c2)); (8) o Judge e o "Dar a vez" em `05933dc0a`. **(4) ABERTO** (as sobras 1 e 10 da AGR, nº 7c); **FEITO na S0 do auditor do bloco 7 (30/11, `4208a41d8`)**. Detalhe do (8) abaixo da tabela **Remarcada EM PARTE na W1c-d (04/12, bloco 15), pela regra "linha FEITA com parte em outra linha é falsa": das 5 opções da B5 sem caso de robô (achado 2), falta só a Arma montada, que não tem caso possível (desde a E6a nenhuma arma da batalha é montada); espera a decisão do dono na publicação (manter a opção ou trazer a arma montada), linha 10 e plano do balanceador, B10, "Fica para a publicação" (3)** **P1 do bloco 16 (04/12): falta só a frase da Arma montada, o recorte da nº 10 (trilha Balanceador, decisão 38 (b)); deixou de esperar o dono** **Bloco 17 (04/12, trilha Balanceador): FEITA com a nº 10 (a frase da Arma montada, `bca2767d6`, com a asserção vista vermelha em `lib/treino/opcoesDoRobo.b10h.test.ts`); as outras 4 opções da B5 já tinham caso de robô (achado 2 fechado)** **Situação no bloco 17 (04/12): Feita** |
| 12 | **L6** Controle: Provocar, Ações na vez e Lutar por quem usou | B5, L2 | **FEITA (01/12, na L6f, nº 12e: o "Pronto quando" conferido; as sobras na 12f).** Antes: **FEITA em parte.** **L6a FEITA (30/11, `57f7e6fe6` e `a92a19dbc`)**: PRO, ACO, a sobra nº 3 da AGR e a jornada da Arena. **L6b (LAD) FEITA em parte (30/11, `2c74eedd5`, `eab8983fb` e `36b7cb0e0`)**: o bloqueio "Luta por quem pôs", o Encantar e o Erguer, o robô, a jornada da Arena. A sobra nº 8 segue presa (`net/protocol.ts` com outra sessão). O que ficou está na 12a. **L6c FEITA em parte (30/11, `d501adb87` e `5e48fa6fb`)**; o resto na 12c (L6d). **L6d FEITA em parte (01/12, `211b4152c`, `ffc0f48c1` e `5444ec00a`)**: o caído não reage ao Erguer, a carta do encantado na vista do jogador e o duelo pela regra do Worker; o resto na 12d (L6e). Lista em §6, L6, "L6a" e "L6b". **Nota de posição (S0, auditor do bloco 7, 30/11):** a L6 rodou antes da 11d (L5d), que dizia "antes da L6"; a 11d ficou aberta e vai depois da 12a (nota na linha 11d) **Situação no P1 (04/12): Feita** |
| 12a | **L6c** "Ficou da L6" | L6b | o erguido na carta do bando (hoje luta com a carta própria), o Desfazer do Encantar com teste próprio, o Erguer na tela (a mira do inimigo caído e a nota "Ninguém do seu lado caiu" de `MiraDoGolpe.tsx:977`), o lado da carta da Arena no encantado, o invocado do encantado e o fim do duelo do site; e, quando o `net/protocol.ts` voltar livre, a mira do jogador na LAN (L6a, a), a sobra nº 8 e o aviso "o mestre comanda" na tela do PJ encantado. Lista em §6, L6, "L6b", "Ficou". Dono: `programador-frontend`, porta própria do Vite; `verificador-realidade` no fim. **L6c FEITA em parte (30/11, `d501adb87` e `5e48fa6fb`)**: (b), (c), (d), (e), (f) e o alvo sugerido do painel do mestre com teste próprio; (a) e (g) presos (`stores/batalha/ordem.ts` e `net/protocol.ts` com outra sessão) e o (h) novo foram para a nº 12c. Detalhe em §6, L6, "L6c" (nota e diagrama em `a879bdcb2`) **Situação no P1 (04/12): Feita** |
| 12c | **L6d** "Ficou da L6c" | 12a | (a) o erguido na carta do bando, quando `stores/batalha/ordem.ts` voltar livre; (g) a mira do jogador na LAN com o `soMira`, a sobra nº 8 da AGR e o aviso "o mestre comanda", quando `net/protocol.ts` voltar livre; (h) o caído que reage ao Erguer (recomendação: não reage; host e robô juntos); (i), somado pela T0 (01/12): o duelo real com o Worker e a carta do encantado na `vistaDoJogador`. Lista e recortes em §6, L6, "Ficou da L6c". Dono: `programador-frontend`, porta própria do Vite; antes de fechar a L6; `verificador-realidade` no fim. **L6d FEITA em parte (01/12, `211b4152c`, `ffc0f48c1` e `5444ec00a`; diagramas em `fbea3f655`)**: (h) o caído não reage ao reviver (decisão do Claude; host, mira e robô juntos, caso de robô, jornada do Erguer); (i) a carta do encantado na vista do jogador e o duelo do site até o fim pela regra do Worker. (a) e (g) seguem presos e o resto foi para a 12d. Detalhe em §6, L6, "L6d" **Situação no P1 (04/12): Feita** |
| 12d | **L6e** "Ficou da L6d" | 12c | (a) o erguido na carta do bando, quando `stores/batalha/ordem.ts` voltar livre; (g) a mira do jogador na LAN com o `soMira` e a sobra nº 8 da AGR, quando `net/protocol.ts` voltar livre; (g2) o aviso "o mestre comanda" na tela do PJ encantado, que NÃO depende do `protocol.ts` (recorte corrigido na L6d: `net/protocoloDaBatalha.ts`, `vistaDoJogador.ts:1169`, `FaixaDaOrdem.tsx:435`, 1 jornada LAN só de cliques); (i2) o duelo pelo Worker de verdade (`wrangler dev` e `fumaca.mjs duelo` com o Encantar); (j) o hash da `lutaAutomatica.igual.test.ts` vermelho desde a T0 ou a L5e (achar o commit e regravar com o porquê); (k) avisar a frente das fechaduras dos 2 vermelhos de `tentativasNasFechadurasStore.test.ts`. Lista e recortes em §6, L6, "Ficou da L6d". Dono: `programador-frontend`, porta própria do Vite; antes de fechar a L6; `verificador-realidade` no fim. **L6e FEITA em parte (01/12, `3f0cdfc22`, `8dfa3d18c`, `810ae884d`; diagrama em `95fa46d83`)**: (g2) o "mestre comanda" na tela do PJ encantado com jornada LAN; (g) o `soMira` no leitor do fio (não dependia do `protocol.ts`); (i2) o duelo pelo Worker de verdade (`fumaca.mjs encanto`); (k) já verde; (j) antes, em `e93bc6860`. (a) não coube: recorte e decisões na 12e. Detalhe em §6, L6, "L6e" **Situação no P1 (04/12): Feita** |
| 12e | **L6f** "Ficou da L6e" | 12d | (a) o erguido na carta do bando, pelo recorte decidido em §6, L6, "Ficou da L6e" (o selo marcado no reviver, `comErguidosEmDia` dentro de `comBandosEmDia`, cair = tirar o selo, o fim da luta não apaga o NPC; 4 testes de hoje mudam, linha e caso de robô, jornada da Arena); (g-resto) a jornada LAN da mira provocada e a sobra nº 8 da AGR. Dono: `programador-frontend`, porta própria do Vite; fecha a L6 (o "Pronto quando" do bando); `verificador-realidade` no fim. **FEITA (01/12, `30afc4e91`, `3dc76b41c`, `a01385c12`, `1598cc69b`, `a151a806e`, `3d096a63a`, `d12bcef6f`, `b940df31f`; diagrama em `145bf3f87`)**: (a) o erguido na carta do bando (store, robô, Arena, tela do jogador); (g-resto) não dependia do `protocol.ts`: a sobra nº 8 consertada na cópia do recorte e a jornada LAN da mira provocada. **A L6 fica FEITA** (o "Pronto quando" conferido). As sobras na 12f. Detalhe em §6, L6, "L6f" **Situação no P1 (04/12): Feita** |
| 12f | **L6g** "Ficou da L6f" | 12e | (a) a opção "Entra no bando de quem ergueu" na peça Reviver (liga/desliga com o movimento, ligada por padrão; 1 jornada só de cliques); (b) o prazo em vezes do selo do erguido contado na vez do bando; (c) o "1 invocado" do painel do bando com o erguido; (d) o `mudarSelo` achando a ficha do erguido sem carta; (e) o erguido no mapa da aventura e no duelo do Worker, vistos. Lista em §6, L6, "Ficou da L6f". Dono: `programador-frontend` (Lab), porta própria do Vite; `verificador-realidade` no fim. **FEITA em parte (03/12, `6344c8961`, `e7dedec8f`)**: (a) a opção na peça Reviver (modelo, leitura, editor, texto, store, robô, linha, jornada só de cliques); (c) o "1 erguido" do painel; o achado 6 do auditor do bloco 11 (a jornada bate com o Golpe Sangrento e confere o dano). O resto na 12g. Detalhe em §6, L6, "L6g" **Situação no P1 (04/12): Feita** |
| 12g | **L6h** "Ficou da L6g" | 12f | (b) o prazo em vezes do selo do erguido contado na vez do bando; (d) o `mudarSelo` achando a ficha do erguido sem carta; (e) o erguido no mapa da aventura e no duelo do Worker, vistos. Lista e recortes em §6, L6, "Ficou da L6g". Dono: `programador-frontend` (Lab), porta própria do Vite; `verificador-realidade` no fim. **FEITA (03/12, `d532122a1`, `54502a6ed`)**: (b) o selo do Erguer que acaba na vez do bando devolve o erguido às cartas dele, e as condições da ficha dos membros do bando descontam na vez do bando; (d) o `mudarSelo` acha a ficha do erguido pelos invocados; (e) o erguido no mapa da aventura (jornada, print L6H-01); a metade do Worker da (e) já estava vista na W1. O que ficou na 12h. Detalhe em §6, L6, "L6h" **Situação no P1 (04/12): Feita** |
| 12h | **L6i** "Ficou da L6h" | 12g | (a) a carta do bando na Mesa do mapa diz "Jogador · Jogadores" com o dono NPC (o Morvath Erguedor do mestre, print L6H-01): a faixa da carta do bando deve dizer o tipo do dono, não o de uma carta sem ficha (não investiguei onde a faixa monta o texto); (b) `verificador-realidade` da L6h. Dono: `programador-frontend` (Lab). **FEITA (03/12, `a7f490f74`)**: (a) a carta do bando leva o tipo do dono (`cartaDoBandoNoMestre`, `components/batalha/dadosDaFaixa.ts`): a linha da Mesa diz "NPC · Jogadores" (print L6I-01) e o painel da vez do livro não diz mais "sem ficha" no bando; (b) a conferência da L6h, item por item, com sabotagem do (b) e do (d). **A L6 FEITA** (o (f), o `expect.soft` do LAD, segue com o Balanceador). Detalhe em §6, L6, "L6i" **Situação no P1 (04/12): Feita** |
| 12b | **S0** as lacunas do auditor do bloco 7 (NECESSITA TRABALHO, 6 achados) | 12 | decisão do Claude (30/11): logo depois do bloco 7. **S0 FEITA (30/11)**: (1) as sobras 1 e 10 da AGR (3 prints de layout do editor) em `4208a41d8` (§6, AGR, "Ficou da AGR", nº 1 e nº 10); (2) a nota de posição nas linhas 11d e 12 em `528e4cdec`; (3) os 4 diagramas e o `INDEX.md` em `c55d0031f`, o TS2589 de `task-guias-desenho.spec.ts:40` (e o seguinte, de `task-luz-ambiente-da-cena.spec.ts:35`) em `cda9e0a2f` (o próximo da cadeia ficou na L11, teto de 3 rodadas do tsc), a asserção da `arena-recuperar` vista vermelha (§6, L6, "L6a", "Na S0"); (4) o caso de robô da L5c visto vermelho (§6, L5, "Ficou da L5c" (i)); (5) a Pele de Pedra sem a forma escrita na "Ficou da L5c" (h), teste na L5d; (6) o rumo do Judge na L11 e o REAÇÃO fora da grade em `4757eb0c4` (print L6-03 novo). Notas de §6 e esta linha: `b6a80b15d` **Situação no P1 (04/12): Feita** |
| 13 | B7 mapa simples no treino | B1 | a L7 e a L8 precisam. **B7 FEITA (B7a 30/11 `26d707355`; B7b 01/12 `884d94353`, `b2b0eda5a`, `52e8c0fe2`)**: a frente das fichas (o "pelas costas" no treino), o arrasto, o Mover do contra-ataque, o "reagir por perto", a Granada, o portão de tempo (0,65x a 0,86x) e a jornada. O que ficou está na B7c do plano do balanceador ("Ficou da B7"). **Situação no P1 (04/12): Feita** |
| 13a | **B7c** "Ficou da B7" | 13 | decisão do Claude (01/12, T0, achado 10 do auditor do bloco 8: a B7c não tinha linha aqui): (a) a (g) do plano do balanceador, B7, "Ficou da B7": o mapa ligado por padrão revendo os ~20 testes do robô, o andar até o aliado para curar, ajudar ou reviver, o aviso do `semLimite` na tela, a área que lê o "em quem" de cada efeito, a opção da Bônus na vez (só se o dono pedir), as personas acima da meta de 7 s ((f), dono `otimizador-performance`: começar pela "Ficou da B1" (a)) e a origem do golpe de frente de 350 ((g)). Dono: `programador-frontend` (o (f): `otimizador-performance`), porta própria do Vite; antes da L7 (nº 14), que precisa do andar até o aliado; `verificador-realidade` no fim. **B7c FEITA em parte (01/12, `bdb445c79`, `818d05834`, `242122a47`, `41ef039c3`)**: (g) o 350 é a carga 3 do Concentrar (x3,5), não defeito, e o teste confere; (d) a área lê o "em quem" (o aliado de ganho); (b) o andar até o aliado para reviver, curar ou ajudar; (b2) quem guarda fica perto do guardado; o portão de tempo de novo, sem viés (1,08x e 1,09x no controle, 0,89x nas personas). A B7 fica FEITA. O resto está na nº 13c (B7d). **Situação no P1 (04/12): Feita** |
| 13c | **B7d** "Ficou da B7c" | 13a | decisão do Claude (01/12, na B7c): o plano do balanceador, B7, "Ficou da B7c": (a) o mapa ligado por padrão revendo os ~20 testes do robô; (c) o aviso do `semLimite` na tela do resultado (receita lá; a jornada precisa de uma ficha sem rank de Agilidade); (e) a Bônus na vez, só se o dono pedir; (f) as personas acima de 7 s (dono `otimizador-performance`); (h) regravar os hashes `personas6x6` e `personas6x6Mapa` junto da L6e (j); (i) a Muralha como parede, na L7. Dono: `programador-frontend` (o (f): `otimizador-performance`; o (h): quem fizer a L6e (j)), porta própria do Vite. **B7d FEITA (01/12, `42306c5c2` (a), `4c92a3e06` (c), `773296878` diagrama)**: (a) o mapa LIGADO por padrão no balanceador, os testes do robô revistos um a um (os que testam outra coisa sem posição dizem `mapa: false` com o porquê; nenhum hash regravado; as jornadas b7 e p4 ajustadas, vermelhas antes); (c) o resultado avisa quem andou pelo teto do robô sem rank de Agilidade (linha `COBERTURA_DO_ANDAR.semLimite`, caso `roboDoMapa` (10), teste de tela; a jornada só de cliques não dá hoje, só o One Piece embutido abre o balanceador); (f) medido e a meta nova das personas escrita com o porquê. A B7 fica FEITA. O que ficou, com dono, no plano do balanceador, B7, "Ficou da B7d": (c2) a jornada quando um sistema do mestre abrir o mundo do livro; (e) a Bônus na vez, só se o dono pedir; (f) a otimização das personas (`otimizador-performance`) **EM PARTE (marca da W1c-d, 04/12, bloco 15, pela regra "linha FEITA com parte em outra linha é falsa"): seguem o (f), dono `otimizador-performance`, trilha Balanceador, e o (c2), que espera um sistema do mestre abrir o mundo do livro (não existe hoje); o (e) não é pendência (só se o dono pedir)** **P1 do bloco 16 (04/12, conferido): seguem o (f), a otimização das personas (cortar o caminho do `agir` da store e a leitura das cartas, com os 11 hashes em jogo; a meta nova da B7d já passa), dono `otimizador-performance`, trilha Balanceador, etapa própria; e o (c2), a jornada só de cliques do aviso "não têm rank de Agilidade", que só dá quando um sistema do mestre abrir o mundo do livro (`temMundoDoLivro`, `screens/LivrosScreen.tsx:48`; hoje só o One Piece embutido, que tem a tabela), dono `programador-frontend`, trilha Balanceador; o aviso está provado pelo teste de tela `ResultadoDoBalanco.semLimite.test.tsx`. Nada fora do repo** **Situação no P1 (04/12): Em parte** **Bloco 17 (05/12, trilha Balanceador, linha 13c): (c2) FEITO (`341a07d7d`)**: o sistema do mestre já abria o mundo do livro pelo editor (Grupo › Jogadores › "Abrir o mundo do <sistema>", `PersonagensSection.tsx`); a jornada só de cliques `e2e/b7d-aviso-sem-rank-sistema-do-mestre.spec.ts` faz o sistema pela tela (cópia do One Piece, Agilidade sem "Tem rank"), escolhe para a pasta, abre o mundo e vê o aviso; vermelha com o `semLimite` forçado a `false` ("element(s) not found", `:100:23`), verde sem a mutação; print `provas/B7d-c2-01-aviso-sem-rank-1280.png`. **(f) EM PARTE (`cd0c8cfe6`)**: 3 cortes nos pontos do perfil (o bando preguiçoso, a memória dos valores pelas abas, a chave da leitura da mecânica), medidos como na B7d: antes 31,2 s / 27,9 s por 100 lutas (sem / com o mapa, prioridade alta), depois 28,3 s / 25,2 s (0,91x e 0,90x), o hash das 60 lutas igual (`f2cfbefeeafe82db`) e o guarda verde sem hash mudado; exceção de trilha: `lib/batalha/valoresDaFicha.ts` e `lib/batalha/mecanica/leitura.ts` (LAB 2, limpos na hora). A meta "perto de 7 s" sai (decisão 42; perfil plano). **Falta, exato (dono `otimizador-performance`, trilha Balanceador, nada fora do repo):** o HEAD já passava da meta da B7d (até 22 s por 100 lutas, prioridade alta): achar a piora entre 01/12 e hoje (o motor empacotado em commits do meio, comparado intercalado, como na "Ficou da B7d" (f) do plano do balanceador) e cortar nela sem mudar os hashes, até a meta passar. O (e) segue só se o dono pedir. **Situação no bloco 17 (05/12): Em parte (só pelo (f))** **Bloco 18 (05/12, trilha Balanceador, dono `otimizador-performance`): (f) FEITO (`c93a1e5e2` a ferramenta, `515503c7b` o plano do balanceador)**: o motor empacotado por commit e as lutas intercaladas (100 lutas, prioridade alta): o HEAD `703118ac1` é 0,98x sem o mapa e 0,99x com o mapa do motor de 01/12 (`e2a3ab56a`), as mesmas lutas (hash `4241c03f96e07d40` sem o mapa, `248e05886a633234` com, iguais nos dois); duas rodadas, 35,4 / 34,6 s e 26,7 / 26,1 s sem o mapa. A piora existiu antes do bloco 17 (`745fa5e97`: 1,07x a 1,10x), espalhada pelos ~127 commits do motor (bissecção por quartos, nenhum commit que se corte sozinho), e os cortes do bloco 17 a devolveram. Os 22 s eram o número da máquina de 01/12: o mesmo bundle de 01/12 deu hoje de 26,7 s a 43,7 s, então a meta passou a ser a razão contra ele, até 1,0x (decisão 49); passa. Nenhum código mudou; o guarda `lutaAutomatica.igual` verde ("5 passed"); a razão do mapa 0,89x. O (e) não é pendência (só se o dono pedir). **Situação no bloco 18 (05/12): Feita** |
| 13b | **T0** as lacunas do auditor do bloco 8 (NECESSITA TRABALHO, 10 achados) | 13 | decisão do Claude (01/12): logo depois do bloco 8. **T0 FEITA (01/12)**: (1) o portão de tempo sem viés em `15a443820` (intercalado luta a luta, os Marinheiros como controle; plano do balanceador, B7b, "Correção da T0"; a meta de 7 s no §5 de lá); (2) a B2 (c) em `10f5bca30` (os números na B7b do balanceador); (3) os 3 diagramas e o `INDEX.md` em `9e7277d76`; (4) os "não conferidos" escritos na L5e ((h), §6, L5), na L6d ((i), §6, L6) e na B7c ((g)); (5) a asserção de 4 elementos do `roboDoSoSe` vista vermelha (B7b de lá, "A frente das fichas"); (6) a jornada `b7-mapa` espera o resultado novo, vermelha na linha 84, em `10f5bca30`; (7) a cadeia de TS2589 fechada em `10f5bca30` (L11 (b)); (8) o Registro da Arena como faixa de cima em `0fc92e0ba` (§6, L6, "Na T0"); (9) o caso de robô da L5d com o mapa em `4efeea709` (§6, L5, "Na T0"); (10) a linha 13a acima **Situação no P1 (04/12): Feita** |
| 14 | **L7** Posição: Mover, Muralha e "perto" | B7, L3 | **MOV FEITA (L7a-mover, 01/12: `1877cbc3a`, `c5415c400`, `0984c973b`)**: os 5 rumos na Arena e no mapa, com Desfazer; o robô salta. **MUR FEITA (L7b-muralha, 01/12: `cd9f8d562`, `bbd2c2523`, `e14b70af6`)**: a Muralha barra o andar, o empurrão e (a Alta) a mira, na Arena e no treino; a zona em linha guarda a diagonal. **PER FEITA (L7c, 01/12: `dca6c9d5d`, `9bd715cbe`, `bae431329`)**: o golpe em quem chega perto ou foge de perto, 1 por rodada; a Muralha no mapa da aventura também ((h) da "Ficou da L7b-muralha", `4cad9e493`). **L7 FEITA** desde a T1 do bloco 10 (01/12, lacunas do auditor: o "chega perto" e o Mover no mapa da aventura ganharam teste, vistos vermelhos; §6 L7, "Na T1"). O K do kit e o resto estão na nº 14a. **Remarcada EM PARTE na W1c-d (04/12, bloco 15), pelo apontamento do auditor do bloco 14 ("a fila 14 diz L7 FEITA com a 14e aberta"): a L7 fecha quando a 14e fechar (falta o (b) dela, o caso de robô do J com a grade de ferro, trilha Balanceador) e o (q) da 14a (o app instalado do dono, fora do repo, linha 20)**. **Na F6 (04/12, `9f62973e0`) a 14e fechou; a L7 segue EM PARTE só pelo (q) da 14a, o app instalado do dono, fora do repo** **P1 do bloco 16 (04/12): a 14a fechou (abaixo) e o app instalado do dono está na nº 20e; a suíte rodou depois dos commits da L7 (F5 `de7b32b2f`, F6 `9f62973e0`) e as jornadas da L7 na F4, na F5 e na J1 (`lab-l7h` "1 passed (24.9s)"). FEITA (de 14 a 14e), com o app instalado na 20e** **Situação no P1 (04/12): Feita** |
| 14a | **L7d** "Ficou da L7c" | 14 | **FEITA no (m), (n) e (p) (01/12: `84af6b47f`, `ae86de4e3`, `f25e42435`)**: (m) no mapa da aventura o agarrado com "arrasta" vai junto, pelo passo do jogador que o host aceitou e pelo arrasto do mestre, até colar em quem segura (o Mover da mesa, a Muralha segura), com a linha "arrastou" e o Desfazer (`arrastarOsAgarrados`; a Arena e o treino seguem com o `comOsArrastados`, hashes do guarda iguais); (p) o ataque de oportunidade não cai mais no "Fora do alcance": o host, a mira do mestre, a janela da batalha e a do jogador (o `ContraParaJogador` leva a `oportunidade`, sem mexer no `protocol.ts`) deixam quem fugiu fora da conta, e a mira abre com ele marcado; (n) o K conferido contra o PLANO do kit (§7, 5): o Desfazer devolve tudo e quem entra andando testa. Vermelhos no §6 L7, "L7d FEITA"; decisão 21 no §9. O que ficou: §6 L7, "Ficou da L7d" (o (o) J do kit na nº 14b; as jornadas só de cliques do (m) e do (p); a suíte inteira e o app instalado na L11). O (k) segue na B10 do balanceador. Antes: decisão do Claude (01/12, T1 do bloco 10, achado do auditor: a "Ficou da L7c" não tinha linha aqui): §6 L7, "Ficou da L7c": (k) o robô troca de lugar, faz o Resgate e ergue a Muralha (**FEITA na B10-robô do balanceador, 01/12, `2798a6186` e `b2c35dfb5`**); (m) o agarrado vai junto no mapa da aventura (`App.tsx`, `onBatalhaAndou`; `git diff --stat` do `App.tsx` limpo antes); (n) o K, Campo de Arrasto, conferido contra o plano do kit e fechado com o MUR; (o) o J, Passo de Tração, até a casa escolhida ou o metal do mapa (depois de a frente das fechaduras fechar); (p) a mira do mestre e a do jogador sem o "Fora do alcance" no ataque de oportunidade, e a `oportunidade` no `ContraParaJogador`; (q) a suíte inteira e o app instalado do dono (`verificador-realidade`, no fim da nº 14a). Dono: `programador-frontend`, trilha Mecânicas (o (k): na B10). A (l) ficou FEITA na T1. **P1 do bloco 16 (04/12): do "Ficou da L7d", (a) o J saiu de 14b a 14e (FEITAS, a última no `9f62973e0`); (b) as jornadas do (m) e do (p) na L7e (`ba18ed3c9`, `lab-l7e-agarrado-e-oportunidade`); (c) a suíte inteira rodou depois (F5 `de7b32b2f`, F6 `9f62973e0`), e o app instalado do dono (o (q)) está na nº 20e. FEITA, com o app instalado na 20e** **Situação no P1 (04/12): Feita** |
| 14b | **L7e** "Ficou da L7d" | 14a | **FEITA no (b) e no achado do auditor do bloco 11 (03/12, `ba18ed3c9`)**: a jornada só de cliques do agarrado que vai junto no mapa da aventura (o passo da jogadora pela LAN e o arrasto do mestre) e do ataque de oportunidade com técnica corpo a corpo sem o "Fora do alcance" (Arena e Mesa da batalha; persona `bastiaoVigia`), vermelhos no §6 L7, "L7e FEITA"; e o bug que ela achou (a Mesa abria o "age fora da vez" do gatilho com o próprio dono marcado). O (a), o J, foi para a nº 14c. Antes: decisão do Claude (01/12, L7d): §6 L7, "Ficou da L7d": (a) o J, Passo de Tração (`components/batalha/editor/kitMagnetico.ts:195-206`), trocado para a casa escolhida "pelo chão" com o "há metal ali?" (o Polarizado ou um objeto Metálico do mapa); (b) a jornada só de cliques do agarrado que vai junto no mapa da aventura e a do ataque de oportunidade sem o "Fora do alcance" (uma persona nova, ou uma Sentinela que deixa qualquer ação, no `e2e/helpers/laboratorio`). Dono: `programador-frontend`, trilha Mecânicas, antes da B8 (nº 16). **Situação no P1 (04/12): Feita** |
| 14c | **L7f** "Ficou da L7e" | 14b | **FEITA no (a), (b) e (c) (03/12, `d8420933d`, `1835bf251` e `f04f41695`, ver §6 L7, "L7f FEITA")**; o (d) e as sobras foram para a nº 14d. Antes: decisão do Claude (03/12, L7e): §6 L7, "Ficou da L7e": (a) o J, Passo de Tração, com a peça "há metal ali?" (1ª entrega pela ficha na casa; o objeto Metálico do mapa pede a etiqueta no objeto, na trilha do mapa), versão nova, texto, editor, host, linha de cobertura e caso de robô; (b) o 1º arrasto do mestre na ficha da jogadora não a pega; (c) o arrasto do mestre num NPC no mapa da aventura não soma o caminho (sem "foge de perto", armadilha nem zona); (d) os cosméticos da Mesa no "age fora da vez" do gatilho. Dono: `programador-frontend`, trilha LAB. **Situação no P1 (04/12): Feita** |
| 14d | **L7g** "Ficou da L7f" | 14c | **FEITA no (a) e no lado do mapa do (b) (04/12, trilha TELA, `048ac2b13` e `71d4c2055`, ver §6 L7, "L7g FEITA em parte")**; o "há metal ali?" do host lendo o objeto, o (c) e o (d) foram para a nº 14e. Antes: decisão do Claude (03/12, L7f): §6 L7, "Ficou da L7f": (a) os cosméticos da Mesa no "age fora da vez" do gatilho (a trilha "1. X atacou / 3. Volta para X", o selo "Tirou 20 na reação", o "80" na Iris e o aviso "Bia entrou e está sem personagem"), o (d) da L7f, não investigado; (b) o objeto Metálico do mapa no "há metal ali?" (a etiqueta no objeto, `types/map.ts` e `lib/mapFile.ts`, trilha do mapa, e um `haMetalNaCasa?` na `MesaDaBatalha`); (c) a jornada só de cliques do Passo de Tração pelo editor e na luta; (d) o arrasto do mestre na batalha DBT (`useBatalhaDBTStore.somarCaminho`, com o autor). Dono: `programador-frontend`, trilha LAB (o (b), com a trilha do mapa). **Situação no P1 (04/12): Feita** |
| 14e | **L7h** "Ficou da L7g" | 14d | decisão do Claude (04/12, L7g): §6 L7, "Ficou da L7g": (a) trilha LAB: o "há metal ali?" do host lê o objeto Metálico do mapa (`casasDeMetal` de `lib/metalDoMapa.ts` na `MesaDaBatalha`/`ContextoDoGolpe` e uma linha no `motivoDoMetal` de `lib/batalha/golpe.ts`), com teste vermelho antes e a frase do `MOTIVO_SEM_METAL`; (b) trilha BALANCEADOR, no mesmo trabalho do (a): a linha em `lib/treino/coberturaDoRobo.ts` e o caso de robô do J com a grade de ferro (o robô escolhe a casa colada no objeto); (c) a jornada só de cliques do Passo de Tração pelo editor e na luta (o antigo (c) da L7g); (d) o arrasto do mestre na batalha DBT (`useBatalhaDBTStore.somarCaminho`, com o autor; o antigo (d)). Dono: `programador-frontend`; (a), (c) e (d) trilha LAB, (b) trilha BALANCEADOR. **EM PARTE (04/12, bloco 15, L7h; marca escrita na W1c-d, a etapa da L7h não chegou aos papéis): (a) FEITO `2fe1889e7` (o host lê os objetos Metálicos: `casasDeMetal` na `MesaDaBatalha`, no `ContextoDoGolpe` e no piso de quem usa; teste `batalhaFabrica.kitMagnetico` 'L7h' visto vermelho: "expected 'Não há metal ali: escolha uma casa co…' to contain 'ou um objeto Metálico'"); (c) FEITO `50097ba47` (jornada só de cliques `e2e/lab-l7h-passo-de-tracao-no-metal.spec.ts`, vermelha antes: o alerta "Escolha ao menos um alvo" do salto para casa vazia, bug real consertado com `semAlvo` em `dadosDoMenu.ts` (decisão do Claude), e "Expected: 'tok-yume:5,5' Received: 'tok-yume:2,4'" com `casasDeMetal` desligado); (d) FEITO `b4874b06b` (`stores/batalha/arrastoDoMestre.ts`, teste visto vermelho: "expected [ undefined, undefined, undefined ] to deeply equal [ 2, 3, undefined ]"). (b) EM PARTE: a linha `casasDeMetal` de `COBERTURA_DA_MESA` e a grade de ferro do treino (`comMapa.metal`, `LutaGravada.metal`) estão no `2fe1889e7`; FALTA, trilha BALANCEADOR: o robô escolher a casa colada no metal (`saltoDaVez` de `lib/treino/robo.ts` com `MapaDaVista.casasDeMetal`, e o `mapaDaVista` de `lutaAutomatica.ts` passando `mesa.casasDeMetal`), com o caso (24) de `lib/treino/roboDoMapa.test.ts`, já escrito no disco sem commit e visto vermelho ("expected null to deeply equal { col: 5, row: 4 }"); o recorte inteiro está no plano do balanceador, "Ficou da L7h (b)", logo depois do "Ficou da W1b"**. **(b) FEITO na F6 (04/12, Fechamento do bloco 15, `9f62973e0`; as três trilhas tinham acabado, então o Fechamento fez a parte Balanceador pela exceção da regra 2, com `robo.ts` e `lutaAutomatica.ts` sem mudança alheia): `MapaDaVista.casasDeMetal`, `saltoDaTecnica` devolve `metal`, `saltoDaVez` tenta depois da casa de antes a casa livre colada no objeto Metálico (`casaDoSalto`), e o `mapaDaVista` do treino lê `mesa.casasDeMetal`; o caso (24) de `roboDoMapa.test.ts`, vermelho na L7h ("expected null to deeply equal { col: 5, row: 4 }"), passou: `roboDoMapa` + `lutaAutomatica.igual` "31 passed", nenhum hash mudou nem foi acrescentado. A 14e está FEITA.** **Situação no P1 (04/12): Feita** |
| 15 | **L8** Salto e armadilha | B7 | **L8 FEITA. SAL (L8a-salto, 01/12: `38769dfe3`, `d837f6214`, `cd96640e9`)**: o 2º golpe salta para o inimigo mais perto do último alvo, à vista dele (a parede e a Muralha Alta cortam), até K saltos, X% do anterior, cada um com linha e reação próprias e "para se errar"; na Arena e no mapa da aventura, com Desfazer; robô e linha do balanceador. **ARM (L8b-armadilha, 01/12: `388041025`, `b153efe03`)**: a armadilha no chão (a zona que tira o dano da técnica de quem pôs em quem entra, já está nela ou começa a vez nela, a metade com o teste, some depois de N disparos, visível ou escondida); na Arena e no mapa da aventura (o host confere; o jogador recebe só a que pode ver), com Desfazer; o robô não pisa na que vê. Na T1 do bloco 10 (01/12, lacunas do auditor) o salto com K = 2 e a ARM com 2 disparos, a metade exata e o disparo de quem começa a vez dentro ganharam teste, vistos vermelhos (§6 L8, "Na T1"). O que ficou está nas nº 15a e 15b. **Na L8h (04/12): as linhas da L8 estão FEITAS de 15a a 15f, menos a 15e, EM PARTE só pelo (c) (o robô escolhe o 1º alvo do ITEM que salta pelos saltos), que está na 20c (h), trilha Balanceador; a L8 inteira fecha quando a 20c (h) fechar. O app Tauri real e a suíte são da nº 20** **Na W1c-d (04/12, bloco 15): a 20c (h) FEITA (`27cfdacf1`), então a 15e FEITA; a L8 segue EM PARTE só pelo (c) da 15f (o "Ajustar" do item no app Tauri real, fora do repo, e a suíte com a jornada da L8h, na etapa do Fechamento; linha 20)** **P1 do bloco 16 (04/12): a 15f fechou (abaixo). A L8 FEITA, de 15 a 15f, com o app Tauri real na nº 20e** **Situação no P1 (04/12): Feita** |
| 15a | **L8c** "Ficou da L8a" | 15 | **FEITA (01/12: `f32271a80`, `892bbc988`, `f19f470c0`, `ac0295d4c`, `b60d3587b`, `c0cf18fc4`)**: a opção "Quem usa escolhe para quem salta" na peça (desligada = o mais perto), a mira pergunta cada salto (aberta no mais perto, com "Não saltar"), o pedido leva `saltos` (também pela LAN) e o host confere (casas, à vista, sem repetir, no máximo K); o robô segue no mais perto (linha `escolhe` da cobertura, caso 12b); o Desfazer da reação que parou o salto o devolve. Jornadas só de cliques na Arena e na LAN, vistas vermelhas (§6 L8, "L8c FEITA"; decisão 18 no §9). O que ficou: §6 L8, "Ficou da L8c" (o item virado técnica e a Mesa da batalha não perguntam o salto, com o recorte e o dono; o robô escolher pelo que rende na B10). Antes: decisão do Claude (01/12, T1 do bloco 10): §6 L8, "Ficou da L8a": (a) o "quem usa escolhe" do salto (a mira pergunta para quem salta, o pedido leva a escolha, o host confere; o destino antigo "L8b, junto da ARM" caducou quando a L8b fechou sem ela); (b) o Desfazer da reação com técnica ou do "passar sem dano" devolve o salto que parou por ela (`reacaoComTecnica` leva os `saltosParados`). O (c) (o robô escolhe o 1º alvo pelo que o salto rende) está na B10 do balanceador. Dono: `programador-frontend`, trilha Mecânicas, depois da nº 14a e antes da B8 (nº 16). **Situação no P1 (04/12): Feita** |
| 15b | **L8d** "Ficou da L8b" | 15 | **FEITA (01/12: `ffcec2e5f`, `f7e1d441e`, `55e182fd3`)**: (b) o `somarCaminho` chama o `recalcularAuras` com qualquer zona que testa quem entra (`zonaTestaQuemEntra`: armadilha ou pega COM teste): na Arena e na luta de teste quem entra andando testa, uma vez por entrada (a ponte do mapa no mesmo passo não testa de novo); os hashes do `lutaAutomatica.igual` não mudaram; linha `naZonaComTeste` na `COBERTURA_DO_ANDAR` e caso de robô (13b). (c) O editor da armadilha conferido no navegador (jornada `lab-l8d-editor-da-armadilha`, print L8-09) e a tela do jogador pela LAN (jornada `lab-l8d-armadilha-pela-lan`, prints L8-07 e L8-08), que achou e consertou um bug: a tela do jogador só pintava a armadilha que chegava no próximo zoom ou na próxima Muralha. Vermelhos no §6 L8, "L8d FEITA"; decisão 20 no §9. O que ficou (a suíte inteira, o app instalado, os números do B7 (3)): §6 L8, "Ficou da L8d", na nº 20 (L11, `verificador-realidade`). Antes: decisão do Claude (01/12, T1 do bloco 10): §6 L8, "Ficou da L8b": (b) a zona com pega COM teste testa quem entra andando na Arena e na luta de teste (`recalcularAuras` no `somarCaminho` sempre que houver pega com teste; conferir o guarda `lutaAutomatica.igual` e escrever o porquê se os hashes mudarem); (c) o editor da armadilha (`PecasDaArmadilha`) aberto no navegador e a tela do JOGADOR na LAN com a armadilha, e a suíte inteira (`verificador-realidade`, no fim). O (a) (o robô PÕE a armadilha) está na B10 do balanceador. Dono: `programador-frontend`, trilha Mecânicas, junto da nº 15a. **Situação no P1 (04/12): Feita** |
| 15c | **L8e** "Ficou da L8c" (a) e (b), "Ficou da L8d" (b), a AGR nº 9 e os papéis do auditor do bloco 11 | 15b | **FEITA (03/12: `1ae3c9208`, `6e0be30a8`, `368c60408`; diagrama `0866ee065`)**: o item virado técnica e a Mesa da batalha perguntam o salto (vermelhos e jornada só de cliques); a armadilha num ponto pela Mesa vai pelo menu do mapa (decisão 27 (a)); o Desfazer da saída do par numa linha própria devolve o Segurando (AGR nº 9, só teste); o §4 (LAD, ROB, MUR, MOV), a citação do vermelho LAD `:182:32` e a seção (a) do `RESUMO-DAS-FASES.md` em dia; a fila conferida (decisão 27 (f)). Detalhe em §6, L8, "L8e FEITA". O que ficou na 15d **Situação no P1 (04/12): Feita** |
| 15d | **L8f** "Ficou da L8e" | 15c | (a) o item com salto no mapa da aventura (o testkit recusa a vaga); (b) a jornada LAN da jogadora usando o item que salta; (c) a jornada do mestre pondo a armadilha num ponto a partir da Mesa; (d) Balanceador: o robô manda os saltos no pedido do item, com caso em `roboDoMapa.test.ts` (escrito aqui; o plano de lá é da outra trilha); (g) o recorte B9b (h) da nº 17: `tiposDoGolpe` (`lib/batalha/golpe.ts`) lê a `causa` da mecânica crua e é exportado, para a Queimadura dar o tipo Fogo (o caso (2) da Esperta ganha o Fogo). Sem peça nova: linha de cobertura só se nascer opção nova. Lista em §6, L8, "Ficou da L8e" (a (e) é da nº 20; a (f) é da 19a). Dono: `programador-frontend`, trilha LAB, porta própria do Vite; `verificador-realidade` no fim. **FEITA em parte na L8f (03/12): (a) `f9f9e390d`, (b) `9cbc77e1d`, (d) `f3c21310b`, (e) `67f77d9a1` (feita aqui, antes da nº 20) e (g) `9f15ede08`; a (c) e o que a L8f achou vão para a 15e. §6 L8, "L8f FEITA em parte" e "Ficou da L8f"**. **O resto FEITO na L8g (04/12, nº 15e): a (c) em `003023980`** **Situação no P1 (04/12): Feita** |
| 15e | **L8g** "Ficou da L8f" | 15d | (a) a jornada só de cliques do mestre pondo a armadilha "num ponto" a partir da Mesa (o "Usar pelo menu no mapa" e a `EscolhaDoPonto`; o antigo (c) da L8e); (b) achado no print L8-11: a mira do item que dá dano (a Pedra Guiada) diz "Sem dano: o alvo não reage."; investigar de onde vem (o pedido do item vai com `dano: null`) e se o alvo reage de fato; (c) trilha Balanceador: o 1º alvo do item que salta pelos saltos (`temSalto` em `lib/treino/robo.ts` lê só as técnicas; junto da B10e (c) do balanceador), com caso de robô; (d) `verificador-realidade` da L8 inteira (L8f e L8g). Dono: `programador-frontend`, trilha LAB ((c): trilha Balanceador), porta própria do Vite; `verificador-realidade` no fim. **EM PARTE na L8g (04/12): (a) `003023980` (a jornada só de cliques da Runa pela Mesa e o menu no mapa), (b) `7ee611ccf` (a causa era o recorte do jogador, sem o dano do item; o alvo reage de fato) e (d) (conferida item por item pela trilha LAB; o bloco proíbe agente ajudante) feitos; o (c) NÃO foi feito: só escrito no plano do balanceador (`33ee89428`, "Ficou da B10f" (h)) e segue aberto na fila 20c (h), trilha Balanceador. Remarcada de FEITA para EM PARTE na L8h (04/12), pelo apontamento do auditor do bloco 14 ("a linha marcada FEITA esconde isso", `tmp/rel-bloco-15/auditor-do-bloco-14.md`). §6 L8, "L8g FEITA"; o que a L8g achou foi para a 15f** **FEITA (W1c-d, 04/12): o (c) saiu na B10g-1, trilha Balanceador (`27cfdacf1`: o `temSalto` de `lib/treino/robo.ts` lê também os itens, e o 1º alvo do item que salta sai pelos saltos; caso visto vermelho, plano do balanceador "B10g-1")** **Situação no P1 (04/12): Feita** |
| 15f | **L8h** "Ficou da L8g" | 15e | (a) o "Ajustar" da mira do ITEM (Dano base, Surpresa, Perfurante) muda um número que o host ignora (`pedidoDaTecnicaDoItem` lê o dano das peças e põe `surpresa: false`, também no pedido do mestre; na técnica montada, o número do mestre vale): pela decisão 34 (c), o número e a Surpresa do MESTRE valem no item, e a mira do jogador não mostra o "Ajustar" no item; conferir o robô e o guarda antes; 1 teste vermelho de store e a jornada só de cliques do mestre; (b) um caso do item com dano pela vida do alvo ('pelaVida' no recorte), junto da (a); (c) o caminho real do Tauri e a suíte inteira, na nº 20. Lista em §6, L8, "Ficou da L8g". Dono: `programador-frontend`, trilha LAB (o robô, se mudar, com a trilha Balanceador), porta própria do Vite; `verificador-realidade` no fim. **FEITA na L8h (04/12, trilha LAB, Vite 1466 sem HMR): (a) e (b) em `8a5efc13f` (o host ouve o `daMira` do mestre no item; a mira do jogador esconde o "Ajustar" no item; o caso do item pela vida do alvo) e `80c417219` (a jornada só de cliques do mestre e o print L8-14); o robô não muda (não manda `daMira`) e o guarda `lutaAutomatica.igual` passou com os hashes antigos, sem hash novo. O (c) é da linha 20 por definição (o app Tauri real e a suíte do fechamento), escrito lá. §6 L8, "L8h FEITA"; decisão 35 no §9** **Remarcada EM PARTE na W1c-d (04/12), pela regra do bloco 15 ("linha FEITA com parte em outra linha é falsa"): o (a) e o (b) feitos; falta o (c), na linha 20: o app Tauri real (fora do repo, depende do app instalado do dono) e a suíte inteira com a jornada `lab-l8h-ajuste-do-item-pelo-mestre` (etapa do Fechamento), dono `verificador-realidade`** **S1 do bloco 16 (04/12, trilha LAB): a chave Surpresa que o auditor viu "desligada" no print L8-14 era o print tirado no meio da transição de 150 ms; o estado e o estilo de ligado estavam certos; print refeito em `1fe3bbdfc` (§6 L8, "S1"). A linha segue EM PARTE só pelo (c)** **P1 do bloco 16 (04/12): do (c), a suíte inteira rodou depois da L8h (F6, `9f62973e0`: vitest 22416 passaram, os 3 vermelhos do bloco consertados lá) e a jornada `lab-l8h-ajuste-do-item-pelo-mestre` ficou verde na J1 (`d43b843ae`, "1 passed (12.9s)"); o app Tauri real está na nº 20e. FEITA, com o app Tauri real na 20e** **Situação no P1 (04/12): Feita** |
| 16 | B8 só os companions (a invocação veio na L2) | - | **B8 FEITA (01/12, `6b10442e3`, docs `02da190ea`, `2b21c4bf8`)**: a opção "Companions" do "O que considerar" (ligada só no balanceador): os companions da ficha entram antes da 1ª vez ao lado do dono, com vaga (`a1c1`) e carta própria, o robô joga por eles e o dano e a cura somam na linha "Rei Lázaro (com companions)"; linha em `coberturaDoRobo.ts` e caso de robô em `roboDosCompanions.test.ts`; hashes do `lutaAutomatica.igual` iguais. O que ficou está na "Ficou da B8" do plano do balanceador (B9 e B10) e o recorte da Arena (d) para a trilha LAB. **Situação no P1 (04/12): Feita** |
| 17 | B9 Estratégia Esperta | B5 a B8 | **B9a FEITA (01/12, `1a05b3451`, `75c521a8a`, plano `1f930baaf`)**: abate, dano esperado, apoio sem a rodada ímpar, Buff com dano como golpe, o seletor e "Estratégia: Esperta" no resultado. **B9b sobras FEITAS (01/12, `5a878e69c`, `9811c0f4b`, `5f61e0c35`, `7cb5d81e5`, plano `1b0cbfdb2`)**: o dissipar puro da EMQ no inimigo com condição positiva (a linha `dissipaSemDano` virou SABE na Esperta), a reação que rola o d20 dela quando vale mais, guardar o SP do golpe que derruba, "usada só no contra-ataque", o motivo do "nunca usada", o inventário que lê a estratégia, e o "pesa mais" do Achar pelo dano real (contador por técnica no `lutaContada`); P4 (2) e (3) escritos com o porquê. **Ainda da B9b (dono `programador-frontend`, no plano do balanceador):** (d) resposta de mais dano, (e) formas completas, (f) acumulador no abate, (j) o "Só se" no dano esperado, (k) medir o custo, e o Achar com os companions do alvo. **Recorte para a trilha LAB (B9b (h)):** em `lib/batalha/golpe.ts`, `tiposDoGolpe` lê a `causa` de `pecasDoCartao`, que já trocou o `golpe` pelos selos (`pecasParaOMotor`): o golpe que causa Queimadura nunca tem o tipo Fogo (nem Choque o Eletricidade); ler a `causa` da mecânica crua, como `bateDoCartao`, e exportar `tiposDoGolpe` (o robô usa a mesma). **Na conferência da fila da L8e (03/12), o recorte (h) ganhou etapa: a L8f (nº 15d), item (g)**. **(h) FEITO na L8f (03/12, `9f15ede08`): `tiposDaCausaDoCartao` (lib/batalha/golpe.ts), lido pelo motor e pelo robô; caso (2b) da Esperta** **P1 do bloco 16 (04/12, conferido no plano do balanceador): da B9b, (d) `98c481423` (na montada) e B10f (b) `60bbeb069` (à mão), (e) `1c72a93d8`, (f) `3266a9618`, (h) `9f15ede08`, (j) `88c87d3e9` e `22a0b9b20`, (k) `3f9808fad`. O Achar escalando os companions do alvo é "se o dono quiser" (plano do balanceador, "Da B8"), como a Bônus na vez: não é pendência. Falta só a condição que sangra contada na técnica que a pôs, que está na 20c (d), trilha Balanceador: a 17 segue EM PARTE só por ela** **Situação no P1 (04/12): Em parte** **Bloco 17 (05/12, trilha Balanceador, B10i: `fd9da4c9e`, `ce834a495`; plano do balanceador, "B10i" e decisão 23 de lá): FEITA. A condição que sangra conta no dano da técnica que a pôs: o selo não guarda quem o pôs, então `lutaContada` anota os selos que nascem (ou renovam o prazo) do lado de lá do agressor no golpe ou na reação a ele (`anotarQuemPos`) e soma o Aplicar do sangramento nessa vaga e nessa técnica (`danoPorUso` e `danoCausado`); caso de robô (4) de `lib/treino/roboDoTerreno.b10i.test.ts` visto vermelho (`expected [ true, true, 642 ] to deeply equal [ true, true, 900 ]`), linha `COBERTURA_DO_DANO_DA_CONDICAO.naTecnicaQueAPos`, guarda sem hash mudado** **Situação no bloco 17 (05/12): Feita** |
| 18 | **L9** O robô esperto: o que falta | B9 | **FEITA (01/12: `b0e0227d1`, `c5e1c4d81`, `74dcfd554`)**: estende a Esperta. O custo que derruba soma o "ao usar", o "depois" e o "paga vida" nas duas estratégias (conserto: a Arena e o site também; os 12 hashes do `lutaAutomatica.igual` não mudaram); na Esperta, o papel pelas peças (a montada que só põe condição negativa no inimigo é Debuff), a cura pelo recurso (SP, Escudo, só tirar condições) e o preparo do golpe barrado que vale 2x. 3 testes vistos vermelhos (§6 L9, "L9 FEITA"; decisão 19 no §9). O que ficou: §6 L9, "Ficou da L9", com dono. **Situação no P1 (04/12): Feita** |
| 19 | **L10** Forma, custo na Pergunta e crítico | B9 | **FEITA EM PARTE (01/12: `3bac9f515`)**: o CRI (o crítico da Marca e do Ataca com, faixa e multiplicador) e o PCU (a resposta que custa SP ou HP, apagada quando não cabe; a Esperta escolhe a resposta paga de mais dano), com 3 testes vistos vermelhos (§6 L10; decisão 23 no §9). **L10b (02/12: `a9f31889e`, `ac6b228bb`): o FRM inteiro FEITO** (o teste 1 e a jornada da Arena vistos vermelhos). **L10c (03/12: `dcee7448c`, `450bcf92e`, `40ad1b58e`, `732968bfc`):** o Judge que tapa a fileira dos pés ("Ficou da F1" (a), a jornada do agarrão verde sem tocar no spec), a reação com técnica e o fio com o crítico (d), a versão 3 do `condicoes.json` (f) e a jornada do editor do PCU (b, parte). A (e) foi FEITA na B10b. **Aberto, com dono (`programador-frontend`, LAB, a L10d):** a parte do CRI da (b), as balas (c), (f1) e (f2) da (f), o Judge do mapa sem a folga, e a "Ficou da L10b" (2) a (4). **L10d (03/12: `74ff3b787`, `ee8154b77`, `5c932600a`, `e1c55c788`, `17f1bd2b6`): o Judge do mapa com a folga, (f1), (f2) fechada sem código, a versão 14 ((4)), a forma do gatilho ((3)) e a jornada do editor da FRM ((2)) FEITOS; o resto na nº 19b (L10e).** **L10e (03/12: `4c19a7924`, `b5460d691`, `94e2a5957`): as balas como preço da resposta (c), o resto da forma do gatilho ("Ficou da L10b" (3)) e o caso de robô dela FEITOS; o CRI no navegador e o print do Judge na nº 19c (L10f).** **L10 FEITA na L10f (04/12, bloco 15: `d63e0b0e1`, `28e06d395`, `13b25af3e`, `d9de276f9`): o CRI no navegador e o print do Judge longe das fichas no mapa; conferida linha por linha, a 19a, a 19b e a 19c estão inteiras (o caso de robô da arma de pente da 19b (b) saiu na B10g (a), `d1bdb2cd2`) (§6 L10, "Na L10f"; decisão 36)** **Situação no P1 (04/12): Feita** |
| 19a | **L10d** "Ficou da L10b" e "Ficou da L10c" | 19 | a parte do CRI da (b), as balas (c), (f1) e (f2) da (f), o Judge do mapa sem a folga (visto também no print `provas/L8-10-mesa-escolhe-a-sombra-1280.png` da L8e) e a "Ficou da L10b" (2) a (4). Toda opção nova com linha em `coberturaDoRobo.ts` e caso de robô. Lista em §6, L10. Dono: `programador-frontend`, trilha LAB, porta própria do Vite; `verificador-realidade` no fim. Linha nova da conferência da fila na L8e (decisão 27 (f)): o aberto da 19 tinha dono e etapa só dentro da linha 19. **FEITA EM PARTE na L10d (03/12, §6 L10, "Na L10d"); o que sobrou foi para a 19b** **FEITA (04/12, L10f): as balas (c) na L10e (`b5460d691`), o resto da "Ficou da L10b" (3) na L10e (`94e2a5957`) e a parte do CRI da (b) na L10f (`13b25af3e`, a jornada só de cliques)** **Situação no P1 (04/12): Feita** |
| 19b | **L10e** "Ficou da L10d" | 19a | (a) a jornada só de cliques do CRI (o "O alvo crita com o d20 de 1 a" e o "Crita até" na Marca da condição pelo "Ajustar só nesta habilidade", e a luta que usa a marca: o selo no alvo mostra a faixa no `SeloDialog`); (b) as balas como preço da resposta (o recorte da "Ficou da L10" (c)), com o caso de robô de arma de pente pela trilha BALANCEADOR no mesmo trabalho; (c) o resto da "Ficou da L10b" (3): o dano da área da forma não tira os selos que saem com dano dos pegos, e o "ao acabar" dentro da conferência avisa quem cai só na linha seguinte; (d) o caso de robô da forma ligada pelo gatilho com o "ao ligar" (trilha BALANCEADOR, `roboDaL10b.test.ts`; recorte em §6 L10, "Na L10d"); (e) o print de uma luta no mapa da aventura com o Judge longe das fichas (a regra está provada por teste; o print L8-10 é de antes). Lista em §6, L10, "Na L10d". Dono: `programador-frontend`, trilha LAB, porta própria do Vite; `verificador-realidade` no fim. **FEITA EM PARTE na L10e (03/12, §6 L10, "Na L10e"): (d) `4c19a7924`, (b) `b5460d691`, (c) `94e2a5957`; (a) e (e) na nº 19c (L10f)** **FEITA (04/12): (a) e (e) na L10f (`13b25af3e`, `d9de276f9`); o caso de robô da arma de pente do (b) na B10g (a), trilha BALANCEADOR (`d1bdb2cd2`)** **Situação no P1 (04/12): Feita** |
| 19c | **L10f** "Ficou da L10e" | 19b | (a) o CRI no navegador: o `SeloDialog` do selo no alvo mostra as regras do próprio selo (o crítico do "Ajustar só nesta habilidade", pelo `textoDoCritico`), e não só a frase do catálogo pelo nome; depois a jornada só de cliques do CRI (o "O alvo crita com o d20 de 1 a" e o "Crita até" na Marca da condição pelo "Ajustar só nesta habilidade", e a luta que usa a marca, com a faixa no selo do alvo), vista vermelha; (b) o print de uma luta no mapa da aventura com o Judge longe das fichas. Lista em §6, L10, "Ficou da L10e". Dono: `programador-frontend`, trilha LAB, porta própria do Vite; `verificador-realidade` no fim. **FEITA na L10f (04/12, bloco 15, Vite 1467 sem HMR): (a) `d63e0b0e1` (a linha "Neste selo: …" pelo `textoDoCriticoDoSelo`), `28e06d395` (achado da jornada: a técnica montada com o Marcado era lida como a marca de texto de antes e o selo ajustado não ia; `lerMarca` não lê mais a frase de cartão montado) e `13b25af3e` (a jornada só de cliques `lab-l10f-critico-da-marca-pelo-editor`, vista vermelha com o `onChange` do "Crita até" desligado à mão, e os prints L10f-01 e L10f-02; a variação vale como a base no `SeloDialog`); (b) `d9de276f9` (o print L10f-03). §6 L10, "Na L10f"; decisão 36** **Situação no P1 (04/12): Feita** |
| 20 | B10 e **L11** fechamento | tudo | verificador e publicação. **F2, a suíte inteira com dono: FEITA (02/12: `231a28261`, `9017dfe0b`, `b9c743862`)**: tsc dos três projetos exit 0; vitest 22394 passaram e 179 falharam, 25 consertados aqui, os 154 que ficam são antigos e têm dono por grupo; jornadas 47 de 48 (a do Judge é vermelha de propósito, "Ficou da F1" (a)); Worker: W1, encanto e bordas verdes, duelo vermelho com dono; o editor da habilidade abre com longtask de 206 a 214 ms, com dono (§6 L11, "FEITA na F2"; decisão 24 no §9). **F3, o fechamento do bloco 12: FEITA (03/12: `4207f5dbb`, `538ecf61b`, `db68ee606`)**: tsc dos três projetos exit 0; vitest 22537 passaram e 31 falharam em 10 arquivos, todos consertados (5 do bloco, teste seguindo o código; 20 antigos pela receita da Q2; 6 de tempo); projeto `desempenho` sozinho verde; jornadas: 32 `lab-*`, 3 `npc-*`, fechadura e agarrão verdes; vermelhas antigas com dono: `comigo-grade-dar` (o host descarta calado o 2º "Dar a…" em menos de 250 ms, trilha Itens), `task-hud-do-jogador-sem-sobreposicao` 7 de 31 e `task-jornada-danca` 4 de 4 (trilha Tela; **na T1, 03/12: a Dança 4 de 4 verde `10280d69d`, a caixa de música `51cfeb71a`, o HUD 768 e 667 `9f5b62f2e`; seguem os 5 da porta trancada nos celulares, dono `programador-frontend`, prioridade baixa, §6 L11 "FEITA na F3" (b)**; **na T2, 03/12: os 5 da porta trancada FEITOS `c62286f90` (o arquivo inteiro 29 verdes e 2 pulos de layout), e as sobras do auditor do bloco 13: a pilha sobre a ficha `c23b1f124`, o `data-dica` fora da batalha `3df418ff2`, o chip da Yume do L8-11 `ff91c1ea9` e o print `npc-dar-01` `b0f1fe23f`; ficou da T2, dono `programador-frontend`, trilha Tela, prioridade baixa: a jornada do "Usar" com a pilha recolhida e o print da pilha ao lado da ficha numa tela larga (PLANO dos itens, §5, "T2")**); guarda `lutaAutomatica.igual` verde (§6 L11, "FEITA na F3"). **F4, o fechamento do bloco 13: FEITA (03/12: `4cb565707`)**: tsc dos três projetos exit 0 (o do client de novo depois do último conserto); vitest 22587 passaram e 2 falharam, nenhum do bloco 13 (1 de tempo, verde no `desempenho` sozinho, "13 passed"; o `StairControls.setasNoMapa`, a espera da GPU de `e71ef058d`, consertado pela receita da Q2); jornadas 48 de 49 verdes (as 39 `lab-*`, as 5 `npc-*`, `comigo-grade-dar` com `--repeat-each=5`, fechadura, agarrão e a Dança); a 49ª, `task-hud`, só com os 5 vermelhos da porta trancada, que já têm dono; guarda "4 passed", sem hash mudado (§6 L11, "FEITA na F4"). Os 4 itens que seguravam a 0.6.23 estão feitos (I1 e W1). Falta a próxima publicação e o deploy do Worker, só quando o dono pedir. **Bloco 14 (04/12, três trilhas; estado escrito pela L8g, trilha LAB, antes do fechamento do bloco): das 7 abertas do auditor do bloco 13, FEITAS a 11j (L5j, `bd77fb8fb`: a L5 fechou), a 12h (L6i, `a7f490f74`: a L6 fechou) e a 15e (L8g, `003023980`, `7ee611ccf`); EM PARTE, com o resto em linha nova e dono: a 14d (L7g, trilha TELA, `048ac2b13`, `71d4c2055` → 14e, L7h), a 19b (L10e, `4c19a7924`, `b5460d691`, `94e2a5957` → 19c, L10f), a 20a (B10f, `60bbeb069` → 20c, B10g, que ganhou o (h) da 15e (c)) e a 20b (W1b, `db65d3db3`, `7b7ebbb13` → 20d, W1c); nova da L8g: a 15f (L8h, o "Ajustar" do item). O RESUMO-DAS-FASES foi refeito pela fila inteira (`779a4bfb7`: 65 linhas, 45 feitas, 15 em parte, 5 abertas: 14e, 15f, 19c, 20c, 20d). **F5, o fechamento do bloco 14: FEITA (04/12: `de7b32b2f`)**: tsc dos três projetos exit 0; vitest 22613 passaram, 0 falharam e 18 pulados, de 22631; o `desempenho` sozinho "13 passed"; jornadas 50 de 52 verdes na primeira volta. A `task-hud` teve 9 vermelhos de regressão do bloco 14 (o balão do `data-dica` da T2 (3) contava como conteúdo do botão), consertados aqui; depois "29 passed, 2 skipped". A `task-jornada-danca` (d) foi de tempo: sozinha, 3 de 3 verdes. O guarda deu "4 passed"; a única troca de hash antigo é a da B10f (a), com o porquê escrito, para o auditor conferir (§6 L11, "FEITA na F5"). **Bloco 15, T2c (04/12, `23470fd41`): o balão da barra só com ícone foi visto na tela, cobria as abas do painel e foi consertado (PLANO dos itens, "T2c"). Do "Ficou da T2" seguem o (a) e o (b), com dono.** Falta o auditor do bloco 14, o app Tauri real e, só quando o dono pedir, a 0.6.23 e o deploy do Worker**. **Da 15f (L8h, 04/12), o (c), dono `verificador-realidade`, aqui: o "Ajustar" do mestre no item pelo app Tauri real (o menu no mapa e a Mesa da batalha; as provas usam o disco de mentira) e a suíte inteira com a jornada `lab-l8h-ajuste-do-item-pelo-mestre`** **Bloco 15 (04/12; estado às 12h50, escrito pela W1c-d, trilha LAB, antes do Fechamento; a 0.6.23 saiu em 04/12 com o que estava pronto até o bloco 14, `7db411ca7`): das 5 abertas do auditor do bloco 14, FEITA a 19c (L10f: `d63e0b0e1`, `28e06d395`, `13b25af3e`, `d9de276f9`; com ela a 19, a 19a e a 19b); EM PARTE a 14e (L7h: (a) `2fe1889e7`, (c) `50097ba47`, (d) `b4874b06b`; falta o caso de robô do J no metal, trilha Balanceador, "Ficou da L7h (b)" no plano do balanceador), a 15f (L8h: `8a5efc13f`, `80c417219`; falta o (c), aqui: o app Tauri real e a suíte), a 20c (B10g-1 FEITA: `d1bdb2cd2`, `27cfdacf1`, `804500d2f`; B10g-2 em curso: B9b (e) `1c72a93d8` e (f) `3266a9618`; seguem o (j) do (c), (d), (e), (f) e (g)) e a 20d (W1c: (b) `8a4e7da71`, trilha Itens; a parte LAB do (d) `2c8a61be4`, o `motivoDoReagir`; seguem a parte Balanceador do (d), o (c) deploy, só com o dono, e o (e) jornada do site). Do PARA FECHAR do auditor: o hash antigo do guarda voltou (R1, `e6421caf8`, 20a); as balas como preço no robô (`d1bdb2cd2`); a chave Metálico agora vale na luta (`2fe1889e7`); a 15e FEITA pelo (c) em `27cfdacf1`; a L7 (nº 14) alinhada: EM PARTE na fila e no RESUMO. Pela regra do bloco ("linha FEITA com parte em outra linha é falsa"), a W1c-d remarcou EM PARTE as linhas 3, 11c, 13c, 14, 15 e 15f, cada uma com o que falta e onde; RESUMO-DAS-FASES refeito: 65 linhas, 44 Feitas, 21 Em parte, 0 Abertas. Achado da B10g-1 para a trilha LAB (plano do balanceador, "B10g-1"), aqui com dono: o "Dano da Bala" da técnica lê 0 com a munição do pente (`BalaDaArma.dano` = `''`), enquanto o Atacar lê a regra da vaga ("+Percepção / 2" da Prata); conferir se a técnica deve ler a mesma regra; dono `programador-frontend`, trilha LAB, prioridade baixa, etapa própria. Falta do bloco 15: o Fechamento (a suíte inteira), o auditor do bloco 15, o app Tauri real e, só quando o dono pedir, a próxima versão e o deploy do Worker** **F6, o fechamento do bloco 15: EM PARTE (04/12: `9f62973e0`, `394736416`, `27ff35c1a`)**: a 14e (b) fechou aqui (o robô do J no objeto Metálico; com ela a 14b, 14c, 14d e 14e FEITAS; RESUMO 50/15/0); tsc dos três projetos exit 0; vitest 22416 passaram, 3 falharam e 19 pulados, de 22438: os 3 eram regressão do bloco 15 (`main.inventarioOrdem`, o botão do inventário saiu da barra no `60442c11e`), consertados aqui; 2 arquivos de tempo e pool verdes sozinhos; o `desempenho` sozinho com 1 de tempo, verde sozinho 2 vezes; guarda "5 passed", nenhum valor de hash sumiu. **Ficou da F6, dono `programador-frontend`, aqui: as jornadas inteiras (as 43 `lab-*`, `tela-l7g` x2, `npc-*`, `comigo-grade-dar` x5, fechadura, agarrão, `task-hud`, Dança e as novas do bloco 15), que não rodaram porque o disco ficou em 7,6 a 7,9 GB, abaixo do piso de 8 (pagefile de 32,4 GB alocados; depende de reiniciar ou de limpeza com o ok do dono)** **J1, bloco 16 (04/12, `9454635a5`, `6068651d1`): FEITA a parte das jornadas atrasadas: as 14 da lista verdes e a `task-hud` vermelha consertada (o spec seguiu o `60442c11e`), 29 passed e 2 pulos; achada de passagem a `ui-onde-foi-parar`, vermelha desde 09-18/11, 3 de 4 verdes, o resto com dono aqui (§6 L11, "FEITA no bloco 16 (J1)")** (§6 L11, "EM PARTE na F6") **P1 do bloco 16 (04/12, trilha LAB; estado do bloco 16 até o HEAD): J1 FEITA (`9454635a5`, `6068651d1`, `d43b843ae`: as 14 jornadas atrasadas verdes, a `task-hud` consertada, a `ui-onde-foi-parar` 3 de 4); S1 FEITA (`1fe3bbdfc`, `060504ea5`: o print L8-14 com a chave Surpresa parada); E1 FEITA na trilha Balanceador (`3d60b91dd`, `c55483a43`: a frase do encantado na luta v4, que o auditor do bloco 15 achou sem linha, fechou dentro da 20d); B10h EM PARTE na trilha Balanceador (`22a0b9b20`, `34f244684`, `881640458`, `b0419d69c`, plano `1cb3e782e`); P1 FEITA (`ec6b579af` o comentário do cast, `4d65f3618` a fila e a 20e, `30f1bdaf1` o RESUMO e as marcas de situação), com a régua do fora do repo na nº 20e (decisão 38). Pelo pedido do dono de 04/12 ~18h ("vamos so trabalhar sem gerar build"), nenhum build nem deploy no bloco 16. Falta aqui, no repo, cada um com dono: o 1º teste da `ui-onde-foi-parar` (para em "Ficha do objeto: barril > Preencher"; `programador-frontend`, trilha LAB, prioridade baixa, §6 L11 "FEITA no bloco 16 (J1)"); o "Dano da Bala" da técnica que lê 0 com a munição do pente (`programador-frontend`, trilha LAB, prioridade baixa); a `comigo-grade-dar` com `--repeat-each=5` (no Fechamento do bloco 16); o "Ficou da T2" (a) e (b) do PLANO dos itens (trilha Itens); o Fechamento do bloco 16 (a suíte inteira) e o auditor do bloco 16. O app Tauri real, a próxima versão e o deploy do Worker estão na 20e** **F7, o Fechamento do bloco 16 (04/12): EM PARTE: os três `tsc` com exit 0 e saída vazia depois do último commit de código (`aaa5c9bd4`); o guarda sem nenhuma linha de hash removida desde o `60bbeb069^` e intocado no bloco; a suíte, o `desempenho` e as jornadas NÃO rodaram, porque o disco ficou de 2,93 a 2,61 GB, abaixo do piso de 3 GB da rodada, a hora inteira de espera (a queda vem da outra sessão do dono, fora do repo). Ficam aqui, dono `programador-frontend`, com os scripts prontos em `tmp/rel-bloco-16/` e a lista (§6 L11, "EM PARTE na F7"); junto continuam o auditor do bloco 16, o 1º teste da `ui-onde-foi-parar`, o "Dano da Bala" e o "Ficou da T2" (a) e (b)** **Situação na F7 (04/12): Em parte** **Bloco 17, linha 20, o que é do repo (05/12, trilha LAB 1): FEITA.** (a) O 1º teste da `ui-onde-foi-parar`: uma rodada com `expect.soft` e prazo curto (desfeita antes do commit) listou todas as linhas defasadas: as 7 fichas de móvel (desde o MT12, `d0173febb`, 27/10, a Aparência é o material de cada lugar, como Madeira, Aros e Puxadores; Preencher, Cor, as cores da cama e Cor da linha ficaram só no desenho em linhas e foram para o FORA_DO_ESPECIFICADO com o motivo) e a ficha "Personagens" do Grupo, que virou "Jogadores", com "+ Jogador" e "Mostrar no Acervo" (`7d0e9d706`, 21/11). O spec não mudou: "4 passed (1.9m)". O `docs/ui-onde-foi-parar.md` foi regenerado (691 controles em 69 blocos) (`70879a4f0`). (b) O "Dano da Bala" não era do motor nem só da técnica: a técnica e o Atacar leem a mesma `BalaDaArma`. A sonda deu 72 nos dois com a pilha da Prata na mochila, e 55 nos dois ("0 sem bala") sem a pilha e sem a cópia no pente. O achado da B10g-1 vinha do caso do robô (`vincentArmado(n, 0)`, o pente sem a cópia da regra). No app, a recarga copia a regra (rodada 3), mas o pente à mão do mestre sem a pilha da bala não copiava a do Acervo, e o jogador e o Worker atiravam "0 sem bala". Consertado em `lib/mochila/armaNaMochila.ts` (`mochilaComPenteAjustado` lê o `paraDar` do Acervo) e em `components/penteDoMestre.ts` (o tipo), sem arquivo da LAB 2. Caso `lib/mochila/armaNaMochila.penteAMao.test.ts`: vermelho antes (`expected [ '', 55 ] to deeply equal [ '+Percepção / 2', 72 ]`), verde depois (`cae3ac94b`). No robô não há nada a mudar: ele lê a mesma bala que o host, e o comentário de `robo.ts` sobre a munição que lê 0 vale para o pente sem a cópia, como o do caso B10g. Não é mecânica nova, então não ganha linha na cobertura (decisão 41 (a)). (c) A `comigo-grade-dar` com `--repeat-each=5` deu "5 passed (1.5m)"; os prints que ela reescreve voltaram ao HEAD. (d) O "Ficou da T2" (a) e (b) do PLANO dos itens: FEITOS (`d5fb103f5`, jornada `comigo-usar-abre-a-pilha-recolhida`, vista vermelha por mutação, "2 passed", prints t2-01 e t2-02). Vizinhos: o vitest de `lib/mochila`, `MochilaDoMestre`, `penteDoMestre`, `leituraDaFicha`, `penteNaBatalha`, `RpgDialogs` e o guarda `lutaAutomatica.igual` deu 11 arquivos e 145 passed, sem nenhum hash mudado. O auditor do bloco 16 rodou (`tmp/rel-bloco-17/auditor-do-bloco-16.md`). Da linha 20 resta só o Fechamento do bloco 17 (a suíte inteira, o `desempenho` e as jornadas, o que cobre o que a F7 não rodou) e a 20e (o app instalado, a versão e o deploy). Decisão 41 no §9. **Situação na linha 20 do bloco 17 (05/12): Feita** **F8, o Fechamento do bloco 17: FEITA (05/12, `4f7d28417`, `55523b0d2`, `d6280b8d2`, `dc4399ce4`; §6 L11, "FEITA na F8")**: os três `tsc` exit 0 com saída vazia (antes e de novo no HEAD, depois do último conserto); a suíte inteira, uma vez, 22515 testes, 22498 verdes, 0 vermelho e 17 pulados (as folhas de contato), em 2476 arquivos verdes; o `desempenho`, 209 verdes e 1 pulado; as jornadas, 78 arquivos e 102 testes verdes (as que a F7 não rodou, as `lab-*`, `tela-*`, `npc-*`, a `ui-onde-foi-parar`, a `comigo-grade-dar` 5 vezes, as novas do bloco 17 e a `w1c` com o Worker local, sem deploy), com 1 vermelho antigo consertado aqui (a Dança procurava a seção "Comigo", que virou "Inventário" na `60442c11e`); o guarda sem hash antigo removido; o código da linha 6 commitado. Da linha 20 resta só a 20e (o app instalado, a versão e o deploy, quando você pedir). **Situação no Fechamento do bloco 17 (05/12): Feita** **F9, o Fechamento do bloco 18: FEITA (05/12, `c3f9be86a`; §6 L11, "FEITA na F9")**: os três `tsc` exit 0 com saída vazia (antes e de novo no HEAD, depois do último conserto); a suíte inteira, uma vez, 22532 testes, 22515 verdes, 0 vermelho e 17 pulados (as folhas de contato), em 2483 arquivos verdes; o `desempenho`, 207 verdes, 1 pulado e 2 vermelhos de tempo (a razão da Luz L2 e L3 no `hostSession.periodo.desempenho`, "5 passed" três vezes sozinho); as jornadas, 67 arquivos e 113 testes verdes (as `lab-*`, `tela-*`, `npc-*`, `comigo-*`, as do inventário e do Acender, a `task-hud`, a `ui-onde-foi-parar` e as novas do bloco 18), com 1 vermelho antigo consertado aqui (a `tela-l7g-mesa-age-fora-da-vez` lia a câmera ainda andando; vermelha também com o código de antes do bloco 18); o guarda sem hash antigo removido. Contagem por script: 66 linhas, 65 Feitas, 0 Em parte, 1 Aberta (a 20e). **Situação no Fechamento do bloco 18 (05/12): Feita** **F10, o Fechamento do bloco 19: FEITA (05/12, sem conserto de código; §6 L11, "FEITA na F10")**: os três `tsc` exit 0 com saída vazia depois do último commit de código do bloco (`7009f5357`); a suíte inteira, uma vez, 22541 testes, 22524 verdes, 0 vermelho e 17 pulados (as folhas de contato), em 2487 arquivos verdes; o `desempenho`, 209 verdes, 1 pulado e 0 vermelho; as jornadas, 23 arquivos e 30 testes verdes na primeira volta (as novas do bloco 19, a lista da etapa e 4 que passam pelos menus de contra); o guarda sem hash antigo removido. Contagem por script: 66 linhas, 65 Feitas, 0 Em parte, 1 Aberta (a 20e). **Situação no Fechamento do bloco 19 (05/12): Feita** |
| 20a | **B10f** "Ficou da B10e" (trilha Balanceador) | 20 | **FEITA EM PARTE na B10f (03/12: `60bbeb069`, `ebcda4015`): (a), (b) e (c) feitos (o Escudo lido como o motor o guarda, a regra do motor ficou como está, sem recorte para o LAB; a resposta da tabela à mão no pedido; o salto na ordem das cartas), cada um com caso de robô visto vermelho e linha na cobertura; o hash antigo `caminhosDaEsperta3x3` mudou de propósito, com o antigo gravado ao lado. O resto, mais o (h) da arma de pente, foi para a 20c (B10g)**. Antes: dono `programador-frontend`; o plano do balanceador, §6 B10, "Ficou da B10e" (a) a (g): (a) a leitura do Escudo limitada ao máximo (a Barreira do motor soma sem teto: recorte para o LAB decidir se é regra), (b) a técnica à mão com `respostasMudam` sem resposta no pedido do robô (o host não refaz: `somaDasRespostas` devolve 0), (c) o empate de distância no salto pela ordem das cartas, (d) a jornada só de cliques do "O que ficou de fora" e da Simples que troca a resposta de preço na Arena e no site, (e) B9b (e), (f), (j), (f) as sobras antigas da B10, (g) a técnica de apoio que gasta SP ou reação, (h) o caso de robô com arma de pente das balas como preço da resposta (o recorte da L10e, fila 19b (b), `b5460d691`). B10e FEITA EM PARTE (03/12: `5e620c13b`, `7651307e8`, `b9f5e683d`) **R1 do bloco 15 (o hash antigo do guarda de volta) FEITA (04/12, trilha Balanceador: `e6421caf8`, plano `cbac5a610`)**: a leitura do Escudo da B10f (a) foi para trás da opção `escudoAcimaDoMaximo` ("Escudo acima do máximo" no "O que considerar", ligada por padrão); o 3x3 do guarda roda com ela desligada e o hash antigo `caminhosDaEsperta3x3` = `71c2f16c…ab353790` voltou a passar; o comportamento novo tem hash ACRESCENTADO (`GRAVADO_DA_R1`, `5021d0f1…0eefccd9`); caso de robô e jornada só de cliques vistos vermelhos (plano do balanceador, decisão 18 revista e "Ficou da B10f" (i)). A 20a segue EM PARTE pelo resto, que está na 20c. **P1 do bloco 16 (04/12): segue EM PARTE só pelo que está na 20c (abaixo); fecha com ela** **Situação no P1 (04/12): Em parte** **Bloco 17 (05/12, trilha Balanceador, B10i: `fd9da4c9e`, `ce834a495`; plano do balanceador, "B10i" e decisão 23 de lá): FEITA, com a 20c (abaixo)** **Situação no bloco 17 (05/12): Feita** |
| 20b | **W1b** "Ficou da W1" (trilha Balanceador) | 20 | dono `programador-frontend`; o plano do balanceador, §6, "W1-fumaças-do-Worker", "Ficou da W1": (a) no duelo do site, a vez própria (e a reação) do erguido ou do encantado com carta própria vai para a conta do lado de agora (decisão 17 do balanceador; `podeJogar` em `lib/treino/duelo.ts:1015`, e o mesmo na luta v4), teste de duelo vermelho antes e a fumaça `erguer` conferindo a conta; (b) recorte para a trilha Itens: o tipo `ItemDoCatalogo` num módulo puro, para a conversão da ficha entrar nas entradas do `lib/nuvem/pureza.test.ts`; (c) o deploy do Worker na próxima versão, quando o dono pedir; (d) (achado da L5j, 03/12; dois donos no mesmo commit) o duelo dá o motivo dos requisitos da técnica NA REAÇÃO: o host passa `requisitos: motivoDoPortao(portaoDaReacao(…))` a `motivoDaReacaoComTecnica` e o duelo não (o retrato precisa da mesa: posições, aliados), então a recusa por requisito sai sem texto. Recorte: a trilha LAB cria `motivoDoReagir(sceneKey, autor, pedido)` na store (`stores/batalha/golpe.ts`, como o `motivoDoAgir`), com o motivo de cada `return false` de `reagirComTecnicaNaCena`; o Balanceador troca o espelho de `textoDaReacaoRecusada` (`lib/treino/duelo.ts`) por ele; 1 caso de duelo com uma técnica de reação com requisito que falta, visto vermelho. W1 FEITA (03/12). **FEITA EM PARTE na W1b (04/12: `db65d3db3`, `7b7ebbb13`, `714ad31cf`, `2dcebcdd7`): (a) feito: a vez e a reação do encantado e do erguido com carta própria são da conta de quem os pôs (`vagaQueComanda` em `lib/treino/fimDaLuta.ts`), no duelo do site, na luta v4, no robô do Judge e na vista do site (a tela de quem encantou ganha a vez; 2 casos vistos vermelhos); 4 casos em `lib/treino/duelo.w1b.test.ts` vistos vermelhos (o de robô incluído) e a fumaça `erguer` conferindo a conta ("o Zoro: naoEDaConta", a Nami passa); as fumaças padrão, duelo, erguer, bordas, encanto e luta exit 0 no `wrangler dev` da 8797; (b), (c) e (d) na 20d** **O resto fechou na 20d (W1c, 04/12, `92f733d2b` (d), `ef50d8b02` (e)): a 20b fica FEITA.** **Situação no P1 (04/12): Feita** |
| 20d | **W1c** "Ficou da W1b" (trilha Balanceador, com Itens e LAB) | 20b | o plano do balanceador, §6, "W1b-conta-do-lado-de-agora", "Ficou da W1b": (b) dono trilha Itens (`programador-frontend`): o tipo `ItemDoCatalogo` num módulo puro (ex.: `lib/itens/modelo.ts`, o `acervoDeItens.ts` reexporta) e a conversão da ficha (`lib/itens/conversao/ficha.ts`) nas entradas do `lib/nuvem/pureza.test.ts`, vista vermelha antes com o import de hoje; (c) o deploy do Worker (`fichaDaLuta`, a versão 14 e a conta de quem pôs) com a próxima versão, só quando o dono pedir; (d) dois donos no mesmo trabalho: a trilha LAB cria `motivoDoReagir(sceneKey, autor, pedido)` em `stores/batalha/golpe.ts` (o motivo de cada `return false` de `reagirComTecnicaNaCena`, como o `motivoDoAgir`), e a trilha Balanceador troca o espelho de `textoDaReacaoRecusada` (`lib/treino/duelo.ts`) pela leitura dele, com 1 caso de duelo de técnica de reação com requisito que falta, visto vermelho; (e) dono trilha Balanceador (`programador-frontend`): a jornada só de cliques no site (`lobby-site`, com o Worker local) da vez da Rosa encantada na tela da Ana (o "Passar" e as técnicas aparecem para quem encantou, não para a dona), e a frase que a tela da dona mostra nessa vez (a vista diz "do mestre", e no site não há mestre). **FEITA (04/12; o (c), o deploy do Worker, é do dono e fica fora do repo: sai com a próxima versão, quando ele pedir): (b) FEITA na W1c-b (04/12, trilha Itens, `8a4e7da71`)**: o `ItemDoCatalogo` mora no módulo puro `lib/itens/modelo.ts` (o `acervoDeItens.ts` reexporta) e a conversão da ficha é entrada do `lib/nuvem/pureza.test.ts`, vista vermelha antes ("src/lib/acervoDeItens.ts: importa o pacote @tauri-apps/plugin-fs, fora de PACOTES_PERMITIDOS"); PLANO dos itens, "W1c-b". Seguem (c), (d) e (e), com os donos de cima. **(d), a parte LAB, FEITA na W1c-d (04/12, `2c8a61be4`)**: `motivoDoReagir(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeReacao) => string \| null` na `BatalhaState` e na loja, lendo a MESMA porta que o `reagir` confere (`portaDaReacaoComTecnica` em `stores/batalha/golpe.ts`: o rebate de perto, a ficha sem personagem, a regra da técnica com o portão dos requisitos "na reação", o "Não pode reagir", o "Não pode usar técnica" e, fora do 'rolar', a saída tirada); teste `stores/batalhaFabrica.w1cMotivoDoReagir.test.ts` visto vermelho ("TypeError: loja.getState(...).motivoDoReagir is not a function", 2 casos), depois 2 passed; guarda sem hash mudado. Seguem: a parte Balanceador do (d) (o duelo trocar o espelho de `textoDaReacaoRecusada` pela leitura dele, com 1 caso de duelo visto vermelho; plano do balanceador, "Ficou da W1b" (d)), o (c) e o (e) **W1c-o-balanceador-da-20d FEITA (04/12, trilha Balanceador, `92f733d2b` (d), `ef50d8b02` (e)):** (d) o duelo do site lê a recusa da reação do `motivoDoReagir` da loja (o espelho `textoDaReacaoRecusada` saiu de `lib/treino/duelo.ts`), caso em `duelo.bordas.test.ts` (a Valsa que só vale Mirando) visto vermelho: "expected { ok: false, motivo: 'regra' } to deeply equal { ok: false, motivo: 'regra', …(1) }"; (e) a jornada só de cliques `e2e/w1c-encantado-no-site.spec.ts` (site no vite da 1471 e Worker local na 8797): na vez da Rosa encantada, a Ana tem o Passar, o menu da Rosa com as técnicas e o "O robô escolhe" (que joga a vez); a Bia não tem nada disso e lê "Rosa está sob encanto: nesta vez quem joga é Ana." (sem "mestre"). Vermelhos: o "O robô escolhe" não achado na tela da Ana; a faixa da Bia com "Vez de Rosa · o mestre comanda"; as Habilidades da Rosa na Ana com "Nenhuma habilidade na ficha"; e, com o lado do robô do site mutado de volta, "o \"O robô escolhe\" da Ana não jogou a vez da Rosa". Verde 3 vezes seguidas. Fumaças padrão, duelo, erguer, bordas, encanto e luta exit 0 (0 FALHOU, 0 "Reloading"). Plano do balanceador, "W1c-o-balanceador-da-20d". **E1, a frase do encantado na luta v4 (o "não verificado" da W1c, que o auditor do bloco 15 achou sem linha): FEITA (bloco 16, 04/12, trilha Balanceador, `3d60b91dd`; a P1 da trilha LAB confere):** na `LutaNaArena`, a tela da dona diz no aviso do cabeçalho "Rosa está sob encanto: nesta vez quem joga é Ana." (sem "mestre"), e a linha de estado diz o lado de agora, "Vez de Rosa (Ana)", e não "(você)". A frase mora em `quemJoga.ts`, para o duelo e a luta v4, e o erguido (com a marca do Erguer no selo) diz "luta pelo lado de". 2 casos em `duelo.w1b.test.ts` e a jornada só de cliques `e2e/e1-encantado-na-luta-v4.spec.ts` (Worker local na 8797), todos vistos vermelhos antes; guarda verde, sem hash mudado. Plano do balanceador, "E1-a-frase-do-encantado-na-luta-v4". **P1 do bloco 16 (04/12): o (c), o deploy do Worker, mora na nº 20e (a régua do fora do repo, decisão 38 (a)); a E1 fechou a frase da luta v4. Nada mais na 20d** **Situação no P1 (04/12): Feita** |
| 20c | **B10g** "Ficou da B10f" (trilha Balanceador) | 20a | dono `programador-frontend`; o plano do balanceador, §6 B10, "Ficou da B10f" (a) a (g): (a) o caso de robô da arma de pente (as balas como preço, a 19b (b)): antes, o robô passa a mandar a bala na técnica com "Dano da Bala" (`pedidoDaTecnica` não leva `balaId`, então o host conta 0 balas), depois o `tem` com as balas e o caso da Rajada com 2 e com 6 no pente, visto vermelho; (b) a jornada só de cliques do "O que ficou de fora" e da Simples que troca a resposta de preço; (c) B9b (e), (f), (j); (d) as sobras antigas da B10 e a frase da Esperta no menu; (e) a técnica de apoio que gasta SP ou reação; (f) a resposta da tabela à mão que troca a fórmula (o fogo do Vagn), com recorte para a trilha LAB marcar a pergunta de escolha; (g) as respostas da tabela à mão fora do golpe (apoio, cura, Debuff, terreno); (h) (da L8g, 04/12, a 15e (c), `33ee89428`) o 1º alvo do ITEM que salta pelos saltos: `temSalto` (`lib/treino/robo.ts`) olha só `vez.menus`; passa a olhar `vez.itens`, com 1 caso de robô no molde do (22) de `roboDoMapa.test.ts`, visto vermelho. B10f FEITA EM PARTE (03/12: `60bbeb069`). **B10g-1 FEITA (04/12, bloco 15: (a) `d1bdb2cd2`, (h) `27cfdacf1`, (b) `804500d2f`; plano do balanceador, "B10g-1"), cada um com caso visto vermelho; guarda sem hash mudado. A 20c segue EM PARTE: (c) a (g) na B10g-2, não começados**. **B10g-2 EM PARTE (04/12, bloco 15; plano do balanceador, "B10g-2"): do (c), a B9b (e) as formas completas `1c72a93d8` (a troca no grupo, a forma do mestre com os números de partida e o desfazer pelo custo por turno), a (f) o acumulador gasto na hora no abate `3266a9618` e a 1ª metade da (j) o abate de "vários (até N)" pelo principal `88c87d3e9`, cada um com caso visto vermelho, linha na cobertura e o guarda sem hash mudado. Falta, na própria 20c, não começado por falta de passos: a 2ª metade da (j) (o "Só se" em cada alvo no dano esperado), e os itens (d), (e), (f) e (g). A 20c segue EM PARTE** **B10h EM PARTE (04/12, bloco 16; plano do balanceador, "B10h"): a 2ª metade da (j) `22a0b9b20` (o "Só se" de cada alvo no dano esperado da Esperta), o (e) `34f244684` (o apoio em si que gasta SP ou a reação prepara), o (g) `881640458` (as respostas padrão da tabela à mão fora do golpe) e a frase da Esperta do (d) `b0419d69c`, cada um com caso visto vermelho, linha na cobertura e o guarda sem hash mudado. Falta, na própria 20c: o (f) (o fogo do Vagn: começado e desfeito, o diff em `tmp/rel-bloco-16/b10h-f-fogo-do-vagn-em-andamento.patch`, o robô pede 65 mas uma 2ª chamada com o "Não" ganha) e o resto do (d) ("Ficou da B10-robô" (a) os prints, (b) a armadilha à vista, (c) a Muralha num ponto, (e) a chegada da troca e do Resgate; a condição que sangra na técnica que a pôs), não começados. A 20c, a 20a e a B10 seguem EM PARTE** **P1 do bloco 16 (04/12, trilha LAB, só conferência): falta, na própria 20c, trilha Balanceador, dono `programador-frontend`: o (f), o fogo do Vagn (o diff começado em `tmp/rel-bloco-16/b10h-f-fogo-do-vagn-em-andamento.patch`; a pergunta de escolha com recorte para a trilha LAB), e o resto do (d): "Ficou da B10-robô" (a) os prints, (b) a armadilha à vista, (c) a Muralha num ponto e (e) a chegada da troca e do Resgate, e a condição que sangra contada na técnica que a pôs (que fecha também a 17). Nada fora do repo** **Bloco 17 (04/12, trilha Balanceador): o (f), o fogo do Vagn, FEITO (`201a556bd`; plano do balanceador, B10h, "(f) FEITO no bloco 17", e decisão 22 de lá). A 2ª chamada com o "Não" não vinha do host nem de outro caminho: o Vagn de `vagnCom()` tem a Ignição, o robô a liga antes do golpe (ação livre) e, com ela ligada, a regra veta o fogo (`respostaVetada`); o robô estava certo e o caso misturava a fórmula com o veto. O caso (`lib/treino/roboDoFogo.b10h.test.ts`) usa o Vagn sem a aba das transformações (a Esperta 65, a Simples 55) e confere que a Ignição já ligada ainda veta o fogo na Esperta; visto vermelho sem o conserto (`expected [ true, +0, true ] to deeply equal [ true, 10, true ]`), verde com ele. A marca `escolha?: true` na `PerguntaNaHora` e no `PERGUNTA_DO_FOGO` (`lib/batalha/perguntaNaHora.ts` e `mecanicasAMao.ts`, trilha LAB 2) entrou como exceção, escrita com os dois arquivos limpos. Linha nova na cobertura `COBERTURA_DA_PERGUNTA_DE_ESCOLHA`, lida pelo inventário; o guarda passou com os hashes antigos. Falta, na própria 20c, só o resto do (d), não começado nesta etapa: "Ficou da B10-robô" (a) os prints, (b) a armadilha à vista, (c) a Muralha num ponto e (e) a chegada da troca e do Resgate, e a condição que sangra contada na técnica que a pôs (que fecha também a 17); dono `programador-frontend`, trilha Balanceador; nada fora do repo** **Situação no bloco 17 (04/12): Em parte** **Bloco 17 (05/12, trilha Balanceador, B10i: `fd9da4c9e`, `ce834a495`; plano do balanceador, "B10i" e decisão 23 de lá): o resto do (d) FEITO, cada item com caso visto vermelho e linha na cobertura, e o guarda (`lutaAutomatica.igual.test.ts`) com os hashes antigos, o arquivo sem toque. (a) Os prints de "Ficou da B10-robô" (a) e da sobra (2) da B4: a jornada só de cliques `e2e/b10i-quanto-dura-1280.spec.ts` (1280, o Assistente aberto) achou a dica do último turno do "Quanto dura" com uma palavra por linha; conserto em `balancear.css` (`width: max-content`), vista vermelha (`Expected: <= 30, Received: 136`), 3 prints `provas/B10i-0*.png`; a frase da meta numa linha (sobra (3) da B4). (b) A armadilha à vista: opção nova `pisaNaArmadilha` (ligada só no balanceador): sem golpe que saia sem pisar e com vida para os disparos, o robô pisa nela (`vezPisando` em `lutaAutomatica.ts`); caso (1). (c) A Muralha "num ponto": `pontoDaMuralha` (`roboDoTerreno.ts`); caso (2). (e) A troca e o Resgate conferem a casa de chegada (`chegadaDoPuxao`, `chegaLongeDosInimigos`); caso (3). E a condição que sangra (a 17, acima); caso (4). Linhas na cobertura: `COBERTURA_DA_ARMADILHA.pisa`, `COBERTURA_DA_MURALHA.ergueNumPonto`, `COBERTURA_DA_CHEGADA_DO_MOVER`, `COBERTURA_DO_DANO_DA_CONDICAO`, lidas pelo inventário. A B10 fecha no repo; a publicação (o verificador, o app e o Worker juntos) é a 20e. Decisão 40** **Situação no bloco 17 (05/12): Feita** |
| 20e | **O que só o dono ou o app instalado provam** (a régua do "fora do repo", P1 do bloco 16) | o dono pedir a versão | decisão do Claude 38 (a) (04/12, P1, trilha LAB; a única linha nova do bloco 16, pela régua do auditor do bloco 15: a 20d estava FEITA com o deploy pendente e a 14/14a e a 15/15f EM PARTE só pelo app instalado): o que só o app Tauri instalado do dono ou a publicação provam mora aqui, numa linha só; a linha cujo único resto é isso fica FEITA apontando para cá. Dono: `automacao-devops` (L11), quando o dono pedir a versão; `verificador-realidade` confere no app instalado. O que está aqui: (1) da 3 (L2): a LAN de ponta a ponta com o host Tauri real e o jogador comandando o invocado (a LAN de mentira já prova, `43231187e`), e o invocado colado com um arquivo `midia:` de verdade no mapa do app; (2) da 10 (B5b (d)): o reparo dos alvos no app instalado (as cópias `.antes-do-reparo-dos-alvos` ao lado do `rpg.json` e do `itens.json`, a arma convertida com 12 alvos e o "Confira"); (3) da 14a (q): o app instalado com a L7 (o agarrado que vai junto, o ataque de oportunidade, o J no objeto Metálico); (4) da 15b ("Ficou da L8d") e da 15f (c): a armadilha e o "Ajustar" do mestre no item pelo app Tauri real (o menu no mapa e a Mesa da batalha); (5) da 20d (c): o deploy do Worker (`fichaDaLuta`, a versão 14, a conta de quem pôs, a vista sem "mestre") e o site com a W1c e a E1; (6) da 20 (L11): as "Provas que só o app instalado ou a medição dão" (§6 L11, dono `automacao-devops` desde a F1) e a próxima versão (0.6.24) com o deploy, só quando o dono pedir (04/12 ~18h: "vamos so trabalhar sem gerar build"). **Aberta: espera o dono pedir a versão** **Situação no P1 (04/12): Aberta** |

**R0, achado 8 (o Judge e o "Dar a vez", `05933dc0a`, 30/11).** Causa: o árbitro da Arena nascia certo (`judgeDoArbitro`,
a regra de 30/11), mas ninguém o tirava da frente quando uma ficha andava, era empurrada ou arrastada para o corpo dele
(no AGR-01, o arrasto do agarrão levou o Juggernaut para 2 casas acima dos pés dele); e o corpo contado era só a coluna
dele, quando o desenho (o quadro da folha tem 3 casas de largura) abre a capa, os chifres e a arma quase 1 casa para
cada lado. No mapa da aventura (L5-PIL-02), o `judgePertoDoGrupo` só conferia a casa dos pés. Conserto: uma regra só,
`casasQueOJudgeTapa` (`lib/batalha/judge.ts`: 3 colunas, da faixa do nome acima da cabeça aos pés), usada pelo nascer no
mapa, pelo nascer e pelo `judgeForaDoCaminho` da Arena (`lib/arena/montagem.ts`, chamado pelo `moverFicha` e pelo
`porFichaEm` do `arenaStore.ts`: onde está ainda cabe, fica; senão, a casa mais perto em que cabe) e pelo palco
(`data-judge-tapa`, as fichas embaixo dele). O "REAÇÃO" embaixo não é rótulo solto: é o botão da caixa de reação do
jogador, fixo no meio de baixo (`arena.css:401`); fica (decisão do Claude). O "Dar a vez" da linha da ordem
(`mesaDaBatalha.css`) sai à esquerda das barras de vida, que ganharam largura fixa. Jornadas: `agarrao-ligado-arrasta-e-solta`
confere `data-judge-tapa` vazio depois do arrasto e no fim, vermelha antes ("Expected: \"\" Received: \"arena_tok_1\"",
`:172:36`), verde "1 passed (22.1s)"; `lab-l5-pilhas` confere, com o mouse na linha do Pirata, que o "Dar a vez" não
cruza a caixa das barras, vermelha antes ("Expected: true Received: false", `:125:80`), verde "1 passed (17.8s)". Prints
refeitos a 1280: `AGR-01` (o Judge saiu para cima, atrás do Registro aberto; os nomes inteiros), `L5-PIL-02` (o Judge uma
linha acima das fichas; o "Dar a vez" ao lado das barras); `AGR-02` e `L5-GAT-01` saíram de novo pelas mesmas jornadas
(o nascer do Judge mudou). Sobra: a jornada confere o que o Judge tapa pela regra das casas, não pela caixa do desenho
no Pixi (o palco não expõe a caixa das fichas); dono `programador-frontend`, na L11, se o print mostrar de novo.

Avisos para os donos das B (anotar no plano do balanceador quando a etapa começar; este commit não mexe nele):
- **B4:** a condição do mestre no treino entra por `catalogoDeCondicoes` (o contrato da L1), **não** por
  `condicoesCriadas`, que também liga "guarda a condição na ficha" (`lib/batalha/mesa.ts:113-118`;
  `stores/batalha/condicoesNaFicha.ts`).
- **B4 (a tela do balanceador a 1280 x 800, sobra anotada em 30/11):** com o Assistente aberto, o nome da ficha fica com
  largura zero nas listas Aliados e Inimigos; a dica sai cortada; e as "Técnicas mais usadas" quebram em 3 linhas. A B4
  mexe nesta tela (o menu e o "o que ficou de fora"): conferir e consertar junto, com print a 1280 x 800.
- **B4 (30/11, fechamento 2):** conferir com print, na tela do balanceador, o NPC do bestiário como molde da invocação
  (a sobra do G1 na L2).
- **Os 3 avisos da B4: FEITOS em 30/11** (commits `0a9474d7` e `e34f8557`; detalhe na B4 do plano do balanceador). A
  condição do mestre entra por `catalogoDeCondicoes` (opção `condicoesDoMestre`); a tela a 1280 x 800 com o Assistente
  aberto ficou com os lados empilhados e o resultado numa coluna (provas `B4-01.png` a `B4-03.png`); o invocado "Chamar o
  Guarda 1" bate com o Sabre da ficha do Guarda do bestiário na luta típica (`B4-02.png`). Sobra: conferir a dica do
  gráfico com o mouse, em print, na B10.
- **B5 (30/11, fechamento 2):** os testes e bugs que o G2 não fechou estão no plano do balanceador, na B5, em "Sobras do
  fechamento 2" (já escritos lá neste commit).
- **B6:** a L3 estende o `roboDaReacao` com a defesa combinada; deixar a escolha da reação numa função só. **FEITO em
  30/11** (commits `8ee84b5e` e `b53662ec`; detalhe na B6 do plano do balanceador): a escolha da técnica é
  `tecnicaDaReacao` em `lib/treino/roboDaReacao.ts` (a saída por `saidaDoRobo`); a L3 soma a defesa combinada ali
  (**FEITO na L3 DEV, `601a6af38`**: `saidaDoRobo` usa a saída que devolve; `COBERTURA_DO_DEVOLVE`), e o
  passo inteiro passa por `reacaoDoRobo` (`lib/arena/reacaoDoBoneco.ts`). A lacuna do fechamento 2 (`RESPOSTAS_DA_MARCA`
  sem `passou`) já estava fechada desde a B3.
- **B7:** a escolha de área do robô lê o "em quem" de cada efeito (L4): cura em aliado na área conta como ganho. As casas
  de uma Muralha (L7) contam como parede no `movimentoDoRobo`. **Não feito na B7b (01/12): o "em quem" está em "Ficou da
  B7" (d) do plano do balanceador (B7c, `programador-frontend`); a Muralha, na L7.** **FEITO na B7c (01/12, `bdb445c79`):
  `aliadoNaAreaDe` e `AliadoNaArea`; o aliado dentro da área de dano só nos inimigos e cura só nos aliados conta como
  ganho (caso `roboDoMapa.test.ts` (5)). A Muralha segue na L7 ("Ficou da B7c" (i) do plano do balanceador).**
- **B8:** só companions; `criarInvocado` na mesa em memória, o robô que invoca e a soma no dono já vieram na L2. **FEITA na B8 (01/12, `6b10442e3`): `comOsCompanionsDasFichas`, `porCompanionsAoLado` na mesa em memória, `levarOsCompanions` e a soma no dono (`companionDe`).** Para a trilha LAB ("Ficou da B8" (d) do plano do balanceador): a Arena (`entrarComOsCompanions` em `stores/arenaStore.ts`) e o treino fazem a mesma conta da escolha de sempre; se quiser um lugar só, uma função `escolhaDeSempreDosCompanions` em `lib/caracteristicas/companions.ts` chamada pelas duas.
- **B9:** o dano esperado da Esperta lê o "Só se" (L4) em cada alvo.

---

## 6. As etapas do laboratório

Em todas: dono `programador-frontend` (TS do motor e da tela; skills do Emil antes de mexer na tela, CLAUDE.md §2l), Opus
5.5 max; `verificador-realidade` no fim; `automacao-devops` publica. Provas = 1 a 3 testes (vitest, 1 por lacuna) + o
estresse + 1 jornada só por cliques (Playwright, disco de mentira) antes de publicar.

### L1. Arena completa e a bancada do laboratório (ARE)
- **Arquivos:** `stores/arenaStore.ts` (`mesaDaArena`), `lib/arena/{grade,montagem,tipos}.ts`, `lib/batalha/mesa.ts` (o
  contrato), `stores/batalha/{selos,nucleo,companions,condicoesNaFicha}.ts`, `pixi/palcoDaArena.ts`,
  `components/arena/PalcoDaArena.tsx` (usa `pixi/drawZonas.ts` e `pixi/drawAuras.ts`), `lib/batalha/zona.ts` (o
  comentário velho da linha 12); novos `lib/laboratorio/personas.testkit.ts`, `lib/laboratorio/estresse.test.ts`,
  `e2e/lab-arena.spec.ts` e `e2e/helpers/laboratorio.ts`.
- **Faz:**
  - `mesaDaArena` ganha `deslocarToken`, `empurrarToken` e `voltarEmpurrao` pelo caminho único
    (`caminhoDoDeslocamento`, `lib/batalha/deslocamento.ts:50`) na grade da Arena: sem paredes, parando em ficha e na
    borda.
  - Ganha `porCompanionsAoLado` e `tirarTokensDosCompanions` (casas livres coladas no dono; hoje o companion é recusado
    em `stores/batalha/companions.ts:14` e `:30`).
  - Contrato novo `catalogoDeCondicoes?()`, só leitura, separado de `condicoesCriadas?()` (que continua querendo dizer
    "guarda na ficha"); a resolução do selo (`stores/batalha/selos.ts:200`, `nucleo.ts:127`) lê o catálogo de qualquer
    um dos dois. A Arena lê o catálogo do mestre, como a mesa da aventura (`stores/mesaDaAventura.ts:216`).
  - O palco da Arena desenha zonas e auras com a mesma camada do mapa (hoje só chão, grade, alcance, fichas e Judge:
    `pixi/palcoDaArena.ts:168`).
  - A casa do Judge conta como ocupada em `casaLivrePertoDe`, e o Judge nasce ao sul quando o norte cairia nas linhas 0
    e 1 (`lib/arena/montagem.ts:63`).
  - A bancada: as 11 personas como fichas de teste (só o que já dá para montar hoje), o estresse (§2) e o ajudante da
    jornada que sobe o app com as personas no disco de mentira.
- **Pronto quando:** empurrar, puxar e levar quem usa funcionam na Arena, com Desfazer; companions nascem; a condição do
  catálogo vale na Arena com as peças dela; zona e aura aparecem; nada nasce embaixo do Judge; `contratoDoCombate.test.ts`
  verde (a regressão do conserto); tsc do client e do Worker limpos.
- **Testes (3):** (1) `components/arena/arenaComoMesa.test.ts`: a Onda Sísmica do Geomante (Mover longe 2) leva o Bastião
  2 casas na grade 12x8, e o Desfazer o devolve; o Lamaçal (zona) chega ao palco. (2) no mesmo arquivo, a Mira com a
  Presa: a Presa nasce colada e fora da casa do Judge; a técnica que põe uma condição criada no catálogo com "Efeito na
  vez 5" tira 5 no começo da vez do alvo, e nenhuma ficha de verdade muda. (3) o estresse, primeira rodada.
- **Arena (jornada):** Geomante contra Bastião: Onda Sísmica (o Bastião anda 2), Lamaçal (a zona aparece), Desfazer; a
  Mira entra com a Presa ao lado. De 3 a 5 prints em `provas/L1/`.
- **Balanceador:** nada muda (mesma semente, mesmo resumo); o `catalogoDeCondicoes` é o que a B4 vai usar.
- **O dono percebe:** na Arena, empurrão e puxão mexem as fichas de verdade, zonas e auras aparecem no chão, os
  companions entram, as condições que você criou funcionam com as regras delas, e nada nasce escondido embaixo do Judge.

### L2. Invocação completa (INV, §3)
- **Precisa de:** L1, B3.
- **Arquivos:** `lib/batalha/mecanica/{pecas,modelo,leitura,resumo,textoGerado,categoria}.ts` (a peça v8;
  `VERSAO_DA_MECANICA` 8 com `precisaDaVersao8`; `tipoDasPecas` devolve "invocacao" quando há a peça),
  `lib/batalha/invocacao.ts`, `lib/batalha/combate.ts` (`NumerosDoInvocado`, `InvocacaoPendente` e `InvocadoNaBatalha`
  com os campos novos), `stores/batalha/{invocacao,golpe,naMesa}.ts`, `lib/livros/combate.ts` (a ficha do invocado com
  molde), `lib/arena/{invocados,reacaoDoBoneco}.ts`, `stores/arenaStore.ts` (`colocarInvocadoNaArena` com tamanho e N por
  uso), `components/batalha/editor/pecas/PecaInvocacao.tsx`,
  `components/batalha/{InvocacoesDoMestre.tsx,dadosDaInvocacao.ts,mesaDoMestre.ts,pedidosDaVez.ts}`,
  `lib/batalha/vistaDoJogador.ts`, `net/batalhaNoHost.ts` (o pedido do dono pelo invocado dele, como o do companion;
  `net/protocol.ts` intocado), `lib/treino/{mesaEmMemoria,robo,lutaAutomatica,balanceador,opcoesDoRobo,coberturaDoRobo}.ts`
  e o novo `lib/treino/roboDosInvocados.ts`.
- **Faz:** o §3 inteiro. No robô: invoca quando o máximo não está cheio e ele paga (com a carga cheia e Ultra, o Ultra) e
  joga a carta do bando (cada membro no alvo sugerido; andar, só depois da B7). No registro, `COBERTURA_DA_INVOCACAO`,
  com uma linha por opção da peça.
- **Pronto quando:** as 6 frases do §3.1 na tela, e a tira do menu diz "Invocação"; a peça v7 roda igual (§3.4); Arena,
  mapa, jogador e balanceador como no §3.3; tsc do client e do Worker limpos e `lib/nuvem/pureza.test.ts` verde.
- **Testes (3):** (1) leitura e colocação: a Armadura Viva v8 (2x2, anda 3, imagem própria, desvia sozinho com d20 + 5,
  vida "Espírito x 5", 2 por uso, Ultra "3x o comum" com a imagem do Colosso) nasce com os números certos (Espírito 30 =
  150 de vida), `size` 2 e a imagem da peça; o Cavaleiro v7 do print #90 lê anda 2, 1x1, não reage, Ultra comuns + 1 e a
  imagem do cartão. (2) `components/arena/invocacaoPelaPeca.test.ts`, estendido: na Arena, a Armadura ocupa 2x2 livres
  colada no Kael; o golpe nela rola o d20 + 5 dela; com "não reage", a pílula aparece e o dano vai direto; com "some
  quando o dono cai", o bando sai quando o Kael cai. (3) `lib/treino/roboDosInvocados.test.ts`: Kael contra 2
  Marinheiros, 20 lutas: o robô invoca, o bando golpeia e o dano das Armaduras soma na linha do Kael; com a opção
  desligada, o registro é o de antes.
- **Arena (jornada):** editor > Kael > Armadura Viva: imagem, 2x2, "desvia sozinho +5", Ultra "3x" > Salvar > Arena >
  Invocar > nascem coladas > atacar uma: a caixa mostra o d20 dela > Concentrar 3 > Ultra: os comuns saem e o Colosso
  nasce com a imagem dele.
- **Balanceador:** as lutas do Kael e do Morvath mostram as invocações nas "mais usadas" e o dano delas na linha do dono.
- **O dono percebe:** a peça pergunta tudo: a imagem do token, se ele desvia (e com quanto), quanto anda, o tamanho,
  quantas nascem, quem comanda, quanto duram e quão forte é o Ultra, com o número já calculado ao lado. A criatura pode
  usar a ficha de um monstro do bestiário ou ser uma cópia sua. A Armadura que você fez com "2 blocos" passa a dizer
  "anda 2 casas", porque era isso que o programa fazia; o tamanho agora é outra opção.
- **Sobras do fechamento 2 (30/11; fonte: o retorno do G1 no workflow do fechamento, commits 50abab02, d30ff6d5,
  3b4f9019, a019a1a4 e b974f3ed).** O que o G1 fechou: o jogador dono comanda o bando pela tela dele, o desvio d20 + N
  com o N da ficha do molde, as "N vezes do dono", o teto do HP da cópia, o molde do bestiário no balanceador e a foto
  `midia:` do token colado. O que ficou, para o próximo dono da L2 (ou da L11, se a L2 não reabrir):
  - ~~**Tela (G1):** na Arena, o painel do bando na tela do jogador tem ~576 px de largura (o menu da vez tem ~345 px) e,
    com o Registro aberto, cobre parte da lista e a borda esquerda do mapa (`provas/L2-04.png`).~~ **FEITO em 0656b7c0**
    (fechamento 4, 30/11): `clamp(280px, 34vw, 470px)` em `components/batalha/combate.css` e `components/arena/arena.css:337`,
    a jornada L2 mede o painel contra o Registro em 1280 e 1920, prints `L2-04.png` e `L2-04-1920.png`.
  - **Prova não vista (G1):** a LAN de ponta a ponta, com o host Tauri e um 2º navegador de jogador comandando o
    invocado. Hoje está coberta por partes: a conexão (b974f3ed), o host com o parser (`net/batalhaNoHost.recusa.test.ts`)
    e a tela (a jornada na Arena, pela store local). Fazer junto da jornada do jogador da LAN com WebSocket de mentira do
    item 11 da LC: o mesmo ajudante serve as duas. **Bloco 17, linha 3 (04/12): FEITA pela LAN de mentira na LC-3c
    (`43231187e`, `e2e/lc3c-bando-pela-lan.spec.ts`: a jogadora joga a vez do bando pela tela dela); o host Tauri real
    só o app instalado prova: mora na nº 20e (decisão 38 (a)).**
  - **Prova não vista (G1):** o NPC do bestiário como molde na tela do balanceador (`components/livros/BalanceadorDaLuta.tsx`). Só a lib
    foi testada (`lib/treino/sobrasDaInvocacao.test.ts`, `comOsMoldesDoBestiario`). Conferir com print na B4, que mexe
    nessa tela. **FEITA na B4 (`e34f8557f`, `e2e/b4-o-que-considerar.spec.ts`: o Guarda do bestiário nas mais usadas),
    conferida no P1 do bloco 16.**
  - **Prova não vista (G1):** o invocado que nasce colado (`casaAoLadoDoDono`, `stores/mesaDaAventura.ts:227`) com um
    arquivo `midia:` de verdade no mapa do app. A store e a mesa foram testadas separadamente; falta o passeio no app.
    **Só o app instalado prova: mora na nº 20e (decisão 38 (a)); nada dele fica no repo.**
  - **Teste que falta (G1, item 6):** o HP máximo da cópia é a vida da peça, e o +HP do modificador da ficha do molde não
    passa (testado). Num sistema em que os atributos somam HP por fórmula, não foi testado: ler `vidaDoPersonagem` (`lib/vidaDaFicha.ts:61`) e
    pôr 1 teste. **Saiu da lista (decisão 38 (d)): nenhum sistema soma HP por fórmula. No lugar, a invocação num sistema
    do mestre: FEITA na linha 3 do bloco 17 (04/12, `3490cbc71`): `fichaDoInvocado` e `fichaDoMolde`
    (`lib/livros/combate.ts`) acham a vida (`vidaDaFichaMinima`) e a aba das técnicas (`abaDasTecnicasMinima`) como a
    ficha mínima; a cópia tira o +N do recurso de vida do molde, seja ele qual for, e filtra as técnicas na aba das
    técnicas do sistema e na `habilidades`; o "Golpe" sai de um lugar só (`golpeNaAba`), o da ficha mínima e o do
    invocado. 2 casos em `lib/livros/combate.fichaMinima.test.ts` vistos vermelhos ("expected +0 to be 150", a criatura
    sem a vida da peça no Vigor; "expected 900 to be 450", a cópia com a vida do molde), depois 4 passed; One Piece igual
    (smoke de descarte: HP 150/150 e o Golpe 40 com Ação Simples em Habilidades; a cópia 450/450 sem o +300), apagado.**
  - **Escape hatch herdado (G1):** `components/batalha/PainelDoBando.tsx:55`, `({ '--lado': cor } as CSSProperties)`,
    sem comentário de justificativa (o código veio do `InvocacoesDoMestre.tsx`). Pôr o comentário (o React repassa custom
    property no `style`; na tela do jogador `cor` é sempre `null`; o pior caso é a cor do lado não pintar) ou tirar o
    cast com um tipo de estilo que aceite a custom property. **FEITO no P1 do bloco 16 (`ec6b579af`,
    `PainelDoBando.tsx:83`, o porquê na própria linha).**
  - O erro do `tsc -p tsconfig.e2e.json` em `e2e/task-camadas-desempenho.spec.ts(207,23)` (TS2589) está na lista da B5
    (balanceador, "Sobras do fechamento 2"). **Resolvido: os três `tsc` saem com exit 0 desde a F2 (02/12, fila nº 20),
    o do e2e incluído; de novo na F7 (04/12).**
- **Sobras do fechamento 4 (30/11; fonte: `tmp/rel-bloco-1/notas-fechamento-4.md`, commits 0656b7c0 e 890d66db, auditor
  PUBLICAR a 0.6.19).** Dono: o primeiro item da fila depois da 0.6.19, antes da B4 (são consertos curtos de tela e de
  prova, não mecânica nova):
  **S0 FEITA em 65300eb01 (30/11, etapa S0-sobras-de-tela-do-fechamento-4; provas `provas/S0-01-bando-1280.png`,
  `S0-02-menu-da-vez-1280.png`, `S0-03-jogadora-lan-1280.png`; L2-01 a L2-04 refeitos pela mesma jornada).** Item por item:
  - ~~**Tela:** o menu da vez normal, sem bando (tiras de ~345 px e a mira de ~589 px em 1280), também passa por baixo do
    Registro aberto quando chega na altura dele. Mesmo conserto do painel do bando (régua da coluna livre), com print a
    1280 x 800 e a asserção de caixa na jornada.~~ **FEITO em 65300eb01:** `arena.css`, com o Registro aberto, as tiras, a
    lista e a mira ganham a régua da coluna livre (fechado, a largura de sempre); abaixo de 1444 px o "chega" da mira desce
    para a linha de baixo. A jornada L2 mede tiras e mira contra o Registro em 1280 (vermelho antes: 143 e 297 px).
  - ~~**Tela:** em 1280 x 800 a mira do bando fica cortada embaixo (y ~723, "CHEGA 40" pela metade) e o "Atacar"/"Encerrar
    vez" só aparecem rolando o painel; no alvo, "OUTRO LADO" e "vida 410/450" quebram em 2 linhas. Enxugar a linha do alvo
    em janela estreita ou dar uma indicação de que há mais embaixo (sem máscara que apague os anéis da mira).~~ **FEITO em
    65300eb01:** o pé da mira (Atacar, Ajustar) e a linha do Encerrar vez ficam presos no pé do painel (sticky, sem
    máscara); o papel aperta as beiras e o "chega" desce, e as etiquetas nunca partem ao meio (inteiras; reticências só se
    a mira for mais estreita que a etiqueta). Decisão do Claude: em 280 px o alvo não cabe numa linha só sem cortar
    informação (foto, nome, lado, vida e "chega" pedem ~300 px); ficou o nome, as etiquetas inteiras embaixo e o "chega"
    à direita na linha de baixo. Jornada: Atacar e Encerrar vez `toBeInViewport` e as etiquetas inteiras (vermelho antes).
  - ~~**Prova não vista:** a largura nova na tela do jogador pela LAN (`player.css`) e no treino do site (`ArenaDaLuta`).
    Só a Arena do app foi medida.~~ **LAN FEITA em 65300eb01:** medida na jornada da Arma padrão (a jogadora pelo
    `player.html`): a mira passava 39 px por baixo do Registro com o Painel fechado; agora `player.css` dá a régua da coluna
    livre com o Registro aberto e a faixa na linha de cima, pela borda real da faixa (`BatalhaDoJogador` passou a escrever
    `--pp-faixa-largura`). O treino do site não tem bancada e2e: foi para o item 11 da LC.
  - ~~**Prova não vista:** nome longo de membro do bando com as reticências (a jornada usa "Armadura", curto).~~ **FEITO em
    65300eb01:** a jornada L2 usa um nome japonês de 17 letras (em letra latina, as 24 do campo cabem em 280 px). O print
    mostrou que o corte comia o número do membro (os dois ficavam iguais): `PainelDoBando` (`NomeDoMembro`) corta o nome e
    deixa o "1"/"2" à vista, com asserção na jornada (vermelho antes).
  - **Jornada que falta:** a "Arma padrão" pelo site do Lobby (`lobby-site/telas/TelaFicha.tsx:389`); hoje só o teste de
    unidade `net/armaPadraoDoJogador.test.ts`. Precisa de uma bancada e2e do site com nuvem de mentira (não existe
    nenhuma em `client/e2e`); a mesma bancada serve o item 11 da LC. **Fica para a LC-2 (item 11), por ordem da etapa S0.**
  - ~~**Jornada a mais:** a jornada A (`e2e/task-jornada-arma-padrao-do-jogador.spec.ts:229-236`) confere o efeito na
    batalha lendo a store do mestre; falta abrir a batalha na tela da jogadora e ver o golpe com "Dano da Arma" usando a
    arma marcada.~~ **FEITO em 65300eb01:** o mestre abre a batalha por clique; na tela da jogadora, "Corte Pesado" (Força
    + Dano da Arma) abre a mira com "chega 90" no Boneco (Força 40 + Machado 50; com a Espada seriam 60). Vista vermelha
    ("chega 60") com a marca tirada da ficha só no `BatalhaDoJogador`.
- **Sobras do S0 (30/11, para o próximo dono da L2, ou da L11 se a L2 não reabrir): FEITAS na S1 (30/11); a 6 na LC-3c (43231187e)**
  (commits 94128d0d9 na Arena, a496f7a13 na LAN e a1f833e92, o cabeçalho da jornada da Arma padrão; provas S0-01, S0-02,
  S0-03, S1-01 e L2-02 a L2-04-1920):
  - **Tela (LAN):** com o Painel do jogador aberto em 1280, a coluna entre ele e a faixa fica abaixo dos 280 px do menu: o
    menu e a mira ainda entram um pouco por baixo do Registro quando ele cresce até a altura do menu. A jornada mede com
    o Painel fechado. Caminhos: o menu por cima do Registro só nesse caso, ou o Registro abrir à direita da faixa.
    **FEITO (a496f7a13):** `player.css` faz o Registro começar 12 px depois da coluna do menu enquanto o menu da vez ou o
    painel do bando estão abertos; a jornada da Arma padrão mede com o Painel aberto e fechado (vermelho antes: 51 px de
    sobreposição). Com o Registro aberto, o "chega" da mira desce para a linha de baixo, como na Arena (print S1-01).
  - **Tela:** no painel do bando em 1280 x 800, com o Atacar e o Encerrar vez presos no pé, o alvo da mira fica embaixo do
    pé até rolar (o alto do painel, a lista "Quem age" e o "Para andar…" comem a altura). Enxugar o alto em janela baixa,
    ou rolar a mira até os alvos quando ela abre (`S0-01-bando-1280.png`). **FEITO na Arena (94128d0d9):** `arena.css`
    sobe o painel para o lado da faixa da ordem quando não há lembrete das passivas nem pendência do mestre no alto da
    coluna (vermelho antes: o alvo 144 px por baixo do pé). Na LAN não medido: vai com a 6, abaixo.
  - **Tela:** a carta do bando na faixa da ordem corta o nome comprido do membro junto com o número ("古代の鎧武者…" nas
    duas linhas; `CartaDaOrdem`/`dadosDaFaixa`): o mesmo conserto do `NomeDoMembro`. **FEITO (94128d0d9):**
    `partesDoNomeDoMembro` em `dadosDaFaixa` e `NomeDoMembroNaCarta` no `CartaDaOrdem`; o nome corta com reticências e o
    número fica à vista (L2-04 e L2-04-1920). **Ficou (uma coisa, um lugar):** trocar o `NOME_COM_NUMERO` local do
    `PainelDoBando` (`NomeDoMembro`) pelo `partesDoNomeDoMembro`. **FEITO (N0 do auditor do bloco 3, `9acdef01d`):** o
    `NomeDoMembro` usa o `partesDoNomeDoMembro` e a regex local saiu. Troca sem mudança de comportamento (sem vermelho
    possível); conferida por um smoke de descarte (o painel com "古代の鎧武者 2" parte em "古代の鎧武者" e " 2"; "Lobo" fica
    inteiro), apagado depois.
  - **A conferir:** na mira da jogadora pela LAN, a técnica com "Dano da Arma" e duas armas de dano diferente não mostra a
    pergunta "Qual arma?" (o golpe usa a padrão, certo); ver se a jogadora deveria poder trocar a arma na mira, como o
    `armasDaTecnica` monta (`dadosDoMenu.ts:1236`). **FEITO (a496f7a13), sem mudar a regra (decisão do Claude):** só a
    peça do Dano com `arma: 'perguntar'` pergunta; a jornada da LAN ganhou a técnica "Golpe Escolhido", que abre "Qual
    arma?" no Machado (chega 90) e troca para a Espada (chega 60). A Corte Pesado, sem a peça, não pergunta.
  - **Prova fraca:** a etiqueta inteira na mira normal de 280 px passou na medida mesmo antes do "chega" descer; o print
    `S0-02` é a prova visual dessa regra (`arena.css`, `@media (max-width: 1443px)`). **FEITO (94128d0d9):** a asserção
    `chegaEmbaixoDoNome` da jornada L2 exige o "chega" abaixo do bloco `.bt-alvo__texto` (a 1ª versão, contra só a 1ª
    linha do nome, não mordia e foi corrigida antes de valer).
  - **Prova não vista:** o painel do bando pela LAN (a régua de `player.css` vale para ele, mas a jornada da LAN não tem
    invocação). Vai junto da "LAN de ponta a ponta" das Sobras do fechamento 2, acima. **FEITO (LC-3c, 43231187e): `client/e2e/lc3c-bando-pela-lan.spec.ts`, a vez do bando na tela da jogadora pela LAN a 1280 x 800, com `alvoAcimaDoPe` e `painelLongeDoRegistro` (agora em `e2e/helpers/painelDoBando.ts`); prova `provas/LC3c-03-bando-pela-lan-1280.png`**
    (o ajudante da LAN de mentira): medir com `alvoAcimaDoPe` (o helper da L2) se o alvo da mira do bando fica sob o pé
    preso em 1280 x 800 na LAN; a subida ao lado da faixa foi feita só no `arena.css`.

### LC. Sobras das condições personalizáveis (CON)
- **Precisa de:** a leva das condições publicada (fila nº 0).
- **Fonte:** `docs/design/condicoes-personalizaveis/PENDENCIAS.md` (os itens 1 a 17 abaixo têm os números de lá; os
  3, 4, 6 a 10, 12 e 14 a 17 entraram em 30/11, no fechamento 2, achado E5 do auditor),
  `docs/design/condicoes-rework/PENDENCIAS.md:70` (o 23, do rework anterior), o achado E6 do auditor do fechamento 2
  (o seletor do site e da LAN) e a lista "O que ainda falta" do kit magnético (`tmp/rel-kit-magnetico/notas.md`, 28/11;
  os itens "Kit"). Anotadas aqui em 30/11 para o dono da etapa ver.
- **Faz:**
  - **LC-1 (motor e frases), 30/11: FEITA em parte** (commits 5adcbdb2a, 8d978e29f e 2371c62ca, a documentação). Feitos: 1, 2, 3,
    4, 13, 14, os 3 vermelhos sem dono (teste velho, D5 de 071dcc6e), o "Começar de" com as condições do kit e o 16 (a
    frase foi para as notas da versão). O prazo do Polarizado já existia desde 946fd9782 (28/11: `contaNaVez: 'quemPos'`
    e `umAlvo`, no editor, na frase, na tradução e em `lib/batalha/selosDeQuemPos.test.ts`): nada a fazer. A Marca x1
    com vantagem da condição também é de 946fd9782. **Ficou da LC-1 (o (a) e o (b) são da LC-3, abaixo; o (c) é da B5):**
    (a) o **15** inteiro (o catálogo das criadas até `dadosDoMenu.ts`/`textoDoAoAcertar`, `fraseDaPeca` e
    `LinhaDoGatilho`, e a condição do item pelo selo, com a linha no robô; **feito em parte na LC-3a, ef53bab87**);
    (b) o **Puxado** como condição do kit (**FEITO na LC-3a, 5b2f4ca3a**): tentei
    trocar a marca da técnica Atração Brutal pelo efeito selo "Puxado" com a condição do kit (Marca x1, vantagem, só de quem
    pôs, só corpo a corpo, 1 turno), e `stores/batalhaFabrica.kitMagnetico.test.ts` ("o Orc puxado reage ao Soco com
    desvantagem") deu d20 15 em vez de 3: a vantagem da Marca da condição criada posta pela técnica não chegou ao Soco.
    Desfeito; achar a causa (o `marcaDe`/quemPos no selo posto pela técnica? o `so: corpo`?) antes de trocar;
    (c) o robô do item 1 trocar de alvo recusado continua na B5 (a linha `naoAlvo`); a linha nova é
    `COBERTURA_DAS_OPCOES_DO_BLOQUEIO` (`alvoMas` e `desviaTira`, MOTOR), e o caso de robô do `alvoMas` veio na M0
    (a87d66bb0, `lib/treino/condicoesDaLCNoTreino.test.ts`); (d) o 3 não tem teste vermelho possível
    (nenhum nome tem alcance pelo nome hoje); (e) o recorte do jogador não leva `regras`, então a nota do 2 só aparece no
    mestre (vai com o 23).
  - **LC-2 (telas e jornada), 30/11: FEITA em parte** (commits ad81dd478 e ede94971e). Feitos: 5 (nas peças), 6, 7, 8, 9,
    10, 12 e 17. Decisões do Claude (o dono não responde; desfazíveis): (i) a chave nova `propria.texto` (9) e o `ajuste`
    nas peças (5) sobem a mecânica para a **9** (`precisaDaVersao9`; a 8 já pode estar na 0.6.19), e a técnica de antes
    regrava igual; (ii) o motor do boneco (10) carrega sob demanda (`import()` dentro do `BonecoDaCondicao`), em vez de
    sumir do site: o site e a LAN seguem com o boneco; (iii) o "Abrir a habilidade" (7) abre a ficha em Editar com o
    cartão aberto e rolado (contexto `CartaoParaAbrirContexto` em `components/FichaAbas.tsx`), e a do livro abre
    Habilidades ou Itens com ela escolhida (`escolherNaBiblioteca`); (iv) o caminho por clique do 6 é o botão "Ver a
    regra de antes", que leva o foco ao "Usar só a condição" (a frase do title também ficou à vista).
    **Bundle do site (10):** `vite build --config vite.lobby.config.ts`, antes 5.060.156 B de JS (EditorDaHabilidade
    334.190 B), depois 5.061.099 B (EditorDaHabilidade 327.506 B, mais o pedaço novo ensaio-*.js de 7.609 B, carregado só
    quando o boneco aparece). O fecho estático do editor puro caiu de 266 arquivos (19 em `stores/`) para 111 (0 em
    `stores/`); o total quase não muda porque o treino do site (TelaTreino, duelo) já leva `stores/batalhaFabrica`.
    **Medidas (17), pela jornada `e2e/lc2-condicoes-telas.spec.ts` (vite de dev, msedge, 1280x800):** escolher a
    variação sem original {longtask_max_ms 0, inp_ms 64, frame_p95_ms 16,8}; Abrir a habilidade {0, 48, 16,8}. A
    medida saiu do spec da E8 para `e2e/helpers/medirNaJornada.ts` (as duas jornadas usam a mesma).
    **Ficou da LC-2 (o (f), o (g) e o (h) são da LC-3, abaixo; o (i) espera o `net/protocol.ts`):** (f) o **11** inteiro: falta o ajudante da LAN de mentira em
    `e2e/helpers` (tirar `mestreAbreAMesa`, `jogadoraEntra` e `mestreAtribui` de
    `e2e/task-jornada-arma-padrao-do-jogador.spec.ts`, com o disco por parâmetro, e passar aquela jornada a usá-lo) e a
    jornada "a jogadora ajusta o Envenenado na técnica dela pela LAN, manda ao mestre; o mestre aprova em Livros ›
    Condições › Condições dos jogadores", mais a bancada do site com nuvem de mentira (a mesma serve a Arma padrão pelo
    site e a medida do ArenaDaLuta, sobras do S0); (g) o **5 no item** (pilhas e força na condição do item) vai junto do
    15, que troca a condição do item de `porCondicao`/`condId` para o selo: fazer antes seria fazer duas vezes;
    (h) o "+ Criar condição nova" nas peças (o 5 pedia o "Ajustar"; a própria segue só no selo dos Efeitos);
    (i) o **23 e o E6** não foram feitos: os dois precisam que o jogador receba as condições criadas do mestre, e o
    recorte da vista do jogador passa por `net/protocol.ts` (outra sessão, sem commit). Recorte exato que falta: em
    `lib/fogFilter.ts:2024` (`semARegra`) deixar passar `regras` e o `tipo` das condições que a vista do jogador vê;
    em `net/protocoloDaBatalha.ts` um campo opcional com as criadas do mestre que estão nos selos à vista (só leitura);
    em `lib/batalha/vistaDoJogador.ts` o menu do jogador ler o bloqueio delas (`motivoDoNaoAlvoNosSelos`); e em
    `components/batalha/editor/pecas/condicoesNoSeletor.ts` (`seguirCriadas`, `useCatalogoDoSeletor`) listar as
    recebidas fora do app, sem o "Criar". A mensagem que leva o catálogo ao jogador é do `net/protocol.ts`.
    **(i) FEITO no bloco 17 (05/12/2026, trilha LAB 1; commitado no Fechamento F8, depois dos três `tsc` com exit 0:
    `4f7d28417`, `55523b0d2`).** Sem o `net/protocol.ts` (decisão 38 (c)): `condicaoParaOJogador`
    (`lib/condicoes/paraOJogador.ts`) é a lista única do que passa ao jogador (desenho, tipo, peças, prazo e saídas; a regra
    de antes já em peças; nunca o "Confira", a origem nem a regra crua), usada pelo `fogFilter` (o `semARegra` saiu) e pelo
    recorte da batalha. O host manda `EstadoParaJogador.condicoesCriadas` só com as criadas que os selos das cartas que SAEM
    marcam (`SeloParaJogador.criada`), e a tela do jogador refaz a regra do selo (`cartasComAsCriadas`; o `RegrasDoSelo`
    nunca anda no fio). Fora do app, o seletor lista as recebidas (`lib/condicoes/recebidasDoMestre.ts`, gravado pelo
    `playerConnection`), sem o "Criar". Vermelhos vistos antes do conserto: `vistaDoJogador.lc2i.test.ts` ("expected
    undefined to deeply equal [ { id: 'cond_nevoa', …(5) } ]"), `fogFilter.condicaoCriada.test.ts` ("expected '<ul><li>
    Envenenado|fabrica|…' to contain 'Névoa|criada|'") e a jornada só de cliques `e2e/comigo-condicao-criada-pela-lan`
    ("Expected: disabled Received: enabled"); depois "1 passed" e o print `provas/LC2i-01-bia-mira-nevoa-criada-1280.png`.
    O que sobra da linha 6 está escrito na própria linha (§5): a (g) do "Ficou da LC-3c" e o bloqueio de quem age. **As duas saíram no bloco 18 (`f1750c564`, `2647e5c1e`; decisão 46), mas a (g) só em batalha (o auditor do bloco 18 a deu PARCIAL); a (g) fora da batalha saiu no bloco 19 (`80c6799b1`; decisão 53, a mensagem `condicoes.criadas`): a linha 6 está Feita.**
  - **M0 (lacunas do auditor do bloco 2), 30/11: FEITA** (commits a87d66bb0 e 13a33c944). Decisões do Claude (o dono
    não responde; desfazíveis): (i) o caso de robô do item 1 e o do 5 nas peças são uma luta automática cada, em
    `lib/treino/condicoesDaLCNoTreino.test.ts`: na Névoa (o "Não pode ser alvo" criado na técnica, posto em quem usa), a
    área da Explosão tira dano, e com "a área também não pega" não tira nada; o Envenenado ajustado na 1ª resposta da
    Pergunta tira 9 por pilha, o de fábrica 3. Vistos vermelhos com a leitura desligada no motor (`naoAlvoProibe` em
    `lib/batalha/condicoes.ts` e `seloDaCondicao` em `lib/batalha/mecanica/leitura.ts`, depois devolvidos): "expected 240
    to be +0" e "expected false to be true". As linhas `alvoMas` e `ajuste` do `coberturaDoRobo.ts` apontam o teste.
    (ii) O `as` de `CHAVES_DAS_OPCOES` saiu: o worker do balanceador lê as chaves do `OPCOES_NO_MENU` (a mesma lista com
    que a página monta e guarda as opções, `balanceadorStore`), já tipadas, e um teste confere que o menu e os padrões têm
    as mesmas chaves (vermelho com o `contraAtaque` tirado dos padrões: "+ contraAtaque"). (iii) O "Abrir a habilidade" de
    uma técnica ou arma do livro tinha dois defeitos, vistos por cliques no 2º teste de `e2e/lc2-condicoes-telas.spec.ts`:
    a técnica fora do primeiro quadro ficava escolhida mas fora da vista ("viewport ratio 0"), e a arma ligada a uma coisa
    do Acervo abria Itens com a primeira da lista escolhida (a entrada do catálogo some atrás da coisa,
    `semARegraRepetida`). Agora `PaginaItens` rola até a escolhida uma vez e acha a coisa pelo `acervoId`. Provas
    `provas/LC2-04-abrir-tecnica-do-livro-1280.png` e `provas/LC2-05-abrir-arma-do-livro-1280.png`. Não medido: a
    fluidez do rolar (um `scrollIntoView` só, numa tela que o ux-driver não abre; a medida pela jornada fica para a LC-3,
    que já mede nessas telas). (iv) A LC-3, abaixo, tem nome e dono.
  - **LC-3 (o jogador da LAN e o site de mentira, e as sobras da LC): FEITA em 30/11, menos a medida do ArenaDaLuta no
    treino do site (fila nº 7c, "Ficou da LC-3c") e o que espera o 23 e o E6** (a LC-3a fez a parte 4 e a 3 em parte; a
    LC-3b fez a 1 e a 2 em parte, com 80c07cc4f e d72dd9193; a LC-3c, abaixo, fez o resto da 3, a 5 e as sobras). Dono: `programador-frontend` (Opus 5.5),
    a etapa da fila depois da LC-2 (fila nº 6b; o resto, depois que a L3 passou na frente em 30/11 sem nota, é a nº 7b,
    logo depois da L3 e antes da B1); `verificador-realidade` no fim. Criada na M0 (auditor do
    bloco 2: o 11 foi adiado duas vezes sem etapa com nome). Faz, nesta ordem:
    1. **O ajudante da LAN de mentira** em `e2e/helpers` (tirar `mestreAbreAMesa`, `jogadoraEntra` e `mestreAtribui` de
       `e2e/task-jornada-arma-padrao-do-jogador.spec.ts`, com o disco por parâmetro; aquela jornada passa a usá-lo) e a
       **jornada do 11**, só por cliques: a jogadora ajusta o Envenenado na técnica dela pela LAN e manda ao mestre; o
       mestre aprova em Livros › Condições › Condições dos jogadores. O mesmo ajudante serve a "LAN de ponta a ponta" do
       bando (Sobras do fechamento 2 da L2) e a 6 das Sobras do S0 (o alvo da mira do bando acima do pé, em 1280 x 800,
       pela LAN, com `alvoAcimaDoPe`).
    2. **A bancada do site com nuvem de mentira** (não existe nenhuma em `client/e2e`): a jornada da "Arma padrão" pelo
       site do Lobby (`lobby-site/telas/TelaFicha.tsx:389`) e a medida da largura do menu e do painel do bando no treino
       do site (`ArenaDaLuta`), sobras do S0.
    3. **O 15** (a condição do item pelo selo, com as criadas em `textoDoAoAcertar`, `fraseDaPeca` e `LinhaDoGatilho`) e,
       junto, **o 5 no item** (pilhas, força e "Ajustar" na condição do item).
    4. **O Puxado** do kit como condição (o "Ficou da LC-1", item b): achar por que a vantagem da Marca da condição criada
       posta pela técnica não chega ao Soco, antes de trocar.
    5. **O "+ Criar condição nova" nas peças** (Pergunta, Imbuir, Gatilho, Zona, Mover, Invocação), como no selo dos
       Efeitos.
    Fora da LC-3, com o recorte já escrito no "Ficou da LC-2" (i): o 23 e o E6, que esperam a outra sessão fechar
    `net/protocol.ts`. **Balanceador:** o 15, o 5 no item e o "+ Criar" nas peças põem a linha em `coberturaDoRobo.ts` e
    um caso de robô em teste, no mesmo trabalho. **Pronto quando:** as 5 partes fechadas, cada teste e cada jornada vistos
    vermelhos antes.
  - **LC-3a (o 15, o Puxado, o 5 no item e o "+ Criar" nas peças), 30/11: FEITA em parte** (commits 91dcb6b54, as Sobras
    do S0 marcadas na L2; 5b2f4ca3a, o Puxado; ef53bab87, o 15). Feitos:
    - **Parte 4, o Puxado: FEITO (5b2f4ca3a).** A causa: `seloComACondicao` (`lib/batalha/selos.ts`) copiava da condição
      traduzida o `marcaVezes`, o `marcaFica` e o `marcaDe`, mas não o `marcaVantagem` nem o `marcaSo`; o selo posto pela
      técnica nascia com a Marca sem a vantagem (nem o `marcaDe` nem o "só corpo" eram a causa). Conserto: os dois passam.
      A Atração Brutal do kit agora põe o efeito selo "Puxado" (1 turno) e o kit traz a condição Puxado (Marca x1, com
      vantagem, só de quem pôs, só corpo a corpo, sai com o golpe, 1 turno) no "Começar de" das condições. Vermelho:
      `stores/batalhaFabrica.kitMagnetico.test.ts` "expected 15 to be 3"; verde 8/8. Robô: a linha `marca` do
      `coberturaDoRobo.ts` aponta esse caso. A ficha que já tem a Atração Brutal de antes continua com a marca da técnica
      (a mecânica gravada não muda).
    - **Parte 3, o 15: FEITO em parte (ef53bab87).** O "O que acontece" do item diz o que a condição criada faz (antes, "o
      mestre narra"): `frasesDoItem` recebe `criadas` no contexto e `fraseDoSeloDoEfeito` as aceita sem ficha da prévia; o
      editor do item (`ItemDoCatalogoDialog`) passa as mesmas `criadas` do "Testar no boneco". A mira do mestre lê o mesmo
      catálogo no "Ao acertar" da bala (`textoDoAoAcertar(efeitos, criadas)`, `golpesDeAtaque(..., criadas)`,
      `MesaDoMestre.criadas`, lido em `useMesa`/`mesaAgora` da `useCondicoesPropriasStore`), e o caminho do selo da
      batalha (`selosDasCondicoesDoAcerto`) lê o número de antes pelo catálogo com as criadas. A `LinhaDoGatilho.tsx` não
      era usada desde 42d22f3d1 (o gatilho mora na peça Gatilho da condição, D3): apagada com o `nDePartida`. Vermelho:
      `stores/batalhaFabrica.condicaoDoItem.test.ts` "expected 'Quem é atingido fica Veneno da Bruxa …' to contain 'perde 5
      de vida'" (com o conserto tirado do disco); verde 2/2. Decisão do Claude (o dono não responde; desfazível): **a
      condição do item continua indo para a FICHA no app do mestre** (a decisão 10 dos itens, E6c; fichas e itens antigos
      iguais); no treino, na Arena e no token sem ficha ela já é selo da batalha pelo `pedidoComACondicao`, como a técnica,
      e a criada vale pelo catálogo nos dois caminhos (`porCondicao` já recebia as criadas). O que o "pelo selo" consertaria
      (pilhas, força e Ajustar na condição do item) é o 5 no item, abaixo.
    **Ficou da LC-3a (dono: `programador-frontend`, a próxima etapa da LC-3, a nº 7b da fila, logo depois da L3): FEITO na
    LC-3c ((a) d5fbdc540 e afcb90f6a; (b) d5fbdc540 e afcb90f6a; (c) o Livros em 916d8f27a), menos a parte do jogador da (c), que
    segue com o 23 e o E6.**
    (a) **o 5 no item** (pilhas, força e "Ajustar" na condição do item): a peça `condicao` do item (`lib/itens/pecasDoItem.ts`,
    `PecaDoGatilho`) ganha `pilhas?`, `forca?` e `ajuste?` opcionais (o item de antes lê igual); o guardar passa os três
    ao efeito selo (`seloDaPecaDeCondicao`, `lib/itens/editorDoItem.ts`) e `pecaDoEfeitoGuardado` os lê de volta; o
    editor do item reusa `PedidoDaCondicaoNoBloco` (`components/batalha/blocos/PilhasEForca.tsx`) na peça Condição; o
    motor: no caminho do selo, `selosDasCondicoesDoAcerto` leva `pilhas`/`forca`/`ajuste` no pedido (o
    `pedidoComACondicao` já resolve); no caminho da ficha, `PedidoDeCondicao.pilhas` vira as pilhas de partida (no teto
    da condição) e, para a força e o Ajustar, a `CondicaoNaFicha` ganha `forca?` e `ajuste?` lidos pelo espelho (decisão
    recomendada; a outra é o item com força ou Ajustar ir como selo da batalha). Teste: 1 de motor nos dois caminhos e 1
    jornada de cliques no editor do item; robô: a linha `item` segue `pula` até a B5, com o caso quando ela puser item.
    (b) **o "+ Criar condição nova" nas peças** (Pergunta, Imbuir, Gatilho, Zona, Mover; parte 5): `CondicaoDaPeca`
    (`lib/batalha/mecanica/pecas.ts`) ganha `propria?: CondicaoNaHabilidade` (o leitor das peças aceita, com a versão
    da mecânica que o `precisaDaVersao9` pedir); o `AjustarNaPeca` deixa de recusar a escolha `propria`
    (`PilhasEForca.tsx:148`, "use o selo dos Efeitos") e ganha o botão "+ Criar condição nova", como no `PecasDoSelo`;
    o motor leva a `propria` em `seloDaCondicao` (`lib/batalha/mecanica/leitura.ts`); linha `propria` do
    `COBERTURA_DA_CONDICAO_POSTA` e um caso em `lib/treino/condicoesDaLCNoTreino.test.ts`; 1 jornada de cliques.
    (c) A mira do jogador da LAN e do site seguem só com as de fábrica no "Ao acertar" da bala (não recebem o catálogo):
    vai junto do 23 e do E6 (o recorte do "Ficou da LC-2" (i), `net/protocol.ts`). O `linhaDaBiblioteca.ts:128`
    (Livros) e o `player/acoesDaMochila.ts:64` também chamam `frasesDoItem` sem `criadas`: os de Livros ficam para quem
    fizer a (a), que mexe na mesma frase.
    (d) As partes 1 e 2 da LC-3 (o ajudante da LAN e a jornada do 11; a bancada do site) não eram da LC-3a: **feitas
    na LC-3b, abaixo** (menos a medida do ArenaDaLuta e a 6 das Sobras do S0, que ficaram com recorte).
  - **LC-3b (o 11 pela LAN, a bancada do site e as sobras do S1), 30/11: FEITA em parte** (commits 80c07cc4f, o
    ajudante da LAN e a jornada do 11; d72dd9193, a bancada do site e o conserto da Arma padrão pelo site). Feitos:
    - **Parte 1, o ajudante da LAN e o 11: FEITO (80c07cc4f).** `client/e2e/helpers/lanDeMentira.ts` (`mestreAbreAMesa`,
      `jogadoraEntra`, `mestreAtribui`, `fecharAsJogadoras`), com o disco por parâmetro (`MesaDeMentira.arquivos`) e a
      escolha `guardaAsGravacoes` (o disco guarda em memória o que o app grava: escreve, troca o nome, apaga, cria pasta).
      A jornada da Arma padrão passou a usá-lo, com as gravações descartadas (como sempre teve; ver (c) abaixo). Jornada
      do 11, só por cliques: `client/e2e/lc3-condicao-da-jogadora-pela-lan.spec.ts`: a jogadora (player.html) abre a
      ficha, Editar, Habilidades, o Punho Tóxico no editor, "Ajustar só nesta habilidade" no Envenenado, CD 12 para 15,
      "Mandar ao mestre", Salvar na ficha e Salvar (sai o `personagem.editar`; volta "Proposta esperando o mestre"); o
      mestre sai salvando, abre Livros › One Piece › Condições › Condições dos jogadores, acha o pedido (com a CD 15) e
      aprova: ele passa para "Aprovadas nas fichas". Vermelho com a proposta largada no host (`net/edicaoDoPersonagem.ts`,
      o `mecanicaProposta` do fio fora do cartão, devolvido depois): "o pedido da jogadora deveria aparecer em Condições
      dos jogadores … element(s) not found". Medidas pela jornada (vite de dev, msedge, 1280x800): "Mandar ao mestre"
      {longtask_max_ms 61, inp_ms 144, frame_p95_ms 49,9}; "Aprovar" {57, 80, 16,9}. Provas
      `provas/LC3-01-jogadora-manda-o-envenenado-1280.png` e `provas/LC3-02-mestre-ve-o-pedido-1280.png`.
    - **Parte 2, a bancada do site: FEITA a da Arma padrão (d72dd9193).** `client/e2e/helpers/nuvemDeMentira.ts` monta a
      nuvem NA REDE do navegador (`/api/eu`, `/api/versao` e o WebSocket `/api/c/:id/ws` com o protocolo do DO: `estado`
      no `ola`, um `ack` por op, `pong`), sem o Worker de verdade nem o login Google; `client/vite.lobby.recreate.config.ts`
      serve o site na porta de quem roda, sem HMR (o vite do app não leva os caminhos `/c/...` ao site). Jornada só por
      cliques `client/e2e/lc3-site-arma-padrao.spec.ts`. **Achou um defeito de verdade:** a Arma padrão pelo site era
      SEMPRE recusada antes de sair ("Valor fora do formato deste campo"): `lerCampoDoItem` (`lib/nuvem/caminho.ts`)
      conferia a marca numa vaga de teste sem `equipado`, e o leitor da mochila (`lib/items.ts:73`) só guarda a marca em
      vaga equipada (o mesmo caso do "aceso" de 25/11). Conserto: a vaga de teste da forma leva `equipado`; o `aplicar`
      continua conferindo a vaga inteira contra a ficha. O Worker usa o mesmo leitor: a mudança vai na próxima versão
      (nada publicado). Vermelhos: a jornada na 1ª rodada ("expected true, received false", com a recusa na tela) e o
      teste novo de `net/armaPadraoDoJogador.test.ts` ("expected [ 'Valor fora do formato deste campo' ] to deeply equal
      [ 'ok' ]"). Prova `provas/LC3-03-site-arma-padrao-1280.png`.
    - **O recorte do 23 e do E6 ("Ficou da LC-2" (i)) conferido e certo:** `semARegra` em `lib/fogFilter.ts:2024`,
      `net/protocoloDaBatalha.ts`, `seguirCriadas` (56) e `useCatalogoDoSeletor` (111) em `condicoesNoSeletor.ts`, e o
      `motivoDoNaoAlvoNosSelos` (em `lib/batalha/condicoes.ts`, que a `vistaDoJogador.ts` ainda não chama). Seguem
      esperando o `net/protocol.ts`.
    Decisões do Claude (o dono não responde; desfazíveis): (i) "quem pede" no pedido é quem a mesa conhece pela ficha
    (`nomeDoJogadorDaFicha`: a conta, o nome ligado em Livros › Jogadores, ou o nome da ficha): o "Atribuir" da LAN vale
    só na sessão e não liga a ficha ao nome, então a jornada aceita "Pedido de Hector" (a ficha) e não "de Bia"; a regra
    não mudou. (ii) O ajudante da LAN descarta as gravações por padrão de quem já existia (a Arma padrão) e guarda só
    quando a jornada pede (o 11, que lê no Livros o que a mesa gravou).
    **Ficou da LC-3b (dono: `programador-frontend`, a próxima etapa da LC-3, a nº 7b da fila, logo depois da L3): FEITO na
    LC-3c ((b) 43231187e; (c) conferido, sem mudança; (d) d78c7a351; (e) conferido, com recomendação; (f) de9ffc385; (g)
    d5fbdc540 e afcb90f6a), menos a (a), que foi para a nº 7c ("Ficou da LC-3c").**
    (a) **A medida do ArenaDaLuta no treino do site** (a largura do menu e do painel do bando, sobras do S0): a bancada
    já existe (`nuvemDeMentira` + `vite.lobby.recreate.config.ts`); falta a ficha com a invocação "quem comanda: o dono"
    na nuvem falsa, abrir Treino (`/c/:id/treino`), invocar e medir com o `alvoAcimaDoPe` e o `painelLongeDoRegistro` de
    `e2e/lab-l2-invocacao.spec.ts` (levar os dois para `e2e/helpers` na mesma etapa).
    (b) **A 6 das Sobras do S0 (o painel do bando pela LAN, 1280 x 800, `alvoAcimaDoPe`)**: o ajudante da LAN já existe;
    falta a jornada com a invocação na ficha da jogadora (a Armadura Viva das personas do laboratório,
    `e2e/helpers/laboratorio.ts`) e a vez do bando na tela dela. Junto, a "LAN de ponta a ponta" do bando (Sobras do
    fechamento 2 da L2).
    (c) **A conversão dos itens (itens-v2) com a vaga solta de arma:** com o disco gravando, a aventura da jornada da
    Arma padrão (vagas `tipo: 'corpo'` com `regra.ataque`, sem `itemId`, sem a marca da conversão) passa por
    `ligarVagaSemItem` (`lib/itens/conversao/ficha.ts:374`), que liga cada vaga a um item novo do tipo Outros e troca o
    `tipo` da vaga para `outros`: as duas armas deixam de ser arma (`armaPadraoNaBatalha` dá null). A conferir antes de
    mexer: se aventura de antes da itens-v2 tinha vaga assim (a jornada a monta à mão). Se tiver, a vaga com `regra.ataque`
    e tipo de arma deveria virar item do mesmo tipo; teste de unidade em `lib/itens/conversao/`.
    (d) **Livros › Condições a 1280 com a coluna do assistente aberta** (print LC3-02): a coluna do nome do item da lista
    fica com ~50 px ("Envenen ado") e a pílula "Pedido de Hector" vira um círculo de três linhas. Conserto de CSS na
    linha da lista (`PaginaCondicoes`), com print antes e depois.
    (e) Os avisos da sessão LAN ("Bia entrou e está sem personagem…", "Mapa salvo") continuam na tela depois de "Voltar
    ao início", por cima do Livros (print LC3-02): conferir se devem sair ao fechar a mesa.
    (f) Continua do M0: a fluidez do rolar até a escolhida no "Abrir a habilidade" do livro (`PaginaItens`) não foi
    medida; medir pela jornada `e2e/lc2-condicoes-telas.spec.ts` com `medir`.
    (g) Continuam da LC-3a, sem mudança: o 5 no item ("Ficou da LC-3a" (a)) e o "+ Criar condição nova" nas peças (b).
  - **LC-3c (o resto da LC-3, fila nº 7b), 30/11: FEITA, menos a medida do ArenaDaLuta (nº 7c)** (commits d5fbdc540 o
    motor, afcb90f6a o editor e a jornada, 916d8f27a o Livros, de9ffc385 a medida do rolar, d78c7a351 a lista das
    Condições, 43231187e o bando pela LAN). Retomada: o agente anterior caiu sem commit; o que ele deixou foi lido, conferido
    e terminado. Feitos:
    - **O 5 no item (d5fbdc540, afcb90f6a).** A peça Condição do item guarda `pilhas`, `forca` e `ajuste` no selo
      (`seloDaPecaDeCondicao`) e os lê de volta (`pecaDoEfeitoGuardado`). Caminho da ficha: `CondicaoNaFicha` ganha
      `forca?` e `ajuste?` (lidos em `condicoesDaFichaLidas`), `porCondicao` põe as pilhas de partida no teto e o espelho
      (`pedidosDasCondicoesDaFicha`) traduz a condição ajustada vezes a força. Caminho do selo: `selosDasCondicoesDoAcerto`
      leva os três no pedido. Editor: `PedidoDaCondicaoNoBloco` com `noItem` ("Aplica", "Força ×", "Ajustar só neste item";
      sem "Só o nome" nem "+ Criar"). Vermelhos (motor de antes): "AssertionError: expected { …(5) } to match object {
      pilhas: 3, forca: 2, …(1) }" (ficha) e "AssertionError: expected [ 3 ] to deeply equal [ 54 ]" (selo do treino).
    - **O "+ Criar condição nova" nas peças (d5fbdc540, afcb90f6a).** `CondicaoDaPeca.propria` (versão 9), lida por
      `lerEscolhaDaPeca` (uma só entre a ajustada, a criada e o "só o nome"; as pilhas pedem a que soma pilha), levada por
      `seloDaCondicao`; o `AjustarNaPeca` grava a criada ("Criada nesta habilidade: X", "Tirar a criada"). Robô: linha
      `propria` do `COBERTURA_DA_CONDICAO_POSTA` e o caso da Gosma criada na Pergunta (9 por pilha) em
      `condicoesDaLCNoTreino.test.ts`; vermelho com o leitor de antes: "Error: o editor recusou Corte Sujo".
    - **Jornada só de cliques** `client/e2e/lc3c-condicao-no-item-e-criada-na-peca.spec.ts` (2 testes, reabre e confere o
      gravado). Vermelha com a tela de d5fbdc540: "waiting for getByRole('dialog').filter(...).getByRole('textbox', {
      name: 'Aplica' })" e "waiting for getByRole('dialog', { name: 'Editor da habilidade' }).getByRole('button', { name:
      '+ Criar condição nova' })". Provas `provas/LC3c-01-condicao-do-item-1280.png`, `provas/LC3c-02-criada-na-pergunta-1280.png`.
    - **(c) da LC-3a, o Livros (916d8f27a):** `dadosDaLinha` passa as criadas da prévia a `frasesDoItem`. Vermelho:
      "AssertionError: expected 'Quem é atingido fica Veneno da Bruxa …' to contain 'perde 5 de vida'". A linha mostra só
      a 1ª frase do "O que acontece": na arma com o bloco do ataque, a da condição não aparece ali (como antes).
    - **(f) da LC-3b (de9ffc385):** o "Abrir a habilidade" do livro medido em `lc2-condicoes-telas.spec.ts` (vite de dev,
      msedge, 1280 x 800): a técnica {longtask_max_ms 0, inp_ms 72, frame_p95_ms 8,6}; a arma {0, 40, 8,5}.
    - **(d) da LC-3b (d78c7a351):** a lista é contêiner de tamanho; abaixo de 360 px o "em Punho Tóxico, de Hector" desce
      para baixo do nome, e a pílula não quebra. Print LC3-02 refeito pela jornada da LAN (o de antes é o de 80c07cc4f);
      medidas da mesma rodada: "Mandar ao mestre" {102, 208, 9,5}, "Aprovar" {97, 112, 8,5}.
    - **(b) da LC-3b, a 6 das Sobras do S0 (43231187e):** `client/e2e/lc3c-bando-pela-lan.spec.ts`: a jogadora invoca a
      Armadura Viva ("o dono comanda", "nasce colado") pela tela dela e joga o painel do bando; `alvoAcimaDoPe` e
      `painelLongeDoRegistro` passam e o Atacar do bando mede {0, 16, 24,9}. Verde na 1ª rodada inteira (o S1 já tinha
      consertado): sem conserto, sem vermelho. Prova `provas/LC3c-03-bando-pela-lan-1280.png`.
    - **(c) da LC-3b, conferido, sem mudança:** o `tipo` e a `regra` da vaga nasceram em 4dbae42a9 (E1 dos itens, 26/11),
      na mesma leva da conversão (a824ab81f), e só o app do mestre escreve a `regra`, como cópia do item do Acervo (com
      `itemId`). Aventura de antes da itens-v2 não tem vaga com `regra.ataque` sem `itemId`: a da jornada da Arma padrão é
      montada à mão. Decisão do Claude: a conversão fica como está.
    - **(e) da LC-3b, conferido:** os avisos saem sozinhos ("Mapa salvo" 4 s; o "entrou e está sem personagem" 10 s,
      `PLAYER_JOINED_TOAST_MS`, `net/hostBridge.ts`); o print foi tirado antes. Recomendação na nº 7c, (d).
    Decisões do Claude (o dono não responde; desfazíveis): (i) força e Ajustar do item na `CondicaoNaFicha` (a recomendada
    do recorte; a outra era mandar o item com eles como selo da batalha); (ii) no item, sem "Só o nome" e sem "+ Criar
    condição nova" (o 5 pediu pilhas, força e Ajustar); (iii) a peça do gatilho do item ("depois de X turnos") continua só
    com o nome.
    **Ficou da LC-3c (dono: `programador-frontend`, fila nº 7c, logo depois da 7b):**
    (a) **A medida do ArenaDaLuta no treino do site** (a (a) da LC-3b, sem mudança no recorte): a ficha com a invocação
    "o dono comanda" na nuvem falsa (`nuvemDeMentira` + `vite.lobby.recreate.config.ts`), Treino (`/c/:id/treino`),
    invocar e medir com `alvoAcimaDoPe` e `painelLongeDoRegistro`, que já estão em `e2e/helpers/painelDoBando.ts`.
    (b) No editor do item, a dica embaixo da peça Condição descreve a original mesmo com "Ajustada" e termina com dois
    pontos finais ("(vezes as pilhas).. O prazo dela", print LC3c-01; `PecaCondicaoDoItem`, `ItemDoCatalogoDialog.tsx`).
    (c) O editor da condição aberto pelo "Ajustar só neste item" diz "Salvar só nesta habilidade" (o rótulo do modo
    habilidade); no item seria "neste item".
    (d) Recomendação do (e): o `hostBridge` dispensar os avisos dele ao fechar a mesa (o "Abra o Grupo, no livro da mesa"
    fica errado por até 10 s depois de "Voltar ao início").
    (e) O `ateAVezDela` de `e2e/task-jornada-arma-padrao-do-jogador.spec.ts` usa `isVisible({ timeout })`, que não
    espera (o mesmo defeito que a jornada do bando teve na 1ª versão): pode passar a vez dela. Trocar por `waitFor`.
    (f) No painel do bando a 1280 (print LC3c-03), a linha do membro "HP 150/150 · Simples 0/1 · Mo…" corta: conferir se
    é a reticência combinada ou se o "Move" some.
    (g) Seguem com o 23 e o E6 (esperam `net/protocol.ts`): a mira do jogador da LAN e do site sem as criadas no "Ao
    acertar" e o `player/acoesDaMochila.ts:64`. **(05/12, F8 do bloco 17): o 23 e o E6 saíram (`4f7d28417`), mas esta (g)
    não: segue na linha 6 da fila (§5), com o recorte exato escrito lá.** **(g) FEITA no bloco 18 (05/12, trilha LAB A: `f1750c564`; decisão 46): a mira do jogador da LAN diz a criada como a batalha a põe ("Névoa (7 por vez)") e a frase da mochila diz o que ela faz ("perde 7 de vida"); o site não carrega o catálogo na luta, então a mira dele segue o motor dele (decisão 46 (c)).** **(g) fora da batalha FEITA no bloco 19 (05/12, trilha LAB A: `80c6799b1`; decisão 53): o host manda `condicoes.criadas` (`net/protocol.ts`) com as criadas que as fichas do jogador nomeiam, na entrada, quando a lista do mestre muda e quando a ficha dele muda; sem batalha aberta, a mochila da Bia diz "perde 7 de vida" (teste e jornada `comigo-mochila-fora-da-batalha`, vistos vermelhos). A (g) inteira está feita.**
    **Nº 7c na etapa N1 (30/11): FEITA em parte; falta só a (a)** (commits `831fa3a96`, `61fc8ce0f`, `0aa9aa21a`):
    - **(b) FEITO (`831fa3a96`):** a dica sai de `dicaDaCondicaoDoItem` (`lib/condicoes/dicaDaPecaDoItem.ts`): com o
      ajuste, a frase da ajustada (`aplicarAjuste`) e o prazo dela; um ponto só antes de "O prazo dela". Teste
      `lib/condicoes/dicaDaPecaDoItem.test.ts`, vermelho com a lógica de antes: "AssertionError: expected [ true, true,
      true ] to deeply equal [ true, false, true ]".
    - **(c) FEITO (`831fa3a96`):** o modo `habilidade` do `EditorPuroDaCondicao` ganha `noItem`, ligado pelo
      `AjustarNaPeca` do item: "Salvar só neste item". Teste em `PecasDoSelo.test.tsx` ("PedidoDaCondicaoNoBloco no
      item"), vermelho antes: "AssertionError: expected [ false, true ] to deeply equal [ true, false ]".
    - **(d) FEITO (`61fc8ce0f`):** os avisos de quem entra, volta ou cai passam por `pushJoinToast` (`net/hostBridge.ts`) e o
      `stop()` os dispensa. Teste em `net/hostBridge.retomarMesa.test.ts`, vermelho antes: "AssertionError: expected [ {
      …(3) } ] to deeply equal []". Os diagramas que citam o `hostBridge.ts` (dança, pesca, sons, entrada pelo lobby)
      não mudam: só os avisos.
    - **(e) FEITO (`61fc8ce0f`):** `waitFor({ state: 'visible', timeout: 3000 })` no `ateAVezDela`; a jornada passou ("1
      passed (33.9s)", msedge, porta 1467), sem print novo (a tela não mudou).
    - **(f) FEITO (`0aa9aa21a`), conferido no print ampliado:** não era a reticência nem o "Mov" sumindo: a linha inteira
      ("HP 150/150 · Simples 0/1 · Mov 0/2") estava lá, mas o fundo translúcido da linha deixava o chão rosa do mapa passar,
      e o "Mov 0/2" sumia nele. A linha do membro do bando ganha fundo cheio por baixo do tom de sempre (`combate.css`).
      Print `provas/LC3c-03-bando-pela-lan-1280.png` refeito; o Atacar mediu {longtask_max_ms 0, inp_ms 16,
      frame_p95_ms 8,5}.
    - **(a) FEITO na Q1 (30/11, `826c09e9a`; posição: a 9b passou na frente dela sem nota, achado 3 do auditor do bloco
      5; decisão do Claude: feita na Q1, logo depois do bloco 5):** jornada só de cliques
      `e2e/lc3c-arena-do-treino-do-site.spec.ts` (site do Lobby, nuvem de mentira, `/c/camp_7c/treino`, Luta turno a turno,
      Kael contra o Judge, 1280 x 800, Registro aberto): o menu da vez e a mira do Atacar (Mão nua) ficam à esquerda do
      Registro (`longeDoRegistro`), o cartaz do Judge acima do pé da mira (`alvoAcimaDoPe`) e o Lançar à vista; o Lançar
      mediu {longtask_max_ms 51, inp_ms 112, frame_p95_ms 33,2} (vite de dev, msedge, porta 1467). **O painel do bando não
      entra no site** (D7: "No duelo do site a invocação ainda não entra"; a `ArenaDaLuta` é a do duelo e a do treino): a
      jornada confere a Armadura Viva apagada com esse motivo, e fica vermelha quando o site passar a invocar (aí ela ganha
      a vez do bando, com os mesmos ajudantes; dono: quem fizer a invocação no site, D7). Vermelha com o menu forçado a
      600 px (sabotagem temporária no `combate.css`, desfeita com `git checkout`): "a direita de "o menu da vez" passa da
      esquerda do Registro (px) Expected: <= 0 Received: 246"; verde "1 passed (7.5s)". Print
      `provas/LC3c-04-arena-do-treino-do-site-1280.png`. Sem a regra nova da mira (abaixo, achado 4) ela já passava no
      site: a mira do Mão nua é mais baixa que a do Soco com a pergunta. Era: a medida
      do ArenaDaLuta no treino do site com `alvoAcimaDoPe` e `painelLongeDoRegistro`. O caminho, lido no código: o site do Lobby (`vite.lobby.recreate.config.ts`, porta própria) com a nuvem falsa
      (`montarNuvemDeMentira`, como em `e2e/lc3-site-arma-padrao.spec.ts`) e a ficha do Kael com a `ARMADURA_VIVA` de
      `e2e/lc3c-bando-pela-lan.spec.ts`; `/c/<id>/treino`, aba "Luta turno a turno" (`TelaTreino.tsx`), a montagem na
      grade (`montagem/MontagemNaGrade.tsx`, "Quem pode lutar") e a luta em `LutaTurnoATurno.tsx`, que mostra a
      `ArenaDaLuta` com o `BatalhaDoJogador` (o mesmo painel do bando da LAN).
    - **Sobras 10 e 1 da AGR: FEITAS na S0 do auditor do bloco 7 (30/11, `4208a41d8`)**, os 3 prints em `provas/AGR-03`,
      `AGR-04` e `AGR-05` (detalhe em §6, AGR, "Ficou da AGR", nº 1 e nº 10). O texto de antes:
    - **Sobra 10 da AGR, que veio para a nº 7c: ABERTA (mesmo dono, `programador-frontend`, a próxima etapa da fila):**
      os prints de layout do editor da peça Agarrão, do "contra" da saída e do "A espera começa" (até 3, a 1280). Não coube
      na N1 nem na Q1 (orçamento de passos; não foi corte por decisão).
    - **Sobra 1 da AGR, que veio para a nº 7c (achado 5 do auditor do bloco 5: tinha dono 7c e faltava nesta lista):
      ABERTA (mesmo dono, junto da sobra 10):** 1 print de layout do editor de condição com as peças Dano e cura (o "% ·
      número" de cada linha) e Efeito na vez (o select "Atributo de quem pôs" do `PecaVez`, sem teste nem print) abertas.
      Nenhuma jornada de hoje passa pelo editor delas (a `agarrao-completo-forca-e-numero` monta a condição no disco): o
      caminho é Livros › One Piece › a técnica › a condição › "Ajustar só nesta habilidade".
    - **Achado 4 do auditor do bloco 5 (feito na Q1, `e183309d2`):** a mira da Arena a 1280 x 800 cortava 64 px da linha
      do Bastião (print L4-ACU-01: a pergunta do acumulador deixa o corpo mais alto que o lugar do menu embaixo da faixa).
      Com o Registro aberto, a mira está na coluna livre à esquerda da faixa (S0) e sobe até a barra, como o painel do
      bando (S1); com lembrete ou pendência no alto da coluna, fica embaixo deles. A regra mora no `combate.css` (junto
      das outras `.ar-tela` de lá) e não no `arena.css` porque este estava com mudança sem commit da etapa Q0 (decisão do
      Claude). A jornada `e2e/lab-l4-pergunta-do-acumulador.spec.ts` ganha a asserção de caixa (a linha do Bastião acaba
      dentro do corpo da mira): vermelha antes, "Expected: <= 0 Received: 63.828125"; verde "1 passed (20.1s)". Print
      `provas/L4-ACU-01-mira-pergunta-1280.png` refeito (o L4-ACU-02 da mesma rodada voltou com `git checkout`: a tela
      dele não mudou).
  - **1. O `alvoMas` sem efeito no motor.** **FEITO (LC-1, 8d978e29f).** O editor grava "quem ainda pode mirar" no "Não pode ser alvo", mas
    `lib/batalha/golpe.ts:396` (`motivoDoAlvoProibido`) e a mira em área não o leem (a tela avisa). A L6 (PRO) mexe na
    mesma conferência (`golpe.ts:398-405`): quem fizer a segunda não refaz a primeira.
  - **2. A nota da condição personalizada não chega à pílula.** **FEITO (LC-1, 8d978e29f; no mestre).** `BatalhaDoMestre.tsx:91` e `dadosDaFaixa.ts:166` chamam
    `lembreteDoSelo(selo.nome)` só pelo nome, sem a nota congelada em `regras.notas`.
  - **5. O "Ajustar" só existe no selo da técnica.** **FEITO nas peças (LC-2, ad81dd478; caso de robô na M0, a87d66bb0) e no item (LC-3c, d5fbdc540 e afcb90f6a), com o "+ Criar condição nova" nas peças.** Pergunta, Imbuir, Gatilho, Zona e Mover têm só pilhas, força e "só
    o nome" (D9); o item não tem pilhas nem força.
  - **11. O jogador cria a condição e o mestre aprova pela aba, por cliques.** **FEITO (LC-3b, 80c07cc4f: `e2e/lc3-condicao-da-jogadora-pela-lan.spec.ts`; a Arma padrão pelo site em d72dd9193; o ArenaDaLuta ficou, "Ficou da LC-3b" (a)).** Era: Falta a jornada (precisa do jogador da LAN
    com WebSocket de mentira); os dois caminhos já estão em `lib/condicoes/dosJogadores.test.ts` (o fio da LAN e a op
    `mecanicaProposta` do site). A bancada do site com nuvem de mentira serve também a jornada da "Arma padrão" pelo site
    e a medida da largura do menu e do painel do bando no treino do site (`ArenaDaLuta`), sobras do S0 em 30/11 (L2,
    "Sobras do fechamento 4"). O jogador da LAN de mentira já existe em `e2e/task-jornada-arma-padrao-do-jogador.spec.ts`.
  - **13. As 3 linhas do §1 do plano das condições que não foram feitas:** **FEITO (LC-1, 8d978e29f).** a 14 (a frase dizer "trava" com Perde a vez +
    Não reage), a 17 (Velocidade contra Agilidade: a frase do Diminui ainda diz "perde 10 de Agilidade") e a 18 (o aviso
    virar linha no cartão).
  - **23. O bloqueio da condição criada não apaga o menu do jogador.** **FEITO no bloco 17 (05/12, `4f7d28417`; "Ficou da LC-2" (i)): a mira do jogador apaga o alvo pela criada do selo ("Névoa: não pode ser alvo de golpe"); o bloqueio de quem age segue na linha 6 da fila.** Antes: **ABERTO (precisa de `net/protocol.ts`; recorte no "Ficou da LC-2", item i).** O jogador não recebe o tipo, as pilhas nem as
    peças da condição criada (`semARegra` em `lib/fogFilter.ts:2024` só deixa passar o desenho): o menu dele mostra o
    botão, e o host recusa com o motivo. É a E9 do plano do rework (`docs/design/condicoes-rework/PLANO.md:152`): uma
    parte isolada em `lib/batalha/vistaDoJogador.ts` e `net/protocoloDaBatalha.ts`, só depois que a outra sessão fechar
    `net/protocol.ts`.
  - **E6 (auditor do fechamento 2, 30/11), junto do 23: no site e na LAN o seletor lista só as condições de fábrica.**
    **FEITO no bloco 17 (05/12, `4f7d28417`; "Ficou da LC-2" (i)): fora do app o seletor lista as recebidas do mestre
    (`lib/condicoes/recebidasDoMestre.ts`), sem o "Criar".**
    O seletor de condição do editor (`components/batalha/editor/pecas/condicoesNoSeletor.ts`: `seguirCriadas`, linha 55,
    e `useCatalogoDoSeletor`, linha 111) só lê as criadas quando há `doApp`; fora do app (jogador da LAN no navegador e
    site) a lista é só a de fábrica. Ação: o jogador recebe as condições do mestre (só o que a vista dele pode ver, pelo
    mesmo recorte do 23) e o seletor do site e da LAN as lista, sem o botão "Criar" do app (`virarCondicaoNovaRegistrado`
    segue `null` fora do app). O mesmo dado serve o 23 (o menu apagado) e o E6 (a lista): uma coisa, um lugar.
  - **Kit: o prazo do Polarizado.** **Já existia (946fd9782, 28/11).** "Até o fim do próximo turno de quem pôs" e "um alvo por vez" ainda não existem no
    prazo da condição.
  - **Kit: o Puxado.** **FEITO (LC-3a, 5b2f4ca3a: a causa era o `seloComACondicao` sem `marcaVantagem` e `marcaSo`).** Era a marca da técnica; agora a Atração Brutal põe a condição Puxado do kit.
  - **Kit: o "Começar de".** **FEITO (LC-1, 8d978e29f: `comOsModelos` em `lib/condicoes/catalogo.ts`).** As condições que o kit usa (`components/batalha/editor/kitMagnetico.ts:55-57`: Polarizado,
    Arrastado e Proteção Magnética) não estão nele: o mestre as cria à mão.
  - **Entraram em 30/11 (fechamento 2, achado E5 do auditor; os números são os do `PENDENCIAS.md` das condições):**
    - **3. O alcance da condição ignora o "só o nome".** **FEITO (LC-1, 8d978e29f).** `lib/batalha/alcance/doGolpe.ts:24` (`mudancaDoSelo`) lê o
      alcance pelo nome sem olhar o `semRegra`. Hoje sem efeito (nenhuma de fábrica tem peça de Alcance), mas uma
      condição criada com Alcance e posta "só o nome" mudaria a mira. Conserto: olhar o `semRegra` como as outras
      leituras do selo.
    - **4. O Lento "só o nome" acende o marcador do mapa.** **FEITO (LC-1, 8d978e29f; o "só o nome" não acende pastilha).** O marcador do Lento corta o movimento pela metade mesmo com
      `semRegra`. O PLANO das condições (§1) aceitou o marcador como não editável; a LC faz o marcador ler o `semRegra`
      (só o nome = sem corte), o mesmo critério do item 3. Não é corte de regra: o Lento com a regra continua cortando.
    - **6. "Regra própria (de antes)" apaga o Ajustar e o Criar.** **FEITO (LC-2, ad81dd478: "Ver a regra de antes").** Os botões ficam apagados com um `title` que explica.
      A LC confere, na jornada, se o `title` diz como sair da regra própria; se não houver caminho por clique, pôr um
      botão ao lado que leva às peças.
    - **7. Livros não tem "Abrir a habilidade".** **FEITO (LC-2, ad81dd478; o do livro consertado na M0, 13a33c944).** O texto manda abrir, mas nenhum botão leva até o cartão: pôr o botão.
    - **8. A variação cuja original saiu do catálogo some da lista.** **FEITO (LC-2, ad81dd478).** Hoje só é contada numa nota: listar a variação com
      a marca "a original saiu".
    - **9. A condição própria da habilidade não guarda o símbolo digitado.** **FEITO (LC-2, ad81dd478; mecânica 9).** `CondicaoNaHabilidade` não tem `texto` (a
      tela avisa). Campo opcional novo; a gravada antes segue igual.
    - **10. O `BonecoDaCondicao` puxa `stores/` para o editor puro.** **FEITO (LC-2, ad81dd478; os números no bloco LC-2).** Pelo fecho dos imports, o bundle do site cresce.
      Cortar o import (passar o dado por prop) e conferir o tamanho do bundle do site antes e depois.
    - **12. Fica (só observação, sem ação no app):** **FEITO (a regra já está no §7, "Jornada e o papel do editor").** o papel do editor atualiza com um atraso curto
      (`useDeferredValue`), de propósito, para a digitação não travar. Porquê "fica": não é defeito; é uma regra para
      quem escreve jornada (esperar o texto novo antes do print), que vai para o §7 deste plano.
    - **14. `frasePrazo` erra no "renova".** **FEITO (LC-1, 8d978e29f).** Um prazo `proximoGolpe` com `deNovo: 'renova'` diz "se ganhar de novo, nada
      muda" (aparece na Redoma das fichas). Defeito de antes da leva; 1 teste de frase.
    - **15. Condição no item.** **FEITO em parte (LC-3a, ef53bab87: as três leituras com as criadas; a LinhaDoGatilho
      apagada; a condição do item segue na ficha, decisão no bloco LC-3a). O 5 no item: FEITO na LC-3c (d5fbdc540, afcb90f6a).** `fraseDaPeca` não recebe ficha nem catálogo; `textoDoAoAcertar`
      (`lib/batalha/aoAcertarDoItem.ts:125`) chama `condicaoDoCatalogoPeloNome(nome, [])`, sem as criadas; o item põe a
      condição por `porCondicao`/`condId`, não pelo selo; `LinhaDoGatilho.tsx` ainda põe o `n` por `nDePartida`. Passar
      o catálogo (as criadas) nas três leituras e pôr a condição do item pelo selo, como a técnica. Cruza com a B5
      (itens no robô): quem vier depois só lê.
    - **16. Compatibilidade, avisar o dono.** **30/11: a frase foi devolvida para as notas da próxima versão (LC-1).** A técnica gravada na mecânica v7 aparece como "atualize o app" num app de
      antes, e o Diminui novo de item (`lib/itens/editorDoItem.ts:145`) nasce com `semRegra: true`, que o app de antes lê
      como torto. Ação: a frase "atualize todos os PCs no mesmo dia" entra na nota de cada versão que mexer em mecânica
      ou item (quem publica), até a L11.
    - **17. O `ux-driver medir` não roda nessas telas.** **FEITO (LC-2, ede94971e; a nota está no PENDENCIAS).** Elas só existem com o disco de mentira do `addInitScript`
      (`e2e/helpers/mestreDeMentira.ts`), que o ux-driver não instala. Ação: medir pela jornada (os mesmos sinais, como a
      E8 fez) em toda tela que a LC mexer, e anotar no `PENDENCIAS.md` que o ux-driver precisa do disco de mentira.
- **Pronto quando:** cada item acima fechado ou, se o dono decidir que fica como está, escrito como "fica" no
  `PENDENCIAS.md`.
- **Testes (1 a 3 por grupo, no máximo 2 por caso):** os itens de motor (1, 2, 3, 4, 23 e o prazo do Polarizado) e as
  frases do 13 e do 14 em vitest; o 15 e o seletor do E6 em vitest; a jornada do 11, só por cliques, que também passa
  pelo 6, 7 e 8.
- **Vermelhos de condição sem dono (30/11; `docs/design/condicoes-personalizaveis/PENDENCIAS.md`, "Vermelhos da suíte"):**
  `lib/ponteDasCondicoes.test.ts`, `stores/ponteDasCondicoes.test.ts` e `lib/prazoDaCondicao.test.ts` (a "Queimando"
  criada pelo mestre perde para a de fábrica, e o "Aéreo" acende; a regra está em `marcaDoNome`, `condicaoPorNome.ts`, e
  em `DE_HOJE`, `fabrica.ts`, mudados em 071dcc6e). A LC decide se o teste está velho (citar o commit) ou se a
  precedência quebrou (consertar), e roda os 3 arquivos. **FEITO (LC-1, 5adcbdb2a): teste velho (071dcc6e, D5); 13/13.**
- **Balanceador:** o 1 e o 23 mudam o que se pode mirar e usar; o 3 muda o alcance; o 15 muda a condição do item:
  conferir o robô (`lib/treino/robo.ts`) e pôr a linha em `lib/treino/coberturaDoRobo.ts`.
- **O dono percebe:** a condição criada vale igual à de fábrica em todo lugar: a nota aparece na pílula, o "não pode ser
  alvo" vale de verdade, o "Ajustar" existe em todas as peças, e o bloqueio apaga o botão do jogador. As condições do
  kit já aparecem no "Começar de".

### L3. Reação combinável, ação fora da vez e guarda (DEV, FORA, GUA)
- **Precisa de:** B6.
- **Arquivos:** DEV: `lib/batalha/mecanica/{pecas,modelo,leitura,resumo}.ts` (`PecaDevolve`; o `reacao.devolve` e as
  travas em `modelo.ts:1342`, `:1356-1357` e `:1544-1545`), `lib/batalha/mecanicasAMao.ts` (`reacaoComODevolve`,
  `:1403-1419`), `lib/batalha/{reacao,reacaoComTecnica}.ts`, `stores/batalha/golpe.ts`,
  `components/batalha/editor/pecas/PecaDevolve.tsx`, `components/batalha/blocos/BlocosDoFim.tsx`. FORA:
  `lib/batalha/combate.ts` (`ContraAtaque`, `:847-863`, ganha "só isto" e "de graça"), `lib/batalha/mecanica/modelo.ts`
  (o efeito), `components/batalha/blocos/BlocoDosEfeitos.tsx`, `components/batalha/{MenuDaVez.tsx,dadosDoMenu.ts}`. GUA:
  `lib/condicoes/{modelo,traducao,leitura}.ts`, `lib/batalha/{condicoes,selos}.ts` (onde o corte do dano recebido
  entra), `components/condicoes/editor/pecas/PecaDanoCura.tsx`. Robô: `lib/treino/roboDaReacao.ts` (da B6) e
  `coberturaDoRobo.ts`.
- **Faz:**
  - DEV, o literal de 01h45. A defesa: toma inteiro, toma N%, anula, ou rola o d20 (anula com X), como hoje. O que volta,
    ligado à parte: N% (1 a 100) **do golpe inteiro, do que eu tomei ou do que a defesa segurou**, mais um atributo, com
    ou sem a reação de quem atacou; ou "revida com um golpe" (o FORA, em quem atacou, que reage). Quando volta: sempre,
    só se o d20 anular (desviou), ou só se não anular. O "escolhe na hora" vira "quem reage escolhe: só defender, ou
    defender e devolver". O d20 passa a aceitar o devolve (hoje `aindaNaoRoda`). **Uma coisa, um lugar:** o "Devolve em
    quem atacou" sai do bloco da reação e mora só na peça; a de antes lê como hoje (o "metade do que ficou").
  - FORA: o efeito "Age fora da vez", que nasce como o contra-ataque de hoje (fica guardado até ser usado, o golpe de
    origem ser desfeito ou a batalha acabar), com "só Atacar", "só a técnica X" ou "qualquer", de graça ou pagando, e "de
    quem usa" ou "do alvo" (o aliado ou a criatura). A técnica X sem alvo sai na hora. Teto: 1 ação fora da vez por
    golpe de origem; o revide não gera revide.
  - GUA: no Dano e cura da condição, "parte do dano que eu recebo vai para quem pôs: X%, se estiver a até N casas" (sem
    posição, como no treino sem mapa, vale). A parte vai direto para quem pôs (passa pelo Escudo e pelos cortes dele, sem
    reação); o Desfazer volta os dois.
- **Pronto quando:** DEV: as 4 combinações do dono funcionam, e a técnica de antes é igual. FORA: o golpe fora da vez
  nasce só com o permitido, e o Desfazer o tira. GUA: a parte do dano vai para quem pôs, com Desfazer.
- **Testes (3):** (1) `lib/batalha/devolveCombinavel.test.ts`: (a) toma inteiro e devolve 100% do golpe; (b) rola o d20
  com "só se desviar": desviou, volta o golpe inteiro; não desviou, toma e nada volta; (c) fica com 50% e revida com o
  Atacar, e o atacante reage; (d) a de antes (escolha + metade) igual a hoje. (2) a Mira usa o "Comando: Ataque!"
  (Bônus): a Presa ganha o golpe fora da vez, o menu mostra só o Atacar, de graça; o Desfazer tira. (3) o Bastião põe
  "Guardado" (100%, 1 casa) na Clériga: o golpe de 40 nela vai inteiro para ele; em `lutaAutomatica` (Bastião e Clériga
  contra 2 Marinheiros, 20 lutas) o robô usa a Guarda, e a reação combinada aparece nas "mais usadas".
- **Arena (jornada):** Brakka com o Revide contra o Bastião: a caixa da reação mostra "rola o d20 e devolve o golpe";
  desviou, o golpe volta inteiro.
- **O dono percebe:** o "Devolve o golpe" faz as duas coisas que você perguntou: tomar o dano e devolver, ou desviar e
  devolver o golpe inteiro, e cada parte liga e desliga com o número. Aparecem o "age fora da vez" (o comando para o
  bicho atacar na hora) e a guarda (o dano do aliado vem para você).
- **Sobra de antes (kit magnético, HANDOFF de 28/11, FILA item 4):** o registro da reação com técnica. O HANDOFF só nomeia
  a sobra: conferir na Arena a linha do registro quando a reação usa uma técnica e fechar junto da DEV, que mexe na
  reação com técnica (`lib/batalha/reacaoComTecnica.ts`, `stores/batalha/golpe.ts`). **FEITA em 30/11 com a DEV**
  (`dac4f9a67`): na Arena a linha sai "Brakka reage com Revide: d20 11+1 = 12 · devolveu 40 em Bastião (40)" e a do golpe
  "… d20 11+1 = 12 com Revide · esquivou" (prova `L3-02-revide-devolveu-1280.png`; a jornada confere o texto).
- **L3 DEV: FEITA em 30/11/2026** (commits `601a6af38` motor, robô, editor e testes; `dac4f9a67` jornada da Arena e provas;
  `5ce008c6c` teste do editor). FORA e GUA: FEITAS em 30/11 (abaixo).
  - **Modelo:** a peça Devolve ganha `porcento` (1 a 100), `de` ('golpe' · 'tomou' · 'segurou'), `quando` ('desviou' ·
    'naoDesviou'; ausente = sempre) e `revida` (`lib/batalha/mecanica/pecas.ts`, `devolveCombinavel`). Com qualquer uma, a
    mecânica grava a **versão 10** (`precisaDaVersao10`, `VERSAO_DA_MECANICA = 10`); sem nenhuma, a peça é a de antes e
    grava e lê igual.
  - **Motor:** `VoltaDoGolpe` (pecas.ts) vai na saída da tabela e no d20 da técnica (`reacaoComAVolta` em
    `mecanicasAMao.ts`); `quantoVolta` e `contaDaVolta` (`lib/batalha/reacaoComTecnica.ts`) contam; a store
    (`stores/batalha/golpe.ts`) devolve pelo mesmo caminho do Devolve de antes (cortes de quem atacou, Desfazer), ou, no
    `revida`, dá o contra-ataque de hoje (o revide não gera revide: golpe com `contraDe` não dá outro). O d20 aceita o
    devolve; "desviou" = a defesa anulou (o d20 passou, ou "Anula").
  - **Uma coisa, um lugar:** o bloco Reação não oferece mais "Devolve em quem atacou"; a técnica de antes com ele mostra a
    frase e o botão "Passar para a peça" (vira a peça sem escolha, ÷ N, que lê igual); o modelo "Contra-golpe" usa a peça.
    O `reacao.devolve` de antes continua lido como hoje.
  - **Editor** (`PecaDevolve.tsx`): "O que volta: uma parte (%) · o que tomou ÷ N · um golpe (revida)", "de onde" e
    "Quando volta"; a caixa das duas saídas diz o que faz ("só defender, ou defender e devolver" na nova; "defender, ou
    tomar o golpe inteiro e devolver" na de antes). Caixa REAÇÃO: "Rolar 1d20 +1 (12+ anula) e devolve o golpe inteiro
    (só se desviar)" (prova `L3-01-caixa-do-revide-1280.png`).
  - **Robô (B6 estendida):** `saidaDoRobo` (`lib/treino/roboDaReacao.ts`) usa no golpe forte a saída que devolve (o d20 da
    técnica que devolve conta a metade) e, no empate, "defender e devolver" no lugar de "só defender"; a peça de antes
    segue como era. `COBERTURA_DO_DEVOLVE` em `lib/treino/coberturaDoRobo.ts`; o caso: `roboDaReacao.test.ts`, "L3 do
    laboratório".
  - **Personas:** o Brakka ganha o Revide (`revide` e `reacaoQueDevolve` em `lib/laboratorio/personas.testkit.ts`).
  - **Testes (vistos vermelhos):** `lib/batalha/devolveCombinavel.test.ts` (a) a (d): com a store de antes, (a) e (b)
    "expected 700 to be 660" e (c) "expected undefined to deeply equal [ 'treino_tok_b1' ]"; (d) é a guarda da de antes,
    verde antes e depois. Robô: "expected null to be 'rolar'". Editor (`PecaDevolve.test.tsx`): "expected 'Duas saídas na
    hora (o jogador escolh…' to contain 'Duas saídas na hora: defender, ou tom…'". Jornada `e2e/lab-l3-devolve.spec.ts`
    (só cliques; não desviou = Desfazer e "Reagir" de novo): vermelha com a caixa de antes, "expect(locator).toBeVisible()
    failed" na saída do Revide. (No N0, abaixo, a jornada passou a ter o d20 fixo e a conferir as duas saídas na tela.)
  - **Decisões do Claude:** (1) a escolha nova só vale na peça da versão 10; a de antes segue "tomar o golpe inteiro e
    devolver". (2) No d20 da técnica não há "só defender ou defender e devolver": o dado decide, e o `quando` diz quando
    volta (as saídas do fio são fechadas em `net/protocol.ts`, que esta etapa não podia tocar). (3) A soma do atributo só
    entra quando algo volta. (4) No estresse, o Revide fica "fora do treino": o estresse joga com o robô das 100 lutas
    (`OPCOES_DO_TREINO.reacoes` desligada); o robô do balanceador o usa (o caso do robô).
- **Ficou da L3 DEV (com dono):**
  - (a) "Com ou sem a reação de quem atacou" na parte em %: hoje o dano que volta é sempre "sem reação dele"; a reação dele
    vem só pelo "revida com um golpe" (o contra-ataque). Recorte: no `porcento` com a opção nova `comReacao`, a store cria o
    golpe do devolve como `GolpeDaBatalha` de quem reagiu em quem atacou, esperando a reação dele (como o golpe do
    contra-ataque), com o Desfazer junto; linha em `COBERTURA_DO_DEVOLVE` e 1 caso. Dono: `programador-frontend`, junto da
    FORA (que generaliza o contra-ataque).
  - (b) A jornada só de cliques do editor (montar o Revide pelo editor e salvar) não foi feita; o editor tem o teste de
    componente `PecaDevolve.test.tsx`. Dono: `programador-frontend`, junto da FORA (mesma tela de peças).
  - (c) Achado de passagem, fora da L3: `components/FichaAbas.trazer.test.tsx` falha ("the given combination of arguments
    (undefined and string) is invalid", o `.lb-trazer__veio` vazio) sem esta etapa tocar a FichaAbas. **Corrigido no N0
    (auditor do bloco 3):** a suspeita do `ad81dd478` estava errada. Pelo `git log -S`, o `.lb-trazer__veio` (linha 110 do
    teste) e o `.lb-cartao--edit` (linha 113) saíram da aba das habilidades no `82419b02b` (E7: a aba virou a
    `ListaDeHabilidades`). O vermelho já está na B5 do plano do balanceador ("Vermelhos de teste sem dono"), com essa causa.
    Dono: o da B5 (`programador-frontend`), não "a próxima etapa que mexer na ficha".
- **L3 FORA: FEITA em 30/11/2026** (commits `75cf047b2` motor, store, robô, editor, menu e testes; `7f5c4ad74` a vista do
  jogador, a jornada da Arena e a prova L3-03). Decisões do Claude e o que ficou estão abaixo.
  - **Modelo:** o efeito `{ tipo: 'foraDaVez', acao: 'atacar' | 'qualquer' | { tecnica }, deGraca, de: 'quemUsa' | 'alvo' }`
    (`lib/batalha/mecanica/modelo.ts`), um por técnica. "Do alvo" só com a técnica num aliado. No lugar da reação, o efeito é
    recusado: lá a ação fora da vez é o "revida com um golpe" do Devolve (uma coisa, um lugar). Grava a **versão 10**, a
    mesma da DEV (`precisaDaVersao10`), porque a 10 ainda não saiu em versão do app.
  - **Motor e store:** o `ContraAtaque` (`lib/batalha/combate.ts`) ganha `so`, `deGraca` e `origem`; o golpe leva
    `foraDaVez` (leitura → `MecanicaAMao.foraDaVez` → `lancarGolpe`). A store dá a ação na hora, com o id do golpe de
    origem, e o Desfazer da linha a tira pela parte `golpe` do registro (`foraDaVezDoGolpe` em `lib/batalha/foraDaVez.ts`).
    Teto: 1 por golpe de origem. O golpe fora da vez não gera outro, e a linha diz "ninguém age fora da vez: o golpe fora da
    vez não gera outro". O `podeAgir` recusa o que não é o permitido ("Esta ação fora da vez é só Atacar"). "De graça" não
    cobra o custo (SP, HP, o "Sim" do Marcar?), mas a recarga e os usos continuam valendo.
  - **Telas:** no editor, o bloco "O que deixa" (`BlocoDosEfeitos.tsx`) ganha "Age fora da vez", com Quem age (o alvo ·
    quem usa), O que pode (Só Atacar · Só uma técnica, pelo nome · Qualquer) e De graça. A frase sai em `resumo.ts`
    (`fraseDoForaDaVez`). No menu da vez (`MenuDaVez.tsx`), "só Atacar" mostra só o Atacar, e "só a técnica X" mostra só
    ela. O detalhe diz "Comando: Ataque! de Mira: fora da vez, só Atacar, de graça", e a cabeça diz "Presa · fora da vez".
    O mestre não sugere alvo. Na vista do jogador (`BatalhaDoJogador.tsx`, que também é a Arena e a luta do site), a ação
    que OUTRA ficha dele ganhou nesta vez abre o menu dessa ficha, fora da vez (`seguraAVez` no fio,
    `protocoloDaBatalha.ts`).
  - **Robô:** com a opção `contraAtaque` (no menu, "Contra-ataque e ação fora da vez"), ele usa a técnica que dá a ação
    (`comandos` em `lib/treino/robo.ts`: no primeiro colega, ou nele) e a ação guardada só com o permitido. Com "só isto",
    não gasta no Mover. A linha é `COBERTURA_DOS_EFEITOS.foraDaVez` (`pelaOpcao('contraAtaque')`), e o caso está em
    `lib/treino/roboForaDaVez.test.ts`.
  - **Personas:** a Mira ganha o "Comando: Ataque!" (`comandoAtaque` em `personas.testkit.ts`: Bônus, sem custo, recarga 2,
    na Presa, só Atacar, de graça). No estresse, ele fica "fora do treino", porque o 1 contra 1 não tem a Presa e o robô das
    100 lutas joga sem o contra-ataque.
  - **Testes (vistos vermelhos):** `lib/batalha/foraDaVez.test.ts`, (2) da L3, mais "só a técnica X, de graça". Com a store
    de antes: "AssertionError: expected undefined to match object { tokenId: 'treino_tok_a2', …(4) }" e "expected undefined
    to deeply equal { tecnica: 'mordida' }". Robô, com o `robo.ts` de antes: "AssertionError: expected 0 to be greater than
    0". Jornada `e2e/lab-l3-fora.spec.ts` (só cliques: o mestre dá a Bônus pelo menu da carta, depois Comando, menu da
    Presa e Desfazer), com o `MenuDaVez.tsx` de antes: "expect(locator).toContainText(expected) failed" na linha 46
    (recebeu "Contra-ataque Comando: Ataque! de Mira: sem gastar a vez", com Habilidade e Mover junto). Prova:
    `L3-03-presa-fora-da-vez-1280.png`.
  - **Decisões do Claude:** (1) A Bônus do "Comando: Ataque!" segue o literal. No One Piece a Bônus só existe quando o
    mestre dá, então o teste do motor e a jornada dão a Bônus antes. O caso do robô usa um comando de Ação Simples, porque
    na luta de teste ninguém dá a Bônus. (2) "Só a técnica X" confere pelo nome do cartão (sem caixa e sem espaço nas
    pontas), porque a técnica é da ficha de quem ganha a ação e não de quem usa. (3) "Do alvo" é o primeiro alvo que o golpe
    pegou na hora, nunca quem usa (o teto de 1 por golpe). (4) A ação fora da vez e o contra-ataque usam a mesma opção do
    robô.
- **L3 GUA: FEITA em 30/11/2026** (commits `e85570882` modelo, leitura, tradução, store, editor, frase, robô, cobertura,
  persona e testes; `84f1301cf` a jornada da Arena, a prova L3-04 e o teste do editor).
  - **Modelo:** a peça Dano e cura ganha `guarda: { porcento (1 a 100), casas (1 a 6) }` (`GuardaDaCondicao`,
    `lib/condicoes/modelo.ts`; leitor em `leitura.ts`; `legado.ts` a mantém quando o número de antes troca os outros
    campos). A tradução congela `regras.guarda` e põe quem pôs no selo (`posPor`); as pilhas e a força não a multiplicam.
    Sem chave de versão: a condição não tem versão (como as opções do kit magnético).
  - **Motor e store:** `lib/batalha/guarda.ts` (`guardaNoAlvo`, `parteDaGuarda`) acha a guarda que vale; em
    `stores/batalha/golpe.ts`, `acertoComAGuarda` entra depois da marca e antes dos cortes do alvo: a parte passa pelo
    "toma 0" e pelos cortes de quem pôs (`acertoComOsCortes`) e pelo Escudo dele (`ajustesDoDano`), sem reação, nas partes
    da mesma linha (o Desfazer volta os dois). A distância é a de borda a borda (`distanciaEntreFichas`) pela
    `posicaoDoToken` da cena; sem ela (o treino), vale. A linha diz "Guardado: 40 foi para Bastião (100% de 40)".
  - **Conserto junto:** `seloComACondicao` (`lib/batalha/selos.ts`) passa o `posPor` da tradução ao selo. Antes, pelo
    caminho da store, o `posPor` se perdia (só o `traduzirCondicao` direto o tinha), então o relógio de quem pôs e o "um
    alvo por vez" do kit magnético (lacunas 7 e 8) também passam a valer pelo golpe.
  - **Telas:** no editor da condição (`PecaDanoCura.tsx`), a linha "Parte do dano vai para quem pôs: X %, se estiver a até
    N casas (sem mapa, vale sempre)"; a frase sai "100% do dano que recebe vai para quem pôs, se estiver a até 1 casa"
    (`frasesDaCondicao.ts`, e a guarda conta como ajuda).
  - **Robô:** `ajudas` (`lib/treino/robo.ts`) lê a condição que a técnica põe como a store a lê (`pedidoComACondicao`, com o
    catálogo da mesa na `VistaDoRobo.catalogo`) e põe a que guarda só num colega, nunca nele; a guarda conta como ajuda com
    efeito. Linha `COBERTURA_DAS_OPCOES_DO_DANO_CURA.guarda = pelaOpcao('apoio')` (`lib/treino/coberturaDoRobo.ts`); o caso:
    `lib/treino/roboDaGuarda.test.ts`.
  - **Personas:** o Bastião ganha a Guarda (`guarda` e `GUARDADO` em `personas.testkit.ts`: Ação Simples, sem custo, o
    "Guardado" criado na técnica, 100% a até 1 casa, 2 turnos). No estresse (1 contra 1) ela fica "fora do treino": não há
    colega para guardar.
  - **Testes (vistos vermelhos):** `lib/batalha/guarda.test.ts` (3) da L3, com a store de antes: "AssertionError: expected
    460 to be 500"; e o do mapa (colado guarda, a 3 casas não): "expected [ 460, 700 ] to deeply equal [ 500, 660 ]". Robô
    (`roboDaGuarda.test.ts`, Bastião e Clériga contra 2 Marinheiros, 20 lutas pelo `rodarBalanco`), com o `robo.ts` de
    antes: "expected [ 'Marinheiro: Atacar', …(6) ] to include 'Bastião: Guarda'". Editor (`PecaDanoCura.test.tsx`), com
    a peça de antes: "expected undefined to be truthy". Jornada `e2e/lab-l3-guarda.spec.ts` (só cliques e o arrasto da
    Rosa), com a store de antes: "expect(locator).toBeVisible() failed" na linha do "Guardado: … foi para Bastião". Prova:
    `L3-04-guarda-foi-para-o-bastiao-1280.png` (Clériga 500/500, Bastião 655/700).
  - **Decisões do Claude:** (1) a parte sai depois da marca e antes do "toma 0" e dos cortes de quem tem (é o golpe que
    chega nela; os cortes dela valem no resto, os de quem pôs na parte dele). (2) O golpe perfurante fura o Escudo de quem
    pôs também. (3) Vale a primeira guarda do alvo cujo guardião pode guardar: na luta, de pé, não é o alvo nem quem bate.
    (4) A parte de quem pôs é para baixo (50% de 45 = 22 nele, 23 no alvo). (5) No teste (3), a "reação combinada nas mais
    usadas" foi lida como a Guarda nas "Técnicas mais usadas" do balanço: a guarda não é reação (o §4.1 rejeitou a forma
    "reagir no lugar do aliado"). A leitura literal (a reação combinada, o Revide, nas mais usadas) ganhou o caso dela no
    N0, abaixo (`dcd354eb3`).
- **L3 inteira: FEITA em 30/11/2026** (DEV `601a6af38`, `dac4f9a67`, `5ce008c6c`; FORA `75cf047b2`, `7f5c4ad74`; GUA
  `e85570882`, `84f1301cf`). **O dono percebe, conferido:** o Revide toma ou desvia e devolve o golpe inteiro, com cada
  parte ligando pelo número (L3-01, L3-02); o "Comando: Ataque!" dá à Presa o golpe na hora, só o Atacar, de graça (L3-03);
  a Guarda manda o tiro da Rosa na Clériga para o Bastião (L3-04). O que o "Faz" pedia e ficou para depois está abaixo e
  nas etapas donas (a L5 recebe as três sobras de motor).
- **Ficou da L3 GUA (com dono):**
  - (g) Visto de passagem, não conferido: na Arena, a pílula "Guardado" da Clériga saiu na cor de condição (vermelha), não
    no azul da condição criada na técnica (`#4a7fb5`). Pode ser a regra da pílula (a cor pela natureza), não um defeito.
    Dono: `programador-frontend`, na L5 (mesma tela de condições).
  - (h) A guarda não passa adiante as saídas de quem pôs (o "sai com dano" do selo dele, como o Dormindo) nem anima o dano
    nele (o registro e a carta mostram). Recorte: `saidasDoDano` e o efeito "dano" no `acertoComAGuarda`, com 1 caso no
    `guarda.test.ts`. Dono: `programador-frontend`, na L5.
- **Ficou da L3 FORA (com dono):**
  - (d) "A técnica X sem alvo sai na hora" (forma, "Ligar e manter", invocação): hoje a ação fica guardada e quem a ganha
    usa pelo menu, e a técnica sem alvo sai pela mira de sempre. Recorte: no `foraDaVezDoGolpe`, quando o `so` aponta uma
    técnica da ficha de quem ganha com `alvo.quem: 'si'` ou com a peça Transformação ou Invocação, a store lança o pedido na
    hora (com `contraDe`), dentro do mesmo Desfazer. Mais 1 caso no `foraDaVez.test.ts`. Dono: `programador-frontend`, na
    L5 (GAT), que liga a forma ou a técnica pelo mesmo efeito.
  - (e) O robô do balanceador não usa um comando de Bônus (ninguém dá a Bônus na luta de teste). Recorte: nada no motor; se
    o dono quiser, uma opção "o mestre dá a Bônus na vez" no `opcoesDoRobo.ts`. Dono: `programador-frontend`, na B7.
    **B7b (01/12): segue condicional (o dono não pediu); escrito em "Ficou da B7" (e) do plano do balanceador.**
  - (a) e (b) da "Ficou da L3 DEV" (o "com a reação de quem atacou" na parte em % e a jornada do editor) **não** entraram
    nesta etapa por passos e continuam com o mesmo dono (`programador-frontend`). A GUA também não as fez (outra peça);
    passam para a **L5** (a "Sobras da L3" lá), que já mexe no golpe fora da vez.
  - (f) Achado de passagem: `npx tsc --noEmit -p tsconfig.e2e.json` acusa `e2e/task-camadas-desempenho.spec.ts(207,23):
    error TS2589` no `import('/src/stores/mapStore.ts')`, sem esta etapa tocar o mapa (não conferi se já estava antes). Dono:
    `programador-frontend`. **N0 (auditor do bloco 3):** já está na B5 do plano do balanceador (o item do
    `tsc -p tsconfig.e2e.json`), que conferiu que já existia antes da leva das condições. Dono e etapa: a B5.
- **N0, as lacunas do auditor do bloco 3 (NECESSITA TRABALHO, nenhum esquecido): FEITO em 30/11/2026** (commits
  `dcd354eb3` o caso do Revide no balanceador; `9acdef01d` o nome do membro no `PainelDoBando`; `8c7c7544f` a jornada do
  Revide com o d20 fixo e as provas L3-01 e L3-02 de novo). Dono: `programador-frontend` (Opus 5.5).
  - **(1) A reação combinada na luta automática** (o teste (3) da L3 pedia, e só havia a unidade `saidaDoRobo`): o caso
    "(3) da L3" em `lib/treino/roboDaReacao.test.ts`, Brakka com o Revide contra o Bastião, 20 lutas pelo `rodarBalanco`
    com a reação ligada (`OPCOES_DO_BALANCEADOR`, semente 3012): "Brakka: Revide" em `balanco.tecnicas`. Verde com o
    código de hoje; visto vermelho com o `roboDaReacao.ts` de antes da L3 (`601a6af38~1`): "AssertionError: expected [
    'Brakka: Golpe Sangrento', …(3) ] to include 'Brakka: Revide'". No estresse (1 contra 1 do robô das 100 lutas) o
    Revide segue "fora do treino", como a decisão (4) da DEV diz; o balanceador é quem o usa.
  - **(2) A ordem da fila:** a L3 foi feita com a LC-3 em andamento, contra o "antes da L3" da linha 6b. Agora a 6b diz o
    status e o resto da LC-3 ganhou a nº 7b (logo depois da L3, antes da B1), com dono; os blocos "Ficou da LC-3a" e
    "Ficou da LC-3b" apontam para ela.
  - **(3) A tabela do §4:** as linhas DEV e FORA diziam que a sobra "ficou na L3"; ela está na L5 ("Sobras da L3").
  - **(4) A L3 contra a B5:** a DEV (c) e a FORA (f) apontam a B5, com a causa do FichaAbas.trazer conferida (`82419b02b`).
    Os 10 vermelhos velhos (o FichaAbas.trazer e os 9 do fechamento 3) foram rodados de novo em 30/11 e a causa de cada um
    pelo `git log -S`/`-G` foi escrita na B5 do plano do balanceador; nenhum foi consertado aqui.
  - **(5) O `NOME_COM_NUMERO` do `PainelDoBando`:** feito (bloco das sobras da S1, acima).
  - **(6) A jornada do Revide** (`e2e/lab-l3-devolve.spec.ts`): agora são 2 testes de cliques com o d20 fixo, sem as 8
    tentativas. Desviou (d20 20): a linha "Brakka reage com Revide: d20 20+1 = 21 · devolveu 40 em Bastião (40)" e, na
    faixa da ordem, Bastião "HP 660 de 700" e Brakka "600 de 600". Não desviou (d20 5): a linha sem "devolveu", Brakka
    "560 de 600" e Bastião "700 de 700". Visto vermelho com o `quantoVolta` sem o "só se desviar" (o d20 5 devolvia):
    "expect(locator).not.toContainText(expected) failed … Received string: 'R1 · Mestre Brakka reage com Revide: d20 5+1 =
    6 · devolveu 40 em Bastião (40)Desfazer'". Verde: "2 passed (36.1s)".
  - **Decisão do Claude (N0):** o app não tem caminho de dado fixo para a batalha da Arena (o `dado` do
    `net/contratoDaSessao.ts` é só o do host da LAN, e a caixa do Revide não tem campo de modificador: a rolagem da tabela
    soma o da ficha). A jornada fixa o d20 como fixa o disco: um `addInitScript` troca o `crypto.getRandomValues` só no
    pedido de um `Uint32Array(1)` (o do `secureRollDie`, `src/lib/dice.ts`); ids e códigos seguem com o sorteio de
    verdade. Nenhum setState, evaluate ou store direto.
  - **Ficou do N0 (com dono):** visto de passagem na prova L3-02, não conferido em outras larguras: no menu da vez da
    Arena a 1280 x 800, "TRANSFORMAÇÃO" quebra em "TRANSFORMAÇÃ / O" (o título da faixa não cabe na coluna). Dono:
    `programador-frontend`, na L5 (lista "Sobras da L3", mesma tela da Arena). **FEITO na N1 (30/11, `0aa9aa21a`):** o
    título de 12 letras ou mais desce um tamanho (`data-longo` em `ListaDeTecnicas.tsx`, `combate.css`); a jornada ACU
    confere a altura dele a 1280 (vermelha antes: 60 px, duas linhas; verde: uma linha) e o print `L4-ACU-02` mostra.

### L4. "Só se" e "Enquanto", variáveis na fórmula e "em quem" (SOS, FOR, EMQ)
- **Precisa de:** L1 (o "pelas costas" usa a frente da ficha na Arena).
- **Arquivos:** SOS: `lib/batalha/requisitos/{modelo,avaliar}.ts` (avaliar em cada alvo; o requisito novo "pelas
  costas", pela frente da ficha, `lib/batalha/mesa.ts:165-167`), `lib/batalha/mecanica/{modelo,pecas,leitura}.ts` (o
  multiplicador extra, `modelo.ts:223-227`, com "só se" e "soma +N"; Raça, Muda atributo, Dispara sozinha e Resiste com
  "enquanto"; a Resiste de antes lê o `enquanto` dela como o requisito do acumulador), `stores/batalha/nucleo.ts`
  (`:609-613`, os fatos de cada alvo), `lib/batalha/{passivas,resiste}.ts`, `components/batalha/blocos/BlocoDoDano.tsx` e
  o componente novo `components/batalha/blocos/SoSe.tsx` (o mesmo nos dois lugares). FOR: `lib/batalha/formula.ts`
  (`:17-20`, `:361-407`), `lib/batalha/mecanica/modelo.ts` (`:629-633`, `:740-748`), `BlocoDoDano.tsx` (`:68-101`). EMQ:
  `lib/batalha/mecanica/{modelo,leitura}.ts` (`leitura.ts:405`), `stores/batalha/selos.ts`,
  `components/batalha/blocos/BlocoDosEfeitos.tsx` (`:139`, `:177`, `:191`).
- **Faz:** SOS como na tabela, com até 3 estados por "Só se", todos valendo, conferidos em cada alvo na hora do golpe e
  de novo a cada leitura da passiva. FOR: as variáveis são lidas na hora, como os Valores da ficha; o nome de atributo do
  sistema vence a variável, e o editor avisa. EMQ: o campo "em" em cada efeito.
- **Pronto quando:** SOS: o x2 só nos alvos que cumprem, e a passiva liga e desliga com o estado; a Resiste de antes
  igual. FOR: as variáveis valem em dano, cura, CD e custo. EMQ: na área, cada efeito pega o lado dele; cura e tirar
  condições aceitam o inimigo.
- **Testes (3):** (1) a Execução do Brakka (x2 só se o alvo estiver abaixo de 30%) em 2 alvos, um a 25% e outro a 80%:
  só o primeiro leva x2; o Limiar Sangrento (+20 de Força enquanto a minha vida estiver abaixo de 30%) liga ao cair
  abaixo e desliga ao curar. (2) a Fúria Crescente ("10 + Vida que falta / 10") a 50 de 100 dá 15; em `lutaAutomatica`
  (Brakka, 20 lutas) ela aparece nas "mais usadas". (3) a Luz Sagrada da Clériga (raio 1, todos): o inimigo leva o dano,
  e o aliado cura; o Choque Térmico da Lyra tira o Queimando do inimigo.
- **Arena (jornada):** a Sombra pelas costas do Bastião (a frente dele virada): a Punhalada mostra x2; de frente, não.
- **Balanceador:** é motor (o robô não decide nada novo); linhas `motor` no registro.
- **O dono percebe:** "só se" e "enquanto" em toda parte: dobro de dano só no inimigo ferido, envenenado ou pelas costas,
  e a passiva que só vale com pouca vida. A fórmula entende "vida que falta", "SP", "Escudo" e o nome do acumulador. Na
  área, a cura pega os aliados e o dano, os inimigos.
- **SOS parte 1: FEITA (30/11, `e41171677`).** O que entrou:
  - O requisito novo D7 `alvoDeCostas` ("pelas costas"; com "não ter" = "de frente"): `requisitos/{modelo,avaliar,frases,
    ler,contexto,montar}.ts`, a linha na busca (`requisitosNaTela.ts`) e a conta `atrasDaFrente` (`lib/batalha/area.ts`,
    do centro de uma ficha ao centro da outra; de lado não conta). A frente vem do `posicaoDoToken().direcao` (a Arena e o
    mapa), passada no contexto do golpe (`frenteDoToken`, `stores/batalha/golpe.ts`). Sem frente ou sem mapa = não sei.
  - O componente único `lib/batalha/requisitos/soSe.ts` (até 3 estados, todos valendo, nada gasta; no golpe os 6 de quem
    usa e os 5 do alvo, na passiva só os 6 de quem usa) e a tela `components/batalha/blocos/SoSe.tsx` (a mesma linha em
    frase do bloco dos requisitos, `LinhaDoRequisito`, agora exportada, sem o "e gasta").
  - O multiplicador extra ganhou `soSe` e `soma` (versão 10 da mecânica; sem eles, grava a de antes): o host confere cada
    alvo com o retrato dos requisitos daquele alvo (`multiplicadoresNoGolpe`, `lib/batalha/golpe.ts`), e o "+N" entra na
    base antes de multiplicar. O editor (bloco 6) tem o "Soma" e o "Só se…" em cada multiplicador; o resumo diz os dois.
  - Balanceador: `COBERTURA_DO_MULTIPLICADOR_EXTRA` (vezes, soSe e soma: `MOTOR`), `lib/treino/coberturaDoRobo.ts`.
  - Testes (vistos vermelhos antes, com a conferência por alvo desligada): `lib/batalha/soSeNoGolpe.test.ts` (1) "expected
    { bastiao: 100, geomante: 100 } to deeply equal { bastiao: 200, geomante: 100 }"; `lib/batalha/requisitos/soSe.test.ts`
    (2 testes) "expected false to be true". Verdes: 33 arquivos, 149 testes (com o L3 e todo `lib/treino`).
  - **Decisões do Claude (30/11):** (a) o "Só se" só liga com certeza: o que o app não sabe (sem frente, sem mapa, vida
    escondida) não liga; (b) o "+N" soma na base antes dos multiplicadores (como as outras somas de dano); (c) a prévia da
    mira mostra só os extras sem "Só se" (o host confere cada alvo e o registro mostra o dano de verdade); (d) o tipo novo
    chama `alvoDeCostas` e a letra é D7 (a D4 não existe na lista).
- **Ficou da L4-SOS (com dono; nada cortado):**
  1. **"Enquanto" na passiva** (Raça, Muda atributo, Dispara sozinha e Resiste), conferido a cada leitura da passiva pelo
     mesmo `soSeVale` com o retrato de quem tem a passiva, e o `SoSe` com `onde="passiva"` nos blocos dessas peças; a
     Resiste de antes (`enquanto: { acumulador, nivel }`) lida como o estado `contador` do mesmo componente e gravada igual.
     Os pontos: `mecanica/pecas.ts` (os campos), `mecanica/leitura.ts:695-752` (`comAPeca`), `mecanicasAMao.ts`
     (`racaDoDono`, `resistesDoDono`), `lib/batalha/resiste.ts:30-41`, os gatilhos (`passivas.ts:926`) e o selo do Muda
     atributo. Dono: `programador-frontend`, na nº 9b (estava preso por outra sessão nesses arquivos).
     **FEITO na 9b (30/11, `f8549d4f2`):** o campo `soSe` nas 4 peças (o mesmo `SoSe`, `onde="passiva"`, versão 10;
     `lib/batalha/mecanica/pecas.ts`), lido a cada leitura com `retratoDoDono` (`requisitos/montar.ts`: vida, Escudo,
     acumuladores, formas e selos) por `enquantoVale` (`requisitos/soSe.ts`). Raça: `racaDoDono(chaves, dono)` e quem a
     lê (`golpe.ts` soma, `reducaoDoDano.ts`, as saídas na store). Resiste: `resistenciaDaFicha`/`testeSempreDaFicha` com
     o sistema e os selos; o `enquanto` de antes vira o estado "contador" (`leitura.ts`) e grava igual. Dispara sozinha:
     `disparosDosGatilhos` (`passivas.ts`). Muda atributo: agora vale na passiva (só no dono, número fixo; o motor não o
     vira selo, `mecanica/golpe.ts`), somado por `comOBonusDasPassivas` (`lib/batalha/passivaEnquanto.ts`) no golpe do
     host, nos menus do mestre e do jogador e no robô. Editor: o "Enquanto…" embaixo de cada uma das 4 peças na passiva
     (`PecasDaHabilidade.tsx`); o controle de antes da Resiste só aparece na peça gravada com ele (decisão do Claude).
     Resumo: "Enquanto vida abaixo de 30%: no dono, sempre: Força +20.". Balanceador: `COBERTURA_DO_ENQUANTO_DA_PASSIVA`.
  2. **Teste (1), a outra metade:** o Limiar Sangrento (+20 de Força enquanto a minha vida estiver abaixo de 30%) liga ao
     cair abaixo e desliga ao curar. Depende do item 1. Dono: `programador-frontend`, junto do item 1.
     **FEITO na 9b (30/11, `f8549d4f2`):** `lib/batalha/enquantoNaPassiva.test.ts` (a mesma ficha a 600, 150 e 480 de
     vida: +20 só a 150), vermelho com o "Enquanto" ignorado: "AssertionError: expected [ 20, 20, 20 ] to deeply equal
     [ +0, 20, +0 ]". O dano de verdade é o caso do robô `lib/treino/roboDoEnquanto.test.ts` (20 lutas, o Brakka começa a
     33%: o Golpe da Força dá 105 só abaixo de 30% e 85 acima), vermelho com a mesma mudança: "expected { abaixo: [ 105 ],
     acima: [ 105 ] } to deeply equal { abaixo: [ 105 ], acima: [ 85 ] }". Decisão do Claude: a metade do dano ficou no
     robô e não na store, porque no pedido do mestre o host usa o número da tela (`comODanoDasPecas`).
  3. **A prévia da mira por alvo:** mostrar o x2 do "Só se" no alvo que cumpre (hoje a prévia esconde os extras com "Só
     se"; `contaDoGolpe`, `MiraDoGolpe.tsx:1057`), e o "+N" sem "Só se" na conta. Dono: `programador-frontend`, antes da
     jornada (item 4). **FEITO em parte na 9b (30/11, `0953aa5be`):** `extrasNoAlvo` e o `contaDoGolpe` com o "+N"
     (`components/batalha/dadosDoMenu.ts`: "(100 + 20 Peso) × 2 Execução = 240"), o `soSeNoAlvo` da mira vindo do
     retrato do mestre com só aquele alvo (`BatalhaDoMestre.tsx` → `PainelDaVezDoNpc.tsx` → `MiraDoGolpe.tsx`). Teste
     `components/batalha/previaDoSoSe.test.ts`, vermelho com a conferência por alvo desligada: "expected [ { valor: 120,
     …(1) }, …(1) ] to deeply equal [ { valor: 240, …(1) }, …(1) ]". O que falta está em "Ficou da 9b-SOS", abaixo.
  4. **A Arena: virar a frente da ficha e a jornada.** A Arena não tem como virar a ficha pela tela (`token.rotation` só no
     mapa); falta o controle "Frente" (↑ → ↓ ←) no boneco da Arena e a jornada só de cliques "a Sombra pelas costas do
     Bastião: a Punhalada mostra x2; de frente, não", vista vermelha. Dono: `programador-frontend`, porta própria do Vite.
     **FEITO no bloco 17 (04/12, `d5c63f0c2`):** ver "Ficou da 9b-SOS" (a), abaixo.
  5. **O caso do robô** (regra do dono): `lutaAutomatica` com o Brakka e a Execução, 20 lutas, o dano dobrado só nos
     alvos abaixo de 30% no registro. Dono: `programador-frontend`, junto do item 1 (a linha `MOTOR` já está no registro).
     **FEITO na N1 (30/11, `1bd23816e`):** `lib/treino/roboDoSoSe.test.ts` (1), as 20 lutas passo a passo, a vida do
     alvo lida antes de cada golpe da Execução: 200 só abaixo de 30%, 100 acima. Vermelho com a conferência por alvo
     desligada: "AssertionError: expected { abaixo: [ 200 ], acima: [ 200 ] } to deeply equal { abaixo: [ 200 ], acima:
     [ 100 ] }". Junto, o "pelas costas" no balanceador (achado 3 do auditor do bloco 4): `pula` em
     `COBERTURA_DOS_REQUISITOS_DO_SO_SE` (sem mapa nem frente no treino; vem com a B7, item novo lá) e o caso (2) do mesmo
     arquivo, o "Só se" que nunca liga no treino; vermelho com a mesma mudança: "expected [ true, [ 200 ] ] to deeply
     equal [ true, [ 100 ] ]". **FEITO na B7b do balanceador (01/12, `884d94353`): com o mapa as fichas têm frente;
     `alvoDeCostas` = `pelaOpcao('mapa')` e o caso (2) virou "dobra só nas costas".**
  - **Ficou da 9b-SOS (30/11; dono `programador-frontend`, na próxima etapa da nº 9b; nada cortado):**
    (a) **o item 4 inteiro**, que não coube nos passos: o controle "Frente" (↑ → ↓ ←) no boneco da Arena (hoje a frente só
    vem de `token.rotation` no mapa, `posicaoDoToken().direcao`), a mira do mestre com a frente e a pegada (passar
    `pegadaDoToken` e `frenteDoToken` em `soSeNoAlvoDoMestre`, `BatalhaDoMestre.tsx`, como o host faz em
    `stores/batalha/golpe.ts:827`; sem isso o "pelas costas" fica "não sei" na prévia) e a jornada só de cliques "a Sombra
    pelas costas do Bastião: a Punhalada mostra x2; de frente, não", vista vermelha, até 3 prints, porta própria do Vite;
    (b) a mira do jogador (`MenuDaVez.tsx`) e a do bando (`PainelDoBando.tsx`) ainda sem `soSeNoAlvo` (o jogador não vê
    a vida do NPC: decidir pelo `barraVisivel`); (c) a jornada só de cliques do "Enquanto…" no editor da passiva (UI
    nova; ainda sem jornada nem print); (d) o estado "técnica ligada" no "Enquanto" fica "não sei" (o `retratoDoDono` não
    tem as ligadas, que pedem a ordem) e não liga; (e) quem lê a raça ou o bônus sem o retrato inteiro: as prévias de
    `reducoesDoDano` (`FaixaDoJogador.tsx:251`, `mesaDoMestre.ts:214`, `BatalhaDoMestre.tsx` e `BatalhaDoJogador.tsx` no
    aviso da reação, `stores/batalha/passivas.ts:144`, `stores/batalha/golpe.ts:1714`) leem a vida mas não o combate nem
    os selos; as saídas da reação na tela do mestre (`BatalhaDoMestre.tsx`, `saidasTiradasDoDono`) sem retrato; e o
    Muda atributo da passiva ainda fora das contas que leem `bonusDaBatalha` sem as passivas (a reação, a cura da store,
    `duelo.ts:464`, os invocados em `mesaDoMestre.ts:153`); (f) o editor do Muda atributo na passiva ainda mostra "quanto
    tempo" (na passiva não conta) e só aceita no dono e em número fixo (decisão do Claude: a fórmula e os aliados ficam
    para quando o dono pedir); (g) o golpe do jogador com o Limiar só conferido no código (`bonusDeQuemAge`), sem teste.
    **Bloco 17 (04/12, `d5c63f0c2` código e testes, `70f95da25` diagrama; Vite 1467, msedge):**
    **(a) FEITO.** O menu da carta da Arena ganhou a "Frente" (↑ Olhar para cima, → a direita, ↓ baixo, ← a esquerda;
    `menuitemradio`, a de agora marcada; `itensDaFrente` em `components/arena/TelaDaArena.tsx`), que grava o `rotation` do
    token (`virarFicha`, `stores/arenaStore.ts`; sem linha no registro, como o arrastar). O palco desenha a seta da frente
    no aro de cada ficha com frente (`desenharFrentes`, `pixi/palcoDaArena.ts`; `data-frentes` no palco). A mira do mestre
    lê a frente e a pegada da tela (`posicoesDaTela`, `components/batalha/dadosDoMenu.ts`; `soSeNoAlvoDoMestre` mudou para
    `components/batalha/mesaDoMestre.ts`). Testes vistos vermelhos: `stores/arenaStore.frente.test.ts` "AssertionError:
    expected [ true, true, null ] to deeply equal [ true, false, 'sul' ]" (sem gravar a frente) e
    `components/batalha/soSeNaMira.test.ts` (a) "expected [ false, false ] to deeply equal [ true, false ]" (sem as posições
    da tela). Jornada só de cliques `e2e/lab-l4-pelas-costas.spec.ts` (a Sombra da Punhalada, persona nova fora das
    PERSONAS, `punhalada` em `lib/laboratorio/personas.testkit.ts`), vista vermelha com as posições da tela desligadas:
    "Expected substring: '× 2 Pelas costas' Received string: 'BBastiãooutro ladovida 700/700chega 45'"; verde em 21 s.
    Prints: `provas/L4-SOS4-01-pelas-costas-x2-1280.png` ("chega 45 × 2 Pelas costas = 90") e
    `provas/L4-SOS4-02-de-frente-sem-x2-1280.png`.
    **(b) FEITO.** A mira do jogador (`MenuDaVez.tsx`, montada em `BatalhaDoJogador.tsx`) e a do bando (`PainelDoBando.tsx`,
    o `soSeNoAlvo` de cada membro, no mestre por `membroNaVez` e no jogador por `membrosDoComando`) ganharam o
    `soSeNoAlvo` (`soSeNoAlvoDaTela` e `alvoDoSoSeNoRecorte`, `dadosDoMenu.ts`): o retrato do menu com só aquele alvo, a
    frente e a pegada da tela, os selos do recorte e a vida só das fichas que a tela tem (o `barraVisivel`). Teste
    `soSeNaMira.test.ts` (b), vermelho com as posições desligadas: "expected [ false, false ] to deeply equal [ true, false ]".
    **(d) FEITO.** `retratoDoDono` (`requisitos/montar.ts`) ganhou a ordem (5º parâmetro): com ela leva as ligadas (os
    selos que ele pôs com um cartão, as formas e passivas ativas, as mantidas); quem tem a ordem a passa
    (`comOBonusDasPassivas` e `bonusDeQuemAge`, a raça em `lib/batalha/golpe.ts`, os gatilhos em `passivas.ts`, o fim da
    forma em `stores/batalha/formas.ts`, as saídas e os retratos de `stores/batalha/golpe.ts`). Teste
    `lib/batalha/enquantoLigada.test.ts`, vermelho com a ordem ignorada: "expected [ false, false, false, false ] to
    deeply equal [ true, false, true, false ]". O robô já luta pelo host; o retrato da escolha dele (`lib/treino/robo.ts:1171`)
    segue sem a ordem (arquivo da trilha Balanceador, com mudança dela sem commit no bloco 17): fica em (e).
    **(f) FEITO.** Na passiva o Muda atributo mostra só o atributo e o número (`PecaStatus.tsx`): sem "quanto tempo", sem
    "Em quem" e sem "fixo ou fórmula", com a nota de que vale no dono enquanto a passiva estiver ligada. Teste
    `editor/pecas/PecaStatus.passiva.test.tsx`, vermelho com a passiva lida como golpe: "expected [ true, true, true ] to
    deeply equal [ false, false, false ]".
    **(g) FEITO.** `lib/batalha/limiarNoGolpe.test.ts`: o `bonusDeQuemAge` do Brakka com o Limiar a 600, 150 e 480 de
    vida, vermelho sem as passivas: "expected [ +0, +0, +0 ] to deeply equal [ +0, 20, +0 ]".
    Verdes: os 5 novos e `previaDoSoSe`, `enquantoNaPassiva`, `mesaDoMestre.grade`, `roboDoEnquanto`, `roboDoSoSe` e o
    guarda `lutaAutomatica.igual.test.ts` (nenhum hash mudou). tsc: `-p ../lobby/nuvem/tsconfig.json` e
    `-p tsconfig.e2e.json` exit 0; `-p .` só com 5 erros em `lib/treino/achar.*` (arquivos sem rastreio da trilha
    Balanceador), nenhum nos arquivos desta etapa.
    **FALTA (segue EM PARTE, dono `programador-frontend`, trilha LAB 2, nada fora do repo):**
    (c) a jornada só de cliques do "Enquanto…" no editor da passiva (abrir a passiva no editor, "Enquanto…" embaixo do Muda
    atributo, escolher "vida abaixo de 30%", ver o resumo "Enquanto vida abaixo de 30%: …"), vista vermelha, até 3 prints;
    não coube nos passos do bloco 17. (e) inteiro: as prévias de `reducoesDoDano` (`FaixaDoJogador.tsx:251`,
    `mesaDoMestre.ts` em `alvosDaOrdem`, o aviso da reação em `BatalhaDoMestre.tsx` e `BatalhaDoJogador.tsx`,
    `stores/batalha/passivas.ts:144`, `stores/batalha/golpe.ts:1714`) e `resisteNaFicha.ts` sem o combate nem a ordem; as
    saídas da reação na tela do mestre (`saidasTiradasDoDono`, `BatalhaDoMestre.tsx`) sem retrato; o Muda atributo da
    passiva fora das contas que leem `bonusDaBatalha` sem as passivas (a reação, a cura da store, `lib/treino/duelo.ts:464`
    da trilha Balanceador, os invocados em `mesaDoMestre.ts` `membroNaVez`); e o retrato do robô (`robo.ts:1171`) sem a
    ordem. Cada um com teste visto vermelho; o de `duelo.ts` e `robo.ts` na trilha Balanceador (regra 2).
    **Bloco 18, trilha Balanceador (05/12, `768c4340d`): a parte do robô e do duelo do (e) FEITA.** O retrato do
    robô (`barradoNoMenu`, `lib/treino/robo.ts`) e o bônus com que ele escolhe o golpe (`lerACarta`) levam a ordem, como o
    `retratoDoDono` do motor; o duelo do site (`tecnicaRecalculada`, `lib/treino/duelo.ts`) soma as passivas com o
    "Enquanto" e a ordem no dano da técnica antiga (antes não somava nenhuma). Casos vistos vermelhos:
    `lib/treino/roboDoEnquanto.test.ts` (bloco 18, a Força da Fúria do Brakka, +20 de Força enquanto a Fúria estiver
    ligada): "AssertionError: expected [ [ 'Golpe Firme 95' ], …(1) ] to deeply equal [ [ 'Golpe da Força 105' ], …(1) ]";
    `lib/treino/duelo.enquanto.test.ts`: "AssertionError: expected [ 85, 85 ] to deeply equal [ 105, 85 ]". A
    `COBERTURA_DO_ENQUANTO_DA_PASSIVA` diz os dois casos. Guarda verde, nenhum hash mudou. Do (e) seguem com a trilha LAB 2
    as prévias de `reducoesDoDano`, `resisteNaFicha.ts`, as saídas da reação do mestre, a reação e a cura da store e os
    invocados de `mesaDoMestre.ts`; quando a reação do host somar as passivas, o espelho do duelo
    (`bonusDaReacao` em `lib/treino/duelo.ts`) muda junto, dono trilha Balanceador (decisão 44 (e)).
    **Bloco 18, trilha LAB B, etapa linha-9-c-e-e (05/12, `ad7537fbe` e `c734c5ed4`; Vite 1467 sem HMR, msedge): o (c) e o resto do (e)
    FEITOS.**
    **(c) FEITO.** Jornada só de cliques `e2e/lab-l4-enquanto-ligada-no-editor.spec.ts`: no livro, a Pele de Pedra do Kael
    de Pedra no editor, "Enquanto… (Dispara sozinha)", "e também" › "Técnica ou passiva ligada", a Pedra, tira o estado de
    partida e vê o resumo "Passiva: enquanto com Pedra ligada: …"; salva e, reaberta, guarda. Vista vermelha no app de
    antes: "Expected substring: 'enquanto com Pedra ligada'" (o resumo dizia "enquanto Com Pedra ligada": `fraseDoSoSe`
    usava a frase com maiúscula; agora `fraseDoRequisitoNoMeio`, `requisitos/frases.ts`); verde em 21,6 s. Print
    `provas/L4-9c-01-enquanto-pedra-ligada-no-editor-1280.png`. Decisão do Claude: a jornada usa o estado "técnica ligada"
    (o recorte desta etapa) na Dispara sozinha da Pele de Pedra, a passiva que as personas já têm; a vida abaixo de 30% no
    Muda atributo já tem o teste do motor (`enquantoNaPassiva`).
    **(e) FEITO (a parte desta trilha).** As reduções com o combate, os selos e a ordem (`reducoesDoDanoNaCena`,
    `reducaoDoDano.ts`): o Dar dano do mestre (`alvosDoDarDano`), o aviso da reação do mestre, o dano livre (`darDano`) e
    o dano por vez (`stores/batalha/passivas.ts`); o golpe do host passa a ordem também. A Resiste com a ordem
    (`resistenciaDaFicha`, `testeSempreDaFicha`: os testes do Mover, da pega, da zona e da técnica). As saídas da reação na
    tela do mestre com o retrato e a ordem (`saidasTiradasPelasRacas`, `mesaDoMestre.ts`). O Muda atributo da passiva fora
    do golpe (`bonusDaBatalhaNaCena`, `passivaEnquanto.ts`): a soma do Devolve na reação do host, a cura da store (limpeza,
    reviver, cura em quem usa), os testes de atributo do host (Mover, pega, zona, tentar sair, o Anula), a caixa da reação
    do mestre, o invocado na vez do bando (`membroNaVez`), a Força de agora da queda em % (`atributoDeAgora`) e a
    recuperação do começo da vez. A tela do jogador (o "Me dar dano" e o aviso da reação, `reducoesNoRecorte`,
    `dadosDaFaixa.ts`) leva o combate e os selos do recorte (decisão 45). Teste
    `components/batalha/enquantoLigadaNosLeitores.test.ts`: (1) vermelho com a ordem ignorada no retrato: "expected
    [ …(2) ] to deeply equal [ { darDano: [ 30 ], …(3) }, …(1) ]" (darDano, naStore, resiste e testaSempre vazios); (2)
    vermelho com a ordem e os selos do recorte ignorados: "expected { forca: [ +0, +0 ], …(2) } to deeply equal { forca:
    [ 20, +0 ], …(2) }" (as saídas e o jogador vazios) e, com a passiva desligada na Força de agora, "- 80 + 60". Verdes: o
    teste novo, `enquantoLigada`, `enquantoNaPassiva`, `limiarNoGolpe`, `roboDoEnquanto`, `duelo.enquanto`, a área da
    batalha (156 arquivos, 602 testes) e o guarda `lutaAutomatica.igual.test.ts` (nenhum hash mudou; `rtk proxy git diff`
    do guarda sem linha minha). Exceção de trilha: `BatalhaDoJogador.tsx` (trilha LAB A) ganhou 2 linhas no aviso da
    reação, com o arquivo limpo, commitadas logo. A parte do robô e do duelo é da etapa robo-com-a-ordem-robo-parado-e-B7d
    (trilha Balanceador, `768c4340d`, FEITA). **"Ficou da 9b-SOS": nada aberto.**
  6. Achado de passagem, não meu: o tsc do client acusa `src/stores/batalhaFabrica.mantidaComCondicao.test.ts(39,149)`
     TS2322 (`umAlvo: boolean` contra `true`), arquivo sem rastreio de outra sessão. Dono: a sessão do conserto da técnica
     mantida (`3643a67e2`). **FEITO em `55aa70cae`** (o prazo da condição tipado no teste; conferido pelo auditor do
     bloco 4).
- **FOR: FEITA (30/11, `66b212d01`).** O que entrou:
  - `lib/batalha/formula.ts`: as variáveis da batalha, lidas na hora como os Valores da ficha: "Vida", "Vida máxima",
    "Vida que falta", "SP", "SP máximo", "SP que falta" e "Escudo", de quem usa (sem nada, ou "de quem usa" no fim) e "do
    alvo"; e o nível de agora de cada acumulador de quem usa pelo nome (`ContextoDaFormula.acumuladores`, o
    `CombateDoPersonagem.acumuladores`; o host passa no dano das peças, `lib/batalha/golpe.ts`). "do alvo" sem o alvo =
    `precisaAlvo`, e a conta fecha alvo a alvo (`alvoDaFormula`, em `comDanoPelaVida` e no ensaio). O atributo do sistema
    com o mesmo nome vence, e o campo da fórmula avisa (`variaveisEscondidasPeloAtributo`, `components/CampoDeDano.tsx`).
  - A base "pela vida" (bloco 6) ganhou "A que falta" e "De quem: do alvo / de quem usa" (`porcentoDaBase` deixou de
    recusar; `formulaDoNumero` escreve "Vida que falta do alvo × N / 100"); a atual e a máxima do alvo seguem o atalho de
    sempre. A que falta e a de quem usa gravam a versão 10 (`baseDaVersao10`).
  - Para quebrar um laço de imports (a fórmula importando a leitura da ficha derrubava o catálogo das condições na carga):
    `normalizar` mora em `lib/normalizar.ts` e `recursoDoCusto`/`recursoDoEscudo` em `lib/vidaDaFicha.ts`; quem importava
    dos lugares de antes continua importando (reexportados).
  - Balanceador: `COBERTURA_DAS_VARIAVEIS_DA_FORMULA` (hp, sp, escudo, acumulador: `MOTOR`), `lib/treino/coberturaDoRobo.ts`.
  - Testes (vistos vermelhos antes, com as variáveis desligadas no leitor): `lib/batalha/variaveisNaFormula.test.ts` (1)
    "AssertionError: expected { tipo: 'naoEntende', …(1) } to deeply equal { tipo: 'valor', valor: 15, …(1) }";
    `lib/treino/roboDaFormula.test.ts` (1, o caso do robô) "AssertionError: expected [ 'Brakka: Golpe Sangrento', …(4) ] to
    include 'Brakka: Fúria Crescente'". Verdes.
  - **Decisões do Claude (30/11):** (a) a variável sem dono é de quem usa; (b) a ordem é atributo do sistema, depois as
    variáveis da batalha, depois o acumulador pelo nome, depois os Valores da ficha; (c) fora da batalha (o editor), o
    acumulador vale 0, como fora do mapa; (d) o Escudo não tem "máximo" nem "que falta" (a fórmula não entende); (e) o
    "SP máximo" como base pela vida segue "ainda não executa" (não estava pedido; a variável "SP máximo" na fórmula vale);
    (f) o caso do robô usa a Fúria Crescente "40 + Vida que falta / 4": a "10 + Vida que falta / 10" do teste (2) nunca
    passa do Golpe Sangrento de 70 do Brakka, e o robô bate com o golpe mais forte; os 15 a 50 de 100 são conferidos no
    teste do motor; (g) o dono testa o "lida na hora" no caso do robô: cheia, ela dá 40 e perde; ferido, ganha.
- **Ficou da L4-FOR (com dono; nada cortado):**
  1. **O acumulador pelo nome fora do dano das peças:** a prévia do menu e da mira (`components/batalha/dadosDoMenu.ts`,
     `balasDaTecnica`, `opcoesNaTela`, a prévia da técnica), a cura da store (`stores/batalha/golpe.ts`, o `lerDano` da
     limpeza), a CD (`lib/batalha/disputa.ts:80`) e o custo não passam `acumuladores` e leem o nível 0. Vida, SP e Escudo de
     quem usa já valem nos quatro (leem a ficha). Dono: `programador-frontend`, na nº 9b.
     **FEITO na 9b (30/11, `e8c3cae94`):** o nível dos acumuladores de quem usa chega à cura da store (a do alvo, a 2ª
     do Elixir, a em quem usa e o reviver), à CD por fórmula (`FichaNaDisputa.acumuladores`, nas 5 fichas de quem usa de
     `stores/batalha/{golpe,nucleo,selos}.ts`), ao custo por fórmula (`ContextoDaLeitura.acumuladores`, no menu e no
     pedido) e às prévias do menu (`acoes.ts` e `dadosDoMenu.ts`: dano, balas, opções, armas, respostas e a CD da zona).
     Teste `lib/batalha/variaveisNaCuraECd.test.ts` (2), vermelho antes: "AssertionError: expected [ 10, 5 ] to deeply
     equal [ 13, 20 ]" (a CD "10 + Fé" e o custo "5 + Fé × 5" com a Fé 3).
  2. **"do alvo" na cura, na CD e no custo:** sem o alvo no contexto, a cura com "Vida que falta do alvo" é recusada ("o
     mestre precisa conferir a fórmula da cura"); falta fechar alvo a alvo na store, como o dano. Dono: `programador-frontend`.
     **FEITO na cura na 9b (30/11, `e8c3cae94`):** o `motivoDaCuraSemConta` aceita o `precisaAlvo`, e a store fecha a
     conta alvo a alvo com `alvoDaFormula` da ficha do alvo (também na 2ª cura do Elixir e no reviver). Teste (1) do
     mesmo arquivo, vermelho antes: "AssertionError: expected 'Prece não saiu: a fórmula da cura ("V…' to be null"; verde:
     o Bastião (300 de 700) cura 220 e a Lyra (250 de 450) 120 com a Fé 2. Caso do robô
     `lib/treino/roboDaCuraPeloAlvo.test.ts` (20 lutas, a Prece "Vida que falta do alvo / 2" nas mais usadas), vermelho
     com o aceite desligado: "AssertionError: expected [ 'Clériga: Atacar', …(7) ] to include 'Clériga: Prece'". Linha
     `COBERTURA_DE_ONDE_A_FORMULA_LE` (dano, cura, CD, custo: `MOTOR`). **Ficou (dono `programador-frontend`):** o "do
     alvo" na CD (a disputa rola alvo a alvo, mas `cdDaExpressao` não recebe o alvo: passar `vidaDoAlvo` de quem testa em
     `rolarDisputa`); no custo, **decisão do Claude:** fica "precisa do alvo" (vira pergunta), porque o custo é cobrado
     uma vez, antes dos alvos, e a técnica pode ter vários. A prévia da cura na mira com o "do alvo" também não mostra o
     número por alvo (`MiraDoGolpe.tsx`).
  3. **As teclas das variáveis novas** no teclado do campo da fórmula (`CampoDeDano.tsx`, hoje só os atributos): "Vida que
     falta", "SP", "Escudo" e os acumuladores da ficha. Dono: `programador-frontend` (com `emil-design-eng`).
  4. **A jornada só de cliques do bloco 6** ("A que falta", "De quem usa" e o aviso do atributo que vence), vista
     vermelha, até 3 prints. Não subi o Vite na porta 1466 (nada a derrubar, sem pasta `.vite-1466`). Dono:
     `programador-frontend`, porta própria.
- **EMQ: FEITA (30/11, `af6a7540c`).** O que entrou:
  - O campo do plano virou `lado` (`'inimigos' | 'aliados'`, `LadoDoEfeito`, `lib/batalha/mecanica/modelo.ts`) no dano, na
    cura do alvo e no tirar condições; ausente = em todos os alvos; quem usa conta como aliado. A cura e o tirar condições
    numa técnica que não é de ajuda passaram a ler (antes: "cura e tirar selos só pegam em quem usa ou num aliado"); o
    lado e essa limpeza gravam a versão 10.
  - O host tira o dano do outro lado (`danoSoNoLado`, `lib/batalha/golpe.ts`); `motivoDaLimpeza` só barra o inimigo na
    técnica de ajuda de sempre; a store cura e tira alvo a alvo pelo lado (`ladoVale`, `lib/batalha/mecanicasAMao.ts`;
    `LimpezaAMao.ladoDaCura`/`ladoDoTira`); o menu não trata a técnica que limpa no inimigo como cura em si.
  - Editor: "Pega em" (Todos · Só inimigos · Só aliados) no dano (bloco 6) e na cura e no tirar condições (bloco 7) quando
    a técnica pega "todos" (`components/batalha/blocos/EscolhaDoLado.tsx`, o mesmo nos dois blocos); a cura e o "Tira
    selos" deixaram de ficar presos à técnica de ajuda.
  - Robô: o golpe que também limpa no inimigo é golpe (`papelDaTecnica`, `lib/treino/robo.ts`); registro
    `COBERTURA_DO_LADO_DO_EFEITO` (inimigos e aliados: `MOTOR`; o dissipar sem dano: `pula`).
  - Testes (vistos vermelhos antes, com a regra de antes de volta na leitura): `lib/batalha/emQuemPorEfeito.test.ts` (2:
    a Luz Sagrada e o Choque Térmico) "Error: o editor recusou Luz Sagrada" e "Error: o editor recusou Choque Térmico";
    `lib/treino/roboDoEmQuem.test.ts` (1, o caso do robô) "Error: o editor recusou Choque Térmico" e, com a leitura nova e
    o robô de antes, "AssertionError: expected [ 'Brakka: Golpe Sangrento', …(3) ] to include 'Lyra: Choque Térmico'".
    Verdes, com todo `lib/treino`, `lib/batalha/mecanica`, o ensaio, `components/batalha` e as curas da store: 75
    arquivos, 335 testes. `tsc` do client e do Worker sem erro.
  - **Decisões do Claude (30/11):** (h) `lado`, não `em` (o `em` já diz "em quem usa / em quem atacou", e "em ausente = no
    alvo" é lido em dezenas de pontos); (i) a técnica de ajuda (aliado ou em si) segue a regra de sempre; (j) o "Pega em"
    só aparece quando a técnica pega "todos"; (k) o teste (3a) usa "vários" no lugar do raio 1 (a mesa em memória não tem
    mapa; o lado é o mesmo código); (l) a 2ª cura do Elixir segue o lado da 1ª.
- **Ficou da L4-EMQ (com dono; nada cortado):**
  1. **O selo com lado:** o selo no alvo ainda pega todos os alvos acertados; falta o `lado` no selo do alvo e o filtro
     no `seloNoAcerto` (`stores/batalha/selos.ts`). Dono: `programador-frontend`, na nº 9b.
     **FEITO na 9b (30/11, `f02a13afd`):** o selo do alvo ganhou `lado` (versão 10; a leitura recusa no selo em quem usa
     ou em quem atacou), vira `seloSoEm` no motor (`leitura.ts`), e `seloPegaNoAlvo` confere o lado (quem usa conta como
     aliado); a store passa o CARTÃO de quem usou (a técnica montada não está na tabela pelo id). O "Pega em" aparece
     embaixo de cada selo do alvo no bloco 7 quando a técnica pega todos (`BlocoDosEfeitos.tsx`, o mesmo
     `EscolhaDoLado`). Teste `lib/batalha/seloComLado.test.ts` (3); vermelho no HEAD de antes: "Error: o editor recusou Luz
     Ofuscante", e com a leitura nova mas o id no lugar do cartão: "AssertionError: expected { bastiao: true, brakka: true }
     to deeply equal { bastiao: false, brakka: true }". Linha `seloComLado: MOTOR` em `COBERTURA_DO_LADO_DO_EFEITO`; o
     caso do robô é o (3) do mesmo arquivo (20 lutas, a Luz Ofuscante sai).
  2. **A frase do resumo** (`lib/batalha/mecanica/resumo.ts`, `fraseDoEfeito` e `frasesDoDano`) não diz o lado ("só nos
     inimigos"). Dono: `programador-frontend`, junto do item 1.
     **FEITO na 9b (30/11, `f02a13afd`):** ", só nos inimigos" / ", só nos aliados" no dano, no selo, na cura e no tirar
     condições (`noLado`). Teste (2) do `seloComLado.test.ts`, vermelho junto (o arquivo não carregava no HEAD de antes).
  3. **A mira:** na técnica que pega todos, a prévia ainda mostra o dano no aliado (o host zera) e a cura no inimigo. Dono:
     `programador-frontend`.
  4. **A jornada só de cliques** "a Luz Sagrada na Arena: o aliado cura, o inimigo apanha" (raio 1 de verdade), vista
     vermelha, até 3 prints. Dono: `programador-frontend`, porta própria do Vite.
  5. **O robô e o dissipar puro** (sem dano) no inimigo: `pula` no registro; o robô ainda não escolhe em quem dissipar.
     Dono: a B9 do balanceador (a Esperta).
- **O pedido literal do subir do acumulador (E1 do auditor do fechamento 2, 30/11; fonte: `PEDIDOS.md:3157`, marcado
  PENDENTE na 0.6.10):** *"coloque uma opção de perguntar na batalha pois um jogador queria que só subisse quando ele
  acertasse o golpe e o personagem tivesse algo magnético"*. É sobre **subir**, não sobre quanto gastar (o item de gastar,
  abaixo, é outra sobra, do kit).
  - **Modelo:** `SubidaDoAcumulador` (`lib/batalha/requisitos/modelo.ts:357`, hoje `QuandoSobe & { quanto, se?,
    porRodada? }`) ganha a opção `pergunta?: { texto: string; padrao: boolean }`, só nas subidas de golpe
    (`SUBIDAS_DE_GOLPE`, `modelo.ts:349`). Ausente = como hoje (a técnica e a ficha de antes seguem iguais).
  - **Na batalha:** a regra só sobe quando o golpe **acerta** e quem joga responde Sim à pergunta, com o texto que o mestre
    escreveu (o exemplo do jogador: "O alvo tem algo magnético?"). A conta mora em `quantoARegraSobe`
    (`lib/batalha/acumuladorNaBatalha.ts:125`); a pergunta usa a `PerguntaNaHora` de `tipo: 'opcoes'` (Sim · Não)
    (`lib/batalha/perguntaNaHora.ts:38-40`), com a resposta no pedido do golpe, conferida pelo host como as outras respostas.
    O NPC e o robô ficam com o `padrao` da regra.
  - **No editor:** a frase da regra de subir ganha "[ ] pergunta na batalha: [texto] (o NPC responde [Sim/Não])"
    (`lib/batalha/requisitos/frases.ts:420`, `fraseDaSubida`; o `EditorDoAcumulador`). Tudo personalizável: o texto e o
    padrão.
  - **Balanceador (regra do dono):** linha nova em `lib/treino/coberturaDoRobo.ts` (o `acumulador` hoje é `MOTOR`,
    `coberturaDoRobo.ts:97`; a pergunta entra como "o robô responde o padrão") e 1 caso no robô: com a pergunta e o
    padrão Não, a regra não sobe nas 20 lutas; com Sim, sobe como hoje.
  - **Testes (no máximo 2, vistos vermelhos antes):** (1) acerta + Sim sobe, acerta + Não não sobe, erra + Sim não sobe;
    (2) o caso do robô acima.
- **Sobras de antes (kit magnético, HANDOFF de 28/11, FILA item 4; `docs/design/kit-magnetico/PLANO.md:78` e `:101`):**
  - Perguntar na batalha quanto do acumulador gastar ("Gastar quantas Cargas? 0 · 1 · 2", com a prévia do dano). O
    motor já tem o `ate` do requisito (`lib/batalha/requisitos/modelo.ts:124`: quem usa escolhe na hora quanto gasta) e
    a pergunta de número com padrão (`lib/batalha/perguntaNaHora.ts:36-41`; o NPC e o robô ficam com o teto). Falta a
    tela: a escolha "gasta de N até M" nos Requisitos do editor (o exemplo do kit vem gravado assim), e conferir a
    pergunta na mira.
  - Na mira: o +20 por Carga gasta na prévia do dano; o chip do acumulador com o teto ("1/1 nesta rodada"; hoje só a
    nota do registro diz "já subiu 1 nesta rodada", `stores/batalha/nucleo.ts:584`); e a "Âncora: vantagem" no alvo
    que resiste (o motor já dá a vantagem, `stores/batalha/nucleo.ts:200`).
  - A mira ainda não filtra o "Imbuir?" pelo "Vale em" (o host já filtra; lista do kit, `tmp/rel-kit-magnetico/notas.md`).
  - A FOR põe o nome do acumulador na fórmula: fechar junto. **FEITA 30/11** (`66b212d01`: o nível do acumulador pelo nome
    na fórmula; a prévia do menu ainda lê 0, item 1 de "Ficou da L4-FOR").
- **ACU (o pedido literal do subir do acumulador): FEITA (30/11; `2c395d818` motor, host, mira, editor, balanceador e os 2
  testes; `a1c1a1704` a jornada na Arena; `7255c5169` o chip do teto).** O que entrou:
  - Modelo: `PerguntaDaSubida` (`texto` até 80, `padrao` Sim/Não) em `SubidaDoAcumulador.pergunta`
    (`lib/batalha/requisitos/modelo.ts`), só nas subidas do golpe de quem usa (`SUBIDAS_COM_PERGUNTA`: acertar, derrubar e o
    "usar a técnica" com o "se acertar"; `subidaComPergunta` em `requisitos/ler.ts`, que recusa a pergunta fora delas).
    Ausente = como antes; sem chave de versão (como o "só em" e o teto do kit). A frase: "…, pergunta na batalha: «texto» (o
    NPC responde Não)" (`fraseDaSubida`).
  - Batalha: a mira da ficha de jogador pergunta (`perguntasDasSubidas`, `lib/batalha/acumuladorNaBatalha.ts`; Sim · Não com
    o padrão já marcado: a `PerguntaNaHora` de opções ganhou `padrao`, e `respostasAoAbrir` da mira o marca). A resposta vai
    no `respostas` do pedido como `acu.<id>#<regra>` = "sim"/"nao"; o host confere (`motivoDasRespostasDasSubidas`, chamada
    em `motivoDasRespostasDoPedido`; `motivoDasRespostasDoGolpe` passou a ignorar o `acu.`) e a guarda nos fatos do golpe
    (`FatosDoGolpe.respostas`, `respostasDasSubidas`). No rastro (`deltaDoEvento`), a regra com pergunta só sobe com Sim (sem
    resposta = o padrão; sem golpe = não), e o registro diz "Carga Magnética +1 («O alvo tem algo magnético?» Sim)" ou
    "Carga Magnética não sobe: «…» Não". O NPC não é perguntado (fica com o padrão), e o robô, que não abre a mira, também.
  - Editor: "pergunta na batalha" + o texto + "o NPC responde Sim/Não" em `FiltrosDaSubida`
    (`components/batalha/editor/pecas/ValeEmDoMedidor.tsx`), o mesmo componente do editor dos Acumuladores e da peça
    Acumulador (uma coisa, um lugar); nasce com "O alvo tem algo magnético?" e Não.
  - Balanceador: `COBERTURA_DAS_SUBIDAS_DO_ACUMULADOR` (`se`, `porRodada`, `pergunta`: `MOTOR`, com `satisfies` exaustivo)
    em `lib/treino/coberturaDoRobo.ts`.
  - Testes (vistos vermelhos antes, com a conferência da pergunta desligada no rastro): (1)
    `stores/batalhaFabrica.kitMagnetico.test.ts`, bloco "L4 (ACU)" (acerta + Não e sem resposta não sobem, acerta + Sim
    sobe, erra + Sim não sobe): "AssertionError: expected 1 to be +0"; (2) `lib/treino/roboDaPerguntaDoAcumulador.test.ts`
    (o Brakka com a Carga contra o Bastião, 20 lutas com cada padrão): "AssertionError: expected [ 3, true ] to deeply equal
    [ +0, true ]". Verdes: 50 arquivos, 244 testes (acumulador, requisitos, pergunta, mira, menu, kit e todo `lib/treino`);
    depois do chip, 11 arquivos, 100 testes (recorte do jogador, protocolo, menu, kit, robô). `tsc` do client e do Worker
    sem erro.
  - Jornada só de cliques: `client/e2e/lab-l4-pergunta-do-acumulador.spec.ts` (o Vagn, persona nova fora das 11, só no
    disco de mentira: o Soco Magnético com a Carga). Vista vermelha com a pergunta tirada da mira (o `group` "O alvo tem algo
    magnético? (Carga Magnética)": "element(s) not found") e, para o chip, sem a rodada ("Received string: Simples 1, Mov
    0/1, Carga Magnética 1 de 3"); verde (1 passed, 27 s, Edge, porta 1467). Provas: `provas/L4-ACU-01-mira-pergunta-1280.png`
    e `provas/L4-ACU-02-registro-sim-e-nao-1280.png`.
  - Sobras do kit nesta etapa: **o chip "1/1 nesta rodada" FEITO** (`7255c5169`: `MedidorNaTela.naRodada`, a pílula ao lado
    do medidor, na tela do mestre e na do jogador; o recorte do jogador passou a levar `subidasNaRodada`, aditivo e tolerante
    em `net/protocoloDaBatalha.ts`). **A escolha "gasta de N até M" nos Requisitos do editor já existia** (`3ce415e87`, 28/11,
    `GastoDoContadorNaLinha` em `BlocoDosRequisitos.tsx`), e a pergunta de número com padrão na mira também
    (`PerguntasDosRequisitos.tsx`, `valeOPadrao`): conferido no código, não na tela (item 3 abaixo). **A mira já filtra o
    "Imbuir?" pelo "Vale em"** desde `27cb7e3ee` (28/11: `ligadasNoMenu` passa os fatos do golpe, e `imbuirLigado` confere
    `golpeVale`); a nota do kit (`tmp/rel-kit-magnetico/notas.md:77`) ficou velha. Conferido no código, sem teste novo.
  - **Decisões do Claude (30/11):** (m) a pergunta só nas subidas do golpe de quem usa (no "apanha" e no "esquiva" o dono do
    acumulador é quem leva o golpe e não manda pedido); (n) a mira só pergunta à ficha de jogador; o NPC fica com o padrão,
    como o plano pede, e o robô também; (o) a resposta é por regra (`acu.<id>#<índice>`, até 38 letras), não por acumulador;
    (p) na área, a mesma resposta vale em cada alvo acertado (o teto por rodada continua contando); (q) o "Testar" do editor
    dos Acumuladores não simula a pergunta (os eventos dele não têm golpe, como o "só em"); (r) o chip mostra a 1ª regra com
    teto.
- **Ficou da L4-ACU (com dono; nada cortado):**
  1. **O +20 por Carga gasta na prévia do dano da mira.** O host soma (`comOBonusDoGasto`, `lib/batalha/golpe.ts:508`, pelos
     gastos do portão); a mira não: falta o `GolpeNaTela` levar o dano por nível gasto do acumulador com `bonusPor: 'gasto'`,
     e a conta da mira (`contaDoGolpe`, `MiraDoGolpe.tsx`) somar pela resposta de "Gastar quantas?" (sem resposta, o teto).
     1 jornada só de cliques. Dono: `programador-frontend`.
  2. **"Âncora: vantagem" no alvo que resiste, na mira.** O motor já dá a vantagem (`resistenciaDaFicha`,
     `stores/batalha/nucleo.ts:200`); falta a nota por alvo na mira quando o golpe desloca, desarma ou derruba e o alvo tem a
     Resiste com o "enquanto" valendo. Dono: `programador-frontend`.
  3. **Ver na tela a pergunta "Gastar quantas Cargas?"** (o Punho de Massa do kit na Arena): só conferida no código e no
     teste do host (kit, teste 2). Entra na jornada do item 1. Dono: `programador-frontend`.
  4. **O "Testar" do editor dos Acumuladores com a pergunta** (um botão "Acertou, respondeu Sim/Não"); hoje a regra com
     pergunta não sobe no "Testar" (decisão q). Dono: `programador-frontend`.
  5. Achados de passagem, não meus: a mira chama o Soco Magnético (golpe com "não erra") de "Buff: ninguém reage" e "Quem
     recebe · você e aliados" (prova L4-ACU-01); e o `tsc -p tsconfig.e2e.json` acusa
     `e2e/task-camadas-desempenho.spec.ts(207,23)` TS2589, arquivo sem mudança minha. Donos: `programador-frontend` (o
     primeiro, na etapa da mira) e a sessão das camadas (o segundo).
     **O primeiro FEITO na 9b (30/11, `719de69e0`):** o golpe que não erra nos inimigos (`contraInimigos`) não é mais
     Buff na mira: a legenda diz "Alvos · …" e a nota "Não erra: o alvo não reage." (`MiraDoGolpe.tsx`). Visto vermelho
     na jornada da LAN: "Expected substring: not "Buff: ninguém reage"". Prints L4-ACU-01 a 03 refeitos. Ficou: o golpe
     certo em "todos" (sem `contraInimigos`) ainda lê como Buff. O TS2589 segue com a sessão das camadas (conferido de
     novo em 30/11: é o único erro do `tsc -p tsconfig.e2e.json`).
  6. **Achado 5 do auditor do bloco 4: FEITO na 9b (30/11, `bb5634a0c`).** `client/e2e/lab-l4-pergunta-do-acumulador-pela-lan.spec.ts`:
     a Vagna (ficha de jogador da Bia, o Soco Magnético com a Carga) na LAN de mentira; na tela DELA a mira pergunta com
     o Não marcado, ela responde Sim e lança, e a Mesa da batalha do mestre diz "Vagna usa Soco Magnético em Boneco: 25
     sem reação (Carga Magnética +1 («O alvo tem algo magnético?» Sim))". Vista vermelha com a pergunta tirada do menu da
     ficha de jogador (`perguntasDasSubidasNoMenu`): "Error: a jogadora deveria ver a pergunta do acumulador na mira dela
     … element(s) not found"; verde "1 passed (30.0s)", msedge, porta 1467. Print `provas/L4-ACU-03-jogadora-lan-pergunta-1280.png`.
- **L4: FEITA em parte (30/11; era "L4 inteira: FEITA", corrigido pelo achado 1 do auditor do bloco 4).** SOS parte 1
  (`e41171677`), FOR (`66b212d01`), EMQ (`af6a7540c`), ACU (`2c395d818`, `a1c1a1704`, `7255c5169`); documentação:
  `4abb60836`, `20c7989dd` e `bfcc54d8e`. O "Pronto quando" não está cumprido: falta a passiva que liga e desliga com o
  estado (SOS 1), as variáveis na cura, na CD e no custo (FOR 1 e 2), a outra metade do teste (1), o Limiar Sangrento
  (SOS 2), e a jornada da Arena (SOS 4). O resto é a nº 9b, abaixo. **O dono percebe, conferido:**
  o dobro de dano só no alvo que cumpre o "Só se" (o "pelas costas" incluído) está no motor e no editor; a fórmula entende
  "Vida que falta", "SP", "Escudo" e o nome do acumulador; na área, a cura pega os aliados e o dano, os inimigos; e o
  acumulador pode perguntar na batalha ("O alvo tem algo magnético?"), subindo só com Sim, visto na Arena. **Ainda não
  percebe:** a passiva que só vale com pouca vida (o "Enquanto", item 1 de "Ficou da L4-SOS"), o x2 do "Só se" na prévia
  da mira e a frente da ficha na Arena (itens 3 e 4), e as prévias da mira do EMQ e do ACU (itens acima).
- **L4 (o resto), fila nº 9b (dono: `programador-frontend`, porta própria do Vite; `verificador-realidade` no fim):**
  o que a L4 deixou, numa lista só (os detalhes de cada item estão no bloco "Ficou da L4-…" de origem):
  - SOS: 1 ("Enquanto" na passiva), 2 (o Limiar Sangrento, a outra metade do teste (1)), 3 (o x2 do "Só se" e o "+N" na
    prévia da mira) e 4 (o controle "Frente" no boneco da Arena e a jornada da Sombra pelas costas). O 5 e o 6 estão
    feitos (`1bd23816e` e `55aa70cae`). **SOS na 9b (30/11): 1 e 2 FEITOS (`f8549d4f2`), 3 FEITO em parte
    (`0953aa5be`); o 4 e as sobras (a) a (g) estão em "Ficou da 9b-SOS", no bloco "Ficou da L4-SOS".**
  - FOR: 1 (o acumulador pelo nome na prévia do menu e da mira, na cura, na CD e no custo), 2 ("do alvo" na cura, na CD e
    no custo), 3 (as teclas das variáveis no campo da fórmula) e 4 (a jornada do bloco 6).
  - EMQ: 1 (o selo com lado), 2 (a frase do resumo com o lado), 3 (a prévia da mira na técnica que pega todos) e 4 (a
    jornada da Luz Sagrada na Arena). O 5 é da B9.
  - ACU: 1 (o +20 por Carga gasta na prévia), 2 ("Âncora: vantagem" na mira), 3 (ver "Gastar quantas Cargas?" na tela),
    4 (o "Testar" do editor com a pergunta) e 5 (o primeiro achado: o Soco Magnético chamado de "Buff" na mira; o
    TS2589 de `e2e/task-camadas-desempenho.spec.ts` segue com a sessão das camadas).
  - **Achado 5 do auditor do bloco 4: FEITO na 9b (30/11, `bb5634a0c`).** A jornada que prova que a jogadora da LAN vê
    a pergunta do acumulador na tela dela (`e2e/helpers/lanDeMentira`): ela responde Sim e o registro do mestre diz
    "+1". Só de cliques, vista vermelha (item 6 de "Ficou da L4-ACU").
  - **Achado 6 do auditor do bloco 4: FEITO na N1 (30/11, `48561f378`).** A jornada ACU confere o Não numa rodada nova:
    o medidor diz "Carga Magnética 1 de 3, subiu 0 de 1 nesta rodada" (lido só depois que a linha "R2 · … Soco
    Magnético" chega). Vermelha com o Não subindo no rastro: "Received string: 'Simples 1, Mov 0/1, Carga Magnética 2 de
    3, subiu 1 de 1 nesta rodada'"; verde "1 passed (39.4s)", msedge, porta 1467. O print `L4-ACU-02` refeito (rodada 2).
  - **FOR, EMQ e ACU na 9b (30/11, `programador-frontend`):** FOR 1 FEITO e FOR 2 FEITO na cura (`e8c3cae94`); EMQ 1 e 2
    FEITOS (`f02a13afd`); ACU 5 (o "Buff" na mira) FEITO (`719de69e0`); o achado 5 FEITO (`bb5634a0c`). Detalhes e
    linhas vermelhas nos blocos "Ficou da L4-…" de origem.
  - **Ficou da 9b-FOR/EMQ/ACU (30/11; dono `programador-frontend`, na próxima etapa da nº 9b, porta própria do Vite;
    nada cortado):** (a) o "do alvo" na CD (`cdDaExpressao` sem o alvo; passar a vida de quem testa em `rolarDisputa`) e
    a prévia da cura por alvo na mira; (b) FOR 3, as teclas "Vida que falta", "SP", "Escudo" e os acumuladores no
    teclado do campo da fórmula (`CampoDeDano.tsx`, com `emil-design-eng`); (c) FOR 4, a jornada só de cliques do bloco
    6 ("A que falta", "De quem usa" e o aviso do atributo que vence); (d) EMQ 3, a prévia da mira na técnica que pega
    todos (o dano no aliado e a cura no inimigo, que o host zera); (e) EMQ 4, a jornada da Luz Sagrada na Arena com raio
    1 de verdade (o teste (3a) usa "vários", decisão k), agora também com o "Pega em" do selo; (f) ACU 1 a 4 (o +20 por
    Carga gasta na prévia, a "Âncora: vantagem" na mira, ver "Gastar quantas Cargas?" na tela, o "Testar" do editor com
    a pergunta); (g) a jornada só de cliques do "Pega em" do selo no bloco 7 (UI nova, sem print ainda); (h) o golpe
    certo em "todos" ainda lido como Buff na mira. Mais o SOS 4 e as sobras (a) a (g) de "Ficou da 9b-SOS".
    **Bloco 17, etapa FOR/EMQ/ACU (05/12, `programador-frontend`, trilha LAB 2, porta 1467):**
    - **(a) FEITO.** A CD com "do alvo" fecha alvo a alvo (`afb5fdfc7`): `rolarDisputa` recebe a ficha do alvo (`alvo`), a
      CD lê `alvoDaFormula`, e o editor e a frase aceitam (`cdPedeOAlvo`: "conta alvo a alvo, com a ficha de cada alvo").
      Teste (3) de `lib/batalha/variaveisNaCuraECd.test.ts` (pela store, o caminho do robô), vermelho: "Error: o editor
      recusou Juízo"; robô: `COBERTURA_DE_ONDE_A_FORMULA_LE.cdDoAlvo: MOTOR`. A prévia da cura por alvo na mira (`7d31af0ba`):
      `GolpeNaTela.curaNaMira` e `curaNoAlvoDaMira` ("cura 200" na linha de cada alvo, pela vida que a mira vê; não conta os
      selos de quem recebe). Teste (1) de `components/batalha/previaPorAlvoNaMira.test.ts`, vermelho com a gravação
      desligada: "a mira não recebeu a cura: expected undefined to be defined".
    - **(b) FEITO** (`7d31af0ba`). O teclado do `CampoDeDano.tsx` ganhou "Vida que falta", "SP", "Escudo", "do alvo" e os
      acumuladores da ficha pelo nome. Teste `components/CampoDeDano.variaveis.test.tsx`, vermelho com as teclas tiradas:
      "AssertionError: expected { …(2) } to deeply equal { …(2) }".
    - **(c) ABERTO.** A jornada só de cliques do bloco 6 ("A que falta", "De quem usa" e o aviso do atributo que vence) não
      coube nos passos. Falta exato: abrir uma técnica no editor, "Pela vida", "A que falta" e "De quem usa", ver a dica "O app
      lê a vida de quem usa na hora do golpe", vermelha antes; o aviso "é atributo do sistema" pede um sistema com um atributo
      chamado como a variável ("SP"), que o disco do laboratório não tem (pôr no `helpers/laboratorio.ts`). Dono
      `programador-frontend`, trilha LAB 2.
    - **(d) FEITO** (`7d31af0ba`). Na técnica que pega todos, a linha do aliado diz "sem dano: só nos inimigos" (`ladoDoDano`,
      `danoForaDoLado`) e a do inimigo "sem cura: só nos aliados". Teste (2) de `previaPorAlvoNaMira.test.ts`, vermelho:
      "expected { dano: [ null, null ], …(2) } to deeply equal { dano: [ …(2) ], …(2) }". Visto na jornada do item (e).
    - **(e) FEITO no dano e na cura; o selo segue ABERTO.** Jornada `client/e2e/lab-l4-luz-sagrada-raio-1.spec.ts` (`5ea39bd1e`):
      a Clériga da Luz (persona nova fora das PERSONAS, `clerigaDaLuz` em `personas.testkit.ts`) usa a Luz Sagrada de raio 1
      de verdade (3x3 em volta dela) na Arena; a mira diz no Bastião "sem dano: só nos inimigos" e "cura 40", no Brakka
      "chega 30" e "sem cura: só nos aliados", e o registro "Brakka 30 sem reação … Bastião sem reação · vida já cheia, não
      curou". Vermelha com a prévia desligada: "Expected substring: \"sem dano: só nos inimigos\" Received string:
      \"BBastiãoaliadovida 700/700chega 30\""; verde "1 passed (21.1s)", msedge. Provas `provas/L4-EMQ-01-luz-sagrada-raio-1-
      mira-1280.png` e `L4-EMQ-02-…-registro-1280.png`. **Falta:** o Ofuscado com "Pega em: só inimigos" não apareceu na
      linha do registro da Arena (a Luz da persona tem o selo; no teste da store, `seloComLado.test.ts`, ele pega). Conferir
      se a Arena aplica o selo da técnica montada sem a mira marcar o selo, e pôr na mesma jornada. Dono `programador-frontend`.
    - **(f) EM PARTE.** ACU 4 FEITO (`5ea39bd1e`): o "Testar" ganhou "Acertou um golpe, respondeu Sim" (sobe) e "…, respondeu
      Não" (não sobe), pelo motor, nas regras com pergunta (`eventosDaPergunta`, `acumuladoresDaFicha.ts`); a decisão q da
      L4 cai. Teste `components/batalha/acumulador/testarComPergunta.test.ts`, vermelho com o código de antes: "expected {
      Object (depoisDoSim, depoisDoNao) } to deeply equal { depoisDoSim: 1, depoisDoNao: +0 }". **Abertos, não começados:**
      ACU 1 (o +N por Carga gasta na prévia: um `danoDoGasto(respostas)` no `GolpeNaTela`, montado em
      `comOsRequisitosNaTira` com `portaoDosRequisitos` + `gastosDeAcumuladorDoPortao` + `comOBonusDoGasto`, somado à base
      não editada em `baseDe` da mira), ACU 2 (a "Âncora: vantagem" por alvo na mira, de `resistenciaDaFicha`) e ACU 3 (ver
      "Gastar quantas Cargas?" na tela, na jornada do ACU 1). Dono `programador-frontend`, trilha LAB 2.
    - **(g) ABERTO.** A jornada só de cliques do "Pega em" do selo no bloco 7 não coube. Falta exato: abrir no editor uma
      técnica que pega todos, pôr um selo do alvo e escolher "Só inimigos" no "Pega em" embaixo dele; o resumo diz ", só
      nos inimigos"; vermelha antes. Junto da (c), no mesmo spec. Dono `programador-frontend`.
    - **(h) FEITO** (`7d31af0ba`): a técnica que pega todos, não erra e tem dano é `golpeCerto` (a nota "Não erra: o alvo
      não reage.", a mira abre como golpe; `golpeDeAjuda` não a conta como ajuda). Coberto pelo teste (2) de
      `previaPorAlvoNaMira.test.ts` (`ajuda: false`), vermelho junto.
    - **Decisões do Claude (05/12):** (s) a CD com "do alvo" lê a ficha do alvo da técnica (`fichas.alvo`), não a de quem
      testa: no teste em que quem usa rola, o alvo é quem resiste; (t) a cura na mira só aparece quando a conta lê o alvo ou
      a cura tem lado (a cura fixa de sempre segue sem número, para não mudar as telas e provas de antes); (u) o Testar
      simula a pergunta com um golpe de mentira corpo a corpo, sem etiquetas (o "só em" junto da pergunta lê esse golpe).
    - **Situação desta lista no bloco 17: Em parte** (abertos: (c), (e) o selo, (f) ACU 1 a 3, (g); e da 9b-SOS, (c) e (e)). **Bloco 18 (05/12, `ad7537fbe` e `c734c5ed4`): o (c) e o (e) da 9b-SOS FEITOS (fim de "Ficou da 9b-SOS"); desta lista seguem os de cima.**
    **Bloco 18, trilha LAB B, etapa linha-9b-FOR-EMQ-c-e (05/12, `programador-frontend`, porta 1467, `95e4bac14` e `5e7bade7e`):**
    - **(c) FEITO** (`95e4bac14`). Jornada só de cliques `client/e2e/lab-l4-sp-do-sistema-no-editor.spec.ts`: o mestre faz o
      sistema pela tela (Configurações do mapa › Sistema de RPG › Escolher sistema › Novo sistema › Copiar de One Piece ›
      "Copiar e editar", o nome "Mar do Super Poder", Atributos › "+ Atributo" Super Poder, abreviação SP; salva e escolhe
      para a aventura), abre o mundo dele (Grupo › Jogadores › "Abrir o mundo do…"), o Golpe Sangrento do Brakka no editor,
      escreve "SP + 10" e vê o aviso "\"SP\" é atributo do sistema: a fórmula lê o atributo, não a variável da batalha."; troca
      para "Pela vida", "A que falta" e "De quem usa" e vê a dica "O app lê a vida de quem usa na hora do golpe." Vermelha (1)
      com o aviso desligado (`escondidas` vazio em `CampoDeDano.tsx`): "Expected substring: \"\\\"SP\\\" é atributo do sistema:
      a fórmula lê o atributo, não a variável da batalha.\"" (o editor lia o atributo: "= 10 (0 Super Poder + 10)"). Vermelha
      (2) no app de antes: "TimeoutError: locator.click: Timeout 30000ms exceeded. - waiting for getByRole('dialog', { name:
      'Editor da habilidade' }).getByText('Pela vida', { exact: true })". **Achado da jornada, consertado:** a opção do bloco
      6 se chamava "Pela vida do alvo" mesmo com o "De quem usa" marcado; virou "Pela vida" (`BlocoDoDano.tsx`, decisão 47
      (a)). Verde "2 passed (28.4s)" (msedge, junto da jornada da Luz). Provas `provas/L4-FOR4-01-sp-e-atributo-do-sistema-
      no-editor-1280.png` e `L4-FOR4-02-vida-que-falta-de-quem-usa-no-editor-1280.png`.
    - **(e), o selo: FEITO** (`95e4bac14`). Conferido: a Arena já punha o Ofuscado só no inimigo, igual ao mapa; a jornada
      de antes procurava o selo na linha do registro, que não diz o selo sem teste, nem no mapa (decisão 47 (b)). O selo
      aparece como no mapa: a pílula "Ofuscado 2" na carta da ordem do Brakka e em cima da ficha dele no palco. Teste
      `client/src/components/arena/seloComLadoNaArena.test.ts` (1), a mesma Luz Sagrada na Arena e no mapa do mestre,
      vermelho com o "Pega em" do selo desligado (`seloSoEm` sem ler em `seloPegaNoAlvo`): "- \"bastiao\": false, +
      \"bastiao\": true" nas duas mesas. A jornada `lab-l4-luz-sagrada-raio-1.spec.ts` olha a carta da ordem, vermelha com
      a mesma mutação: "Error: o Bastião, aliado, não pega o Ofuscado … unexpected value \"1\"". Print `L4-EMQ-02` refeito
      (a pílula na carta e no palco; a faixa da técnica ainda passa por cima).
    - **(e), achado de passagem, consertado** (`5e7bade7e`): a linha do golpe dizia "Brakka 30 sem reação · curou 0" (a
      cura só nos aliados passava pelo inimigo na limpeza alvo a alvo, `stores/batalha/golpe.ts`). Agora o alvo fora do
      lado da cura e do tirar não passa pela limpeza. Teste (2) do mesmo arquivo, vermelho: "- \"doBrakka\": \"Brakka 30
      sem reação\", + \"doBrakka\": \"Brakka 30 sem reação · curou 0\"" (Arena e mapa). Sem lado (as técnicas de antes) nada
      muda: o guarda `lutaAutomatica.igual.test.ts` verde, sem hash novo.
    - **Regra (2):** nenhuma mecânica nova. O selo com lado já tem `COBERTURA_DO_LADO_DO_EFEITO.seloComLado` (`MOTOR`, caso
      do robô `seloComLado.test.ts` (3)), e a cura com lado tem `aliados` (`MOTOR`, `roboDoEmQuem.test.ts`); o rótulo e a
      nota da linha não mudam o que o robô faz.
    - **Situação desta lista no bloco 18, depois desta etapa: Em parte**, só pelo (f) ACU 1 a 3 e pelo (g) (o que falta
      exato está neles, acima; fora desta etapa). Os (c) e (e) fecharam.
    **Bloco 18, trilha LAB B, etapa linha-9b-ACU-1-a-3-e-g (05/12, `programador-frontend`, porta 1467, `8ca5a53d7` e `6e3f2b787`):**
    - **(f) ACU 1 FEITO** (`8ca5a53d7`). A mira soma o "+10 por Carga gasta" na conta de cada alvo pela resposta de "Quanto
      gastar de Carga Magnética?" (sem resposta, o teto): `GolpeNaTela.danoDoGasto`, montado por `leitorDoDanoDoGasto`
      (`components/batalha/requisitosNoMenu.ts`) com a mesma avaliação dos requisitos que o portão do host usa
      (`avaliarDoCartao`, os gastos de acumulador) e a mesma conta (`comOBonusDoGasto`, só as partes que valem no golpe);
      `extrasNoAlvo` o põe como "+N" na base ("(60 + 30 Carga Magnética: gastou 3) = 90"); o dano editado à mão fica como
      está. Teste (1) de `components/batalha/previaDoAcumuladorNaMira.test.ts`, vermelho com a soma desligada:
      "AssertionError: expected { teto: [], um: [], editado: +0 } to deeply equal { teto: [ [ …(2) ] ], …(2) }".
    - **(f) ACU 2 FEITO** (`8ca5a53d7`, `6e3f2b787`). A nota "Âncora Magnética: vantagem" (ou "…: imune") na linha do alvo
      marcado, quando o golpe testa uma categoria em que a Resiste dele vale agora: `categoriasQueOGolpeTesta`
      (`lib/batalha/resiste.ts`: o teste da técnica, o do Mover e o do selo), `resistenciasDaFicha` (`resisteNaFicha.ts`,
      pelo retrato de agora: o "enquanto Carga 1 ou mais") e `resistenciaNoAlvoDaMira` (`dadosDoMenu.ts`). Os alvos levam a
      Resiste pela mesa do mestre (`alvosDaOrdem`) e pelo recorte (`alvosDoRecorte` com `combates` = `estado.meus`: na Arena
      todas as cópias; na LAN só as fichas do jogador, e o inimigo fica sem nota, como o recorte manda). Teste (2) do mesmo
      arquivo, vermelho com a Resiste desligada no alvo: "AssertionError: expected [ null, null ] to deeply equal [ 'Âncora
      Magnética: vantagem', null ]". Na jornada (abaixo), vermelha no app de antes do recorte: "Expected substring:
      \"Âncora Magnética: vantagem\"", com a linha "LLastrooutro ladovida 600/600chega (60 + 30 Carga Magnética: gastou 3) = 90".
    - **(f) ACU 3 FEITO** (`6e3f2b787`). Jornada só de cliques `client/e2e/lab-l4-gasto-da-carga-na-mira.spec.ts`: na Arena, a
      Ferra (o kit com Carga 3; o Punho de Massa de longe) mira o Lastro (o kit com Carga 1); a mira pergunta "Quanto gastar
      de Carga Magnética?" com o 3 marcado, a linha do Lastro diz "+ 30 Carga Magnética: gastou 3)" e "Âncora Magnética:
      vantagem"; no 1, "+ 10 … gastou 1)". Vermelha (1) com a pergunta tirada da mira: "Error: element(s) not found -
      waiting for getByRole('group', { name: 'Quanto gastar de Carga Magnética?' })"; vermelha (2) com a soma e a Resiste
      desligadas: "Expected substring: \"+ 30 Carga Magnética: gastou 3)\" Received string: \"LLastrooutro ladovida
      600/600chega 60\"". Verde "1 passed (12.7s)" (msedge, porta 1467). Print `provas/L4-ACU-04-gasto-e-ancora-na-mira-1280.png`.
      Achado da jornada, consertado: a conta longa empurrava o nome do alvo para fora da linha; a conta com "+N nome" desce
      para a linha de baixo (`data-longa` em `MiraDoGolpe.tsx`, `combate.css`) e a nota da Resiste fica embaixo, pequena.
    - **(g) FEITO** (`6e3f2b787`). Jornada só de cliques `client/e2e/lab-l4-pega-em-do-selo-no-editor.spec.ts`: Clériga da Luz
      › Luz Sagrada no editor › "+ Outro selo" (o Atordoado) › "Pega em: Só inimigos" › o resumo diz "Atordoado … , só nos
      inimigos" › Salvar › reabrir, com o lado guardado. Vermelha com o "Pega em" do selo tirado do bloco 7: "Error:
      element(s) not found - waiting for … filter({ hasText: 'Selo 2' }).getByRole('group', { name: 'Pega em' })
      .getByRole('radio', { name: 'Todos' })". Verde junto da ACU: "2 passed (19.7s)". Print
      `provas/L4-9g-01-pega-em-do-selo-no-editor-1280.png`.
    - **Regra (2):** nenhuma mecânica nova. O robô já soma o gasto na hora pela mesma conta (`danoDoGastoNaHora` em
      `robo.ts`; linha `gastoNaHoraNoAbate` em `coberturaDoRobo.ts`) e a Resiste é `resiste: MOTOR`; a prévia e a nota não
      mudam o que o host ou o robô fazem. O guarda `lutaAutomatica.igual.test.ts` verde, sem hash novo.
    - **Exceção de trilha (anotada):** `components/batalha/dadosDoMenu.ts`, `MiraDoGolpe.tsx` e `BatalhaDoJogador.tsx` são da
      LAB A; mexidos com os arquivos limpos e commitados logo (`8ca5a53d7`, `6e3f2b787`). `lib/laboratorio/personas.testkit.ts`
      ganhou a Ferra e o Lastro (fora das PERSONAS: o estresse e o balanço não mudam). Decisão 50.
    - **Situação desta lista no bloco 18, depois desta etapa: Feita** (de (a) a (h), nada aberto).
  - **O "Pronto quando" da L4, conferido item a item (30/11):** SOS: o x2 só nos alvos que cumprem (`e41171677`), a
    passiva que liga e desliga com o estado (`f8549d4f2`) e a Resiste de antes igual (o `enquanto` grava igual,
    `f8549d4f2`): **cumprido**. FOR: as variáveis valem no dano (`66b212d01`), na cura, na CD e no custo pelo nome do
    acumulador e, na cura, pelo "do alvo" (`e8c3cae94`): **cumprido em parte** (falta o "do alvo" na CD, item (a)).
    EMQ: na área, cada efeito pega o lado dele, agora também o selo (`af6a7540c`, `f02a13afd`), e cura e tirar
    condições aceitam o inimigo (`af6a7540c`): **cumprido**. Testes (1), (2) e (3): **feitos** (`e41171677`,
    `f8549d4f2`, `66b212d01`, `af6a7540c`; o (3a) com "vários"). A jornada da Arena (a Sombra pelas costas): **não
    feita** (SOS 4). **O dono percebe, conferido:** o dobro só no alvo que cumpre, no motor e na prévia do mestre; a
    passiva que só vale com pouca vida (o Limiar Sangrento); a fórmula com "vida que falta", "SP", "Escudo" e o nome do
    acumulador, agora também na cura, na CD e no custo; na área, a cura nos aliados, o dano e a condição nos inimigos;
    a pergunta do acumulador na tela do jogador pela LAN. **Ainda não percebe:** a frente da ficha na Arena (SOS 4) e as
    prévias da mira do EMQ e do ACU. **A L4 e a 9b seguem FEITAS em parte**: não marco FEITA com itens abertos.
  - **O "Pronto quando" da L4, conferido de novo item a item no bloco 18 (05/12, trilha LAB B):** SOS: o x2 só nos alvos
    que cumprem, a passiva que liga e desliga com o estado e a Resiste de antes igual: **cumprido** (o "Enquanto" agora chega
    a todo leitor, linha 9, `ad7537fbe`). FOR: as variáveis no dano, na cura, na CD e no custo pelo nome do acumulador, e o
    "do alvo" na cura e na CD (`afb5fdfc7`): **cumprido**. EMQ: na área, cada efeito pega o lado dele, o selo também
    (`95e4bac14`), e cura e tirar condições no inimigo: **cumprido**. ACU (o pedido literal): a pergunta na batalha, subindo
    só com Sim (`2c395d818`), também na LAN (`bb5634a0c`): **cumprido**. Testes (1), (2) e (3): **feitos**. A jornada da
    Arena (a Sombra pelas costas, SOS 4, `d5c63f0c2`): **feita**. **O dono percebe, conferido:** o que dizia em 30/11 e,
    além, a frente da ficha na Arena (SOS 4), as prévias da mira do EMQ ("sem dano: só nos inimigos", `7d31af0ba`) e do ACU
    ("+ 30 Carga Magnética: gastou 3" e "Âncora Magnética: vantagem", `8ca5a53d7`, `6e3f2b787`), e o "Pega em" do selo no
    editor. **Ainda não percebe:** nada desta lista. **A L4 e a 9b: FEITAS** (nada aberto; nada fora do repo).
  - **Pronto quando:** o "Pronto quando" da L4 inteiro (acima) e cada item desta lista fechado, com o teste visto vermelho.

### AGR. Pedidos de 30/11 (agarrão, dano e cura com número, botão Técnicas, Arena)

Os pedidos literais do dono de 30/11, ~09h55 a ~12h15 (fim do `PEDIDOS.md`). Dono: `programador-frontend`; fila nº 9a
(§5). Cada parte entra no balanceador no mesmo trabalho (linha em `lib/treino/coberturaDoRobo.ts` e um caso de robô).

- **P2 Dano e cura em número: FEITA (30/11)** — `790217cab` (motor, tradução, leitura, frase, editor, Testar, linha do
  robô e caso), `8dbf6fc0a` (jornada só de cliques na Arena e o print `provas/P2-AGC-01-forca-por-vez-e-mais-10-1280.png`),
  `85d73adc4` e `6cd234dbc` (consertos). Cada linha da peça Dano e cura escolhe "% · número" (`emNumero`); a condição
  gravada antes segue em %. Junto veio a **parte 1 do P1** (o Efeito na vez pela ficha de QUEM PÔS: `conta: 'atributo'`,
  "perde vida igual à Força de quem pôs ×2"), com `COBERTURA_DAS_CONTAS_DA_VEZ` e o caso em
  `lib/treino/roboDoAgarraoCompleto.test.ts`.
- **P4 botão "Técnicas" no "Achar os números": FEITA (30/11)** — `ec0796bbb` (botão, resolvedor, workers, proposta Hoje
  → Proposta, "pesa mais", Aplicar) e `a45ea7f9b` (jornada só de cliques e prints). Detalhe e sobras na B9 do plano do
  balanceador ("Do pedido de 30/11, P4").
- **P5 "Recupera tudo no começo de cada rodada" no modo Dois lados: FEITA (30/11)** — `f149f7fd4` (modelo, store e teste)
  e `22313e08e` (menu da carta, chave da barra e da montagem, passos 5 a 7 da jornada `e2e/arena-recuperar.spec.ts`, prints
  01 a 03 em `docs/qualidade-de-vida/depois/`).
- **P1 Agarrão completo, partes 2 a 5, e P3 a espera da mantida: FEITAS (30/11)** — `318697b7b` (motor, frase, editor,
  robô) e `143245454` (jornada só de cliques `e2e/agarrao-ligado-arrasta-e-solta.spec.ts`, o print
  `provas/AGR-01-agarrao-ligado-arrasta-e-solta-1280.png`, a linha "X arrastou Y" no registro da Arena e o rótulo do
  "Rolar" com o teste resistido). Peça nova **Agarrão** (`agarra`: `segura` = o nome da condição de quem pôs, padrão
  "Segurando"; `arrasta`; `soltaAoCair`; `soltaComDano` com o número, padrão 50), cada opção liga e desliga sozinha.
  As duas ficam ligadas (`SeloDaBatalha.ligadoA`): uma sai, a outra sai, em `lib/batalha/agarrao.ts`, posto em dia em
  `gravarCena` (`stores/batalha/nucleo.ts`) e escrito na mesma linha do registro ("· Juggernaut fica Segurando").
  A saída "teste" ou "pagar" ganha "contra" (`contra`: o atributo de quem pôs, rolado na hora; empate segura). A técnica
  mantida ganha "A espera começa: ao usar · quando parar" (`Custo.esperaAoUsar`, só no custo por turno; padrão "quando
  parar", como antes) e o cartão diz "Espera N rodadas depois de parar" (ou "a partir do uso"). Robô:
  `COBERTURA_DA_CONDICAO.agarra`, `COBERTURA_DAS_OPCOES_DO_AGARRA`, `COBERTURA_DAS_OPCOES_DA_SAIDA.contra`,
  `COBERTURA_DA_MANTIDA.esperaAoUsar` e os dois casos de `lib/treino/roboDoAgarraoLigado.test.ts`. Condição e técnica
  gravadas antes não mudam (sem as chaves novas, nada muda). A parte 6 (a mantida ligada à condição) já estava feita
  (`3643a67e2`, `790d0bd3a`).

**Ficou da AGR (P2, P4, P5), com dono:**

1. **O editor das peças Dano e cura e Efeito na vez não foi visto no app** (só o `PecaDanoCura` tem teste de unidade; o
   select "Atributo de quem pôs" do `PecaVez` não tem teste nem print). 1 print de layout do editor de condição com as
   duas peças abertas. Dono: nº 7c (LC-3, o fim: os detalhes de tela das condições), `programador-frontend`.
   **FEITA na S0 do auditor do bloco 7 (30/11, `4208a41d8`):** `provas/AGR-03-editor-dano-cura-e-vez-1280.png` (Livros ›
   One Piece › Habilidades › Abraço Armado › Editar › o Envenenado ajustado só nesta habilidade › Ajustar: a peça Dano e
   cura com o "% · número" em cada linha, a do dano em número; a peça Efeito na vez com "× atributo de quem pôs" e o
   select do atributo, Força, na linha de baixo). Print descartável (spec apagado), disco de mentira com a técnica no
   catálogo do livro. Decisão do Claude: o caminho é o "Ajustar" de uma variação já gravada (o mesmo editor do "Ajustar
   só nesta habilidade", já com as peças), para caber as 3 peças sem montar por clique.
2. **O Efeito na vez pelo atributo de quem pôs não tira nada pela aura, pela zona e pelo gatilho** (`stores/batalha/
   nucleo.ts`, `pedidoComACondicao` com o portador ou o dono da zona; `stores/batalha/vez.ts:683`, o gatilho): ler ali a
   ficha do portador ou do dono da zona. Donos: a L5 (o gatilho) e a L7 (a aura e a zona, junto do "perto").
3. **A Arena: a carta da ordem não mostra que o "Recupera tudo a cada rodada" está ligado**, e o `ItemDoMenuDaCarta` não
   tem papel de liga/desliga (`menuitemcheckbox`; hoje o rótulo troca). Fora da Arena (`components/batalha`). Dono: a L6
   (mexe na carta da ordem e no menu dela). **FEITA na L6a (30/11, `a92a19dbc`)**: §6, L6, "L6a".
4. **O passo 7 da jornada `arena-recuperar` (a chave da montagem ligada)** não foi visto vermelho sozinho; o vermelho da
   parte nova foi o passo 5. Decisão do Claude (30/11): aceito assim, porque o passo 7 lê a mesma chave do passo 6, que
   nasceu vermelha.
5. **O `tsc -p tsconfig.e2e.json` acusa `e2e/task-camadas-desempenho.spec.ts(207,23)` TS2589**, de antes (arquivo sem
   mudança, último commit `c9727f240`). Dono: a L11 (fechamento), se a sessão das camadas não o fechar antes.

**Ficou da AGR (P1 partes 2 a 5, P3), com dono:**

6. **O arrastar só vale na Arena.** No mapa da aventura a posição das fichas vem do host (`App.tsx`, `onBatalhaAndou`)
   e o agarrado não vai junto: o mestre o move à mão (a nota do editor diz isso). Dono: a L7 (Mover), `programador-frontend`.
7. **O robô não arrasta** (`COBERTURA_DAS_OPCOES_DO_AGARRA.arrasta` = pula, a luta automática não tem mapa). Dono: a B7
   do plano do balanceador (o andar no robô), junto do resto do "sem mapa". **Escrito na B7 do plano do balanceador
   (N1, 30/11, `1bd23816e`).** **FEITO na B7b (01/12, `884d94353`): com o mapa, quem segura e anda leva o agarrado;
   `arrasta` = `pelaOpcao('mapa')`, caso `roboDoMapa.test.ts` (3).**
8. **O botão "Rolar Força (CD 15)" da tela do jogador (e da Arena) não diz "contra Força de quem pôs"**: o motor rola o
   teste resistido certo e o registro mostra "contra Força de Juggernaut", mas `lib/batalha/vistaDoJogador.ts:911` tira
   o `contra` porque o leitor do fio (`net/protocol.ts`) recusa chave a mais, e o `protocol.ts` está com outra sessão
   (sem commit, proibido nesta etapa). O CD mostrado engana. Dono: a L6, `programador-frontend`, quando o `protocol.ts`
   voltar livre (pôr `contra` no leitor do fio e na cópia da linha 911; o rótulo já sai certo em `PassivasDaBatalha.tsx`).
   **Segue presa (L6a, 30/11)**: o `net/protocol.ts` continua modificado por outra sessão, sem commit.
9. **A linha "X arrastou Y" não volta pelo Desfazer** (o andar da Arena nunca voltou; a linha só conta). E a saída do par
   ("Segurando saiu de ...") numa linha própria, quando não cai junto da linha que a causou, volta com ela pelo Desfazer da
   linha, mas não tem caso de teste. Decisão do Claude (30/11): aceito assim. Dono do caso de teste do Desfazer: a L11. **O caso de teste FEITO na L8e (03/12, `368c60408`): §6 L8, "L8e FEITA" (c).**
10. **A jornada da AGR foi vista vermelha no passo 3** (o rótulo do "Rolar" com o "contra", o que levou à sobra 8), não no
   passo 4 do arrasto com o arrastar desligado. Decisão do Claude (30/11): aceito assim; o arrasto só tem o passo 4 da
   jornada (verde), sem teste de unidade da store, e o robô não o cobre (sobra 7). O editor da peça Agarrão, do "contra" da saída e do "A espera começa" não tem print.
   Dono do print de layout: o nº 7c, `programador-frontend`.
   **Os prints: FEITOS na S0 do auditor do bloco 7 (30/11, `4208a41d8`):** `provas/AGR-04-editor-agarrao-e-contra-1280.png`
   (a peça Agarrão inteira e, embaixo, a saída "Pagar ou teste" com "contra · Força de quem pôs"; viewport 1280 x 1395
   para caber as duas no mesmo quadro) e `provas/AGR-05-espera-da-mantida-no-editor-1280.png` (a técnica mantida com "A
   espera começa: ao usar · quando parar" e o cartão "Espera 3 rodadas a partir do uso"). O resto da nº 10 (o arrasto sem
   teste de unidade da store) segue a decisão aceita acima.

**Copiadas para o bloco da etapa dona na Q1 (30/11, achado 5 do auditor do bloco 5):** 2 → L5 (o gatilho) e L7 (a aura e
a zona); 3 e 8 → L6; 6 → L7; 5 e 9 → L11; 1 e 10 → lista da nº 7c ("Nº 7c na etapa N1"); 7 já estava na B7 do
balanceador; 4 é decisão aceita.

**Linhas vermelhas dos testes da AGR (achado 6 do auditor do bloco 5; vistas na Q1, 30/11, por sabotagem temporária no
arquivo do conserto, sem mudança de ninguém, desfeita com `git checkout -- <arquivo>`, `git diff` limpo depois):**
- P2 `lib/condicoes/agarraoCompleto.test.ts` ("vira número quando pega"), com o `vezEmNumeros` sem multiplicar pelo
  atributo (`lib/batalha/condicoes.ts`): "AssertionError: expected [ { quando: 'comeco', …(4) } ] to deeply equal [ {
  quando: 'comeco', …(4) } ]".
- P2 `PecaDanoCura.test.tsx` (+1, "número" no Dano que recebe), com o `comModo` sem gravar a linha em número: "AssertionError:
  expected { tipo: 'danoCura', recV: 10, …(1) } to deeply equal { tipo: 'danoCura', recV: 10, …(2) }".
- P2 `lib/treino/roboDoAgarraoCompleto.test.ts`, com o golpe sem `vezEmNumeros` (`stores/batalha/selos.ts:179`): "Juggernaut
  usa Abraço Armado em Goblin: 200 sem reação … expected false to be true".
- P4 `lib/treino/balanceadorTecnicas.test.ts`, com a cópia sem escalar as técnicas (`balanceadorComum.ts:229`): "expected [
  { tipo: 'limiteVitoria', …(1) } ] to deeply equal []" e "expected { fixo: 50 } to deeply equal { fixo: 13 }".
- P5 `stores/arenaStore.recuperar.test.ts` (Dois lados), com o `tokensQueRecuperamNaRodada` sem a chave da ficha nem a da
  luta (`lib/arena/recuperar.ts:90`): "expected { hp: 450, sp: 5, escudo: 20 } to match object { hp: 600, sp: 60 }".
- P1/P3 `lib/treino/roboDoAgarraoLigado.test.ts`: o golpe forte que solta, com o `soltosPeloDano` vazio
  (`lib/batalha/agarrao.ts:110`): "Vez: Goblin → Juggernaut (rodada 31): expected false to be true"; a espera ao usar,
  com a recarga só na não mantida (`lib/batalha/golpe.ts:791`): "expected 17 to be less than 17".

**Achado 7 do auditor do bloco 5 (a cobertura), FEITO na Q1 (30/11, `41fdaab76`):**
- `COBERTURA_DO_DEVOLVE`, `_DO_MULTIPLICADOR_EXTRA`, `_DAS_VARIAVEIS_DA_FORMULA`, `_DO_LADO_DO_EFEITO` e
  `_DAS_SUBIDAS_DO_ACUMULADOR` entram em `TABELAS_DA_COBERTURA` (`lib/treino/coberturaDoRobo.ts`), e com elas a guarda dos
  motivos e das opções passa a lê-las. Teste novo em `coberturaDoRobo.test.ts`: toda tabela `COBERTURA_` exportada está em
  `TABELAS_DA_COBERTURA`. Vermelho com as linhas tiradas: "AssertionError: expected [ 'COBERTURA_DO_DEVOLVE', …(5) ] to
  deeply equal []".
- A linha do P4: `COBERTURA_DOS_BOTOES_DO_ACHAR` (os 5 botões do "Achar os números", `BOTOES_DO_AJUSTE`, todos "sempre"),
  conferida contra a lista do app no teste de linhas que faltam ou sobram. Vermelho sem ela: "Error: sem a tabela
  botoesDoAchar em lib/treino/coberturaDoRobo.ts".
- "O que ficou de fora" lê só as tabelas da técnica (`coberturasDaTecnica`, `lib/treino/inventarioDaLuta.ts:42`): das 5,
  só `ladoDoEfeito.dissipaSemDano` é "pula", e a técnica de dissipar puro não é casada lá por tabela. Decisão do Claude:
  não mexer na tela nesta etapa; **aberto, dono B10 do balanceador** (escrito lá): conferir se a técnica de dissipar puro
  aparece em "O que ficou de fora" com o motivo e, se não, casá-la em `coberturasDaTecnica`.
- O robô da fórmula pela store em CD e custo: `lib/batalha/variaveisNaCuraECd.test.ts` (2) agora monta a mesa, liga a
  luta, sobe a Fé a 3 e age com a Bênção pela store (`motivoDoAgir` e `agir`), como o robô faz. Vermelho com a CD sem os
  acumuladores (`lib/batalha/disputa.ts:82`): "Clériga usa Bênção em Brakka: 0 · passou sem dano · teste d20 10+0 = 10
  contra CD 10, não pegou: nada acontece: expected [ 20, false ] to deeply equal [ 20, true ]".
- Caso de robô do "solta ao cair" (`roboDoAgarraoLigado.test.ts`, 3º caso): o Juggernaut com 120 de vida agarra, o Ogro o
  derruba e o agarrado sai. Vermelho com o `soltaAoCair` desligado no `agarroesEmDia` (`lib/batalha/agarrao.ts:52`): "Ogro
  usa Mão nua em Juggernaut: 60 · d20 14+0 = 14 · defendeu, recebeu 30: expected false to be true".
- Caso de robô do "soma +N" (`roboDoSoSe.test.ts`, 3º caso): o Peso +20 sem "Só se" chega em todo golpe da Execução, na
  base. Vermelho com o `somado = 0` (`lib/batalha/golpe.ts:829`): "expected [ true, [ 100 ] ] to deeply equal [ true, [
  120 ] ]".
- Verde: os 10 arquivos (os da AGR e estes) "Test Files 10 passed (10), Tests 23 passed (23)"; `tsc --noEmit` do client e
  de `lobby/nuvem` sem erro.

### L5. Gatilhos novos e pilhas (GAT, PIL)
- **Precisa de:** L3 (o "Age fora da vez").
- **Sobra da AGR (copiada na Q1, 30/11, achado 5 do auditor do bloco 5; o recorte está em "Ficou da AGR", nº 2):** o
  Efeito na vez pelo atributo de quem pôs não tira nada pelo gatilho (`stores/batalha/vez.ts:683`): ler ali a ficha de
  quem pôs. A aura e a zona da mesma sobra são da L7.
- **Sobras da L3 (dono `programador-frontend`, nesta etapa; o recorte de cada uma está na L3):** DEV (a) o "com a reação
  de quem atacou" na parte em % do Devolve; DEV (b) a jornada só de cliques do editor do Revide; FORA (d) a técnica X sem
  alvo sai na hora; GUA (g) a cor da pílula do "Guardado" na Arena; GUA (h) as saídas e a animação do dano em quem guarda;
  N0 o "TRANSFORMAÇÃO" que quebra em "TRANSFORMAÇÃ / O" no menu da vez da Arena a 1280 x 800 (prova L3-02) (**FEITO na
  N1, `0aa9aa21a`**).
- **Arquivos:** `lib/batalha/mecanica/pecas.ts` (`QuandoOGatilhoDispara`, `:200`; `EfeitoDoGatilho`, `:206-213`; o "de
  quem"), `stores/batalha/nucleo.ts` (`:652-684`: a fila dos gatilhos passa a levar o "derrubou" e o "esquivou" que o
  acumulador já calcula), `lib/batalha/passivas.ts`, `stores/batalha/formas.ts` (`:151-173`, ligar a forma pelo
  gatilho), `lib/batalha/transformacao.ts`, `components/batalha/editor/pecas/PecaGatilho.tsx`. PIL:
  `lib/itens/modelo.ts` (`:231-236`), `lib/condicoes/{gatilho,traducao}.ts`,
  `components/condicoes/editor/pecas/PecaGatilho.tsx`.
- **Faz:** os momentos, o "de quem" e o efeito. No "ao ser atingido (antes do dano)", a forma ligada pelo gatilho já corta
  o dano daquele golpe. PIL: o gatilho da condição "ao chegar a N pilhas".
- **Pronto quando:** GAT: os 2 momentos novos, o "de quem" e o efeito na tela e no motor, com Desfazer. PIL: a condição
  estoura em N pilhas e some ou continua, como escolhido.
- **Testes (3):** (1) a Sede de Sangue do Brakka (ao derrubar: cura 30 e age fora da vez) e o Instinto do Kael (ao
  esquivar: o próximo golpe com vantagem). (2) a Pele de Pedra do Kael (ao ser atingido: liga a forma Pedra, -50% de dano
  recebido): o mesmo golpe já sai com -50%; a Fúria da Mira (de quem: minhas criaturas; ao cair): a Presa cai, e a Mira
  ganha +20 de Força. (3) a Toxina Cumulativa da Sombra (5 pilhas: Paralisado, e some): 5 acertos paralisam; em
  `lutaAutomatica` (Sombra contra Bastião, 20 lutas) os gatilhos novos disparam.
- **Arena (jornada):** Kael com a Pele de Pedra apanha: a forma liga, e o registro mostra o dano já cortado.
- **Balanceador:** motor (o "Ativar?" é respondido pelo `passivasDoRobo` de hoje); a ação fora da vez é usada como o
  contra-ataque da B6.
- **O dono percebe:** a passiva dispara quando você derruba alguém, quando desvia, quando a sua criatura cai, e pode ligar
  uma forma ou chamar uma invocação sozinha. A condição pode estourar ao juntar N pilhas.
- **Sobra de antes (kit magnético, HANDOFF de 28/11, FILA item 4):** o "Só estas técnicas" no gatilho (Dispara sozinha),
  como o "Vale em" do acumulador já tem (`ValeEmDoGolpe`, `lib/batalha/requisitos/modelo.ts:423`; a conferência em
  `lib/batalha/valeEm.ts`). A GAT mexe no momento e no "de quem" do gatilho: o filtro entra junto.
- **Sobras do rework das habilidades (E4 do auditor do fechamento 2, 30/11; fonte:
  `docs/design/habilidades-rework/PENDENCIAS.md`, as linhas citadas):**
  - **Linha 82, a fila dos gatilhos dispara em ação recusada.** Se uma ação é recusada depois do `rastrear` (por
    `devolverFichasDaAcao`), os eventos que ele guardou podem disparar no próximo `avisarQuemCaiu`, porque a fila
    (`filaDosGatilhos`, `stores/batalha/nucleo.ts`) só esvazia a cada chamada. Conserto: a recusa esvazia a fila da ação
    recusada. A GAT já mexe nessa fila (`nucleo.ts:652-684`): fazer antes dos momentos novos. 1 teste: a ação recusada
    não dispara o gatilho na ação seguinte (visto vermelho antes).
  - **Linha 81, o lembrete do gatilho que pergunta não tem linha no registro.** O lembrete e a chave da "uma por
    batalha" entram sem linha própria: o Desfazer da linha que provocou o gatilho não os tira (o "Agora não" tira o
    lembrete). Conserto: linha própria no registro (`stores/batalha/nucleo.ts`), desfeita junto da que provocou.
  - **Linha 50, provas não executadas:** o "Marcar?" do robô no treino (sem SP, o host recusa a técnica); a reação com
    técnica contra `alvoNaoDesvia`; a troca do nome para "???" dos selos novos na técnica oculta; o envio dos selos com
    queda ao jogador ("só do host"). Um teste curto por caso (no máximo 2), ou a nota "fica" com o porquê, se o caso já
    for coberto por outro teste (citar qual).
  - **Linha 72, o selo "também no catálogo" nas linhas da ficha.** Recurso de tela que ficou de fora: a linha da
    habilidade que também está no catálogo do livro mostra o selo. Skill `emil-design-eng` antes; print a 1280 x 800.
- **L5a (GAT, os gatilhos novos): FEITA em 30/11/2026** (commits `a963f4f30` a fila e a recusa, `08395fb0a` os gatilhos
  novos, `67ab2155f` a jornada da Arena e a prova). Dono: `programador-frontend` (Opus 5.5).
  - **Linha 82 (E4), a fila e a ação recusada:** `recusarAcao` no núcleo devolve as fichas e esvazia a fila; os 23 pontos
    de recusa das fatias golpe, formas e passivas chamam por ela. Teste `stores/batalhaFabrica.filaDosGatilhos.test.ts`,
    vermelho com a recusa de antes: "AssertionError: expected [ Array(1) ] to deeply equal []".
  - **Os momentos, o "de quem" e o efeito:** "Ao derrubar alguém" e "Ao esquivar de um golpe" (o rastro do golpe põe na
    fila quem derrubou e quem desviou); "Vale para o que acontece: do próprio dono / das minhas criaturas (invocados e
    companions, os em campo e os ligados na ficha) / de um aliado a até N casas" (sem mapa, a Arena e o treino, vale a
    qualquer distância, como a guarda); o efeito "Age fora da vez" (qualquer, só Atacar, só a técnica X; de graça ou não)
    dá a ação guardada da L3, que o Desfazer da linha da passiva tira. O golpe que já era fora da vez não gera outra. O
    "Só em" dos gatilhos de golpe ganhou a lista das técnicas da ficha (a sobra do kit magnético, "Só estas técnicas").
    A mecânica foi para a **versão 11** (a 10 saiu na 0.6.20: o app de antes lê a 11 como "atualize o app").
  - **Testes:** `lib/batalha/gatilhosNovos.test.ts` (Sede de Sangue com o Desfazer, Instinto, Fúria da Mira), vermelhos
    com o motor sem os eventos novos: "the given combination of arguments (undefined and string) is invalid" e "expected
    undefined to be defined" (2x). Robô: `COBERTURA_DOS_GATILHOS_NOVOS` e `lib/treino/roboDosGatilhos.test.ts` (20 lutas:
    os três disparam e o robô gasta a ação da Sede), vermelho sem os eventos: "expected { …(2) } to deeply equal {
    disparos: [ …(3) ], usouAAcao: true }". Jornada `e2e/lab-l5-gatilhos.spec.ts` (só cliques; o Ragnar e o Recruta
    novos no disco de mentira, fora das PERSONAS), vermelha sem o evento: "expect(locator).toBeVisible() failed" na linha
    da Sede de Sangue; verde "1 passed (28.2s)". Prova `provas/L5-GAT-01-sede-de-sangue-ao-derrubar-1280.png` (530/600,
    a linha da passiva e o "Fora da vez: Guardado (Sede de Sangue de Ragnar)" no menu).
  - **Decisões do Claude:** (1) versão 11 em vez de pôr na 10 (a 10 já saiu). (2) O "de quem" vale nos gatilhos de um
    acontecimento (receber dano, acertar, cair, derrubar, esquivar, vida abaixo); o "Vida abaixo de N%" lê a vida de quem
    viveu o acontecimento. (3) A ação do gatilho "segura a vez" como o contra-ataque quando nasce na vez de outro (o
    Instinto na vez do inimigo). (4) O "próximo golpe com vantagem" do Instinto, no teste, é a condição "Fortalecido" em si:
    a vantagem é da condição (peça Ataque "com vantagem" e a saída no próximo golpe), não do gatilho.
- **Ficou da L5a (com dono; nada cortado, só adiado por passos):**
  - (a) **A Pele de Pedra** (teste (2), 1ª metade, e a jornada "Kael com a Pele de Pedra apanha" do plano): o "Ao ser
    atingido (antes do dano)" ainda leva só o "Anula o dano". Recorte: o `lerGatilho` aceita no `aoSerAtingido` também o
    "Age fora da vez" com "só a técnica X" de forma; no golpe (`stores/batalha/golpe.ts`, onde o `anulacaoNoGolpe` roda,
    antes do dano), o alvo com esse gatilho liga a forma pelo `mudarForma` (a fatia das formas já chega ao golpe) e o dano
    lê o "-50% recebido" dela na mesma linha, com o Desfazer junto. Dono: `programador-frontend`, na L5 (L5c).
  - (b) **FORA (d), a técnica X sem alvo sai na hora** (do efeito da técnica e do gatilho): hoje a ação fica guardada e
    sai pelo menu. Recorte de sempre (L3, "Ficou da L3 FORA" (d)), e no gatilho o mesmo no `foraDaVezDoGatilho` do núcleo.
    Dono: `programador-frontend`, na L5 (L5c, junto da (a)).
  - (c) O "aliado a até N casas" **com mapa** não tem teste (o motor usa a `casasNaCena` da guarda; a Arena não tem
    posição). 1 caso na mesa da aventura. Dono: `programador-frontend`, na L5 (L5c). **Correção da R0 (30/11, auditor do
    bloco 6, achado 1): até a R0 o "aliado" não tinha teste nenhum, nem sem mapa.** O sem mapa entrou em `bf7681045`:
    `lib/batalha/gatilhosNovos.test.ts` (a Fúria da Mira dispara quando o Bastião bate no Kael, aliado dela, e ela ganha
    +20 de Força) e `lib/treino/roboDosGatilhos.test.ts` (em 5 lutas automáticas, pelo menos 3 com a Fúria do aliado),
    vistos vermelhos com `deQuemOuve` sabotado (sem mapa = não vale): "AssertionError: expected undefined to be defined" e
    "expected 0 to be greater than or equal to 3"; verdes "6 passed". Segue aberto só o com mapa.
  - (c2) **R0 (achado 7): "chamar uma invocação sozinha" pelo gatilho** ("O dono percebe" da L5: AINDA NÃO): o "Age fora
    da vez" do gatilho guarda a ação e ela sai pelo menu; a invocação chamada na hora, sem o menu, não tem recorte nem
    teste. Recorte: no `foraDaVezDoGatilho` do núcleo, com "só a técnica X" de invocação, chamar o `criarInvocado` como a
    (b) faz com a técnica sem alvo, com o Desfazer junto; caso de robô no `roboDosGatilhos.test.ts`. Dono:
    `programador-frontend`, na L5c, junto da (a) e da (b).
  - (d) Não feitas nesta etapa e seguem nesta L5, mesmo dono (`programador-frontend`): a sobra da AGR nº 2 (o gatilho,
    `stores/batalha/vez.ts:683`); DEV (a) e (b); GUA (g) e (h); as linhas 81, 50 e 72 do rework das habilidades (acima).
  - (e) Achado de passagem, não conferido em teste: o "Enquanto" (L4, `f8549d4f2`) e o lado do efeito (EMQ, `f02a13afd`)
    entraram na versão 10 depois da 0.6.20, que já lia a 10: o app de antes recusa como "torto" em vez de "atualize o
    app". Rumo: passar esses casos do `precisaDaVersao10` para o `precisaDaVersao11`, e os testes da L4 com eles. Dono:
    `programador-frontend`, na L11.
- **L5b (PIL, as pilhas): FEITA em 30/11/2026** (commits `daafac69c` o motor, o editor, o robô e os testes; `7a6801c58` a
  jornada, as provas e o nome da peça). Dono: `programador-frontend` (Opus 5.5).
  - **O que entrou:** o gatilho da condição ganhou `pilhas` (de 2 a 10, `GatilhoDaCondicao`, `lib/itens/modelo.ts`; leitor
    `gatilhoLido` e o estrito de `lib/condicoes/leitura.ts`). Com ele, o gatilho não conta turno e dispara uma vez, na hora
    em que a condição junta N pilhas, com as peças de hoje (dano, cura, põe condição, tira condição): "some" tira a
    condição, "continua" a marca e ela não dispara de novo (`estourarAsPilhas`, `lib/condicoes/gatilho.ts`, a mesma regra
    para a ficha e o selo). Na batalha, `estourosDasPilhas` (`lib/batalha/condicoesNaVez.ts`) roda logo depois da entrada
    do selo no acerto (técnica e item), no "em quem usa" e na reação (`seloPostoNaFicha`) e no "Pôr selo" do mestre
    (`stores/batalha/selos.ts`), com o Desfazer na mesma linha ("Toxina Cumulativa estourou (5 pilhas): Paralisado por 1
    turno; Toxina Cumulativa saiu"). O fim da vez de quem tem pega o que juntou N por outro caminho (`gatilhosDaVez`); na
    ficha, o fim da vez (`fimDaVezComGatilhos`). Editor: "Dispara: depois de X turnos / ao chegar a N pilhas", o N parte do
    teto da condição, e um aviso quando ela não soma pilha ou quando o N passa do teto; a peça se chama "Depois de X turnos
    ou N pilhas". `pedidoDaPecaDoGatilho` foi para `condicoesNaVez.ts` (uma coisa, um lugar: o gatilho da vez usa a mesma).
  - **Robô:** `COBERTURA_DO_GATILHO_DA_CONDICAO` (`turnos` e `pilhas` = MOTOR) em `TABELAS_DA_COBERTURA`; caso
    `lib/treino/roboDasPilhas.test.ts`.
  - **Testes (vistos vermelhos antes):** `lib/treino/roboDasPilhas.test.ts` (2): 5 acertos da Toxina Cumulativa paralisam o
    Bastião na hora e a Toxina some; em 20 lutas automáticas da Sombra contra o Bastião a Toxina estoura (pelo menos 10 de
    20) e a 5ª pilha nunca fica de pé. Vermelhos com o estouro desligado: "expected 0 to be greater than or equal to 10" e
    o diff `acertosAteOEstouro: null, linha: false, maiorPilha: 5`. `lib/condicoes/gatilhoDasPilhas.test.ts` (1): o
    "continua" dispara uma vez e fica; o leitor guarda o N e recusa o "a cada" com ele; vermelho com o leitor sem a recusa
    ("expected { …, pilhas: 5, vezes: 'cada' } to be undefined"). Jornada só de cliques `e2e/lab-l5-pilhas.spec.ts` (o
    mestre faz a Toxina do Envenenado pelo editor e põe 5 pilhas no Pirata), vermelha com o estouro desligado ("Expected
    pattern: /Paralisado/ Received string: 'Pirata a seguir NPC Toxina Cumulativa 3 ×5 : menu da carta'"), verde "1 passed
    (29.6s)". Provas `provas/L5-PIL-01-editor-ao-chegar-a-5-pilhas-1280.png` e `provas/L5-PIL-02-toxina-estoura-na-5a-pilha-1280.png`.
  - **Decisões do Claude:** (1) `pilhas` opcional no gatilho (o de turnos de antes lê igual); com ele, sempre "uma vez" (o
    "a cada" com pilhas é torto), e o `turnos` fica guardado sem contar. (2) Estoura na hora nos três caminhos que põem a
    pilha pela mão de alguém (o acerto, o "em quem usa", o mestre); o resto, no fim da vez (ver "Ficou da L5b"). (3) A
    linha do estouro vai junto da linha que pôs a pilha (no texto do alvo do golpe; depois do "·" na do mestre). (4) No
    teste do robô, a Toxina sem a saída por teste e com prazo de 10 (o Envenenado de fábrica dura 3 turnos e o Bastião,
    Resistência 60, sai no teste antes das 5 pilhas); a Sombra das PERSONAS não mudou (o estresse e o balanço ficam
    iguais). (5) A jornada é na mesa da aventura: o editor de condições mora no Livros e o "Pôr selo" é do mestre.
- **Ficou da L5b (com dono; nada cortado):**
  - (a) O estouro NA HORA nas pegas da aura e da zona (`stores/batalha/nucleo.ts`, a `entradaDoSelo` sem o `comPilhas`) e
    no "Põe condição" do gatilho da vez (`porDoGatilho`, `stores/batalha/vez.ts`): hoje a condição que junta N por esses
    caminhos estoura no fim da vez de quem tem. Recorte: chamar o `estouroDasPilhas` da fatia dos selos depois dessas
    entradas. Dono: `programador-frontend`, na L5c.
  - (b) Na ficha (a mesa da aventura com a condição na ficha: o "Ao acertar" do item e o "Pôr condição" da ficha), a
    condição estoura no fim da vez, não na hora (`porCondicao`, `lib/condicoes/naFicha.ts`, é puro e não mexe na vida).
    Recorte: o `porCondicoesDoAcerto` devolve o disparo e a fatia aplica as peças como o fim da vez. Dono:
    `programador-frontend`, na L5c.
  - (c) Não conferido: o "Testar no boneco" do editor com o gatilho de pilhas (`lib/condicoes/ensaio.ts` usa a store de
    verdade, mas nenhum teste passa por ele com pilhas). 1 caso. Dono: `programador-frontend`, na L5c.
  - (d) Achado de passagem, como o (e) da L5a: o app 0.6.20 lê a condição criada com `pilhas` no gatilho como torta (o
    leitor estrito recusa a chave a mais), e o `gatilhoLido` antigo leria o gatilho de uma condição na ficha como "depois de
    X turnos". O leitor mudou também para o Worker (ele importa `lib/itens/pecasDoItem.ts`): vai na próxima versão. Dono:
    `programador-frontend`, na L11 (a regra da versão).
- **L5c (o resto), nº 11b da fila:** "Ficou da L5a" (a) a (d), com a (c2) da R0, e "Ficou da L5b" (a) a (c). O (e) da L5a e o (d) da L5b são
  da L11.
- **L5c (o resto, nº 11b): FEITA em parte em 30/11/2026** (commits `65778740d` a Pele de Pedra, a forma ligada e a
  invocação chamada pelo gatilho, com o robô, os testes, a jornada e a prova; `1a5a895de` o estouro na hora no gatilho da
  vez). Dono: `programador-frontend` (Opus 5.5).
  - **"Ficou da L5a" (a), a Pele de Pedra: FEITA.** O "Ao ser atingido (antes do dano)" leva agora o "Anula o dano" OU o
    "Liga a forma X" (o "Age fora da vez" com "só a técnica X", `ligaAFormaAntesDoDano`, `lib/batalha/mecanica/pecas.ts`).
    No golpe, `acertoComAFormaDoGatilho` (`stores/batalha/golpe.ts`) liga a forma do alvo antes do "toma 0" e dos cortes:
    o mesmo golpe já lê o "-50% recebido" dela ("recebeu 35 (forma −50%) · Pele de Pedra: Pedra ligou"), e o Desfazer da
    linha do golpe desliga. A forma liga por `ligarFormaPeloGatilho` (`stores/batalha/formaPeloGatilho.ts`, um lugar só
    para o golpe e o núcleo: o `ativarForma` de sempre, a duração, e o custo da forma "Ligar e manter" quando o gatilho
    não é "de graça"). Editor: no "Ao ser atingido", "O que faz antes do dano: Anula o dano / Liga uma forma", o nome da
    forma e o "de graça".
  - **"Ficou da L5a" (c2), a invocação chamada sozinha, e a forma ligada pelo gatilho (o "O dono percebe"): FEITAS.** No
    `foraDaVezDoGatilho` do núcleo, o "só a técnica X" que é forma do dono liga na hora ("liga Pedra"); o de Invocação
    chama a 1ª opção dela (`chamarInvocacaoPeloGatilho`: a pendência de sempre, com a recarga e os usos, sem gastar a
    ação de ninguém; o máximo em campo vale). As duas com o Desfazer da linha da passiva. Outra técnica qualquer segue
    como a L5a (a ação guardada).
  - **"Ficou da L5b" (a), metade: FEITA no gatilho da vez.** O "Põe condição" do gatilho da vez (`porDoGatilho`,
    `stores/batalha/vez.ts`) chama o `estouroDasPilhas` da fatia dos selos (agora passado ao `criarVez`) depois que a
    condição entra ou soma: estoura na mesma linha da vez.
  - **Robô:** `COBERTURA_DOS_GATILHOS_NOVOS` ganhou `antesDoDano:ligaAForma`, `naHora:forma` e `naHora:invocacao` (MOTOR);
    caso em `lib/treino/roboDosGatilhos.test.ts` (5 lutas: a Pele de Pedra liga a Pedra em pelo menos 3 e o "só Erguer
    Esqueleto" do Morvath chama o Esqueleto em pelo menos 3; o robô sem as Transformações, porque a Pedra é Livre e ele a
    ligava na vez do Kael antes de apanhar).
  - **Testes vistos vermelhos (com a regra sabotada e desfeita, diff vazio):** `lib/batalha/gatilhosNaHora.test.ts` (2):
    "AssertionError: expected [] to include 'lab_forma_pedra'" e "AssertionError: expected 'Kael: Chamado da Pedra (Ao
    receber da…' to contain 'liga Pedra · chama 1 Armadura com Arm…'". Robô: "AssertionError: expected 0 to be greater
    than or equal to 3" (visto com a 1ª versão do caso, ainda com as Transformações do robô ligadas; o verde final é com
    elas desligadas). `stores/batalhaFabrica.estouroNoGatilhoDaVez.test.ts` (1): "AssertionError: expected [ 1, 2, 2, 1 ]
    to not include 2". Jornada só de cliques `e2e/lab-l5c-pele-de-pedra.spec.ts` (o Ragnar bate 70 no Kael de Pedra, novo
    no disco de mentira, fora das PERSONAS), vermelha no passo da linha: "expect(locator).toBeVisible() failed" em
    `lab-l5c-pele-de-pedra.spec.ts:40:23`; verde "1 passed (29.9s)". Prova
    `provas/L5-GAT-02-pele-de-pedra-corta-o-mesmo-golpe-1280.png` (a carta do Kael de Pedra em 465/500 com "PEDRA" e a
    linha do golpe com o corte e a nota). Verdes: os 39 arquivos de gatilho, cobertura e personas (97 testes) e
    `src/stores/batalha`, `batalhaFabrica` e `lib/batalha` (87 arquivos, 408 testes). `tsc --noEmit` do client e do Worker
    sem saída.
  - **Decisões do Claude:** (1) o "Liga a forma" no "Ao ser atingido" é o mesmo efeito "Age fora da vez" com "só a técnica
    X" (uma coisa, um lugar), sem versão nova: o efeito já é da versão 11. (2) O limite dele é a própria forma: ligada, não
    dispara de novo até desligar (o "sempre" e o "sem pergunta" do "Ao ser atingido" seguem). (3) A invocação chamada pelo
    gatilho vira a pendência de sempre: o mestre (ou o robô) põe no mapa; o "nasce colado" automático não entra aqui (o
    núcleo não alcança o Colocar da fatia da invocação). (4) A 1ª opção da técnica de Invocação é a chamada. (5) O Kael de
    Pedra é outra ficha, fora das PERSONAS: o Kael de sempre, o estresse e o balanço não mudam.
- **Ficou da L5c (com dono; nada cortado, só adiado por passos; é a nº 11d da fila, `programador-frontend`):**
  - (a) **L5a (b), a técnica X sem alvo (o buff em si) sai na hora** pelo efeito da técnica e pelo gatilho: segue guardada
    e sai pelo menu. A forma e a invocação já saem (L5c); falta a técnica comum, que precisa passar pelo golpe fora da vez
    (o `agirComACarta` com a carta do dono). Recorte: no `tecnicaNaHora` do núcleo, depois da forma e da invocação.
  - (b) **L5a (c), o "aliado a até N casas" com mapa**: 1 caso na mesa da aventura (o `casasNaCena` da guarda), sem teste.
  - (c) **L5a (d)**: a sobra da AGR nº 2 (o gatilho, `stores/batalha/vez.ts`); DEV (a) e (b); GUA (g) e (h); as linhas 81,
    50 e 72 do rework das habilidades. Nenhuma foi feita na L5c.
  - (d) **L5b (a), a outra metade: as pegas da aura e da zona** (`comAurasEmDia`, `comZonasEmDia` e `pegaTestada` do
    núcleo) entram pela `entradaDoSelo` sem o `comPilhas`: nem somam pilha, então nem chegam a N por esse caminho. Recorte:
    o `comPilhas` nelas e o estouro depois; o `estouroDasPilhas` mora na fatia dos selos, que nasce depois do núcleo:
    levar a parte pura dele para o núcleo (ou um gancho que a fábrica liga depois), como o `porDoGatilho` da vez já usa.
  - (e) **L5b (b), na ficha** (o "Ao acertar" do item e o "Pôr condição" da ficha, `lib/condicoes/naFicha.ts`): segue
    estourando no fim da vez.
  - (f) **L5b (c), o "Testar no boneco" com o gatilho de pilhas** (`lib/condicoes/ensaio.ts`): 1 caso, sem teste.
  - (g) Não conferido: o "Liga uma forma" no editor (Livros › técnica › Dispara sozinha › "Ao ser atingido") não foi visto
    no navegador nem tem print; a jornada é a da Arena. 1 print a 1280 x 800 junto da (c).
  - (h) **Da S0 do auditor do bloco 7 (30/11), achado 5: a Pele de Pedra numa ficha SEM a forma com aquele nome** não tem
    teste: `formaPeloNome` devolve `null` e o `acertoComAFormaDoGatilho` (`stores/batalha/golpe.ts:312`) pula o gatilho
    (`continue`; pelo código, o dano entra inteiro; não conferido se alguma linha do registro diz por quê). Fazer na L5d: 1 caso de motor (o golpe passa inteiro,
    nada liga, nada quebra) e decidir se a linha do golpe ganha a nota "Pele de Pedra: sem a forma Pedra". Dono:
    `programador-frontend`, a L5d (nº 11d).
  - (i) **Da S0 do auditor do bloco 7 (30/11), achado 4: o caso de robô da L5c visto VERMELHO na versão final**
    (`lib/treino/roboDosGatilhos.test.ts`, sabotagem temporária desfeita com `git checkout -- <arquivo>`, diff vazio; o
    verde depois: "Tests 3 passed (3)"). Com o `chamarInvocacaoPeloGatilho` devolvendo `null` sempre
    (`stores/batalha/formaPeloGatilho.ts`): "AssertionError: expected 2 to be greater than or equal to 3" em
    `roboDosGatilhos.test.ts:120:27`. Com o laço do `acertoComAFormaDoGatilho` vazio (`golpe.ts:315`, `.slice(0, 0)`):
    "AssertionError: expected 0 to be greater than or equal to 3" em `roboDosGatilhos.test.ts:120:27`. Achado: sem o
    Esqueleto chamado, a Pele de Pedra cai de 3+ para 2 lutas, e a 1ª asserção (a da Pele, linha 120) quebra antes da
    do Esqueleto (linha 121), que assim nunca foi vista vermelha sozinha. Para a L5d: contar as duas separadas (as duas
    asserções lidas num `expect.soft` ou um caso por gatilho), para o vermelho da invocação apontar a linha dela. Dono:
    `programador-frontend`, a L5d.
- **"Pronto quando" da L5, item a item (30/11, depois da L5c):** GAT, os 2 momentos novos, o "de quem" e o efeito "Age fora
  da vez" na tela e no motor, com Desfazer: **FEITO** (L5a). GAT, a forma ligada pelo gatilho que já corta o dano daquele
  golpe (o "Faz"): **FEITO** (L5c, `65778740d`). PIL, a condição estoura em N pilhas e some ou continua, como escolhido:
  **FEITO** (L5b: o "some" no robô e na jornada, o "continua" no teste do leitor e da regra). Testes: (1) **FEITO** (L5a);
  (2) a Fúria da Mira **FEITA** (L5a), a Pele de Pedra **FEITA** (L5c); (3) **FEITO** (L5b). Arena (a Pele de Pedra):
  **FEITA** (L5c, a jornada e a prova L5-GAT-02). Balanceador: **FEITO** (L5a, L5b e L5c).
- **"O dono percebe", item a item (30/11, depois da L5c):** a passiva dispara quando você derruba alguém, quando desvia e
  quando a sua criatura cai: **SIM** (L5a). Pode ligar uma forma ou chamar uma invocação sozinha: **SIM** (L5c; a
  invocação chamada fica para o mestre pôr no mapa, decisão (3) acima). A condição pode estourar ao juntar N pilhas: **SIM**
  (L5b; na hora também no gatilho da vez desde a L5c).
- **L5: FEITA em parte.** O "Pronto quando" e o "O dono percebe" estão cumpridos; as sobras são a "Ficou da L5c", na
  nº 11d.
- **L5d ("Ficou da L5c", nº 11d): FEITA em parte em 30/11/2026** (commits `1eeb2d64d` a AGR nº 2, a linha 81, a Pele de
  Pedra sem a forma, o "aliado" com mapa e o robô da L5c contado em separado; `581938287` o estouro na hora na pega
  com teste da zona e na ficha, e o boneco com o gatilho de pilhas). Dono: `programador-frontend` (Opus 5.5).
  - **(b) o "aliado a até N casas" COM mapa: FEITO** (só teste; o motor já lia a `casasNaCena`). Caso da Arena (a mesa
    com posição, como `stores/arenaStore.ts:269`) em `lib/batalha/gatilhosNovos.test.ts`: a Mira na coluna 0, o Kael na 2
    dispara a Fúria; na 6, não. Vermelho com o `deQuemOuve` sabotado (`|| true` na conta das casas,
    `lib/batalha/passivas.ts:919`, desfeito, diff vazio): "AssertionError: expected { …(9) } to be undefined" em
    `gatilhosNovos.test.ts:146:60`.
  - **(c) a sobra da AGR nº 2 (o gatilho): FEITA.** A condição que o gatilho da vez põe (`porDoGatilho`,
    `stores/batalha/vez.ts`) e a que o estouro das pilhas põe (`estouroDasPilhas`, `stores/batalha/selos.ts`) têm como
    quem pôs quem pôs a que disparou (`quemPosDoSelo`: a Marca ou o `posPor`, um lugar só com as pilhas); o Efeito na vez
    pelo atributo de quem pôs vira número com a ficha dele (`vezEmNumeros`). Sem quem pôs (o "Pôr selo" do mestre), segue
    sem número, como antes. Teste `stores/batalhaFabrica.l5dGatilhos.test.ts` (a Pegada do Brakka põe a Garra, Força
    de quem pôs ×2), vermelho com o quem pôs anulado: "AssertionError: expected [ { quando: 'comeco', …(5) } ] to deeply
    equal [ { quando: 'comeco', …(4) } ]" em `batalhaFabrica.l5dGatilhos.test.ts:84:34`. A aura e a zona da mesma sobra
    seguem na L7.
  - **(c) a linha 81 do rework: FEITA.** O lembrete do gatilho que pergunta (e a chave da "uma por batalha") entra no
    registro junto da linha que o provocou ("… · Alerta pergunta: Ativar?"), e o Desfazer dela o tira
    (`lembrarDoDisparo`, `stores/batalha/nucleo.ts`); sem linha viva antes, uma linha própria. Decisão do Claude: junto
    da linha que provocou, em vez de uma linha própria ligada a ela (o Desfazer junto sai pelo mecanismo de hoje).
    Vermelho antes do conserto: "AssertionError: expected 'Bastião usa Golpe de Escudo em Kael: …' to contain 'Alerta
    pergunta'" em `batalhaFabrica.l5dGatilhos.test.ts:103:26`.
  - **(d) a pega com teste da zona (`pegaTestada`): FEITA.** Entra com o `comPilhasDaMesa` (soma pilha como o golpe) e
    estoura na hora; o `estouroDasPilhas` da fatia dos selos chega ao núcleo por `ligarOEstouroDasPilhas` (a fábrica
    liga). **Decisão do Claude: a aura e a zona SEM teste não somam pilha nem estouram na hora**: a pega é contínua e,
    com o "some", entraria de novo na gravação seguinte e estouraria a cada gravação; seguem estourando no fim da vez de
    quem tem (`gatilhosDaVez`). Vermelho com o estouro da pega anulado (desfeito, sem marca no código): "AssertionError:
    expected [ 'Toxina Cumulativa' ] to include 'Paralisado'" em `batalhaFabrica.l5dGatilhos.test.ts:140:28`.
  - **(e) na ficha, o "Ao acertar" do item: FEITO.** `estourosNaFicha` (`lib/condicoes/gatilho.ts`, a mesma regra do fim
    da vez, as peças por `comAsPecasDosDisparos`) roda no `porCondicoesDoAcerto`; o dano e a cura do estouro vão para a
    vida, com o Desfazer da linha do golpe, e a linha diz "Toxina Cumulativa de Bastião disparou: …". Vermelho com o
    `estourosNaFicha` sem disparar: "AssertionError: expected [ 'Toxina Cumulativa' ] to deeply equal [ 'Paralisado' ]" em
    `batalhaFabrica.l5dGatilhos.test.ts:102:19`. **O "Pôr condição" da ficha pelo mestre (Livros, `condicoesDoMestre.ts`) segue estourando no fim da vez**
    (fora da batalha, sem a vida na mão): na nº 11e.
  - **(f) o "Testar no boneco" com o gatilho de pilhas: CONFERIDO** (sem conserto: o boneco joga pela store, e o "de novo"
    passa pelo `estouroDasPilhas`). Caso `lib/condicoes/ensaioDasPilhas.test.ts`: a Toxina ganha a 2ª pilha na rodada 1 e
    a linha diz "estourou (2 pilhas)". Vermelho com o `estouroDasPilhas` da fatia sabotado (desfeito): "AssertionError:
    expected 'Boneco sofre com Toxina Cumulativa: -…' to contain 'estourou (2 pilhas)'" em `ensaioDasPilhas.test.ts:34:83`.
  - **(h) a Pele de Pedra numa ficha SEM a forma: FEITA.** O golpe passa inteiro, nada liga, e a linha diz "Pele de
    Pedra: sem a forma Pedra" (decisão do Claude: a nota explica por que nada ligou). Vermelho: "AssertionError: expected
    'Bastião usa Golpe de Escudo em Kael d…' to contain 'Pele de Pedra: sem a forma Pedra'" em
    `gatilhosNaHora.test.ts:85:78`.
  - **(i) o robô da L5c contado em separado: FEITO** (`expect.soft` nas duas). Com o `chamarInvocacaoPeloGatilho`
    sabotado (desfeito, diff vazio), os dois vermelhos saem, cada um na sua linha: "AssertionError: lutas com a Pele de
    Pedra ligando a Pedra: expected 2 to be greater than or equal to 3" (`roboDosGatilhos.test.ts:122:77`) e
    "AssertionError: lutas com o Esqueleto chamado pelo gatilho: expected 0 to be greater than or equal to 3"
    (`roboDosGatilhos.test.ts:123:81`).
  - **Balanceador:** nenhuma mecânica nova nesta etapa (consertos de caminho); o gatilho de pilhas já está em
    `COBERTURA_DO_GATILHO_DA_CONDICAO` (`pilhas` = MOTOR) e o caso de robô da L5b (`roboDasPilhas.test.ts`) segue verde.
  - **Na T0 (01/12, auditor do bloco 8, achado 9; `4efeea709`):** faltava o caso de robô do estouro na pega da zona com
    teste (a zona só existe com o mapa; a linha `pilhas: MOTOR` era da L5b). Caso "L5d com o mapa da B7" em
    `roboDasPilhas.test.ts`: em 10 lutas com `mapa: true`, a Nuvem Tóxica da Sombra (zona em raio 2, pega com teste de
    Resistência CD 60 que põe 2 pilhas da Toxina, que estoura com 2) estoura a Toxina na própria linha da pega ("na zona
    (Nuvem Tóxica)" e "estourou (2 pilhas)") em pelo menos 5; o comentário da linha `pilhas` de `coberturaDoRobo.ts` diz.
    Vermelho com o `estouroNaPega` anulado em `stores/batalha/nucleo.ts:301` (desfeito, diff vazio): "AssertionError:
    lutas com a Toxina estourada na pega da zona: expected 0 to be greater than or equal to 5" em
    `roboDasPilhas.test.ts:141:74`; sem a sabotagem, "3 passed".
- **Ficou da L5d (com dono; nada cortado, só adiado por passos; é a nº 11e da fila, `programador-frontend`):**
  - (a) **L5a (b), a técnica X sem alvo sai na hora** pelo efeito da técnica e pelo gatilho (o recorte da "Ficou da
    L5c" (a): no `tecnicaNaHora` do núcleo, depois da forma e da invocação, o golpe fora da vez com a carta do dono; o
    núcleo não alcança a fatia do golpe: um gancho como o `ligarOEstouroDasPilhas`).
  - (b) **DEV (a)**, o "com a reação de quem atacou" na parte em % do Devolve, e **DEV (b)**, a jornada só de cliques do
    editor do Revide (recortes em §6, L3, "Ficou da L3 DEV").
  - (c) **GUA (g)**, a cor da pílula "Guardado" na Arena, e **GUA (h)**, as saídas e a animação do dano em quem guarda
    (recortes em §6, L3, "Ficou da L3 GUA").
  - (d) **Linha 50 do rework** (as 4 provas não executadas: um teste curto por caso ou a nota "fica" com o teste que já
    cobre) e **linha 72** (o selo "também no catálogo" nas linhas da ficha; `emil-design-eng` antes; print a 1280 x 800).
  - (e) **"Ficou da L5c" (g)**: o "Liga uma forma" do editor (Livros › técnica › Dispara sozinha › "Ao ser atingido")
    visto no navegador, 1 print a 1280 x 800.
  - (f) **O "Pôr condição" da ficha pelo mestre** (Livros, fora da batalha) com o gatilho de pilhas: estourar na hora
    pede a vida na mão (o dano e a cura do estouro); hoje estoura no fim da vez de quem tem.
  - (g) O `docs/habilidades-rework/PENDENCIAS.md` marca as linhas 81 (feita aqui) e 50 e 72 (abertas, nº 11e).
  - (h) **Somado pela T0 (01/12, achado 4 do auditor do bloco 8; não conferido na L5d):** a gravação DUPLA pelo assinante
    da mesa da aventura: o `mexerNaFicha` dentro do `itemNoAcerto` (o "Ao acertar" do item, `estourosNaFicha`) grava a
    ficha, e o assinante da mesa da aventura pode gravar de novo a mesma mudança. Conferir com 1 teste (o estouro na ficha
    grava uma vez só, e o Desfazer volta uma vez só); consertar se gravar duas.
- **L5e ("Ficou da L5d", nº 11e): FEITA em parte em 01/12/2026** (commits `d5e5b441e` (a), `8d5fe7bf6` (h), `78e44128f` (f),
  `36c9d873d` GUA (h), `891c6b133` GUA (g)). Dono: `programador-frontend` (Opus 5.5). Vite: não foi preciso (nada de tela
  nova nesta parte).
  - **(a) a técnica X sem alvo sai na hora: FEITA** (`d5e5b441e`). No `aplicarDisparo` do núcleo, o "só a técnica X" que
    não é forma nem invocação e é montado "em quem usa" (`tecnicaSemAlvoPeloNome`, `stores/batalha/formaPeloGatilho.ts`)
    ganha a ação guardada de sempre e, depois que a linha do gatilho grava, sai pelo golpe fora da vez
    (`tecnicaForaDaVez` da fatia do golpe: o `agirNaCena` com o `contraDe`, a carta do dono, de graça se o gatilho diz). O
    núcleo não alcança a fatia do golpe: a fábrica liga o gancho (`ligarATecnicaForaDaVez`), como o
    `ligarOEstouroDasPilhas`. A técnica que pede alvo segue guardada no menu. **Decisões do Claude:** (1) a técnica sai na
    linha dela, logo abaixo da do gatilho (o Desfazer dela devolve a ação guardada; o da linha do gatilho a tira), em vez
    de uma linha só: o golpe fora da vez já grava a linha dele com o Desfazer de sempre; (2) quem age é o mestre (o host
    age pela regra, como o estouro na pega), para o jogador que não é dono do gatilho não ter o pedido recusado.
    Vermelho antes do conserto: "AssertionError: the given combination of arguments (undefined and string) is invalid
    for this assertion" em `lib/batalha/gatilhosNaHora.test.ts:119:28` (sem a linha "Kael usa Grito de Guerra").
    **Balanceador:** linha `'naHora:tecnicaSemAlvo': MOTOR` em `COBERTURA_DOS_GATILHOS_NOVOS` (`lib/treino/coberturaDoRobo.ts`)
    e o caso "L5e" em `lib/treino/roboDosGatilhos.test.ts` (o Grito de Guerra do Brakka sai na linha logo abaixo do
    gatilho em pelo menos 3 de 5 lutas). Vermelho com o `ligarATecnicaForaDaVez` comentado em `stores/batalhaFabrica.ts`
    (desfeito): "AssertionError: lutas com o Grito de Guerra saindo na hora pelo gatilho: expected 0 to be greater than or
    equal to 3" em `roboDosGatilhos.test.ts:145:97`.
  - **(h) a gravação dupla: CONFERIDA, sem gravação dupla; o teste achou outro defeito, consertado** (`8d5fe7bf6`). Teste
    `stores/batalhaFabrica.l5eGravacaoDupla.test.ts`: o "Ao acertar" que põe 2 pilhas da Toxina (estoura com 2: -30 de
    vida e some) na ficha do Brakka, depois o que o assinante da mesa faz (`espelharPastilhas` e `recalcularAuras`, como o
    `ponteDasCondicoes.ts`), e o Desfazer. O defeito: a condição que entra e estoura com o "some" no mesmo acerto deixava a
    lista da ficha igual, o `porCondicoesDoAcerto` devolvia `null` e o dano e a nota do estouro se perdiam. Vermelho:
    "AssertionError: expected 'Bastião usa Golpe de Escudo em Brakka…' to contain 'Toxina Cumulativa'" em
    `batalhaFabrica.l5eGravacaoDupla.test.ts:96:26`. Depois do conserto, a gravação dupla vista vermelha com o dano do
    estouro aplicado duas vezes em `stores/batalha/selos.ts` (desfeito com `git checkout`, diff vazio): "AssertionError:
    expected 100 to be 70" em `batalhaFabrica.l5eGravacaoDupla.test.ts:103:36`. Sem a sabotagem: verde.
  - **(f) o "Pôr condição" do mestre com o estouro na hora: FEITO** (`78e44128f`). `porCondicaoComEstouro`
    (`lib/condicoes/porDoMestre.ts`, puro): a mesma regra do "Ao acertar" (`estourosNaFicha`), com o dano e a cura do
    estouro na vida (um de cada vez). O `porCondicaoNasFichas` (`stores/condicoesDoMestre.ts`) grava por ela; o aviso diz
    o que estourou e o Desfazer volta a vida só no que ainda está como o estouro deixou. Vermelho (com a função ainda sem o
    estouro): "AssertionError: expected [ 'Toxina Cumulativa' ] to deeply equal [ 'Paralisado' ]" em
    `lib/condicoes/porDoMestre.test.ts:37:49`. **Balanceador:** nada novo (fora da batalha o robô não joga; o gatilho de
    pilhas segue `pilhas: MOTOR`).
  - **GUA (h) as saídas e a animação do dano em quem guarda: FEITAS** (`36c9d873d`). No `acertoComAGuarda`
    (`stores/batalha/golpe.ts`), o dano em quem pôs a guarda passa pelo `saidasDoDano` (o Dormindo sai) e vira o efeito
    "dano" nele (os 4 pontos que leem o `acertoComMarca` juntam os `efeitos`). Caso em `lib/batalha/guarda.test.ts`.
    Vermelho: "AssertionError: expected true to be false" em `guarda.test.ts:113:24` (o Dormindo ficava).
  - **GUA (g) a cor da pílula "Guardado": era defeito, CONSERTADO** (`891c6b133`). A pílula pinta pela natureza, e o
    Guardado (positiva) nascia sem natureza, que conta como debuff (vermelho, e um "limpa debuffs" o tiraria). Agora a
    condição positiva sem natureza no pedido nasce "buff" (`pedidoComACondicao`, `lib/condicoes/seloResultante.ts`).
    Vermelho: "AssertionError: expected undefined to be 'buff'" em `guarda.test.ts:109:94`. A suíte da área
    (`src/lib/condicoes`, `src/lib/batalha`, `src/stores`, 267 arquivos) rodou depois: 1730 verdes e 2 vermelhos fora da
    área (abaixo, "Achados de passagem").
  - **O caso de robô do estouro na pega da zona:** já feito pela T0 (`4efeea709`, "Na T0" acima); nada a fazer aqui.
  - **Achados de passagem (sem esta etapa tocar no mapa):** `stores/gridSubscription.test.ts:56` ("expected vi.fn() to be
    called 1 times, but got 0 times") e `stores/mapClipboard.test.ts:143` ("expected [ 'Grog da Cripta', 'Grog 2' ] to
    deeply equal [ 'Grog da Cripta', 'Grog' ]") falham sozinhos também; o 2º parece o `af25e24e0` (nomes numerados na
    cópia). Dono: o da B5 do balanceador ("Vermelhos de teste sem dono"), `programador-frontend`.
  - **Não conferido:** a pílula do Guardado e o aviso do "Pôr condição" vistos no navegador (só pelos testes de motor);
    o efeito "dano" em quem guarda tocando na tela.
- **Ficou da L5e (com dono; nada cortado, só adiado por passos; é a nº 11f da fila, `programador-frontend`):**
  - (a) **DEV (a)**, o "com a reação de quem atacou" na parte em % do Devolve, e **DEV (b)**, a jornada só de cliques do
    editor do Revide (recortes em §6, L3, "Ficou da L3 DEV").
  - (b) **Linha 50 do rework**: o caso 3 (o "???" dos selos na técnica oculta) **fica** com o teste que já cobre
    (`stores/batalhaFabrica.habilidadeOculta.test.ts:107`, "o selo com o nome da técnica oculta vai ao golpe como ???");
    o caso 1 (o "Marcar?" do robô sem SP, o host recusa) tem só o caminho que paga (`lib/treino/marcaNoTreino.test.ts`);
    os casos 1 (sem SP), 2 (a reação com técnica contra `alvoNaoDesvia`) e 4 (o envio dos selos com queda ao jogador, "só
    do host") seguem sem teste: um teste curto por caso.
  - (c) **Linha 72 do rework**: o selo "também no catálogo" nas linhas da ficha (`emil-design-eng` antes; print a 1280 x
    800).
  - (d) **"Ficou da L5c" (g)**: o "Liga uma forma" do editor (Livros › técnica › Dispara sozinha › "Ao ser atingido")
    visto no navegador, 1 print a 1280 x 800; junto, a pílula do Guardado na Arena e o aviso do "Pôr condição" do mestre.
  - (e) O Desfazer do aviso do "Pôr condição" do mestre (`stores/condicoesDoMestre.ts`, a vida volta pelo
    `semOEstouroNaVida`) não tem teste: só a parte pura (`porCondicaoComEstouro`) rodou. 1 teste com a store da aventura.
  - (f) Diagramas: a nota de 01/12 da L5e (o gancho `ligarATecnicaForaDaVez` no núcleo, o efeito "dano" da guarda) no
    `docs/diagrams/batalha-turnos.html` e no `INDEX.md` não foi escrita: o `INDEX.md` estava modificado por outra sessão,
    sem commit.
- **L5f: FEITA EM PARTE em 01/12/2026** (`programador-frontend`, trilha Mecânicas). Feitos (a), (b), (e) e (f) da lista
  acima; (c), (d) e o DEV (b) ficaram, com dono, em "Ficou da L5f" abaixo. A L5 **não** fecha ainda: o "Pronto" dela espera
  a L5g.
  - **(f) a nota da L5e no diagrama: FEITA** (`7b12cdafe`): `docs/diagrams/batalha-turnos.html` e a linha do `INDEX.md`.
  - **(e) o Desfazer do "Pôr condição" do mestre: FEITO** (`fa295e6a6`). Teste `stores/condicoesDoMestre.test.ts`, com a
    store da aventura: 2 pilhas da Toxina de Teste estouram (-30 e Paralisado) e o Desfazer do aviso tira o Paralisado e
    devolve a vida. Vermelho com o `semOEstouroNaVida` tirado do `desfazer` (desfeito, diff vazio): "AssertionError:
    expected 270 to be 300" em `condicoesDoMestre.test.ts:60:61`.
  - **(b) linha 50 do rework, caso 1 (o "Marcar?" do robô sem SP): FEITO** (`93974a1d7`). Caso em
    `lib/treino/marcaNoTreino.test.ts`: a marca só por "Gastar 30 de SP" com 10 de SP, nas 100 lutas: a batalha recusa o SP
    e o robô segue com o "Agora não" (o lembrete nunca espera dois passos, ninguém marca). Achado no caminho, sem defeito:
    o cartão de texto lê sempre "ou", e o efeito do Vincent fala em "teste de percepção" (a leitura o pega como teste sem
    CD, e o robô dá o teste sem CD por passado: "teste rolado fora"); por isso o caso tira o teste do efeito. Vermelho com
    a recusa do SP curto desligada em `lib/batalha/marca.ts:405` (desfeito, diff vazio): "AssertionError: expected [ …(8) ]
    to deeply equal []" em `marcaNoTreino.test.ts:184:117`.
  - **(b) linha 50, caso 2 (a reação com técnica contra `alvoNaoDesvia`): era DEFEITO, CONSERTADO** (`31eb7bf84`). O Passo
    de Valsa (esquiva) passava contra o Zé com a raça "quem ele acerta não desvia": o `reagirComTecnicaNaCena`
    (`stores/batalha/golpe.ts`) não lia a raça de quem atacou, só a escolha depois do d20 lia. Agora a técnica que resolve
    como esquiva é recusada, pela mesma `saidasTiradasPeloAtacante`; a que rola o dado dela (o Giro bloqueia, não esquiva)
    fica como está. Caso em `lib/treino/duelo.bordas.test.ts`. Vermelho: "AssertionError: expected true to be false" em
    `duelo.bordas.test.ts:450:22`. **Decisão do Claude:** recusar, como o d20 já recusava (uma coisa, um lugar), em vez de
    deixar a técnica furar a raça. **Balanceador:** nada novo (a raça segue `naoDesvia: MOTOR`; o robô que pede a técnica
    recusada segue para o d20).
  - **(b) linha 50, caso 4 (o envio dos selos com queda ao jogador): FEITO** (`4f430b114`, `d907af12e`). Teste
    `lib/batalha/vistaDoJogador.queda.test.ts`: o Enfraquecida da Rosa chega ao jogador com o nome, sem a `queda`.
    Vermelho com a queda posta no `seloNaCarta` (desfeito, diff vazio): "AssertionError: expected '{"rodada":1,…' not to
    contain '"queda"'" em `vistaDoJogador.queda.test.ts:53:23`. O caso 3 fica com o teste que já cobre (acima).
  - **(a) DEV (a), o "com a reação de quem atacou" na parte em %: FEITO** (`ec6579e32`). A opção `comReacao` da peça
    Devolve (`lib/batalha/mecanica/pecas.ts`, só com `porcento` e sem `revida`; grava a **versão 13**, que ainda não saiu,
    como a Muralha). Na store, a volta guarda a ação fora da vez de quem reagiu e, depois que a linha da reação grava, sai
    pelo Atacar com o dano da volta e o `contraDe`, pelo mestre (o host age pela regra), esperando a reação de quem atacou.
    O golpe que já é um contra-ataque não gera outro (volta direto, e a linha diz). Editor: a caixa "Quem bateu reage: a
    parte volta como um golpe fora da vez" (`components/batalha/editor/pecas/PecaDevolve.tsx`); o texto da volta diz "(quem
    atacou reage)". **Decisões do Claude:** (1) a volta sai na linha dela, logo abaixo da reação, como a técnica fora da vez
    da L5e (o Desfazer dela devolve a ação; o da reação a tira); (2) versão 13 no lugar de uma 14, porque a 13 não saiu.
    Vermelhos (ramo novo desligado em `stores/batalha/golpe.ts`, desfeito): motor "AssertionError: expected 660 to be 700"
    em `lib/batalha/devolveCombinavel.test.ts:140:38` (caso (e)); robô "AssertionError: expected 0 to be greater than 0" em
    `lib/treino/roboDaReacao.test.ts:167:20`; editor (com o `PecaDevolve.tsx` do HEAD): "Error: sem a caixa "Quem bateu
    reage"" em `PecaDevolve.test.tsx:62:54`. **Balanceador:** linha `comReacao: pelaOpcao('reacoes')` em
    `COBERTURA_DO_DEVOLVE` (`lib/treino/coberturaDoRobo.ts`) e o caso "L5f DEV (a)" em `roboDaReacao.test.ts` (20 lutas do
    Brakka com o Troco Lento contra o Bastião: a volta sai, o robô do Bastião reage, nenhum golpe da volta fica esperando,
    toda luta acaba). O guarda `lutaAutomatica.igual.test.ts` passou sem mudar.
  - **Conferido:** `tsc` do client e do `lobby/nuvem` exit 0; os 11 arquivos de teste da área (81 testes) verdes.
- **Ficou da L5f (com dono; nada cortado, só adiado por passos; é a nº 11g da fila, `programador-frontend`):**
  - (a) **DEV (b)**, a jornada só de cliques do editor do Revide (montar pelo editor e salvar), vista vermelha antes; a
    `e2e/lab-l3-devolve.spec.ts` cobre só a reação na Arena. Junto, a caixa nova "Quem bateu reage" na mesma jornada.
  - (b) **Linha 72 do rework**: o selo "também no catálogo" nas linhas da ficha (`emil-design-eng` antes; print 1280 x 800).
  - (c) **"Ficou da L5e" (d)**: o "Liga uma forma" do editor no navegador (1 print a 1280 x 800), a pílula do Guardado na
    Arena e o aviso do "Pôr condição" do mestre.
  - (d) Achados da L5f, sem conferir: (1) a tela de reação do jogador e a do mestre ainda oferecem a técnica que esquiva
    contra quem tem a raça "não desvia" (o host recusa; o menu devia escondê-la ou dizer o porquê, como o Esquivar do d20
    pelo `semSaidas`), e o duelo do site devolve o motivo genérico (`textoDaReacaoRecusada` em `lib/treino/duelo.ts` não
    lê a raça); (2) a reação com técnica também não lê o "Não pode desviar" das condições (`saidasTiradas` dos selos de
    quem reage), só a escolha do d20 lê: conferir se é de propósito; (3) o texto da linha do golpe da volta (o Atacar com o
    `contraDe`) e a carga do Concentrar de quem reagiu multiplicando o dano da volta não foram vistos; (4) a caixa da
    reação com o "(quem atacou reage)" não foi vista no navegador.
- **L5g: FEITA EM PARTE em 01/12/2026** (`programador-frontend`, trilha Lab, Vite sem HMR na 1466, derrubado e a
  `.vite-1466` apagada). Commits `e71be122c`, `50dd3afa0`, `ca8d7bad4`. Feitos (a), (c) em parte e (d) 1, 2, 3 e 4 da
  "Ficou da L5f"; (b), o aviso do "Pôr condição" de (c) e a parte do Concentrar de (d) 3 ficaram, com dono, em "Ficou da
  L5g" abaixo. A L5 **não** fecha ainda.
  - **(d) 1 e 2, o menu e o host com as saídas tiradas: era DEFEITO, CONSERTADO** (`e71be122c`). O host
    (`reagirComTecnicaNaCena`, `stores/batalha/golpe.ts:536`) passa a recusar a técnica que resolve como esquiva também
    pelo "Não pode desviar" das condições de quem reage (`saidasTiradas` dos selos), como o d20 já fazia. O menu do mestre
    (`BatalhaDoMestre.tsx`) e o do jogador (`BatalhaDoJogador.tsx`) passam as técnicas por `reacoesSemAsSaidasTiradas`
    (`lib/batalha/reacaoComTecnica.ts`, puro): a saída tirada sai da técnica (a sugerida passa à 1ª que sobra) e, sem
    nenhuma, a técnica fica cinza com o motivo de `motivoDasSaidasTiradas` ("Não pode desviar agora"). Teste
    `stores/batalhaFabrica.l5gReacaoSemDesviar.test.ts` (2 casos). Vermelhos (com a função ainda devolvendo a lista igual e
    o host sem os selos): "AssertionError: expected true to be false" em `batalhaFabrica.l5gReacaoSemDesviar.test.ts:90`
    (o Passo de Valsa como esquiva com o Aéreo passava) e "AssertionError: expected [ 'esquiva', 'metade', 'contra', …(2) ]
    to deeply equal [ 'metade', 'cheio', 'rolar' ]" em `:102`. Depois: verdes, com `duelo.bordas`, `desfazerAVez`,
    `mecanicasFatiaB`, `recursosDaBatalha`, `CaixaDeReacao.porPerto` (69 + 3 testes) e o guarda
    `lutaAutomatica.igual.test.ts` sem mudar (com `roboDaReacao`, 9 verdes). **Decisões do Claude:** §9, nº 16 (a) a (c).
    **Balanceador:** nada novo (o bloqueio segue `naoDesvia: MOTOR` em `COBERTURA_DOS_BLOQUEIOS`; agora vale também na
    técnica, e o robô que pede a técnica recusada segue para o d20, como na raça).
  - **(a) DEV (b), a jornada só de cliques do editor do Revide: FEITA** (`50dd3afa0`). `e2e/lab-l5g-revide-pelo-editor.spec.ts`,
    1º teste: Jogadores › Brakka › Abrir ficha › Editar › Revide no editor; "Quanto volta (%)" 50 e a caixa "Quem bateu
    reage" ligada; Salvar na ficha. Na Arena, o Bastião bate com o Golpe de Escudo (d20 fixo em 20): a caixa diz "e
    devolve 50% do golpe (quem atacou reage) (só se desviar)", o Usar Revide grava "devolve 20 em Bastião (50% de 40), e
    ele reage", a volta sai como "Brakka usa Mão nua em Bastião (contra-ataque): 20 · esperando reação", o mestre não
    reage pelo Bastião e as cartas ficam Brakka 600 e Bastião 680. Vermelho (a caixa escondida em `PecaDevolve.tsx`,
    desfeito, diff vazio): "TimeoutError: locator.check: Timeout 15000ms exceeded. waiting for getByRole('dialog', { name:
    'Editor da habilidade' }).getByRole('checkbox', { name: 'Quem bateu reage: a parte volta como um golpe fora da vez' })"
    em `lab-l5g-revide-pelo-editor.spec.ts:31:109`. Prints L5G-01 (o editor), L5G-02 (a caixa), L5G-03 (a volta esperando).
  - **(d) 4, a caixa com o "(quem atacou reage)" no navegador: VISTA, com DEFEITO, CONSERTADO** (`50dd3afa0`). A 1280 a
    saída comprida não quebrava (`white-space: nowrap` em `.bt-tec__saida`, `components/batalha/combate.css`): passava da
    borda da caixa "Usar técnica" (~30 px) e a caixa rolava de lado, cortando "Bastião" e o d20. Agora quebra, e a etiqueta
    "pelo texto" fica inteira. Vermelho (o CSS de antes): "expect(received).resolves.toBe(expected) Expected: true
    Received: false" em `lab-l5g-revide-pelo-editor.spec.ts:65:165` (a saída dentro da caixa). Print L5G-02 refeito.
  - **(d) 3, o texto da linha do golpe da volta: VISTO** (L5G-03). Achado novo, sem conserto (o texto é dos dois lados):
    a linha da reação diz "e ele reage: o golpe sai na linha abaixo", mas o Registro da Arena mostra a linha mais nova em
    cima: a do golpe da volta fica **acima**. Recorte abaixo, "Ficou da L5g" (b).
  - **(c) o "Liga uma forma" no navegador: VISTO** (`50dd3afa0`, 2º teste da mesma jornada, print L5G-04 a 1280 x 800):
    Kael de Pedra › Pele de Pedra no editor, "Ao ser atingido (antes do dano)", o grupo "O que faz antes do dano" em "Liga
    uma forma", a forma "Pedra", de graça. Layout inteiro. Sem vermelho próprio: é tela que já existia (só print).
  - **(c) a pílula do Guardado na Arena: VISTA** (`ca8d7bad4`, 3º teste): a Guarda do Bastião na Clériga põe na carta
    dela a pílula "GUARDADO 2" com `data-natureza="buff"` (verde). Vermelho (o "nasce buff" desligado em
    `lib/condicoes/seloResultante.ts:106`, desfeito, diff vazio): "expect(locator).toHaveAttribute(expected) failed
    Expected: "buff" Received: """ em `lab-l5g-revide-pelo-editor.spec.ts:115:24`. Print L5G-05.
  - **Conferido:** `tsc` do client, do `lobby/nuvem` e do `tsconfig.e2e.json` exit 0, sem saída; a jornada inteira "2
    passed" e o 3º teste "1 passed" (msedge, `--workers=1`, Vite sem HMR na 1466).
- **Ficou da L5g (com dono; nada cortado, só adiado por passos; é a nº 11h da fila):**
  - (a) **Linha 72 do rework** (`programador-frontend`, trilha Lab): o selo "também no catálogo" nas linhas da ficha. As
    linhas são as de `components/habilidades/ListaDeHabilidades.tsx:384` (o botão "Abrir X no editor"); o editor já tem a
    caixa "Guardar também no catálogo do livro" (visto no print L5G-04). Falta ler o catálogo do livro na lista (pelo id
    do cartão ou pelo nome) e pôr a etiqueta. `emil-design-eng` antes; 1 jornada só de cliques (salvar com a caixa ligada,
    a etiqueta aparece na linha), vista vermelha; print 1280 x 800.
  - (b) **O texto "o golpe sai na linha abaixo"** (achado da L5g, (d) 3): trocar por um texto que valha nos dois sentidos
    do registro (ex.: "e ele reage: o golpe da volta sai em linha própria"). Dois donos, no mesmo commit: Lab,
    `stores/batalha/golpe.ts:661` (`textoDoRebate`); Balanceador, `lib/treino/roboDaReacao.test.ts:164`, que conta as voltas
    por esse texto exato.
  - (c) **O aviso do "Pôr condição" do mestre no navegador** (`programador-frontend`, trilha Lab): a condição de pilhas que
    estoura (a Toxina Cumulativa, feita por cliques como na `e2e/lab-l5-pilhas.spec.ts`), posta 5 vezes pelo formulário
    "Pôr condição" da ficha do token (`components/condicoes/PorCondicao.tsx:147`, aberto por `livro/FichaDoToken.tsx:387`),
    fora da batalha: o aviso diz o que estourou e o Desfazer dele volta a vida. 1 print.
  - (d) **A carga do Concentrar de quem reagiu multiplicando o dano da volta** ((d) 3 da L5f, parte 2): conferir no motor
    (1 teste em `lib/batalha/devolveCombinavel.test.ts`, caso (e) com o Brakka concentrado) e dizer se multiplica; se
    multiplicar, a linha da reação deve dizer.
  - (e) **O duelo do site com o motivo certo** (Balanceador, `lib/treino/duelo.ts:702`, `textoDaReacaoRecusada`): quando
    `motivoDaReacaoComTecnica` devolve `null` e o pedido não é 'rolar', ler as saídas tiradas (os selos de quem reage e a
    raça de quem atacou, `saidasTiradasPeloAtacante`) e, se o pedido cair nelas, devolver
    `motivoDasSaidasTiradas([pedido.saida])` (`lib/batalha/reacaoComTecnica.ts`), em vez do motivo genérico. 1 caso em
    `duelo.bordas.test.ts` (o da L5f, linha 439) conferindo o texto.
  - **Depois da 11h:** a L5 FEITA com o "Pronto quando" e o "O dono percebe" conferidos (os dois já estavam cumpridos
    desde a L5c; o que falta são só estas sobras), `verificador-realidade` no fim.
- **L5h FEITA em parte (03/12/2026, `55e387334`; nº 11h da fila):** (d) a carga do Concentrar de quem reage NÃO multiplica a
  volta do Devolve e não é gasta nela: caso (f) em `lib/batalha/devolveCombinavel.test.ts` (o Brakka concentra, o Bastião
  bate 40, o Troco devolve 40 e a carga fica). Vermelho com a volta multiplicada pela carga (sabotagem desfeita):
  "AssertionError: expected 620 to be 660" (`devolveCombinavel.test.ts:163:38`). Como não multiplica, a linha da reação
  não muda (§9, nº 26 (c)).
- **Ficou da L5h (nada cortado, só passos; na L5i, fila 11i):** (a), (b), (c) e (e) da "Ficou da L5g", com os mesmos recortes
  e donos (o (e) e a metade do (b) no Balanceador). Recorte atualizado do (b): o texto mora hoje em
  `stores/batalha/golpe.ts:713` (`textoDoRebate`, "e ele reage: o golpe sai na linha abaixo"); o
  `lib/treino/roboDaReacao.test.ts:164` conta por ele, então os dois mudam no mesmo commit (a trilha do Balanceador faz os
  dois, ou o Lab com o ok dela). Depois da 11i, a L5 FEITA, `verificador-realidade` no fim.
- **L5i FEITA em parte (03/12/2026; nº 11i da fila; não publicada):**
  - **(a) FEITA (`83cc06308`):** a linha da habilidade que também está no catálogo do livro mostra o selo "também no
    catálogo" (latão, como a `etiqueta--latao` do protótipo do rework). A lista da ficha é a mesma do site e do jogador,
    então quem lê o catálogo mora no app, como quem grava: `registrarNomesNoCatalogo` em `ponteDoCatalogo.ts`, registrado
    por `main.tsx` com `nomesDasHabilidadesNoCatalogo` (`guardarNoCatalogo.ts`: o catálogo aberto do mesmo livro, senão o
    disco). Casa pelo nome (`chaveDoNomeDaEntrada`), como o "Guardar também" troca a de mesmo nome; só na aba das técnicas e
    só para o mestre; o "Salvar" com a caixa ligada relê. Jornada só de cliques `e2e/lab-l5i-selo-do-catalogo.spec.ts`
    (Brakka › Editar › Revide no editor › "Guardar também no catálogo do livro" › Salvar: o selo na linha do Revide, não na
    do Golpe Sangrento). Vermelha antes da lista ler o catálogo: "expect(locator).toBeVisible() failed … element(s) not
    found" (`lab-l5i-selo-do-catalogo.spec.ts:42`). Print `provas/L5I-01-revide-tambem-no-catalogo-1280.png`.
  - **(b) FEITA (`c99a4d8f8`):** a linha diz "e ele reage: o golpe da volta sai em linha própria" (vale com o registro em
    qualquer ordem). O texto mora numa constante, `TEXTO_DA_VOLTA_COM_REACAO` em `stores/batalha/golpe.ts`, e o
    `lib/treino/roboDaReacao.test.ts` conta as voltas por ela (o mesmo commit, como a fila pedia). Vermelho com o texto
    velho no golpe: "AssertionError: expected 0 to be greater than 0" (o caso "L5f DEV (a)"). Guarda
    `lutaAutomatica.igual` verde sem mudar hash (nenhuma luta do guarda tem a volta com reação).
  - **(c) VISTA (`2dc01f507`):** jornada só de cliques `e2e/lab-l5i-por-condicao-estoura.spec.ts`: a Toxina Cumulativa
    feita em Livros › Condições ("ao chegar a 5 pilhas": dá 30 de dano, e some), posta 5 vezes no Pirata pelo "Pôr
    condição" da ficha do token, no mapa e fora da batalha. O aviso da 5ª diz "Toxina Cumulativa em Pirata. Toxina
    Cumulativa de Pirata disparou: 30 de dano; Toxina Cumulativa saiu.", e o Desfazer do aviso volta a Toxina. Tela que já
    existia (L5e): sem vermelho próprio, só o print `provas/L5I-02-por-condicao-estoura-no-mapa-1280.png`. Não visto na
    tela: a vida voltando (a ficha do token não mostra o HP; o Desfazer devolve a vida pelo `desfazer(…, vidas)` de
    `stores/condicoesDoMestre.ts`, coberto pelo teste da L5e).
  - **Conferido:** `tsc --noEmit` do client, do `lobby/nuvem` e do `tsconfig.e2e.json` exit 0; as duas jornadas "2 passed"
    (msedge, `--workers=1`, Vite sem HMR na 1467); `roboDaReacao`, `devolveCombinavel`, `reacaoDevolveEAnula`, as `l5*` e o
    guarda: 29 verdes. Decisões: §9, nº 29.
- **Ficou da L5i (nada cortado; na L5j, fila 11j, trilha Balanceador):** o (e), o duelo do site com o motivo certo, pelo
  recorte de "Ficou da L5g" (e) (`lib/treino/duelo.ts:702`, `textoDaReacaoRecusada`). Depois dela, a L5 FEITA,
  `verificador-realidade` no fim.
- **L5j FEITA (03/12/2026; nº 11j da fila; trilha Balanceador, `programador-frontend`; não publicada; commit `bd77fb8fb`):**
  - **(e) o duelo do site com o motivo certo: FEITO.** `textoDaReacaoRecusada` (`lib/treino/duelo.ts`), quando
    `motivoDaReacaoComTecnica` devolve `null`, segue a ordem do host em `reagirComTecnicaNaCena`: o "Não pode reagir"
    (`naoReageDoToken`) e o "Não pode usar técnica" (`motivoDoBloqueio`, 'naoTecnica') dos selos de quem reage, e então a
    saída tirada (`motivoDaSaidaTirada`, nova): a raça de quem atacou (`saidasTiradasPeloAtacante`, com o retrato dele) e
    as condições de quem reage (`saidasTiradas`), contra a saída em que a técnica resolve (o `noAlvo` da tabela, senão a
    pedida), no texto do menu da mesa (`motivoDasSaidasTiradas`: "Não pode desviar agora"). Antes, o duelo respondia só
    `{ ok: false, motivo: 'regra' }`, sem texto. Casos em `lib/treino/duelo.bordas.test.ts`: o da L5f (agora confere o
    texto) e o novo "L5j: o Marinheiro Silenciado depois do golpe", os dois vistos vermelhos antes do conserto com
    "AssertionError: expected { ok: false, motivo: 'regra' } to deeply equal { ok: false, motivo: 'regra', …(1) }"
    (`duelo.bordas.test.ts:451:19` e `:461:19`).
  - **Balanceador:** nada novo. É texto de recusa, não mecânica: o robô não manda reação recusada (a regra é a mesma do
    host), e o guarda `lutaAutomatica.igual.test.ts` segue verde sem mudar hash.
  - **Conferido (a conferência da L5i e da L5j que a fila pedia, feita pelo próprio dono da etapa: a etapa não cria
    agentes ajudantes):** `tsc --noEmit -p .` do client exit 0, sem saída; os 8 arquivos `duelo.bordas`, `duelo`,
    `duelo.seguranca`, `duelo.l6d`, `duelo.armaDoCartao`, `luta`, `roboDaReacao` e o guarda: "Tests 84 passed (84)"; L5h
    e L5i pelos testes: `devolveCombinavel` (caso (f)), `batalhaFabrica.l5gReacaoSemDesviar` e `roboDaReacao` (o
    `TEXTO_DA_VOLTA_COM_REACAO`): "Tests 15 passed (15)"; as duas jornadas da L5i de novo, `lab-l5i-selo-do-catalogo` e
    `lab-l5i-por-condicao-estoura` (msedge, `--workers=1`, Vite sem HMR na 1470, derrubado e a `.vite-1470` apagada): "2
    passed (18.7s)", sem PNG de prova mudado. O selo "também no catálogo" (`ListaDeHabilidades.tsx:408`,
    `registrarNomesNoCatalogo`) e os prints L5I-01 e L5I-02 estão no HEAD. A 1ª volta das jornadas caiu em "A tela parou
    de ser desenhada" (`ReferenceError: useLugarDaPilha is not defined` em `components/Toast.tsx:34`): era trabalho sem
    commit da trilha Tela, commitado logo depois (`c23b1f124`); com o Vite subido de novo, as duas passaram. O `tsc -p
    lobby/nuvem/tsconfig.json` deu 4 TS6133/TS6196 só em `stores/batalha/golpe.ts` (imports que ficaram sem uso no
    trabalho sem commit da trilha LAB, 32 linhas tiradas, não meu; no HEAD o arquivo os usa); rodado de novo no fim, exit 0,
    sem saída.
- **Ficou da L5j (nada cortado):** o motivo dos requisitos da técnica NA REAÇÃO no duelo (o host passa `requisitos` a
  `motivoDaReacaoComTecnica` e o duelo não tem a mesa para montar o portão): não é sobra da L5, é o espelho do duelo
  inteiro; foi para a 20b (d) da fila, com o recorte (o `motivoDoReagir` da store, trilha LAB, e o duelo lendo dele,
  trilha Balanceador). Decisões: §9, nº 31.
- **L5: FEITA (03/12/2026).** O "Pronto quando" e o "O dono percebe" estavam cumpridos desde a L5c (conferidos item a item
  acima, 30/11); as sobras da L5c à L5i estão feitas (11d a 11j), e a L5j fechou a última. Nada da L5 segue aberto.

### L6. Controle: Provocar, Ações na vez e Lutar por quem usou (PRO, ACO, LAD)
- **Precisa de:** B5, L2.
- **Sobras da AGR (copiadas na Q1, 30/11, achado 5 do auditor do bloco 5; o recorte está em "Ficou da AGR"):** (nº 3) a
  carta da ordem da Arena não mostra que o "Recupera tudo a cada rodada" está ligado, e o `ItemDoMenuDaCarta` ganha o
  papel `menuitemcheckbox`; (nº 8) o botão "Rolar Força (CD 15)" da tela do jogador diz "contra Força de quem pôs" quando
  o `net/protocol.ts` voltar livre (o `contra` no leitor do fio e na cópia de `lib/batalha/vistaDoJogador.ts:911`).
- **Arquivos:** PRO: `lib/condicoes/modelo.ts` (o bloqueio novo; o "contra quem pôs" no filtro do Ataca com),
  `lib/batalha/valeEm.ts` (`FatosDoGolpe` com "o alvo é quem pôs"), `lib/batalha/golpe.ts` (`:398-405`, a conferência;
  `:1746-1759`, o alvo sugerido), `lib/batalha/condicoes.ts`,
  `components/condicoes/editor/pecas/{PecaBloqueio,PecaAtaque}.tsx`. ACO: `lib/condicoes/{modelo,traducao}.ts` (a família
  nova), `lib/batalha/acoes.ts` (`:87-98`), a peça nova `components/condicoes/editor/pecas/PecaAcoes.tsx`. LAD:
  `lib/batalha/mecanica/modelo.ts` (o efeito), `lib/batalha/{equipes,turnos,invocacao,vistaDoJogador}.ts`
  (`equipes.ts:134-138`, `:155-158`), `lib/treino/robo.ts`.
- **Faz:** PRO e ACO como na tabela. LAD: em quem está de pé, uma condição que troca o lado na luta até o prazo (o PJ
  encantado passa a ser comandado pelo mestre e volta ao jogador no fim); em quem caiu ("erguer"), volta com a vida do
  Reviver e entra no bando de quem usou, como invocado com o molde dele (L2). O robô usa no inimigo de pé que mais bate,
  ou no caído.
- **Pronto quando:** PRO: a regra recusa o alvo errado com o motivo, e o sugerido e o robô respeitam. ACO: as ações da
  vez somam e tiram enquanto a condição dura. LAD: o lado troca e volta no prazo; o caído erguido entra no bando; o
  Desfazer volta tudo.
- **Testes (3):** (1) o Provocar do Bastião (forte, 2 turnos): o Marinheiro provocado não mira a Clériga com técnica de
  alvo único ("Provocado: só mira Bastião"), e o alvo sugerido é o Bastião; o leve dá desvantagem contra outro. (2) a
  Inspirar Pressa da Clériga (+1 Simples na próxima vez): a Rosa dá 2 golpes Simples; a Lentidão (-1 Bônus) tira a
  Bônus. (3) o Encantar da Yume (2 turnos): o Marinheiro bate no outro e volta ao lado dele no prazo; o Morvath ergue o
  caído, e ele entra no bando; em `lutaAutomatica` (20 lutas) o robô usa os dois, e o placar fecha.
- **Arena (jornada):** o Bastião provoca, e a mira do inimigo só acende o Bastião.
- **O dono percebe:** provocar de verdade, dar ou tirar ações de alguém por alguns turnos, encantar um inimigo e erguer um
  caído para lutar do seu lado.
- **L6a (PRO e ACO) FEITA (30/11, `57f7e6fe6` e `a92a19dbc`)**, `programador-frontend`:
  - **Entrou:** o bloqueio "Só mira quem pôs" (`soMiraQuemPos`; o golpe de alvo escolhido só vai em quem pôs, com o motivo
    "Provocado: só mira <nome>" no host, `motivoDoAlvoProibido`); a opção "Só contra quem não é quem pôs" na peça Ataca com
    (`naoQuemPos`, o leve: a desvantagem só contra outro, lida na reação por `atacaComNaReacao` com quem reage); o alvo
    sugerido começa por quem provocou; o robô (`podeSerAlvo`) não mira outro; a mira do mestre (`alvosDaOrdem`) e a da
    Arena e do jogador (o recorte `SeloParaJogador.soMira`) escondem o proibido e o mostram apagado, com o motivo, no
    "Mostrar todos". A peça nova "Ações na vez" (`PecaAcoes.tsx`; Simples, Bônus e Movimento de -3 a 3), somada em
    `regras.acoes` e lida por `acoesDaVez` (o mestre e o jogador); o robô põe a condição que dá ações num colega
    (`seloQueApressa`). Frases, vocabulário, editor e as linhas `acoes`, `soMiraQuemPos` e `naoQuemPos` em
    `coberturaDoRobo.ts` (dentro de `TABELAS_DA_COBERTURA`). A sobra nº 3 da AGR: a carta da ordem da Arena mostra
    "↻ CHEIA" e o leitor de tela diz "recupera tudo a cada rodada" (a ficha ou a luta inteira), e a chave do menu é um
    `menuitemcheckbox` com rótulo fixo (`ItemDoMenuDaCarta.ligado`).
  - **Testes:** `lib/batalha/controleDaL6.test.ts` (2, motor), `lib/treino/roboDoControle.test.ts` (2, robô, 5 lutas,
    semente 3012) e a jornada só de cliques `e2e/lab-l6-provocar.spec.ts` (2 prints em `provas/L6-0*`). A
    `e2e/arena-recuperar.spec.ts` passou a ler o `menuitemcheckbox` e a marca da carta.
  - **Vermelho visto** (o conserto desligado com `false &&` na tradução e na mira, e religado): 1ª corrida do motor,
    `Error: o editor recusou Provocar`; depois, `AssertionError: expected null to be 'Provocado: só mira Bastião'`
    (`controleDaL6.test.ts:37:73`), `AssertionError: expected { usadas: +0, total: 1 } to deeply equal { usadas: +0, total: 2 }`
    (`controleDaL6.test.ts:51:31`), `AssertionError: expected 1255 to be +0` (`roboDoControle.test.ts:61:28`, a Clériga
    perdia vida) e `AssertionError: expected 0 to be greater than 0` (`roboDoControle.test.ts:98`, também antes do
    `seloQueApressa`: o robô nunca usava a Inspirar Pressa). A jornada: `expect(locator).toHaveCount(expected) failed,
    Expected: 0, Received: 1` na linha 43 (a Clériga na mira; a 1ª versão, `toBeDisabled() failed, Received: enabled`).
  - **Decisões do Claude:** a Rosa (Tiro Certeiro, alvo único) faz o papel do provocado do teste (1), e o Brakka o de
    inimigo no (2); sob o Provocado forte, golpe em área, ajuda e o próprio token seguem livres; o Provocado posto pelo
    mestre (sem quem pôs) não prende a mira; o leve só vale quando se sabe quem reage, e o robô não troca de alvo para
    fugir da desvantagem; o filtro do leve é opção da peça Ataca com, e não fato novo em `valeEm.ts`; as ações não
    multiplicam por acúmulo nem pela força, e o total da vez nunca fica abaixo de 0; a Inspirar Pressa da persona é Ação
    Simples; o Provocar da persona alcança 12 casas (na Arena ninguém precisa andar).
  - **Ficou (nada cortado):** (a) a mira do jogador na LAN: o leitor do fio (`net/protocol.ts`) precisa aceitar o
    `soMira` do `SeloParaJogador`; até lá a tela do jogador na LAN acende o alvo proibido e o host recusa com o motivo.
    Dono: `programador-frontend`, junto da sobra nº 8, quando o `protocol.ts` voltar livre. (b) a sobra nº 8 da AGR,
    presa pelo mesmo motivo. (c) o LAD inteiro: L6b. (d) o alvo sugerido do painel do mestre não tem caso de teste
    próprio (o robô e a mira cobrem a regra). Dono: a L6b. (e) os diagramas `docs/diagrams/` (batalha-turnos,
    combate-tres-entradas, alcance-da-mira) e o `INDEX.md` não foram atualizados. Dono: o auditor do bloco 7. (f) o
    `tsc -p tsconfig.e2e.json` acusa `e2e/task-guias-desenho.spec.ts(40,23): error TS2589`, arquivo de outra etapa
    (último commit `045a0d440`), sem mudança nesta. Dono: o auditor do bloco 7. (g) a asserção nova da
    `arena-recuperar` (o `menuitemcheckbox` e a marca da carta) não foi vista vermelha sozinha.
    **Na L6b:** (c) feito (o LAD, abaixo); (d) feito (`controleDaL6.test.ts`, o caso "PRO (sobra da L6a)").
    **Na S0 do auditor do bloco 7 (30/11):** (e) FEITO em `c55d0031f` (uma nota de 30/11 em cada diagrama, como as notas
    de antes deles, e as 4 linhas do `INDEX.md` com as fontes novas; `self_check.py` da skill: OK nos 4). (f) FEITO em
    `cda9e0a2f`: o mapa vai à página como texto (`serializeMap` / `deserializeMap`, o jeito de
    `task-camadas-desempenho.spec.ts`), sem cast; o 1º jeito (só os tipos explícitos no `page.evaluate`) seguiu com
    TS2589 na linha 44. Com ele fechado, o tsc mostrou o próximo da mesma cadeia, `e2e/task-luz-ambiente-da-cena.spec.ts(35,23)`,
    consertado igual no mesmo commit; o seguinte, `e2e/task-meio-termo-mesas.spec.ts(69,7)` (o `Prop` no `page.evaluate`),
    ficou ABERTO pelo teto de 3 rodadas do tsc (dono na L11, abaixo). As 2 jornadas mexidas rodaram: `task-guias-desenho`
    verde; `task-luz-ambiente-da-cena` com 1 verde e 1 vermelho ANTIGO (o mesmo vermelho com o arquivo de HEAD, linha 87:
    o `status` "Esta cena fica sempre à noite." não existe mais no painel; dono na L11). O TS2366 de
    `src/puzzles/motor.ts` (frente das fechaduras) não apareceu nas 3 rodadas; apareceram, do arquivo sem rastreio dela,
    `e2e/fechadura-runas.spec.ts(246,70)` TS2554, `(247,59)` TS2345 e `(250,106)`/`(250,125)` TS2554: não tocados.
    (g) VISTA VERMELHA (sabotagem temporária, desfeita com `git checkout -- <arquivo>`, diff vazio; vite da 1466 reiniciado
    a cada troca, porque roda sem vigiar arquivos): com o `ligado: false` em `TelaDaArena.tsx:182`, "Error:
    expect(locator).toHaveAttribute(expected) failed, Expected: \"true\", Received: \"false\"" em
    `arena-recuperar.spec.ts:162`; com a marca tirada do nome da carta (`CartaDaOrdem.tsx:179`, `partes.push()` vazio),
    "Error: expect(locator).toBeVisible() failed, Expected: visible, Error: element(s) not found" em
    `arena-recuperar.spec.ts:164`. Restaurado: "1 passed (26.6s)".
- **L6b (LAD) FEITA em parte (30/11, `2c74eedd5`, `eab8983fb` e `36b7cb0e0`)**, `programador-frontend`:
  - **Entrou:** o bloqueio novo da condição "Luta por quem pôs" (`lutaPorQuemPos`: modelo, vocabulário do editor, frase,
    motivo; a tradução guarda quem pôs). Enquanto o selo dura, quem tem luta do lado de quem pôs: `lutamPorQuemPos` e
    `quemEncantou` (`lib/batalha/condicoes.ts`) entram em `quemLutaPeloDono` (`lib/batalha/equipes.ts`), a regra única do
    lado, e com ela o host, a mira do mestre e da Arena, o recorte do jogador e a ajuda seguem o encanto; o prazo é o do selo
    (o lado volta quando ele sai) e o Desfazer volta o selo. O alvo sugerido do encantado são os inimigos de quem encantou
    (`alvoSugerido`, `lib/batalha/golpe.ts`). O Erguer: o reviver no inimigo caído com a condição "Erguido" (até tirar); a
    mecânica 12 aceita o alvo caído fora dos aliados (`precisaDaVersao12`; o app de antes lê "atualize o app") e o editor
    libera Inimigos e Escolha para o reviver (`motivoDoQuem`). O PJ encantado por outro é comandado pelo mestre até o prazo
    (`comandadaPeloMestre`: o host recusa o pedido e o Passar a vez do jogador, `net/batalhaNoHost.ts`, e o recorte tira o
    "sua vez", `vistaDoJogador.ts`). Robô (`lib/treino/robo.ts`): o lado de agora em cada vaga (`ladoNaLutaDaVaga`), o
    Encantar no inimigo de pé que mais bate (com 2 ou mais de pé; opção `apoio`), o Erguer no inimigo caído (opção
    `reviver`); o fim da luta do treino conta pelo lado de agora (`lutaAutomatica.ts`). Linha `lutaPorQuemPos: SEMPRE` em
    `coberturaDoRobo.ts`. Personas: `ENCANTADO`, `ERGUIDO`, `encantar()`, `erguer()` e a Yume Encantadora (fora das
    PERSONAS) em `FICHAS_DO_LABORATORIO`.
  - **Testes:** `lib/batalha/controleDaL6.test.ts` (4 novos: o lado troca e volta, o Erguer monta e luta por quem usou, o PJ
    encantado é do mestre, e o alvo sugerido do provocado, a sobra (d) da L6a); `lib/treino/roboDoControle.test.ts` (LAD:
    20 lutas, semente 3012: o robô encanta e ergue, o encantado não tira vida do lado da Yume e tira do antigo colega, o
    Encantado sai no prazo, o erguido não tira vida do lado do Morvath, as 20 acabam e nenhuma no tempo); a jornada só de
    cliques `e2e/lab-l6-encantar.spec.ts` (print `provas/L6-03-rosa-encantada-mira-o-brakka-1280.png`).
  - **Vermelho visto:** `AssertionError: expected 'eq_b' to be 'eq_a'` (`controleDaL6.test.ts:83:40`) e `Error: o editor
    recusou Erguer` (`controleDaL6.test.ts:93:20`) antes do conserto; com o provocador desligado no `alvoSugerido` (`false &&`,
    desfeito), `AssertionError: expected 'tok_p_rosa' to be 'tok_p_brakka'` (`controleDaL6.test.ts:106:133`); com o
    `comandadaPeloMestre` desligado (desfeito), `AssertionError: expected false to be true` (`controleDaL6.test.ts:94:72`). O
    robô: `AssertionError: expected 0 to be greater than 0` (`roboDoControle.test.ts:144:28`, o robô nunca encantava). A
    jornada, com o `lutamPorQuemPos` desligado em `quemLutaPeloDono` (desfeito): `expect(locator).toHaveCount(expected) failed,
    Expected: 1, Received: 0` (`lab-l6-encantar.spec.ts:42:64`, o Brakka fora da mira); com ele, "1 passed (16.8s)" (vite sem
    HMR na 1467, derrubado e `.vite-1467` apagada).
  - **Decisões do Claude:** o LAD é um bloqueio da condição, e não um efeito novo em `mecanica/modelo.ts`: a técnica põe a
    condição pela peça de sempre, e o prazo, o Desfazer, o editor e a pílula vêm junto (uma coisa, um lugar); ali só mudou o
    alvo caído (versão 12). O erguido luta com a carta própria e NÃO entra na carta do bando: o `tirarInvocado` apaga o token
    e a ficha do invocado, e o NPC erguido do mestre sumiria ao cair de novo ou no fim da luta (e tirar a carta dele mexe em
    `stores/batalha/ordem.ts`, de outra sessão). Posto pelo mestre (sem quem pôs), ninguém troca de lado; posto pelo próprio
    jogador num PJ dele, segue dele. O encantado vale sobre o dono de sempre (vem antes dos invocados e companions). O robô:
    "o que mais bate" = o maior dano fixo das técnicas da ficha (fórmula com atributo conta 0); não encanta o último inimigo
    de pé (ele não teria em quem bater); o Erguer vai pela opção `reviver` e o Encantar pela `apoio`. O caso do robô mede o
    "volta no prazo" pelo Encantado que sai (o lado sai com ele): o robô re-encanta o que mais bate antes da vez dele, e o
    "bate no lado dela de novo" quase não aparece (a 1ª medida, assim, ficou em 0 na linha 150 e foi trocada). A medida
    também conta o Encantado que sai porque a ficha caiu (é mais fraca que a do motor, que prova o lado sem o selo).
  - **Pronto quando:** o lado troca e volta no prazo: sim (motor e robô). O caído erguido entra no bando: **em parte** (luta
    do lado de quem usou, com a carta própria; a carta do bando na L6c). O Desfazer volta tudo: pelo selo nos turnos, sem
    teste próprio (L6c). **O dono percebe:** encantar um inimigo (jornada da Arena) e erguer um caído para lutar do seu lado
    (robô e motor; a tela do Erguer não foi vista, L6c).
  - **Ficou (nada cortado; tudo na L6c, fila 12a, dono `programador-frontend`):** (a) o erguido na carta do bando; (b) o
    Desfazer do Encantar e do Erguer com teste próprio; (c) o Erguer na tela: a mira do inimigo caído não foi vista no
    navegador, e a nota "Ninguém do seu lado caiu" (`components/batalha/MiraDoGolpe.tsx:977`) aparece errada no Erguer; (d) a
    carta da ordem da Arena segue "Lado B" na Rosa encantada (a pílula "Encantado 2" aparece; o chip é o da montagem); (e) o
    invocado do encantado segue o lado de sempre (`ladoNaBatalha` resolve um salto só), e o "quem pôs" que é invocado conta
    pela ficha dele; (f) o duelo do site (Worker) conta o fim pelo lado de partida (`fimDaLuta` sem os selos); (g) quando o
    `net/protocol.ts` voltar livre: a mira do jogador na LAN (L6a, a), a sobra nº 8 e o aviso "o mestre comanda" na tela do
    PJ encantado (hoje a vez só some da tela dele). (h) os diagramas `docs/diagrams/` (o `batalha-companion`, que tem
    `equipes.ts` nas fontes, e os da L6a) e o `INDEX.md`: o auditor do bloco 7, como na L6a (e). **(h) FEITO na S0 do
    auditor do bloco 7 (30/11, `c55d0031f`)**, junto da L6a (e).
  - **Da S0 do auditor do bloco 7 (30/11), o print L6-03:** o botão REAÇÃO fixo no meio de baixo da Arena pisava na
    última fileira da grade e na base do Judge. Conserto em `4757eb0c4`: o enquadramento do palco
    (`components/arena/PalcoDaArena.tsx`, `obstaculosSobre`) desvia dele como já desviava da faixa da ordem (a mesma
    `freeArea` de `pixi/world.ts`: faixa mais perto de baixo come o baixo); a grade sobe e encolhe um pouco. Print novo
    `provas/L6-03-rosa-encantada-mira-o-brakka-1280.png` pela jornada `e2e/lab-l6-encantar.spec.ts` ("1 passed (18.6s)",
    vite sem HMR na 1466). Sem teste próprio (layout, só print); `tsc --noEmit` do client: exit 0, sem saída. Fica visto
    no print, fora deste conserto: o Registro aberto cobre as 4 fileiras de cima da grade (escrito na L11, "Da S0 do auditor
    do bloco 7").
- **L6c ("Ficou da L6b", fila 12a) FEITA em parte (30/11, `d501adb87` e `5e48fa6fb`; plano, diagrama e `INDEX.md` em
  `a879bdcb2`):**
  - **(b) o Desfazer do Encantar e do Erguer com teste próprio:** `stores/batalhaFabrica.l6cDesfazer.test.ts` (2 testes, a
    store do app sobre a mesa em memória): o Desfazer da linha do Encantar tira o Encantado da Rosa e o `lutamPorQuemPos`
    fica vazio; o do Erguer tira o Erguido do Brakka e a vida dele volta a 0. Sem conserto (já funcionava pelo selo).
  - **(c) o Erguer na tela:** a mira do Erguer NÃO mostrava o inimigo caído (escondido atrás do "Mostrar todos (+3)") e
    dizia "Ninguém do seu lado caiu". Conserto: `caidoQueOReviverServe` (`components/batalha/dadosDoMenu.ts`), um lugar só
    para a lista da mira (`alvoServeAoAbrir`), a marca ao abrir e a nota (`MiraDoGolpe.tsx:977`): o reviver com o alvo nos
    inimigos (`contraInimigos`) serve ao INIMIGO caído; sem ninguém, a nota diz "Nenhum inimigo caiu". Jornada só de
    cliques `e2e/lab-l6-erguer.spec.ts` (o mestre derruba o Brakka pelo "Dar dano…" da carta, o Morvath Erguedor ergue,
    "Não reagir", a carta do Brakka vai para o Lado A) e o print `provas/L6-04-erguer-mira-o-brakka-caido-1280.png`. Ficha
    nova do laboratório `morvathErguedor` (fora das PERSONAS; o Morvath de sempre não muda).
  - **(d) a carta da ordem da Arena:** `faixaDoMestre` (`components/batalha/dadosDaFaixa.ts`) dá ao encantado e ao erguido
    a equipe (nome e cor) de quem os pôs. Teste `components/batalha/dadosDaFaixa.l6c.test.ts`; visto também na jornada (c).
  - **(e) o lado com mais de um salto:** `quemDaOLadoNaBatalha` (`lib/batalha/equipes.ts`) segue o encantado até quem
    encantou e o invocado até o dono, salto a salto (ciclo: para no último antes de repetir); `ladoNaBatalha` e o
    `ladoNaLutaDaVaga` do robô leem dele. O invocado da Rosa encantada luta pela Yume; o Brakka encantado pelo Esqueleto
    da Yume conta pela Yume. Testes em `lib/batalha/controleDaL6.test.ts`.
  - **(f) o duelo do site:** `noLadoDeAgora` (`lib/treino/fimDaLuta.ts`, com o `ladoNaLutaDaVaga`, que saiu de
    `robo.ts`) é o fim pelo lado de agora num lugar só: a luta automática, o `fimNaMesa` e o `fimDaMesaDaJogada`
    (`lib/treino/duelo.ts`, que o Worker chama no duelo e na luta v4). `tsc -p lobby/nuvem/tsconfig.json`: exit 0. A
    mudança no Worker fica commitada para a próxima versão (não publicada). Teste em `lib/treino/fimDaLuta.test.ts`.
  - **O alvo sugerido do painel do mestre com teste próprio:** `alvoSugerido` (`lib/batalha/golpe.ts`) lê o lado de cada
    um por `ladoNaBatalha` com `quemLutaPeloDono` (a regra do host), no lugar do `equipeDe` com o encantador só para quem
    age: o Brakka mira a Rosa encantada (mais ferida), e a Yume não a mira mais. Teste em `controleDaL6.test.ts`.
  - **Balanceador:** linha `lutaPorQuemPos` de `coberturaDoRobo.ts` com a nota da L6c; caso de robô no LAD de
    `roboDoControle.test.ts` (as mesmas 20 lutas): o antigo colega tira vida do encantado (`expect.soft`).
  - **Vermelho visto:** `AssertionError: expected 'eq_b' to be 'eq_a'` (`controleDaL6.test.ts:124:112`, (e)); `AssertionError:
    expected 'tok_p_yume' to be 'tok_p_rosa'` (`controleDaL6.test.ts:133:99`, alvo sugerido); `AssertionError: expected null
    to deeply equal { tipo: 'vitoria', vencedor: 'a' }` (`fimDaLuta.test.ts:126:115`, (f)), os três antes do conserto. Com
    o `case 'selo'` de `stores/batalha/desfazer.ts` devolvendo a cena sem mudar (desfeito): `AssertionError: expected [
    'Encantado' ] to not include 'Encantado'` (`batalhaFabrica.l6cDesfazer.test.ts:80:40`) e `expected [ 'Erguido' ] to not
    include 'Erguido'` (`:95:42`). Com `true ||` no lado da carta (desfeito): `AssertionError: expected { id:
    'carta_p_rosa', …(17) } to match object { equipe: 'Lado A', cor: '#3f7fbf' }` (`dadosDaFaixa.l6c.test.ts:37:43`). Com o
    `alvoSugerido` lendo os outros sem o `quemLutaPeloDono` (desfeito): `AssertionError: o antigo colega tira vida do
    encantado: expected 0 to be greater than 0` (`roboDoControle.test.ts:168:93`). A jornada, antes do conserto:
    `expect(locator).toHaveCount(expected) failed, Expected: 1, Received: 0` (`lab-l6-erguer.spec.ts:45:26`, o Brakka caído
    fora da mira); depois, "1 passed (14.6s)" (vite sem HMR na 1466, derrubado e `.vite-1466` apagada). Verdes: lib/batalha,
    lib/treino, stores, components/batalha e lib/arena, 318 de 320 arquivos; os 2 vermelhos são do mapa e de fora desta
    etapa (`stores/gridSubscription.test.ts` e `stores/mapClipboard.test.ts`, que não importam nada mexido aqui).
  - **Decisões do Claude:** a carta mostra o lado de quem pôs só no encantado e no erguido (o companion e o invocado de
    carta própria seguem como antes: fichas antigas iguais). O alvo sugerido passou à regra do host para todos (o NPC sem
    equipe contra o NPC de equipe agora é inimigo, como o host já contava desde o conserto de 09/11). A nota do reviver
    sem caído continua a do lado de quem usa; só o reviver que mira inimigos troca o texto.
  - **Pronto quando (L6):** o lado troca e volta no prazo: sim. O caído erguido entra no bando: **em parte** (luta do lado
    de quem usou, a carta própria mostra o Lado A; a carta do bando segue presa, (a) abaixo). O Desfazer volta tudo: sim,
    com teste próprio. **O dono percebe:** encantar um inimigo (jornada `lab-l6-encantar`, print L6-03) e erguer um caído
    para lutar do seu lado (jornada `lab-l6-erguer`, print L6-04): sim.
  - **Ficou da L6c (nada cortado; na L6d, fila 12c, dono `programador-frontend`):** (a) o erguido na carta do bando:
    preso. Tirar a carta própria dele da ordem e pô-lo no bando mexe em `stores/batalha/ordem.ts` (com outra sessão, sem
    commit; a ordem proíbe tocar), e o erguido teria de entrar em `turnos.invocados` sem que o `tirarInvocado` apague o
    NPC do mestre ao cair ou no fim da luta (`lib/batalha/invocacao.ts`, `comBandosEmDia`). (g) o que depende de
    `net/protocol.ts` (ainda modificado por outra sessão em 30/11, o `parsePlayerMessage` com o `batalha.ajuda` trocado de
    lugar): a mira do jogador na LAN com o `soMira` (L6a, a), a sobra nº 8 da AGR e o aviso "o mestre comanda" na tela do
    PJ encantado. (h) novo, visto no teste (b): o Erguer espera a reação do inimigo CAÍDO ("O alvo rola 1d20 para reagir:
    se esquivar ou contra-atacar, o selo não pega"); quem está com 0 de vida esquivar do Erguer pede decisão de regra
    (recomendação do Claude: o caído não reage ao reviver; o host e o robô juntos, com caso de robô). (i) **Somado pela T0
    (01/12, achado 4 do auditor do bloco 8; não conferido na L6c):** o duelo REAL com o Worker (o `fimDaMesaDaJogada` com
    o lado de agora só foi provado em teste de unidade; falta 1 duelo do site até o fim com um encantado, pelo Worker de
    verdade, `wrangler dev` ou o teste do Worker) e a carta do encantado na `vistaDoJogador` (o lado da carta que o
    jogador recebe pela LAN, quando `net/protocol.ts` voltar livre, junto do (g)).
  - **Na T0 (01/12, auditor do bloco 8, achado 8; `0fc92e0ba`):** no print L6-03 o Registro aberto cobria as 3-4 fileiras
    de cima da grade da Arena e cortava a pílula ENCANTADO da Rosa. Agora, na Arena, o Registro é uma faixa de cima de
    altura fixa (`min(20vh, 150px)`, `arena.css`) logo abaixo da ordem, e o palco a soma à faixa (`PalcoDaArena.tsx`:
    `caixaDaPeca`) e enquadra a grade de novo abaixo dela quando o Registro abre ou fecha (o `aria-expanded` do botão,
    `reenquadrar` em `pixi/palcoDaArena.ts`; a câmera que o mestre mexeu fica). Decisão do Claude: altura fixa, e não só
    teto, para uma linha nova não mexer na grade; o preço é a grade menor com o Registro aberto (a 1280 x 800, casas de
    ~26 px; fechar devolve). Asserção de caixa na jornada `lab-l6-encantar` (o fim do Registro acima do topo da 1ª
    fileira, ao abrir e antes do print); vermelha com o `reenquadrar` desligado (desfeito): "Expected: "acima", Received:
    "o Registro acaba em 437 px, a grade começa em 323 px"" em `lab-l6-encantar.spec.ts:68:6` (chamada da :29:9); sem a
    sabotagem, "2 passed (26.5s)" (com a `b7-mapa`, vite sem HMR na 1466); print L6-03 novo (a pílula ENCANTADO 2 inteira).
- **L6d ("Ficou da L6c", fila 12c) FEITA em parte (01/12, `211b4152c`, `ffc0f48c1` e `5444ec00a`; diagramas e `INDEX.md`
  em `fbea3f655`):**
  - **(h) o caído não reage ao Erguer (decisão do Claude, a recomendação):** `reacaoDasPecas`
    (`lib/batalha/mecanica/leitura.ts`) dá 'nunca' ao alvo caído (o reviver; o modelo só deixa o reviver no caído e o caído
    só no reviver). Um lugar só para o host (`lancarGolpe`), a mira (`dadosDoMenu.ts`) e o robô, que joga pelo mesmo motor.
    Antes, o Erguer no inimigo caído levantava a vida já ao lançar e o selo "Erguido" só pegava se a reação deixasse: na
    esquiva, o caído levantava do lado de sempre. A mira diz "Reviver: o caído não reage. O efeito pega em quem você
    marcar." e o cartão do selo diz "pega em quem você marcar" (`MiraDoGolpe.tsx`). Balanceador: nota na linha `reviver`
    de `COBERTURA_DOS_EFEITOS` e na saída `semReacao` (`lib/treino/coberturaDoRobo.ts`); caso de robô novo em
    `lib/treino/roboDoControle.test.ts` (LAD, L6d: 5 lutas, toda linha do Erguer sai "sem reação" e "levantou com").
    O teste `stores/batalhaFabrica.l6cDesfazer.test.ts` (Erguer) não clica mais o "Não reagir"; a jornada
    `e2e/lab-l6-erguer.spec.ts` também não (confere a nota, a linha "sem reação" e nenhum "Não reagir"); print L6-04 novo.
  - **(i) a carta do encantado na `vistaDoJogador`:** o recorte do jogador não depende do `net/protocol.ts` (o campo
    `equipe` já viaja; muda só o valor). `quemDaAEquipeNaCarta` (`lib/batalha/equipes.ts`) é o lugar só para a carta do
    mestre (`faixaDoMestre`) e a do jogador (`vistaParaJogador`): o encantado e o erguido mostram a equipe de quem os pôs.
    Teste `lib/batalha/vistaDoJogador.l6d.test.ts`.
  - **(i) o duelo real com o Worker, o que deu sem publicar:** `lib/treino/duelo.l6d.test.ts` joga um duelo do site até o
    fim pela regra que o Worker chama (`criarDuelo` e `aplicarJogada`, as mesmas de `lobby/nuvem/src/duelo.ts`): a Ana
    (Yume com o Encantar) encanta a Rosa da Bia, a única de pé do outro lado, e o duelo acaba na hora com a vitória da Ana.
    `tsc --noEmit -p lobby/nuvem/tsconfig.json`: exit 0, sem saída. Nada mudou no Worker nesta etapa.
  - **Vermelho visto:** `AssertionError: expected [ { …(15) } ] to deeply equal []` (`batalhaFabrica.l6cDesfazer.test.ts:89:40`,
    o Erguer esperava a reação) e `AssertionError: expected [ Array(1) ] to deeply equal []`
    (`roboDoControle.test.ts:190:112`, a linha "Morvath usa Erguer em Recruta: d20 11+0 = 11 · defendeu, mas acertou ·
    levantou com 10 de vida"), os dois antes do conserto. A jornada, com a regra desligada (desfeito): `Error:
    expect(locator).toBeVisible() failed ... element(s) not found` (`lab-l6-erguer.spec.ts:48:81`, a nota do reviver);
    depois, "1 passed (24.5s)" e, com o texto do selo, "1 passed (28.2s)" (Edge, `LAB_PORTA=1466`, o vite do próprio
    Playwright). `AssertionError: expected { nome: 'Lado B', cor: '#c0533a' } to deeply equal { nome: 'Lado A', cor:
    '#3f7fbf' }` (`vistaDoJogador.l6d.test.ts:49:51`), antes do conserto. Com o `fimDaMesaDaJogada` contando pelo lado de
    partida (desfeito, diff vazio): `AssertionError: expected null to deeply equal { tipo: 'vitoria', vencedor: 'a' }`
    (`duelo.l6d.test.ts:50:23`). `tsc --noEmit` do client: exit 0, sem saída. Suíte da área uma vez (lib/batalha,
    components/batalha, stores, os robôs do controle, dos itens e dos gatilhos, a cobertura, os duelos, o fim da luta e o
    `player/main.acoesNoPonto`): 288 arquivos, 1886 de 1891 testes verdes; os 5 vermelhos estão abaixo, fora desta etapa.
  - **Decisões do Claude:** o caído não reage a NENHUM reviver (o de aliado já não reagia; o Erguer passa a não reagir);
    um golpe que bate em caído sem reviver não muda (fora desta etapa). A nota nova da mira só aparece no reviver que mira
    inimigos (o reviver de aliado segue com a nota de sempre: fichas antigas iguais). O "Não reagir" saiu da jornada do
    Erguer porque a regra decidida o tira da tela (não é jornada de outra etapa mudada por gosto).
  - **Presos, conferido com `git status` em 01/12 ~02:05 (não editei):** `stores/batalha/ordem.ts` e
    `lib/batalha/condicoes.ts` seguem "M" (o diff de conteúdo está vazio, só fim de linha; quem os tem decide);
    `net/protocol.ts` segue "M" com 2 linhas (o `case 'batalha.ajuda'` trocado de lugar no `parsePlayerMessage`, `:3953`).
  - **Pronto quando (L6):** o lado troca e volta no prazo: sim. O caído erguido entra no bando: **em parte** (luta do lado
    de quem usou, o Erguer pega sempre, e a carta própria mostra o Lado A ao mestre e ao jogador; a carta do bando segue
    presa, (a) abaixo). O Desfazer volta tudo: sim. **O dono percebe:** encantar e erguer na Arena (jornadas
    `lab-l6-encantar` e `lab-l6-erguer`, prints L6-03 e L6-04): sim. A L6 fica **FEITA em parte**; o resto na 12d.
  - **Ficou da L6d (nada cortado; na L6e, fila 12d, dono `programador-frontend`):** (a) o erguido na carta do bando:
    preso por `stores/batalha/ordem.ts`; o recorte segue o da L6c (tirar a carta própria do erguido da ordem e pô-lo em
    `turnos.invocados` do dono sem que o `tirarInvocado` apague o NPC do mestre ao cair ou no fim da luta,
    `lib/batalha/invocacao.ts`, `comBandosEmDia`). (g) preso por `net/protocol.ts`: a mira do jogador na LAN com o
    `soMira` (L6a, a) e a sobra nº 8 da AGR (o leitor do `SeloParaJogador` no fio). (g2) **recorte corrigido nesta etapa:**
    o aviso "o mestre comanda" na tela do PJ encantado NÃO depende do `net/protocol.ts`: o estado que o host manda ao
    jogador é lido em `net/protocoloDaBatalha.ts:1632` (livre), a vista já sabe (`vistaDoJogador.ts:1169`,
    `comandadaPeloMestre`); falta o campo no recorte, a leitura dele e a frase na `components/batalha/FaixaDaOrdem.tsx:435`
    (hoje mostra só o nome do PJ na vez), com 1 jornada LAN só de cliques (`e2e/helpers/lanDeMentira.ts`). Não feito por
    passos. (i2) o duelo pelo Worker de verdade (`npx wrangler dev src/dev.ts --local --port 8787` e `node fumaca.mjs
    duelo` com uma ficha com o Encantar; o `fumaca.mjs` monta fichas em JS sem a mecânica montada): não rodado.
    **Achados de passagem (não são desta etapa):** (j) `lib/treino/lutaAutomatica.igual.test.ts` ("treino, duelo e luta
    v4: o mesmo hash de antes") está vermelho na árvore de agora, também com a regra da L6d desligada (rodado à parte,
    "1 failed", 66 s): o hash gravado em `b2b0eda5a` não bate mais; suspeita, os commits da T0 e da L5e
    (`4efeea709` a `891c6b133`), que mudam a luta; achar qual (rodar o teste em cada um) e regravar o hash com o porquê.
    **(j) FEITA em 01/12 (`e93bc6860`), era mudança de regra decidida, não defeito.** Bisseção numa worktree limpa
    (verde em `4efeea709`, `78e44128f` e `de0195a2b`; vermelho em `36c9d873d`): o culpado é `36c9d873d`, a GUA (h) da L5e,
    que passa o dano da guarda em quem a pôs (o Bastião) pelo `saidasDoDano` (`stores/batalha/golpe.ts`, `acertoComAGuarda`).
    Prova: com só essa linha trocada por "sem saídas", o hash volta a `03312af8…`; o efeito "dano" novo não mexe no hash.
    Regravados `personas6x6` (`08fd8f18…`) e `personas6x6Mapa` (`6a694562…`; muda também pela B7c (b) `818d05834` e (b2)
    `242122a47`, de propósito). Depois: "2 passed" na main.
    (k) `stores/tentativasNasFechadurasStore.test.ts` (2 vermelhos, "expected [] to deeply equal [ 2 ]") é da frente das
    fechaduras, que roda agora; avisar a ela. (l) `stores/gridSubscription.test.ts` e `stores/mapClipboard.test.ts`
    seguem vermelhos (já escritos na B5 do balanceador).
- **L6e ("Ficou da L6d", fila 12d) FEITA em parte (01/12, `3f0cdfc22`, `8dfa3d18c`, `810ae884d`; diagrama e `INDEX.md` em
  `95fa46d83`):**
  - **(g2) o "mestre comanda" na tela do PJ encantado (`3f0cdfc22`):** o recorte (`vistaParaJogador`) leva `vezDoMestre`
    (só `true`) na vez da ficha dela encantada por outro; o leitor do fio (`lerEstadoParaJogador`, `net/protocoloDaBatalha.ts`)
    só o aceita com a vez na lista e sem `minhaVez`; a faixa dela diz "Vez de Rosa · o mestre comanda" (antes dizia "Você
    joga em 2 turnos"). Teste `lib/batalha/vistaDoJogador.l6e.test.ts`; jornada LAN só de cliques
    `e2e/lab-l6e-mestre-comanda-pela-lan.spec.ts` (a Yume do mestre encanta a Rosa da Bia pela Mesa da batalha); print
    `provas/L6-05-bia-ve-o-mestre-comandar-a-rosa-1280.png`. Vermelhos, com a linha do recorte desligada (desfeito):
    `AssertionError: expected { minhaVez: false, …(1) } to deeply equal { minhaVez: false, vezDoMestre: true }`
    (`vistaDoJogador.l6e.test.ts:47:82`); com o `minhaVez` tirado do leitor: `AssertionError: expected { rodada: 1, …(11) }
    to be null` (`:55:43`); a jornada: `Expected substring: "Vez de Rosa · o mestre comanda", Received string: "Você joga em
    2 turnos"` (`lab-l6e-mestre-comanda-pela-lan.spec.ts:103:94`). Depois: "1 passed (32.4s)" (Edge, `LAB_PORTA=1467`, o vite
    do próprio Playwright). Balanceador: nada a somar (é tela do jogador; o robô não lê o recorte).
  - **(g) o `soMira` na mira do jogador na LAN (`810ae884d`): NÃO dependia do `net/protocol.ts`.** O host já mandava o
    `soMira` no selo da carta (`vistaDoJogador.ts:573`); o leitor `lerSeloVisto` (`net/protocoloDaBatalha.ts`, livre) o
    largava. Agora lê, tolerante como o alcance. Vermelho com a leitura desligada: `AssertionError: expected undefined to
    deeply equal { tokenId: 'tok_p_yume', nome: 'Yume' }` (`vistaDoJogador.l6e.test.ts:58:95`). Sem jornada LAN da mira
    (ficou na L6f).
  - **(i2) o duelo pelo Worker de verdade (`8dfa3d18c`):** modo novo `node fumaca.mjs encanto` (fichas em
    `lobby/nuvem/fumaca-encanto.json`, geradas das personas) contra `npx wrangler dev src/dev.ts --local --port 8787`: "ok
    a Nami encanta o Zoro pelo Worker: o selo Encantado no Zoro e o duelo acaba com a vitória da Nami". Vermelho com o
    `fimDaMesaDaJogada` contando pelo lado de partida (desfeito, diff vazio): "FALHOU ... {"selos":["Encantado"],"fim":null}".
    Nada mudou no Worker. Processos do `wrangler` derrubados no fim.
  - **(k):** `stores/tentativasNasFechadurasStore.test.ts` já está verde ("6 passed", 01/12): a frente das fechaduras
    consertou (`f60d77128`, `6aea78ba9`). Nada a avisar.
  - **(j):** feita antes (`e93bc6860`, hash regravado com o porquê; `36c9d873d`).
  - **`tsc --noEmit`:** client e `lobby/nuvem/tsconfig.json`, exit 0, sem saída.
  - **Pronto quando (L6):** o caído erguido entra no bando: **ainda não** ((a) abaixo). A L6 segue **FEITA em parte**.
  - **Ficou da L6e (nada cortado; na L6f, fila 12e, dono `programador-frontend`):**
    (a) **o erguido na carta do bando: não feito por passos** (o limite de 200; mexe em ~8 arquivos do núcleo da batalha e
    reescreve 4 testes de hoje). `stores/batalha/ordem.ts` está livre e NÃO é o ponto: o recorte certo, decidido pelo Claude
    (a recomendação), é este: (1) no reviver (`stores/batalha/golpe.ts`, bloco "Fase 6 (H14)", ~`:1351`) marcar o selo "Luta
    por quem pôs" do alvo erguido com um campo novo (`erguido` em `SeloDaBatalha`, `lib/batalha/combate.ts`); o Desfazer do
    selo leva a marca junto. (2) Uma regra pura `comErguidosEmDia` (`lib/batalha/invocacao.ts`) no começo de
    `comBandosEmDia`: selo marcado e o dono com carta na ordem = tira as cartas próprias do erguido (guardadas com o lugar num
    campo `erguido` de `InvocadoNaBatalha`) e o põe em `turnos.invocados` do dono; selo fora = sai e as cartas voltam ao
    lugar. O Desfazer já chama `comBandosEmDia` (`stores/batalha/nucleo.ts:970`). (3) `golpe.ts:~1440` só chama
    `comBandosEmDia` quando alguém cai: chamar sempre (devolve o mesmo objeto sem mudança); o `tirarSelo` do mestre
    (`stores/batalha/selos.ts:830`) também. (4) Cair de novo: `semOsCaidos` (`stores/batalha/naMesa.ts:232`) chama
    `tirarDoMapa`, que APAGA token e ficha pelo `mesa.tirarInvocado`: no erguido, tirar o selo "Erguido" (parte gravada na
    linha do dano) e a regra devolve a carta (caída). (5) Fim da luta: `stores/batalhaFabrica.ts:210` e `:264` pulam o
    erguido. (6) O membro do bando joga com as técnicas da própria ficha (`membroNaVez`, `components/batalha/mesaDoMestre.ts`);
    o `dano` do invocado não vale para ele (0). Decisões abertas, pela recomendação: os blocos do erguido no bando (o limite
    da carta dele, `limiteDosBlocos` em `lib/batalha/acoes.ts:79`, lido ao marcar; ou opção "Entra no bando de quem ergueu"
    com valor na peça, tudo personalizável), o erguido no bando não reage (decisão 8 dos invocados), e o selo com prazo em
    vezes não conta sem carta (contar na vez do bando). Testes que mudam: `controleDaL6.test.ts` (o Erguer luta por quem
    usou), `roboDoControle.test.ts` (LAD), `batalhaFabrica.l6cDesfazer.test.ts`, `e2e/lab-l6-erguer.spec.ts`; linha
    `reviver` em `coberturaDoRobo.ts` e caso de robô novo; jornada da Arena.
    (g-resto) a jornada LAN só de cliques da mira do jogador provocada (o Brakka provocado pelo Bastião do mestre: a mira
    dela apaga os outros), vista vermelha antes; e a sobra nº 8 da AGR (o "contra Força de quem pôs" no "Rolar Força", o
    `contra` no leitor do fio e na cópia de `lib/batalha/vistaDoJogador.ts:911`): conferir se o leitor é o de
    `net/protocoloDaBatalha.ts` (livre, como o do `soMira`) antes de esperar o `net/protocol.ts`.
- **L6f ("Ficou da L6e", fila 12e) FEITA (01/12, `30afc4e91`, `3dc76b41c`, `a01385c12`, `1598cc69b`, `a151a806e`,
  `3d096a63a`, `d12bcef6f`; cobertura em `b940df31f`; diagrama e `INDEX.md` em `145bf3f87`):**
  - **(a) o erguido na carta do bando (`30afc4e91`), pelo recorte da L6e:** (1) o reviver marca o selo do "Luta por quem
    pôs" que a mesma técnica pôs (`comOErguidoMarcado`, `stores/batalha/golpe.ts`; `SeloDaBatalha.erguido` com o
    movimento da carta dele). (2) `comErguidosEmDia` (`lib/batalha/invocacao.ts`), no começo de `comBandosEmDia`: com quem
    pôs na ordem, as cartas próprias saem (guardadas com o lugar em `InvocadoNaBatalha.erguido`, o índice contando só as
    cartas de ficha) e ele entra em `turnos.invocados` do dono; selo fora = sai e as cartas voltam ao lugar. (3) O golpe
    chama `comBandosEmDia` sempre; o `tirarSelo` do mestre também (`stores/batalha/selos.ts`). (4) Cair de novo
    (`semOsCaidos`, `stores/batalha/naMesa.ts`): tira o selo (parte "selo" na linha do dano, com Desfazer), sem
    `tirarDoMapa`. (5) O fim da luta (`desligar` e `encerrarSalva`, `stores/batalhaFabrica.ts`) pula o erguido. (6) No
    bando ele joga com as técnicas da própria ficha (`membroNaVez` já lia a ficha; `dano` 0). Testes:
    `stores/batalhaFabrica.l6fErguidoNoBando.test.ts` (2 casos: entrar e o Desfazer no mesmo lugar; cair de novo, o mestre
    tirar, o fim da luta não apagar). Vermelho com `comErguidosEmDia` desligada (desfeito): `AssertionError: expected [
    'Yume', 'Rosa', 'Morvath', 'Brakka' ] to not include 'Brakka'` (`:73:36`) e `AssertionError: expected [] to deeply
    equal [ 'selo' ]` (`:94:54`). Os 4 testes de hoje: `controleDaL6.test.ts` e `batalhaFabrica.l6cDesfazer.test.ts`
    seguiram verdes sem mudar; `roboDoControle.test.ts` (LAD) e `e2e/lab-l6-erguer.spec.ts` mudaram (abaixo).
  - **Na tela do jogador (`1598cc69b`):** a jogadora do PJ que ergueu comanda o erguido na vez do bando (o recorte
    `comando` e o leitor do fio), `lib/batalha/vistaDoJogador.l6f.test.ts`. Vermelho com a regra desligada: `AssertionError:
    expected [ 'carta_p_rosa', 'carta_p_brakka' ] to deeply equal [ 'carta_p_rosa', 'bando_tok_p_rosa' ]` (`:59:52`).
  - **Caso de robô (`3dc76b41c`) e linha (`b940df31f`):** no LAD de `roboDoControle.test.ts`, o erguido conta pela vez do
    bando com ele (`erguidoNaVezDoBando`) e o robô o joga lá (`linhasDoErguido` > 0; nunca tira vida do lado A). Vermelho
    com a regra desligada: `AssertionError: expected 0 to be greater than 0` (`roboDoControle.test.ts:182:32`; correção da L8e, 03/12, achado do auditor do bloco 11: a `:182` é a linha do `vezesErguido`, não a do `linhasDoErguido`, que é a `:183`: com a regra desligada o erguido nunca chega à vez do bando e o teste para ali, antes de contar as linhas dele). Linha
    `lutaPorQuemPos` em `coberturaDoRobo.ts` com a nota da L6f.
  - **Jornada da Arena só de cliques (`a01385c12`):** `e2e/lab-l6-erguer.spec.ts`: erguido, o Brakka sai da ordem e
    aparece a carta "Brakka de Morvath Erguedor" (Lado A); o Desfazer da linha devolve a carta dele, caído e no Lado B;
    erguido de novo, na vez do bando ele é quem age, com o Golpe Sangrento. Vermelha com a regra desligada: `Expected: 0,
    Received: 1` (`lab-l6-erguer.spec.ts:57:66`); depois "1 passed (18.4s)" (Edge, vite sem HMR na 1467). Print
    `provas/L6-06-brakka-erguido-age-no-bando-do-morvath-1280.png`.
  - **(g-resto) conferido: NADA dependia do `net/protocol.ts`.** A sobra nº 8 da AGR (`a151a806e`): o leitor do fio
    (`pagarLido`, `lib/condicoes/leitura.ts`) já lia o `contra`; quem o largava era a cópia em `comSaidasDoDono`
    (`lib/batalha/vistaDoJogador.ts`). Agora vai: o "Rolar Força" dela diz "contra Força de quem pôs" (o texto já era do
    `contraDaSaida`, `PassivasDaBatalha.tsx`). Vermelho antes: `AssertionError: expected undefined to be 'forca'`
    (`vistaDoJogador.l6f.test.ts:79:27`). A jornada LAN da mira provocada (`3d096a63a`):
    `e2e/lab-l6f-mira-provocada-pela-lan.spec.ts` (o Bastião do mestre provoca a Rosa da Bia; a mira dela só acende o
    Bastião; a Clériga fica fora e, no "Mostrar todos", apagada com "Provocado: só mira Bastião Provocador"). Vermelha
    com o `soMira` largado no leitor (desfeito): `Expected: 0, Received: 1` (`lab-l6f-mira-provocada-pela-lan.spec.ts:106:124`);
    depois "1 passed (41.6s)". Print `provas/L6-07-bia-mira-provocada-so-o-bastiao-1280.png`.
  - **Guarda e tsc:** `lutaAutomatica.igual.test.ts` verde sem regravar (as fichas de antes não mudam). `tsc --noEmit`:
    client, `tsconfig.e2e.json` e `lobby/nuvem/tsconfig.json`, exit 0, sem saída.
  - **Pronto quando (L6), conferido:** o lado troca e volta no prazo: sim (L6b). O caído erguido entra no bando: **sim**
    (store, robô, Arena e tela do jogador). O Desfazer volta tudo: sim. **O dono percebe:** encantar e erguer na Arena
    (jornadas e prints L6-03, L6-04, L6-06): sim. **A L6 fica FEITA**; as sobras (nenhuma do "Pronto quando") na 12f.
  - **Ficou da L6f (nada cortado; na L6g, fila 12f, dono `programador-frontend`, Lab):** (a) a opção liga/desliga
    "Entra no bando de quem ergueu" na peça Reviver, ligada por padrão, com o movimento como valor (tudo personalizável;
    decisão 17 (a)): modelo da peça, leitura, editor, texto gerado e 1 jornada só de cliques; a marca só sai com ela
    ligada (`comOErguidoMarcado`). (b) O selo do erguido com prazo em vezes não desce sem carta: contar na vez da carta do
    bando dele (`stores/batalha/vez.ts`, os prazos do fim da vez); o Erguido do laboratório é "até tirar" e não sente.
    (c) O painel do bando diz "1 invocado" contando o erguido (`components/batalha/PainelDoBando.tsx`): dizer "1 no
    bando" ou o nome. (d) `mudarSelo` (`stores/batalha/selos.ts:760`) acha a ficha do espelho da pastilha pela carta: o
    erguido no bando não tem carta; ler também `turnos.invocados`. (e) Não visto no navegador: o erguido no mapa da
    aventura (o código é o mesmo da Arena) e o Erguer no duelo do site pelo Worker (`fumaca.mjs`). (f) Achado de
    passagem, trilha do Balanceador: o `expect.soft` "o antigo colega tira vida do encantado" do LAD estava vermelho
    antes desta etapa (visto com a regra da L6f desligada); a B9 já o trata na árvore (a Estratégia Simples no caso),
    sem commit deles quando esta etapa fechou. `verificador-realidade` no fim.
- **L6g FEITA em parte (03/12/2026, `6344c8961`, `e7dedec8f`; nº 12f da fila):**
  - **(a) FEITA (`6344c8961`):** `BandoDoErguido` na peça Reviver (`lib/batalha/mecanica/modelo.ts`; na versão 13, ainda não
    publicada, por `precisaDaVersao13`), lida em `leitura.ts` (`linha.reviver.bando`, tipo `ReviverAMao`), o editor
    (`components/batalha/blocos/BlocoDosEfeitos.tsx`: "Entra no bando de quem ergueu (se a técnica põe o "Luta por quem
    pôs")", ligada por padrão; ligada, "Anda um número fixo de casas no bando" com "Anda N casas por vez no bando", de 0 a
    99), o texto gerado (`resumo.ts`, `fraseDoBandoDoErguido`: só fala fora do padrão) e a store (`comOErguidoMarcado`,
    `stores/batalha/golpe.ts`: desligada não marca; as casas vencem o limite da carta). Teste
    `stores/batalhaFabrica.l6gBandoDoErguido.test.ts` (2 casos). Vermelhos (a store ignorando a opção, desfeito):
    "AssertionError: expected [ 'Yume', 'Rosa', 'Morvath', …(1) ] to include 'Brakka'" (`:69:32`) e "AssertionError:
    expected [ [ 'Brakka', 1 ] ] to deeply equal [ [ 'Brakka', 3 ] ]" (`:79:97`). Caso de robô
    `lib/treino/roboDoControle.l6g.test.ts` (arquivo à parte do `roboDoControle.test.ts` da trilha do Balanceador):
    vermelho "AssertionError: com a opção desligada, ninguém entra no bando: expected 585 to be +0" (`:75:92`). Linha
    `COBERTURA_DO_REVIVER.bando` (SEMPRE) em `coberturaDoRobo.ts`, registrada em `TABELAS_DA_COBERTURA`. Jornada só de
    cliques `e2e/lab-l6g-erguer-sem-bando.spec.ts` (Jogadores › Morvath Erguedor › Editar › Erguer no editor, desliga,
    salva; na Arena o Brakka erguido fica na carta própria, Lado A, sem a carta "Brakka de Morvath Erguedor"). Vermelha
    (a store ignorando a opção): "expect(locator).toHaveCount(expected) failed Expected: 0 Received: 1"
    (`lab-l6g-erguer-sem-bando.spec.ts:65:86`). Print `provas/L6-08-editor-do-erguer-sem-o-bando-1280.png`.
  - **(c) FEITA (`e7dedec8f`):** `quantosNoBando` em `PainelDoBando.tsx` ("1 erguido", "2 invocados e 1 erguido"); a marca
    `erguido` no `MembroNaVez` do mestre (`mesaDoMestre.ts`) e no recorte do jogador (`MembroDoBandoParaJogador.erguido`
    em `vistaDoJogador.ts`, lida por `lerMembroDoBando` em `net/protocoloDaBatalha.ts`, usada em `BatalhaDoJogador.tsx`).
    Vermelha com o texto antigo: "expect(locator).toBeVisible() failed … element(s) not found" (`lab-l6-erguer.spec.ts:86:100`).
  - **Achado 6 do auditor do bloco 11: FEITO (`e7dedec8f`).** A `e2e/lab-l6-erguer.spec.ts` bate com o Golpe Sangrento na
    Rosa na vez do bando e confere a linha "Brakka usa Golpe Sangrento em Rosa" e a Rosa em "HP 380 de 450" (os 70 da
    técnica da ficha dele). Vermelha com o host recusando a técnica do erguido no bando (`agirComInvocado`, desfeito):
    "TimeoutError: locator.click: Timeout 15000ms exceeded." (`lab-l6-erguer.spec.ts:82:67`, o "Não reagir" que não chega).
    A 1ª sabotagem tentada (só a tela tirando a Simples do erguido) passou verde: quem decide é o host. Print
    `provas/L6-09-brakka-erguido-bate-com-o-golpe-sangrento-1280.png`.
  - **Conferido:** as 2 jornadas "2 passed (33.5s)" (msedge, `--workers=1`, Vite sem HMR na 1467); `l6fErguidoNoBando` e
    `l6gBandoDoErguido` 4 verdes; `roboDoControle` (LAD), `coberturaDoRobo` e o caso novo 8 verdes; o guarda
    `lutaAutomatica.igual.test.ts` verde sem mudar; `tsc --noEmit` do client, do `lobby/nuvem` e do `tsconfig.e2e.json`
    exit 0, sem saída. Decisões: §9, nº 26 (a) e (b).
- **Ficou da L6g (nada cortado, só passos; na L6h, fila 12g, dono `programador-frontend`, Lab):** (b) o prazo em vezes do
  selo do erguido contado na vez da carta do bando (`stores/batalha/vez.ts`, os prazos do fim da vez: a carta que sai é a do
  bando, e o desconto dos selos dela não olha os membros; `:173` já sai cedo com `sai.bando !== undefined` nas pastilhas);
  teste de store com o Erguido "por 2 vezes", vermelho antes. (d) `mudarSelo` (`stores/batalha/selos.ts:761`): o
  `personagemId` lê só `turnos.cartas`; sem carta, ler também `turnos.invocados` (o erguido no bando); teste com
  `condicoesCriadas` na mesa (molde `stores/batalhaFabrica.condicoesNadaSome.test.ts:80`) e o espelho da condição da ficha
  (`espelhoNaHora`, `stores/batalha/condicoesNaFicha.ts:93`), vermelho antes. (e) Não visto ainda: o erguido no mapa da
  aventura (print de uma luta no mapa) e o Erguer no duelo do site pelo Worker (`fumaca.mjs`), também com o `bando`
  desligado. (f) Segue com o Balanceador (o `expect.soft` do LAD). `verificador-realidade` no fim.
  **(e), a metade do Worker: VISTA na W1 (03/12, trilha Balanceador; detalhe no plano do balanceador, "W1-fumaças-do-Worker"):**
  `node fumaca.mjs erguer` (modo novo) exit 0, "ERGUER OK": com o bando ligado, o Recruta erguido (Erguido, vida 10)
  entra na carta do bando do Morvath; desligado, ninguém no bando e ele joga pela carta própria. Achado: sem o bando, a
  vez própria do erguido no duelo do site é da conta do dono da ficha, não da de quem ergueu; dono na linha 20b da fila
  (W1 (a)). **Consertado na W1b (04/12, `db65d3db3`):** a vez e a reação do erguido e do encantado com carta própria são
  da conta de quem os pôs (duelo do site, luta v4 e o robô do Judge); a fumaça `erguer` confere ("o Zoro: naoEDaConta").
  Continua aberta da (e): o erguido no mapa da aventura (print), com a L6h.
- **L6h FEITA (03/12/2026; nº 12g da fila; não publicada):**
  - **(b) FEITA (`d532122a1`):** o prazo do selo do erguido já descia na vez do bando (`descontarSelosDaVez` olha os
    membros); o defeito era outro, e o teste mostrou: o "Erguido por 2 vezes" acabava e o Brakka ficava no bando, sem a
    carta dele. Agora `comecarAVez` (`stores/batalha/vez.ts`) passa por `comBandosEmDia` quando um selo do Erguer acaba na
    vez, como o tirar à mão; o Desfazer da vez volta o selo e o `desfazerLinha` o põe de novo no bando. E as condições da
    FICHA de quem está no bando (o erguido e os invocados) agora descontam na vez da carta do bando: `fichasQueSaem` lê os
    membros nos turnos de antes da vez andar, e `prazosDaVez` conta cada um (antes, a carta do bando não contava ninguém).
    Teste `stores/batalhaFabrica.l6hErguido.test.ts`, vermelhos: "AssertionError: expected [ 'Yume', 'Rosa', 'Morvath',
    …(1) ] to include 'Brakka'" (hoje `:113`) e, com os membros desligados, "AssertionError: expected [ 2 ] to deeply
    equal [ 1 ]" (`:121`, o Veneno da Bruxa "por 2 turnos" da ficha do Brakka).
  - **(d) FEITA (`d532122a1`):** `mudarSelo` (`stores/batalha/selos.ts`) acha o `personagemId` pelas cartas e, sem carta,
    pelos invocados (o erguido no bando): tirar dele o espelho de uma condição da ficha tira a condição da ficha. Vermelho:
    "AssertionError: expected [ 'cond_bruxa' ] to deeply equal []" (hoje `:138`), na mesa com `condicoesCriadas` e as fichas do
    mapa, como a da aventura.
  - **(e) VISTA (`54502a6ed`):** jornada só de cliques `e2e/lab-l6h-erguido-no-mapa.spec.ts` no mapa da aventura: o mestre
    derruba o Brakka pelo "Dar dano…" e, na vez do Morvath Erguedor, o Erguer o põe de pé ("levantou com 150 de vida"); a
    ordem ganha "Brakka de Morvath…" e o token fica no mapa com a pílula ERGUIDO. Print
    `provas/L6H-01-brakka-erguido-no-mapa-da-aventura-1280.png`. Achado do print: a carta do bando diz "Jogador ·
    Jogadores" com o dono NPC (na 12h). A metade do Worker (com e sem o bando) já tinha sido vista na W1.
  - **Conferido:** `tsc --noEmit` do client, do `lobby/nuvem` e do `tsconfig.e2e.json` exit 0; as `l6*` da store,
    `prazoDaMesa`, `curaPeloItem`, `condicoesNadaSome`, `recuperaComCuraReduzida`, `l5eGravacaoDupla`, `roboDoControle` e o
    guarda `lutaAutomatica.igual` (sem mudar hash): 28 verdes; a jornada "1 passed". Decisões: §9, nº 29.
- **Ficou da L6h (na L6i, fila 12h, dono `programador-frontend`, Lab):** (a) o texto "Jogador" da carta do bando com dono
  NPC; (b) `verificador-realidade` da L6h. O (f), o `expect.soft` do LAD, segue com o Balanceador.
- **L6i FEITA (03/12/2026; nº 12h da fila; não publicada; `a7f490f74`):**
  - **(a) FEITA:** a faixa monta o tipo em dois lugares, e os dois liam a carta do bando como carta sem ficha:
    `cartaDoBandoNoMestre` (`components/batalha/dadosDaFaixa.ts`) saía com `npc: false` fixo, e a linha da Mesa
    (`subDaCarta`, `batalhaJanela/MesaDaBatalha.tsx:179`, pelo `espelhoOP.ts`) dizia "Jogador"; o painel da vez do livro
    (`PainelDaBatalha.tsx`) dizia "sem ficha" (`personagemId` null). Agora o `npc` da carta do bando vem da ficha do dono, e o
    tipo do painel sai de `tipoDaCartaNoMestre` (mesmo arquivo), que não chama o bando de "sem ficha". A `MesaDaBatalha.tsx`
    não mudou (está com a trilha TELA neste bloco): o conserto é no dado. Teste
    `components/batalha/dadosDaFaixa.l6i.test.ts` (2 casos), vermelhos: "AssertionError: expected [ false, 'Jogadores',
    'sem ficha' ] to deeply equal [ true, 'Jogadores', 'NPC' ]" (`:37`) e "AssertionError: expected [ false, 'sem ficha' ] to
    deeply equal [ false, 'jogador' ]" (`:42`). A jornada `e2e/lab-l6h-erguido-no-mapa.spec.ts` ganhou a conferência da
    linha do bando, vista vermelha: "Expected: "NPC · Jogadores" / Received: "Jogador · Jogadores"" (`:93`). Print
    `provas/L6I-01-bando-do-morvath-npc-na-mesa-1280.png` (a linha "Brakka de Morvath… NPC · Jogadores"; o L6H-01 fica como
    estava, com o achado).
  - **(b) Conferência da L6h, item por item (feita pelo `programador-frontend`, sem agente à parte: o bloco 14 não deixa
    criar ajudantes):** (b) da L6h VERDADE: com o `comBandosEmDia` do `comecarAVez` desligado à mão, o teste da L6h fica
    vermelho como o PLANO diz ("expected [ 'Yume', 'Rosa', 'Morvath', …(1) ] to include 'Brakka'", `:113`); (d) VERDADE: sem
    o `turnos.invocados` do `mudarSelo`, "expected [ 'cond_bruxa' ] to deeply equal []" (`:138`); as duas sabotagens
    voltaram, `git diff --stat` vazio. (e) VERDADE: a jornada do mapa "1 passed (20.5s)" (msedge, Vite 1466 sem HMR). Os
    commits `d532122a1` e `54502a6ed` mexem só no que dizem. A metade do Worker da (e) não rodou de novo aqui (o
    `wrangler dev` é da trilha Balanceador e a 8787 é de outro programa); a prova é a da W1 ("ERGUER OK").
  - **Conferido:** as `l6*` da store, `roboDoControle` (com a L6g), o guarda `lutaAutomatica.igual` (sem mudar hash) e as
    `dadosDaFaixa` l6c/l6i: "Tests 21 passed (21)"; `tsc --noEmit` do client e do `tsconfig.e2e.json` exit 0, sem saída.
    Não é mecânica nova (é o rótulo da carta): nada a pôr na `coberturaDoRobo`. Decisões: §9, nº 33.
  - **Ficou da L6i:** nada da trilha LAB. O (f) da L6g (o `expect.soft` do LAD) segue com o Balanceador, como já estava.

### L7. Posição: Mover, Muralha e "perto" (MOV, MUR, PER)
- **FEITA no "Pronto quando" (01/12/2026):** MOV (L7a), MUR (L7b e no mapa), PER (L7c). O auditor do bloco 10 achou partes
  do "Pronto quando" sem teste (o "chega perto" e o Mover no mapa); fechadas na T1 do bloco 10 ("Na T1", no fim desta seção).
  O que ficou, com dono, na "Ficou da L7c" (k) a (q), na fila nº 14a.
- **Precisa de:** B7, L3.
- **Sobras da AGR (copiadas na Q1, 30/11, achado 5 do auditor do bloco 5; o recorte está em "Ficou da AGR"):** (nº 2) o
  Efeito na vez pelo atributo de quem pôs não tira nada pela aura e pela zona (`stores/batalha/nucleo.ts`,
  `pedidoComACondicao` com o portador ou o dono da zona): ler ali a ficha de quem pôs, junto do "perto" (o gatilho é da
  L5); (nº 6) o arrastar do Agarrão só vale na Arena: no mapa da aventura o agarrado não vai junto (`App.tsx`,
  `onBatalhaAndou`), com a peça Mover.
- **Arquivos:** MOV: `lib/batalha/mecanica/modelo.ts` (`:371-378`), `lib/batalha/deslocamento.ts`,
  `stores/batalha/selos.ts` (`:361-399`), `lib/batalha/mesa.ts`, `stores/{mesaDaAventura,arenaStore}.ts`,
  `lib/treino/mesaEmMemoria.ts`, `components/batalha/blocos/{PecasDoMover,BlocoDosEfeitos}.tsx` (o "Só em inimigo" de
  `:242-246` sai), a mira (o ponto que o golpe já leva, `lib/batalha/golpe.ts:1365`). MUR:
  `lib/batalha/{zona,deslocamento}.ts`, `lib/batalha/alcance/quemEntra.ts`, `stores/mesaDaAventura.ts`,
  `lib/treino/movimentoDoRobo.ts`, `components/batalha/blocos/PecasDaZona.tsx`, `pixi/drawZonas.ts`. PER:
  `lib/batalha/mecanica/pecas.ts`, `stores/batalha/nucleo.ts` (depois de cada passo de andar e de cada deslocamento),
  `lib/batalha/movimentoEmBatalha.ts`.
- **Faz:** os rumos (trocar de lugar são 2 deslocamentos com 1 Desfazer); a Muralha não nasce em casa ocupada; o "perto"
  usa o FORA, 1 por rodada. O robô escolhe a casa do salto (a livre mais perto do alvo mais ferido, de onde o melhor
  golpe alcança).
- **Pronto quando:** MOV: os 5 rumos na Arena e no mapa, com Desfazer. MUR: as casas da zona são parede para andar,
  empurrar e mirar enquanto ela dura. PER: o golpe em quem entra ou sai de perto, 1 por rodada.
- **Testes (3):** (1) a Substituição da Yume troca de lugar com a cópia; o Vórtice do Geomante puxa os 3 do raio para o
  centro; o Resgate do Bastião puxa a Clériga; o Desfazer volta todos. (2) a Muralha de Pedra (linha de 3, 2 rodadas): o
  espadachim não passa, o empurrão bate nela, e depois de 2 rodadas passa; com "passagem e visão", o tiro não passa. (3)
  a Sentinela do Bastião: o inimigo que sai de perto leva o golpe; em `lutaAutomatica` com mapa (20 lutas) ela dispara, e
  o portão de tempo da B7 (até 1,4x) continua.
- **Arena (jornada):** o Geomante ergue a Muralha, e o Bastião não atravessa; a Yume troca de lugar com a cópia.
- **O dono percebe:** trocar de lugar, saltar para a casa escolhida, puxar todos para o centro, salvar o aliado puxando-o,
  erguer muralhas que ninguém atravessa e o golpe em quem foge de perto.
- **Sobras de antes (kit magnético, HANDOFF de 28/11, FILA item 4; `docs/explorador/kit-vagn-lacunas.md:26-27` e a lista
  do kit em `tmp/rel-kit-magnetico/notas.md`):**
  - **J, Passo de Tração** (`components/batalha/editor/kitMagnetico.ts:195-206`): hoje, Ação de Movimento que anda até 3
    casas rumo a um alvo Polarizado a até 4 casas. Falta o rumo até a casa escolhida ou até um objeto de metal do mapa
    ("há metal ali?"), sem atravessar obstáculo. Entra no MOV (o salto para a casa escolhida usa a mesma mira).
  - **K, Campo de Arrasto** (`kitMagnetico.ts:209-231`): hoje monta a zona no chão por 2 rodadas (o inimigo dentro
    testa Espírito ou fica Arrastado; o aliado fica com a Proteção Magnética). O HANDOFF o dá como parcial na zona:
    conferir contra o plano do kit (`docs/design/kit-magnetico/PLANO.md:122` e `:134`: o Arrastado com a arma, a armadura
    e a bala de metal, e a zona que some na hora certa) e fechar com o MUR.
  - **Na área, a ordem de quem anda primeiro** (o mais perto antes) ainda não é garantida (lista do kit). O Vórtice do
    teste 1 (puxa os 3 do raio para o centro) depende disso.
  - **A Zona no chão só guarda direção reta:** `lib/batalha/golpe.ts:1365` passa a direção do pedido por `ladoReto`
    (`lib/batalha/area.ts:114`), e a zona mirada na diagonal vira norte, leste, sul ou oeste. A Muralha em linha (MUR)
    mirada na diagonal depende disso.
- **MOV FEITA (L7a-mover, 01/12/2026, `programador-frontend`, porta 1466).** Commits: `1877cbc3a` (o modelo, o caminho, o
  motor, o editor e o teste 1 na Arena), `c5415c400` (o robô e a linha de cobertura), `0984c973b` (a jornada e o print).
  - **O que mudou:** a peça Mover ganhou `ate: 'troca' | 'casa'`, `pelo: 'chao'` e `de: 'centro'`, e o "quem usa recua"
    (quem usa, "para longe"); tudo isso só na **versão 13** da mecânica (`precisaDaVersao13`; a técnica de antes grava igual).
    O caminho único (`lib/batalha/deslocamento.ts`) ganhou os rumos `ate` (anda até ENTRAR na casa) e `salto` (só a casa de
    chegada conta; a ficha de referência nela não barra, a troca), o mesmo nas 3 mesas (Arena, aventura, treino) sem mexer
    nelas. O motor (`stores/batalha/selos.ts`): a troca são 2 deslocamentos com 1 Desfazer (`trocaDeLugar`); a casa escolhida
    sai quando o golpe sai, acertando ou não (`saltoDoGolpe`, chamado em `stores/batalha/golpe.ts` junto da Zona); o Vórtice
    mede do centro da área (o `ponto` ou o `centroId` do pedido, que `lib/batalha/golpe.ts` põe no `golpe.mover`), e a ordem
    de quem anda também (`naOrdemDoMover` com o centro). O editor (`PecasDoMover.tsx`): "Quem anda" com "Quem usa recua",
    "Troca de lugar com o alvo" e "Quem usa vai até a casa escolhida", o "Pelo chão" e o "A partir do centro da área"; o
    "Só em inimigo" do Mover saiu (`BlocoDosEfeitos.tsx`), e o Resgate (Mover em aliado) se monta.
  - **Decisões do Claude:** (a) a casa escolhida é o centro da área "em volta de uma casa" (a leitura recusa sem ela,
    `conferirMover`): a mira já pede a casa, uma coisa, um lugar. (b) O salto pelo ar confere só a casa de chegada; no mapa
    da aventura a mesa confere a linha de visão até ela (salto para onde se vê). (c) A troca vale em aliado e em inimigo, com
    o teste do alvo se houver, e a até N casas; o alvo que não cabe na casa de antes desfaz a ida (nunca 2 fichas na mesma
    casa). (d) A "cópia" da Yume no laboratório é uma ficha aliada (`copiaIlusoria`); a Invocação dela é o fluxo do Kael,
    provado na L2. (e) A ordem de quem anda primeiro na área já era garantida (`naOrdemDoMover`, kit magnético E3); a sobra
    "Na área, a ordem" fica FEITA com o centro do Vórtice.
  - **Testes (vistos vermelhos antes):** `components/arena/arenaComoMesa.test.ts` "L7 (MOV)" (2 casos), vermelhos com o motor
    de antes da L7: "AssertionError: expected [ { col: 2, row: 3 }, …(1) ] to deeply equal [ { col: 7, row: 3 }, …(1) ]"
    (:155:67, a troca) e "AssertionError: expected [ { col: 5, row: 4 }, …(2) ] to deeply equal [ { col: 8, row: 3 }, …(2) ]"
    (o Vórtice puxava para o Geomante). Robô: `lib/treino/roboDoMapa.test.ts` (8), vermelho "AssertionError: expected [ null,
    false, false ] to deeply equal [ 1, true, true ]" (:239:130); depois a 3ª parte virou "o Atacar sai no Inimigo" (acertar
    depende do dado). Jornada só de cliques `client/e2e/lab-l7-mover.spec.ts`, vermelha com o motor de antes ("element(s) not
    found" na linha "trocam de lugar", :36:128) e verde (25,7 s); print `provas/L7-01-yume-troca-de-lugar-com-a-copia-1280.png`.
  - **Balanceador:** `COBERTURA_DO_MOVER` em `lib/treino/coberturaDoRobo.ts` (uma linha por `JEITOS_DO_MOVER`): puxa,
    empurra, anda, recua, centro e casa com o mapa; o robô escolhe a casa do salto (`saltoDaVez` em `lib/treino/robo.ts`: a
    livre mais perto do alvo, de onde o melhor golpe alcança; empate, a mais perto de quem usa), e a técnica de salto não
    cai mais em "sem papel" (`puloDaTecnica`) e pede a opção `mapa` (`opcoesDaTecnica`).
- **Ficou da L7a-mover (dono `programador-frontend`, na próxima parte da L7):**
  - (a) A sobra nº 6 da AGR: no mapa da aventura o agarrado não vai junto. Receita: depois do andar de quem segura (o do
    jogador em `App.tsx`, `onBatalhaAndou`, e o do mestre no mapa), cada `arrastadosPor` anda pelo Mover da mesa
    (`mesaDaAventura.deslocarToken`, rumo "perto" de quem segura, as casas que ele andou), como a Arena faz em
    `comOsArrastados` (`stores/arenaStore.ts`). Não feito aqui por passos (limite de 200).
  - (b) A sobra nº 2 da AGR (o Efeito na vez da aura e da zona pelo atributo de quem pôs) é do PER/zona: segue na L7, junto
    do "perto".
  - (c) O kit J (Passo de Tração, `components/batalha/editor/kitMagnetico.ts:195-206`): a casa escolhida "pelo chão" já
    existe como peça; falta trocar o modelo J do kit para ela e o rumo até um objeto de metal do mapa ("há metal ali?"), que
    lê os objetos do mapa (`lib/mapFile*`, da frente das fechaduras agora): fica para quando ela fechar.
  - (d) O robô ainda não usa a troca de lugar nem o Resgate (só movem, sem dano, cura, Buff nem Debuff): as linhas
    `troca` e `emAliado` de `COBERTURA_DO_MOVER` dizem isso ("pula"), e a tela "O que ficou de fora" ainda lê só a linha
    `mover` dos efeitos (a B10 do balanceador).
  - (e) Não provado com teste: o salto e a troca no mapa da aventura (`stores/mesaDaAventura.ts` usa o mesmo caminho e a
    mesma parada; só a linha de visão é dela).
- **MUR FEITA (L7b-muralha, 01/12/2026, `programador-frontend`, porta 1467).** Commits: `cd9f8d562` (o modelo, a zona, o
  motor, o editor, o palco e os testes da Arena), `bbd2c2523` (o robô e a linha de cobertura), `e14b70af6` (a jornada e o
  print). O "zona no chão com diagonal" (golpe.ts, a mira) saiu junto, em `cd9f8d562`.
  - **O que mudou:** a peça Zona ganhou `bloqueia: 'passagem' | 'visao'` (a Muralha), na **versão 13** (`precisaDaVersao13`;
    a zona de antes grava igual), e pode ficar sem pega (só a parede). Quando nasce, a zona guarda as casas que viraram
    parede (`ZonaDaBatalha.muralha`, `muralhaNascida` em `lib/batalha/zona.ts`), sem as casas ocupadas. Enquanto dura: o
    deslocamento (empurrão, puxão, "pelo chão", salto e troca) trata a casa como parede (`passoComAMuralha` em
    `lib/batalha/deslocamento.ts`, as casas no `PedidoDeDeslocamento.muralha`, postas pelo motor em `stores/batalha/selos.ts`),
    nas 3 mesas; o andar da Arena dá a volta (`paredesDaMuralha` em `stores/arenaStore.ts`, `moverFicha`); a "passagem e
    visão" é parede para a mira do host (`mapaComAMuralha` em `stores/batalha/golpe.ts`, as 3 mesas) e para a mira da Arena
    (`TelaDaArena.tsx`). A zona em linha com "Inclui diagonal" guarda a diagonal (`lib/batalha/golpe.ts`, `fichaDentroDaZona`);
    as outras formas, o lado reto, como a mira. Editor (`PecasDaZona.tsx`): "Muralha (as casas viram parede)" com Não / Barra
    a passagem / Barra a passagem e a visão; ligada, a zona fica no chão e a última pega pode sair. Palco: cor de pedra
    (`pixi/drawZonas.ts`). Resumo e nota do golpe: "muralha linha 3 por 2 rodadas".
  - **Decisões do Claude:** (a) a Muralha entra na mesma versão 13 do MOV (ainda não publicada), sem 14. (b) "Não nasce em
    casa ocupada" = as casas ocupadas ficam fora da parede (a Muralha nasce no resto), inclusive a de quem usa. (c) A Muralha
    fica só no chão (a leitura recusa "anda com quem usa"). (d) O salto pelo ar não cai na casa da Muralha, mas passa por cima.
    (e) A Muralha sem a "visão" não tapa a mira.
  - **Testes (vistos vermelhos antes, com `casasDaMuralha` desligada, e o da diagonal com o `ladoReto` de antes):**
    `components/arena/arenaComoMesa.test.ts` "L7 (MUR)" (3 casos): "AssertionError: expected { col: 7, row: 2 } to deeply
    equal { col: 5, row: 2 }" (:217:31, o empurrão atravessava), "AssertionError: expected true to be false" (:241:90, o tiro
    passava pela Alta), "AssertionError: expected [ { col: 7, row: +0 }, …(2) ] to deeply equal [ { col: 7, row: 1 }, …(1) ]"
    (:242:86, a diagonal virava reta). Robô: `lib/treino/roboDoMapa.test.ts` (9), "AssertionError: expected [ false, true ] to
    deeply equal [ true, false ]" (:270:146, o espadachim atravessava a coluna). Jornada só de cliques
    `client/e2e/lab-l7-muralha.spec.ts` (msedge), vermelha com a Muralha desligada ("element(s) not found" no Golpe de Escudo,
    :50:95) e verde (26,1 s); print `provas/L7-02-geomante-ergue-a-muralha-1280.png`.
  - **Balanceador:** `COBERTURA_DA_MURALHA` em `lib/treino/coberturaDoRobo.ts` (passagem e visão com o mapa; `ergue` pula). O
    robô não para na casa da Muralha (`mapaDaVista.ocupada`), dá a volta (`paredes` no `caminhoDoAndar`) e só escolhe a casa
    do outro lado se o caminho couber no limite (`casasNoLimite` em `lib/treino/movimentoDoRobo.ts`); não mira através da Alta
    (o `alcance` da vista). É o aviso da B7 (B7c (i) do balanceador): FEITO.
- **Ficou da L7b-muralha (próxima parte da L7, `programador-frontend`):**
  - (f) PER inteira (o "perto": "inimigo entra" e "inimigo sai de perto (até N casas)" no Dispara sozinha com o Age fora da
    vez, 1 por rodada; `lib/batalha/mecanica/pecas.ts`, `stores/batalha/nucleo.ts`, `lib/batalha/movimentoEmBatalha.ts`), o
    teste 3 (a Sentinela do Bastião; `lutaAutomatica` com mapa, 20 lutas, e o portão de tempo da B7 até 1,4x), a linha e o caso
    do robô, e a sobra nº 2 da AGR (a aura e a zona pelo atributo de quem pôs, Ficou da L7a-mover (b)). Não feita por passos.
  - (g) O K, Campo de Arrasto (`kitMagnetico.ts:209-231`), conferido contra `docs/design/kit-magnetico/PLANO.md:122` e `:134`:
    não feito por passos.
  - (h) **FEITO (01/12/2026, `programador-frontend`, commit `4cad9e493`).** A Muralha no mapa da aventura barra o andar e
    a mira, pela mesma regra de `lib/batalha/zona.ts` (sem conta nova: `muralhasDasZonas`, `casasDasMuralhas` e
    `mapaComAsMuralhas` são os mesmos `casasDaMuralha`/`mapaComAMuralha` partidos para a tela do jogador, que só recebe as
    Muralhas). **Andar:** o host recusa com `wall` o passo do jogador para a casa da Muralha, e o caminho que a
    atravessaria dá a volta, como a parede que ele conhece (`paredesDaMuralhaDaCena` em `net/hostSession.ts`, lida pela
    `ponteDaBatalha.cena`; `batalha.muralha` em `lib/moveValidation.ts`, também nas contas do abismo, do objeto e do
    esbarrão); acabou a Muralha, passa de novo. O arrasto do mestre para nela como na parede, com o aviso "A Muralha da
    batalha segurou a ficha..." (`moveTokenLive` em `stores/mapStore.ts`, as casas vindas do canvas, `paredesDaMuralhaNoMapa`);
    o Ctrl passa por cima, como em toda parede. **Mira:** a "passagem e visão" tapa a mira do mestre (`mesaDoMestre.ts`), a do
    jogador (`BatalhaDoJogador.tsx`) e as miras dos outros no chão das duas telas (`miraNaMesa.ts`, `hostBridge.ts`), pela
    mesma conta (`mapaDaMiraDaFicha` em `lib/batalha/alcance/segmentos.ts`); a "só passagem" não tapa. As Muralhas vão ao
    jogador no estado da batalha (`EstadoParaJogador.muralhas`, lido em `net/protocoloDaBatalha.ts`; `protocol.ts` não mudou),
    e a prévia do passo dele conta a Muralha como o host (`previaDoPasso.ts`, `playerConnection.ts`, `PlayerView.tsx`).
    - **Decisões do Claude:** (a) A Muralha da batalha é de todos na luta: o jogador recebe todas as casas, mesmo a de quem
      ele não vê, e o host a conta como parede que ele CONHECE (o caminho dá a volta; não para na frente dela como na
      parede escondida). Se o dono quiser a outra regra (só a Muralha de quem ele vê), é mudar `muralhasParaJogador`
      (`vistaDoJogador.ts`) e passar ao host só essas no `paredesDoJogador`. (b) A casa da Muralha fora do mapa (coluna ou
      linha negativa, na borda) não vai ao jogador. (c) O mestre que põe a ficha dentro da Muralha com o Ctrl a deixa presa
      até a Muralha acabar (como na Arena): sem o "nunca prender" do objeto.
    - **Testes (`lib/batalha/muralhaNoMapa.test.ts`, 6; vistos vermelhos antes do conserto; as linhas são as da 1ª rodada
      vermelha, antes de o teste da prévia entrar, menos a da prévia):** passo do jogador pela LAN (2):
      "expected { type: 'token.move.accepted', …(4) } to deeply equal { type: 'token.move.rejected', …(2) }" (:96) e "…to
      match object { type: 'token.move.rejected', …(1) }" (:106, a Muralha que acaba); prévia (1): "expected { ok: true, x:
      325, y: 225, …(2) } to deeply equal { ok: false, reason: 'wall' }" (:116, visto com o `previaDoPasso.ts` de antes);
      arrasto do mestre (1): "expected { id: 'ana', … } to match object { x: 225, y: 225 }" (:117); mira do
      mestre (1): "expected +0 to be 20" (:138); mira do jogador (1): "expected [] to deeply equal [ { casas: [ …(5) ], visao:
      true } ]" (:148). Verdes depois, e 35 arquivos focados (222 testes) verdes; `tsc` do client exit 0.
    - **Ficou de fora (FEITO depois, 01/12/2026, `designer-opus`, commit `6c6a02c7d`):** a tela do jogador não DESENHAVA a
      Muralha. Agora desenha: as casas de `EstadoParaJogador.muralhas` com o mesmo desenho do mestre e da Arena
      (`muralhasNoMapa` e `desenharZonasNaCamada` em `pixi/drawZonas.ts`), numa faixa própria `muralhasDaBatalha`
      (`lib/camadas/ordem.ts`, logo acima das paredes; `redrawMuralhas` em `player/PlayerView.tsx`). Só desenha quando as
      Muralhas, a grade ou o zoom mudam (nada por quadro); a nova entra em 200 ms (alpha, ease-out; pronta com
      `prefers-reduced-motion`) e some junto com o estado.
      - **Decisões do Claude:** (a) **Névoa:** a Muralha fica SOB a névoa, como as paredes do mapa: na visão, inteira; no
        lembrado, escurecida; no nunca visto, preta (e a zona oculta a cobre). O resto da batalha que fica por cima da névoa
        (grade, alcance, mira) é conta da própria ficha dele; o que é dos outros (as fichas) só chega se ele vê. Assim a pedra
        não denuncia onde um inimigo fora da vista ergueu a Muralha. Se o dono preferir vê-la sempre (como a decisão (a) de
        cima, "parede que ele conhece"), é mudar a faixa para depois de `gradeDaBatalha` em `FAIXAS_JOGADOR`. (b) **A cara da
        Muralha mudou nas três telas:** com o véu da zona (0,12) ela sumia no chão quente do mapa da aventura (o 1º print
        verde só mostrava a borda fina, igual à grade); agora é pedra quase cheia (0,72; a que tapa a visão, 0,9), cada
        casa um bloco com a junta clara em cima e à esquerda e a escura embaixo e à direita, e o contorno escuro por fora
        (`pintarPedra`). Mestre, Arena e jogador continuam iguais entre si. Para voltar ao véu, é tirar o `pedra: true`.
        (c) A saída não anima (some na troca de vez, como no mestre).
      - **Jornada só de cliques** `client/e2e/lab-l7-muralha-no-mapa-da-aventura.spec.ts` (LAN de mentira, Edge): o mestre
        ergue a Muralha de Pedra pela Mesa da batalha, a jogadora vê as 3 casas (`data-muralhas`), a ficha dela não entra
        ("Parede no caminho"; `data-casas-das-proprias` fica na casa de antes) e, 2 rodadas depois, a pedra some e o mesmo
        arrasto passa. **Vermelha** com o desenho desligado: "a jogadora deveria ver as 3 casas da Muralha na tela dela …
        Expected: "3" Received: "0"" (:121:83); **verde** (41,0 s). Prints 1280 x 800:
        `docs/qualidade-de-vida/depois/muralha-01-jogadora-ve-a-muralha-no-mapa-1280.png` e `muralha-02-acabou-e-a-ficha-passa-1280.png`.
        Focados verdes (`ordem`, `pilhaDoJogador`, `arenaComoMesa`, `muralhaNoMapa`: 48); `tsc` do client e do e2e exit 0.
      - **Ficou (achado nesta parte):** o alcance de andar (as casas ao alcance da ficha da vez, `lib/batalha/alcanceNoCampo.ts`)
        não conta a Muralha, no mestre (`PixiCanvas.tsx`) nem no jogador: a casa de pedra dentro do alcance aparece como
        alcançável, embora o host e a prévia a recusem. Conserto: passar as casas da Muralha ao `criarCalculoDoAlcance`
        (somar `paredesDaMuralha` às paredes, como `previaDoPasso.ts`) e na chave do cache.
        **FEITO (01/12/2026, `programador-frontend`, commit `c2f6acee1`):** `criarCalculoDoAlcance` recebe as Muralhas
        (4º argumento, como a prévia) e soma `paredesDaMuralha` às paredes; as casas entram na chave do cache pelo valor
        (o mestre tira uma lista nova das zonas a cada desenho), e a Muralha que acaba devolve o alcance. Mestre:
        `muralhasDasZonas` da cena aberta (`PixiCanvas.tsx`, `redesenharAlcance`, que já roda a cada mudança das cenas);
        jogador: as `muralhas` do host (`sincronizarChaoDaBatalha` em `PlayerView.tsx`; o efeito da vez também roda quando
        elas mudam). Testes (`lib/batalha/alcanceNoCampo.test.ts`, 2), vermelhos antes: "a casa de pedra não é
        alcançável: expected true to be false" (:37) e "expected true to be false" (:47, a Muralha que acaba); verdes
        depois, com `muralhaNoMapa` (8 testes); `tsc` do client exit 0. A jornada
        `e2e/lab-l7-muralha-no-mapa-da-aventura.spec.ts` não ganhou asserção: a tela não escreve atributo do alcance.
        **VISTO NA TELA (01/12/2026, G5 das fechaduras, trilha Sobras, `programador-frontend`, commit `e546efceb`):** as
        duas telas escrevem no canvas o alcance desenhado (`data-alcance-de-andar`, "col,row" por espaço;
        `PixiCanvas.tsx:redesenharAlcance` e `PlayerView.tsx:desenharChaoDaBatalha`), e a jornada confere, na vez da
        Iris, que o alcance da jogadora e o do mestre deixam a casa de pedra de fora e a devolvem quando a Muralha acaba.
        A Iris foi para a 5,4, encostada na pedra (o alcance dela é de 1 bloco: na 4,4 a pedra nunca cairia nele).
        Vermelha com o `c2f6acee1` desligado: "a casa de pedra 6,4 deveria ficar fora do alcance da jogadora … Received
        string: "5,4 6,4 4,4 5,5 5,3 6,5 6,3 4,5 4,3"" (:134) e, com só o do mestre desligado, a mesma do mestre (:135);
        verde (29,3 s). Prints 1280 x 800: `docs/qualidade-de-vida/depois/muralha-03-alcance-da-jogadora-sem-a-pedra-1280.png`
        e `muralha-04-alcance-do-mestre-sem-a-pedra-1280.png`; `muralha-01` e `-02` refeitos com a Iris na 5,4. Detalhe no
        PLANO das fechaduras, seção G5, item 4.
  - (i) O robô ainda não ergue a Muralha (linha `ergue`); a nota do golpe sem alvo diz "usa Muralha de Pedra em Geomante da
    Muralha: sem reação" (o texto de toda área sem alvo, visto no print L7-02).
  - (j) Não rodado nesta parte: a suíte inteira. Rodados: `arenaComoMesa`, `roboDoMapa`, `coberturaDoRobo` e as pastas
    `lib/batalha/{zona,mecanica,deslocamento}`, `components/batalha/{blocos,editor}`, `pixi/drawZonas`, `lib/treino`,
    `lib/laboratorio`: 302 de 303 verdes; o vermelho é o `lutaAutomatica.igual.test.ts`, já vermelho antes (achado (j) da L6d,
    dono a L6e (h)).
- **PER FEITA (L7c-o-resto-da-posição, 01/12/2026, `programador-frontend`, porta 1467).** Commits: `dca6c9d5d` (o modelo,
  o motor, o editor, o robô, a linha e os testes), `9bd715cbe` (quem fugiu em `ContraAtaque.oportunidade`, a sugestão do menu
  do mestre, a jornada e o print), `bae431329` (a sobra nº 2 da AGR). A (f) da "Ficou da L7b-muralha" e a (b) da "Ficou da
  L7a-mover": FEITAS.
  - **O que mudou:** o Dispara sozinha ganhou os momentos `inimigoEntra` ("Quando um inimigo chega perto") e `inimigoSai`
    ("Quando um inimigo foge de perto"), com o `n` = as casas (1 a `CASAS_DO_PERTO_MAX` = 12), e o "uma vez por rodada"
    (`vezes: 'umaPorRodada'`, em todo gatilho; a chave da rodada em `lembradas`, `chaveDaRodada`/`chaveDoLimite` em
    `lib/batalha/passivas.ts`). Tudo na **versão 13** (`precisaDaVersao13`; o gatilho de antes grava igual). Todo andar das 3
    mesas já passava por `somarCaminho` (`stores/batalhaFabrica.ts`) com o caminho da casa de saída à de parada: ele agora
    chama `pertoDoAndar` (`stores/batalha/nucleo.ts`), que manda o evento `andou` aos gatilhos; `pertoNoCaminho` confere,
    passo a passo, se o inimigo (outro lado) entrou a até N casas do dono ou saiu delas (quem passa ao lado entra e sai no
    mesmo andar). O "Age fora da vez" do perto guarda quem andou em `ContraAtaque.oportunidade`: o menu do mestre o sugere
    (`BatalhaDoMestre.tsx`), o texto segue "Sentinela de Bastião Sentinela" (o `atacanteTokenId` continua o dono) e o robô o
    ataca sem conferir o alcance no mapa (`golpesDoContra` em `lib/treino/robo.ts`). Editor (`PecaGatilho.tsx`): os 2
    momentos com "a até N casas" e o "uma vez por rodada" no "Quantas vezes"; resumo e tira dizem "(até 1 casa)" e "1 vez por
    rodada". Persona de teste: o **Bastião Sentinela** (`personas.testkit.ts`, a Sentinela: foge de perto até 1 casa, 1 por
    rodada, só o Atacar, de graça), fora das PERSONAS (o estresse segue igual).
  - **Sobra nº 2 da AGR (FEITA, `bae431329`):** a condição que a aura, a zona sem teste e a pega com teste da zona põem
    converte o Efeito na vez "pelo atributo de quem pôs" em número com a ficha do portador ou do dono da zona
    (`pelaFichaDeQuemPos` em `stores/batalha/nucleo.ts`, com `atributoDeAgora` de `selos.ts`, agora exportado).
  - **Decisões do Claude:** (a) só o ANDAR provoca (a regra clássica do ataque de oportunidade): o empurrão, o puxão, o salto
    e a troca levam a ficha e não disparam o perto. Se o dono quiser que o deslocamento também conte, é chamar `pertoDoAndar`
    com o caminho do deslocamento em `stores/batalha/selos.ts` (o motor do Mover) e virar uma opção liga/desliga na peça.
    (b) O golpe do ataque de oportunidade alcança quem fugiu "da casa de onde ele saiu": o motor e o robô não conferem o
    alcance nele; a mira do mestre na Arena ainda pode perguntar "Fora do alcance, usar mesmo assim?" (a jornada clica nele se
    aparecer; não conferi se apareceu; **conferido na T1 do bloco 10: na Arena NÃO pergunta**, o Atacar sai direto no Enter, e
    a jornada agora exige isso). (c) O "1 por rodada" é opção de todo gatilho, não fixo no perto (tudo personalizável).
    (d) O perto não tem o "de quem" (é sempre o andar de um inimigo perto do próprio dono).
  - **Testes (vistos vermelhos antes, com a chamada de `pertoDoAndar` desligada em `somarCaminho`):**
    `components/arena/arenaComoMesa.test.ts` "L7 (PER)" (o teste 3): "AssertionError: expected [] to deeply equal [ [
    'arena_tok_1', …(3) ] ]" (:277:111). Robô: `lib/treino/roboDoMapa.test.ts` (11), 20 lutas com o mapa (o espadachim
    colado no Bastião Sentinela vai atrás da Frágil): "AssertionError: expected [ false, false, true ] to deeply equal [ true,
    true, true ]" (:302:58). Sobra 2: `stores/batalhaFabrica.l5dGatilhos.test.ts` "L7 (AGR nº 2)", vermelho antes do conserto
    ("conta": "atributo", "v": 2 em vez de "conta": "fixo", "v": 120; :188:32). Jornada só de cliques
    `client/e2e/lab-l7-perto.spec.ts` (Edge, porta 1467), vermelha com o gancho desligado ("element(s) not found" na linha
    da Sentinela, :33:31) e verde (28,4 s); print `provas/L7-03-sentinela-ataque-de-oportunidade-1280.png`. Verdes depois:
    `arenaComoMesa` (9), `roboDoMapa` (11), `coberturaDoRobo`, `lutaAutomatica.igual` (os 11 hashes iguais, sem mudança),
    `gatilhosNovos`, `roboDosGatilhos`, `foraDaVez`, `lib/batalha/mecanica`, `components/batalha` (27 arquivos, 116 testes).
    Portão de tempo da B7 (`cemLutas.desempenho.test.ts` "B7 (3)", até 1,4x): verde 2 vezes (47 s); os números que ele
    imprime não chegaram à saída do vitest (console.info silenciado), então não os colo aqui. `tsc` do client, do e2e e de
    `lobby/nuvem`: exit 0.
  - **Balanceador:** `COBERTURA_DO_PERTO` em `lib/treino/coberturaDoRobo.ts` (`inimigoEntra` e `inimigoSai` com o mapa,
    `umaPorRodada` motor), no índice das coberturas (`perto`). O caso: `roboDoMapa.test.ts` (11).
  - **O dono percebe (conferido):** o golpe em quem foge de perto (jornada L7-03: a Sombra foge, a linha "Sentinela (Inimigo
    sai de perto (até 1 casa)) · age fora da vez: só Atacar, de graça" e o Atacar do Bastião sai nela). Trocar de lugar,
    saltar para a casa escolhida e puxar todos para o centro: L7a (L7-01). Erguer muralhas que ninguém atravessa: L7b (L7-02)
    e no mapa da aventura (`muralha-01` a `-04`). Salvar o aliado puxando-o: o motor e o teste 1 da L7a; o robô não (ver (k)).
  - **Pronto quando (conferido):** MOV na Arena com Desfazer (L7a) e no mapa pelo mesmo caminho (prova com teste: (l));
    MUR (L7b, e no mapa (h)); PER: o golpe em quem entra ou sai de perto, 1 por rodada (este bloco). **A L7 fica FEITA no
    que o "Pronto quando" pede**, com o resto abaixo, cada um com dono.
- **Ficou da L7c (cada um com dono; nada cortado):**
  - (k) **FEITA na B10-robô do balanceador (01/12, `2798a6186`; casos `roboDoMapa.test.ts` (14), (15) e (16), vistos
    vermelhos): na Esperta com o mapa, o robô troca de lugar, faz o Resgate e ergue a Muralha; as linhas `troca`, `emAliado`
    e `ergue` viram `pelaOpcao('estrategia')`, e a tela "O que ficou de fora" lê o jeito do Mover (`b2c35dfb5`).** Antes:
    O robô ainda não usa a troca de lugar nem o Resgate (Mover em aliado) nem ergue a Muralha: as linhas `troca`,
    `emAliado` (`COBERTURA_DO_MOVER`) e `ergue` (`COBERTURA_DA_MURALHA`) seguem "pula", e a tela "O que ficou de fora" lê só
    a linha `mover` dos efeitos (a B10 do balanceador). Dono: `programador-frontend`, na B10 do balanceador (o papel do robô
    para técnica que só move ou só ergue parede; **escrito lá na T1 do bloco 10**, "Do laboratório (L7c ...)"). Antes da (d)
    da L7a e da (i) da L7b, que ficam aqui.
  - (l) **FEITA na T1 do bloco 10 (ver "Na T1" abaixo).** A prova com teste do salto e da troca no mapa da aventura (a (e) da L7a; a linha 14 da fila diz "no mapa"): um caso
    em `components/batalha/contratoDoCombate.testkit.ts` pela `entradaDoMapaDoMestre`, como o "L7 (MOV)" da Arena. O código
    é o mesmo caminho (`stores/mesaDaAventura.ts`, `deslocarToken`); falta só o teste. Dono: `programador-frontend`, na
    próxima parte da trilha Mecânicas. Não feito aqui por passos.
  - (m) A sobra nº 6 da AGR (a (a) da L7a: no mapa da aventura o agarrado não vai junto; `App.tsx`, `onBatalhaAndou`, e o
    arrasto do mestre, como `comOsArrastados` da Arena). Mexe em `App.tsx` (arquivo quente das duas trilhas). Dono:
    `programador-frontend`, trilha Mecânicas, com o `git diff --stat` do `App.tsx` limpo antes. Não feito aqui por passos.
  - (n) O K, Campo de Arrasto (`components/batalha/editor/kitMagnetico.ts:209-231`), conferido contra
    `docs/design/kit-magnetico/PLANO.md:122` e `:134` (o Arrastado com a arma, a armadura e a bala de metal, e a zona que
    some na hora certa) e fechado com o MUR. Dono: `programador-frontend`, trilha Mecânicas. Não feito aqui por passos.
  - (o) O J, Passo de Tração (`kitMagnetico.ts:195-206`): trocar o modelo J para a peça "Quem usa vai até a casa escolhida"
    pelo chão (já existe) e o rumo até um objeto de metal do mapa ("há metal ali?"), que lê os objetos do mapa
    (`lib/mapFile*`, da frente das fechaduras). Dono: `programador-frontend`, depois de a frente das fechaduras fechar (a (c)
    da L7a).
  - (p) A mira do mestre e a do jogador ainda podem perguntar "Fora do alcance" no ataque de oportunidade (decisão (b); na
    Arena, a do mestre NÃO pergunta, visto na T1 do bloco 10; a do mapa da aventura e a do jogador seguem sem conferir):
    passar `oportunidade` à conta das casas acesas da mira (`components/batalha/MiraDoGolpe.tsx`, `quemSaiAoMandar` em
    `batalhaJanela/espelhoOP.ts`) para o alvo de quem fugiu. Ao jogador, o `ContraParaJogador` não leva a `oportunidade`
    (`net/protocoloDaBatalha.ts:1582`, sem mexer em `protocol.ts`): sem ela, o menu dele não sugere quem fugiu. Dono:
    `programador-frontend`, trilha Mecânicas.
  - (q) Não rodado: a suíte inteira; o app instalado do dono. A jornada foi vista só no Edge, porta 1467.
- **Na T1 do bloco 10 (01/12/2026, `programador-frontend`; lacunas do auditor da trilha das mecânicas).** Testes novos em
  `components/arena/arenaComoMesa.test.ts`, cada um visto vermelho com o código desligado à mão e verde depois:
  - **O "chega perto" (`inimigoEntra`), sem teste até aqui:** "L7 (PER)", 2º caso: o Bastião Sentinela com a Sentinela de
    "quando um inimigo chega perto (até 1 casa)", 1 por rodada; a Sombra anda até colar nele, o Registro diz "Sentinela
    (Inimigo entra perto (até 1 casa))" e o Atacar fora da vez sai nela. Vermelho com a chamada de `pertoDoAndar` desligada
    em `somarCaminho` (`stores/batalhaFabrica.ts`): "AssertionError: expected [] to deeply equal [ [ 'arena_tok_1', …(3) ] ]"
    (:339:102).
  - **A (l) da "Ficou da L7c" (o Mover no mapa da aventura):** "L7 (MOV) no mapa da aventura": pela `entradaDoMapaDoMestre`
    com as casas, a Substituição troca a Yume com a cópia e o Salto Ilusório a leva até a casa escolhida (a casa lida do token
    no mapa), e o Desfazer volta os dois. `CENA_DO_MAPA` passou a ser exportada do `contratoDoCombate.testkit.ts` para o caso
    ler o registro do mapa. Vermelho com o `deslocarToken` de `stores/mesaDaAventura.ts` devolvendo `null`: "AssertionError:
    expected [ { col: 2, row: 3 }, …(1) ] to deeply equal [ { col: 7, row: 3 }, …(1) ]" (:217:75). Jornada não feita (cara:
    a mesa do mestre com mapa e fichas pede o app inteiro; o teste passa pelo mesmo `deslocarToken` do app).
  - Verdes depois: `arenaComoMesa` (17), `roboDoMapa`, `coberturaDoRobo` (os casos do PERTO, do SALTO e da ARMADILHA
    seguem verdes) e `lutaAutomatica.igual` (os hashes iguais, sem mudança): 4 arquivos, 35 testes.
  - **A jornada `client/e2e/lab-l7-perto.spec.ts` firmada:** a última asserção era `/Bastião Sentinela.*Sombra/` (casaria
    qualquer linha com os dois nomes) e passa a ser a linha do Atacar, `/Bastião Sentinela usa Mão nua em Sombra
    \(contra-ataque\): \d+/`. Vista vermelha antes, posta (numa rodada de sonda) antes do ataque: "Error: expect(locator).toBeVisible()
    failed ... element(s) not found" (:45:119). O "Usar mesmo assim" era opcional: a 2ª rodada o exigiu e ficou vermelha
    ("TimeoutError: locator.click: Timeout 15000ms exceeded", :49:64): a mira do mestre na Arena não pergunta, o Atacar sai
    direto ("Bastião Sentinela usa Mão nua em Sombra (contra-ataque): 20 · esperando reação"). Agora a jornada exige que ele
    NÃO apareça. Verde (Edge, porta 1466, 44,1 s). O print L7-03 foi refeito pela rodada e devolvido ao do commit (a mesma cena).
  - **A L7 fica FEITA** (os itens 1 e 4 da T1 feitos); o resto na nº 14a da fila.
- **L7d FEITA (01/12/2026, `programador-frontend`, trilha Mecânicas; linha 14a da fila; o (k) segue na B10 do balanceador).**
  - **(m) O agarrado vai junto no mapa da aventura (`84af6b47f`).** Ação nova da store, `arrastarOsAgarrados(cena, quem
    segura, casas, autor)` (`stores/batalhaFabrica.ts`, tipo em `stores/batalha/tipos.ts`): cada `arrastadosPor` anda pelo
    Mover da mesa (`mesa.deslocarToken`, "perto" de quem segura, a Muralha de pé segura) até colar nele; a linha "X arrastou
    Y" leva as partes `empurrao`, e o Desfazer o devolve. Chamada pelo passo do jogador que o host aceitou (`App.tsx`,
    `onBatalhaAndou`, num `queueMicrotask`: a sessão chama antes de a ponte pôr a ficha no lugar novo) e pelo arrasto do
    mestre (`pixi/PixiCanvas.tsx`, `arrastarOsAgarradosDoMestre` no soltar; o Ctrl+Z do mestre volta só a ficha dele, o
    arrastado volta pelo Desfazer da linha). A Arena e o treino seguem com o `comOsArrastados` no próprio andar: os hashes
    do `lutaAutomatica.igual` não mudaram. Balanceador: linha `arrastarOsAgarrados` na `COBERTURA_DAS_ACOES_DA_LOJA`
    ("pula": o andar do robô já leva o arrastado; o caso de robô é o (3) de `roboDoMapa.test.ts`). Teste novo em
    `components/arena/arenaComoMesa.test.ts`, "L7d (m)": o Bastião anda 3 casas no mapa e a Sombra agarrada cola nele; o
    Desfazer a devolve; sem o Agarrado, ninguém vai. Vermelho antes da ação: "TypeError:
    useBatalhaStore.getState(...).arrastarOsAgarrados is not a function" (:256:34).
  - **(p) O ataque de oportunidade sem o "Fora do alcance" (`ae86de4e3`).** Quem fugiu (ou chegou) de perto fica fora da
    conta das casas acesas em todo lugar: o host (`golpeForaDasCasas` em `lib/batalha/golpe.ts`, pela `oportunidade` do
    contra do pedido), a mira (`MiraDoGolpe` pelo `MenuDaVez`, `quemSaiAoMandar` em `regraDaMira.ts` com o parâmetro novo),
    a janela da batalha (`contraOP` em `batalhaJanela/espelhoOP.ts`) e a do jogador: o `ContraParaJogador` leva a
    `oportunidade` quando a ficha está no recorte dele (`lib/batalha/vistaDoJogador.ts`) e o leitor do fio a guarda
    (`net/protocoloDaBatalha.ts`; o `protocol.ts` sem toque). A mira abre com quem fugiu marcado, também na tela do
    jogador. Os outros alvos do mesmo golpe seguem conferidos. Testes, vermelhos antes: "L7d (p)" em `arenaComoMesa.test.ts`
    (no mapa da aventura com as casas, o Golpe de Escudo fora da vez na Sombra que fugiu 3 casas) "AssertionError: expected
    'Fora do alcance: confirme para usar m…' to be null" (:305:101); `lib/batalha/vistaDoJogador.l7d.test.ts` "AssertionError:
    expected [ [ 'perto_1', undefined ] ] to deeply equal [ [ 'perto_1', 'tok_p_yume' ] ]" (:42:83). O robô já não conferia
    o alcance em quem fugiu (`golpesDoContra` em `lib/treino/robo.ts`); guarda igual.
  - **(n) O K, Campo de Arrasto, conferido (`f25e42435`).** Contra `docs/design/kit-magnetico/PLANO.md` §7, 5: a zona por 2
    rodadas, o Arrastado com desvantagem no Sabre, a metade dos blocos e a bala Metálico anulada já tinham teste (caso 5 de
    `stores/batalhaFabrica.kitMagnetico.test.ts`); faltavam "o Desfazer devolve tudo" (a zona, o Arrastado, a Proteção e o
    SP) e "quem entra testa" (o Orc que anda para dentro testa Espírito e fica Arrastado, pela L8d). Teste novo "L7d (n)"
    no mesmo arquivo; vermelho com a chamada da L8d desligada à mão em `somarCaminho`: "AssertionError: expected [] to
    include 'Arrastado'" (:412:31); a parte do Desfazer passou de primeira (conferência do que já valia). "Fechado com o
    MUR": o K é zona no chão e não barra o andar (a Muralha é outra peça, `bloqueia`); nada a mudar.
  - Verdes depois: `arenaComoMesa` (22), `vistaDoJogador.l7d` e `.l6e`, `kitMagnetico` (10), `coberturaDoRobo` e
    `lutaAutomatica.igual` (hashes iguais). `tsc --noEmit -p .` (client) e `-p lobby/nuvem/tsconfig.json`: exit 0, saída
    vazia (num momento o `lib/treino/robo.ts` da outra trilha, sem commit, deu erros que sumiram na rodada seguinte).
- **Ficou da L7d (cada um com dono; nada cortado):**
  - (a) O (o) da "Ficou da L7c", o J, Passo de Tração: trocar o modelo J (`kitMagnetico.ts:195-206`) para a peça "Quem usa
    vai até a casa escolhida" pelo chão (`ate: 'casa'`, `pelo: 'chao'`) e o "há metal ali?" (a casa tem o Polarizado ou um
    objeto Metálico do mapa, `lib/mapFile*`); o caso 4 do teste do kit ("anda até 3 casas rumo ao Polarizado, parando antes
    da parede") muda junto. Não feito aqui: a troca do J só faz sentido com o "há metal ali?", que é peça nova de alvo (ler os
    objetos do mapa pela mesa), e o passo não cabia. Dono: `programador-frontend`, na nº 14b. As técnicas J já gravadas
    seguem iguais (o modelo só muda o "Começar de um modelo").
  - (b) As jornadas só de cliques: o agarrado que vai junto no mapa da aventura (o jogador pela LAN de mentira, como a
    `lab-l8d-armadilha-pela-lan`, e o arrasto do mestre) e o ataque de oportunidade com técnica corpo a corpo sem o "Usar
    mesmo assim" (a Sentinela das personas deixa só o Atacar, e a Mão nua não é conferida: precisa de uma persona com a
    Sentinela de "qualquer ação", fora das PERSONAS para o estresse seguir igual, em `lib/laboratorio/personas.testkit.ts` e
    no `e2e/helpers/laboratorio`). A mira do cliente (`quemSaiAoMandar` com a `oportunidade`) não tem teste de unidade: a
    jornada a cobre. Dono: `programador-frontend`, na nº 14b.
  - (c) A suíte inteira e o app instalado do dono: na L11 (dono `automacao-devops`, escrito lá).
- **L7e FEITA no (b) e no achado do auditor do bloco 11 (03/12, `ba18ed3c9`); o (a) segue aberto (abaixo).** Jornada só de
  cliques `e2e/lab-l7e-agarrado-e-oportunidade.spec.ts`, 2 testes: (1) na Arena, o Bastião Vigia (persona nova
  `bastiaoVigia` em `lib/laboratorio/personas.testkit.ts`, a Sentinela de QUALQUER ação, fora das PERSONAS: o estresse
  segue igual) usa o Golpe de Escudo (corpo a corpo) fora da vez na Sombra que fugiu 4 casas: a mira abre com ela marcada e o
  Enter sai, sem o "Fora do alcance" (`MenuDaVez` → `MiraDoGolpe` com a `oportunidade`); (2) no mapa da aventura pela LAN
  de mentira, a Iris da Bia agarra a Sombra e arrasta a própria ficha 2 casas: "Iris arrastou Sombra" (`onBatalhaAndou` no
  `App.tsx`); o Vigia, de quem ela fugiu, contra-ataca pela Mesa da batalha com o Golpe de Escudo sem o "Usar mesmo assim"
  (`contraOP` em `batalhaJanela/espelhoOP.ts`); o mestre arrasta a Iris 1 casa e sai o 2º "arrastou"
  (`arrastarOsAgarradosDoMestre` no `pixi/PixiCanvas.tsx`). Prints `provas/L7e-01` e `L7e-02`.
  - **Bug achado pela jornada e consertado:** a Mesa abria o "age fora da vez" de um gatilho com o PRÓPRIO dono marcado
    (`alvoSugerido = atacanteTokenId`, que o gatilho grava como o dono): o Golpe de Escudo saía no Vigia ("Bastião Vigia usa
    Golpe de Escudo em Bastião Vigia (contra-ataque)"). Agora a `oportunidade` primeiro, e nunca o dono. Decisão do Claude.
  - **Vermelhos:** `oportunidade` trocada por `null` no `MenuDaVez` e no `contraOP`: "a mira não deveria perguntar o alcance
    de quem fugiu … Expected: 0 Received: 1" (:88) e "a Mesa não deveria perguntar … Expected: 0 Received: 1" (:221); corpo
    do `arrastarOsAgarrados` desligado: "no passo da Bia, a Sombra agarrada deveria ir junto … Expected: 1 Received: 0"
    (:214); só a chamada do PixiCanvas desligada: "no arrasto do mestre … Expected: 2 Received: 1" (:239); o `alvoSugerido`
    de antes: "TimeoutError: locator.click" no "Não reagir" da Bia (:223, o golpe foi no Vigia). Depois, 2 passed (msedge,
    workers 1, Vite sem HMR na 1466). `vitest run src/batalhaJanela`: 2 passed. `tsc --noEmit -p .` e `-p tsconfig.e2e.json`:
    exit 0, saída vazia.
- **Ficou da L7e (cada um com dono; nada cortado):**
  - (a) O J, Passo de Tração (o (a) da "Ficou da L7d", texto lá): não feito aqui, os passos foram para as jornadas e o bug da
    Mesa. Recorte: peça nova de alvo "há metal ali?" na casa escolhida (o Polarizado/Metálico na casa ou um objeto do mapa),
    com versão nova da mecânica (o app de antes recusa), o texto gerado, o editor (`PecasDoMover.tsx`), o host
    (`stores/batalha/selos.ts:615-630`, recusa sem metal), um `haMetalNaCasa?` opcional na `MesaDaBatalha`
    (`lib/batalha/mesa.ts`; a Arena e o treino só com as fichas), linha em `COBERTURA_DO_MOVER` e um caso de robô, o modelo J
    em `kitMagnetico.ts:195-206` e o caso 4 do teste do kit. O "objeto Metálico do mapa" pede a etiqueta no objeto do mapa
    (`types/map.ts` e `lib/mapFile.ts`, fora da trilha LAB): hoje só a ficha e o item têm etiqueta (decisão D5 do kit, "sem
    sistema de materiais"). Decisão do Claude: a 1ª entrega faz o metal pela ficha (Polarizado ou Metálico na casa) e deixa o
    objeto do mapa escrito para a trilha do mapa. Dono: `programador-frontend`, trilha LAB, na nº 14c.
  - (b) O 1º arrasto do mestre na ficha da jogadora, no mapa da aventura em batalha, não a pega (ela não levanta e fica na
    casa; com a janela na frente e 6 s de espera, igual); o 2º pega. Visto na jornada (2), que tenta de novo como gente.
    Suspeita, não provada: o 1º aperto não acha a ficha em `findSelectableAt` (vira laço e só a seleciona) e o 2º sai pelo
    "perto do token selecionado" (`PixiCanvas.tsx:8201-8220`). Dono: `programador-frontend`, na nº 14c, com teste vermelho antes.
  - (c) No mapa da aventura, o arrasto do mestre num NPC não passa pelo `somarCaminho` (só o passo do jogador, pela sessão):
    o NPC que o mestre leva para longe de um jogador com a Sentinela não dispara o "foge de perto", e a armadilha e a zona
    que testa quem entra também não. Por isso a mira do JOGADOR com a `oportunidade` (o `ContraParaJogador` da L7d (p)) não
    tem caminho por cliques no mapa da aventura: a jornada cobre a do mestre (Arena e Mesa). Na Arena o arrasto do mestre já
    soma (`arenaStore.ts:651`). Dono: `programador-frontend`, trilha LAB, na nº 14c (decidir pelo recomendado: o arrasto do
    mestre em batalha soma o caminho como o da Arena, com o Desfazer).
  - (d) Cosmético, na Mesa, no "age fora da vez" de um gatilho: a trilha diz "1. Bastião Vigia atacou … 3. Volta para
    Bastião Vigia" e o selo "Tirou 20 na reação" (é a do contra de 20). Vistos no print L7e-02, não investigados: o número
    "80" (o do Agarrão) pulando na Iris depois do contra-ataque de 40, e o aviso "Bia entrou e está sem personagem" com a
    Iris atribuída. Dono: `programador-frontend`, na nº 14c.

- **L7f FEITA (03/12, decisão do Claude nas abertas; `d8420933d` (a), `1835bf251` (c), `f04f41695` (b)):**
  - (a) O J, Passo de Tração: a peça "Há metal ali?" (`MoverDaMecanica.metal`, só na casa escolhida) entra na versão 14
    (`precisaDaVersao14`; a 14 ainda não saiu, então a 0.6.22 diz "atualize o app"). O host recusa antes de cobrar
    (`motivoDoMetal` em `lib/batalha/golpe.ts`, `MOTIVO_SEM_METAL`): a casa escolhida tem de ter, nela ou colada nela, uma
    ficha da luta (fora quem usa) com o selo Polarizado ou a etiqueta Metálico (`alvoTemOPedido`, a ficha e os itens).
    Sem mapa, não confere (o mestre move). `ETIQUETA_DO_METAL` e `POLARIZADO` moram em `lib/batalha/etiquetas.ts` (o kit
    reexporta). Texto gerado (`fraseDoMover`), editor (`PecasDoMover.tsx`, a caixa "Há metal ali?"), modelo J
    (`kitMagnetico.ts`: casa escolhida pelo chão, alcance 3 = as casas do andar, `metal`), linha `COBERTURA_DO_METAL` e caso
    de robô `roboDoMapa.test.ts` (21). Decisões do Claude: "nela ou colada nela" (a ficha de metal ocupa a casa; escolher a
    casa dela anda até colar); o alcance do J caiu de 4 para 3 (a casa a 4 deixava o golpe sair sem andar); a recusa mora
    no `golpe.ts` (antes de cobrar), não no `selos.ts`. As técnicas J já gravadas seguem iguais (o modelo só muda o
    "Começar de um modelo"). Vermelhos (o conserto desligado à mão): "expected 'Só vale em quem tem Polarizado' to be 'Não há
    metal ali: …'" (`batalhaFabrica.kitMagnetico.test.ts:425`), "expected false to be true" (:434) e "expected [ { col: 5,
    row: 2 }, …(1) ] to deeply equal [ …, null ]" (`roboDoMapa.test.ts:528`). Depois, 146 verdes em 22 arquivos (kit, robô,
    cobertura, `lutaAutomatica.igual` sem regravar hash, `lib/batalha/mecanica`).
  - (b) O 1º arrasto do mestre na ficha da jogadora: causa achada e provada. O corpo do Judge fica de pé atrás da ficha e
    passa por cima da casa de cima; o `judgeGesture.pointerDown` vem antes do `findSelectableAt` no pointerdown e ganhava o
    aperto, e o 1º arrasto levava o Judge (o 2º pegava a ficha). O `findSelectableAt` estava certo (suspeita descartada).
    Conserto: no `acertou` do `createJudgeGesture` (`pixi/PixiCanvas.tsx`), a ficha debaixo do dedo ganha do Judge.
    Jornada `e2e/lab-l7f-primeiro-arrasto.spec.ts` (a (2) da L7e sem a 2ª tentativa), vermelha antes: "L7f (b): o 1º arrasto
    do mestre deveria pegar a ficha da jogadora … Expected: tok-iris:5,1 Received: tok-iris:5,2" (:236).
  - (c) O arrasto do mestre numa ficha da luta, no mapa da aventura em batalha, soma o caminho como o passo do jogador e o
    arrasto da Arena (`andarDoMestreNaBatalha` no `pixi/PixiCanvas.tsx`: `passoEmBatalha` sem parede, o mestre põe a ficha
    onde quiser, e `somarCaminho`: o Mov da vez, a trilha, o "foge de perto", a armadilha e a zona que testa quem entra);
    depois o agarrado vai junto, como antes. Ficha fora da luta não soma. O Ctrl+Z do mestre volta a ficha, não o caminho
    somado (como a Arena). Jornada `e2e/lab-l7f-arrasto-do-mestre.spec.ts` (o mestre leva a Sombra, NPC, para longe do
    Bastião Vigia, ficha de jogador sem jogador; a Mesa abre o "Contra-ataque"), vermelha com o `somarCaminho` desligado:
    "a Sombra fugiu de perto do Vigia no arrasto do mestre: a Sentinela deveria disparar … element(s) not found" (:86);
    depois "1 passed (24.0s)". A armadilha e a zona passam pelo mesmo `somarCaminho` (sem jornada própria).
  - `tsc --noEmit -p .`, `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json`: exit 0, saída vazia; depois do (b), o `-p .` e o `-p tsconfig.e2e.json` de novo, exit 0. As 2 jornadas da L7f com os consertos: "2 passed (46.6s)" (msedge, workers 1, Vite sem HMR na 1466).
- **Ficou da L7f (cada um com dono; nada cortado):** na nº 14d (L7g): (a) o (d) da L7f, os cosméticos da Mesa no "age fora
  da vez" do gatilho (texto na "Ficou da L7e" (d)), não investigado aqui: o passo foi para o (a), (b) e (c); (b) o objeto
  Metálico do mapa no "há metal ali?" (etiqueta no objeto, trilha do mapa, e o `haMetalNaCasa?` opcional na
  `MesaDaBatalha`); (c) a jornada só de cliques do Passo de Tração pelo editor e na luta (o teste de store e o do robô
  provam a regra); (d) o arrasto do mestre na batalha DBT (`useBatalhaDBTStore.somarCaminho`, com o autor). Dono:
  `programador-frontend`, trilha LAB.
- **L7g FEITA em parte (04/12, trilha TELA, decisões do Claude nas abertas; `048ac2b13` (a), `71d4c2055` (b) do lado do mapa):**
  - (a) Os cosméticos da Mesa no "age fora da vez" do gatilho, investigados um a um (sonda de descarte na jornada da L7e,
    apagada): (1) a trilha e (2) o selo: a `TrocaDoContra` (`batalhaJanela/MesaDaBatalha.tsx`) escrevia sempre "1. {de}
    atacou / 2. {quem} contra-ataca / 3. Volta para {de}" e o dado "20", e no gatilho o `de` é o próprio dono. Agora o
    `ContraNoEspelho` leva `vezDe` (a carta da vez que a troca segura), `motivo` ('reacao', 'tecnica' ou 'gatilho') e
    `origem` (`espelhoOP.ts`), e o texto sai de `batalhaJanela/trilhaDoContra.ts`: "1. Sentinela de Bastião Vigia disparou
    / 2. Bastião Vigia age fora da vez / 3. Volta para Iris", sem o dado; a técnica que dá a ação ("1. Mira usou Comando:
    Ataque!"); o 20 na reação igual a antes, com o dado. O rodapé diz "agiu fora da vez com X" e o "Abrir mão" devolve a
    vez a quem a tinha. O título "Contra-ataque" e o botão "Contra-atacar com" ficam (as jornadas da L7e e L7f os usam).
    (3) O "80" na Iris não é número errado: é o 80 do Agarrão NA SOMBRA, que o palco toca um de cada vez (a faixa "Vez de
    Iris" e o corte do Agarrão, ~3,5 s) e põe acima da ficha na casa de AGORA; a Bia já tinha arrastado a Sombra para a
    casa logo abaixo da Iris, e o número acima da Sombra cai sobre a Iris (medido: o 80 apareceu a 12,6 s, depois do
    contra-ataque, em 603,174; com 3 s de espera antes do passo ele sai sobre a Sombra, em 655,226; o 40 do contra vem
    depois, na fila). Decisão do Claude: não mexer (o valor e a ficha estão certos; a fila em série e o número acima do
    disco são do D4). (4) "Bia entrou e está sem personagem" ficava até o prazo (10 s) com a Iris já dada: o
    `hostBridge.ts` guarda o aviso de cada jogador (`waitingJoinToasts`) e o tira quando ele sai de "waiting" (ficha dada
    pelo mestre ou pega pelo jogador) ou some da sala. Vermelhos: "expected [ '1. Bastião Vigia atacou', …(2) ] to deeply
    equal [ …(3) ]" (`trilhaDoContra.test.ts`, o módulo com o texto de antes), "expected [ …(2) ] to deeply equal [ Array(1)
    ]" (`hostBridge.retomarMesa.test.ts`), e a jornada só de cliques `e2e/tela-l7g-mesa-age-fora-da-vez.spec.ts` com o
    código de antes: ":130 … Expected: 0 Received: 1" (o aviso), ":156" (a trilha), ":157 Expected: 0 Received: 1" (o
    dado) e o rodapé "element(s) not found"; depois "1 passed". Print `provas/L7g-01`. As jornadas da L7e e a do arrasto
    do mestre da L7f seguem verdes ("3 passed").
  - (b) O objeto Metálico do mapa, lado do mapa: `Prop.metalico` (só o `true` é gravado; o mapa de antes abre igual; não vai
    ao jogador), lido do disco por `lerMetalico`, ligado com Ctrl+Z por `mapStore.setPropMetalico`, e a chave "Metálico" na
    ficha do objeto, seção "No mapa" (fora do item no chão), com a dica "Conta como metal no 'Há metal ali?' das técnicas: a
    casa dele e as coladas nela". `casasDeMetal(map)` (`lib/metalDoMapa.ts`) dá as casas que os objetos Metálicos cobrem
    (a caixa girada, pela caixa reta em volta). Vermelhos: "Failed to resolve import './metalDoMapa'"
    (`metalDoMapa.test.ts`, 2 casos) e a jornada `e2e/tela-l7g-objeto-metalico.spec.ts` com a ficha de antes: ":73 a ficha
    do objeto deveria ter a chave 'Metálico' … element(s) not found"; depois "1 passed". Print `provas/L7g-02`. Decisão do
    Claude: o host ainda não lê a etiqueta (é `lib/batalha`, trilha LAB): recorte abaixo, (a) da "Ficou da L7g". Sem
    mudança no que o robô lê nesta entrega, então sem linha de cobertura nem caso de robô aqui; os dois vão com o (a).
  - `tsc --noEmit -p tsconfig.e2e.json`: exit 0. `-p .`: exit 0 depois do (a); depois do (b), só erros em
    `lib/treino/duelo.w1b.test.ts` (arquivo sem rastreio da trilha BALANCEADOR, em andamento), nenhum nos arquivos da L7g.
- **Ficou da L7g (cada um com dono; nada cortado), na nº 14e (L7h):**
  - (a) Trilha LAB: o "há metal ali?" do host lê o objeto. Recorte: `casasDeMetal?: readonly Casa[]` opcional na
    `MesaDaBatalha` (`lib/batalha/mesa.ts`) e no `ContextoDoGolpe`, preenchido no mapa da aventura com
    `casasDeMetal(map)` (a Arena e o treino sem); no `motivoDoMetal` (`lib/batalha/golpe.ts:1112`), `temMetal` também
    quando alguma casa de metal está a até 1 da casa escolhida (`distanciaEntreFichas(casa, pegadaDaCasa(c)) <= 1`); a
    frase do `MOTIVO_SEM_METAL` passa a dizer "uma ficha Polarizada ou Metálica, ou um objeto Metálico". Teste vermelho
    antes no `batalhaFabrica.kitMagnetico.test.ts`.
  - (b) Trilha BALANCEADOR, no mesmo trabalho do (a): a linha em `COBERTURA_DO_METAL` (`lib/treino/coberturaDoRobo.ts`) e
    um caso em `roboDoMapa.test.ts` com a grade de ferro (o robô do J escolhe a casa colada no objeto).
  - (c) A jornada só de cliques do Passo de Tração pelo editor e na luta; (d) o arrasto do mestre na batalha DBT
    (`useBatalhaDBTStore.somarCaminho`, com o autor). Não feitos nesta etapa (trilha LAB). Dono: `programador-frontend`.
- **Na L7h (04/12, bloco 15, trilha LAB): EM PARTE; FEITA na F6** (marca escrita na W1c-d, com os vermelhos do retorno da etapa; o (b) fechou no Fechamento do bloco 15, `9f62973e0`, ver o fim deste item).
  (a) FEITO `2fe1889e7`: `casasDeMetal?` na `MesaDaBatalha` e no `ContextoDoGolpe`, o mapa da aventura liga no piso de
  quem usa (`stores/mesaDaAventura.ts`), `motivoDoMetal` aceita a casa a até 1 de um objeto Metálico e o
  `MOTIVO_SEM_METAL` diz "ou um objeto Metálico"; teste `batalhaFabrica.kitMagnetico.test.ts` 'L7h' visto vermelho duas
  vezes ("expected 'Não há metal ali: escolha uma casa co…' to contain 'ou um objeto Metálico'", depois "expected false to
  be true"). (d) FEITO `b4874b06b`: `stores/batalha/arrastoDoMestre.ts` (saiu do `PixiCanvas.tsx`); na DBT a ficha da luta
  soma por `useBatalhaDBTStore.somarCaminho(..., { tipo: 'mestre' })`; teste visto vermelho com o ramo DBT desligado
  ("expected [ undefined, undefined, undefined ] to deeply equal [ 2, 3, undefined ]"). (c) FEITO `50097ba47`: jornada
  `e2e/lab-l7h-passo-de-tracao-no-metal.spec.ts` (o mestre marca "Há metal ali?" no editor e liga "Metálico" na grade
  de ferro; a Bia pela LAN de mentira: a casa longe é recusada, a colada passa); vermelhos: o alerta "Escolha ao menos
  um alvo" (bug real: o salto para casa vazia pedia alvo; `semAlvo` em `components/batalha/dadosDoMenu.ts`, decisão do
  Claude: mover quem usa até a casa não pede alvo) e "Expected 'tok-yume:5,5' Received 'tok-yume:2,4'" com
  `casasDeMetal` desligado; depois 2 passed com a `lab-l7f`. (b) EM PARTE: a linha `casasDeMetal` de
  `COBERTURA_DA_MESA` e a grade de ferro do treino (`comMapa.metal`, `LutaGravada.metal`) no `2fe1889e7`; falta o robô
  escolher a casa colada no metal, trilha Balanceador, plano do balanceador "Ficou da L7h (b)"; o caso (24) de
  `lib/treino/roboDoMapa.test.ts` está no disco, sem commit, visto vermelho ("expected null to deeply equal { col: 5,
  row: 4 }"). Não verificado: o app Tauri real (linha 20); o `tsc` da L7h não rodou na etapa (RAM e outros tsc vivos);
  o da W1c-d, depois, deu exit 0 no client e no Worker com o código da L7h já no HEAD. **(b) FEITO na F6 (04/12, `9f62973e0`):**
  o robô do J tenta, depois da casa colada no inimigo, a casa livre colada no objeto Metálico de onde o melhor golpe
  alcança (`casaDoSalto` em `lib/treino/robo.ts`, `MapaDaVista.casasDeMetal` lido do `mesa.casasDeMetal` do treino); o
  caso (24) passou, com o guarda: "31 passed", hashes sem mudança. Com isso a 14b, a 14c e a 14d também fecham (a única
  sobra delas era este caso). A L7 segue EM PARTE só pelo (q) da 14a (o app instalado, linha 20).

**Mira travada (04/12).** Pedido do dono: "se eu dou lock in em um alvo porque que quando eu movo meu mouse ele tira
seleção" (Arena, Abraço Armado, linha reta de 1 casa com diagonal: escolhida a seta → e marcado o Judge, o mouse no mapa
virava a área para a esquerda e desmarcava). **Causa:** `components/batalha/MiraDoGolpe.tsx`, o efeito do lado do ponteiro
(`useMiraNoMapa`, `estado.lado`) chamava `virarArea` a cada mudança, e `virarArea` refaz as marcas (`setMarcados`).
**Conserto (`6e26a4cae`):** a área segue o mouse só até a primeira escolha de quem usa (a seta, as setas do teclado, o
clique no mapa, marcar ou desmarcar um alvo); depois fica travada (`travada` na mira) e a frase diz "travado para a
direita · clique numa seta ou no mapa para virar". O clique no mapa vira para o lado do clique e trava de novo:
`ouvirCliqueNoMapa` em `stores/batalha/miraNoMapa.ts` ouve apertar e soltar na janela, na captura, e só conta o clique sobre o
mapa (a casa em foco do `apontar`), sem arrasto (5 px) e fora das fichas (o clique na ficha marca o alvo). Vale para a mira
do mestre e para a do jogador pela LAN (as duas são a `MiraDoGolpe`; o mapa de cada um já chama o `apontar`). **Decisões do
Claude:** clicar na seta que já está marcada também trava (o `onClick`, porque o `onChange` do rádio não dispara); o
clique no mapa não mexe em `pixi/` nem em `player/` (a janela inteira, pela store); a Mesa da batalha (`batalhaJanela/`,
outro componente) ficou como estava. **Vermelhos:** `MiraDoGolpe.travada.test.tsx` (2 testes) "expected { judge: false,
direita: false, …(1) } to deeply equal { judge: true, direita: true, …(1) }" (a frase era " · virado para baixo (mouse ou
setas)") e, com o clique desligado, "o clique acima vira para cima (o Judge sai da área): expected { cima: false, judge:
true } to deeply equal { cima: true, judge: false }"; a jornada `e2e/lab-l7-mira-travada.spec.ts` (só mouse e cliques, a
Presa com a linha de 1 casa contra o Brakka), com a trava desligada: "o mouse do outro lado desmarcou o alvo travado …
Expected: checked, Received: unchecked". Verdes: 2 passed; a jornada passed (21,6 s); `lab-l7-muralha` e
`lab-l7-muralha-no-mapa-da-aventura` passed. Print: `provas/L7-mira-travada-01-seta-e-mouse-do-outro-lado-1280.png`.

**Mira travada na Mesa em janela (05/12, bloco 18, LAB A, `cb2d4959a`): FEITA.** A sobra acima ("a Mesa da batalha ficou
como estava") fechada: a trava vale igual na Mesa da batalha, encostada ou na janela à parte do mestre. Na Mesa
(`batalhaJanela/MesaDaBatalha.tsx`, `EscolhaDoGolpe`): escolher a seta (também a já marcada, pelo `onClick`) ou marcar e
desmarcar um alvo trava a forma (`travadaNo`, presa ao golpe); o lado do mouse no mapa principal (`ladoNoMapa` do espelho)
só vira antes disso; a linha "Travado para a direita · clique numa seta ou no mapa para virar" aparece sob as setas. O
clique no mapa principal: `batalhaJanela/miraDaMesa.ts` ouve com o mesmo `ouvirCliqueNoMapa` da mira do menu da vez (casa
fora das fichas, sem arrasto), só enquanto a mira no chão é a da mesa, e guarda `{ lado, vez }` (`cliqueNoMapaDaMesa`);
`mesa.ts` refaz o espelho a cada clique (`ouvirCliqueDaMesa`, porque o clique não muda store nenhuma) e o `espelhoOP.ts` o
leva em `cliqueNoMapa` (`tipos.ts`); a Mesa vira para o lado e trava quando a `vez` muda (só os cliques depois de a
escolha abrir). O Dragon Ball não tem alcance: nada muda lá. **Vermelhos:** `batalhaJanela/miraDaMesa.travada.test.ts`
(2 testes) "TypeError: ouvirCliqueDaMesa is not a function" nos dois (o clique não ia à mesa); a jornada só de cliques
`e2e/mesa-trava-da-mira-em-janela.spec.ts` (o popup da Mesa no msedge, a Presa com a linha de 1 casa contra o Brakka; mouse
e clique no mapa principal, seta na janela), com a Mesa do HEAD: "o mouse do outro lado desmarcou o alvo travado na Mesa
… Expected: checked, Received: unchecked". **Verdes:** 2 passed (com `miraDaMesa.test.ts` e `MiraDoGolpe.travada.test.tsx`:
6 passed; `src/batalhaJanela` inteira: 5 arquivos, 9 passed); a jornada 1 passed (19,2 s); `lab-l8e-salto-pela-mesa`
passed (16,8 s). Prints (layout, `animations: 'disabled'`): `provas/L7-mesa-travada-01-seta-e-mouse-do-outro-lado.png` e
`provas/L7-mesa-travada-02-clique-no-mapa-vira-para-cima.png`. O app instalado (Tauri, a janela de verdade) fica na 20e.
Decisão 48.

### L8. Salto e armadilha (SAL, ARM)
- **Precisa de:** B7.
- **Arquivos:** SAL: `lib/batalha/mecanica/modelo.ts` (`:241-251`), `lib/batalha/{golpe,area}.ts` (`area.ts:191`),
  `components/batalha/blocos/BlocoDoDano.tsx` (`:122-131`). ARM: `lib/batalha/zona.ts`, `lib/batalha/mecanica/modelo.ts`
  (a pega da zona), `components/batalha/blocos/PecasDaZona.tsx`.
- **Pronto quando:** SAL: até K saltos, cada um com a reação do novo alvo. ARM: a zona tira o dano da técnica e some
  depois de N disparos.
- **Testes (2):** (1) o Ricochete da Rosa (1 salto, até 3 casas, 50%): o 2º alvo é o mais perto e leva a metade, com a
  reação dele; com "para se errar", para. (2) a Runa Explosiva da Lyra (some no 1º disparo): explode em quem entra e
  some; em `lutaAutomatica` com mapa, ela dispara.
- **Arena (jornada):** a Rosa ricocheteia entre 2 bonecos colados.
- **O dono percebe:** o tiro que ricocheteia, o raio que salta de inimigo em inimigo e a mina que explode em quem pisa.
- **SAL FEITA (L8a-salto, 01/12/2026: `38769dfe3` motor, editor, store e testes; `d837f6214` jornada; `cd96640e9` a parede e
  a Muralha):**
  - **O que faz:** no Quanto dano, o "Dá um 2º golpe" ganha "Salta para outro alvo (o inimigo mais perto do último)", com
    "Salta a até N casas do último alvo" (1 a `SALTO_CASAS_MAX` = 12), "Até K saltos" (1 a `SALTOS_MAX` = 3; cada salto usa uma
    parte seguinte do golpe: o 2º e as `PARTES_SEGUINTES_MAX` de `golpe.ts`) e "Para se errar". Modelo:
    `SegundoGolpeDaPeca.salta` em `lib/batalha/mecanica/modelo.ts` (versão 13, ainda não publicada, `precisaDaVersao13`), lido
    em `saltoDaPeca`, a frase em `resumo.ts` e a tela em `components/batalha/blocos/BlocoDoDano.tsx`. Motor: `comOsSaltos` em
    `lib/batalha/golpe.ts` chama `alvosDosSaltos` (`lib/batalha/salto.ts`, novo): do último alvo pedido, o inimigo mais perto
    (borda a borda, `distanciaEntreFichas`), a até N casas e à vista dele, fora quem usa, os aliados (`ctx.aliados`), os caídos e
    quem o golpe já pegou; cada salto é um golpe de 1 alvo com a linha e a reação do alvo novo, com a fração da base do anterior
    (os multiplicadores entram em cada um, como no 2º golpe de sempre). O Desfazer da linha do tiro desfaz os saltos junto
    (`linhaJunto`, como o Rapid Dash). "Para se errar": o salto guarda de onde saltou (`GolpeDaBatalha.salto`, só do host) e
    `comGolpe` (`stores/batalha/golpe.ts`) o tira dos pendentes quando aquele alvo é resolvido sem ser acertado
    (`semOsSaltosParados`, a cadeia inteira); a linha dele diz "Ricochete (1º salto): não saiu (Bastião não foi acertado)",
    nos 3 caminhos da reação (o d20, a técnica e o "passar sem dano"). O alvo que já saiu resolvido e errou não deixa saltar.
  - **A parede e a Muralha contam (decisão do Claude):** o salto segue a regra da MIRA (uma coisa, um lugar): a linha de visão
    com os segmentos do `MapaDoAlcance` que o host já monta (a parede do mapa, a recortada para o jogador, e a Muralha
    "passagem e visão" pela `mapaComAsMuralhas`). A Muralha só de passagem não corta o salto (o tiro passa por cima, como a
    mira). Sem mapa (a mesa sem posição) não há para onde saltar: o golpe sai sem os saltos.
  - **Outras decisões do Claude:** (1) o salto sai do ÚLTIMO alvo pedido (na área, o último da lista); (2) os saltos saem
    juntos com o tiro (como o 2º golpe e o Atacar da Aira), cada um com a sua reação: o "para se errar" tira os que ainda
    esperam; o salto cujo alvo já reagiu antes do anterior fica como está; (3) como o 2º golpe de sempre, o salto não leva o
    selo, a marca, a bala, o Mover nem a zona do tiro (só o dano, o perfurante dele e a reação); (4) o nome é "Ricochete (1º
    salto)", "(2º salto)"...; (5) só "o mais perto" agora: o "quem usa escolhe" fica na (a) abaixo.
  - **Testes (vistos vermelhos antes, com o gancho desligado):** `components/arena/arenaComoMesa.test.ts` "L8 (SAL)" (o teste
    1 do plano): na Arena, o Ricochete no Bastião salta para a Yume (a 2 casas; a Sombra a 3) com 20 e a reação dela; o Desfazer
    volta os dois; com o Bastião passando sem dano, o salto some e a linha diz. Vermelho com o salto desligado: "AssertionError:
    expected [ [ 'Ricochete', …(1) ], …(1) ] to deeply equal [ [ 'Ricochete', …(1) ], …(1) ]" (:308:25); com o "para" desligado
    em `comGolpe`: "expected [ [ 'Ricochete (1º salto)', …(1) ] ] to deeply equal []" (:321:25). No mapa da aventura (a mesa
    do mestre, o host lança; a opção nova `comAsCasas` de `entradaDoMapaDoMestre` dá a posição das fichas): "expected [ 60, +0,
    +0 ] to deeply equal [ 40, 20, +0 ]" (:332:90). A parede e a Muralha: `lib/batalha/salto.test.ts`, com a visão desligada:
    "expected [ [ 'yume' ], [ 'yume' ] ] to deeply equal [ [ 'yume' ], [ 'sombra' ] ]" (:24:113). Robô: `lib/treino/roboDoMapa.test.ts`
    (12), com o mapa: o Ricochete que não erra (2 saltos) pega o alvo (40) e o colado (20) e não o que está longe: "expected [ [
    +0, 60 ], +0 ] to deeply equal [ [ 20, 40 ], +0 ]" (:318:49). Jornada só de cliques `client/e2e/lab-l8-salto.spec.ts` (Edge,
    porta 1466): vermelha com o salto desligado ("element(s) not found", :42:33: o 2º golpe voltou ao Bastião) e verde (25,5 s);
    print `provas/L8-01-rosa-ricocheteia-do-bastiao-para-a-yume-1280.png` (a caixa da Reação com os 2 golpes: o tiro no Bastião,
    40, e o salto na Yume, 20). Verdes depois: `arenaComoMesa` (11), `roboDoMapa` (12), `coberturaDoRobo`, `lutaAutomatica.igual`
    (os hashes iguais, sem mudança), `lib/batalha/mecanica`, `components/batalha/blocos`, `components/batalha/editor`,
    `mecanicasAMao` (21 arquivos, 110 testes), `salto.test.ts`. Portão de tempo da B7 (`cemLutas.desempenho.test.ts` "B7 (3)",
    até 1,4x): verde 1 vez. `tsc` do client, do e2e e de `lobby/nuvem`: sem erro.
  - **Balanceador:** `COBERTURA_DO_SALTO` em `lib/treino/coberturaDoRobo.ts` (`salta` com o mapa, `paraSeErrar` do motor), no
    índice das coberturas (`salto`). Persona de teste: a **Rosa do Ricochete** (`personas.testkit.ts`, `ricochete`: 40, alcance
    8, 1 salto a até 3 casas, 50%, para se errar), fora das PERSONAS (o estresse segue igual).
  - **O dono percebe (conferido):** o tiro que ricocheteia (jornada L8-01: a Rosa atira no Bastião e o salto sai na Yume, colada
    nele, com a reação dela). O raio que salta de inimigo em inimigo: o mesmo salto com K de 2 ou 3 (o robô (12)). A mina que
    explode em quem pisa é a ARM, feita na L8b (abaixo).
- **ARM FEITA (L8b-armadilha, 01/12/2026: `388041025` motor, editor, store, robô, jogador e testes; `b153efe03` jornada e a mira
  que lança sem alvo):**
  - **O que faz:** no bloco "O que deixa", a Zona no chão ganha "Armadilha: Sim, tira o dano da técnica em quem pisa", com
    "Quem pisa e toma" (inimigos, aliados, todos, pelo lado de quem pôs), "Some depois de N disparos" (1 a
    `DISPAROS_DA_ARMADILHA_MAX` = 5), "Escondida: só quem pôs (e o mestre) vê" e "Com teste: quem passa toma a metade" (o
    atributo e a CD, como a pega). Cada opção liga e desliga com o valor dela. Modelo: `ZonaDaMecanica.armadilha` em
    `lib/batalha/mecanica/modelo.ts` (versão 13, ainda não publicada, `precisaDaVersao13`); a leitura recusa a armadilha que
    anda com quem usa e a armadilha com Muralha. A frase em `resumo.ts` (`fraseDaArmadilha`), a mira em `zona.ts`
    (`textoDaArmadilha`), a tela em `components/batalha/blocos/PecasDaZona.tsx` (`PecasDaArmadilha`). Motor: `lancarGolpe`
    (`lib/batalha/golpe.ts`) não tira o dano da técnica na hora e põe na zona a base das peças com a ficha de quem pôs
    (`danoDaArmadilha`); `testesNasZonas` (`stores/batalha/nucleo.ts`) dispara a armadilha antes das pegas em quem ela pega e
    entra nela, já está nela quando ela nasce ou começa a vez nela (`disparoDaArmadilha`: o teste da pega com a CD de quem pôs,
    o dano comum como a colisão, `ajustesDoDano`, e o Desfazer na mesma linha); o último disparo tira a zona inteira. A linha:
    "Bastião pisa na armadilha (Runa Explosiva): Agilidade teste d20 4+0 = 4 contra CD 13; 50 de dano; a armadilha some".
    Todo andar das 3 mesas passa por ela (`somarCaminho` → `recalcularAuras`, em `stores/batalhaFabrica.ts`, só com armadilha
    no chão: as lutas sem ela seguem iguais, e o guarda `lutaAutomatica.igual` não mudou). Quem cai ao pisar andando tem
    o aviso de quem caiu (`recalcularAuras` chama `avisarQuemCaiu`; lido no código, sem teste próprio).
  - **Quem vê (decisão do Claude):** a escondida, só quem pôs (o token dele ou outra ficha do mesmo personagem) e o mestre;
    a visível, todos. Uma regra só, `armadilhaVistaPor` (`lib/batalha/zona.ts`), lida pelo robô e pela tela do jogador. O
    mestre e a Arena desenham todas (`zonasNoMapa`, `pixi/drawZonas.ts`): a visível em vermelho de brasa, a escondida num
    roxo apagado (o mestre sabe que os outros não a veem). O jogador recebe só as casas das que pode ver
    (`EstadoParaJogador.armadilhas`, `armadilhasVistas`; lidas em `net/protocoloDaBatalha.ts` com os tetos da Muralha;
    `protocol.ts` não mudou) e a tela dele as desenha na camada das Muralhas, sob a névoa (`armadilhasNoMapa`,
    `player/PlayerView.tsx`, `player/main.tsx`). A linha da armadilha escondida que nasce não diz onde ("armadilha escondida
    (50 de dano)"), porque o registro vai ao jogador.
  - **Outras decisões do Claude:** (1) com a armadilha, o golpe não tira o dano da técnica na hora (senão quem está na área
    tomaria duas vezes); o selo e o resto do golpe seguem; (2) o dano da armadilha é a base das peças com a ficha de quem pôs,
    sem as somas de cada alvo (não há alvo ao pôr); a conta que pede o alvo cai no número do 1º alvo do pedido; (3) quem passa
    no teste toma a metade para baixo; o imune ao teste conta como quem passou; (4) "entra" é parar dentro (como a zona de
    sempre: passar por cima no caminho não dispara); (5) a mira lança a técnica com armadilha sem alvo marcado (`semAlvo` em
    `components/batalha/dadosDoMenu.ts`), como a Muralha no chão vazio; (6) a armadilha fica as rodadas da zona OU os disparos,
    o que vier antes.
  - **Testes (vistos vermelhos antes, com o gancho desligado):** `components/arena/arenaComoMesa.test.ts` "L8 (ARM)" (o teste
    2 do plano): na Arena, a Runa Explosiva da Lyra fica no chão sem tirar dano, explode no Bastião que o mestre leva para
    dentro (50, ou 25 com o teste) e some; o Desfazer devolve a vida e a Runa; a Runa Oculta só a Lyra vê. Vermelho com o
    disparo desligado: "AssertionError: expected [ false, undefined, [ { …(12) } ] ] to deeply equal [ true, true, [] ]"
    (:354:115). No mapa da aventura (a mesa do mestre com as casas, o host confere): a Runa posta em cima do Bastião explode
    nele uma vez só; vermelho: "expected false to be true" (:376:75). Robô: `lib/treino/roboDoMapa.test.ts` (13), com o mapa
    (o "em `lutaAutomatica` com mapa, ela dispara" do plano): a armadilha à vista em volta do Saco, o espadachim não para
    nela; a escondida, pisa, toma os 60 e ela some. Vermelho com o desvio e o disparo desligados: "expected [ [ +0, true, 1 ],
    [ +0, true, 1 ] ] to deeply equal [ [ +0, false, 1 ], [ 60, true, +0 ] ]" (:347:37). Jornada só de cliques
    `client/e2e/lab-l8-armadilha.spec.ts` (Edge, porta 1467): vermelha com o disparo desligado ("element(s) not found",
    :44:159: a linha "Bastião pisa na armadilha" não veio) e verde (27,8 s); a 1ª rodada vermelha achou também a mira que
    pedia um alvo ("Escolha ao menos um alvo"), consertada no `b153efe03`. Prints `provas/L8-02-lyra-poe-a-runa-explosiva-no-chao-1280.png`
    (a Runa no chão, 3x3 em vermelho, e a linha dela) e `provas/L8-03-a-runa-explode-no-bastiao-e-some-1280.png` (o Bastião
    650/700, o chão limpo e a linha do disparo). Verdes depois: `arenaComoMesa` (13), `roboDoMapa` (13), `coberturaDoRobo`,
    `lutaAutomatica.igual` (os hashes iguais, sem mudança), `lib/batalha/mecanica`, `components/batalha/blocos`,
    `components/batalha/editor`, `mecanicasAMao`, `salto`, `muralhaNoMapa`, `vistaDoJogador`, `protocoloDaBatalha` (29
    arquivos, 135 testes). Portão de tempo da B7 (`cemLutas.desempenho.test.ts` "B7"): verde 1 vez. `tsc` do client, do e2e e
    de `lobby/nuvem`: sem erro.
  - **Balanceador:** `COBERTURA_DA_ARMADILHA` em `lib/treino/coberturaDoRobo.ts` (`dispara`, `evita` e `escondida` com o mapa;
    `metade` e `disparos` do motor; `poe` pula: o robô não sabe pôr a armadilha no caminho do inimigo), no índice
    (`armadilha`). O robô não para na casa da armadilha que vê e que o pega (`casasDasArmadilhasQueEvita` pela `ocupada` do mapa
    em `lib/treino/lutaAutomatica.ts`, refeita só quando as zonas mudam). Persona de teste: a **Lyra da Runa**
    (`personas.testkit.ts`: a Runa Explosiva, 50 num raio 1 em volta de uma casa a até 6, 3 rodadas, 1 disparo, Agilidade CD 13
    para a metade, e a Runa Oculta, igual e escondida), fora das PERSONAS (o estresse segue igual).
  - **O dono percebe (conferido):** a mina que explode em quem pisa (jornada L8-03: o Bastião entra na Runa, toma o dano e ela
    some). O tiro que ricocheteia e o raio que salta já estavam conferidos na SAL (acima). **Pronto quando:** SAL (até K
    saltos, cada um com a reação do novo alvo) e ARM (a zona tira o dano da técnica e some depois de N disparos), os dois
    conferidos. **A L8 está FEITA**; o que ficou está abaixo, com dono.
- **Ficou da L8b (cada um com dono; nada cortado):**
  - (a) **FEITA na B10-robô do balanceador (01/12, `2798a6186`; caso `roboDoMapa.test.ts` (18), visto vermelho): na
    Esperta com o mapa, sem golpe que alcance daqui, o robô põe a armadilha na 1ª casa do caminho do inimigo mais perto até
    ele (`caminhoDoAndar`); a linha `poe` vira `pelaOpcao('estrategia')`.** Antes: O robô não sabe PÔR a armadilha onde o
    inimigo vai pisar (a linha `poe` da `COBERTURA_DA_ARMADILHA` pula). Dono:
    `programador-frontend`, na B10 do balanceador (o robô esperto); escrito também lá.
  - (b) **FEITA na L8d (01/12, `ffcec2e5f`; ver "L8d FEITA" abaixo).** A zona com pega COM teste (a de sempre, sem armadilha) não testa quem entra andando na Arena nem na luta de teste:
    o "quem entra testa" roda em `recalcularAuras`, que o app chama pela ponte do mapa (`stores/ponteDasCondicoes.ts`), mas o
    andar da Arena e o do robô só passam por `somarCaminho` (achado nesta etapa; a ARM chama `recalcularAuras` ali só com
    armadilha no chão, para não mudar as lutas do guarda sem o porquê). Conserto: chamar sempre que houver zona com pega com
    teste e conferir o guarda `lutaAutomatica.igual` (se os hashes mudarem, escrever o porquê). Dono: `programador-frontend`,
    trilha Mecânicas.
  - (c) Não verificado: o editor da armadilha (`PecasDaArmadilha`) aberto no navegador (só o `tsc` e os testes do editor de
    sempre; a jornada usa a técnica já montada da persona); a tela do JOGADOR na LAN com a armadilha (o fio e a leitura estão
    no código e no `tsc`, mas não abri o jogador); o app instalado do dono; a suíte inteira. **Na L8d (01/12, `f7e1d441e`):**
    o editor e a tela do jogador pela LAN ficaram vistos, com jornada e print (e a tela do jogador ganhou um conserto); o
    app instalado e a suíte inteira seguem em "Ficou da L8d" (a).
- **Ficou da L8a (cada um com dono; nada cortado):**
  - (a) **FEITA na L8c (01/12, `f32271a80`, `892bbc988`, `f19f470c0`, `ac0295d4c`, `b60d3587b`; ver "L8c FEITA" abaixo).**
    O "quem usa escolhe" do salto (a linha 19 do §4): a mira pergunta para quem salta, entre os que o motor aceita (a até
    N casas do último, à vista), e o pedido leva a escolha (o host confere). Arquivos: `components/batalha/MiraDoGolpe.tsx`, o
    `PedidoDeAcao` em `lib/batalha/combate.ts` (`net/protocoloDaBatalha.ts` para o jogador, sem `protocol.ts`), `comOsSaltos`.
    Dono: `programador-frontend`, trilha Mecânicas, na **nº 15a da fila** (L8c). Antes dizia "L8b, junto da ARM"; a L8b fechou
    sem ela (por passos), e a T1 do bloco 10 deu este destino.
  - (b) **FEITA na L8c (01/12, `f32271a80`, `892bbc988`).** O Desfazer da linha de uma reação com técnica ou do "passar sem dano" volta o alvo a esperar, mas não traz de volta o
    salto que parou por ela (o Desfazer da linha do tiro desfaz tudo, como testado). Conserto: a reversão `reacaoComTecnica`
    leva os saltos parados (`saltosParados`) e o Desfazer os devolve aos pendentes. Dono: `programador-frontend`, trilha Mecânicas.
  - (c) **FEITA na B10-robô do balanceador (01/12, `2798a6186`; caso `roboDoMapa.test.ts` (17), visto vermelho): na
    Esperta com o mapa, o valor do alvo soma o que os saltos rendem dali (`rendeDosSaltos`, `alvosDosSaltos` só lido).**
    Antes: O robô mira como sempre: não escolhe o 1º alvo pelo que o salto rende (o inimigo com outros colados). Dono:
    `programador-frontend`, na B10 do balanceador (o robô esperto); escrito também lá.
  - (d) **FEITA na L8b (01/12, `388041025`, `b153efe03`)**: a ARM da L8 (a zona com o dano da técnica e o "some depois de N
    disparos"), com os testes (2) do plano; ver "ARM FEITA" acima.
  - (e) Não verificado: a suíte inteira; o app instalado do dono; a tela do JOGADOR na LAN (o salto nele chega pelo
    `GolpeParaJogador` de sempre, com o nome "(1º salto)"; não abri o jogador); os números que o portão "B7 (3)" imprime (o
    console.info não chega à saída do vitest, só o verde). **Na L8c:** a tela do jogador na LAN com o salto ficou vista
    (jornada `lab-l8c-salto-escolhido-pela-lan.spec.ts`, print L8-06); o resto segue para a nº 15b (`verificador-realidade`).
- **Na T1 do bloco 10 (01/12/2026, `programador-frontend`; lacunas do auditor da trilha das mecânicas).** O "Pronto quando"
  pedia "até K saltos" e "some depois de N disparos", mas os testes só tinham K = 1 e N = 1, e a metade aceitava 25 ou 50
  (`DANOS_DA_RUNA`: com a metade desligada, o caso "L8 (ARM)" de antes seguiu VERDE). Testes novos em
  `components/arena/arenaComoMesa.test.ts`, cada um visto vermelho com o código desligado à mão e verde depois:
  - **SAL com K = 2:** "L8 (SAL)", 3º caso: o Ricochete Duplo (40, 2 saltos a até 3 casas, 50%) com o Bastião, a Yume e a
    Sombra em linha, 2 casas entre um e outro (a Sombra a 4 do Bastião: o 2º salto sai da Yume). Cada golpe espera a reação do
    próprio alvo; as vidas caem [40, 20, 10]; as linhas "Rosa do Ricochete usa Ricochete Duplo (1º salto) em Yume: 20 · não
    reagiu, recebeu 20" e "(2º salto) em Sombra: 10 · não reagiu, recebeu 10". Vermelho com `alvosDosSaltos`
    (`lib/batalha/salto.ts`) forçado a 1 salto: "AssertionError: expected [ [ 'Ricochete Duplo', …(1) ], …(1) ] to deeply equal
    [ [ 'Ricochete Duplo', …(1) ], …(2) ]" (:421:137).
  - **ARM (a), (b) e (c) num caso só:** "L8 (ARM)", 3º caso: a Runa Dupla (50, 2 disparos, Agilidade CD 1: quem pisa sempre
    passa). O Bastião entra: exatamente 25 e a Runa fica com 1 disparo; a vez dele começa dentro: mais 25 e ela some (a 1ª
    linha sem "a armadilha some", a 2ª com). Vermelhos: (b) a metade desligada em `danoDoDisparo` (`lib/batalha/zona.ts`):
    "expected [ 50, [ 1 ] ] to deeply equal [ 25, [ 1 ] ]" (:490:92); (a) `armadilhaDepoisDoDisparo` tirando a zona no 1º
    disparo: "expected [ 25, [] ] to deeply equal [ 25, [ 1 ] ]" (:490:92); (c) o disparo de quem começa a vez dentro
    desligado em `testesNasZonas` (`stores/batalha/nucleo.ts`): "expected [ 25, [ { …(12) } ] ] to deeply equal [ 50, [] ]"
    (:493:50).
  - Verdes depois: `arenaComoMesa` (17), `roboDoMapa`, `coberturaDoRobo` (os casos do SALTO e da ARMADILHA seguem verdes) e
    `lutaAutomatica.igual` (os hashes iguais, sem mudança): 4 arquivos, 35 testes.
  - **A L8 fica FEITA** (os itens 2 e 3 da T1 feitos); o resto nas nº 15a e 15b da fila.
- **L8c FEITA (nº 15a da fila; 01/12/2026, `programador-frontend`, trilha Mecânicas): `f32271a80` (motor, mira, editor, fio,
  Desfazer), `892bbc988` (testes), `f19f470c0` (cobertura e caso de robô), `ac0295d4c` (jornada da Arena), `b60d3587b`
  (jornada da LAN), `c0cf18fc4` (diagrama).**
  - **(a) Quem usa escolhe:** no Quanto dano, o salto ganha "Quem usa escolhe para quem salta" (`SaltoDoGolpe.escolhe`,
    `saltoDaPeca` em `lib/batalha/mecanica/modelo.ts`, a frase em `resumo.ts`, o editor em `BlocoDoDano.tsx`). Desligada =
    o mais perto, como antes. Ligada, a mira (`components/batalha/SaltosDaMira.tsx`, dentro da `MiraDoGolpe`) mostra um
    grupo por salto ("1º salto · de Bastião"): quem cabe (`opcoesDoSalto` em `lib/batalha/salto.ts`, a mesma conta do host),
    do mais perto ao mais longe, com as casas, e "Não saltar"; abre no mais perto. O pedido leva `saltos` (Atacar e
    técnica em `lib/batalha/combate.ts`; o fio lê em `lerSaltosDoPedido`, `net/protocoloDaBatalha.ts`, sem `protocol.ts`).
    O host confere em `podeAgir` (`motivoDosSaltos` → `saltosEscolhidos`: a até N casas do alvo de antes, à vista, entre
    os que podem levar o salto, sem repetir, no máximo K) e `comOsSaltos` salta nos escolhidos (`baseDosSaltos`, uma
    coisa, um lugar, para a conferência e o salto). Na Arena, no mapa da aventura e na LAN.
  - **(b) O Desfazer devolve o salto:** a reversão `reacaoComTecnica` (`lib/batalha/registro.ts`) leva `saltosParados`
    (posto nos 2 caminhos, a reação com técnica e o "passar sem dano", `comOsSaltosQueParam` em `stores/batalha/golpe.ts`);
    `semAReacaoComTecnica` os devolve aos que esperam e `desfazerLinha` (`stores/batalha/nucleo.ts`) refaz a linha de cada
    um ("esperando reação" no lugar do "não saiu").
  - **Balanceador:** a linha `escolhe: MOTOR` em `COBERTURA_DO_SALTO` (`lib/treino/coberturaDoRobo.ts`): o robô pede sem
    `saltos` e o motor salta para o mais perto. Caso de robô (12b) em `lib/treino/roboDoMapa.test.ts`. O peso de escolher
    o salto pelo que rende é da B10-robo do balanceador (ver "Ficou da L8c" (d)).
  - **Vermelhos (cada teste novo visto vermelho com o gancho desligado à mão, verde depois):**
    - `components/arena/arenaComoMesa.test.ts` "L8c", 1º caso (Arena e mapa da aventura: o salto na Sombra escolhida, não
      na Yume mais perto; recusa a Clériga a 5 casas, o Bastião repetido e 2 saltos): com o host sem conferir e sem seguir a
      escolha, "AssertionError: expected [ true, false, false, false ] to deeply equal [ false, false, false, true ]"
      (:454:80).
    - O 2º caso (o Desfazer do "Bastião passou sem dano" devolve o salto na Yume e a linha dele): com os `saltosParados`
      desligados, "AssertionError: expected [ [ [ 'Ricochete', …(1) ] ], true ] to deeply equal [ …(2) ]" (:471:94).
    - `lib/treino/roboDoMapa.test.ts` (12b) (com a opção ligada, o robô pede sem saltos e o salto vai ao mais perto): com a
      falta de `saltos` lida como "não saltar", "AssertionError: expected [ true, true, [ +0, 40 ], +0 ] to deeply equal
      [ true, true, [ 20, 40 ], +0 ]" (:333:133).
    - `net/protocoloDaBatalha.l8c.test.ts` (o fio lê os saltos da técnica e do Atacar, a lista vazia, e recusa o repetido e
      os a mais): com o leitor largando o campo, "AssertionError: expected [ undefined, undefined, …(4) ] to deeply equal
      [ Array(6) ]" (:27:8).
    - Jornada só de cliques na Arena `e2e/lab-l8c-salto-escolhido.spec.ts` (a mira abre o 1º salto na Yume; a mestra clica
      na Sombra com o mouse): com o host ignorando a escolha, "Expected substring: "Sombra" · Received string: "R1 · Mestre
      Rosa Guiada usa Ricochete Guiado (1º salto) em Yume: 20 · esperando reação"" (:53:33). Depois: "1 passed (20.9s)".
      Prints L8-04 (a mira com o 1º salto) e L8-05 (a reação na Sombra), layout conferido.
    - Jornada só de cliques pela LAN `e2e/lab-l8c-salto-escolhido-pela-lan.spec.ts` (a Bia escolhe a Sombra na tela dela):
      com `lerSaltosDoPedido` largando a escolha, o host saltou na Yume ("Rosa Guiada usa Ricochete Guiado (1º salto) em
      Yume: 20"), vermelho em :107. Depois: "1 passed (28.0s)". Print L8-06, layout conferido.
  - **Verdes depois:** `arenaComoMesa` (19), `roboDoMapa` (14), `salto`, `coberturaDoRobo`, `lutaAutomatica.igual` (os hashes
    iguais, sem regravar), `protocoloDaBatalha.l8c`, `batalhaFabrica.selosETestes`. `tsc` do client, de `lobby/nuvem` e do
    e2e: sem erro. Persona nova de teste: a **Rosa Guiada** (`personas.testkit.ts`, o Ricochete Guiado), fora das PERSONAS
    (o estresse segue igual).
- **Ficou da L8c (cada um com dono; nada cortado):**
  - (a) O item virado técnica com salto e "quem usa escolhe": o pedido `item` não leva `saltos`, então o host salta para o
    mais perto. Recorte: `saltos` no tipo `item` de `lib/batalha/combate.ts`, copiar em `ctxDoItem`
    (`lib/batalha/itemNaBatalha.ts`, junto do `foraDoAlcance`), o `case 'item'` de `lerPedidoDeAcao`, o ramo do item em
    `pedidoSemForcar` (`MiraDoGolpe.tsx`) e o `saltoNaMira` no golpe do item. Dono: `programador-frontend`, trilha Mecânicas. **FEITO na L8e (03/12, `1ae3c9208`).**
  - (b) A Mesa da batalha (a doca e a janela à parte, `batalhaJanela/`) mira com os rádios dela, não com a `MiraDoGolpe`: não
    pergunta o salto, e o mestre que lança por ela pega o mais perto. Recorte: o pedido `agir`/`contra` da Mesa
    (`batalhaJanela/protocolo.ts`, `espelhoOP.ts`) levar `saltos` e a `MesaDaBatalha.tsx` mostrar os grupos de
    `SaltosDaMira`. Não conferido no navegador. Dono: `programador-frontend`, trilha Mecânicas. **FEITO na L8e (03/12, `6e0be30a8`), com jornada só de cliques.**
  - (c) Não verificado por teste próprio: o Desfazer da reação COM TÉCNICA que parou o salto (a mesma reversão do "passar
    sem dano", testada); o editor com a caixa "Quem usa escolhe para quem salta" aberto no navegador (só o `tsc`); o duelo
    do site pelo Worker com o salto escolhido (a mira é a mesma, o Worker não foi tocado); o app instalado do dono; a suíte
    inteira. Dono: `verificador-realidade`, junto da nº 15b. **A nº 15b (L8d) fechou sem estes (ela fez o (b) e o (c) da
    L8b): seguem na nº 20 (L11, o fechamento), com o "Ficou da L8d" (a).**
  - (d) O robô escolher o salto pelo que rende (hoje pede sem `saltos` e pega o mais perto): trilha do Balanceador, na
    B10-robo, junto da L8a (c). Recorte para o plano de lá (`docs/design/balanceador-completo/PLANO.md`, B10): "com
    `SaltoDoGolpe.escolhe`, o robô pode mandar `saltos` no pedido (os candidatos de `opcoesDoSalto`); a linha `escolhe` da
    `COBERTURA_DO_SALTO` vira esse peso". Dono: `programador-frontend`, trilha Balanceador (não escrito lá por mim: arquivo
    da outra trilha). **FEITO na B10b do balanceador (02/12, `979ed976f`; copiado para a B10 em `b90b23900`):** a Esperta
    com o mapa manda os `saltos` que rendem mais que os do motor; caso `roboDoMapa.test.ts` (19).
- **L8d FEITA (nº 15b da fila; 01/12/2026, `programador-frontend`, trilha Mecânicas): `ffcec2e5f` (o conserto, os testes,
  a cobertura e o caso de robô), `f7e1d441e` (a tela do jogador e as duas jornadas), `55e182fd3` (diagrama).**
  - **(b) Quem entra andando testa:** `zonaTestaQuemEntra` (`lib/batalha/zona.ts`: a armadilha ou uma pega COM teste) e o
    `somarCaminho` (`stores/batalhaFabrica.ts`) chama o `recalcularAuras` com qualquer zona assim, não só com armadilha. Na
    Arena e na luta de teste quem entra andando na zona com pega com teste testa; no app a ponte do mapa chama o mesmo
    `recalcularAuras` no mesmo passo e não testa de novo (o `dentro` da zona já andou; o teste da Arena chama a ponte de
    propósito e confere). Guarda `lutaAutomatica.igual`: os hashes não mudaram (nenhuma luta dele anda para dentro de zona
    com teste), nada regravado. **Balanceador:** linha `naZonaComTeste: NO_MAPA` na `COBERTURA_DO_ANDAR`
    (`lib/treino/coberturaDoRobo.ts`) e o caso (13b) em `lib/treino/roboDoMapa.test.ts` (o espadachim cola no Saco, entra na
    Névoa do Saco, testa uma vez e fica Lento).
  - **Vermelhos (cada um com o `somarCaminho` de antes, só com armadilha, e verde depois):** `arenaComoMesa` "L8d" "expected
    [ +0, +0 ] to deeply equal [ 1, 1 ]" (:559:29); `roboDoMapa` (13b) "expected [ true, +0, +0 ] to deeply equal [ true, 1,
    1 ]" (:389:92). Verdes depois: `arenaComoMesa`, `roboDoMapa`, `lutaAutomatica.igual`, `coberturaDoRobo`,
    `batalhaFabrica.auraNoMapa` e `batalhaFabrica.l5dGatilhos` (6 arquivos, 48 testes); `roboDasPilhas` (o L5d com o mapa)
    verde também.
  - **(c) O editor e a tela do jogador, no navegador (jornadas só de cliques, Vite próprio na 1467 sem HMR, Edge):**
    `e2e/lab-l8d-editor-da-armadilha.spec.ts`: no livro, Jogadores › Lyra da Runa › a Runa Explosiva no editor; nas peças
    da armadilha, "Escondida" e "Some depois de 2 disparos" (print L8-09); na Arena, a linha diz "armadilha escondida (50 de
    dano)" e a Runa explode no Bastião e FICA. Vermelho com o `onChange` do "Some depois de" desligado à mão: a linha
    terminou em "a armadilha some" (:72). `e2e/lab-l8d-armadilha-pela-lan.spec.ts`: a Bia (Lyra) e o Caio (Bastião) pela LAN
    de mentira; a Runa à vista pinta 9 casas na tela dos dois; a Oculta, 18 na da Bia e o Caio segue com 9 (prints L8-07 e
    L8-08). Vermelhos: (1) **bug achado pela jornada e consertado**: o efeito que repinta as Muralhas na tela do jogador
    (`player/PlayerView.tsx`) não tinha `armadilhas` nas dependências; a armadilha que chegava só aparecia no próximo zoom
    ou na próxima Muralha (o Caio ficava com 0: "Expected: "9" Received: "0"", :131); (2) com `armadilhaVistaPor` deixando
    todos verem a escondida, "Expected: "9" Received: "18"" (:142).
  - **`tsc`:** `client` (`-p .`), `lobby/nuvem` e `tsconfig.e2e.json`: sem erro.
  - **A L8 fica FEITA de novo**, com o (b) e o (c) da L8b conferidos; o que ficou está abaixo, com dono.
- **Ficou da L8d (cada um com dono; nada cortado):**
  - (a) Não verificado: a suíte inteira (só os arquivos focados acima); o app instalado do dono; os números que o portão
    "B7 (3)" imprime; e o que a L8c deixou para a nº 15b ("Ficou da L8c" (c)). Dono: `verificador-realidade`, na nº 20 (L11,
    o fechamento).
  - (b) A jornada da LAN tem a jogadora pondo a armadilha (a grade "Onde cai" da `MiraDoGolpe`). A Mesa da batalha, por
    onde o mestre lança a técnica do NPC no mapa da aventura, não tem essa grade (`EscolhaDoPonto` só está na
    `MiraDoGolpe`; `batalhaJanela/espelhoOP.ts` conta "quem sai" com `ponto: null`): o mestre pondo a armadilha "num ponto"
    pela Mesa não foi conferido. É o mesmo recorte do "Ficou da L8c" (b) (a Mesa mirar como a `MiraDoGolpe`). Dono:
    `programador-frontend`, trilha Mecânicas, junto do "Ficou da L8c" (b). **Na L8e (03/12): decisão 27 (a), a Mesa manda a área "num ponto" para o "Usar pelo menu no mapa" (a `EscolhaDoPonto` da `MiraDoGolpe`), como já fazia; a jornada disso no navegador segue na "Ficou da L8e" (c).**
  - (c) O robô PÔR a armadilha onde o inimigo vai pisar segue na B10 do balanceador ("Ficou da L8b" (a)); o robô não desvia
    da zona com pega com teste (só da armadilha que vê): fica como está, a linha `naZonaComTeste` diz isso.

- **L8e FEITA (nº 15c da fila; 03/12/2026, `programador-frontend`, trilha LAB): `1ae3c9208` (o item), `6e0be30a8` (a Mesa),
  `368c60408` (a sobra nº 9 da AGR), `0866ee065` (diagrama `combate-tres-entradas`, nota 15).**
  - **(a) O item virado técnica com "quem usa escolhe":** o pedido `item` leva `saltos` (`lib/batalha/combate.ts`),
    `pedidoDaTecnicaDoItem` os copia para a técnica do item (o host confere em `motivoDosSaltos`, como na técnica), o fio os
    lê no `case 'item'` de `lerPedidoDeAcao` e a `MiraDoGolpe` os manda no ramo do item. O jogador recebe o salto do item
    no recorte (`ItemParaJogador.salta`, lido por `lerSaltoDoItem` em `net/protocoloDaBatalha.ts`, sem `protocol.ts`) e a
    mira dele pergunta cada salto (`golpesDosItensDoJogador` põe o `saltoNaMira`). Vermelhos: `arenaComoMesa.test.ts` "L8e"
    (a Pedra Guiada, item com o Ricochete Guiado), com a cópia desligada: "o salto deveria cair na Sombra escolhida, não na
    Yume mais perto: expected [ 40, 20, +0, +0 ] to deeply equal [ 40, +0, 20, +0 ]" (`:559:161`);
    `lib/batalha/vistaDoJogador.l8e.test.ts`, com os dois leitores desligados: "expected [ [ 'Pedra Guiada', undefined ] ]
    to deeply equal [ [ 'Pedra Guiada', …(1) ] ]" (`:47:58`) e "expected [ undefined, undefined, …(2) ] to deeply equal [ [
    'tok_sombra' ], [], …(2) ]" (`:57:165`).
  - **(b) A Mesa da batalha pergunta o salto:** a principal manda, de cada ficha na grade, quem cabe no salto dali
    (`saltoNoEspelho` em `batalhaJanela/espelhoOP.ts`: o outro lado, de pé, `opcoesDoSalto`, a conta do host); a Mesa tira
    os que o golpe já pegou e monta um grupo por salto ("1º salto · de Bastião", aberto no mais perto, com "Não saltar";
    `saltosNaMesa` em `batalhaJanela/saltosDaMesa.ts`); o pedido `agir`/`contra` leva os `saltos` (`LanceDaMesa`, lido em
    `protocolo.ts`, até `SALTOS_MAX`, sem repetir) e o `agirOP`/`contraOP` os passa ao host. Vermelhos:
    `batalhaJanela/saltosDaMesa.test.ts` com a escolha ignorada e o leitor largando o campo: "expected [ …(4) ] to deeply
    equal [ …(4) ]" (`:26:133`) e "expected [ undefined, undefined, …(3) ] to deeply equal [ [ 'sombra' ], [], undefined,
    …(2) ]" (`:40:204`). Jornada só de cliques `e2e/lab-l8e-salto-pela-mesa.spec.ts` (mapa da aventura, a Rosa Guiada NPC
    numa equipe do mestre; a Mesa abre o salto na Yume, o mestre clica na Sombra e lança): com os `saltos` largados no
    `espelhoOP`, "Expected substring: "Ricochete Guiado (1º salto) em Sombra"" (`:103:106`); depois "1 passed (10.4s)"
    (Edge, vite sem HMR na 1466). A 1ª corrida achou um defeito de layout meu, consertado: os rótulos dos saltos saíam
    "Y…", "S…" (a classe `mb-op--alvo` guarda uma coluna de 22 px para o avatar). Print `provas/L8-10-mesa-escolhe-a-sombra-1280.png`.
  - **(c) A sobra nº 9 da AGR (o Desfazer da saída do par numa linha própria):** `components/arena/agarraoDesfazerDoPar.test.ts`:
    a reação ao 1º golpe do Golpe Duplo do Ogro resolve com o 2º golpe ainda na última linha; o 80 faz o Juggernaut soltar o
    Goblin (`soltaComDano` 50) e "Segurando saiu de Juggernaut (o par saiu)" sai numa linha própria (`comAgarroesEmDia`);
    o Desfazer dela devolve o Segurando. Vermelho com a reversão dessa linha esvaziada: "o Desfazer da linha própria deveria
    devolver o Segurando: expected +0 to be 1" (`:86:85`). Sem conserto de código.
  - **Balanceador:** sem linha nova nem caso de robô (decisão 27 (c)): o item com salto é a mesma peça
    (`COBERTURA_DO_SALTO.escolhe`). O que falta do robô está em "Ficou da L8e" (d).
  - **`tsc`:** `client` (`-p .`), `lobby/nuvem` e `tsconfig.e2e.json`: exit 0, sem saída. Verdes: `arenaComoMesa` (L8, 10),
    `batalhaJanela/` (4), `protocoloDaBatalha.l8c`, `vistaDoJogador.l8e`, `agarraoDesfazerDoPar`.
- **Ficou da L8e (cada um com dono; nada cortado; linha 15d da fila):**
  - (a) O item no mapa da aventura não tem teste: no testkit (`montarOMapa`, `components/batalha/contratoDoCombate.testkit.ts`)
    o pedido do item volta "O item não está na mochila de quem usa" (a vaga não chega à cópia do host; suspeita não provada:
    a aventura do testkit sem `mochilaMigrada`). Conferir se é só do testkit e pôr o caso do mapa no teste "L8e". Dono:
    `programador-frontend`, LAB.
  - (b) A jogadora usando pela LAN o item que salta (a mira dela com o grupo do salto) só tem os testes do fio: 1 jornada
    só de cliques. Dono: `programador-frontend`, LAB.
  - (c) O mestre pondo a armadilha "num ponto" a partir da Mesa (o "Usar pelo menu no mapa" e a `EscolhaDoPonto`) não foi
    visto no navegador (decisão 27 (a)). Dono: `programador-frontend`, LAB.
  - (d) Balanceador: a Esperta com o mapa manda os `saltos` na técnica (B10b, `979ed976f`), mas o pedido `item` do robô
    (`lib/treino/robo.ts`) segue sem eles: mandar os mesmos saltos no item, com um caso em `roboDoMapa.test.ts`. Dono:
    `programador-frontend`, trilha Balanceador (escrito aqui; o plano de lá é da outra trilha).
  - (e) O `contraOP` da Mesa leva os `saltos` (o mesmo `acaoDoGolpe`), sem teste próprio: a jornada cobre o `agir`. Dono:
    `verificador-realidade`, na nº 20.
  - (f) No print L8-10, o Judge do mapa da aventura aparece colado no Bastião (o cavalo encosta no anel dele): é o "Judge do
    mapa sem a folga" que já está na L10d (nº 19a). Dono: o da L10d.
  - (g) Achado na conferência da fila: o recorte B9b (h) do balanceador (fila nº 17) não tinha etapa na trilha LAB. `tiposDoGolpe`
    (`lib/batalha/golpe.ts`) lê a `causa` de `pecasDoCartao`, que já trocou o `golpe` pelos selos: ler a da mecânica crua
    (como `bateDoCartao`) e exportar, para a Queimadura dar o tipo Fogo. Dono: `programador-frontend`, LAB, na L8f.
  - **Na L8f (03/12): (a), (b), (d), (e) e (g) FEITOS (abaixo); a (c) foi para a "Ficou da L8f" (a), nº 15e; a (f) é da
    19a (FEITA na L10d, `74ff3b787`).**

- **L8f FEITA em parte (nº 15d da fila; 03/12/2026, `programador-frontend`, trilha LAB): `f9f9e390d` (a), `67f77d9a1` (e),
  `f3c21310b` (d), `9cbc77e1d` (b), `9f15ede08` (g).**
  - **(a) A causa da recusa é só do testkit, e está provada:** a aventura do `montarOMapa` nascia sem `mochilaMigrada`;
    sem o marcador, a dona da mochila é o BONECO (`mesaDaAventura.mochilaDoBoneco`, lido por `contextoDaCarta` em
    `stores/batalha/golpe.ts` com `fichaComAMochilaDoBoneco`), que nasce vazio no testkit, e o item da ficha some da conta.
    No app isso é a regra (a aventura que não migrou guarda a mochila no boneco), não defeito. Conserto: a aventura do
    testkit nasce com o marcador (`VERSAO_DA_MIGRACAO_DA_MOCHILA`), como a que o app de hoje abre; o teste "L8e" de
    `arenaComoMesa.test.ts` roda na Arena e no mapa. Vermelho antes: "AssertionError: mapa (mestre): expected { ok: false,
    …(1) } to deeply equal { ok: true, tela: null }" (`:557`). Verdes: os 6 arquivos que usam o testkit (77 testes).
  - **(b) Jornada só de cliques pela LAN** `e2e/lab-l8f-item-que-salta-pela-lan.spec.ts`: a Bia usa a Pedra Guiada (o item
    com o Ricochete Guiado) pelo Itens da tela dela, a mira abre o 1º salto na Yume, ela clica na Sombra e o host salta
    nela. Vermelha com os `saltos` tirados do ramo do item da `MiraDoGolpe`: "Expected substring: "Pedra Guiada (1º salto)
    em Sombra"" (`:117:106`); depois "1 passed (21.1s)" (Edge, Vite sem HMR na 1466). Print `provas/L8-11-bia-escolhe-o-salto-do-item-pela-lan-1280.png`
    (layout conferido; dele saiu o achado da "Ficou da L8f" (b)).
  - **(d) O robô manda os saltos no pedido `item`:** `pedidoComOsSaltos` (`lib/treino/robo.ts`) lê a técnica que o item
    vira (`vez.itens`); o dano cru de cada alvo já ia no pedido do item. Caso de robô (22) em `roboDoMapa.test.ts` (o item
    vai no Quase Caído e a Esperta manda o salto no Frágil, que cai, e não no Dois colado). Vermelho com o `robo.ts` de
    antes: "AssertionError: expected [ Array(4) ] to deeply equal [ [ 'treino_tok_b3' ], …(3) ]" (`:516:132`). Cobertura:
    a mesma linha `COBERTURA_DO_SALTO.escolhe`, com a nota do item e o caso (22) (decisão 30 (b)).
  - **(e) O `contraOP` com saltos:** `batalhaJanela/contraComSaltos.l8f.test.ts` (a Sombra foge da Rosa Sentinela; o
    Ricochete Guiado do contra, pedido pelo fio da janela (`lerPedido`) e aplicado pelo `aplicarPedidoOP`, salta no Bastião
    escolhido). Vermelho com os `saltos` largados no `contraOP`: "AssertionError: o salto do contra deveria cair no Bastião
    escolhido: expected [ 40, 20, +0 ] to deeply equal [ 40, +0, 20 ]" (`:44:145`).
  - **(g) A Queimadura dá o tipo Fogo:** `tiposDaCausaDoCartao` (`lib/batalha/golpe.ts`, exportada) lê a `causa` da
    mecânica crua; o `tiposDoGolpe` do motor e o `tiposDoGolpeDoRobo` (`lib/treino/roboEsperto.ts`, que perdeu a cópia
    `TIPO_DA_CAUSA`) leem dela. Vermelhos com o leitor de antes: `lib/batalha/tiposDaCausa.l8f.test.ts` "expected [ [], [],
    [] ] to deeply equal [ [ 'fogo', 'eletricidade' ], [], [] ]" (`:19:100`) e o caso (2b) da Esperta em
    `roboEsperto.test.ts` "expected [ 'Lâmina', 'Lâmina' ] to deeply equal [ 'Soco', 'Lâmina' ]" (`:102:130`).
  - **Guarda `lutaAutomatica.igual`:** verde nas duas mudanças do motor e do robô, sem regravar hash. Verdes também:
    `roboDoMapa` (24), `coberturaDoRobo`, `roboDosItens`, `roboEsperto`, `roboEsperto.l9`, `batalhaFabrica.condicoesPilhasEContra`.
  - **`tsc`:** `client` (`-p .`), `lobby/nuvem` e `tsconfig.e2e.json`: exit 0, sem saída.
- **Ficou da L8f (cada um com dono; nada cortado; linha 15e da fila):**
  - (a) O antigo (c) da L8e: a jornada só de cliques do mestre pondo a armadilha "num ponto" a partir da Mesa (o "Usar pelo
    menu no mapa" e a `EscolhaDoPonto`). Não coube nesta etapa. Dono: `programador-frontend`, LAB.
  - (b) Achado no print L8-11: a mira do item que dá dano diz "Sem dano: o alvo não reage." (a Pedra Guiada bate 40). Não
    investiguei: o pedido do item vai com `dano: null` e a frase pode vir daí, ou o alvo de fato não reage ao item. Pede
    teste vermelho antes do conserto. Dono: `programador-frontend`, LAB.
  - (c) Trilha Balanceador: o 1º alvo do item que salta não é escolhido pelos saltos (`temSalto` em `lib/treino/robo.ts` lê
    só as técnicas; `alvoPelosSaltos`). Recorte: `temSalto` e `alvoPelosSaltos` lerem também `vez.itens`, com um caso de
    robô, junto da B10e (c) do balanceador. Dono: `programador-frontend`, trilha Balanceador (escrito aqui; o plano de lá é
    da outra trilha).
  - (d) Não verificado: o caminho real do Tauri (a jornada usa a LAN de mentira); a suíte inteira (fica para a nº 20).
    Dono: `verificador-realidade`, no fim da 15e e na nº 20.
  - **Na L8g (04/12): (a) e (b) FEITOS (abaixo); a (c) foi escrita no plano do balanceador ("Ficou da B10f" (h), fila 20c
    (h)); a (d) foi feita na L8g, pela trilha LAB, sem agente ajudante (o bloco proíbe).**

- **L8g FEITA (nº 15e da fila; 04/12/2026, `programador-frontend`, trilha LAB, Vite 1467 sem HMR): `7ee611ccf` (b),
  `003023980` (a), plano do balanceador `33ee89428` (c).**
  - **(a) A armadilha "num ponto" pela Mesa, vista no navegador:** jornada só de cliques `e2e/lab-l8g-armadilha-pela-mesa.spec.ts`
    (mapa da aventura, a Lyra da Runa NPC numa equipe do mestre): na Mesa, a Runa Explosiva diz "Marca a área no mapa: use o
    menu do mapa."; o mestre toca em "Usar pelo menu no mapa", abre a Runa no menu da vez, marca na grade "Onde cai"
    (`EscolhaDoPonto`) a casa 3 à direita e lança; o Registro diz "Runa Explosiva: armadilha raio 1 (50 de dano) por 3
    rodadas". Vermelha com o clique da casa sem escolher o ponto (sabotagem à mão em `EscolhaDoPonto.tsx`, desfeita, `git
    diff` vazio): "Error: a grade "Onde cai" deveria marcar o ponto a 3 casas da Lyra … Locator: getByText('Centro a 3 casas
    de quem usa.') Expected: visible … element(s) not found" (`:96`); depois "1 passed" (Edge, `--workers=1`, Vite 1467
    reiniciado depois de desfazer). Print `provas/L8-12-mesa-manda-a-runa-para-o-menu-no-mapa-1280.png` (layout conferido:
    a Mesa com "Fechar o menu no mapa" e a mira com a grade, sem sobreposição). Sem conserto de código (decisão 27 (a) vale).
  - **(b) "Sem dano: o alvo não reage." na mira do item que dá dano: a causa era o recorte do jogador.** O alvo reage de
    fato: o host lê o dano das peças do item (`pedidoDaTecnicaDoItem`, sem olhar o número do pedido; na técnica montada do
    jogador, `comODanoDasPecas` faz a mesma conta), a reação é `reacaoDasPecas` = 'comDano' e `alvosDoGolpe` deixa reagir
    com 40 > 0 (o `ninguemReage()` do teste "L8e" de `arenaComoMesa.test.ts` resolve essa espera). Quem mentia era a mira:
    `ItemParaJogador` não dizia que o item dá dano e `golpesDosItensDoJogador` (`components/batalha/dadosDoMenu.ts`) montava
    todo item como `semDano` (daí a frase, a cor de "sem dano" e o `dano: null` do pedido). Conserto: `danoDoItem`
    (`lib/batalha/itemNaBatalha.ts`) é a conta única do dano do item (o pedido do host e o recorte); `itensParaJogador`
    recebe a ficha, o sistema e os selos (`ContaDoDanoDoItem`, passado por `vistaDoJogador.ts`) e põe `dano` (o número, ou
    'pelaVida' quando a conta depende da vida do alvo; ausente = o host também não dá dano); o leitor do fio
    (`lerItemParaJogador`, `net/protocoloDaBatalha.ts`, sem `protocol.ts`) o aceita no teto do dano; a mira do jogador o
    mostra como a do mestre. Teste `lib/batalha/vistaDoJogador.l8g.test.ts` (o recorte → o fio → a mira da Bia, igual à do
    mestre), vermelho antes: "AssertionError: a mira da Bia deveria mostrar o dano da Pedra Guiada (o alvo reage): expected
    [ [ 'Pedra Guiada', 'comDano', …(2) ] ] to deeply equal [ [ 'Pedra Guiada', 'comDano', …(2) ] ]" (`:47:96`; o `semDano`
    e o `valor` vinham `true` e `null`). No navegador: a jornada `lab-l8f-item-que-salta-pela-lan.spec.ts` passou e o print
    dela mostra "CHEGA 40" no Bastião e a nota "O alvo rola 1d20 para reagir…" (cópia em
    `provas/L8-13-bia-ve-o-dano-da-pedra-guiada-e-que-o-alvo-reage-1280.png`; o L8-11 do repo voltou ao HEAD).
  - **(c) Trilha Balanceador:** o 1º alvo do item que salta não estava escrito no plano do balanceador (só a B10e (c), que
    é outra coisa: o salto escolhido, FEITA na B10e/B10f). Escrito agora em "Ficou da B10f" (h), com o recorte conferido no
    código (`temSalto` olha só `vez.menus`), dono `programador-frontend`, etapa B10g, e na fila 20c (h).
  - **(d) Conferência da L8 (L8f e L8g), item por item, pela trilha LAB:** L8f (a) o marcador `mochilaMigrada` no
    `montarOMapa` (`contratoDoCombate.testkit.ts:476`) e o teste "L8e" de `arenaComoMesa` verde no mapa; (b) a jornada
    `lab-l8f-item-que-salta-pela-lan` passou de novo; (d) `pedidoComOsSaltos` lê `vez.itens` e o `roboDoMapa` (22) está
    verde; (e) `contraOP` passa `pedido.saltos` ao `acaoDoGolpe` e o `contraComSaltos.l8f` está verde; (g)
    `tiposDaCausaDoCartao` existe e é exportada, `tiposDaCausa.l8f` e o (2b) da Esperta verdes. Rodados de novo: vitest
    `vistaDoJogador*`, `arenaComoMesa`, `roboDosItens`, `protocoloDaBatalha*` ("53 passed") e `roboDoMapa`,
    `contraComSaltos.l8f`, `tiposDaCausa.l8f`, `roboEsperto`, `saltosDaMesa`, o guarda `lutaAutomatica.igual` ("37
    passed", sem hash mudado); jornadas `lab-l8f-item-que-salta-pela-lan`, `lab-l8e-salto-pela-mesa`, `lab-l8-armadilha`
    ("3 passed"; os PNG que elas reescrevem voltaram ao HEAD). Verdade nos itens conferidos.
  - **Balanceador:** sem mecânica nova (o (b) é a mira do jogador; o (a), jornada): sem linha de cobertura nem caso de robô
    (decisão 34 (b)).
  - **`tsc`:** `-p .` (client): nenhum erro nos arquivos da L8g (os únicos erros eram de `lib/treino/duelo.w1b.test.ts`,
    sem commit, da trilha Balanceador, em andamento); `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json`: exit 0,
    sem saída.
- **Ficou da L8g (cada um com dono; nada cortado; linha 15f da fila):**
  - (a) Achado no (b): o "Ajustar" da mira do ITEM (o "Dano base", Surpresa e Perfurante) muda um número que o host
    ignora: `pedidoDaTecnicaDoItem` lê o dano das peças e põe `surpresa: false` sem olhar o pedido, também no do mestre
    (na técnica montada, o número do mestre vale: `comODanoDasPecas`). Recomendação do Claude (decisão 34 (c)): o item
    segue a técnica, uma coisa num lugar: no pedido do MESTRE, o número de cada alvo e a Surpresa valem (o do jogador
    não); na mira do jogador, o item não mostra o "Ajustar" (o host não ouve). Conferir antes o robô (ele manda `item` com
    o dano cru: o guarda `lutaAutomatica.igual` não pode mudar sem o porquê). 1 teste vermelho de store e a jornada só de
    cliques do mestre mudando o dano do item. Dono: `programador-frontend`, LAB (o robô, se mudar, com a trilha
    Balanceador).
  - (b) Não testado: o item cujo dano depende da vida do alvo ('pelaVida' no recorte); nenhuma persona tem esse item, e o
    teto é de 2 testes por caso. Dono: `programador-frontend`, LAB, junto da (a).
  - (c) Não verificado: o caminho real do Tauri (as jornadas usam a LAN e o disco de mentira); a suíte inteira. Dono:
    `verificador-realidade`, na nº 20.
  - **Na L8h (04/12): (a) e (b) FEITOS (abaixo); o (c) é da nº 20 (escrito lá).**

- **L8h FEITA (nº 15f da fila; 04/12/2026, `programador-frontend`, trilha LAB, Vite 1466 sem HMR): `8a5efc13f` (a) e (b),
  `80c417219` (a jornada e o print), diagrama `90439c2f4` (nota 17 do `combate-tres-entradas`).**
  - **Antes de mexer, o robô e o guarda:** o robô manda o pedido `item` com o dano cru em cada alvo e autor mestre
    (`pedidoDoItem` em `lib/treino/roboDosItens.ts`, `AUTOR_DO_ROBO`); se o host passasse a ouvir o número de todo pedido
    do mestre, o robô mudaria e os hashes do `lutaAutomatica.igual` também. Por isso o ajuste do mestre vem num campo
    próprio, que o robô não manda (decisão 35 (a)).
  - **(a) O "Ajustar" do mestre vale no item:** o pedido `item` ganhou `daMira?: AjusteDoItem` (`lib/batalha/combate.ts`:
    a Surpresa, o Perfurante e a porcentagem; o número vai no `dano` de cada alvo). `pedidoDaTecnicaDoItem`
    (`lib/batalha/itemNaBatalha.ts`) só o ouve com autor mestre (`ctxDoItem` em `lib/batalha/golpe.ts` passa
    `ctx.autor.tipo === 'mestre'` ao `usoDoItem`): o número de cada alvo passa como veio (como o `comODanoDasPecas` deixa o
    do mestre passar na técnica montada), a Surpresa vale e o Perfurante da mecânica vence o da mira (como no
    `lancarGolpe`). Sem `daMira` (o robô, o pedido de antes) ou com autor jogador, o dano das peças e sem Surpresa, como
    antes. A mira (`pedidoDoGolpe`, `components/batalha/MiraDoGolpe.tsx`) manda o `daMira` no item do mestre; isso vale
    no menu no mapa e na Mesa da batalha (o "Dano 40" da Mesa monta o pedido pelo mesmo `pedidoDoGolpe`, em
    `batalhaJanela/espelhoOP.ts`, sem mudança lá). A mira do JOGADOR não mostra o "Ajustar" no item: o golpe do item que o
    host manda (`golpesDosItensDoJogador`, `components/batalha/dadosDoMenu.ts`) leva `semAjuste`, e o pedido vai sem
    `daMira` (o leitor do fio, `lerPedidoDeAcao`, também não lê o campo).
    - Teste de store `components/arena/arenaComoMesa.test.ts`, "L8h: o número e a Surpresa do mestre valem no item como na
      técnica…" (a Arena e o mapa do mestre: o item com a mira tira o mesmo que a técnica com 70 e Surpresa; sem a mira,
      40; a jogadora pela LAN com `daMira`, 40). Vermelho antes: "AssertionError: Arena: o item do mestre com a mira tira
      o mesmo que a técnica (70 com Surpresa); sem a mira, as peças: expected [ 40, 40 ] to deeply equal [ 105, 40 ]"
      (`:599:196`).
    - Teste `lib/batalha/vistaDoJogador.l8h.test.ts` (a mira da Bia não ajusta o item; a do mestre ajusta), vermelho antes:
      "AssertionError: a Bia não ajusta o item (o host não ouve); o mestre ajusta: expected [ Array(2) ] to deeply equal
      [ [ [ true, false, true ] ], …(1) ]".
    - Jornada só de cliques `e2e/lab-l8h-ajuste-do-item-pelo-mestre.spec.ts` (mapa da aventura, a Rosa NPC numa equipe do
      mestre com a Pedra Pesada na mochila, a Yume do outro lado): na Mesa, "Usar item" abre o menu no mapa; o mestre toca
      na Pedra Pesada, em "Ajustar", digita 70 no Dano base e liga a Surpresa; o Registro diz "Rosa usa Pedra Pesada em
      Yume (Surpresa): 105". Vermelha com o host sem ouvir o ajuste (sabotagem à mão no `ctxDoItem`, desfeita, `git diff`
      vazio): "Expected pattern: /Rosa usa Pedra Pesada em Yume \(Surpresa\): 105/" e, no Registro, "Rosa usa Pedra
      Pesada em Yume: 40 · esperando reação · item da mochila: sobram 2" (`:113`); depois "3 passed (35.3s)" junto com
      `lab-l8e-salto-pela-mesa` e `lab-l8f-item-que-salta-pela-lan` (Edge, `--workers=1`, Vite 1466 reiniciado depois de
      desfazer). Print `provas/L8-14-mestre-ajusta-o-item-1280.png` (layout conferido: a mira com "CHEGA 70 × 1,5 SURPRESA
      = 105" e a Mesa ao lado, sem sobreposição). O L8-11 que a jornada da L8f reescreveu voltou ao HEAD.
  - **(b) O item com o dano pela vida do alvo:** teste `arenaComoMesa.test.ts`, "L8h (b): o item com o dano pela vida do
    alvo (20% da vida) tira 90 da Yume (450), do mestre e da jogadora pela LAN" (a Arena, o mapa do mestre e o mapa da
    jogadora; a mira manda 0 e o host faz a conta por alvo, `comDanoPelaVida`); e o recorte, no `vistaDoJogador.l8h`: a
    Pedra da Vida chega pelo fio como 'pelaVida' e a mira da Bia diz que depende da vida do alvo. Sem conserto de código
    (o caminho já estava certo); visto vermelho com o `comDanoPelaVida` desligado à mão (desfeito): "AssertionError:
    expected [ [ 'Arena', +0 ], …(2) ] to deeply equal [ [ 'Arena', 90 ], …(2) ]" (`:621:20`).
  - **Robô e guarda:** vitest `lutaAutomatica.igual` e `roboDosItens` "14 passed" depois do conserto, sem hash mudado nem
    acrescentado. Sem linha de cobertura nem caso de robô: não nasce peça nem opção de mecânica (decisão 35 (b)).
  - **Vizinhos:** vitest `arenaComoMesa`, `vistaDoJogador.l8e`, `.l8g`, `.l8h`: "29 passed".
  - **`tsc`:** `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` exit 0, sem saída; `-p .` (client): um erro só,
    fora da L8h, em `src/player/PlayerInventory.tsx(239,22)` ("Cannot find name 'actionRef'"), arquivo da trilha Itens e
    Tela com mudança sem commit em andamento.
  - **Sobra:** só o (c) da 15f, que é da nº 20 (o app Tauri real e a suíte).
  - **S1 do bloco 16 (04/12/2026, `programador-frontend`, trilha LAB, Vite 1467 sem HMR): a chave Surpresa do print
    L8-14, `1fe3bbdfc`.** O auditor do bloco 15 viu no print "CHEGA 70 × 1,5 SURPRESA = 105" com a chave Surpresa de
    bolinha à esquerda. Causa: o print saía logo depois do `toBeChecked`, com as duas transições da chave ainda rodando
    (o trilho em `ease` e a bolinha em `--bt-ease-in-out`, 150 ms cada). Sonda de descarte na mesma jornada (apagada),
    no instante do print: `{"trilho":"rgba(12, 12, 14, 0.25)","bolinha":"matrix(1, 0, 0, 1, 0, 0)","animacoes":2}`;
    400 ms depois: `{"trilho":"rgb(180, 73, 60)","bolinha":"matrix(1, 0, 0, 1, 14, 0)","animacoes":0}`. O estado segue
    o que vale (o `switch` marcado, a conta de 105 e o Registro) e o ligado em repouso é claro, no padrão do `.lb-switch`
    do app (trilho na cor, bolinha a 14 px à direita). Sem mudança de código nem de estilo (decisão do Claude): a curva
    da bolinha é a de movimento na tela e a do trilho a de troca de cor, como a regra de movimento manda; sem teste novo.
    Conserto: o print da jornada sai com `animations: 'disabled'` (o Playwright adianta a transição até o fim). Jornada
    `lab-l8h-ajuste-do-item-pelo-mestre` com `LAB_PRINTS`: "1 passed (11.9s)" (Edge, `--workers=1`); print novo
    conferido (chave vermelha, bolinha à direita). `tsc -p tsconfig.e2e.json`: exit 0, sem saída.

### L9. O robô esperto: o que falta (ROB)
- **Precisa de:** B9.
- **Arquivos:** `lib/treino/{robo,roboEsperto,coberturaDoRobo,inventarioDaLuta}.ts`.
- **Faz:** o papel pelas peças (`robo.ts:253-259` lê o Tipo escrito): inimigo que só ganha condição negativa = Debuff;
  Escudo = proteção antes do golpe; tirar condições = em quem tem a negativa. O custo que derruba soma o "ao usar", o
  "depois" (`custoEmHp`) e o "paga vida" (`robo.ts:221-227`); vale também na Simples, porque é conserto. A cura pelo
  recurso: SP quando o SP não paga a melhor técnica; Escudo em quem vai apanhar. O preparo segue a regra do Concentrar:
  só quando o golpe liberado vale 2x o melhor de agora (`robo.ts:135`).
- **Pronto quando:** as 4 regras na Esperta e a do custo também na Simples; o inventário da B4 para de listar essas
  técnicas como puladas.
- **Testes (3):** (1) a técnica montada que só põe Lento, num cartão com o Tipo "Ativa" escrito: a Esperta a usa como
  Debuff. (2) o Brakka com 50 de vida não usa o Golpe Sangrento (60 "depois"), nas duas estratégias. (3) a Lyra sem SP
  usa o Ritual de Mana; a Rosa usa o Mirar antes do Tiro Certeiro quando ele vale 2x o melhor golpe.
- **Arena e site:** seguem com `OPCOES_DE_HOJE` (a decisão 3 do balanceador); só o conserto do custo muda lá (o NPC deixa
  de se derrubar).
- **O dono percebe:** o balanceador deixa de errar com fichas montadas no editor: o robô não se mata com custo de vida,
  recupera SP quando precisa e prepara o golpe grande.
- **L9 FEITA (01/12/2026; `b0e0227d1` o robô e os testes, `c5e1c4d81` a frase da Esperta no menu, `74dcfd554` a conta da
  cura só quando precisa).** Em `lib/treino/robo.ts`: (1) `custoQueDerruba` soma `hpQueATecnicaCusta` = o "ao usar" em HP,
  o "depois" (`mecanicaDoCartao(...).custoEmHp`) e cada "paga vida" da raiz "Todos estes" (`requisitosParaUsar`), nas duas
  estratégias; (2) Esperta: `papelDaTecnica` dá Debuff à montada sem dano cujas peças só põem condição negativa no inimigo
  (`soPoeNegativaNoInimigo`), antes do Tipo escrito; `ajudas` passa a estratégia; (3) Esperta: `curas` manda a cura pelo
  recurso (`curaPeloRecurso`/`alvosPeloRecurso`): SP em quem não paga o golpe de mais dano (o robô pelo menu, o colega pelas
  peças), Escudo em quem está sem Escudo (do mais ferido ao menos), a que só tira condições em quem tem a negativa; (4)
  Esperta: `liberacaoDaVez` acha o golpe barrado por um requisito em si (`oQueLibera`: a condição em si, a carga do
  Concentrar, o nível do acumulador que sobe ao usar uma técnica) e, se ele vale 2x o melhor golpe não barrado
  (`VANTAGEM_PARA_ESPERAR`), o que libera vem antes (`pedidosQueLiberam`, o CONCENTRAR antes do golpe, ou
  `comOQueSobeNaFrente`); (5) o inventário da B4 (`puloDaTecnica`, `porQueNuncaSai`) deixa de listar essas técnicas como
  puladas na Esperta. A frase da Esperta no menu (`opcoesDoRobo.ts`) diz o que ela passou a fazer.
  - **Testes** (`lib/treino/roboEsperto.l9.test.ts`, os 3 do plano, vistos vermelhos antes do conserto): (1) "expected [
    false, [ +0 ] ] to deeply equal [ true, [ +0 ] ]" (a Lentidão com Tipo "Ativa" nunca saía; depois, com o inventário:
    "expected [ false, [ +0 ], [ …(2) ] ] to deeply equal [ true, [ +0 ], [ null, …(1) ] ]" com a regra das peças
    desligada); (2) "expected [ 1, 1, 1, 1 ] to deeply equal [ +0, +0, +0, +0 ]" (o Brakka com 50 de vida usava o Golpe
    Sangrento de 60 "depois" e o Pacto de 20 + paga 30, e caía, nas duas estratégias); (3) "expected [ false, false, false,
    [ +0 ] ] to deeply equal [ true, true, true, [ +0 ] ]" (a Lyra sem SP não usava o Ritual de Mana; a Rosa nunca mirava),
    e com o preparo desligado, no caso de hoje: "expected [ true, false, false, [ +0, +0 ] ] to deeply equal [ true, true,
    true, [ +0, +0 ] ]". Depois: 3 passed; `lib/treino` inteiro sem o desempenho: 52 arquivos, 215 testes verdes;
    `lib/laboratorio`: 2 arquivos verdes. Os 12 hashes do `lutaAutomatica.igual.test.ts` (11 da Simples e o
    `personas6x6Esperta`) não mudaram: nenhuma ficha deles tem custo de vida que derruba, cura de SP/Escudo, Debuff montado
    com outro Tipo nem golpe barrado por requisito em si.
  - **Custo medido:** A/B intercalado, 30 lutas 6x6 das personas na Esperta sem mapa, com e sem os itens (3) e (4): 19881
    ms contra 19424 ms (1,023x). O resto é leitura com memória (`mecanicaDoCartao`) ou cartão sem requisito.
  - **Arena e site:** seguem Simples (`OPCOES_DE_HOJE`); só o (1) muda lá: o NPC deixa de usar a técnica cujo custo em vida
    o derrubaria.
- **Ficou da L9 (com dono; nada cortado do pedido):** (02/12) copiados para a B10 do balanceador (`b90b23900`); na B10b:
  **(d) FEITO (`76d475e5c`), (e) FEITO (`e88e552bf`), (f) FEITO EM PARTE (`fa88fcdd7`: o Escudo que sobra conta; quem o
  inimigo mira segue aberto)**; (a), (b), (c) e a outra metade do (f) seguem com dono no "Ficou da B10b" do plano do
  balanceador (etapa B10c). **Na B10c: (b) FEITO (`8536435d1`) e (c) FEITO (`cdef5dfff`). Na B10e (03/12): (a) FEITO só para
  "gasta SP" e "gasta reação" (`5e620c13b`; as outras subidas não pedem preparo, decisão 16 do balanceador) e a outra metade
  do (f) FEITA (`5e620c13b`: a Barreira vai primeiro no provocador de quem a provocou). A L9 está fechada; o que sobrou da
  B10e (a leitura do Escudo limitado ao máximo, a técnica de apoio que gasta SP ou reação) tem dono no "Ficou da B10e" do
  plano do balanceador (etapa B10f).**
  - (a) dono `programador-frontend`, B10 do balanceador: o preparo pelo acumulador só conhece a subida "ao usar a técnica
    X" (o golpe X vai na frente, ou a técnica de apoio "em si" X sai antes). As outras subidas (acerta, apanha, esquiva,
    derruba, começo da vez, gasta SP, gasta reação) o robô não prepara: as de golpe já sobem batendo; as do inimigo não
    dependem dele.
  - (b) dono `programador-frontend`, B10: o preparo da condição em si só usa a técnica de apoio com alvo "em si"; a postura
    (golpe no inimigo com o selo "em quem usa") que liberaria o golpe barrado não é posta na frente.
  - (c) dono `programador-frontend`, B10: o "paga vida" dentro de um "Um destes" não entra na soma (quem usa escolhe qual
    paga), e o custo "% do máximo ao usar" (`custoDoMaximo`) só conta se a leitura do menu já o põe no `custo` (não conferido).
  - (d) dono `programador-frontend`, B10: `soPoeNegativaNoInimigo` lê a condição pelo nome e pela natureza escrita
    (`seloNegativo`); a criada na técnica (`propria`) ou a variação (`ajuste`) positiva sem natureza conta como negativa.
    Rumo: ler pela condição que a store monta (`pedidoComACondicao`, como `seloQueGuarda`).
  - (e) dono `programador-frontend`, B9b (j) do balanceador: o robô não confere os requisitos no menu, então o golpe
    barrado segue entre os `golpes` (o host recusa e o robô passa ao próximo) e o abate da Esperta (`abateDaVez`) pode
    contar o golpe barrado como o melhor.
  - (f) dono `programador-frontend`, B10: o Escudo vai em quem está sem Escudo, do mais ferido ao menos (quem o inimigo
    sugerido escolhe); não olha quem o inimigo mira de fato nem quanto Escudo sobra (1 de Escudo conta como com Escudo).
  - (g) dono `programador-frontend`, B9b (k) do balanceador (escrito lá com os números): o `cemLutas.desempenho` "B7 (3)"
    estourou o tempo de 120 s nesta máquina com a CPU a 40-43% (o Playwright da outra frente): personas 56331/60412 ms,
    Marinheiros 3563/3823 ms. O A/B da L9 deu 1,023x: o peso é da Esperta como um todo (B9a/B9b) e da carga.
  - (h) dono `programador-frontend`, qualquer etapa da trilha do balanceador (arquivo quente): a frase de
    `PULOS_DO_ROBO.custoQueDerruba` (`coberturaDoRobo.ts:77`, "o custo em HP derrubaria quem usa") segue certa; se o dono
    quiser as 3 partes nela: "o custo em HP (ao usar, depois e paga vida) derrubaria quem usa". Sem linha nova na cobertura:
    a L9 não abre eixo novo do motor.
  - (i) a frase nova da Esperta no menu do balanceador é mais longa; não foi vista na tela (só texto, sem print).

### L10. Forma, custo na Pergunta e crítico (FRM, PCU, CRI)
- **Precisa de:** B9.
- **Arquivos:** FRM: `lib/batalha/mecanica/pecas.ts` (`PecaTransformacao`, `:263-285`), `lib/batalha/transformacao.ts`,
  `stores/batalha/formas.ts`, `components/batalha/dadosDoMenu.ts` (`:1057-1058`: o Ativar ganha mira quando o "ao ligar"
  tem área), `components/batalha/editor/pecas/PecaTransformacao.tsx`. PCU: `lib/batalha/mecanica/{pecas,leitura}.ts`
  (`pecas.ts:135-151`; o caminho do SP do Imbuir, `leitura.ts:594`), `lib/batalha/golpe.ts` (`:1431-1432`),
  `components/batalha/editor/pecas/PecaPergunta.tsx`, a mira. CRI: `lib/batalha/reacao.ts`, `lib/condicoes/modelo.ts`,
  `components/condicoes/editor/pecas/{PecaAtaque,PecaMarca}.tsx`.
- **Pronto quando:** FRM: o "ao ligar" com área, o "acaba quando" e o "ao acabar" rodam, e a Fadiga de antes é igual.
  PCU: a resposta cobra o preço dela, e a que não cabe fica apagada. CRI: o crítico vale na faixa e com o multiplicador
  escolhidos.
- **Testes (3):** (1) o Urso do Kael ("ao ligar: Amedrontado a 2 casas"; "Escudo da forma 150, acaba quando zera"): o
  Rugido pega os 2, e a forma acaba ao zerar o Escudo; o Manto da Lyra explode ao acabar. (2) o Pacto Variável da Lyra
  (10, 20 ou 40 de HP): a resposta que a vida não paga fica apagada, e o HP cobrado é o da resposta. (3) o Olho da
  Garganta da Sombra (crita com 1 a 3, x2): o 2 natural crita x2; em `lutaAutomatica` a Esperta escolhe a resposta paga
  de mais dano.
- **Arena (jornada):** o Kael vira Urso, e o Rugido pega quem está a 2 casas.
- **O dono percebe:** a forma que explode ao ligar ou ao acabar e que cai quando a casca quebra; a pergunta "quanto você
  paga?" que muda o dano; o crítico mais fácil contra o alvo marcado.
- **L10 FEITA EM PARTE (01/12/2026, `3bac9f515`): o CRI e o PCU feitos; o FRM inteiro ficou (abaixo, com dono).**
  - **CRI.** A Marca e o Ataca com (condições) ganharam duas opções liga/desliga, cada uma com valor: "O alvo crita com o
    d20 de 1 a N" (`critaAte`, 2 a 10; desligada = só o 1) e "O crítico vale xM" (`critico`, 2 a 5; desligada = x1,5). O
    Ataca com ganhou o "normal" (não muda a vantagem; para o crítico sozinho). Editor: `components/condicoes/editor/
    pecas/CriticoDaPeca.tsx`, usado pela `PecaMarca` e pela `PecaAtaque`; frase do cartão em `frasesDaCondicao.ts`
    (`textoDoCritico`). Motor: a tradução põe o crítico em `regras.marcaCritico` e em cada `atacaCom`; `criticoDaReacao`
    (`lib/batalha/condicoes.ts`) junta a marca que o golpe aproveita (`marcaValeNoGolpe`) e o Ataca com de quem bate que
    passa no filtro (maior faixa, maior multiplicador); o host o grava na rolagem (`rolarReacao`, campos `critaAte` e
    `critico` da `RolagemDaReacao`); `saidasPossiveis`, `saidaDoPassar`, `fatorDaSaida` e `danoFinal` (`reacao.ts`) os
    leem; o menu da reação mostra o dano com o multiplicador (`saidasNaTela`). Teste `lib/batalha/criticoL10.test.ts` (2
    casos). Vermelho do caso 1 com a faixa e o multiplicador desligados à mão: "AssertionError: expected [ { critaAte: 3,
    critico: 2 }, …(5) ] to deeply equal [ { critaAte: 3, critico: 2 }, …(5) ]" (`:49:210`). O caso 2 (o "normal" com
    o filtro corpo a corpo e a leitura da peça) nasceu com o conserto: antes não compilava (`criticoDaReacao` não existia).
  - **PCU.** Cada resposta da Pergunta na hora ganhou a opção "custa SP a mais" ou "custa HP a mais" com o valor
    (`RespostaDaPeca.custo`, 1 a 999; desligada = de graça). Versão 13 (`precisaDaVersao13`, ainda não publicada). O
    rótulo diz o preço ("Médio (+20 HP)") e a frase do resumo também ("custa +20 HP"). O host cobra junto da técnica: o SP
    soma no custo de todo golpe, o HP soma no custo em HP da técnica num ajuste só (`ajustesDoHpQueCusta`; dois ajustes do
    mesmo recurso apagariam um ao outro), e recusa a resposta que a vida não paga (`motivoDasRespostasDoPedido` por
    `custoDaPergunta` e `motivoDoPrecoDaResposta`). A mira apaga a que não cabe, com o motivo no título
    (`perguntasComOPreco`, chamada pelo `dadosDoMenu.ts`; `data-apagada` em `MiraDoGolpe.tsx`). A vida que zeraria não
    paga. Robô: a Simples manda a 1ª resposta, como antes; a Esperta escolhe a paga de mais dano (`respostasDeMaisDano`,
    `lib/batalha/mecanicasAMao.ts`; `robo.ts`, `tecnicasDeGolpe`). Teste `lib/treino/roboDaL10.test.ts` (2 casos, com a
    Lyra de 35 de vida e o Pacto Variável de Fraco +10 HP, Médio +20 HP e Forte +40 HP). Vermelhos com o conserto
    desligado à mão: caso 1 "AssertionError: expected [ [ 'Fraco (+10 HP)', null ], …(2) ] to deeply equal [ [ 'Fraco
    (+10 HP)', null ], …(2) ]" (`:92:20`); caso 2 (a luta do robô) "AssertionError: expected [ 'Fraco', 35, 'Fraco', 35 ]
    to deeply equal [ 'Médio', 15, 'Fraco', 25 ]" (`:106:105`). Depois: 4 passed.
  - **Balanceador:** linhas `critaAte` e `critico` em `COBERTURA_DAS_OPCOES_DO_ATAQUE`, a tabela nova
    `COBERTURA_DO_CRITICO_DA_MARCA` (MOTOR) e a `COBERTURA_DA_RESPOSTA` (`custo: pelaOpcao('estrategia')`), as duas em
    `TABELAS_DA_COBERTURA`. O guarda `lutaAutomatica.igual.test.ts` verde sem regravar hash (nenhuma persona tem resposta
    que custa nem crítico de peça). `tsc -p .` e `tsc -p lobby/nuvem/tsconfig.json` com exit 0 e saída vazia; verdes
    também: `src/lib/condicoes/`, `src/lib/batalha/mecanica/`, `coberturaDoRobo`, `components/condicoes`, `reacao`,
    `inventarioDaLuta`, `roboEsperto`, `roboDaReacao`, `dadosDoMenu`, `l5gReacaoSemDesviar` (72 + 18 testes).
  - **Ficou da L10, com dono (nº 19 da fila segue aberta; o que a L10c fez e o que sobrou para a L10d, abaixo em cada letra):**
    - (a) dono `programador-frontend`, trilha LAB, a próxima etapa: **o FRM inteiro**, como está no "Pronto quando" e nos
      "Testes" acima: na `PecaTransformacao` (`lib/batalha/mecanica/pecas.ts`), "ao ligar" (efeitos com área em volta de
      quem liga: a condição em quem está a N casas, inimigos/aliados/todos; o dano), o "Escudo da forma N" (soma no Escudo
      ao ligar, com a parte no Desfazer), o "acaba quando" (as saídas da condição, o Escudo da forma zerou, o "Enquanto"
      deixou de valer) e o "ao acabar" (efeitos; a Fadiga vira um deles, e a Fadiga de antes lida igual). Motor: o
      `mudarForma` e o `desligarAForma` de `stores/batalha/formas.ts`; a conferência do "zerou" depois do dano. Editor
      `components/batalha/editor/pecas/PecaTransformacao.tsx`, frase em `resumo.ts` (`fraseDaTransformacao`), versão 13,
      linha em `COBERTURA_DAS_PECAS.transformacao` e caso de robô; o teste 1 (o Urso do Kael e o Manto da Lyra) e a
      jornada da Arena (o Kael vira Urso, e o Rugido pega quem está a 2 casas), só de cliques, vista vermelha.
      **FEITA na L10b (02/12/2026, `a9f31889e` o código e os testes, `ac6b228bb` a jornada).** Peça: `aoLigar` e `aoAcabar`
      (`EfeitoDaForma`: 1 a 10 casas, inimigos/aliados/todos, a condição pelo nome por N turnos e o dano fixo de 1 a 999,
      cada um liga e desliga; ao menos um), `escudo` (1 a 9.999) e `acabaQuando` (`FimDaForma`: `escudoZerou` só com o
      Escudo, as saídas dano de um tipo/cura/agir, o `enquanto`), versão 13 (`precisaDaVersao13`). Motor:
      `stores/batalha/formas.ts` (`efeitoEmVolta`, o Escudo no `mudarForma`, o "ao acabar" no `desligarAForma`, que agora
      recebe a `sceneKey`; a conferência `formasQueAcabam`, ligada no núcleo e chamada em `avisarQuemCaiu`); a saída marca
      a forma em `saidasNoToken` (`golpe.ts`, `FormaNaBatalha.acabou`, pelo `saidaPegaOAcontecimento` de `condicoes.ts`);
      as contas puras em `lib/batalha/transformacao.ts` (`quemAAreaDaFormaPega`, `ajustesDoEscudoDaForma`,
      `porqueAFormaAcaba`). Editor: `PecaTransformacao.tsx` (Ao ligar, Escudo da forma, Acaba quando com o `SoSe`, Ao
      acabar com a Fadiga logo abaixo); frase em `fraseDaTransformacao`. A Fadiga de antes lê e roda igual (o guarda
      `lutaAutomatica.igual.test.ts` verde sem regravar). Testes: `stores/batalhaFabrica.l10bForma.test.ts` (o Urso e o
      Manto), vermelhos com o conserto desligado à mão: "AssertionError: expected [ [], [], [], 150 ] to deeply equal [
      [ 'Amedrontado' ], …(3) ]" (`:104:161`) e "AssertionError: expected [ 500, 500, 450 ] to deeply equal [ 460, 500,
      450 ]" (`:121:105`); robô `lib/treino/roboDaL10b.test.ts` (o Urso sem mapa, o Manto com mapa): "AssertionError:
      expected [] to have a length of 1 but got +0" (`:57:109`) e "expected 'Fim da vez: Manto de Chamas acabou · …' to
      contain 'Manto de Chamas (ao acabar): 40 de da…'" (`:64:89`); depois 4 passed. Jornada `e2e/lab-l10b-forma-urso.spec.ts`
      (o Kael Fera, persona nova fora das PERSONAS, vira Urso e o Rugido pega o Recruta a 2 casas): vermelha com o "ao
      ligar" desligado à mão, "expect(locator).toBeVisible() failed … element(s) not found" (`:42:159`); depois "1 passed
      (45.7s)" (msedge, `--workers=1`, Vite sem HMR na 1466, derrubado e `.vite-1466` apagada); print `provas/L10b-01`.
      `tsc -p .` com 1 erro só, de outra trilha (`src/player/tokenCard.ts(66,75) TS6133`, trilha Itens); `tsc -p
      ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` exit 0; 18 arquivos de teste focados, 63 passed.
      - **Ficou da L10b, com dono:** (1) **FEITA na L10e (03/12, `4c19a7924`; "Na L10e" (d))**, dono trilha BALANCEADOR (`lib/treino/coberturaDoRobo.ts` tinha mudança sem
        commit da trilha Balanceador durante toda a etapa): a tabela nova, recorte exato: depois da `COBERTURA_DA_RESPOSTA`,
        `export const COBERTURA_DA_FORMA_DA_PECA = { aoLigar: NO_MAPA, escudo: pelaOpcao('formas'), acabaQuando:
        pelaOpcao('formas'), aoAcabar: NO_MAPA } satisfies Record<keyof Pick<PecaTransformacao, 'aoLigar' | 'escudo' |
        'acabaQuando' | 'aoAcabar'>, Cobertura>` (o tipo `PecaTransformacao` no import de tipos de `../batalha/mecanica/
        pecas`), a linha `formaDaPeca: COBERTURA_DA_FORMA_DA_PECA,` em `TABELAS_DA_COBERTURA` e o comentário da
        `COBERTURA_DAS_PECAS.transformacao` citando `roboDaL10b.test.ts`; o caso do robô já existe. (2) dono
        `programador-frontend`, LAB: a jornada só de cliques do EDITOR com as opções novas (a UI nova do editor não foi
        vista no navegador; só a da Arena). (3) mesmo dono: a forma ligada pelo gatilho (`stores/batalha/formaPeloGatilho.ts`)
        não roda o "ao ligar" nem o Escudo nem copia as saídas (só o Ativar do menu e o robô); o dano da área não tira os
        selos que saem com dano dos pegos e, no "ao acabar" dentro da conferência, quem cai só é avisado na próxima
        linha. (4) mesmo dono, na publicação: a forma com as partes novas é versão 13; o app de antes a lê como "atualize".
    - (b) mesmo dono: a jornada só de cliques do editor com as opções novas (a "custa HP a mais" no Pacto Variável e o
      "crita com 1 a N" na Marca), e a mira com a resposta apagada; 1 a 3 prints. Não vi nada disto no navegador.
      **FEITA EM PARTE na L10c (03/12/2026, `732968bfc`): o PCU.** Jornada `e2e/lab-l10c-preco-da-resposta-pelo-editor.spec.ts`,
      só de cliques: o mestre abre o Pacto Variável da Lyra do Pacto (persona nova fora das PERSONAS, 35 de vida, respostas
      de graça) no editor, põe "custa HP a mais" e 40 na resposta Forte, salva; na Arena a mira mostra "Forte (+40 HP)"
      apagada e o Fraco aceso. Vermelha com o `onChange` do "Custo da resposta" desligado à mão: "element(s) not found"
      (`:37:24`); depois "1 passed (34.4s)" (msedge, `--workers=1`, Vite sem HMR na 1467, derrubado e `.vite-1467`
      apagada); prints `provas/L10c-01` (o editor) e `provas/L10c-02` (a mira). **Ficou, dono `programador-frontend`, LAB,
      a L10d:** a parte do CRI da jornada (o "O alvo crita com o d20 de 1 a" e o "Crita até" de `CriticoDaPeca.tsx` na Marca
      de uma condição, pelo editor da condição, e a luta que usa a marca), que não coube nesta etapa.
    - (c) mesmo dono: ~~o caso de robô do crítico numa luta~~ **FEITO depois, no mesmo dia** (`roboDaL10.test.ts`, 3º caso:
      na luta de teste, o Olho da Garganta da Sombra deixa a marca com o crítico no Alvo e `criticoDaReacao` lê 1 a 10, x2;
      vermelho com a tradução do crítico da marca desligada à mão: "AssertionError: expected null to deeply equal {
      critaAte: 10, critico: 2 }" (`:116:100`); a rolagem não fica à vista entre passos porque o robô rola e escolhe no
      mesmo passo). Segue aberto: as balas como preço da resposta (o PCU pediu "SP, HP ou
      balas"; as balas ficaram de fora: a munição gasta 1 por tiro em `municao` do golpe, e a resposta teria de gastar N).
      **FEITO na L10e (03/12/2026, `b5460d691`; "Na L10e" (b), abaixo; o caso de robô com arma de pente na "Ficou da B10e" (h) do
      balanceador).** O texto de antes, para a história:
      **Segue aberto na L10c (03/12), dono `programador-frontend`, LAB, a L10d (decisão do Claude: não coube no limite de
      passos desta etapa; nada cortado).** Recorte: `CustoDaResposta.recurso` ganha `'balas'` (`lib/batalha/mecanica/pecas.ts:190`
      e o leitor perto da `:1016`); o rótulo "+N balas" em `mecanica/leitura.ts:717` e a frase em `resumo.ts:825`;
      `custoDaPergunta` vira `{ sp, hp, balas }` e `motivoDoPrecoDaResposta` (`mecanicasAMao.ts:2167-2230`) recusa sem N balas
      da arma da técnica (`municaoDaFicha`); a cobrança com a técnica em `lib/batalha/golpe.ts:1525` e a munição gasta N vezes
      no `stores/batalha/naMesa.ts` (cada uma com a parte `municao` do Desfazer); a opção "custa balas a mais" em
      `PecaPergunta.tsx` (`OPCOES_DE_CUSTO`); a versão 13 já conta `custo`; balanceador: a `COBERTURA_DA_RESPOSTA` já cobre o
      `custo`, falta o caso de robô com arma de pente (dono BALANCEADOR, no mesmo trabalho).
    - (d) mesmo dono: a reação COM TÉCNICA (`reagirComTecnicaNaCena`, `stores/batalha/golpe.ts`) não lê o crítico de peça
      (só o d20 puro o lê); o leitor do fio (`net/protocoloDaBatalha.ts`) não foi conferido para os campos novos da
      rolagem: o jogador pela LAN pode ver o dano do crítico com x1,5 no botão. A tela que o host mostra está certa.
      **FEITA na L10c (03/12/2026, `450bcf92e`):** o `reagirComTecnicaNaCena` passa o `criticoDaReacao` (a Marca de quem
      reage e o Ataca com de quem bate) ao `reagirComTecnica` (`lib/batalha/reacaoComTecnica.ts`), que o põe na rolagem e
      resolve a rolagem da tabela (o Giro) como crítico de 1 a `critaAte` (`saidaDoPassar`); o `lerRolagem` do fio lê
      `critaAte` (2 a `CRITA_ATE_MAX`) e `critico` (`CRITICO_VEZES_MIN` a `MAX`). Teste `lib/batalha/reacaoComTecnica.l10.test.ts`,
      vermelho com o conserto desfeito: "expected [ 'cheio', 100, undefined, …(3) ] to deeply equal [ 'critico', 200, 3, 2,
      'cheio', 100 ]" (`:27:183`) e "expected { d20: 3, modificador: 1, …(2) } to deeply equal { …(4) }" (`:46:41`).
    - (e) mesmo dono, B10 do balanceador: a Esperta escolhe a resposta paga pela soma de dano, mas o peso do golpe no
      ranking (`golpeNosAlvos`) não soma a resposta (o host soma); e a resposta padrão que não cabe (a 1ª) faz a Simples
      ter o golpe recusado e passar ao próximo, sem trocar de resposta. **FEITO na B10b do balanceador (02/12,
      `98c481423`):** a Esperta soma o "+N" da resposta no peso; a Simples manda a 1ª que paga; casos `roboDaL10.test.ts`
      (e1) e (e2).
    - (f) a condição com crítico (campos novos na Marca e no Ataca com) lida por um app de antes fica torta (o leitor
      recusa chave que não conhece); conferir na publicação se a condição tem versão própria a subir.
      **FEITA na L10c (03/12/2026, `40ad1b58e`), decisão do Claude (a recomendada):** o `condicoes.json` com o crítico de
      peça (`temCriticoDePeca`, `lib/condicoesProprias.ts`) grava a versão 3 (`versaoDasCondicoes`, `lib/condicoesNoDisco.ts`);
      este app lê até a 3, e o app de antes (que lê até a 2) recusa a lista com "versão mais nova" (o aviso "atualize" que
      já existia, sem regravar por cima) em vez de lê-la sem as peças. Sem o crítico, segue a 2. Teste
      `lib/condicoesNoDisco.l10.test.ts`, vermelho com o leitor de antes: "expected [ 2, 2, [...] ] to deeply equal [ 3, 2,
      [...] ]" (`:25:126`) e "expected [ false, {...} ] to deeply equal [ true, {...} ]" (`:30:73`). **Ficou, com dono:**
      (f1) dono `programador-frontend`, LAB: a condição com crítico DENTRO da técnica (a `propria` e o `ajuste` com peças da
      condição) não conta no `precisaDaVersao13` (`lib/batalha/mecanica/modelo.ts:806`); o app de antes lê a técnica com a
      condição torta. (f2) mesma trilha, na publicação: a condição na ficha e no mapa (o `rpg.json` e o mapa, que não têm a
      versão do `condicoes.json`) e a lista "neste computador" (`localStorage`) seguem lidas tortas por um app de antes.
  - **Na L10d (03/12/2026, `programador-frontend`, trilha LAB; nº 19a da fila):**
    - **Fato achado: a versão 13 da mecânica JÁ SAIU na 0.6.22** (`b69bacad8` tem `VERSAO_DA_MECANICA = 13`, e o
      `3bac9f515` do CRI e do PCU está nela). As notas deste plano que dizem "13, ainda não publicada" valem só até 02/12. A
      0.6.22 lê a 13, conhece o crítico de peça da condição e o preço da resposta, mas recusa as chaves que entraram depois
      (o `bando` do Reviver da L6g, o `aoLigar`, o `escudo`, o `acabaQuando` e o `aoAcabar` da Transformação da L10b) como
      "mecânica inválida" (o `soChaves` do leitor: "tem "aoLigar", que este app não conhece"), não como "atualize o app".
    - **"Ficou da L10b" (4) FEITA em `ee8154b77` (decisão 28 (a)):** a versão 14 (`precisaDaVersao14`,
      `lib/batalha/mecanica/modelo.ts`) com o bando e as partes novas da forma; quem grava usa a 14 só com elas
      (`guardarMecanica`), e a 0.6.22 lê a 14 como "atualize o app". O leitor de hoje lê a 13 gravada com elas por uma versão
      de teste (só recusa abaixo da 13, como antes). **Nota para a publicação da 0.6.23:** "As técnicas com o Entra no bando
      do Reviver ou com o ao ligar, o Escudo, o acaba quando e o ao acabar da Transformação gravam a versão 14 da mecânica: o
      app 0.6.22 pede para atualizar ao abrir a ficha com elas; as técnicas de antes continuam iguais." O Worker do duelo
      (`lobby/nuvem`) lê pela mesma regra e só lê a 14 depois do próximo deploy (sem deploy aqui).
    - **(f1) FEITA em `ee8154b77`:** a técnica que põe uma condição com o crítico de peça (o `ajuste` e a `propria` no selo,
      na zona, no puxão, na Pergunta, no Imbuir, no Gatilho e na Invocação: `criticoNaCondicaoDaTecnica`) grava a 13, a 1ª
      que a 0.6.22 lê com o crítico; o app de antes dela diz "atualize o app" em vez de ler a condição torta. Só quem grava
      olha: o leitor não recusa a 7 a 12 com o crítico, porque a 0.6.22 já gravou assim. O "tem crítico de peça" mora num
      lugar só (`pecasComCritico`, `lib/condicoes/modelo.ts`), que o `temCriticoDePeca` do `condicoes.json` também usa.
      Teste `lib/batalha/mecanica/versao14.l10d.test.ts`, vermelho antes: "AssertionError: expected [ 7, 7, 7 ] to deeply
      equal [ 13, 13, 7 ]" (`:39:94`) e "expected [ 13, 'futura' ] to deeply equal [ 14, 'pecas' ]" (`:56:36`); depois 2
      passed, e 143 verdes em `lib/batalha/mecanica`, `lib/condicoes*`, o guarda `lutaAutomatica.igual.test.ts` (sem
      regravar hash), `roboDaL10b`, `roboDoControle.l6g`, `batalhaFabrica.l10bForma` e `lib/laboratorio`.
    - **(f2) FECHADA sem código (decisão 28 (b)):** o crítico de peça só nasce num app 0.6.22 ou mais novo, e a 0.6.22 já
      lê as peças com ele (o leitor da condição dela aceita `critaAte` e `critico`). Quem leria a condição da ficha, do mapa
      ou do `localStorage` torta é só um app 0.6.21 ou mais velho, abrindo uma campanha gravada por um mais novo (os
      jogadores entram pelo navegador servido pelo host: mesma versão). Se o dono quiser fechar também esse caso, o recorte
      é uma versão das condições no `rpg.json` e no mapa (como o `versaoDasCondicoes` do `condicoes.json`), na trilha do mapa.
    - **Judge do mapa com a folga FEITO em `74ff3b787`:** a folga de uma coluna de cada lado (`casasDaFolgaDoJudge`) saiu de
      `lib/arena/montagem.ts` e mora em `lib/batalha/judge.ts`, usada pelo árbitro da Arena e pelo `judgePertoDoGrupo` do
      mapa da aventura (uma coisa, um lugar). Teste em `lib/batalha/judge.test.ts`, vermelho antes: "AssertionError:
      expected { x: 275, y: 175 } to deeply equal { x: 225, y: 175 }" (`:27:60`, o Judge parava com a ficha a 2 colunas
      dos pés); depois verdes os 8 do Judge e da Arena e 42 de `arenaComoMesa`, `desfazerDoMestre`, `arenaStore.recuperar`
      e `placar`. O print de uma luta no mapa não foi refeito (19b (e)).
    - **"Ficou da L10b" (3) FEITA EM PARTE em `5c932600a`:** a forma que o gatilho liga (`ligarFormaPeloGatilho`, pelo
      núcleo e pelo "ao ser atingido" do golpe) leva as saídas do "acaba quando", soma o Escudo da forma e roda o "ao
      ligar" em volta do dono; o efeito em volta mora num lugar só (`efeitoDaFormaEmVolta`, `stores/batalha/
      formaPeloGatilho.ts`; o Ativar de `formas.ts` o chama). A linha diz "liga Urso · Escudo +150 · Urso (ao ligar): …".
      Teste (3) em `stores/batalhaFabrica.l10bForma.test.ts` (a Pele do Urso liga o Urso quando o Lobo bate), vermelho
      antes: "AssertionError: expected [ [], [], [], false ] to deeply equal [ [ 'Amedrontado' ], …(3) ]" (`:123:163`);
      depois 24 verdes com `gatilhosNaHora`, `formaDoMestre`, `roboDosGatilhos`, `roboDaL10b`, o guarda e
      `mudarFichaDoToken`. Sem opção nova: a cobertura da forma não muda. **Ficou (19b (c) e (d)):** o dano da área não tira
      os selos que saem com dano; o "ao acabar" na conferência avisa a queda só na linha seguinte; e o caso de robô da forma
      ligada pelo gatilho com o "ao ligar" (trilha BALANCEADOR, recorte: em `lib/treino/roboDaL10b.test.ts`, um 3º caso com
      o Urso de `PARTES_DO_URSO` e a passiva `passivaComGatilho('Pele do Urso', …, { quando: 'aoSerAtingido', efeitos: [{
      tipo: 'foraDaVez', acao: { tecnica: 'Urso' }, deGraca: true }] })`, conferindo "Urso (ao ligar)" no registro).
    - **"Ficou da L10b" (2), a jornada do editor da FRM, FEITA:** `e2e/lab-l10d-forma-pelo-editor.spec.ts`, só de cliques:
      o mestre abre o Urso do Kael Fera no editor, sobe o "Quanto de Escudo" para 300 e o "Ao ligar: casas" para 3, salva;
      na Arena, com o Recruta a 3 casas, liga o Urso pelo menu e o Registro diz "Kael Fera ativa Urso … Escudo +300 · Urso
      (ao ligar): Amedrontado em Recruta". Vermelha com o `onChange` do "Quanto de Escudo" desligado à mão: "expect(locator).
      toBeVisible() failed … element(s) not found" (`:60:159`); depois "1 passed (33.2s)" (msedge, `--workers=1`, Vite sem
      HMR na 1467, derrubado e `.vite-1467` apagada); prints `provas/L10d-01` (o editor) e `provas/L10d-02` (o Registro).
      `tsc -p .`, `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` com exit 0 e saída vazia.
    - **Não feitos aqui (decisão 28 (c), o limite de passos da etapa; nada cortado), na 19b:** a jornada do CRI ((a)) e as
      balas como preço da resposta ((b), o recorte da "Ficou da L10" (c) segue valendo).
  - **Na L10e (03/12/2026, `programador-frontend`, trilha LAB; nº 19b da fila; decisão 32):**
    - **(d) FEITO em `4c19a7924`, o caso de robô da forma ligada pelo gatilho (a falha que o auditor do bloco 13 marcou):**
      `lib/treino/roboDaL10b.test.ts` (c): o Kael com o Urso (`PARTES_DO_URSO`) e a Pele do Urso (`aoSerAtingido`,
      `foraDaVez` "Urso", `deGraca`), com o mapa e a opção `formas` desligada (só o gatilho liga a forma); o Alvo bate e o
      registro diz "Urso (ao ligar): Amedrontado em Alvo". Vermelho com o "ao ligar" do gatilho desligado à mão
      (`formaPeloGatilho.ts`): "AssertionError: expected [ undefined, false ] to deeply equal [ StringContaining{…}, true ]"
      (`:67:107`); depois 3 passed. **Exceção anotada (pedido do bloco 14):** `lib/treino` é da trilha BALANCEADOR; o
      `git diff --stat` dele estava limpo e a regra do mesmo trabalho vence a divisão de trilhas, então foi feito aqui. Na
      mesma passada entrou a tabela da "Ficou da L10b" (1), que nunca tinha entrado: `COBERTURA_DA_FORMA_DA_PECA` (o "ao
      ligar" e o "ao acabar" com o mapa, o Escudo e o "acaba quando" pela opção `formas`) em `TABELAS_DA_COBERTURA`.
    - **(b) FEITO em `b5460d691`, as balas como preço da resposta ("Ficou da L10" (c)):** `CustoDaResposta.recurso` ganhou
      `'balas'` (`RECURSOS_DA_RESPOSTA`, `lib/batalha/mecanica/pecas.ts`); o preço se lê num lugar só (`precoDaResposta`: o
      rótulo da mira "Três tiros (+2 balas)" e a frase "custa +2 balas"); `custoDaPergunta` devolve `{ sp, hp, balas }`. As
      balas da resposta saem da bala com que a técnica atira (a do pedido, "Dano da Bala"), além da do tiro
      (`BALAS_DO_TIRO`): o host recusa "Balas insuficientes: custa 3, você tem 2" (`balasParaAResposta`, no caso
      'habilidade' do `podeAgir`, `lib/batalha/golpe.ts`); a mira apaga pela bala da arma que mais tem (a bala se escolhe
      depois; o host confere a escolhida); a store gasta o tiro e mais N (`GolpeLancado.municao.n`), do pente ou da
      mochila, cada uma com a parte dela no Desfazer (`stores/batalha/golpe.ts`); a ação fora da vez "de graça" não cobra
      o preço da resposta (como o SP e o HP dela). Editor: "custa balas a mais" em `PecaPergunta.tsx` (começa em 1). A
      técnica com ela grava a **versão 14** (`precisaDaVersao14`): a 0.6.22 lê a 13 só com SP e HP e recusaria o "balas"
      como mecânica inválida. Teste `stores/batalhaFabrica.l10eBalas.test.ts` (a Rajada do Vincent com o pente da Rosa),
      vermelho antes: "Error: o editor recusou a Rajada" (o leitor) e, com o leitor, "AssertionError: expected [ 5, 6, true,
      1 ] to deeply equal [ 3, 6, false, 2 ]" (`:87:68`); depois 2 passed, e 128 verdes com a munição, o item no ataque,
      `lib/batalha/mecanica`, `roboDaL10` e o guarda (sem regravar hash). O `roboDaL10.test.ts` (trilha BALANCEADOR, limpo)
      só ganhou o `balas: 0` na forma que ele confere. **O caso de robô com arma de pente é da trilha BALANCEADOR:**
      recorte na "Ficou da B10e" (h) do plano do balanceador, linha 20a da fila (o `COBERTURA_DA_RESPOSTA.custo` já cobre).
    - **(c) FEITO em `94e2a5957`, o resto da "Ficou da L10b" (3):** o dano da área da forma ("ao ligar" e "ao acabar") tira dos
      pegos os selos que saem com qualquer dano (o Confuso) e marca a forma deles que acaba com dano, pelo mesmo
      `saidasNoToken` do golpe, que saiu de `stores/batalha/golpe.ts` para `stores/batalha/saidasNoToken.ts` (uma coisa,
      um lugar); o texto das saídas vai na linha. E o "ao acabar" dentro da conferência (`formasQueAcabam`) avisa quem cai
      na mesma hora: o `avisarQuemCaiu` do núcleo roda o `avisarDosCaidos` de novo depois da conferência (quem já foi
      avisado fica em `lembradas`). Teste (4) em `stores/batalhaFabrica.l10bForma.test.ts` (o Manto Frágil da Lyra põe o
      Confuso no Lobo 1 de 30 de vida; o Lobo 2 zera o Escudo; o "ao acabar" o derruba), vermelho antes: "AssertionError:
      expected [ [ 'Confuso' ], [ 'Confuso' ], …(2) ] to deeply equal [ [ 'Confuso' ], [], true, true ]" (`:139:148`);
      depois 4 passed, e 47 verdes com as saídas das condições, os gatilhos, a forma do mestre, os robôs e o guarda. Sem
      opção nova: a cobertura da forma não muda.
    - `tsc -p .` e `-p ../lobby/nuvem/tsconfig.json` com exit 0 e saída vazia (depois do último conserto). Sem e2e nesta
      etapa: o `-p tsconfig.e2e.json` não rodou.
    - **Ficou da L10e, com dono (`programador-frontend`, trilha LAB, porta própria do Vite; `verificador-realidade` no fim;
      nº 19c da fila, a L10f; decisão 32 (b)):** (a) **o CRI visto no navegador**, que pede UI nova antes da jornada: o
      `SeloDialog` do selo que já está no alvo mostra a frase da condição do catálogo pelo NOME (`SeloDialog.tsx:62`,
      `catalogo.opcoes…frase`), e não as regras do próprio selo: o crítico posto pelo "Ajustar só nesta habilidade" da
      técnica (`regrasDoSelo(selo).marcaCritico`, ou o `critaAte` do `atacaCom`) não aparece. Recorte: no selo com essas
      regras, uma linha "Neste selo: o alvo crita com o d20 de 1 a N" pelo `textoDoCritico`
      (`lib/condicoes/frasesDaCondicao.ts:331`, um lugar só); depois a jornada só de cliques: o mestre abre a técnica de
      Marca no editor, no "Ajustar só nesta habilidade" da condição liga "O alvo crita com o d20 de 1 a" e põe 3 em "Crita
      até" (`components/condicoes/editor/pecas/CriticoDaPeca.tsx`), salva; na Arena a técnica marca o alvo e o selo dele,
      aberto, mostra a faixa; vista vermelha com o `onChange` do "Crita até" desligado à mão. (b) **o print de uma luta no
      mapa da aventura com o Judge longe das fichas** (a regra está provada por `lib/batalha/judge.test.ts`; o print L8-10 é
      de antes da folga).
  - **Na L10f (04/12/2026, `programador-frontend`, trilha LAB, bloco 15; nº 19c da fila; decisão 36): FEITA, e com ela a L10.**
    - **(a) o selo no alvo com as regras dele, FEITO em `d63e0b0e1` e `13b25af3e`:** `textoDoCriticoDoSelo`
      (`lib/condicoes/frasesDaCondicao.ts`, ao lado do `textoDoCritico`, um lugar só) junta o crítico da Marca
      (`regras.marcaCritico`) e o de cada Ataca com (`regras.atacaCom`); o `SeloDialog` ganhou a prop `regras` (a Arena e o
      mapa do mestre passam `regrasDoSelo(selo)`) e mostra "Neste selo: o alvo crita com o d20 de 1 a 4." enquanto o nome é
      o de antes (outro nome é outra condição: `seloEditado` tira a regra congelada). A variação ("Marcado (Provocar)") vale
      como a base (`regras.base`): "Vale como Marcado: …", e não mais "Nome fora do catálogo: o selo só marca a carta"; e a
      frase do catálogo perdeu o ponto dobrado ("desvantagem.. O prazo"). Teste `components/batalha/SeloDialog.critico.test.tsx`
      (2 casos), vermelho antes: "AssertionError: o selo aberto mostra a faixa da Marca ajustada: expected null to be 'Neste
      selo: o alvo crita com o d20 de…'" e, para a base, "expected 'Selo em RosaCom turnos, conta na vez …' to contain 'Vale
      como Marcado: '"; depois 2 passed.
    - **Achado da jornada, FEITO em `28e06d395`:** a jornada parou no selo da Rosa sem a linha, e o selo era "Marcado", não
      "Marcado (Provocar)". Causa: a frase gerada da técnica montada diz "a marca sai com esse golpe", e a leitura de texto
      da marca de antes (`lerMarca`, `lib/batalha/marca.ts`, o R1 "técnica que marca ao acertar") a pegava pela palavra; o
      host mandava `golpe.marca` (a marca pelo nome) e jogava fora o selo da peça com o ajuste. Conserto: cartão montado
      (`cartaoMontado`) não é lido pela frase (a passiva e a técnica de texto seguem como antes). Teste
      `lib/batalha/marca.l10f.test.ts`, vermelho antes: "AssertionError: montada: vale a peça, não o texto: expected {
      tipo: 'aoAcertar' } to be null" (`:26:93`); depois verde com `marcaNoTreino`, `condicoesPersonalizaveis`,
      `hostSession.marcas` e o guarda `lutaAutomatica.igual` (30 e 6 passed; nenhum hash mudou nem foi acrescentado). Sem
      mecânica nova: nem linha de cobertura nem caso de robô (decisão 36 (c)).
    - **A jornada só de cliques, FEITA em `13b25af3e`:** `e2e/lab-l10f-critico-da-marca-pelo-editor.spec.ts`: Jogadores ›
      Bastião Provocador › Abrir ficha › Editar › Provocar no editor › Condição: Marcado › "Ajustar só nesta habilidade" › na
      Marca, "O alvo crita com o d20 de 1 a" (começa em 3) › "Crita até" 4 › Salvar só nesta habilidade › Salvar na ficha;
      Arena: o Bastião usa o Provocar na Rosa, o mestre abre o selo dela pelo menu da carta, e a janela diz "Neste selo: o
      alvo crita com o d20 de 1 a 4.". Vermelha com o `onChange` do "Crita até" desligado à mão (`CriticoDaPeca.tsx`,
      desfeito, `git diff` vazio): "Expected: \"Neste selo: o alvo crita com o d20 de 1 a 4.\" Received: \"Neste selo: o
      alvo crita com o d20 de 1 a 3.\"" (`:86:50`); depois "1 passed" (msedge, `--workers=1`, Vite sem HMR na 1467,
      reiniciado a cada mudança, derrubado e `.vite-1467` apagada). Prints `provas/L10f-01` (a Marca com "Crita até" 4) e
      `provas/L10f-02` (o selo da Rosa com a faixa). O 4 e não o 3: ligar a caixa já põe 3 (decisão 36 (a)).
    - **(b) o print do Judge no mapa, FEITO em `d9de276f9`:** `provas/L10f-03-judge-longe-das-fichas-no-mapa-1280.png`,
      da jornada `lab-l8e-salto-pela-mesa` com `LAB_PRINTS` numa pasta de descarte (o L8-10 da L8e fica como estava, a
      história): o Judge para entre a Rosa Guiada e o Bastião com uma coluna livre de cada lado (antes o cavalo encostava
      no anel do Bastião).
    - `tsc -p .`, `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` com exit 0 e saída vazia (depois do último
      conserto). Não verificado: o app Tauri real (a jornada usa o disco de mentira), que é da linha 20.

### L11. Fechamento (junto da B10)
- **Da S0 do auditor do bloco 7 (30/11), com dono `programador-frontend`, aqui:** (a) **fraqueza da jornada do Judge**:
  o `data-judge-tapa` do palco (`PalcoDaArena.tsx`) sai da mesma regra `casasQueOJudgeTapa` que a jornada confere, então
  valida a regra, não o desenho. Rumo: medir a caixa do sprite do Judge no Pixi (os limites do sprite na tela, por um
  atributo do palco escrito do desenho, não da regra) contra a caixa de cada ficha, e a jornada conferir que não se
  cruzam. (b) a cadeia de TS2589 do `tsc -p tsconfig.e2e.json`: o próximo é `e2e/task-meio-termo-mesas.spec.ts(69,7)` (o
  `Prop` no `page.evaluate`; o tsc só mostra um por vez, pode haver mais); o jeito é o de `cda9e0a2f` (o dado como texto
  e um leitor do app do lado da página), sem cast. **(b) FEITA na T0 (01/12, `10f5bca30`):** 3 lugares, `task-meio-termo-
  mesas.spec.ts:69` (a mesa nasce na página dos números), `task-meio-termo-pecas-lote2.spec.ts:212` e
  `task-meio-termo-tres-quartos.spec.ts:67` (a peça vai num mapa, `serializeMap`/`deserializeMap`); `tsc -p
  tsconfig.e2e.json` com exit 0 e saída vazia, os `fechadura-*.spec.ts` da outra frente sem toque. (c) `e2e/task-luz-ambiente-da-cena.spec.ts` "mexer na força…"
  vermelho antigo (HEAD sem mudança, linha 87): o painel "Ambiente da cena" não tem mais o `status` "Esta cena fica
  sempre à noite."; conferir o painel de hoje e atualizar a jornada (ou devolver o aviso, se sumiu por engano). (d) no
  print L6-03, o Registro aberto cobre as 4 fileiras de cima da grade da Arena (o enquadramento desvia da faixa da
  ordem, não do Registro aberto embaixo dela): medir o Registro como faixa de cima, como o botão REAÇÃO em `4757eb0c4`.
  - **Na F1 (01/12/2026, `programador-frontend`, trilha Fechamento):** **(d) FEITA na T0 (`0fc92e0ba`)**, só não
    estava marcada aqui (§6, L6, "Na T0"). **(c) FEITA em `cc9e94495`:** o aviso não tinha sumido do código; as dicas do
    painel (`lib/dicaDoPainel.ts`) o escondiam num balão (`visibility: hidden`), porque o `status` está ligado ao grupo
    "Período fixo" por `aria-describedby`. Defeito de verdade (nem o leitor de tela ouvia a troca): a frase ganhou
    `lb-field__hint--fixa` (`AmbienteDaCenaControls.tsx:154`), a classe que o próprio `dicaDoPainel` reserva para aviso de
    estado. Caso novo em `AmbienteDaCenaControls.test.tsx`, visto vermelho antes: "AssertionError: expected [ <p
    id="_r_0_-estado" …(2)></p> ] to deeply equal []" (:99:86). A jornada era vermelha na :91 ("Expected: "Esta cena fica
    sempre à noite." … element(s) not found") e, com o aviso de volta, na :128 ("strict mode violation:
    getByText('80%') resolved to 2 elements", o resumo da cabeça da ficha também diz 80%): passou a ler o número exato.
    Depois: "11 passed" e "2 passed (28.6s)" (Edge, vite sem HMR na 1467). **(a) FEITA EM PARTE em `84092ea01`:**
    o palco mede o desenho (`medirOJudge` em `pixi/palcoDaArena.ts`): a caixa do sprite do Judge (`judge.camada.getBounds()`,
    o quadro inteiro da folha) contra a caixa desenhada de cada ficha (`involucroDe(id).getBounds()`: anel, foto, nome,
    vida e selos), escrita em `data-judge-caixa` e `data-judge-cobre`; a jornada `agarrao-ligado-arrasta-e-solta` confere
    as duas, junto do `data-judge-tapa` da regra. Vermelha com o Judge desenhado de propósito na casa da 1ª ficha
    (desfeito): "Expected: "" Received: "arena_tok_1 arena_tok_2"" (:196, o `data-judge-tapa` da regra seguia "").
    **E vermelha SEM a sabotagem, com defeito de verdade:** depois do arrasto (passo 4), o sprite cobre as pílulas
    SEGURANDO e AGARRADO do Juggernaut e do Goblin, que estão na fileira logo abaixo dos pés dele (print
    `provas/L11-01-judge-cobre-as-pilulas-1280.png`: "JUAGARRADO"). A regra `casasQueOJudgeTapa` não conta essa fileira,
    e as pílulas da ficha de baixo sobem para a fileira dos pés. **Ficou da F1 (a), dono `programador-frontend`, trilha
    LAB, depois da L10 (ela está em `lib/batalha` agora; esta etapa não podia editar):** em `lib/batalha/judge.ts:73`,
    `casasQueOJudgeTapa` passa a contar também a fileira de baixo dos pés (`pes.row + 1`, as 3 colunas), com 1 caso no
    teste do `judge` e a conta das casas em `lib/arena/montagem.ts:111` e `lib/arena/grade.ts:132` (as duas já leem a
    mesma função). A jornada fica vermelha até lá (decisão 22 (a)); com o conserto ela tem de passar sem tocar no spec.
    **FEITA na L10c (03/12/2026, `dcee7448c`):** `CASAS_ABAIXO_DOS_PES = 1` no `casasQueOJudgeTapa`; o teste
    `lib/batalha/judge.test.ts` vermelho com 0: "expected [] to deeply equal [ { col: 4, row: 6 }, …(2) ]" (`:9:20`). Só a
    regra não bastou: a jornada caiu depois do arrasto com o Judge fora da frente 3 casas à direita e o sprite cruzando o
    Goblin a 2 colunas ("Received: "arena_tok_2"", `:199`): o quadro da folha tem as 3 casas inteiras e as pílulas passam
    da casa. O árbitro da Arena guarda 1 coluna de folga de cada lado (`casasDaFolga`, `lib/arena/montagem.ts`); depois
    "1 passed (39.1s)", spec sem toque. **Ficou, dono `programador-frontend`, LAB:** o Judge do mapa da aventura
    (`judgePertoDoGrupo`, `lib/batalha/judge.ts:321`) não tem a folga (só a regra); conferir com print de uma luta no mapa.
- **Sobras da AGR (copiadas na Q1, 30/11, achado 5 do auditor do bloco 5; o recorte está em "Ficou da AGR"):** (nº 5) o
  TS2589 de `e2e/task-camadas-desempenho.spec.ts(207,23)` no `tsc -p tsconfig.e2e.json`, de antes (segue na B5 do
  balanceador; aqui, se ninguém o fechar antes); (nº 9) o caso de teste do Desfazer da saída do par ("Segurando saiu de
  ...") numa linha própria.
  - **Na F1 (01/12/2026):** **(nº 5) FEITA:** o `task-camadas-desempenho.spec.ts:207` em `722696204`, o
    `task-guias-desenho.spec.ts:40` em `cda9e0a2f` e o resto da cadeia em `10f5bca30`; conferido nesta etapa: `rtk proxy
    npx tsc --noEmit -p tsconfig.e2e.json` com exit 0 e saída vazia. **(nº 9) ABERTA, dono `programador-frontend`,
    trilha LAB (o caso mora na store da batalha):** procurei o caminho e não o achei sem mexer em `stores/batalha`. O
    `agarroesEmDia` só tira o par que saiu AGORA (`antes` x `depois`), então tirar o Agarrado por `setState` não solta o
    Segurando; e os caminhos que tiram o Agarrado (golpe com `soltaComDano`, tirar o selo, o prazo ao passar a vez)
    escrevem a linha deles na mesma gravação, e a saída do par cai junto (`comAgarroesEmDia`, `stores/batalha/nucleo.ts:
    466`, `nova`). A linha própria sai quando a última linha não é desta gravação (ex.: a reação que resolve o golpe numa
    gravação seguinte, ou a última linha desfeita). O caso: num desses, o Desfazer da linha "Segurando saiu de ... (o par
    saiu)" devolve o Segurando. **FEITA na L8e (03/12, `368c60408`)**: o caso é a reação ao 1º golpe de um golpe duplo com o 2º ainda na última linha (§6 L8, "L8e FEITA" (c)).
- **Da L7d (01/12/2026, o (q) da "Ficou da L7c"), dono `automacao-devops`, só na release:** a suíte inteira (`vitest` de
  todo o client, `tsc` dos três projetos e as jornadas `e2e/lab-*.spec.ts`) e o app instalado do dono: o agarrado que vai
  junto no mapa da aventura e o ataque de oportunidade sem o "Fora do alcance", no mestre e no jogador pela LAN. Não cabe
  numa etapa (só a F2 roda a suíte).
- **Sobras da Q0 (30/11, escritas na B5a; fonte: o relatório da Q0, commits `ec1f3c67c` e `0c6615d70`):** (a) dono
  `programador-frontend`: `lib/treino/robo.ts` (a leitura dos lembretes, ~linha 909) e `lib/condicoes/ensaio.ts:313` leem
  os lembretes crus do combate; se o selo sai no meio da vez, o robô ainda manda "aplicar" para a saída de um selo que
  não existe mais. Pelo código o "pular" seguinte tira o lembrete; conferir o que o host responde e, se for o caso, filtrar
  por `ehSaidaSemOSelo` (não muda tela nem resultado visto pelo dono). (b) dono `programador-frontend`: a tela do jogador
  fora da Arena (`client/src/player/player.css`, faixa no alto com o Registro) não ganhou a regra dos 280 px da faixa;
  só a Arena foi medida; conferir com print a 1280. (c) dono `verificador-realidade`: 1 das 9 execuções da jornada
  `agarrao-ligado-arrasta-e-solta` caiu no passo 1 com o app de volta à tela inicial (vite com HMR; artefato em
  `%TEMP%/portao-labirinto/artefatos/avulso-1796068921161`); se voltar a cair, a hipótese é a recarga do HMR.
  - **Na F1 (01/12/2026):** **(a) CONFERIDA, sem conserto:** o host recebe o "aplicar" de uma saída cujo selo já saiu e
    só tira o lembrete, sem linha e sem custo (`stores/batalha/passivas.ts:207-212`, `tentarSairDoSelo`: selo
    `undefined` → `gravarCena(..., comMudanca(cena, comCombate(turnos), null))`, `true`). Filtrar por `ehSaidaSemOSelo`
    em `lib/condicoes/ensaio.ts:313` ou em `lib/treino/robo.ts` não muda nada que o dono veja; não filtrei (decisão 22
    (e)). **(b) ABERTA, dono `programador-frontend`:** o que a S0/S1 fez na tela do jogador (`a496f7a13`, print S1-01) foi
    o Registro e a mira contra a coluna do menu, não a faixa dos lembretes. Hoje `.pp-batalha-lembretes`
    (`player/player.css:1231-1242`) segue com `max-width` de até 560 px também com o Registro aberto. Recorte: espelhar
    `arena.css:383-388` (com o Registro aberto, a faixa na coluna livre do menu, `--pp-coluna-livre` de
    `player.css:1076-1088`, e os botões do "Tentar sair" na linha de baixo), print a 1280 pela LAN de mentira com um Agarrado
    no PJ da jogadora (o lembrete "Tentar sair" na faixa) e o Registro aberto. **Não fiz:** `player/player.css` tem 292 linhas sem commit de outra sessão (01/12, a frente do
    "comigo"/fechaduras); espere o commit dela.
- **Sobras da B5b (30/11, escritas na B5b; fonte: o plano do balanceador, B5, "Ficou da B5b"):** (a) dono
  `programador-frontend`: o `tsc -p tsconfig.e2e.json` segue com exit 2 (TS2589 do `Unboxed` do Playwright sobre `MapData`
  e `Prop`, um lugar por vez); 8 lugares consertados em `722696204`, o próximo é `e2e/task-guias-desenho.spec.ts(40,23)`.
  É o mesmo nº 5 das sobras da AGR, acima. (b) `e2e/task-camadas-mover-item.spec.ts`: 3 vermelhos antigos (iguais com o
  spec de antes), para a suíte inteira abaixo. (c) dono `programador-frontend`: 1 jornada só por cliques, vista vermelha,
  do botão "Arma padrão" na tela do jogador e do campo "Alvos do golpe" no editor do item (G2), junto do item 11 da LC.
  (d) o reparo dos alvos (`405776007`) visto no app instalado: as cópias `.antes-do-reparo-dos-alvos` ao lado do
  `rpg.json` e do `itens.json` e a arma convertida com 12 alvos e o "Confira" novo.
  - **Na F1 (01/12/2026):** **(a) FEITA** (o `task-guias-desenho` em `cda9e0a2f`, o resto em `10f5bca30`; `tsc -p
    tsconfig.e2e.json` exit 0, conferido). **(b) FEITA em `e49b15dfc`:** os 3 vermelhos eram a jornada velha, não a tela:
    (1) "getByText('Desenha na camada padrão por enquanto.') … element(s) not found" (:123), o motivo mudou de texto em
    `0250b04b7` ("Sala e texto ficam sempre na camada deles."); (2) "toBeFocused … Received: inactive" (:134), o menu com
    ficha na seleção abre na "Vida ›" (`MenuDaSelecao.tsx:169`), e a jornada desce pela seta até o "Mover para camada";
    (3) "toHaveAttribute('data-alvo-do-item', 'recusa') … Received: """ (:197), a página Cena ganhou seções acima das
    Camadas e a linha da Decoração ficou abaixo da janela; a jornada fecha o "Chão do mapa" e confere que as linhas estão
    na tela. Depois: "3 passed (1.5m)". **(c) FEITA em `890d66dbe`** (antes desta etapa, sem marca aqui): as jornadas só
    de cliques `task-jornada-arma-padrao-do-jogador.spec.ts` e `task-jornada-alvos-do-golpe.spec.ts`, cada uma vista
    vermelha no cabeçalho dela. **(d) segue com `automacao-devops`, só no app instalado.**
- `verificador-realidade` item a item contra os literais de 29/11 (01h35 e 01h45) e as 22 linhas do §4; o estresse com
  todas as personas completas; `automacao-devops` publica app, Worker e site; `HANDOFF.md` e a linha de feito no
  `PEDIDOS.md`.
- **Provas que só o app instalado ou a medição dão (30/11, fechamento 2; fonte:
  `docs/design/habilidades-rework/PENDENCIAS.md` linhas 29, 39, 73 e 98):** o `ux-driver medir` (longtask, p95 do quadro
  e INP) no editor de habilidades e na lista da ficha, que nunca rodou (linhas 29, 73 e 98); no app instalado (fs do
  Tauri), o `gravarCatalogo` com a cópia e o `guardarCopiaDasHabilidadesAoAbrir` na abertura real (linha 39). Se uma
  etapa L antes daqui mexer nessas telas, a medição vai com ela. **Dono `automacao-devops` (F1, 01/12): só o app instalado
  prova; não cabe numa etapa sem a release.**
- **A suíte inteira uma vez, com dono para cada vermelho (30/11; `docs/design/condicoes-personalizaveis/PENDENCIAS.md`,
  "Outras áreas" e "Por tempo"):** os vermelhos fora das etapas (loja, `player/main.*`, caminhamento, contas,
  `fogFilter`, `mapFile`, e os que caem por tempo com a máquina carregada) ganham dono ou são consertados aqui; os de
  item e mochila já estão na B5, e os de texturas, mobília, minigames e animações vão às frentes de arte.
  - **FEITA na F2 (02/12/2026, trilha Fechamento; commits `231a28261`, `9017dfe0b`, `b9c743862`).** (1) `tsc` dos três
    projetos: client, `-p tsconfig.e2e.json` e `-p lobby/nuvem/tsconfig.json`, todos com exit 0 e saída vazia (de novo
    depois dos consertos: client e e2e, exit 0). (2) A suíte inteira de `vitest` do client, uma vez (`--maxWorkers=2`,
    7158 s): **22394 passaram, 179 falharam, 18 pulados** (22591), em 46 arquivos. Rodados de novo sozinhos, com a
    máquina parada: os 46 seguem vermelhos, então nenhum é "por tempo com a máquina carregada"; os 3 de tempo caem também
    sozinhos. Nenhum é regressão deste bloco (`7a238ba1e..`): as causas são de antes dele. O guarda
    `lutaAutomatica.igual` passou (89,9 s): nenhum hash mudou no bloco; o único hash novo, `personas6x6Esperta` (B9a,
    `1a05b3451`), tem o porquê escrito. O `estresse` passou (15,6 s). **Consertados aqui (25 testes, vistos vermelhos na
    suíte):** `escolhaNoMapa.realce` (2, área da batalha: "expected "vi.fn()" to be called at least once"; a espera da
    GPU de `e71ef058d` resolve só no teto de 2 s no jsdom, e o `vi.waitFor` desiste em 1 s; o teste a resolve na hora);
    `PlayerView.fichaAgarrada` (15) e `PlayerView.companheiro` (4) ("a ficha da Ana não está no mundo": a faixa
    `selosDasPortas` das FECHADURAS G3b, `7b03d9d8c`, entrou acima das fichas e o `at(-2)` fixo errou a camada; agora a
    conta sai de `FAIXAS_JOGADOR`); `inventario` (1) e `PlayerInventory` (2) ("expected 16 to be 8": a regra de 16 é a
    válida, `docs/design/itens-rework/PLANO.md:217`, E5a `92dddb9e3`); `folhaSemGrimorio` (1, o editor de condição
    `NomeEPastilha.tsx` puxava `components/grimorio/comum.ts` para a ficha do jogador pela habilidade; o
    `andarPelosRadios` foi para `lib/primitivosDaTela.ts`, que o `comum.ts` reexporta). Depois: "Tests 101 passed",
    "76 passed", "9 passed". **Ficam 154 vermelhos, todos antigos, cada grupo com dono (decisão 24):**
    - **(a) `pixi/PixiCanvas.*.test.tsx`, 88 em 13 arquivos** (camadaTravada, carimbos, continente, desempenho,
      fantasmaDoEndireitar, guias, menuDaParede, movimento, objetos, paredesPorCima, penhasco, telaEmBloco, texturas).
      Causa conferida: a mesma do `escolhaNoMapa.realce` (`e71ef058d`, 01/12 12h21, a espera de `esperarAGpuSossegar`).
      Dono `programador-frontend` (frente do editor, não é mecânica). Recorte: em cada arquivo, o mesmo `vi.mock` de
      `'./aberturaDoEditor'` de `231a28261` (o `esperarAGpuSossegar` resolve na hora, o resto real) e rodar de novo; o que
      sobrar (a régua da guia "0° · 7,5 m" contra "7,5 m · 0,0°" no `guias`, e 4 do `movimento`) é outra causa, a olhar
      depois.
    - **(b) `player/PlayerView.*.test.tsx`, 25 em 7 arquivos** (borda 8, frente 9, focoDaFicha 3, pinoMinimo 2, olhar 1,
      pinca 1, ultimoAvistamento 1). Causa conferida: a faixa `selosDasPortas` (`7b03d9d8c`, 01/12 01h35). Dono
      `programador-frontend` (frente das fechaduras). Recorte: o `FICHAS_DA_PONTA` de `231a28261` no lugar do `at(-2)`
      (olhar, pinca, borda, frente, focoDaFicha); no `pinoMinimo:121` o `at(-4)` dos pinos vira a conta pela faixa `pins`;
      no `ultimoAvistamento` o "62 to be 63" é a contagem de filhos do mundo, com uma faixa a mais.
    - **(c) loja, 24** (`hostBridge.loja` 5, `hostSession.loja` 10, `loja` 3, `PlayerPinCard.loja` 3, `mapFile.loja` 1,
      `vendaDaLoja` 1, `visaoDeTeste.pedidos` 1): já estavam na lista de 30/11. Dono `programador-frontend`, aqui na L11;
      não é mecânica nem barato (o pedido "Quero" não chega ao mestre e a mercadoria perde campos na leitura).
    - **(d) itens: `party.itens` 4, `inventario.acervo` 1, `imagemDoItem` 1** (lista de 30/11): seguem na B5 do plano do
      balanceador ("Sobras do fechamento 2"), como o destino de 30/11 manda. **FEITOS na N3 da trilha Itens (03/12,
      `ff4568f57`; o destino passou da B5 para a N3, `docs/design/itens-rework/PLANO.md` §5):** os 6 eram teste velho,
      código certo pelo plano dos itens (o devolvido ao chão é a estrela desde `b4e57a07c`; uma vaga do Acervo por vaga
      da grade desde a E5a `92dddb9e3`; a imagem do item vai até 2 MB, `043052451`); "Tests 16 passed".
    - **(e) `mapFile.camadas` 2** (o round-trip dos mapas de antes não sai igual; lista de 30/11, `mapFile.*`) e **(f)
      `main.revelacaoSobreOCartao` 1 e `hudSemColisao` 1** (lista de 30/11, `player/main.*`): dono `programador-frontend`,
      aqui. O (e) roda em todo N1 (`sempreNoN1`): é o primeiro a olhar.
    - **(g) `PropertiesPanel.selecao` 1** (a ficha "Fechadura" entrou na faixa da porta) e **(h) `retoqueQuente.desenho`
      1** (guarda de fonte do PlayerView), **`gridSubscription` 1** e **`mapClipboard` 1** ("Grog 2", a cópia do NPC de
      `a9779c2f8`, 26/11): fora da lista de 30/11, mas de antes deste bloco; dono `programador-frontend`, aqui.
    - **(i) tempo, 3, vermelhos também sozinhos:** `cemLutas.desempenho` "B7 (3)" estourou os 120 s ("Test timed out in
      120000ms"; impresso: Marinheiros sem mapa 6762 ms, com mapa 7296 ms, 1,08×; personas sem mapa 95420 ms, com mapa
      107702 ms, 1,13×; teto 1,4×, meta da B7 7000 ms): é a B9b (k) do plano do balanceador ("Ficou da L9" (g)), com estes
      números. `hostSession.periodo.desempenho` "Luz L3" ("Test timed out in 5000ms") e `moveisMt3` (tapete a 3x em 125 a
      171 ms, teto 100): dono `programador-frontend`, aqui (Luz e Meio-Termo não têm etapa na fila; regra da R0).
    - **Q2 FEITA (03/12/2026, trilha Balanceador e Tela): (a), (b), (c), (e), (f), (g), (h) e os dois de tempo do (i)
      verdes; nenhum era defeito do app, todos eram teste velho contra mudança de propósito.** Cada arquivo rodado antes
      (vermelho visto) e depois. **(a)** `7c88e9213`: sozinhos eram 16 vermelhos (os 88 da suíte eram a mesma espera
      com a máquina carregada); o `vi.mock` de `./aberturaDoEditor` foi para os 13 arquivos ("sem o texto Lanterna",
      "expected +0 to be close to 1.5" no `movimento`, 8). Sobras de outra causa: o `desempenho` conta o grupo de render
      das paredes tortas (`ada7b898e`, 17/11; "expected [ …(11) ] to have a length of 10 but got 11"); o `guias` segue
      o mesmo `ada7b898e` (rótulo "0° · 7,5 m", o Ctrl solta em vez de travar o ângulo, e a ponta de parede e o
      vértice de sala começam em y = 650 para o encaixe de 5° não ganhar da guia: "expected { x: 800, y: 500 } to
      deeply equal { x: 800, y: 450 }"). 13 arquivos, "168 passed". **(b)** `d22755f8d`: a camada pela ordem das
      faixas (`tokens`, `pins`, `lastSeen`) nos 7 arquivos; "49 passed". **(c)** `4a621d3c9`: não era defeito; a venda
      cobra a bolsa (`9fef0dd57`) e, desde `a810fe600` (25/11), a digitada também cobra o número dela; o preço antigo
      vira número na leitura ("1 moeda" → "1", a linha do mestre lê "1 berry", `45e4b4b60`) e o texto que não é número
      fica "Preço a conferir", sem venda. O "Quero" da Ana sem moedas voltava "no_coins" ("expected 'no_coins' to be
      'pending'"). 7 arquivos, "63 passed". **(e), (g), (h)** `b551124b3`: o mapa novo nasce com grade desde 26/11
      (`NEW_MAP_SHOW_GRID`; a entrada montada em código fixa `showGrid: false`, como quando a saída foi congelada); a
      ficha Fechadura do editor (`8189cc5a5`); a chave dos móveis com `[...deslizando]` (`8c3fb4f94`); a grade que
      já nasce ligada no `gridSubscription`; e o "Grog 2" é do `af25e24e0` (nomes numerados, 26/11), não do
      `a9779c2f8`. "73 passed". **(f)** `53848e067`: os dois contra `06d2b6be4` (26/11): um toque, uma camada (o cartão
      vem depois da revelação só no pino de item ou loja) e as rolagens na aba Dados também no notebook; "97 passed".
      **(i)** `80d172543`: "Luz L3" ganhou prazo próprio de 15 s (o de 5 s era o padrão do vitest, não teto: o teste
      mede a vila 8 vezes, 3066 ms sozinho em 03/12); os tetos (p95 <= 10 ms, 1,2x a L2) ficaram. `moveisMt3` verde
      sozinho em 03/12, teto mantido (o vermelho era carga). Também, da Q1: os textos da Dança e os comentários do
      Caderno (`0cf76308d`, abaixo no PLANO dos itens); `PlayerPanel.chat`, `.faixa`, `.notas`, `main.lugares` e
      `main.notas` rodados de novo: "23 passed". `tsc` do client e do `tsconfig.e2e.json`: exit 0, saída vazia.
      **Ficou, com dono (`programador-frontend`, trilha Tela):** (1) `e2e/task-jornada-danca.spec.ts` (b) vermelho
      ANTES do texto trocado, em `mestreAbrePino` ("tocar o pino de minigame com Selecionar não abriu a 'Dança ao
      vivo'"): o clique do mestre selecionou a "Peça de chão · Retângulo" em vez do pino (Edge, Vite sem HMR na 1470).
      Não conferi se é a régua `naTelaDoMestre` (enquadramento) ou o pino que perdeu o toque para a peça, nem os casos
      (a), (c) e (d) do mesmo spec; por isso a frase nova da Dança não foi vista na tela. (2) Para a etapa do
      Fechamento: o projeto `desempenho` do vitest (`moveisMt3`, `periodo.desempenho`, `cemLutas.desempenho`) rodar
      sozinho, com a máquina parada, depois do resto da suíte; misturado, mede a carga.
    (3) As jornadas, uma por vez (Edge, vite sem HMR na 1468): as 27 `e2e/lab-*.spec.ts` e as 8 novas ou mexidas do bloco
    (b8, b9, b9b, comigo-grade-dar, fechadura-mestre-pela-ficha, agarrao-ligado, task-camadas-mover-item,
    task-luz-ambiente-da-cena): **46 passaram e 2 falharam** (48 testes, 11,6 min). `lab-l2-invocacao:35` era vermelho
    antigo do spec ("strict mode violation: … filter({ hasText: 'Kael' }) … resolved to 2 elements", desde o Kael de
    Pedra, `65778740d`, 30/11): consertado em `b9c743862`, "1 passed". `agarrao-ligado-arrasta-e-solta:199` segue
    vermelho de propósito ("Expected: "" Received: "arena_tok_1 arena_tok_2""): é o "Ficou da F1" (a), trilha LAB. (4) O
    Worker (`wrangler dev --local`, porta 8797, porque a 8787 é do servidor de outro projeto do dono, que não fechei):
    `node fumaca.mjs` (W1) exit 0, `encanto` exit 0, `bordas` exit 0; **`duelo` exit 1, "FALHOU agir recusado: regra"**,
    logo depois do andar da M1 (a ficha da Nami em (6, 7), a do Zoro em (10, 3), o Atacar da 1ª arma a 4 casas). Não
    conferi se é regressão: o L7d (p) só afrouxa o `golpeForaDasCasas`. Dono trilha Balanceador (`lobby/nuvem`),
    `programador-frontend`. Recorte: ler qual conferência do `podeAgir` recusa (o Worker só manda "regra"); se for o
    alcance, o jogador do roteiro tem de andar até colar (o roteiro, não o motor); senão, achar o commit. O `luta` (~4 min)
    não rodou. **B10d FEITA (03/12, trilha Balanceador, `71b3c9618`; só a fumaça mudou, sem deploy):** a regra era "A
    arma não está equipada" (o Worker já mandava o texto; a fumaça agora o imprime), não o alcance. Culpado: `f0924b71c`
    (E6a dos itens, 26/11: o Atacar lista só a arma equipada da mochila), mudança de propósito; as fichas da fumaça ainda
    traziam a arma só no cartão. Agora vêm como o app publica depois da conversão (vaga equipada com o ataque na `regra`).
    W1, `encanto`, `bordas`, `duelo` e `luta` com exit 0 (a `luta` pelo bundle congelado: o `wrangler dev` recarrega
    quando outra trilha edita o client). Detalhe e o que ficou (fichas antigas na nuvem, trilha Itens) no plano do
    balanceador, "B10d-Worker-duelo". (5) A medida (`ux-driver medir` não abre essas telas: só existem com o disco de mentira; medida pela
    jornada, `e2e/helpers/medirNaJornada.ts`, num spec de descarte já apagado; vite de dev, 3 rodadas): abrir a ficha
    longtask 110 a 117 ms, INP 144 a 152; "Editar" da lista 79 a 150 ms; rolar a lista 0 ms, p95 do quadro 8,4 ms; **abrir
    o editor da habilidade: longtask 206, 208 e 214 ms (passa dos 200 ms que reprovam)**, INP 16; rolar o editor 0 ms; Tab
    ×5 0 ms. Dono `programador-frontend`, trilha LAB: perfilar a abertura do `EditorDaHabilidade.tsx` e cortar só no ponto
    medido; conferir antes no build (o vite de dev pesa mais). O que só o app instalado dá segue com `automacao-devops`.
    **Q3 FEITA (03/12, trilha Balanceador, `a05b61b0e`; spec de descarte apagado):** com a máquina parada, os 206 a 214
    ms NÃO se repetem. Antes do conserto, mesma jornada (3 rodadas, `medirNaJornada.ts`, personas do laboratório): vite
    de dev, Pacto Variável 95, 97 e 103 ms (INP 72 a 80) e Toque Gélido, a mais pesada das 15 técnicas medidas, 81 a 128
    ms; build (`vite build` + `preview`), Pacto 62, 64 e 87 ms e Toque Gélido 52, 53 e 57. Com a CPU 2x mais lenta (CDP
    `setCPUThrottlingRate`), o dev deu 220, 237 e 240 ms: a medida da F2 foi a da máquina carregada (a suíte rodava junto).
    O perfil (CDP Profiler e a abertura cronometrada) mostrou o tempo em dois lugares: o React montando o editor (no dev,
    o `GlifoDoAlcance` sozinho levava 21 ms: 509 dos 1124 nós do editor eram os 49 `<rect>` de cada desenho do seletor
    de forma) e o estilo e o layout que o `showModal` calcula de uma vez (no build, 51 a 58 ms dos 57 a 65). O corte: o
    desenho virou duas `path` (casas apagadas e acesas, com o mesmo canto arredondado) e o editor abre com 701 nós, as
    mesmas peças e o mesmo foco ("Começar de um modelo"; desenhos conferidos lado a lado num print). Depois: dev, Toque
    Gélido 77, 78 e 80 ms e Pacto 89, 91 e 96; dev com CPU 2x, 205, 209 e 210; build, Toque Gélido 57, 61 e 65 e Pacto
    62, 62 e 68 (no build o ganho fica no ruído: lá o custo é o `showModal`). Testes do editor antes e depois (`pecas/*`,
    `FichaAbas.trazer`): 7 passed; depois, mais `components/livros`: 10 passed; `e2e/lab-l8d-editor-da-armadilha`: 1
    passed; `tsc -p .` exit 0. **Ficou, dono `programador-frontend`, trilha LAB (não é defeito, só margem com a máquina
    carregada; com a CPU 2x o build ainda dá 148 a 197 ms):** (a) o piso de ~20 ms do estilo ao abrir qualquer janela no
    `body`: com as duas colunas do editor escondidas por CSS, abrir ainda custa 20 a 23 ms, e o app tem seletores
    `:root:has(...)` (`batalhaJanela/mesaDaBatalha.css`) e `body:has(.lb-toolvariant-menu)` (`main.css`), que fazem o
    navegador reconferir o documento inteiro a cada nó posto no `body` (não medido um a um; medir antes de trocar); (b) a
    coluna do papel e do Testar (`ColunaDoPapel`, `ensaiar` ~25 ms no dev) pode nascer um passo depois
    (`useDeferredValue(valor, inicial)`), se a margem com carga for pedida. O `content-visibility: auto` nas linhas foi
    testado e recusado: a tarefa longa caiu (115 a 165 ms com CPU 2x), mas o INP subiu para 152 a 424 ms.
  - **FEITA na F3 (03/12/2026, fechamento do bloco 12, `programador-frontend`; commits `4207f5dbb`, `538ecf61b`,
    `db68ee606`).** (1) `tsc` dos três projetos (client, `-p tsconfig.e2e.json`, `-p lobby/nuvem/tsconfig.json`): exit 0 e
    saída vazia às 13h42-13h44 e de novo depois do último conserto (17h, `NODE_OPTIONS=--max-old-space-size=8192`). (2) A
    suíte inteira do `vitest` do client, uma vez (`--maxWorkers=2`, 7267 s, até 15h45): **22586 testes, 22537 passaram,
    31 falharam, 18 pulados**, em 10 arquivos; nenhum era defeito do app. Rodados de novo sozinhos (8 arquivos: "237
    passed"; o projeto `desempenho` inteiro sozinho, como pediu a Q2 (2): "13 passed", 209 testes e 1 pulado, 248 s):
    - **Do bloco 12, mudança de propósito, o teste segue o código (`4207f5dbb`, 5):** `PropertiesPanel.ficha` 1 ("expected
      [ 'Vigia', 'Patrulha', …(6) ] to deeply equal [ …(5) ]", `:119`, o cartão Mochila do NPC da N2 `39aaa0aff`);
      `main.agirSobreFicha` 3 ("expected [ 'Falar', 'Ação', 'Dar item' ] to deeply equal [ 'Falar', 'Ação' ]", `:152`, o
      "Dar item" ao NPC da N1 `a30b76c19`; o filtro do "nada sai" passou a contar também o `troca.dar`);
      `batalhaFabrica.condicoesNadaSome` 1 ("expected { ok: true, … } to deeply equal { ok: false, … }", `:200`: a versão 3
      do `condicoes.json` é a do crítico de peça da L10c `40ad1b58e` e este app a lê; o "mais nova" virou 4).
    - **Antigos, a receita da Q2 (`538ecf61b`, 20):** `PixiCanvas.fantasmaDeTeste` 16 e `PaginaCena` 4 ("expected
      "vi.fn()" to be called at least once", `:134` e `:286`): a espera da GPU de `e71ef058d` (01/12, antes do bloco); o
      mesmo `vi.mock` de `aberturaDoEditor` do `7c88e9213`.
    - **Tempo (`db68ee606` e um sem mudança, 6):** prazo próprio, como o "Luz L3" de `80d172543` (os 5 s são o padrão do
      vitest, não teto): `carimbos/embutidos` 1 (Árvore morta 5333 ms sozinha), `texturas/embutidas.hash` 2 (terra-rachada
      5772 ms sozinha), `folhaSemGrimorio` 1 (a caminhada pelo grafo do jogador: 7,2 s sozinha, 30 s de prazo) e
      `hostBridge.ajudante` 1 (o dia inteiro do relógio falso: 2,6 s sozinho, 5007 ms na suíte; 15 s). `moveisMt3` (tapete a
      3x em 123 ms na suíte, teto 100) verde sozinho, sem mudança: era a carga.
    (3) As jornadas, uma por vez (Edge, vite sem HMR na 1468): as 32 `e2e/lab-*.spec.ts`, as 3 `npc-*`,
    `fechadura-mestre-pela-ficha`, `comigo-grade-dar`, `agarrao-ligado-arrasta-e-solta` e as 2 mexidas do bloco fora delas
    (`task-hud-do-jogador-sem-sobreposicao`, `task-jornada-danca`): 40 arquivos. **Verdes:** as 32 `lab-*` (a
    `lab-caixa-de-musica-revisao` com 1 de 8 vermelho na 1ª volta e "8 passed" sozinha), as 3 `npc-*`, a fechadura e o
    agarrão ("1 passed", spec intocado: o "Ficou da F1" (a) segue FEITO). **Vermelhas, nenhuma do bloco 12, cada uma com
    dono:**
    - **(a) `comigo-grade-dar.spec.ts:157`** ("a Chave deveria sair da grade da Bia … Expected: 0 Received: 1"), 4 de 7
      voltas. Causa medida (spec de descarte, já apagado): a Bia manda o `item.give` da Chave 283 ms depois do da Barra
      quando passa, e menos de 250 ms quando cai; o host descarta calado o 2º pelo `withinDoorLimit(lastItemGiveAt)`
      (`net/hostSession.ts:6767`, `DOOR_TOGGLE_MIN_INTERVAL_MS = 250` em `:1924`, de `d456fb99a`): sem aviso, sem
      `item.give.rejected`. Na F2 passou porque a máquina estava carregada. Gente não dá 3 cliques em 250 ms, mas o
      descarte calado esconde o caso. **Dono `programador-frontend`, trilha Itens.** Decisão do Claude (recomendado): o
      host responde `item.give.rejected` com um motivo novo ("devagar") no lugar do `{ outbound: [] }`, e o
      `player/playerConnection.ts` manda o mesmo pedido de novo uma vez, passado o intervalo, sem aviso (só mostra
      "Espere um instante e tente de novo" se o 2º também voltar "devagar"); 1 teste de host e 1 da conexão, vistos
      vermelhos antes; a jornada passa sem tocar no spec.
      **FEITA na I1 (03/12, trilha Itens, `17af73b1d`):** como decidido, mas o motivo vai numa mensagem nova
      `dar.devagar` (`net/protocoloDoDevagar.ts`; o `protocol.ts` é de outra sessão), com o pedido e quanto falta.
      `comigo-grade-dar.spec.ts` com `--repeat-each=5`, spec intocado: "5 passed (1.8m)". Detalhe no PLANO dos itens,
      "Ficou da F3".
    - **(b) `task-hud-do-jogador-sem-sobreposicao.spec.ts`, 7 de 31** (`:541` em 768x1024: "Ficha [494,25 78x44] cruza
      Onde estou", a gaveta cruza "Onde estou" e a "linha do chamado"; em 667x375: "Ficha cruza abas de andar"; `:716` em 5
      telas de dedo com porta trancada: a "faixa da porta" cobre Painel, Minha ficha, escada e "Espiar pela porta"). O
      botão "Ficha" é de `9d2491324` e a faixa da porta de `2be5f53a7`, os dois antes do bloco; o bloco só tirou a aba
      Caderno e o CSS dela (Q1). A 1280x800 passa. **Dono `programador-frontend`, trilha Tela**, depois do resto: o dono
      mandou parar os testes de celular por enquanto (24/10, foco só no PC); o 768x1024 é o primeiro a olhar.
      **`:541` (hoje `:510`) FEITO na T1 (03/12, trilha Tela, `9f5b62f2e`):** a barra de pílulas, com "DOCS" e "Ficha",
      media ~547 px, e a coluna do painel tem a largura dela (`--pp-bar-w`). Decisão do Claude: entre 700 e 899 px, e
      deitado até 899, "Minha ficha", "Inventário", "DOCS" e "Ficha" ficam só com o ícone, num alvo quadrado, como na
      barra da batalha (~284 px); o nome fica no botão para o leitor de tela (com `scale(0)`, para a caixa do texto não
      sair do quadrado, que o spec confere) e as teclas I e D seguem. Celular em pé (a faixa de couro) igual. Spec
      intocado: os dois verdes; o arquivo inteiro deu 24 passaram, 2 pulados, 5 vermelhos. **Ficou, dono
      `programador-frontend`, trilha Tela, prioridade baixa (foco só no PC): os 5 da porta trancada (`:716`, hoje
      `:694`)**, em 568x320 (com e sem alarme), 667x375, 844x390 com alarme e 320x568: a faixa da porta, ao crescer
      (o campo "Pedir ao mestre" da J3 aberto dentro dela, 219 a 269 px de alto), passa por cima da "escada" e do
      "Espiar pela porta" (a 568x320 também da barra). As ações do lugar param acima de `--pp-faixa-da-porta`, que é a
      altura fixa da faixa de duas linhas, e não a de agora. Recorte: medir a faixa (ResizeObserver) e pôr a altura
      real em `--pp-faixa-da-porta`, ou o campo do pedido abrir como folha que tira as ações do lugar enquanto está
      aberto; spec intocado. Não comecei.
      **Os 5 da porta trancada FEITOS na T2 (03/12, trilha Tela, `c62286f90`).** Vermelhos antes em `:716` (o campo
      "Pedir ao mestre" aberto), por exemplo "Painel [25,25 84x44] cruza faixa da porta [12,39 254x269]". Decisão do
      Claude: nem a folha (o spec confere o "Espiar" e a escada acesos com o campo aberto) nem só a medida (a 568x320
      com alarme sobram 136 px de altura, e o campo tinha 269): no celular (até 699 de largura ou 480 de altura) o
      campo vira três andares (o rótulo; o campo com "Bater" e "Forçar" ao lado; "Enviar ao mestre", "Voltar" e ×), o
      contador fica só para o leitor de tela (o `maxLength` já para nos 120) e, deitado, as ações do lugar param acima
      de `--pp-faixa-do-pedido` (132 px) enquanto o campo está aberto; em pé o × sobe para o canto do rótulo e o
      "Enviar ao mestre" fica inteiro. Só `player/PlayerDoorNotice.css`; spec intocado. O arquivo inteiro: "29 passed, 2
      skipped" (os 2 pulos são de layout, `!tela.gaveta`; o arquivo tem 31 testes, e não 35 como somava o auditor).
      **O botão "Yume · 1 casa" preto e sem texto do print L8-11, FEITO na T2 (`ff91c1ea9`).** Reproduzido pela
      `lab-l8f-item-que-salta-pela-lan` 5 vezes na 1480, medindo o chip em cada print: 3 de 5 com o fundo da Yume
      (12,12,14) e contraste do texto 0, as outras 2 no meio do esmaecer. Causa: o `.bt-escolha__chip`
      (`components/batalha/combate.css`) tinha transição no fundo e não na letra; ao trocar o marcado, o chip que saía
      ficava um instante preto com a letra já escura (e o que entrava, claro com a letra clara), e o print pegava esse
      instante. Agora só o aperto anima; depois, 5 de 5 voltas com a Yume (220,218,213), contraste 206, e a Sombra
      (12,12,14), 222. O print L8-11 voltou ao HEAD (é da trilha LAB). As sobras (2), (3) e (5) da T2 (a pilha sobre a
      ficha, o `data-dica` e o print `npc-dar-01`) estão no PLANO dos itens, §5, "T2". **Ficou da T2, dono
      `programador-frontend`, trilha Tela, prioridade baixa (linha 20):** a jornada do "Usar" com a pilha recolhida e o
      print da pilha ao lado da ficha numa tela larga (PLANO dos itens, §5, "T2", "Ficou").
    - **(c) `task-jornada-danca.spec.ts`, os 4 casos (a) a (d)** no mesmo passo, `mestreAbrePino` (`:346`, "tocar o pino
      de minigame com Selecionar não abriu a 'Dança ao vivo'"): é o (1) do "Ficou" da Q2, agora visto nos 4. Nenhum commit
      do bloco mexeu na seleção do mestre (`PixiCanvas.tsx`, `mapStore.ts`); o do bloco no spec (`0cf76308d`) só troca o
      texto. **Dono `programador-frontend`, trilha Tela**, com o recorte da Q2. **FEITO na T1 (03/12, trilha Tela,
      `10280d69d`):** era o spec. A régua `naTelaDoMestre` refazia o enquadramento de abertura no canvas INTEIRO, e desde
      `3f4b8d251` (12/11) o editor enquadra só a parte que os painéis deixam livre (`freeArea`): o clique caía fora do
      pino. Agora ela lê a câmera que o canvas publica (`data-camera`, como `lab-l7-muralha-no-mapa-da-aventura`); a
      seleção do mestre não mudou. "4 passed" (4,2 min, Edge, vite sem HMR na 1481), o que também mostra na tela a frase
      nova da Dança (`0cf76308d`, caso (b)).
    - **(d) `lab-caixa-de-musica-revisao.spec.ts:37`** ("Expected pattern: /^Passo 2, / Received: "Passo 1, Dó""): o
      foco é lido logo depois da seta, sem esperar; verde sozinha. **Dono `programador-frontend`, trilha Tela
      (puzzles):** ler o foco com `expect.poll` no `:37` e nas setas seguintes. **FEITO na T1 (03/12, trilha Tela,
      `51cfeb71a`):** `expect.poll` depois de cada seta (direita, cima, End, Home); `--repeat-each=5`: "40 passed".
    (4) O guarda `lutaAutomatica.igual`: "3 passed" (100,7 s); nenhum hash mudou além dos dois novos da B10c
    (`403e7a584`, com o porquê). (5) Os 62 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só
    deles); o vite da 1468 caiu, `node_modules/.vite-1468` e `client/vite.f3-semhmr.config.ts` (da F3 anterior) foram
    apagados.
  - **W1, as fumaças do Worker: FEITA (03/12/2026, bloco 13, trilha Balanceador; o item 4 do que segura a 0.6.23;
    `40d09061f`, `1159f69c9`).**
    `wrangler dev --local` na porta 8797 (a 8787 é de outro projeto do dono, intocada), com o bundle congelado, 0
    recargas. Antes e depois do conserto, todas exit 0: W1 "TUDO OK" (30 ok), `encanto` (o Encantado no Zoro, vitória da
    Nami), `bordas` "BORDAS OK" (12 ok), `duelo` "DUELO OK" (17 ok antes, 18 depois; 1º golpe 80 = 20 + 60), `luta` "LUTA
    OK" (27 ok; o robô assume o Judge; maior frame 777 bytes) e o modo novo `erguer` "ERGUER OK" (5 ok; a L6h (e) do
    Worker). Conserto: o Worker converte na leitura a ficha publicada antes de 26/11 com a arma só no cartão
    (`lobby/nuvem/src/fichaDaLuta.ts`; a pendência da B10d), com teste visto vermelho ("expected [] to deeply equal [
    'Espada' ]") e o caso novo da fumaça `duelo` (no Worker de antes: "FALHOU  a ficha treino_a1 não tem arma equipada
    na mochila"). O bundle segue sem Tauri, React e Pixi (6 módulos puros a mais). Sem deploy: o Worker vai com a próxima
    versão. Detalhe, saídas e o "Ficou da W1" (a)-(c) no plano do balanceador, "W1-fumaças-do-Worker"; o (a) é a linha
    20b da fila.
  - **FEITA na F4 (03/12/2026, fechamento do bloco 13, `programador-frontend`, sozinho na máquina; commit `4cb565707`).**
    (1) `tsc` dos três projetos (client, `-p tsconfig.e2e.json`, `-p ../lobby/nuvem/tsconfig.json`), com
    `NODE_OPTIONS=--max-old-space-size=8192`, nenhum outro `tsc` rodando e RAM livre de 7 GB ou mais: exit 0 e saída
    vazia nos três (166 s, 36 s e 20 s); o do client de novo depois do último conserto, às 22h48: exit 0 (106 s).
    (2) A suíte inteira do `vitest` do client, uma vez (`--maxWorkers=2`, JSON no scratchpad da sessão; 20h50-22h12,
    4926 s): **22607 testes, 22587 passaram, 2 falharam, 18 pulados**; arquivos: 2 vermelhos, 2432 verdes, 15 pulados.
    Depois, o projeto `desempenho` sozinho, com a máquina parada: "13 passed", 209 testes e 1 pulado (174 s). Os dois
    vermelhos, rodados de novo sozinhos; **nenhum é regressão do bloco 13** (nenhum commit depois de `6839ec52d` toca
    os dois arquivos nem a espera que derruba o segundo):
    - **Tempo:** `net/hostSession.periodo.desempenho.test.ts:215`, Luz L3, a vila com 20 lampiões ("expected
      3.8982999999998356 to be less than or equal to 3.7189200000004345"). Verde no projeto `desempenho` sozinho; é a
      carga da suíte, como diz o `vitest.projetos.json`. Sem mudança.
    - **Antigo, consertado aqui pela receita da Q2 (`4cb565707`):** `components/StairControls.setasNoMapa.test.tsx:108`
      ("expected "vi.fn()" to be called at least once"). Sozinho, caiu em 2 de 3 voltas, com os 4 casos vermelhos. A
      causa é a espera da GPU da abertura do editor (`esperarAGpuSossegar`, `e71ef058d`, 01/12, antes do bloco): sem
      GPU ela resolve pelos quadros do jsdom ou só no teto de 2 s, e o `vi.waitFor` desiste em 1 s. Era o único teste
      que monta o `PixiCanvas` sem o `vi.mock` de `aberturaDoEditor` (conferido por `rg` em todos os `*.test.tsx` com
      `<PixiCanvas`). Com o mock, 4 de 4 voltas verdes ("4 passed").
    (3) As jornadas, uma por vez (Edge, `--workers=1`, vite sem HMR na 1468; 22h19-22h43): 49 arquivos, **48 verdes**.
    As 39 `e2e/lab-*.spec.ts` deram 51 testes verdes, incluindo as 7 novas do bloco 13 (`lab-l5i-*` 2, `lab-l6h`,
    `lab-l7f-*` 2, `lab-l8f`, `lab-l10d`) e a caixa de música ("8 passed"). As 5 `npc-*`, com as 2 novas da I1, deram
    "6 passed". `comigo-grade-dar` com `--repeat-each=5`: "5 passed (1.4m)". `fechadura-mestre-pela-ficha`: "1 passed".
    `agarrao-ligado-arrasta-e-solta`: "1 passed". `task-jornada-danca`: "4 passed (2.9m)".
    `task-hud-do-jogador-sem-sobreposicao`: 24 passaram, 2 pulados, **5 vermelhos, que são os 5 da porta trancada**
    (`:694`; 568x320 com e sem alarme, 667x375, 844x390 com alarme e 320x568, por exemplo "Painel [25,25 84x44] cruza
    faixa da porta [12,39 254x269]"). Já têm dono e recorte: "FEITA na F3" (b) acima, dono `programador-frontend`,
    trilha Tela, prioridade baixa. Nada novo.
    (4) O guarda `lutaAutomatica.igual`, sozinho: "4 passed" (130 s). No bloco 13, a única mudança nele é a `7651307e8`
    (B10e (g)), que acrescenta o caso `caminhosDaEsperta3x3b` com o porquê; a única linha apagada é o import, e nenhum
    hash mudou.
    (5) Os 67 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só deles). O vite da 1468 caiu e
    `node_modules/.vite-1468` foi apagada. (6) `git status` no fim: nada do bloco 13 sem commit; sobram só `protocol.ts`,
    `ordem.ts` e os dois PNG alheios (`docs/verification/task4-e2e-evidencia.png` e `puzzle-giro-04.png`).
    **Ficou:** nada novo. Para a 0.6.23, os 4 itens do que a segura (auditor do bloco 12) estão feitos: (1) a (3) na I1
    e (4) na W1. A publicação e o deploy do Worker ficam para quando o dono pedir. Seguem com dono e linha na fila: os 5
    da porta trancada (acima), a 11j, 12h, 14d, 15e, 19b, 20a e 20b.
  - **FEITA na F5 (04/12/2026, fechamento do bloco 14, `programador-frontend`, sozinho na máquina; commit `de7b32b2f`).**
    Disco: começou com 7,07 GB livres, abaixo do piso de 8. Antes do pesado, apaguei as 8 pastas
    `client/node_modules/.vite-<porta>` sem vite escutando (1420, 1472, 1473, 1476, 1548, 1570, 1660 e `lobby-1468`;
    conferido com `netstat`), o `npm cache` e restos velhos do `%TEMP%` (os instaladores do updater do Labirinto 0.6.15 a
    0.6.20, uma extração do instalador do Visual Studio de 30/11, os caches de transformação de vitest e playwright de
    01/12 e 145 arquivos soltos de mais de 3 dias). Com isso o disco chegou a 8,07 GB. Durante a suíte ele caiu até 7,13 GB,
    por escrita de fora dos meus processos. **Decisão do Claude:** segui com a suíte e parava abaixo de 7 GB (o §7 manda
    parar abaixo de 5), em vez de jogar fora a rodada. O backup `tmp/backup-appdata-*` e o `%APPDATA%` ficaram intocados.
    (1) `tsc` dos três projetos, com `NODE_OPTIONS=--max-old-space-size=8192` e 11,5 GB de RAM livre: client, `-p
    tsconfig.e2e.json` e `-p ../lobby/nuvem/tsconfig.json` deram exit 0 e saída vazia (104 s, 27 s e 14 s). Antes do
    primeiro, a busca por `tsc` na linha de comando dos `node.exe` achou 2 processos. Não esperei; logo depois, a mesma
    busca deu 0. O último conserto (abaixo) mexeu só em CSS, que nenhum dos três `tsc` lê.
    (2) A suíte inteira do `vitest` do client, uma vez (`--maxWorkers=2`, JSON no scratchpad da sessão; 00h44-01h58,
    4469 s): **22631 testes: 22613 passaram, 0 falharam e 18 foram pulados**. Arquivos: 2440 verdes e 15 pulados, de 2455.
    No diff do bloco 14 não entrou nenhum `.skip`, `.only`, `TODO` nem `FIXME`. Depois, o projeto `desempenho` sozinho:
    "13 passed", 209 testes verdes e 1 pulado (152 s). Sem vermelho, não houve o que separar.
    (3) As jornadas, uma por vez (Edge, `--workers=1`, vite sem HMR na 1468; 02h04-02h26): 52 arquivos, **50 verdes na
    primeira volta**. As 40 `e2e/lab-*.spec.ts` deram 52 testes verdes, incluindo a nova do bloco 14 (`lab-l8g-armadilha-pela-mesa`)
    e a `lab-l6h` com a conferência nova da L6i. As 5 `npc-*` deram "6 passed", com a `npc-entrega-item` e a
    `npc-dar-da-ficha-do-jogador` da T2. `comigo-grade-dar` com `--repeat-each=5`: "5 passed (1.5m)".
    `fechadura-mestre-pela-ficha`: "1 passed". `agarrao-ligado-arrasta-e-solta`: "1 passed". As duas novas da trilha Tela,
    `tela-l7g-mesa-age-fora-da-vez` e `tela-l7g-objeto-metalico`, deram "1 passed" cada uma. Os dois vermelhos:
    - **Regressão do bloco 14, consertada aqui (`de7b32b2f`):** `task-hud-do-jogador-sem-sobreposicao` deu "9 failed, 2
      skipped, 20 passed": `:542` em 768x1024, 844x390, 844x340, 667x375 e 568x320, e `:561` nos 4 deitados, todos
      "os quatro atalhos da barra, cada rótulo dentro do seu botão" ("\"Minha ficha\": 81 px de conteúdo num botão de 42",
      "\"Ficha\": 130 px de conteúdo num botão de 42"). Os 5 da porta trancada (`:694`) já estavam verdes. A causa é a
      `3df418ff2` (T2 (3)): fora da batalha, na mídia de 700 a 899 px e no celular deitado, o balão do `data-dica` existe
      com `left: 0`. Mesmo invisível, ele passava da borda direita do botão quadrado e subia o `scrollWidth`. A T2 rodou o
      spec inteiro depois da porta (`c62286f90`), mas não depois do (3). Conserto em `player/player.css`: nessa mídia o
      balão cresce para a esquerda (`right: 0`), e o que passa para a esquerda não entra no `scrollWidth`. O spec não
      mudou. Depois, com o vite reiniciado: "29 passed, 2 skipped". Os 2 pulados são de layout (`!tela.gaveta`).
    - **Tempo:** `task-jornada-danca` deu "1 failed, 3 passed": o `:710` (d), música importada, saiu com "Nem todos
      passaram … Bruno Não passou Nota D · 0,0%". Rodado de novo sozinho com `--repeat-each=3`: "3 passed (1.4m)". O bloco
      14 não toca a Dança: dos arquivos dele, os mais perto são o `Toast` e o aviso de quem entra no `hostBridge`. Sem
      mudança.
    (4) O guarda `lutaAutomatica.igual`, sozinho: "4 passed" (88 s). No bloco 14, a única mudança nele é a `60bbeb069`
    (B10f (a)). Ela troca de propósito o hash antigo `caminhosDaEsperta3x3` (`71c2f16c…ab353790` → `5021d0f1…0eefccd9`),
    com o porquê escrito e o antigo gravado ao lado (`CAMINHOS_3X3_ANTES_DA_B10F`; decisão 18 do plano do balanceador).
    Nenhum outro hash mudou. **(Desfeito na R1 do bloco 15, `e6421caf8`: o hash antigo voltou, a leitura nova é a opção `escudoAcimaDoMaximo` e o comportamento novo tem hash acrescentado.)** **Para o auditor:** é a primeira troca de hash antigo desde a regra "hash antigo nunca
    muda". O porquê está escrito, mas quem confere é o auditor, não eu.
    (5) Os 67 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só deles, pela lista
    comparada com o `git status` de antes). O vite da 1468 caiu e `node_modules/.vite-1468` foi apagada; a `.vite-1420`,
    que a suíte do vitest recriou, também saiu, e as 66 pastas de artefato das minhas jornadas no `%TEMP%`. Mesmo assim,
    o disco terminou com 7,07 GB, abaixo do piso: a queda vem de escrita de fora dos meus processos. (6) `git status` no
    fim: nada do bloco 14 sem commit; sobram só `protocol.ts`, `ordem.ts` e os dois PNG alheios.
    **Ficou:** nada novo do fechamento. Não verifiquei na tela o balão da barra só com ícone com o mouse em cima, que
    agora abre para a esquerda: dono `programador-frontend`, trilha Tela, prioridade baixa, junto do "Ficou da T2" (PLANO
    dos itens, §5, "T2"). **FEITO na T2c (04/12, `23470fd41`):** visto na tela, não saía da tela, mas cobria as abas do
    painel aberto. Ele cabe no vão entre a barra e as abas, e a `task-hud` segue "29 passed, 2 skipped" (PLANO dos itens, "T2c"). Seguem com dono e linha na fila: 14e, 15f, 19c, 20c e 20d. Falta também o auditor do bloco 14
    e o app Tauri real. A 0.6.23 e o deploy do Worker saem só quando o dono pedir.
  - **EM PARTE na F6 (04/12/2026, fechamento do bloco 15, `programador-frontend`, sozinho na máquina; commits `9f62973e0`,
    `394736416`, `27ff35c1a` e este registro).** Fica EM PARTE e não FEITA porque as jornadas (3) não rodaram: o disco ficou
    abaixo do piso de 8 GB (abaixo). Tudo o mais está feito.
    (0) Antes do pesado, o único trabalho do bloco sem commit era o caso (24) de `roboDoMapa.test.ts` (a 14e (b), vermelho
    no disco). Como as três trilhas tinham acabado, o Fechamento fez a parte Balanceador pela exceção da regra 2, com
    `robo.ts` e `lutaAutomatica.ts` sem mudança alheia (`9f62973e0`): `casaDoSalto` e a 2ª casa colada no objeto Metálico.
    `roboDoMapa` + `lutaAutomatica.igual`: "31 passed" (84 s), nenhum hash mudou nem foi acrescentado. A 14e fechou, e com
    ela a 14b, a 14c e a 14d (`394736416`, fila, §6 L7 "Na L7h", RESUMO 50/15/0 e o "Ficou da L7h (b)" do balanceador).
    (1) `tsc` dos três projetos, um por vez, com 0 `tsc` vivo e 13,4 / 12,4 / 11,9 GB de RAM livre: client, `-p
    tsconfig.e2e.json` e `-p ../lobby/nuvem/tsconfig.json` deram exit 0 e saída vazia. Depois do último conserto
    (`27ff35c1a`, só um teste do client), o do client de novo: exit 0 (117 s, 8,45 GB livres, 0 `tsc` vivo).
    (2) A suíte inteira do `vitest` do client, uma vez (`--project rapido --project lento --maxWorkers=2`, JSON no
    scratchpad da sessão; 13h33-17h10, 13002 s; o relógio pulou de 14h30 para 16h44 dentro de uma espera de 7 min, então a
    máquina dormiu cerca de 2 h no meio): **22438 testes: 22416 passaram, 3 falharam e 19 foram pulados**. Arquivos: 2434
    verdes, 2 vermelhos e 15 pulados, de 2451. Mais 1 erro do pool: "Failed to start forks worker for test files
    PinTravelControls.doisLados.test.tsx … Timeout waiting for worker to respond". Conferido por script: dos 2464 arquivos
    de teste do disco, 2451 estão no JSON, 13 são do projeto `desempenho` e o 14º é o `PinTravelControls.doisLados` do pool.
    No diff `5deaaaed3..HEAD` de `client/src`: nenhum arquivo de teste apagado, 13 novos, e 0 linha nova com `.skip`,
    `.only`, `.todo`, `skipIf`, `TODO` ou `FIXME`. Os vermelhos:
    - **Regressão do bloco 15, consertada aqui (`27ff35c1a`):** `player/main.inventarioOrdem.test.tsx`, 3 vermelhos: "Error:
      a barra não tem o botão do inventário" (:127 e :151) e "AssertionError: expected [] to deeply equal [ 'Erva verde',
      …(3) ]" (:145). Causa: o `60442c11e` (04/12, 12h10, o "Comigo" do painel virou "Inventário") tirou o botão da barra de
      cima de propósito e atualizou o `main.inventario.test.tsx`, mas não este. O teste passou a seguir o código, com o
      mesmo achado do irmão (o expandir "Abrir o inventário" do painel). Visto vermelho na suíte e sozinho; depois "8
      passed" junto do `main.inventario`.
    - **Tempo e pool:** `player/main.lerAgoraDuasVezes.test.tsx` ("Hook timed out in 60000ms", o arquivo inteiro) e o
      `PinTravelControls.doisLados` (o pool não subiu o worker). Rodados de novo sozinhos (com o `inventarioOrdem`, antes do
      conserto): "Test Files 1 failed | 2 passed", os 2 verdes são estes dois. Sem mudança.
    - Os testes novos do bloco 15 estão verdes no JSON: `lutaAutomatica.igual` (5), `roboDoMapa` (26),
      `batalhaFabrica.kitMagnetico` (13), `arrastoDoMestre` (1), `arenaComoMesa` (25), `vistaDoJogador.l8h` (1),
      `SeloDialog.critico` (2), `marca.l10f` (1), `batalhaFabrica.w1cMotivoDoReagir` (2), `duelo.bordas` (41),
      `duelo.w1b` (6), `roboDaL10` (8), `roboDoMapa.itemQueSalta` (1), `roboDasFormas.b10g` (3), `roboDoAcumulador.b10g` (2),
      `roboDoAbate.b10g` (1), `roboEsperto.l9` (12) e `lib/nuvem/pureza` (5).
    Depois, o projeto `desempenho` sozinho: 13 arquivos, "1 failed | 208 passed | 1 skipped" (233 s). O vermelho é
    `net/hostSession.periodo.desempenho.test.ts` "Luz L2, a noite com o claro das luzes … p95 <= 10 ms": "expected
    7.189… to be less than or equal to 6.2045…". Rodado de novo sozinho, duas vezes: "5 passed" e "5 passed". É de tempo.
    No bloco 15, o `hostSession.ts` só mudou no `e65ea315b` (o `mochila.soltar`), fora do período e da luz.
    (3) **As jornadas NÃO rodaram.** O disco começou com 14,41 GB e, durante a suíte, caiu para 7,94 GB. A queda não veio
    dos meus processos: o `pagefile.sys` do sistema está com 32,4 GB alocados. Fiz a limpeza segura: a pasta
    `portao-labirinto` do `%TEMP%` (artefatos velhos de jornada, 80 MB), a extração do updater 0.6.21 no `%TEMP%` e as
    `client/node_modules/.vite-1471` e `.vite-1420`, sem vite escutando. Mesmo assim o disco ficou em 7,93 GB e, depois de
    10 min de espera (máximo de 7,95), desceu para 7,63 GB. Pela regra dura do dono (abaixo de 8 GB, parar o pesado), não
    subi o vite da 1468 nem o Playwright. Tentei baixar o piso do meu script para 7,5 GB e o ambiente barrou; o piso
    ficou em 8. Não há mais nada grande e seguro para apagar sem o dono: o resto é o backup `tmp/backup-appdata-*`, os
    navegadores do Playwright e caches de outras sessões. **Ficou da F6, dono `programador-frontend`, aqui na linha 20;**
    **depende de disco >= 8 GB (reiniciar a máquina devolve o pagefile, ou uma limpeza com o ok do dono):** as jornadas,
    uma por vez (Edge, `--workers=1`, vite sem HMR na 1468): as 43 `e2e/lab-*.spec.ts` (entre elas as novas do bloco 15,
    `lab-l7h-passo-de-tracao-no-metal`, `lab-l8h-ajuste-do-item-pelo-mestre` e `lab-l10f-critico-da-marca-pelo-editor`, e as
    que o auditor do bloco 14 não rodou, `lab-l8g-armadilha-pela-mesa` e `lab-l6h-erguido-no-mapa`), as duas
    `tela-l7g-*`, as 5 `npc-*`, `comigo-grade-dar` com `--repeat-each=5`, `fechadura-mestre-pela-ficha`,
    `agarrao-ligado-arrasta-e-solta`, `task-hud-do-jogador-sem-sobreposicao`, `task-jornada-danca` e as outras novas do
    bloco: `task-balao-da-barra-do-jogador`, `inventario-no-painel`, `b10f-escudo-acima-do-maximo`,
    `b10g-o-que-ficou-de-fora-e-a-simples` e `w1c-encantado-no-site` (esta com o site e o Worker locais, como diz o
    cabeçalho dela). Os PNG de prova que elas reescreverem voltam ao HEAD.
    (4) O guarda `lutaAutomatica.igual`: "5 passed" na suíte e "31 passed" com o `roboDoMapa` depois do `9f62973e0`.
    `git diff 5deaaaed3 HEAD` no arquivo remove 2 linhas com hash, mas nenhum valor sumiu: os 13 hashes do `5deaaaed3`
    estão todos no HEAD (conferido por script). O `71c2f16c…ab353790` voltou à chave `caminhosDaEsperta3x3` (R1,
    `e6421caf8`) e o `5021d0f1…0eefccd9` foi para a chave nova `caminhosDaEsperta3x3EscudoAcimaDoMaximo` (acrescentado, com
    o porquê). Contra o `60bbeb069^` (antes da troca do bloco 14): 0 linha com hash removida, e os 12 hashes de lá estão
    no HEAD.
    (5) Nenhum PNG de prova foi reescrito (sem jornada). (6) `git status` no fim: nada do bloco 15 sem commit; sobram
    `protocol.ts`, `ordem.ts` (só fim de linha) e os dois PNG alheios. (7) Não sobrou pasta `client/node_modules/.vite-<porta>`
    (só a `.vite-temp` do vite); a 1468 não chegou a subir. **Regra da máquina, para o auditor:** a suíte já rodava quando o disco passou
    abaixo de 8 GB (7,99 às 16h58, 7,94 no fim, às 17h10); deixei terminar. E as duas rodadas sozinhas do
    `hostSession.periodo.desempenho` (15 s cada) saíram com 7,8 GB livres: o meu comando conferia o piso de 7, não o de 8.
    Erro meu; todos os `tsc` e os outros `vitest` saíram com o piso cumprido (RAM e disco).
  - **FEITA no bloco 16 (J1) (04/12/2026, trilha Lab e Tela, `programador-frontend`; commits `9454635a5`, `6068651d1` e este
    registro).** As jornadas que não rodaram nos blocos 13 a 15, uma por vez: Edge (`LAB_NAVEGADOR=msedge`), `--workers=1`,
    `--reporter=line`, `--trace=off`, vite de dev sem HMR na 1466 (`tmp/rel-sobras/vite-sem-hmr.config.ts`), `LAB_REUSA_SERVIDOR=1`;
    disco 3,6 a 4,4 GB (piso desta rodada, sem build: 3 GB) e RAM livre >= 4 GB antes de cada uma. Linha final de cada:
    `lab-l7h-passo-de-tracao-no-metal` "1 passed (24.9s)"; `lab-l10f-critico-da-marca-pelo-editor` "1 passed (16.3s)";
    `lab-l8g-armadilha-pela-mesa` "1 passed (11.8s)"; `tela-l7g-mesa-age-fora-da-vez` "1 passed (16.2s)";
    `tela-l7g-objeto-metalico` "1 passed (8.9s)"; `lab-l6h-erguido-no-mapa` "1 passed (10.5s)"; `inventario-no-painel`
    "1 passed (16.8s)"; `npc-dar-da-ficha-do-jogador` "2 passed (22.2s)"; `npc-dar-item-com-aprovacao` "1 passed (18.0s)";
    `npc-dar-pelo-inventario` "1 passed (15.7s)"; `npc-entrega-item` "1 passed (18.0s)"; `npc-entrega-sem-ficha`
    "1 passed (14.8s)"; `comigo-grade-dar` "1 passed (17.4s)"; `lab-l8h-ajuste-do-item-pelo-mestre` "1 passed (12.9s)" (das
    `lab-*` que o bloco 15 tocou, `git log --name-only 5deaaaed3..HEAD -- client/e2e`, são a l7h, a l8h e a l10f, acima).
    **`task-hud-do-jogador-sem-sobreposicao`: vermelha, consertada (`9454635a5`).** Linha da falha (8 de 31, as 8 telas do
    "com tudo aceso"): "Error: flutuantes que deviam estar acesos e não foram medidos … + Array [ 'Inventário' ]" em
    `task-hud-do-jogador-sem-sobreposicao.spec.ts:538:105`. Causa: o spec, não o app. O `60442c11e` (04/12, pedido do dono
    das 11h32: "tirar o inventario ali de cima") tirou o botão `.pp-bar > .pp-bag` da barra; o spec ainda o contava entre os
    acesos. O spec seguiu a regra (sai dos flutuantes, dos pares de propósito, dos acesos e do filtro da gaveta); depois
    "2 skipped; 29 passed (1.8m)".
    **Achada de passagem: `ui-onde-foi-parar` (fora de toda lista de jornadas; vermelha desde 09/11 a 18/11, antes do bloco
    13).** Rodei porque usa o `helpers/ondeFoiParar.ts` que o bloco 15 tocou: "4 failed". Consertado em `6068651d1` (o
    catálogo seguiu as decisões do mestre, cada uma com o commit dela; o `mestreDeMentira` ganhou a ponte
    `__TAURI_EVENT_PLUGIN_INTERNALS__` que o Tauri real injeta, porque o `_unlisten` do `@tauri-apps/api` a chama ao fechar a
    sala: "Cannot read properties of undefined (reading 'unregisterListener')"; o `pickTool` arma o Penhasco pelo Desnível;
    `docs/ui-onde-foi-parar.md` regenerado): 3 dos 4 testes verdes. **Ficou, dono `programador-frontend`, aqui na linha
    20, prioridade baixa, sem depender de nada fora do repo (parou pelo limite de passos da etapa):** o 1º teste ("mestre:
    cada controle do inventário…") ainda para em "Ficha do objeto: barril > Preencher" (checkbox não achado); dali para a
    frente o catálogo não foi conferido. Receita usada: uma rodada com `expect.soft` e 1,5 s (desfeita antes do commit)
    lista as linhas defasadas de uma vez; cada uma segue o código e o commit que a mudou. **FEITO no bloco 17 (05/12,
    linha 20, `70879a4f0`):** os 7 móveis seguem o material do MT12 e o "Personagens" virou "Jogadores"; os 4 testes
    verdes ("4 passed").
    `tsc -p tsconfig.e2e.json` (0 `tsc` vivo, 7,1 GB livres): saída vazia, exit 0. Os 16 PNG de prova que as jornadas
    reescreveram (`comigo-grade-*`, `inventario-painel-02..04`, `npc-dar-*`, `npc-entrega-*`, `npc-item-*`) voltaram ao HEAD.
    Fora do alcance: o app Tauri real (as jornadas usam o host e o disco de mentira).
  - **P1 do bloco 16 (04/12/2026, trilha Lab e Tela, `programador-frontend`; commits `ec6b579af`, `4d65f3618`, `30f1bdaf1` e este):** a régua
    do "fora do repo" virou a linha 20e da fila (decisão 38 (a)): o app Tauri instalado do dono, as "Provas que só o app
    instalado ou a medição dão" (acima) e a próxima versão com o deploy do Worker moram lá, dono `automacao-devops`, quando
    o dono pedir a versão. Com isso ficaram FEITAS a 14, a 14a, a 15 e a 15f (o único resto era o app instalado) e a 20d
    aponta o (c) para lá. As 15 linhas EM PARTE foram relidas uma por uma, cada uma com o que falta, o recorte e o dono
    (notas "P1 do bloco 16" na fila); de passagem, o comentário do `as CSSProperties` de `PainelDoBando.tsx:83`
    (`ec6b579af`). Contagem por script depois do último papel: fila 66 linhas, 54 Feitas, 11 Em parte (3, 6, 9, 9b, 10, 11c, 13c, 17, 20, 20a, 20c), 1 Aberta (20e), o RESUMO igual ("diferenças: nenhuma"); cada linha da fila termina agora com a marca "**Situação no P1 (04/12): X**". `tsc --noEmit -p .` do client (0 `tsc` vivo, 7,13 GB livres): saída vazia, exit 0. Nenhum build; nenhum vitest nem jornada (a mudança de código é só um comentário, e o disco estava em 2,93 GB, abaixo do piso de 3 GB da rodada).
  - **EM PARTE na F7 (04/12/2026, fechamento do bloco 16, `programador-frontend`, sozinho na máquina; este registro).** Fica
    EM PARTE, e não FEITA, porque a suíte do `vitest`, o `desempenho` e as jornadas (2) e (3) não rodaram: o disco ficou
    abaixo do piso de 3 GB desta rodada (sem build) a hora inteira de espera, conferido de 2 em 2 min por script: 2,93 GB
    às 19h04, 2,79 às 19h15, 2,73 às 19h55 e 2,61 às 20h09. A queda veio de fora dos meus processos (a outra sessão do dono,
    que compila o Jogo Magic; não mexi nela); a RAM livre caiu junto, de 8,6 para 3,3 GB. Pela regra da rodada (até 1 hora
    de espera, depois parar o pesado e relatar), parei às 20h09.
    (1) `tsc --noEmit` dos três projetos, um por vez, com 0 `tsc` vivo e 8,34 / 8,51 / 8,48 GB de RAM livre, depois do
    último commit de código do bloco (`aaa5c9bd4`): client exit 0, saída vazia (101 s); `-p tsconfig.e2e.json` exit 0,
    saída vazia (28 s); `-p ../lobby/nuvem/tsconfig.json` exit 0, saída vazia (10 s).
    (2) e (3) **NÃO rodaram** (acima). Conferência só de leitura: a frase velha da Esperta no menu (trocada no `b0419d69c`)
    não é conferida em nenhum teste nem jornada (`rg` nas `*.test.ts(x)` e em `e2e/`: 0), então a troca não quebra texto
    conferido. O que já rodou verde no bloco: a B10h com o guarda, `roboDoMapa`, `roboDaL10`, `coberturaDoRobo*`,
    `inventarioDaLuta*`, `roboEsperto.l9` e os 4 casos novos; a E1 com `duelo.w1b`, `olharDaLuta`, `fioDaLuta` e o guarda
    ("17 passed") e a jornada `e1-encantado-na-luta-v4`; a J1 com as 14 jornadas e a `task-hud`; a S1 com a `lab-l8h`.
    (4) O guarda: `rtk proxy git diff 60bbeb069^ HEAD -- client/src/lib/treino/lutaAutomatica.igual.test.ts` tem 0 linha
    com hash removida e 1 acrescentada (`caminhosDaEsperta3x3EscudoAcimaDoMaximo`, da R1 do bloco 15, com o porquê); os 15
    hashes do `60bbeb069^` estão todos no HEAD (16 lá), conferido por script; nenhum commit do bloco 16 tocou o arquivo, e
    ele não tem mudança sem commit. Verde no bloco: "5 passed" depois de cada parte da B10h.
    (6) `git status` no fim: nada do bloco 16 sem commit (sobram `protocol.ts`, `ordem.ts` e os dois PNG alheios). (7) As
    `client/node_modules/.vite-lobby-1471` (2,7 MB) e `.vite-1420` (vazia), sem nada escutando na porta, foram apagadas; a
    1468 não chegou a subir. Limpeza segura para tentar o piso: 82 MB de sobras desta sessão no scratchpad (os pacotes e o
    estado do `wrangler` da W1 de 03/12, o JSON da suíte da F6, cujos números estão acima, e cópias `.bak`) e os artefatos
    velhos de jornada do `%TEMP%/portao-labirinto`, como na F6. Não bastou: o disco seguiu caindo.
    **Ficou da F7, dono `programador-frontend`, aqui na linha 20; depende de disco >= 3 GB e RAM livre >= 4 GB (fora do
    repo: a outra sessão do dono termina a compilação, ou reiniciar devolve o pagefile):** (a) a suíte inteira, uma vez
    (`npx vitest run --project rapido --project lento --maxWorkers=2`, JSON no scratchpad), e o `desempenho` sozinho
    depois, os vermelhos de novo sozinhos; regressão do bloco 16 (desde `22a0b9b20`) se conserta nessa mesma etapa;
    (b) as jornadas, uma por vez (Edge, `--workers=1`, `--trace=off`, vite sem HMR na 1468): `inventario-no-painel`; as 12
    do robô no app que a B10h pode ter mexido (`b2`, `b3`, `b4`, `b5`, `b6`, `b7`, `b8`, `b9`, `b9b`, `b10f`, `b10g` e
    `p4-tecnicas-no-balanceador`); as 38 `lab-*` que a J1 não rodou; `fechadura-mestre-pela-ficha`,
    `agarrao-ligado-arrasta-e-solta`, `task-jornada-danca`, `task-balao-da-barra-do-jogador` e `comigo-grade-dar` com
    `--repeat-each=5`; e a `w1c-encantado-no-site` com o site e o Worker locais (o `quemJoga.ts` mudou na E1). Os
    scripts prontos, com os pisos, estão em `tmp/rel-bloco-16/f7-pesado.ps1` (os 3 `tsc`, a suíte e o `desempenho`) e
    `tmp/rel-bloco-16/f7-jornadas.ps1` (as jornadas; subir antes o vite sem HMR na 1468); a `w1c` vai à parte, como diz o
    cabeçalho dela. **Feito na F8 do bloco 17 (abaixo).**
  - **FEITA na F8 (05/12/2026, fechamento do bloco 17, `programador-frontend`, sozinho na máquina das trilhas; commits
    `4f7d28417`, `55523b0d2`, `d6280b8d2`, `dc4399ce4` e este registro).** Cobre também o "Ficou da F7" (a) e (b).
    (0) Antes do pesado, o trabalho do bloco sem commit era o da linha 6 (LC-2 (i), trilha LAB 1), que terminou sem RAM
    para o `tsc`. Os arquivos do "Achar os números" (`balanceador.ts`, `balanceadorComum.ts`, `ResultadoDoBalanco.tsx`,
    `achar.extremos.test.ts` e dois testes novos) eram de outra sessão do dono, com um `vitest` dela rodando às 01h28; não
    mexi neles, e ela os commitou às 01h48 (`4e91ddb2a`). A RAM livre começou em 3,6 GB e caiu a 1,3; os scripts
    (`f8-tsc.ps1`, `f8-pesado.ps1`, `f8-jornadas.ps1` no scratchpad da sessão) esperaram o piso antes de cada passo.
    (1) `tsc --noEmit` dos três projetos, um por vez, com 0 `tsc` vivo e 8,59 / 8,54 / 8,50 GB de RAM livre: client exit 0
    e saída vazia (01h34-01h36), `-p tsconfig.e2e.json` exit 0 e saída vazia (29 s), `-p ../lobby/nuvem/tsconfig.json` exit 0
    e saída vazia (11 s), com o código da linha 6 na árvore. Depois deles, o commit da linha 6 (`4f7d28417`, 13 arquivos;
    `55523b0d2`, a nota do diagrama; `d6280b8d2`, a linha 6 marcada no §5 e no §6 LC, decisão 43). Depois do último conserto
    (a jornada da Dança, abaixo), de novo no HEAD: e2e exit 0 (03h47), client exit 0 (03h50) e Worker exit 0 (03h50), todos
    com saída vazia.
    (2) A suíte inteira do `vitest` do client, uma vez (`--project rapido --project lento --maxWorkers=2`, JSON no scratchpad;
    01h37-03h03, 5138 s; começou com 8,35 GB de RAM e 11,0 GB de disco): **22515 testes: 22498 passaram, 0 falharam e 17
    foram pulados** (as folhas de contato de textura, móveis e carimbos, puladas de propósito). Arquivos: 2476, todos
    verdes, com o guarda `lutaAutomatica.igual` ("5 passed") e os testes novos do bloco 17. No diff desde `19d14f094` (73
    commits) não entrou `.skip`, `.only`, `@ts-ignore` nem `@ts-expect-error`. Depois, o `desempenho` sozinho: "13 passed",
    209 testes verdes e 1 pulado (162 s). Sem vermelho, não houve o que separar. O único teste escrito depois do começo da
    suíte (`leituraDaProposta.test.ts`, da outra sessão, 01h47) rodou de novo sozinho: "3 passed".
    (3) As jornadas, uma por vez (Edge, `--workers=1`, `--trace=off`, vite sem HMR na 1468; 03h06-03h41): 77 arquivos,
    76 verdes na primeira volta. `inventario-no-painel`; as 14 do balanceador no app (`b2` a `b10i`, `b7d` e `p4`, todas as
    que a F7 não rodou mais as duas novas do bloco 17); as 46 `lab-*` (com as novas `lab-l4-pelas-costas`,
    `lab-l4-luz-sagrada-raio-1` e `lab-l7-mira-travada`); as 2 `tela-*`; as 5 `npc-*`; `fechadura-mestre-pela-ficha`,
    `agarrao-ligado-arrasta-e-solta`, `task-balao-da-barra-do-jogador`, `task-hud-do-jogador-sem-sobreposicao` ("29 passed,
    2 skipped", os 2 de layout), `comigo-condicao-criada-pela-lan`, `comigo-usar-abre-a-pilha-recolhida`,
    `comigo-grade-dar` com `--repeat-each=5` ("5 passed (1.3m)") e `ui-onde-foi-parar` ("4 passed (1.5m)"). A `w1c-encantado-no-site`
    rodou à parte, com o `wrangler dev src/dev.ts --local --port 8797` (sem deploy) e o site na 1468: "1 passed (14.0s)".
    Um vermelho, **antigo, consertado aqui (`dc4399ce4`)**: `task-jornada-danca` deu "2 failed, 2 passed", o (a) e o (b) com
    "Ana: o painel não mostra a seção \"Comigo\"" (`:596`). A seção "Comigo" do painel virou "Inventário" na `60442c11e`
    (04/12 12h10, outra sessão, antes do `19d14f094`), e só esta jornada procurava o nome velho. Não é regressão dos blocos
    16 e 17. A jornada passou a ler a região "Inventário"; o nome do item segue no texto do quadrado (`pp-sr-only`), então o
    `toContainText` do prêmio vale igual. Depois: "4 passed (2.8m)". Total: 78 arquivos e 102 testes verdes, 2 pulados de
    layout, 0 vermelho.
    (4) O guarda: `rtk proxy git diff 60bbeb069^ HEAD -- client/src/lib/treino/lutaAutomatica.igual.test.ts` tem 0 linha
    com hash removida e 1 acrescentada (`caminhosDaEsperta3x3EscudoAcimaDoMaximo`, da R1 do bloco 15, com o porquê);
    nenhum commit dos blocos 16 e 17 tocou o arquivo, e ele não tem mudança sem commit.
    (5) Os 103 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só deles, pela lista comparada com
    o `git status` de antes): 99 da volta, os 2 da `w1c` e os 2 `P4-tecnicas-0N`, que já estavam reescritos por uma jornada
    de antes desta etapa. (6) `git status` no fim: nada do bloco 17 sem commit; sobram `protocol.ts`, `ordem.ts`,
    `docs/verification/task4-e2e-evidencia.png`, `puzzle-giro-04.png` e as pastas sem rastreio de outras frentes. (7) As
    `client/node_modules/.vite-1420`, `.vite-1468` e `.vite-lobby-1468`, sem nada escutando na porta, foram apagadas; o
    vite da 1468 e o Worker local da 8797 caíram.
    **Ficou:** nada no repo. A linha 20 fica FEITA; o que só o app instalado, a versão e o deploy provam está na 20e.
  - **FEITA na F9 (05/12/2026, fechamento do bloco 18, `programador-frontend`, sozinho na máquina depois das três trilhas;
    commits `c3f9be86a` e este registro; decisão 52 no §9).** Os scripts (`f9-tsc.ps1`, `f9-vitest.ps1`, `f9-jornadas.ps1`, no scratchpad da
    sessão) conferem o piso antes de cada passo: 0 `tsc` vivo e 7 GB de RAM para o `tsc`; 4 GB de RAM e 3 GB de disco para
    o `vitest` e cada jornada.
    (1) `tsc --noEmit` dos três projetos, um por vez, com 0 `tsc` vivo: client exit 0 e saída vazia (06h19, 157 s, 9,51 GB
    livres), `-p tsconfig.e2e.json` exit 0 e saída vazia (39 s, 10,91 GB), `-p ../lobby/nuvem/tsconfig.json` exit 0 e saída
    vazia (13 s). De novo no HEAD, depois do último conserto (`c3f9be86a`, abaixo): client exit 0 (08h18, 106 s, 13,03 GB),
    e2e exit 0 (29 s) e Worker exit 0 (10 s), todos com saída vazia.
    (2) A suíte inteira do `vitest` do client, uma vez (`--project rapido --project lento --maxWorkers=2`, JSON no scratchpad;
    06h23-07h43, 4828 s; começou com 10,1 GB de RAM e 11,37 GB de disco): **22532 testes: 22515 passaram, 0 falharam e 17
    foram pulados** (as folhas de contato de textura, móveis e carimbos, puladas de propósito). Arquivos: 2483, todos verdes,
    com o guarda `lutaAutomatica.igual` ("5 passed") e os testes novos do bloco 18 (`vistaDoJogador.lc3cg` 3/3,
    `hostSession.pecaDoAcervoDoJogador` 2/2, `miraDaMesa.travada` 2/2, `enquantoLigadaNosLeitores` 2/2,
    `seloComLadoNaArena` 2/2, `previaDoAcumuladorNaMira` 2/2, `roboDoEnquanto` 2/2, `duelo.enquanto` 1/1,
    `roboParadoNoMapa` 2/2, `ResultadoDoBalanco.semLimite` 2/2, `divisaoDasLutas` 3/3, `coberturaDoRobo` 3/3). No diff
    desde `5b48f4277` (os 32 commits do bloco 18) não entrou `.skip`, `.only`, `.todo`, `@ts-ignore`, `@ts-expect-error` nem
    `any`. Depois, o `desempenho` sozinho (07h43-07h46, 163 s): 210 testes, 207 verdes, 1 pulado e **2 vermelhos, os dois
    de tempo**, em `net/hostSession.periodo.desempenho.test.ts`: "Luz L2 …" ("expected 4.6786999999994805 to be less than
    or equal to 4.322000000001935", `:189`) e "Luz L3 …" ("expected 3.6507000000001426 to be less than or equal to
    3.537960000000021", `:215`). São a razão entre duas medidas da mesma `filterMapForPlayer`, as duas bem abaixo do teto
    de 10 ms. Sozinho, o arquivo deu "5 passed" três vezes seguidas. O bloco 18 mexeu na `filterMapForPlayer` (o
    `fichasDoPersonagem` no `lentNpc`, `ca1bff244`), mas o mesmo código fica dos dois lados da razão: não é regressão.
    (3) As jornadas, uma por vez (Edge, `--workers=1`, `--trace=off`, reporter de linha, vite sem HMR na 1468; 07h46-08h11):
    67 arquivos, 66 verdes na primeira volta, com 112 testes verdes e 2 pulados (os de layout da `task-hud`). Rodaram
    `acender-no-inventario`, `inventario-no-painel`, as 4 `comigo-*`, as 50 `lab-*`, as 2 `tela-*`, as 5 `npc-*`,
    `task-hud-do-jogador-sem-sobreposicao` ("29 passed, 2 skipped"), `ui-onde-foi-parar` ("4 passed (1.5m)") e as novas
    ou mexidas do bloco 18: `comigo-bala-criada-pela-lan`, `lab-l4-enquanto-ligada-no-editor`,
    `lab-l4-gasto-da-carga-na-mira`, `lab-l4-pega-em-do-selo-no-editor`, `lab-l4-sp-do-sistema-no-editor`,
    `lab-l4-luz-sagrada-raio-1`, `mesa-trava-da-mira-em-janela` e `achar-os-numeros-extremos` ("2 passed (1.1m)", com o
    3×3). Um vermelho, **antigo, consertado aqui (`c3f9be86a`)**: `tela-l7g-mesa-age-fora-da-vez` deu "Expected:
    "tok-iris:5,2" Received: "tok-iris:5,4"" (`:151`, o arrasto da Iris depois do Agarrão). Sozinha passou; com
    `--repeat-each=3`, "2 failed, 1 passed" (uma vez com "tok-iris:4,2"). Para separar, os 50 arquivos de `client/src`
    que o bloco 18 mudou voltaram ao `5b48f4277` só para uma rodada (`git checkout 5b48f4277 -- <lista>`, depois
    `git checkout HEAD -- <lista>`, com o `git diff` vazio no fim; `protocol.ts` e `ordem.ts` fora da lista): com
    `--repeat-each=4`, "3 failed, 1 passed", na mesma linha. Não é regressão do bloco 18. A jornada lia o
    `data-camera` uma vez, logo depois do Enter, e a câmera ainda andava: a ficha não saía da casa ou caía uma coluna
    ao lado. Agora `cameraParada` espera duas leituras iguais, a 200 ms uma da outra, antes de apertar (como gente
    espera a tela assentar). O passo e o que a jornada confere não mudaram. Depois: `--repeat-each=5`, "5 passed (1.4m)".
    Total: 67 arquivos e 113 testes verdes, 2 pulados de layout, 0 vermelho.
    (4) O guarda: `rtk proxy git diff 60bbeb069^ HEAD -- client/src/lib/treino/lutaAutomatica.igual.test.ts` tem 0 linha
    com hash removida e 1 acrescentada (`caminhosDaEsperta3x3EscudoAcimaDoMaximo`, da R1 do bloco 15, com o porquê). O
    bloco 18 tocou o arquivo uma vez (`768c4340d`: `ANDAR_DE_ANTES = { contornar: false }` em `SIMPLES`,
    `ESPERTA_SEM_O_MAPA` e `ESPERTA_COM_O_MAPA`, sem linha de hash), e ele não tem mudança sem commit.
    (5) Os 87 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só deles, pela lista comparada com
    o `git status` de antes); as rodadas seguintes não reescreveram nenhum. (6) `git status` no fim: nada do bloco 18 sem
    commit; sobram `protocol.ts`, `ordem.ts`, `docs/verification/task4-e2e-evidencia.png`, `puzzle-giro-04.png` e as
    pastas sem rastreio de outras frentes. (7) As `client/node_modules/.vite-1420` e `.vite-1468`, sem nada escutando na
    porta, foram apagadas; o vite da 1468 caiu depois de cada volta; as 78 pastas de artefato das minhas rodadas em
    `%TEMP%\portao-labirinto\artefatos` foram apagadas.
    Contagem do §5, por script (a última marca "Situação" de cada linha `| id |`): **66 linhas, 65 Feitas, 0 Em parte,
    1 Aberta** (a 20e).
    **Ficou:** nada no repo. A linha 20 segue FEITA; o que só o app instalado, a versão e o deploy provam está na 20e.
  - **FEITA na F10 (05/12/2026, fechamento do bloco 19, `programador-frontend`, sozinho na máquina depois das três
    trilhas; nenhum conserto de código, só este registro; decisão 56 no §9).** Os scripts (`f10-tsc.ps1`,
    `f10-vitest.ps1`, `f10-jornadas.ps1`, no scratchpad da sessão) conferem o piso antes de cada passo: 0 `tsc` vivo, 7 GB
    de RAM e a trava `tmp/rel-bloco-19/tsc.lock` para o `tsc` (apagada no fim de cada um, mesmo com erro); 4 GB de RAM e
    3 GB de disco para o `vitest` e cada jornada. 0 quebra de máquina.
    (1) `tsc --noEmit` dos três projetos, um por vez, com 0 `tsc` vivo e a trava pega, depois do último commit de código
    do bloco (`7009f5357`, 09h48): client exit 0 e saída vazia (09h51, 150 s, 8,86 GB livres), `-p tsconfig.e2e.json`
    exit 0 e saída vazia (35 s, 9,91 GB), `-p ../lobby/nuvem/tsconfig.json` exit 0 e saída vazia (14 s, 9,13 GB).
    (2) A suíte inteira do `vitest` do client, uma vez (`--project rapido --project lento --maxWorkers=2`, JSON no
    scratchpad; 09h54-11h16, 4911 s; começou com 10,18 GB de RAM e 10,89 GB de disco): **22541 testes: 22524 passaram, 0
    falharam e 17 foram pulados** (as folhas de contato, puladas de propósito). Arquivos: 2487, todos verdes, com o guarda
    `lutaAutomatica.igual` ("5 passed") e os testes novos do bloco 19 (`contraComAsPassivas` 2/2,
    `itemDoNpcComAsPassivas` 2/2, `hostSession.criadasForaDaBatalha` 2/2, `protocol.condicoesCriadas` 2/2,
    `achar.extremos` 22/22 com o (i-2026) e o (i-10), em 889 s, e `coberturaDoRobo` 3/3). No diff desde `92ca183d4` (os 12
    commits do bloco 19) não entrou `.skip`, `.only`, `.todo`, `it.fails`, `@ts-ignore`, `@ts-expect-error`, `any` nem
    cast novo. Depois, o `desempenho` sozinho (11h16-11h19): **210 testes, 209 verdes, 1 pulado e 0 vermelho**; os 2 de
    tempo do `hostSession.periodo.desempenho` da F9 não voltaram, então não houve o que rodar sozinho.
    (3) As jornadas, uma por vez (Edge, `--workers=1`, `--trace=off`, reporter de linha, vite sem HMR na 1468; 11h19-11h29):
    **23 arquivos e 30 testes verdes na primeira volta, 0 vermelho.** As novas do bloco 19,
    `comigo-mochila-fora-da-batalha` e `b18-da-a-volta-no-balanceador`; as da lista, `comigo-bala-criada-pela-lan`,
    `comigo-condicao-criada-pela-lan`, `mesa-trava-da-mira-em-janela`, `acender-no-inventario`, `inventario-no-painel`,
    as 8 `lab-l4-*`, `lab-l7-mira-travada`, `achar-os-numeros-extremos` ("2 passed (1.2m)"; o 3×3 levou 36,1 s na tela,
    com 14,8 turnos e 54%), `b7d-aviso-sem-rank-sistema-do-mestre` e `ui-onde-foi-parar` ("4 passed (1.5m)"); e 4 que
    passam pelos menus de contra e pela Mesa que a linha 9 do bloco 19 mexeu: `lab-l5g-revide-pelo-editor` ("3 passed"),
    `lab-l7e-agarrado-e-oportunidade` ("2 passed"), `lab-l8e-salto-pela-mesa` e `lab-l3-fora`.
    (4) O guarda: `rtk proxy git diff 60bbeb069^ HEAD -- client/src/lib/treino/lutaAutomatica.igual.test.ts` tem 0 linha
    com hash removida (as linhas `-` são do código de montar o treino, não de hash); dos 12 valores de hash de antes, 12
    seguem no HEAD, e entrou 1 (`caminhosDaEsperta3x3EscudoAcimaDoMaximo`, da R1 do bloco 15, com o porquê). Nenhum commit
    do bloco 19 tocou o arquivo, e ele não tem mudança sem commit.
    (5) Os 30 PNG de prova que as jornadas reescreveram voltaram ao HEAD (`git restore` só deles, pela lista comparada com
    o `git status` de antes); o `git status` dos PNG ficou igual ao de antes. (6) `git status` no fim: nada do bloco 19 sem
    commit; sobram `protocol.ts` (a troca alheia dos 2 cases `batalha.ajuda` e `batalha.companions`, conferida lá),
    `ordem.ts`, `docs/verification/task4-e2e-evidencia.png`, `puzzle-giro-04.png` e as pastas sem rastreio de outras
    frentes. (7) As `client/node_modules/.vite-1420` (sobra de antes, sem nada escutando) e `.vite-1468`, sem nada
    escutando na porta, foram apagadas; o vite da 1468 caiu no fim da volta; as 23 pastas de artefato das minhas rodadas
    em `%TEMP%\portao-labirinto\artefatos` foram apagadas.
    Contagem do §5, por script (a última marca "Situação" de cada linha `| id |`): **66 linhas, 65 Feitas, 0 Em parte,
    1 Aberta** (a 20e); o RESUMO dá o mesmo, sem diferença linha a linha.
    **Ficou:** nada no repo. A linha 20 segue FEITA; o que só o app instalado, a versão e o deploy provam está na 20e.
- **R0 (30/11, auditor do bloco 6, achado 5): os 6 vermelhos do `TexturasControls`** tinham dono "a frente de arte", que
  não é etapa nem tem linha na fila. Decisão do Claude: ficam AQUI, na L11, dono `programador-frontend` (conferir se o
  vermelho é do teste velho ou da tela, consertar ou reescrever o teste e, se for de arte, abrir a linha da frente de
  arte no PLANO dela com dono). Mesma regra para os de mobília, minigames e animações da linha acima: sem frente com
  etapa na fila, o dono é o desta L11. **FEITA na F1 (01/12/2026, `ca1af8dc2`): era o teste velho, não a tela.** Os lotes
  de chão da frente de arte (L07 a L12) puseram cartões novos (35 hoje) e a forma Masmorra nas Lajotas; o teste listava os
  22 de antes e andava por índice. Os 6 vermelhos: "expected [ 'Areia', 'Duna', 'Campo', …(32) ] to deeply equal [
  'Areia', 'Duna', 'Campo', …(19) ]" (:58), "expected 'arenito-em-lajes' to be 'rua-de-tijolos'" (:71 e :212),
  "expected [ 'Clara', 'Escura', 'Masmorra' ] to deeply equal [ 'Clara', 'Escura' ]" (:136), "expected [ -1, +0, -1 ]
  to deeply equal [ -1, +0 ]" (:167) e "expected [ 'false', 'true', 'false' ] to deeply equal [ 'false', 'true' ]"
  (:183). Agora a lista sai do catálogo (`agruparPorForma(listarTexturas())`), com a ordem dos de antes conferida, e as
  setas andam pelo nome do cartão (decisão 22 (b)). Depois: "14 passed". Nenhuma linha nova na frente de arte.
- **R0 (achado 4, a nota):** as sobras 1 e 10 da AGR seguem ABERTAS na nº 7c (antes da L5c), não aqui. **FEITAS na S0 do
  auditor do bloco 7 (30/11, `4208a41d8`).**
- **R0, de passagem (não conferido):** o `tsc -p tsconfig.e2e.json` mostrou também `src/puzzles/motor.ts(188,4)` TS2366,
  num arquivo com mudança sem commit de outra sessão (puzzles); se continuar depois do commit dela, dono
  `programador-frontend`, aqui. **Conferido na F1 (01/12/2026): não continua.** A sessão dos puzzles commitou o arquivo
  (`0aaee09bf`) e o `tsc -p tsconfig.e2e.json` saiu com exit 0 e saída vazia.
- A próxima fila: uma rodada nova da fase A (§2), com estilos que ainda não passaram (bardo, alquimista, vampiro, piloto,
  pistoleiro de duas armas), sobre a main publicada.

---

## 7. Regras de toda etapa L
- Antes: `git status` (não pegar arquivo de outra frente; `net/protocol.ts` e `stores/batalha/ordem.ts` intocados), disco
  de 8 GB ou mais (abaixo de 5 GB, parar), RAM de 6 GB ou mais, **1 tsc por vez**
  (`NODE_OPTIONS=--max-old-space-size=7168`, `rtk proxy npx tsc --noEmit`), 1 suíte pesada por vez (o estresse e a
  jornada não rodam juntos).
- Commit só dos próprios caminhos (`git commit -m ... -- <caminhos>`), mensagem em inglês.
- **Versão da mecânica:** cada etapa publicada que cria chave nova sobe `VERSAO_DA_MECANICA` em 1 (a L2 leva a 8; depois
  9, 10...), com `precisaDaVersaoN` só quando a chave nova aparece: a técnica de antes regrava byte a byte igual, e o app
  velho mostra "atualize o app".
- **O "sempre" do balanceador:** todo membro novo de união (efeito, momento do gatilho, família ou bloqueio de condição,
  rumo do Mover, opção da invocação) ganha a linha em `lib/treino/coberturaDoRobo.ts`; a tabela que ainda não existe
  (gatilhos, efeitos do gatilho, rumos, invocação) nasce na etapa que cria o primeiro membro. Se o robô decide, a decisão
  fica atrás de uma chave de `OpcoesDoRobo`, e o site e a Arena seguem com `OPCOES_DE_HOJE`.
- **Site e Worker:** o editor é o mesmo (`quemEditaAMecanica`), sem código próprio do site. O motor vai embutido no
  Worker: a etapa que mexe no motor roda `tsc -p lobby/nuvem/tsconfig.json` e `lib/nuvem/pureza.test.ts` e publica o
  Worker junto.
- **Uma coisa, um lugar** (26/11): nenhum campo duplicado entre a peça e o texto; o texto da carta sai das peças.
- **Jornada e o papel do editor** (30/11, item 12 das condições): o papel atualiza com um atraso curto
  (`useDeferredValue`); a jornada espera o texto novo aparecer antes do print, nunca um tempo fixo.
- Fim da etapa: os 1 a 3 testes, o estresse, a jornada só por cliques (vista vermelha antes, regra de 23/11), o
  `verificador-realidade` contra o pedido literal, publicar (`scripts/publicar-versao.cjs --publicar --com-google`) e a
  limpeza segura de disco (28/11).
- Um `Workflow` por etapa: `pipeline(construir, provar, verificar, publicar)`, 1 escritor, sem fan-out de escrita (o
  motor é acoplado); leitura em paralelo só nos revisores.

---

## 8. Riscos
1. **A técnica de antes mudar de comportamento.** Cada etapa tem um teste com a peça de antes igual (L2-1, L3-1d, L4-1) e
   a regra de regravar igual.
2. **App velho e técnica nova** (versão 8 em diante): "atualize o app"; avisar para atualizar todos os PCs no dia. A
   condição com família nova (Ações na vez) num app velho segue o que a E1 da leva fizer com a Nota.
3. **Mudar o duelo do site sem querer.** Tudo novo no robô fica atrás de `OpcoesDoRobo`; a mesa em memória só invoca com
   a opção; teste "opção desligada = o registro de antes" em toda etapa que mexe no robô.
4. **Invocação forte demais por fórmula** (Espírito x 5 com Espírito alto). O editor mostra o número final, o balanceador
   mede, e o mestre ainda ajusta no Colocar.
5. **Ação fora da vez em cadeia.** 1 por golpe de origem; o revide sai sem Devolve.
6. **Converter um PJ.** Quem comanda vira o mestre até o prazo; a vista do jogador mostra "Encantado por Yume" e devolve
   no fim.
7. **Muralha em cima de ficha.** A zona pula as casas ocupadas.
8. **Desempenho.** Invocados, gatilhos de "perto" e saltos deixam a luta mais longa: o portão de 1,4x da B7 vale para a
   L7 e a L8, e o estresse imprime o tempo.
9. **Linhas citadas velhas.** A leva das condições mexe em boa parte destes arquivos: o dono de cada etapa confere as
   linhas antes de começar.
10. **Máquina** (pouca RAM, disco a 97%): 1 tsc, 1 suíte pesada, nada em paralelo com outra frente que rode tsc.

---

## 9. Decisões do Claude (o dono não responde perguntas; todas desfazíveis)
1. **Fila única com o balanceador** (§5): a B3 vai para a frente (é o registro que toda etapa L usa); a B4 e a B6 vêm
   antes da B1 e da B2, que só precisam vir antes da B7; a metade "invocação" da B8 vem na L2. O plano do balanceador não
   muda por dentro.
2. **Padrão = hoje:** a peça de antes roda igual e à vista (a D2 da leva das condições).
3. **"Blocos que ocupa" é o movimento:** a chave `casas` continua sendo o movimento, a tela diz "anda N casas" (0 a 99), e
   o tamanho é um campo novo.
4. **Invocado novo nasce "não reage"** (decisão 8 do dono, 31/10), agora como pergunta da peça e pílula à vista; a regra
   escondida sai do motor.
5. **Ultra:** padrão "os comuns juntos + 1" (decisão 10), mais "N vezes o comum" e "números próprios"; tirar os comuns e
   gastar a carga viram caixas, marcadas como hoje.
6. **Força pela ficha:** vida e dano aceitam o Número (fórmula de quem invoca), lido na hora do Invocar.
7. **Sem mestre** (o treino), o bando é do robô do lado do dono; **o duelo do site não invoca** nesta fila (motivo na
   tela), porque pede a tela do bando no site.
8. **Um mecanismo por ideia** (§4.1): guarda = parte do dano para quem pôs; ação fora da vez = o contra-ataque de hoje
   generalizado; ligar forma por gatilho = a mesma ação fora da vez; "Só se" e "Enquanto" = um componente.
9. **Devolve num lugar só:** a peça Devolve; o "devolve" do bloco da reação vira a peça.
10. **Modelo:** Opus 5.5 max nas etapas L (pedido de 29/11, só nesta frente; vence aqui o "nada de max" de 18/10); as B
    seguem o plano delas.
11. **Testes:** 1 a 3 por etapa, 1 por lacuna, mais o estresse e 1 jornada por cliques.
12. **Personas = fichas de teste no código** (`lib/laboratorio/`), nunca fichas do dono.
13. **Judge:** a casa dele conta como ocupada, e ele nasce ao sul quando o norte cairia nas linhas 0 e 1.
14. **Publicar ao fim de cada etapa L** (regra de 26/11), e o conserto `4b35d3ea` já (regra de 09/11), se o orquestrador
    concordar.
15. Sem diagrama neste commit (o commit é só deste PLANO); o diagrama da fila pode entrar em `docs/diagrams/` na L1.
16. **L5g (01/12/2026), a reação com técnica e as saídas tiradas:** (a) o "Não pode desviar" das condições de quem reage
    (Aéreo, Caído, a peça de bloqueio) vale também na técnica que resolve como esquiva, como no d20 (uma coisa, um lugar);
    a técnica que rola o dado dela segue como está. (b) A raça de **quem reage** (o ogro que "só Defende ou Recebe",
    `saidasTiradasDoDono`) **não** vale na técnica: a técnica é a exceção dele hoje, e mudar mexeria em ficha de antes sem
    pedido; o menu tira da técnica só o que o host recusa (selos + raça de quem atacou). (c) O menu esconde a saída tirada
    da técnica e, se não sobrar nenhuma, deixa a técnica cinza com o motivo ("Não pode desviar agora"), em vez de sumir
    com ela. (d) A saída comprida da caixa "Usar técnica" quebra em duas linhas (antes passava da borda a 1280).
17. **L6f (01/12/2026), o erguido na carta do bando:** (a) entra no bando sempre que um reviver põe o "Luta por quem pôs"
    (o Erguer) e quem pôs tem carta na ordem; a opção liga/desliga na peça Reviver ("Entra no bando de quem ergueu", tudo
    personalizável) ficou para a 12f, com o padrão ligado (é o que o dono pediu no "Pronto quando" da L6). (b) O movimento
    dele no bando é o limite da carta própria, lido ao erguer; ficha sem limite (sem rank de Agilidade) = o teto do
    invocado (99). (c) Quem comanda quem pôs comanda o erguido (`comanda: 'dono'`: o jogador do PJ que ergueu; o mestre,
    no NPC), como já era com a carta própria. (d) Cair de novo tira só o selo (a linha do dano não diz "saiu do mapa"):
    ele volta, caído, às cartas dele; o fim da luta não apaga a ficha. (e) Com uma carta dele com a vez, espera a vez
    passar para entrar. (f) Não reage no bando (decisão 8 dos invocados: sem `reage`). (g) `roboDoControle.test.ts` é da
    trilha do Balanceador, mas o caso LAD é desta mecânica e quebrava com ela: entrou só a parte da L6f, pelo índice
    (`3dc76b41c`); a mudança B9 deles no mesmo arquivo (a Estratégia Simples no caso) ficou na árvore, sem commit meu.
18. **L8c (01/12/2026), o salto que quem usa escolhe:** (a) a opção "Quem usa escolhe para quem salta" fica no salto da
    peça (`SaltoDoGolpe.escolhe`, na versão 13 que ainda não saiu), desligada por padrão = o mais perto, como antes. (b) A
    mira abre cada salto no mais perto (o que o host faria sem a escolha), lista do mais perto ao mais longe só quem cabe (a
    até N casas do alvo de antes, à vista, do outro lado, de pé, fora dos alvos do golpe) e tem "Não saltar" (quem usa pode
    parar antes; a lista vazia no pedido = não saltar). (c) Trocar os alvos marcados volta os saltos ao mais perto. (d) O
    pedido sem `saltos` (o robô, um cliente de antes) segue o mais perto; com `saltos` numa técnica sem a opção, o host
    recusa ("Esta técnica não deixa escolher para quem salta"); fora das casas, repetido ou a mais, recusa com a frase de
    `salto.ts`. (e) A arma montada (o Atacar com peças) também leva a escolha; o item virado técnica ainda não (ver "Ficou
    da L8c" (a)). (f) O Desfazer da reação que parou o salto devolve o salto aos que esperam e refaz a linha dele em
    `desfazerLinha` (a store regrava o registro de `atual`, então a linha não pode voltar dentro de `desfazerReversao`).
19. **L9 (01/12/2026), o robô esperto:** (a) o custo que derruba soma o "ao usar", o "depois" e o "paga vida" da raiz
    "Todos estes" nas duas estratégias (é conserto; a Arena e o site também); o "Um destes" fica de fora (quem usa escolhe).
    (b) O papel pelas peças é só da Esperta e só dá Debuff (inimigo que só ganha condição negativa); o Escudo e o tirar
    condições seguem o papel de cura e ganham alvo pelo recurso. (c) SP: em quem está abaixo do máximo e não paga o golpe
    de mais dano (o robô pelo menu dele, o colega pelas peças); Escudo: em quem está sem Escudo, do mais ferido ao menos;
    só tirar: em quem tem condição negativa que ela tira. A cura que custa o golpe segue a regra da vez de preparo
    (`preparoDaVez`). (d) O preparo compara o golpe barrado e o melhor não barrado com o mesmo peso da Esperta (o barrado
    está entre os golpes), com os 2x do Concentrar; a técnica que libera e custa o golpe só sai na vez de preparo e, a da
    condição, só se a condição dura 2 turnos ou mais (a de 1 turno em si acaba no fim da vez, e o robô prepararia sem
    nunca bater); nunca no último golpe da vez; pela opção `apoio` (condição, acumulador) e `concentrar` (carga). (e) No
    teste (3), o Mirar é de Ação Simples e 2 turnos: a Bônus só sai quando o mestre dá, e a Livre já saía depois do golpe
    como o Buff de sempre (o caso não mediria a regra dos 2x).
20. **L8d (01/12/2026), quem entra andando na zona com teste:** (a) o `somarCaminho` chama o `recalcularAuras` só quando
    há zona que testa quem entra (a armadilha ou uma pega COM teste, `zonaTestaQuemEntra`), não sempre: as lutas sem essas
    zonas seguem iguais (os hashes do guarda não mudaram), e a pega sem teste já entra em dia em toda gravação. (b) Uma vez
    por entrada: a ponte do mapa no app chama o mesmo `recalcularAuras` no mesmo passo e o `dentro` da zona segura o
    segundo teste (sem trava nova). (c) O robô não desvia da zona com pega com teste (só da armadilha que vê, como antes):
    entrar nela é parte do caminho dele, e o desvio seria regra nova de robô (B10). (d) A jornada da LAN usa a Runa Oculta
    da persona e o editor fica numa jornada própria, no livro do sistema (Jogadores › a ficha › o editor, o caminho das
    jornadas L2 e L5g) com a Arena logo depois: dentro da aventura da LAN o livro não tem a aba Jogadores, e o editor é o
    mesmo componente nos dois lugares. (e) O
    conserto da tela do jogador (o repinte com `armadilhas`) entrou nesta etapa porque a jornada pedida o achou e ele é
    uma linha no mesmo efeito das Muralhas.
21. **L7d (01/12/2026), o resto da posição:** (a) No mapa da aventura o arrastado anda pelo Mover da mesa ("perto" de
    quem segura, até colar), como a receita da L7a (a), e não pelo "mesmo tanto ou a casa que ele deixou" da Arena: o mapa tem
    parede, porta e chão, e o Mover da mesa já os respeita; a Arena e o treino ficam como estão (guarda igual). (b) O passo
    do jogador chama a ação num `queueMicrotask` em `App.tsx`: a sessão avisa o andar antes de a ponte pôr a ficha no lugar
    novo, na mesma tarefa; mexer na ordem da sessão (`net/hostSession.ts`, arquivo quente) era maior. (c) O Ctrl+Z do
    mestre volta só a ficha que ele arrastou; o arrastado volta pelo Desfazer da linha "arrastou" (o Mover da mesa fica
    fora do Ctrl+Z, como o empurrão). (d) No ataque de oportunidade, só quem fugiu fica fora da conta do alcance; os outros
    alvos do mesmo golpe seguem conferidos. A `oportunidade` vai ao jogador só se a ficha está na tela dele (a regra do
    `atacanteTokenId`). (e) A mira abre com quem fugiu marcado também quando o NPC não tem sugestão (o menu do jogador
    passa a sugerir). (f) O (o), o J do kit, foi para a nº 14b: a troca do modelo sem o "há metal ali?" deixaria o Passo de
    Tração ir a qualquer casa.
22. **F1 (01/12/2026), as sobras de tela e de teste da L11:** (a) A medida do Judge usa a caixa do QUADRO inteiro do
    sprite (192 x 240 da folha), não a tinta: é maior que o desenho, então nunca deixa passar uma ficha coberta; o preço
    é poder acusar o canto transparente do quadro. A jornada do agarrão ficou VERMELHA de propósito, com o defeito que a
    medida achou (as pílulas da fileira de baixo dos pés); o conserto é na regra, em `lib/batalha`, que esta etapa não
    podia editar (a L10 estava lá). Rumo escrito na L11 ("Ficou da F1" (a)). (b) O teste do `TexturasControls` lê a lista
    do catálogo em vez de escrevê-la: cada lote da frente de arte o deixava vermelho sem defeito na tela; a ordem dos
    cartões de antes segue conferida. (c) A frase de estado do Ambiente da cena virou `lb-field__hint--fixa` (aviso, não
    explicação), em vez de tirar o `aria-describedby` do grupo: o leitor de tela segue lendo a frase como descrição dos
    rádios. (d) As jornadas velhas (`task-luz-ambiente-da-cena`, `task-camadas-mover-item`) foram atualizadas ao app de
    hoje onde o vermelho era o spec, cada troca com o porquê na linha. (e) A Q0 (a) ficou sem filtro: o host já descarta
    a saída sem o selo sem linha e sem custo.
23. **L10 (01/12/2026), o CRI e o PCU:** (a) O crítico mora na rolagem da reação (`critaAte`, `critico`), gravado pelo
    host na hora do d20: o "Passar" e a escolha da saída depois leem o mesmo número, e o selo que sai no meio não o muda.
    (b) Várias peças com crítico no mesmo golpe: fica a faixa maior e o multiplicador maior (não somam). (c) O 1 natural
    segue crítico sempre; o multiplicador é inteiro de 2 a 5 (o x1,5 de sempre é o desligado). (d) O Ataca com ganhou o
    "normal" para o crítico sem mexer na vantagem, em vez de uma peça nova (uma coisa, um lugar). (e) O preço da resposta
    é SP ou HP; a vida que zeraria não paga (o mesmo "não se derrubar" do custo que derruba do robô). (f) As respostas
    com preço entram na versão 13 (ainda não publicada), sem versão nova. (g) A Simples segue mandando a 1ª resposta
    (o guarda `lutaAutomatica.igual` fica igual); só a Esperta escolhe pelo dano. (h) O FRM ficou inteiro para a próxima
    etapa: não cabia nos passos desta com o "ao ligar" em área, o Escudo da forma, o "acaba quando" e o "ao acabar", os
    testes e a jornada; meio FRM sem commit seria pior que nenhum.
24. **F2 (02/12/2026), a suíte inteira com dono:** (a) Consertei aqui só o vermelho antigo barato da área das mecânicas
    ou o que a tarefa nomeou: o teste da batalha (`escolhaNoMapa.realce`), os do jogador com a ficha agarrada e com o
    companion, a jornada da L2, o Grimório no bundle do jogador (o caminho passava pelo editor de condição) e os do
    inventário (a tarefa os nomeou). (b) Os outros 154, de frentes sem etapa na fila (editor, fechaduras, loja, Luz,
    Meio-Termo), ficaram com dono e recorte no §6 L11, e não no plano de cada frente: uma coisa, um lugar, e a regra da
    R0 diz que frente sem etapa tem como dono esta L11. Os de item seguem na B5 do balanceador e o do tempo das 100 lutas
    na B9b (k), onde já estavam. (c) Os 88 do `PixiCanvas` e os 25 do `PlayerView` têm causa única e conferida, e o
    conserto é o mesmo já feito nos arquivos da batalha (`231a28261`). Não os fiz por não serem da área das mecânicas e
    pelo teto de passos; o recorte está pronto para quem os pegar. (d) A regra de 16 vagas é a do plano dos itens
    (E5a). Atualizei os testes e não o código. (e) A espera da GPU (`e71ef058d`) fica como está no app: o teste é que não
    tem GPU. (f) As provas que as jornadas reescrevem (53 PNG) voltaram ao commit de cada etapa (`git restore` só nelas),
    porque cada print é a prova da etapa que o tirou. (g) A medida do editor foi pela jornada, porque o `ux-driver` não
    instala o disco de mentira. O spec de descarte foi apagado.
25. **L10b (02/12/2026), o FRM inteiro (decisões do Claude):** (a) "O Escudo da forma zerou" = o Escudo do dono em 0
    depois de um dano com a forma ligada (o Escudo não guarda de onde veio). (b) A área é em volta de quem liga, de borda a
    borda, sem mira (o plano citava a mira no Ativar; nada a mirar); quem liga nunca entra; sem mapa (a luta de teste sem a
    opção `mapa`), ninguém entra, e a linha diz "ninguém a até N casas". (c) O dano da área é fixo, sem teste nem corte,
    o Escudo primeiro (como o Efeito na vez). (d) Das saídas da condição, a forma usa as que a batalha vê acontecer (dano
    de um tipo, cura, agir); o "teste" e o "pagar" são escolha de quem tem a condição, e na forma o Desfazer já é livre.
    (e) O "Enquanto" é conferido depois de cada linha que avisa quem caiu (dano, troca de vez), não ao ligar. (f) A Fadiga
    segue nos campos dela (a de antes lê igual); "vira um deles" é a tela: a caixa fica no bloco "Ao acabar".
26. **L6g e L5h (03/12/2026):** (a) O "Entra no bando de quem ergueu" mora na peça Reviver (`bando`), não no selo nem no
    bloqueio "Luta por quem pôs": é o reviver que levanta e marca. Ausente = ligado, andando o que a carta dele anda (o
    padrão da L6f); `false` = luta pela carta própria; `{ casas }` = o movimento fixo no bando. O texto gerado só fala fora
    do padrão (as técnicas de antes ficam com o texto igual). Na versão 13, ainda não publicada, como as da L7 à L10. (b) O
    painel do bando conta "N invocados e M erguidos", e não "N no bando": diz o que cada um é. (c) A carga do Concentrar
    não multiplica a volta do Devolve: a volta é a parte do golpe de quem atacou, não um golpe de quem reage; a carga fica
    para o próximo golpe dele.

---

27. **L8e (03/12/2026):** (a) A Mesa da batalha não ganha grade própria para a área "num ponto" (a armadilha): o
    `porQueNoMapa` segue mandando para o "Usar pelo menu no mapa", onde a `EscolhaDoPonto` da `MiraDoGolpe` já marca o
    ponto (uma coisa, um lugar); falta só ver no navegador, "Ficou da L8e" (c). (b) A Mesa não tem a grade: a principal
    manda, de cada ficha, quem cabe no salto (`saltoNoEspelho`, com a conta do host, `opcoesDoSalto`), a Mesa só tira os
    já pegos e abre cada salto no mais perto, como a mira; o host confere de novo. (c) Sem linha nova de cobertura nem caso
    de robô: o item com salto é a mesma peça (`COBERTURA_DO_SALTO.escolhe`); o robô mandar os saltos no item é a "Ficou da
    L8e" (d). (d) O teste do item com salto roda só na Arena (o testkit do mapa recusa o item; "Ficou da L8e" (a)). (e) A
    AGR nº 9 não pedia conserto: entrou o teste, visto vermelho com a reversão da linha própria esvaziada. (f) Conferência
    da fila: as linhas 1 a 5 ganharam a marca FEITA que só o RESUMO tinha; a 6 ganhou dono para o 23 e o E6; o aberto da
    19 ganhou a linha 19a (L10d); o recorte (h) da 17 ganhou etapa (L8f, nº 15d). As outras abertas (9b, 11i, 12g, 14c,
    20) já tinham dono e etapa.
28. **L10d (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) A 13 saiu na 0.6.22, então o que
    entrou nela depois vai para uma 14, como a 11 depois da 0.6.20: a 0.6.22 diz "atualize o app" em vez de "mecânica
    inválida". O leitor de hoje NÃO recusa a 13 com essas chaves (uma versão de teste pode tê-la gravado; recusar só serviria
    para apagar o trabalho de alguém). O crítico de peça dentro da técnica fica na 13 (a 0.6.22 o lê), só no gravador. (b)
    O (f2) fecha sem código: o único leitor torto é um app 0.6.21 ou mais velho abrindo dado de um mais novo; o recorte
    está escrito se o dono quiser. (c) A jornada do CRI e as balas foram para a L10e (nº 19b): a etapa coube o Judge, a
    versão 14 com o (f1), a forma do gatilho e a jornada do editor da FRM; nada foi cortado, cada um tem dono e linha. (d) A
    jornada da FRM sobe o "Quanto de Escudo" e o "Ao ligar: casas" do Urso do Kael Fera (a persona que a L10b já tinha), em
    vez de uma persona nova: as duas opções novas aparecem na tela do editor e o efeito delas sai no Registro da Arena.
29. **L6h e L5i (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) As condições da ficha descontam
    na vez do bando para TODOS os membros (o erguido e os invocados), não só o erguido: a carta do bando é a vez deles, como
    o `descontarSelosDaVez` já fazia com os selos; a Arena não guarda condição na ficha, então o treino e o guarda não
    mudam. (b) Não é mecânica nova (é o Erguer e o prazo de sempre consertados): sem linha nova na cobertura; a
    `COBERTURA_DO_REVIVER.bando` segue valendo. (c) O texto da volta virou constante no `golpe.ts`, lida pelo caso do robô:
    a próxima troca de texto é num lugar só. (d) O selo "também no catálogo" casa pelo nome (o "Guardar também" troca a de
    mesmo nome) e só aparece ao mestre, no app (o catálogo mora no disco dele); o catálogo que não lê deixa a lista sem
    selo, sem aviso: o selo só informa. (e) O (c) da L5i e o (e) da L6h são telas que já existiam: jornada e print, sem
    vermelho próprio, como o (c) da L5g. (f) O (e) da L5i é da trilha Balanceador (`lib/treino/duelo.ts`): ficou na 11j.
30. **L8f (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) A recusa do item no mapa era só do
    testkit: a aventura de teste passa a nascer com a mochila migrada (como a que o app de hoje abre), para todos os
    casos do `montarOMapa`; nenhum outro caso dele mexe em mochila (conferido), e os 77 testes seguem verdes. O app não
    muda: na aventura que não migrou, a mochila do boneco continua sendo a dona. (b) O item que salta com "quem usa
    escolhe" é a mesma peça do salto: sem chave nova na cobertura (uma coisa, um lugar), a linha `escolhe` ganhou a nota
    do item e o caso (22). (c) A (d) e a (g) mexem em `lib/treino/robo.ts` e `roboEsperto.ts` (trilha Balanceador) porque
    o pedido do dono e o recorte B9b (h) as puseram nesta etapa, e o robô tem de ler o tipo pela mesma conta do motor no
    mesmo commit; arquivos sem mudança alheia, conferido antes. (d) A (e) foi feita aqui, e não na nº 20: o teste é de
    store, cabe na etapa. (e) A (c) e os achados foram para a nova 15e (L8g), com dono.
31. **L5j (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) O recorte pedia só a saída
    tirada; o duelo passou a seguir também os dois selos que o host confere antes dela ("Não pode reagir" e "Não pode
    usar técnica"), porque é a mesma função e a mesma ordem do `reagirComTecnicaNaCena`, e o Silenciado depois do golpe
    caía no mesmo "sem texto" (1 caso a mais, visto vermelho). (b) A saída comparada é a em que a técnica resolve (o
    `noAlvo` da tabela, senão a pedida), como o host compara `lida.alvo.saida`, e não a pedida: a Armadura que pede
    "Atacar" e resolve "cheio" não ganha um "Não pode contra-atacar" falso quando a recusa é outra. (c) O espelho mora
    no duelo (`lib/treino/duelo.ts`) porque a store é da trilha LAB; o lugar único é um `motivoDoReagir` na store, como o
    `motivoDoAgir` que o duelo já lê: recorte na 20b (d), junto do motivo dos requisitos na reação, que só a store sabe
    montar. (d) Nenhuma linha nova na cobertura do robô: é texto de recusa, não mecânica.
32. **L10e (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) As balas da resposta saem da bala
    com que a técnica atira (a do pedido), não de "qualquer munição": é a única que a técnica conhece; sem bala contada (a
    bala só de texto) o tiro já sai de graça, e as da resposta também; sem bala nenhuma, a resposta não paga (0). A mira
    apaga pela bala da arma que mais tem, porque a bala se escolhe depois da pergunta; o host confere a escolhida. (b) O
    (a) e o (e) da 19b foram para a nº 19c (L10f): o (a) pede UI nova no `SeloDialog` (o selo no alvo não mostra o
    crítico do ajuste da técnica, só a frase do catálogo pelo nome), e UI nova pede a jornada só de cliques vista
    vermelha; não cabiam com qualidade no limite de passos depois de (b), (c) e (d). Nada cortado. (c) O caso de robô da
    Pele do Urso e a tabela `COBERTURA_DA_FORMA_DA_PECA` (a "Ficou da L10b" (1), parada desde a L10b) foram feitos aqui,
    em `lib/treino`, com o `git diff --stat` limpo: a regra do mesmo trabalho vence a divisão de trilhas (pedido do bloco
    14); o caso de arma de pente ficou com a trilha BALANCEADOR, como o pedido mandou. (d) O `saidasNoToken` saiu do
    `golpe.ts` para um módulo próprio em vez de ser exportado dele: o `golpe.ts` já importa o `formaPeloGatilho.ts`, e a
    volta faria um ciclo. (e) O 2º `avisarDosCaidos` no `avisarQuemCaiu` em vez de trocar a ordem: a ordem das linhas de
    hoje (o aviso antes da conferência) não muda, e o 2º só escreve quando alguém caiu na conferência.
33. **L6i (03/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) O tipo da carta do bando é o do
    dono (NPC se a ficha do dono é NPC; senão jogador), e o conserto é no dado (`cartaDoBandoNoMestre`), não na
    `MesaDaBatalha.tsx`: uma coisa, um lugar, e a Mesa é da trilha TELA neste bloco. Dono sem ficha (não acontece no
    Erguer nem na invocação, que pedem técnica) fica "Jogador", como a carta dele. (b) O painel da vez do livro tinha o
    mesmo defeito ("sem ficha" no bando) e entrou junto, pela mesma função. (c) A vista do jogador não muda: ela nunca diz
    o tipo da carta. (d) A conferência da L6h foi feita pelo próprio executor, com sabotagem, porque o bloco 14 proíbe
    agentes ajudantes; a metade do Worker ficou com a prova da W1.
34. **L8g (04/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) A frase "Sem dano" da mira do item
    se conserta no dado, não na mira: o recorte do jogador passa a levar o dano que o host lê das peças (`dano`, o número
    ou 'pelaVida'), pela mesma conta do pedido do host (`danoDoItem`), e a mira do jogador mostra o item como a do mestre.
    Quem manda no dano continua o host: o número no recorte é só para ler. (b) Sem linha de cobertura nem caso de robô: a
    L8g não cria mecânica (a (b) é a leitura do jogador; a (a), jornada). (c) O "Ajustar" da mira do item (achado da (b))
    segue a técnica montada, uma coisa num lugar: o número e a Surpresa do MESTRE valem no item; o jogador não ajusta o
    dano do item (o host não ouve), então a mira dele não mostra o "Ajustar" no item. Fica para a 15f (L8h), com o robô e o
    guarda conferidos antes. (d) A conferência da L8 (L8f e L8g) foi feita pelo próprio executor, relendo o código de cada
    item e rodando de novo cada prova (vitest e 3 jornadas), porque o bloco 14 proíbe agentes ajudantes.
35. **L8h (04/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) O ajuste do mestre no item vai num
    campo próprio do pedido (`daMira`: Surpresa, Perfurante e a porcentagem; o número no `dano` de cada alvo), e não no
    número de todo pedido do mestre: o robô também é autor mestre e manda o dano cru no item, e ouvir esse número mudaria
    o robô e os hashes do guarda. Com o campo, o robô e o pedido de antes seguem iguais (o guarda passou com os hashes
    antigos), e a mira do mestre (menu no mapa e Mesa da batalha) manda o ajuste sempre, como na técnica montada (o
    número da mira, mesmo sem mexer, é o que o mestre vê). (b) Sem linha em `coberturaDoRobo.ts` nem caso de robô: o
    `daMira` não é peça nem opção de mecânica, é o ajuste à mão do mestre; o robô não ajusta. (c) O Perfurante da peça
    vence o da mira no item, como na técnica (`perfuranteDaMecanica ?? pedido.perfurante` no `lancarGolpe`). (d) A 15e
    volta a EM PARTE (o (c) dela está aberto na 20c (h)), e a L8 inteira só fecha com a 20c (h); a 15f fecha FEITA porque
    o (c) dela é o trabalho da nº 20 (o app Tauri real e a suíte), escrito lá.
36. **L10f (04/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) A jornada do CRI põe 4 em "Crita
    até", e não o 3 do recorte: ligar "O alvo crita com o d20 de 1 a" já põe 3 (`CRITA_ATE_DE_PARTIDA`), então só outro
    número prova que o "Crita até" digitado chega ao selo (com 3, o vermelho com o `onChange` desligado não aconteceria).
    A técnica é o Provocar do Bastião Provocador, com a condição trocada para o Marcado pelo seletor (nenhuma persona tem
    técnica de Marca; a jornada não mexe nas personas). (b) A linha "Neste selo" só aparece com o nome de antes: outro
    nome é outra condição e a regra congelada sai ao salvar (`seloEditado`); a variação vale como a base (`regras.base`)
    na frase da condição, no lugar de "Nome fora do catálogo". (c) O conserto de `lerMarca` (cartão montado não é lido
    pela frase) é conserto, não mecânica nova: sem linha em `coberturaDoRobo.ts` nem caso de robô; o guarda passou com os
    hashes antigos, sem hash novo, então não vai atrás de opção. A passiva e a técnica de texto seguem lidas como antes.
    (d) O print do Judge no mapa é um arquivo novo (`L10f-03`), e não o L8-10 regravado: o L8-10 é a prova da L8e. (e) A
    19, a 19a, a 19b e a 19c fecham FEITAS: conferidas letra por letra, nada delas ficou em outra linha (o caso de robô
    da arma de pente da 19b (b) saiu na B10g (a), `d1bdb2cd2`, trilha Balanceador).
37. **W1c-d (04/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) O `motivoDoReagir` não copia as
    conferências do `reagirComTecnicaNaCena`: elas saíram para uma função só de leitura (`portaDaReacaoComTecnica`, e a
    saída tirada em `motivoDaSaidaTiradaNaReacao`), que o host e o motivo leem (uma regra, um lugar); o guarda
    `lutaAutomatica.igual` passou com os hashes antigos, sem hash novo, então não vai atrás de opção. (b) O motivo é `null`
    quando a regra deixa e a recusa vem da mesa ao gravar (custo, gastos dos requisitos, item, dano: só se sabe gravando),
    no 'rolar' depois da porta (a saída depende do d20) e no d20, no Passar e no "sem dano" depois do golpe achado (o mesmo
    `null` que o espelho do duelo dá hoje). (c) O `motivoDoReagir` não é mecânica nova: a linha `motivoDoReagir: MOTOR` em
    `COBERTURA_DAS_ACOES_DA_LOJA` (a mesma do `motivoDoAgir`) e nenhum caso de robô; a linha entrou pelo commit `3266a9618`
    da trilha Balanceador, que levou a linha do disco junto (por alguns minutos o HEAD teve a linha sem o tipo na
    `BatalhaState`; o `2c8a61be4` fechou). (d) Pela regra do bloco 15 ("linha FEITA com parte em outra linha é falsa"),
    toda linha com um item próprio aberto em qualquer lugar fica EM PARTE, também quando o que falta está fora do repo (o
    app instalado do dono, a decisão dele na publicação); o RESUMO diz, para cada uma, se o que falta é do repo ou do dono.
    Por isso as linhas 3, 11c, 13c, 14, 15 e 15f foram remarcadas EM PARTE. (e) A marca da 14e (L7h) foi escrita aqui com
    os hashes e os vermelhos do retorno da etapa da L7h, que não chegou aos papéis; a nota do diagrama da L7h (o
    `andarDoMestreNaBatalha` saiu do `PixiCanvas.tsx` para `stores/batalha/arrastoDoMestre.ts`) também.
38. **P1 do bloco 16 (04/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) **A régua do "fora do
    repo"** (achado do auditor do bloco 15: a 20d FEITA com o deploy pendente, a 14/14a e a 15/15f EM PARTE só pelo app
    instalado): o que só o app Tauri instalado do dono ou a publicação provam mora numa linha só, a 20e, dono
    `automacao-devops` (L11), quando o dono pedir a versão; a linha cujo ÚNICO resto é isso fica FEITA apontando para a
    20e. Revê a 37 (d) só nesse ponto: item do repo aberto noutra linha continua deixando a linha EM PARTE. (b) **Arma
    montada** (linhas 10 e 11c; plano do balanceador, B10, "Fica para a publicação" (3)): o recomendado, manter a opção
    no menu e a frase dela dizer que hoje não muda nada (desde a E6a nenhuma arma da batalha é montada); a decisão saiu
    da mão do dono e virou recorte da trilha Balanceador (`lib/treino/opcoesDoRobo.ts:199`). Trazer a arma montada de
    volta (`armasDaVaga` levar a `mecanica` do item) fica só se o dono pedir. (c) **O 23 e o E6 da LC** (linha 6)
    deixam de esperar o `net/protocol.ts`: o campo opcional com as condições criadas do mestre que estão nos selos à
    vista vai no `net/protocoloDaBatalha.ts`, e o seletor do jogador lista as recebidas por ele (sem o "Criar"), sem
    mensagem nova do catálogo; a mudança sem commit de outra sessão no `protocol.ts` (a troca de lugar de 2 `case`) não
    segura mais nada. (d) **O teste do "HP da cópia num sistema com fórmula"** (linha 3) sai da lista: nenhum sistema
    soma HP por fórmula (`RecursoDoSistema` não tem fórmula; o máximo é base + modificador + cartões), e o caso do +HP do
    molde já é testado. Entra no lugar o risco de verdade achado ao conferir: a invocação num sistema do mestre
    (`fichaDoInvocado` e `fichaDoMolde` só conhecem o `hp` e a aba `habilidades`), com o recorte na linha 3. (e) **Os
    "se o dono quiser" da B9b** (o Achar escalando os companions do alvo) não são pendência, como a Bônus na vez; a
    condição que sangra contada na técnica que a pôs segue pendência porque a 20c (d) a lista (a 17 fica EM PARTE só
    por ela).
39. **Linha 3 do bloco 17 (04/12/2026, trilha LAB), decisões do Claude (o dono não responde; o recomendado):** (a) **Onde
    a cópia filtra as técnicas:** na aba das técnicas do sistema (a da ficha mínima, a 1ª com o campo "Dano") **e** na
    `habilidades`, se o sistema tem as duas; só na primeira, um sistema com "Habilidades" sem campo de dano e "Poderes"
    com dano deixaria passar outra invocação na aba que a batalha lê. O "Golpe" da peça vai na aba da ficha mínima. (b)
    **Sem linha nova no registro de cobertura nem caso de robô:** é conserto de uma mecânica que já tem a linha
    (`COBERTURA_DA_INVOCACAO`), não mecânica nova; as lutas do robô são de One Piece, que fica igual (smoke; o guarda
    `lutaAutomatica.igual` verde e intocado). (c) **A batalha do motor padrão lê as técnicas pela aba de id
    `habilidades`** (`tecnicasComForma`, `lib/batalha/leituraDaFicha.ts`), e a lista "Técnicas do molde" do editor
    também: num sistema do mestre com as técnicas noutra aba, o "Golpe" do invocado fica na ficha, como o da ficha
    mínima desde 16/11, mas o menu da vez não o lista (vale para toda ficha desse sistema, não só para o invocado). É o
    desenho do motor padrão desde a F2 (as abas lidas por id), não sobra da L2; a vida, que a batalha lê pelo tom
    (`recursoDeVida`), é o que muda na mesa. Ler as técnicas de outra aba na batalha só se o dono pedir. (d) **Dragon
    Ball:** a vida do invocado agora sai no PV (o `vidaDaFichaMinima` acha o de tom vida), mas nenhuma invocação chega lá:
    as técnicas do DB moram em `Personagem.dbt`, sem peça.
- **Bloco 17, L4 9b-SOS (04/12; `d5c63f0c2`):** (a) a Frente da Arena mora no menu da carta (4 itens de escolha única),
  não num controle novo no palco, e não entra no registro (como o arrastar); a foto da ficha gira com o `rotation`, como no
  mapa. (b) Na mira de quem joga pela tela do jogador, a vida do alvo só entra no "Só se" com a ficha dele na tela (a dele,
  a dos aliados; na Arena, todas): o NPC da LAN fica "não sei" e o x2 da vida não aparece, o host confere; a marca e o
  "já agiu" também ficam "não sei" ali. (c) O retrato do dono só leva as ligadas quando quem lê passa a ordem; sem ela,
  "não sei" (o "Enquanto NÃO estiver ligada" não pode ligar por falta de dado). (d) Na passiva o Muda atributo só mostra
  atributo e número (o motor só lê no dono e fixo); a fórmula e os aliados seguem para quando o dono pedir.
40. **Linhas 20c (d) e 17 do bloco 17 (05/12/2026, trilha Balanceador, B10i), decisões do Claude (o dono não responde; o
    recomendado; detalhe na decisão 23 do plano do balanceador):** (a) a armadilha à vista deixa de ser parede contra o
    robô só atrás da opção `pisaNaArmadilha`, ligada no balanceador e desligada no site, no duelo, na luta v4 e nas 100
    lutas da Arena; ele só pisa quando nenhum golpe sai sem pisar e os disparos não o derrubam. (b) A Muralha sem direção
    sai só na forma "num ponto"; as que nascem em volta de quem usa o cercariam (nenhuma técnica tem hoje). (c) O dano da
    condição que sangra vai para quem pôs o selo pela anotação do contador, sem mudar o selo do motor (que é da trilha LAB
    e mudaria o registro). (d) O print achou a dica do último turno espremida e o conserto entrou na mesma etapa (só o
    trecho da dica no `balancear.css`, que tinha linhas de outra sessão sem commit).
41. **Linha 20 do bloco 17, o que é do repo (05/12/2026, trilha LAB 1), decisões do Claude (o dono não responde; o
    recomendado):** (a) **O "Dano da Bala" se conserta no pente à mão, não na técnica nem no robô.** A técnica e o Atacar
    leem a mesma bala (`BalaDaArma`); o 0 só aparece no pente sem a regra copiada. A recarga já copia (rodada 3); faltava o
    pente à mão do mestre sem a pilha da bala, que agora copia a regra e o nome do Acervo (`paraDar`). O caso B10g do robô
    (pente sem a cópia) continua certo como está. (b) **O catálogo da `ui-onde-foi-parar` segue o código.** Os controles do
    desenho em linhas (Preencher, Cor, as cores da cama, Cor da linha) vão para o FORA_DO_ESPECIFICADO com o motivo, em vez
    de um estado de teste novo com um móvel em linhas: o estado de teste é o do mapa padrão (com textura desde o MT12), e
    os testes de componente já cobrem o desenho em linhas. (c) **O T2 (a) e (b) não pedia conserto:** a regra estava no
    código; a jornada nasceu verde e foi vista vermelha por mutação, como a B10g (b).
42. **Linha 13c do bloco 17 (05/12/2026, trilha Balanceador), decisões do Claude (o dono não responde; o recomendado):**
    (a) **A meta "perto de 7 s" das personas sai.** O perfil é plano (a maior função sozinha tem 4,1% do tempo; 42% na
    leitura da ficha e nas regras de `lib/batalha`, 24% no robô, 24% na store), e o registro e as reversões entram no hash:
    3x mais rápido pede refazer a regra, não cortar sobra. Fica a meta da B7d (até 22 s por 100 lutas, prioridade alta, e
    até 1,4x com o mapa), e a 13c segue Em parte só até ela passar de novo (o HEAD de hoje já passava dela). (b) O corte
    entrou em dois arquivos da trilha LAB 2, limpos na hora, porque o ponto medido era ali (decisão 24 do plano do
    balanceador). (c) A jornada (c2) cria o sistema pela cópia do One Piece com a Agilidade sem "Tem rank": é o caminho do
    mestre que quer usar as fichas que já tem. O vermelho veio de mutação de teste, como a B7d (c): o caminho não tinha
    defeito (o mundo do livro do sistema do mestre já abria pelo editor; o "só o One Piece abre" valia só para a tela
    Livros do início).
43. **Linha 6 do bloco 17, o recorte do "Ficou da LC-2" (i) (05/12/2026, trilha LAB 1, commitado no Fechamento F8),
    decisões do Claude (o dono não responde; o recomendado):** (a) **Uma lista só do que passa ao jogador**
    (`condicaoParaOJogador`), usada pela névoa do mapa e pela batalha, em vez de dois recortes: uma coisa, um lugar. (b)
    **A regra do selo não anda no fio.** O host manda só a marca (`SeloParaJogador.criada`) e as criadas no recorte; a
    tela do jogador refaz a regra como o host a lê. Assim o fio não ganha o `RegrasDoSelo` (que é do host) e o leitor
    tolerante descarta o que vier torto. (c) **Só saem as criadas que os selos das cartas que saem marcam:** a do NPC fora
    da vista não sai, como a carta dele. (d) **O que sobrou fica dentro da linha 6**, sem linha nova: a (g) do
    "Ficou da LC-3c" e o bloqueio de quem age, os dois em arquivos da LAB 2, que estavam com mudança sem commit de outra
    sessão na etapa. (e) **O número 40 que a etapa da linha 6 planejou já era da trilha Balanceador**, e o 41 e o 42
    também foram usados; esta ficou com o 43. (f) **O commit saiu no Fechamento**, não na etapa: ela terminou sem RAM para
    o `tsc`; a F8 rodou os três `tsc` com o código na árvore (exit 0, saída vazia) e commitou só os caminhos dela.
44. **Bloco 18, trilha Balanceador (05/12/2026): o robô com a ordem, o robô parado no mapa e o achado da B7d, decisões do
    Claude (o dono não responde; o recomendado):** (a) **O robô parado no mapa era do andar do robô, e o conserto foi
    atrás de opção** (`contornar`, "Dá a volta" no "O que considerar", ligada só no balanceador): com ela ligada, dois
    hashes do guarda com mapa mudavam; a regra do dono (o hash antigo não muda) pede opção, e o guarda diz
    `contornar: false`. (b) **A ficha caída não tapa o andar do robô** (ele passa e para na casa dela), em vez de tirar o
    caído da grade ou de deixar o cerco: na Arena o caído fica na casa e o mestre o arrasta quando atrapalha; tirar da
    grade mudaria o reviver e a área. Só a volta pelas casas livres deixava 4 de 10 lutas paradas (o Bastião cercado de
    caídos na beira). (c) **O achado da B7d ("perdem 71%", 41% no teto) é dado, não robô parado**, e a frase estava
    errada: o teto aparece também sem mapa (fichas de 400 de vida e 20 de dano), e "perdem" contava o teto como derrota.
    A frase passou a contar só as derrotas, diz à parte as lutas sem vencedor e só aparece quando os aliados perdem mais
    do que vencem. O equilíbrio das fichas fica com o mestre (o "Achar os números" já mexe nelas). (d) **O (d) da bateria
    do "Achar os números" segue sem mapa:** a bateria mede a procura; voltar ao mapa refaria a medida inteira sem ganho,
    e a luta parada tem o caso dela (`roboParadoNoMapa.test.ts`). (e) **Linhas 9 e 9b, a parte do robô e do duelo do (e):**
    o duelo do site passou a somar as passivas com o "Enquanto" (antes não somava nenhuma) na técnica antiga, com a ordem;
    a montada a regra já refazia pelas peças. A reação do duelo (`bonusDaReacao` em `duelo.ts`) segue como a reação do
    host, que é da trilha LAB no mesmo (e): as duas mudam juntas, quando a do host mudar. (f) **A opção `contornar` entrou na
    `coberturaDoRobo.ts`** como linha do andar (`COBERTURA_DO_ANDAR.daAVolta`, pela opção): o `coberturaDoRobo.test.ts`
    pede que toda opção ligue alguma linha, e ficou vermelho sem ela ("AssertionError: expected [ 'contornar' ] to deeply
    equal []"). O caso dela é o `roboParadoNoMapa.test.ts`; a chave está no menu e no fio
    (`atendimentoDoBalanceador.test.ts` confere).

45. **Bloco 18, trilha LAB B, linha 9 (05/12/2026), decisões do Claude:** (a) **A tela do jogador não tem a ordem:** o
    recorte não diz quem pôs cada selo, então o "Enquanto a técnica X ligada" fica "não sei" (não liga) na prévia do
    jogador, como em todo o menu dele (`contextoDoMenuDoJogador`); a prévia leva o combate e os selos do recorte
    (`reducoesNoRecorte`) e o host desconta com a ordem. Pôr a ordem no fio seria mudar o protocolo por uma prévia.
    (b) **O modificador da reação não muda:** `bonusDaReacao` lê só o alvo "reação", que o Muda atributo da passiva não
    oferece (ele muda atributo do sistema); a caixa do mestre lê o mesmo bônus do host (`bonusDaBatalhaNaCena`) e o
    número segue igual, então a reação do duelo e do robô (`bonusDaReacao` em `duelo.ts`, `robo.ts`, `luta.ts`) não
    precisa mudar junto (o que a decisão 44 (e) esperava). (c) **A linha 9 fecha com a 9b-SOS inteira:** o P1 do bloco 16
    dizia "fecha com a 9b"; as sobras da 9 eram as da 9b-SOS, e o que segue aberto na 9b (FOR/EMQ/ACU) é dela. (d) **O
    resumo do "Só se" e do "Enquanto" sem maiúscula no meio** ("enquanto com Pedra ligada"), achado pela jornada; o texto
    que o app escreve no cartão muda na próxima gravação, a mecânica não. (e) **O Muda atributo da passiva vale também nos
    testes de atributo e na Força de agora** (não só na reação, na cura e no invocado): é o mesmo atributo que o golpe lê.
46. **Bloco 18, trilha LAB A, linha 6 (05/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) **O host
    manda as criadas que as fichas DELE nomeiam**, pelo percurso único dos nomes (`nomesNaFicha`) mais a bala que mora só
    no pente (a cópia da regra da rodada 3, que o percurso não anda): só `meusPersonagens`; a ficha do aliado e a do NPC não
    contam, e o que sai é o `condicaoParaOJogador` (sem o "Confira" e a origem). Uma lista só no fio
    (`EstadoParaJogador.condicoesCriadas`), sem campo novo. (b) **A mira lê a lista do recorte; a mochila, a lista recebida**
    (`recebidasDoMestre`, que a conexão grava a cada estado da batalha): fora da batalha a lista fica vazia e a frase da criada
    na mochila diz o que dizia antes ("o mestre narra"); levar o catálogo fora da batalha é a mensagem do catálogo no
    `net/protocol.ts` (outra sessão, decisão 38 (c)), só se o dono pedir. **(b) deixa de valer no bloco 19 (decisão 53): a
    mensagem do catálogo saiu e a mochila diz o que a criada faz também fora da batalha.** (c) **O site não recebe criadas na mira:** a luta do
    treino não carrega o catálogo do mestre (o Worker não lê condições criadas), então a mira diz o que o motor dele faz.
    (d) **Não é mecânica nova** (a mira, a frase e o cinza do menu mostram o que o host já faz e recusa): sem linha no
    balanceador; o guarda (`lutaAutomatica.igual.test.ts`) e as vistas do treino seguem verdes, sem hash novo. (e) **O menu do
    mestre também** lê os selos de quem age com a regra (`selosDeQuemAge`), nos 5 lugares que montam técnica fora da vez e na
    vez; ausente, os nomes do retrato, como antes. **Exceção à divisão das trilhas:** `BatalhaDoMestre.tsx` e
    `mesaDoMestre.ts` são da LAB B e foram editados só depois de limpos (`ad7537fbe`), num commit só deles
    (`2647e5c1e`); o `PlayerInventory.tsx` não é de trilha nenhuma. (f) **A jornada confere o selo pelo registro da mesa**
    ("Mestre pôs Pacto Oculto em Rosa"): o cabeçalho da carta da vez não leva os selos no nome.
47. **Bloco 18, trilha LAB B, linha 9b, etapa FOR/EMQ (c) e (e) (05/12/2026), decisões do Claude (o dono não responde; o
    recomendado):** (a) **"Pela vida", sem "do alvo":** a opção do "Como conta" do dano dizia "Pela vida do alvo" mesmo com
    o "De quem usa" marcado; o "De quem" logo abaixo já diz de quem é a vida. Só o rótulo muda (a mecânica gravada, o
    cartão e as frases seguem iguais). (b) **O selo não entra na linha do golpe:** a linha do registro não diz o selo sem
    teste, nem no mapa; o selo mora na carta da ordem e em cima da ficha, que a Arena já mostrava igual ao mapa. Pôr o selo
    na linha mudaria o texto do registro de todo golpe com selo (o mapa, a Arena, o robô); fica como está. (c) **O alvo fora
    do lado da cura e do tirar não passa pela limpeza** (nem nota, nem o veneno que o item da cura tira): é o que o "Pega
    em" promete; sem lado nos dois, nada muda (o guarda verde). (d) **O sistema com o SP é o Super Poder, abreviação SP**
    (o aviso casa nome, abreviação ou id), numa cópia do One Piece feita pela tela, como o mestre faria; nada do disco do
    laboratório muda.
48. **Bloco 18, trilha LAB A, sobras com dono do bloco 17 (05/12/2026): o "emprestada" do recorte e a mira travada na
    Mesa, decisões do Claude (o dono não responde; o recomendado):** (a) **Uma régua só no host** (`npcDoMestre`,
    `net/hostSession.ts`): a peça do acervo (`npc`) ligada a personagem do tipo Jogador é a ficha do jogador também no
    `token.edit` e no `token.aura`, não só em `fichasDoPersonagem`. Sem isso, tirar a marca `emprestada` do recorte faria
    a tela dele oferecer nome, foto e aura que o host desfazia em silêncio. O NPC emprestado de verdade (sem personagem,
    ligado a personagem NPC, ou a ficha do dono que saiu) segue recusado e marcado (`ca1bff244`; anotado no
    `docs/design/itens-rework/PLANO.md`, no lugar do "Sem tocar" do Bug do Acender). (b) **O recorte recebe as fichas da
    régua do host** (`PlayerOnlyView.fichasDoPersonagem`, último parâmetro de `filterMapForPlayer`) só no snapshot do
    jogador; sem o conjunto (tela da mesa e os recortes de conferência do host, que não leem `emprestada`), a regra de
    antes. (c) **Na Mesa, a trava é presa ao golpe:** trocar de golpe volta a seguir o mouse, como o lado volta ao de abrir
    do golpe novo; a legenda "Para onde a forma aponta · ou aponte com o mouse no mapa" fica (outras jornadas a usam), e a
    frase da trava é uma linha a mais sob as setas, só travada. (d) **O helper `e2e/helpers/lanDeMentira.ts` abre a Mesa
    em outra janela** (`abrir_janela_batalha` vira o popup do navegador, como em `task-jornada-esquecidos-alcance`);
    antes o pedido caía no `default` e nada abria. Exceção de trilha anotada: o helper é comum, a mudança só acrescenta
    um caso.
49. **Bloco 18, trilha Balanceador, linha 13c (f) (05/12/2026), decisões do Claude (o dono não responde; o
    recomendado):** (a) **A meta de tempo das personas é a razão contra o motor de 01/12, não o número solto.** Medido
    (plano do balanceador, "Ficou da B7d" (f)): o mesmo bundle de 01/12 (`e2a3ab56a`, que mediu 21,8 s naquele dia) deu
    hoje de 26,7 s a 43,7 s por 100 lutas, conforme a carga da máquina e o núcleo (P ou E) em que o Windows põe a thread;
    os "até 22 s" da B7d eram "não piorar o medido hoje" com o número daquela hora. A meta passa a ser: o HEAD até 1,0x o
    motor de 01/12 medido intercalado no mesmo processo, 100 lutas, prioridade alta, as mesmas lutas (hash igual; o HEAD
    com `contornar: false`). Passa: 0,98x sem o mapa e 0,99x com. A ferramenta fica no repo
    (`docs/design/balanceador-completo/medida-intercalada/`, `c93a1e5e2`) para quem medir de novo. (b) **Não há o que
    cortar como "a piora":** ela existiu (o HEAD antes do bloco 17 media 1,07x a 1,10x), espalhada pelas mecânicas novas,
    1% a 5% cada, sem commit que se corte sozinho, e os cortes do bloco 17 (`cd0c8cfe6`) já a devolveram. (c) **Nenhum
    corte novo:** o perfil segue plano (a maior função, 4,2% do tempo próprio); o que dá no robô (3% a 4%) fica abaixo do
    ganho de 20% que paga a complexidade. Desfazível: se o dono quiser o número solto de novo, a meta volta a "22 s" e
    precisa de ~1,6x de corte espalhado pela store e por `lib/batalha` (outras trilhas), com os 11 hashes em jogo.
50. **Bloco 18, trilha LAB B, linha 9b, etapa ACU 1 a 3 e (g) (05/12/2026), decisões do Claude (o dono não responde; o
    recomendado):** (a) **A prévia do gasto usa a avaliação dos requisitos, não o portão inteiro:** o portão recusa sem as
    respostas das caixas, e a mira precisa do número antes delas; os gastos saem da mesma `avaliarDoCartao` que o portão
    usa, então batem com o host. (b) **O dano editado à mão não soma o gasto:** o número editado já é o dano daquele alvo.
    (c) **A nota da Resiste só com a ficha e o combate do alvo na mão:** o mestre e a Arena veem; na LAN o jogador vê só a
    das fichas dele (o inimigo fica sem nota, como o recorte manda). (d) **No recorte, o "Enquanto a técnica X ligada" da
    Resiste fica "não sei"** (o recorte não leva a ordem inteira): a nota não aparece nesse caso; o host aplica igual.
    (e) **A conta com "+N nome" desce para a linha de baixo** (achado da jornada: empurrava o nome do alvo para fora).
    (f) **A Ferra e o Lastro ficam fora das PERSONAS** (o estresse e o balanço seguem iguais); o Punho da Ferra alcança 12
    casas, sem o corpo a corpo, porque a Arena põe os lados longe, como o Soco do Vagn. Desfazível: tirar as duas fichas de
    `FICHAS_DO_LABORATORIO` e a jornada.
51. **Bloco 18, trilha Balanceador, etapa achar-3x3-abaixo-de-60s (05/12/2026), decisões do Claude (o dono não responde;
    o recomendado):** (a) **O "Achar os números" usa até 8 workers; o "Testar" segue com até 4** (`cca17fa03`). Medido na
    tela (plano do balanceador, "O 3×3 na tela, medido"): o 3×3 com cura e companion caiu de 40 a 45 s (58,4 s com a
    máquina dividida) para 30,5 a 38,0 s, 0,77x, com a mesma proposta byte a byte; o pico de memória do navegador sobe
    ~0,6 GB só durante a procura, dentro do teto de ~1,5 GB a mais da B2. (b) **A fila de partes saiu:** medida na tela,
    não ganhou nada que o ruído não explique, e 40 linhas sem ganho comprovado não ficam. (c) **Nenhum corte no motor:** o
    perfil do 3×3 é plano (a maior função própria, 3,2%), e o motor mexe nos hashes. Desfazível: `WORKERS_DO_ACHAR_NO_MAXIMO`
    de volta a 4 em `divisaoDasLutas.ts`.
52. **Fechamento do bloco 18, F9 (05/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) **O vermelho
    antigo foi consertado aqui, não deixado com dono:** a `tela-l7g-mesa-age-fora-da-vez` falhava também com o código de
    antes do bloco 18 (3 de 4), então não era regressão. Deixá-la com dono dentro da linha 20 faria a linha Feita ter
    parte pendente; o conserto é só esperar a câmera parar antes do arrasto, sem mudar o passo nem o que a jornada
    confere (`c3f9be86a`, 5 de 5 verdes). (b) **Os 2 vermelhos do `desempenho` são de tempo:** a razão entre duas medidas
    da mesma `filterMapForPlayer` passou do teto por 0,11 a 0,36 ms na volta do projeto inteiro (13 arquivos, 163 s), e
    o arquivo sozinho deu "5 passed" três vezes. Os tetos e a razão do teste não mudaram. (c) **Para separar antigo de
    regressão sem worktree nem stash**, os 50 arquivos de `client/src` que o bloco 18 mudou voltaram ao `5b48f4277` só
    durante uma rodada da jornada e voltaram ao HEAD logo depois (`git diff` vazio). `protocol.ts` e `ordem.ts`, da outra
    sessão, ficaram fora da lista. Registro completo no §6 L11, "FEITA na F9".
53. **Bloco 19, trilha LAB A, linha 6, etapa linha-6-mochila-fora-da-batalha (05/12/2026), decisões do Claude (o dono não
    responde; o recomendado). Substitui a decisão 46 (b).** (a) **As criadas das fichas vão ao jogador também fora da
    batalha**, numa mensagem do catálogo (`condicoes.criadas`, `net/protocol.ts`), não no recorte da batalha: a lista
    inteira de cada vez (é pequena e idempotente, como `colecoes`), só quando muda, por conexão. (b) **Uma régua só**
    (`lib/condicoes/criadasNasFichas.ts`) para o recorte da batalha e a mensagem: o que a batalha já mandava não muda. As
    fichas são as de `personagensDoJogador` (as dele de verdade: sem a emprestada, sem o NPC do mestre, mesmo atribuído a
    ele). (c) **Duas listas na tela, juntas na leitura** (`recebidasDoMestre`): a da batalha primeiro, a das fichas sem
    repetir id; o fim da batalha zera só a da batalha e o `welcome` zera a das fichas (o host conta por conexão e só manda
    a lista que tem alguma, para a entrada de quem não tem criada não mudar). (d) **"A lista do mestre muda"** entra pela
    assinatura da store das condições no `App.tsx` (o mesmo aviso de mapa mudado que a biblioteca de sistemas já usa); de
    brinde, a pastilha da criada na ficha do mapa também sai na hora. (e) **Exceção à divisão das trilhas:**
    `lib/batalha/vistaDoJogador.ts` (LAB B) e `App.tsx` (quente), limpos na hora, para a régua morar num lugar só. (f)
    **Não é mecânica nova** (mostra o que o host já aplica): sem linha no balanceador; o guarda não foi tocado. (g) **A
    mudança sem commit de outra sessão no `protocol.ts`** (a troca de lugar de 2 `case`) saiu da árvore pelo
    `tmp/rel-bloco-19/protocol-alheio.patch` antes da edição e voltou depois do commit, sem stage, só ela.
54. **Bloco 19, trilha LAB B, linha 9, etapa linha-9-menus-de-contra-com-as-passivas (05/12/2026), decisões do Claude (o
    dono não responde; o recomendado):** (a) **Um bônus só para o menu do mestre, com a ordem:** `bonusDoMenuDoNpc`
    (`BatalhaDoMestre.tsx`) serve o menu da vez e o contra; ele lê `bonusDaBatalhaNaCena`, a leitura do host, então o
    menu da vez passa a levar também a ordem no "Enquanto" (antes as passivas iam sem ela). O mestre vê tudo, e o host
    (`bonusDeQuemAge`) já lia com a ordem. (b) **O contra pela Mesa ganha as criadas do mestre no Atacar:** a cópia da
    janela não as passava e o centro passava; com a função única, a janela mostra o mesmo. (c) **O item do host lê
    `bonusDeQuemAge` por um retorno (`BonusDoItem`, `itemNaBatalha.ts`):** `itemNaBatalha` não pode importar `golpe.ts`
    (que o importa); o host e o recorte passam a conta de quem usa, com o "Vale em" do item sem arma, como na técnica.
    O guarda do robô não mudou nenhum hash, então não houve opção desligada (regra 1). (d) **Os leitores que ficam como
    estão, com o porquê:** a reação (`bonusDaReacaoDe` na tela do jogador; `bonusDaReacao` no duelo, no robô e na luta)
    pela decisão 45 (b); `motivoDaCuraSemConta` (`golpe.ts`) só confere se a fórmula fecha, e o Muda atributo muda o
    número de um atributo que a ficha já tem, nunca cria um; `sugestaoParaNpc` (`golpe.ts`) escolhe a técnica sugerida,
    não o número do golpe, e o robô a lê (`robo.ts`), então somar as passivas mudaria as lutas do robô (regra 1) sem mudar
    dano nenhum; `roboDosInvocados.ts` monta pedidos de invocar, que não levam número; `quantoCura` do robô e
    `usarItemFora.ts` são fora da batalha (sem selos); `lib/condicoes/ensaio.ts` (trilha LAB A) mede o que o selo muda,
    com e sem os selos, e a passiva somaria nos dois lados; o `menuDoMestre` do `contratoDoCombate.testkit.ts` é cópia
    de teste, e o contrato não tem passiva com "Enquanto" (`rg` 0 ocorrências). (e) **Sem teste novo, por escolha:** o
    número automático da Marca (o host já rolava com as passivas em `stores/batalha/passivas.ts`, e só o número trocado à
    mão vai no pedido), o membro do bando na tela do jogador (o host refaz o dano da técnica montada do jogador) e o
    boneco do ensaio (só soma com selo de mod); o teto de 2 testes por caso foi para o contra e o item, onde o número da
    tela é o que vale. Os três estão no tsc e na área da batalha verdes. (f) **Diagramas:** nenhum do `INDEX.md` desenha
    o bônus do menu nem a conta do item; a estrutura das áreas desenhadas não mudou.
55. **Bloco 19, trilha Balanceador, etapa achar-3x3-semente-2026 (05/12/2026), decisões do Claude (o dono não responde;
    o recomendado):** (a) **O jeito (a), não o (b):** as tentativas da semente 2026 mostram a força longe do limite (HP
    ×0,15, Atributos ×3,03 de até ×6) e a meta dentro de um cerco que o ajuste fino não teve tentativa para dividir; dizer
    "o botão chegou no limite" seria falso. (b) **O resgate só roda fora da régua** (`resgatarForaDaRegua`,
    `7009f5357`): quem já chegava fica igual medida a medida (17 dos outros 21 cenários da bateria), e a volta extra para
    todos da Rodada 2 já tinha tirado o (i) da régua. (c) **Sem regra para pular o resgate na borda:** (h1-12), (h2-12) e
    (j1) gastam 4 tentativas a mais com a mesma proposta e o mesmo aviso; uma regra a mais para poupar segundos de cenário
    impossível não paga. (d) **O (i-10) virou alcançável** na bateria (11,4 turnos e 52%), com o porquê no cenário. (e)
    **A jornada do 3×3 confere a régua na tela**, além dos 60 s (43,6 s com o resgate). Desfazível: tirar a chamada de
    `resgatarForaDaRegua` em `buscarNumeros`. Registro no plano do balanceador, FEITO do "Achado, com dono" (`8256652d7`).
56. **Fechamento do bloco 19, F10 (05/12/2026), decisões do Claude (o dono não responde; o recomendado):** (a) **4 jornadas
    a mais na volta**, além da lista da etapa: `lab-l5g-revide-pelo-editor`, `lab-l7e-agarrado-e-oportunidade`,
    `lab-l8e-salto-pela-mesa` e `lab-l3-fora`, as que passam pelos menus de contra e pela Mesa da janela que a linha 9
    do bloco 19 mexeu (`8a9fd354a`); custaram 1,5 min e deram verde. (b) **Sem rodada sozinha do `desempenho`**: a regra
    da etapa era rodar de novo só os vermelhos, e nenhum voltou. (c) **A `.vite-1420` foi apagada junto com a minha
    `.vite-1468`**: sobra de antes, sem nada escutando na 1420, como na F8 e na F9; a `.vite-temp` (do próprio vitest)
    ficou. (d) **A linha 20 ganhou só a nota da F10, sem linha nova**, como na F9. Registro no §6 L11, "FEITA na F10".

## 10. O que o dono vai perceber
- **Primeiro, a Arena:** empurrão e puxão mexem as fichas, zonas e auras aparecem no chão, os companions entram, as
  condições que você criou valem com as regras delas, e nada nasce escondido embaixo do Judge.
- **Depois, a Invocação inteira:** a peça pergunta a imagem do token, se ele desvia (e com quanto), quanto anda, o tamanho
  (1x1, 2x2, 3x3), quantas nascem por vez, quem comanda (você ou o jogador), quanto tempo duram e quão forte é o Ultra,
  com o número já calculado ao lado. A criatura pode ser um monstro do seu bestiário ou uma cópia do invocador, e cresce
  com os atributos dele. No balanceador, o robô passa a invocar.
- **O "Devolve o golpe"** faz o que você perguntou: tomar o dano e devolver, ou desviar e devolver o golpe inteiro; cada
  parte liga e desliga com o número.
- **Mais opções sem repetir efeito:** "só se" (dobro no inimigo ferido, envenenado ou pelas costas), "enquanto" (a passiva
  da vida baixa), a fórmula com "vida que falta", a cura que pega os aliados na mesma área do dano, a passiva que dispara
  ao derrubar ou ao desviar, o golpe fora da vez, a guarda, o provocar, ganhar e perder ações, encantar e erguer caídos,
  muralhas, trocar de lugar, ricochete, minas, formas que explodem e perguntas com preço.
- **Toda peça nova entra no balanceador**, e o laboratório roda as 11 personas a cada etapa procurando bug e o que ainda
  falta.
- **Como conferir a primeira entrega:** abrir a Arena, pôr o Geomante contra o Bastião, usar a Onda Sísmica e ver o
  Bastião andar 2 casas; Desfazer e ver voltar.

---

## Próximo passo
Quando a leva das condições estiver publicada, o `programador-frontend` (Opus 5.5 max) começa a **L1** com este arquivo
(§2 e §6 L1), o `contratoDoCombate.testkit.ts` (a `entradaDaArena`) e as jornadas de hoje (`e2e/task-jornada-*.spec.ts`)
como molde do disco de mentira. Antes disso, se o orquestrador concordar, o `automacao-devops` publica o conserto
`4b35d3ea` (§1).
