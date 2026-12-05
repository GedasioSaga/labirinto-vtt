# Plano: balanceador completo ("considerar tudo", 29/11/2026)

Fonte: o literal de 29/11 ~01h25 no fim de `PEDIDOS.md` (print #88, a tabela do que o balanceador considera):
"sobre isso eu quero que você melhore, é para considerar tudo, coloque para sempre que ter uma mudança ou
adição adicionar no balanceamento e ter até um menu do que considerar e não considerar."

O dono não responde perguntas: cada escolha deste plano é **decisão do Claude** (lista no §9), pelo
recomendado. Plano escrito em 29/11/2026 01h28 (date), lendo o código da main em `ae0f6864`.

**Ordem dura:** a construção começa **depois** que a leva das condições
(`docs/design/condicoes-personalizaveis/PLANO.md`, workflow `wf_d5315db6-c40`) fechar e for publicada.
Ela mexe em `lib/condicoes/*`, `lib/batalha/{selos,condicoes,marca,debuffs}.ts`,
`lib/batalha/mecanica/*` e `stores/batalha/selos.ts`, e cria a mecânica v7. Os arquivos que se cruzam
estão marcados com **[CRUZA]** no §6 e resumidos numa tabela no fim dele.

---

## 1. O que existe hoje (diagnóstico conferido no código)

O caminho do "Testar" da tela **Comparar e balancear** (Livros > aba Testar a luta):

```
BalanceadorDaLuta.tsx:178  testarNoWorker(pedido)
  -> balanceadorNoWorker.ts      (1 worker por pedido)
  -> atendimentoDoBalanceador.ts:71  rodarBalanco
  -> balanceador.ts:116          lutaContada (N lutas, semente por índice)
  -> lutaAutomatica.ts:197-213   passo(): passivasDoRobo, depois jogadaDoRobo
       -> robo.ts                decide (reação d20, cura, forma, ajuda, concentrar, golpe)
       -> criarBatalhaStore      A MESMA regra da batalha do app (lutaAutomatica.ts:135)
       -> mesaEmMemoria.ts       cópias das fichas, grade 12x8 só para nascer
```

Conferido:

- **O motor é o mesmo da batalha** (`lutaAutomatica.ts:133-136`). Toda regra que o motor aplica sozinho
  (selos, condições, dano, resistências, acumuladores, passiva de raça) já vale no balanceador. O que falta é
  o que **alguém precisa decidir** (o robô) e o que **a mesa precisa oferecer** (posição, companion,
  invocado, condições do mestre).
- **Bug da marca: CONFIRMADO.** `lutaAutomatica.ts:189-214` responde passivas e a vez, mas nunca chama
  `marcaDoRobo` (`robo.ts:649`). O caminho da Arena (`luta.ts:430`) e o do site (`roboDoDuelo.ts:99`) chamam.
  Efeito: na luta automática o lembrete "Marcar o alvo?" (o Olhar Artístico do Vincent) fica parado na fila
  (`marca.ts:326`), a marca nunca entra e o kit sai mais fraco do que é. O teste da marca no treino
  (`marcaNoTreino.test.ts:148`) passa pelo treino do site (`lutaDeTreino`), não por `lutaAutomatica`: por isso
  ninguém viu.
- **Sem mapa:** a mesa do treino tem casas de nascer (`mesaEmMemoria.ts:323-330`) mas não oferece
  `posicaoDoToken`, `mapaDoAlcance`, `deslocarToken`, `empurrarToken` (`mesaEmMemoria.ts:334-349`). Por isso o
  alcance nunca é conferido (`lib/batalha/golpe.ts:1038`: sem pegada, `null`), aura e zona não existem
  (`stores/batalha/nucleo.ts:93-108`: "a mesa sem mapa não tem aura") e empurrar/puxar não move ninguém
  (`mesa.ts:125-134`).
- **Achado novo, não estava no diagnóstico:** a mesa do treino também não tem `condicoesCriadas`
  (`mesa.ts:113-118`, lida em `stores/batalha/selos.ts:200` e `nucleo.ts:127`). No balanceador, a condição
  **criada pelo mestre no catálogo** entra só pelo nome, sem as peças dela. Depois da leva das condições, a
  variação e a própria que moram na técnica valem; a do catálogo continua só nome. Entra na B4.
- **Achado novo:** o robô monta todos os golpes da vez para **um alvo só** (`robo.ts:596`, `:389`). Se esse
  alvo "não pode ser alvo" (bloqueio `naoAlvo`, `golpe.ts:401`), a regra recusa todos e o robô passa a vez.
  A sugestão de alvo (`golpe.ts:1746-1760`) não confere o bloqueio. E a técnica de "vários alvos (até N)"
  acerta só 1. Entra na B5.
- **Achado novo:** o treino liga a batalha com `regras: null` (`lutaAutomatica.ts:250`): as regras do campo
  da cena não entram. Fica de fora de propósito (a luta de teste não tem cena) e aparece na lista "o que
  ficou de fora".

---

## 2. Inventário: tudo o que uma ficha pode ter x o que o robô faz

Legenda: **SABE** = o robô decide e usa. **MOTOR** = a regra aplica sozinha, ninguém decide (já conta).
**PULA** = o robô vê e não usa, calado. **IGNORA** = a mesa do treino não oferece, a regra nunca dispara.
**Etapa** = onde passa a valer, e a opção do menu (§3) que a liga.

### 2.1 Decisões da vez (ações)

| Coisa | Hoje | Onde | Etapa / opção |
|---|---|---|---|
| Atacar com cada arma equipada (a mais forte primeiro) | SABE | `robo.ts:307-334` | fica |
| Técnica de golpe com dano lido (ou "% da vida do alvo") | SABE | `robo.ts:379-393`, `:371-376` | fica |
| Técnica marcada **À mão** no cartão, ou efeito "aMao" | PULA | `robo.ts:231` | fica pulada, com motivo (B3) |
| Técnica de **custo "pergunta"** (a tela perguntaria) | PULA | `robo.ts:231`; passiva `:729` | B5, opção `custoPerguntado` (paga o custo de partida) |
| Técnica sem ação ou de ação "passiva" | PULA | `robo.ts:231` | é passiva: vai pelas passivas |
| Dano ilegível (sem número; "Dano da arma" sem arma) | PULA | `robo.ts:385-386`, `:374-375` | fica pulada, com motivo |
| Custo em HP que derruba quem usa | PULA | `robo.ts:222-227` | fica (decisão sensata), com motivo |
| Buff, "em si" ou "nos aliados" **com** número de dano | PULA | `robo.ts:256` | B9 (esperta: vira golpe com selo) |
| Técnica sem dano que não é cura, Buff nem Debuff | PULA | `robo.ts:258` | fica, com motivo ("o robô não sabe o que ela faz") |
| Cura abaixo de 60% (crítica 30%), 2 feridos no máximo | SABE | `robo.ts:127-133`, `:456-476` | opção `cura` |
| Buff/Debuff sem dano só em rodada ímpar; sem selo só na rodada 1 | SABE (simples) | `robo.ts:266-269`, `:541-562` | opção `apoio`; B9 tira a paridade na esperta |
| Concentrar (de graça na 3ª carga, ou esperando recarga 2x maior) | SABE | `robo.ts:621-631` | opção `concentrar` |
| Alvo = inimigo de pé mais ferido | SABE (simples) | `robo.ts:596`, `golpe.ts:1746` | B5 (muda de alvo se recusado); B9 (esperta: abate) |
| Vários alvos (até N) | PULA (só 1) | `robo.ts:389` | B5, sempre |
| Área (linha, quadrado, raio, cruz, leque) | IGNORA (1 alvo, sem casas) | `robo.ts:389`; `golpe.ts:1038` | B7, opção `mapa` |
| Variante da técnica (os chips da mira) | PULA (vai sem) | `robo.ts:349-368` | fica (a de partida), com motivo |
| Bala especial da arma (`balaId`, a Bala de Prata) | PULA | `robo.ts:315`, `:349-368` | B5, opção `consumiveis` (a melhor bala que tiver) |
| Surpresa | PULA (sempre `false`) | `robo.ts:315`, `:359` | fica (decisão de mesa, não de ficha) |
| Perfurante | SABE (o da ficha) | `robo.ts:389` | fica |
| Pergunta na hora | 1ª resposta | `robo.ts:353` | B9 (esperta: a resposta de mais dano) |
| Imbuir | nunca ("Não") | `robo.ts:351-352` | B5, opção `imbuir` (Sim quando paga e sobra SP do golpe) |
| Item consumível (pedido `item`) | PULA (nunca pede) | `combate.ts:569`; nenhum pedido de item em `robo.ts` | B5, opção `consumiveis` |
| Transformação desligada que ele paga | SABE | `robo.ts:483-492` | opção `formas` |
| Forma que **troca** outra ligada do mesmo grupo | PULA | `robo.ts:487` | B9 (esperta: troca se a nova é melhor) |
| Forma em que **o mestre decide os números** | PULA | `robo.ts:487`, `mecanica/formaDoMestre.ts` | B9 (números de partida; sem eles, pula com motivo) |
| Desfazer forma | PULA (nunca) | `robo.ts:112-113` | B9 (esperta: desfaz quando o custo por turno come o SP do golpe) |
| Andar | IGNORA | `mesaEmMemoria.ts:334-349`; `duelo.ts:93-96` | B7, opção `mapa` |
| Contra-ataque gasto em se mover (`mover` com `contraDe`) | PULA | `combate.ts:550` | B7 |
| Evoluir (custo digitado) | PULA | `stores/batalha/tipos.ts:271` | fica, com motivo |
| Contador manual | PULA | `stores/batalha/tipos.ts:350` | fica, com motivo |
| Pedir ajuda ao aliado (`ajudaDe`) | "Só na mesa" | `lutaAutomatica.ts:134` | fica, com motivo |
| Pôr selo à mão ("Pôr selo...") | PULA (de propósito) | `robo.ts:112` | fica |
| Carta de **bando** (invocados) | PULA | `robo.ts:584` | B8, opção `invocacao` |

### 2.2 Defesa (reação)

| Coisa | Hoje | Onde | Etapa / opção |
|---|---|---|---|
| Rolar d20 com o bônus dos selos, ficar com a melhor saída (esquiva > metade > cheio) | SABE | `robo.ts:202-209`; `reacaoDoBoneco.ts:28-31`, `:56-58` | fica |
| Vaga "Fica parado" | SABE | `reacaoDoBoneco.ts:55` | fica |
| Saída **contra-ataque** | PULA (nunca) | `reacaoDoBoneco.ts:30` | B6, opção `contraAtaque` (**FEITO** em `8ee84b5e`) |
| **Técnica de reação** (uso reação ou ativa-ou-reação, pedido `tecnica`) | PULA | `reacaoDoBoneco.ts:54-55`; `combate.ts:591-603`; `reacaoComTecnica.ts:204` | B6, opção `reacoes` (**FEITO** em `8ee84b5e`) |
| Overload e Surpresa: só a técnica que vale contra elas defende | toma cheio | `reacaoDoBoneco.ts:54-55` | B6 (a técnica com `valeContra`) (**FEITO** em `8ee84b5e`) |
| Devolve (peça `devolve`), defesa anula / fica / rola | PULA (vem com a técnica de reação) | `pecas.ts:383`; `modelo.ts:669-676` | B6 (**FEITO**: a defesa que anula; a saída "rola" fica com a B9) |
| Reagir por perto (no lugar do aliado, `por`) | PULA | `combate.ts:601-602`; `reacaoComTecnica.ts:230` | B6 (só com o mapa: precisa de "perto"); a B6 deixou para a B7 |
| Rerolar com Ponto Saga | PULA | `combate.ts:577` | fica, com motivo |

### 2.3 Fora da vez (passivas, lembretes)

| Coisa | Hoje | Onde | Etapa / opção |
|---|---|---|---|
| Lembrete da passiva, "a cada turno", Preparação para a Batalha (+20 no maior atributo) | SABE | `robo.ts:684-698` | opção `passivas` |
| Lembrete da saída da condição (sempre tenta sair) | SABE | `robo.ts:693-694` | fica |
| Passiva "pronta" pelo gatilho, que ele paga | SABE | `robo.ts:723-733` | opção `passivas` |
| Passiva de custo "pergunta" | PULA | `robo.ts:729` | B5, opção `custoPerguntado` |
| Passiva "sempre" e passiva de raça | MOTOR | `robo.ts:709-711`; `pecas.ts:238` | fica |
| Lembrete da **marca** ("Marcar o alvo?") | **BUG: nunca responde** | `lutaAutomatica.ts:189-214` x `luta.ts:430` | B3, sempre (é conserto) |

### 2.4 Peças da técnica (`FAMILIAS_DAS_PECAS`, `lib/batalha/mecanica/pecas.ts:107`, mais o acumulador do editor)

| Peça | Hoje | Onde | Etapa |
|---|---|---|---|
| `pergunta` | 1ª resposta | `robo.ts:353` | B9 (esperta escolhe) |
| `imbuir` | nunca | `robo.ts:351-352` | B5 |
| `gatilho` (Dispara sozinha, ao acertar / ao receber) | MOTOR; o "ativar" vira lembrete que o robô responde | `pecas.ts:216`, `:235`; `robo.ts:695-697` | fica |
| `raca` | MOTOR | `pecas.ts:238` | fica |
| `transformacao` (Overload, agir 2x, técnica nova) | SABE pelas formas; a carta extra é MOTOR | `robo.ts:483-492` | B9 completa |
| `status` (muda atributo) | MOTOR (vem no golpe ou na forma) | `pecas.ts:301` | fica |
| `diminui` | MOTOR | `pecas.ts:308` | fica |
| `marca` | MOTOR no acerto; a pergunta "Marcar?" vai pela 1ª resposta | `pecas.ts:329`; `robo.ts:353` | B3 (lembrete) |
| `invocacao` | PULA (sem dano: papel `null`) | `pecas.ts:365`; `robo.ts:253-259` | B8 |
| `devolve` | PULA | `pecas.ts:383` | B6 |
| `valor` (valores da ficha) | MOTOR (leitura) | `pecas.ts:359` | fica |
| `resiste` | MOTOR | `pecas.ts:403` | fica |
| `acumulador` (editor: `REGISTRO_DAS_PECAS`) | MOTOR (eventos, bônus); o gasto "na hora" vai pela resposta de partida | `acumuladorNaBatalha.ts:223`, `:403`; `robo.ts:353` | B9 (esperta gasta quando dá abate) |
| peças novas da **v7** (leva das condições) | a mapear quando a leva fechar | `docs/design/condicoes-personalizaveis/PLANO.md` | B3 (o registro obriga) |

### 2.5 Mecânica geral (`lib/batalha/mecanica/modelo.ts`)

| Campo | Hoje | Onde | Etapa |
|---|---|---|---|
| `uso` ativa | SABE | `modelo.ts:651` | fica |
| `uso` reacao / ativaOuReacao | PULA | idem; `reacaoDoBoneco.ts` | B6 |
| `uso` passiva | SABE (passivas) | idem | fica |
| `uso` manter ("Ligar e manter") | A CONFERIR na B3 (entra como ajuda se tiver selo; o custo por turno é lembrete) | `modelo.ts:646-651`; `robo.ts:692` | B3 classifica |
| `teste` reação / não erra / resistência / disputa | MOTOR | `modelo.ts:206-211` | fica |
| `alvo.forma` um | SABE | `modelo.ts:116` | fica |
| `alvo.forma` varios (até N, dividir dano) | PULA (1 alvo) | `modelo.ts:117`; `robo.ts:389` | B5 |
| `alvo.forma` linha / quadrado / raio / cruz / leque | IGNORA (1 alvo) | `modelo.ts:118-122` | B7 |
| `alvo.quem` si / aliados | SABE (cura, ajuda) | `robo.ts:467`, `:556` | fica |
| `alvo.quem` todos / escolha | PARCIAL (1 inimigo) | `modelo.ts:124` | B7 (a área poupa aliado) |
| `alvo.estado` caído (Reviver) | PULA (caídos saem da lista) | `robo.ts:190`; efeito `reviver` `modelo.ts:333` | B5, opção `cura` (revive aliado caído) |
| `corpoACorpo`, `alcanceDoValor`, `areaDoValor` | IGNORA (sem conferir alcance) | `modelo.ts:559-561`; `golpe.ts:1038` | B7 |
| `exigeEtiqueta` (material, kit magnético) | MOTOR | `modelo.ts:561` | fica |
| `custos` SP / HP / Escudo | SABE (a regra cobra) | `robo.ts:222-236` | fica |
| `custoEmItem` (gasta da mochila) | MOTOR (a regra apaga sem item) | `modelo.ts:398-399` | fica |
| `limite` (usos, recarga) | MOTOR | `modelo.ts:102` | fica |
| `acao` movimento | MOTOR (a regra cobra a Ação de Movimento) | `modelo.ts:561` | B7 (o robô também anda) |
| `golpe` bate (impacto, cortante, perfurante) e causa (queimadura, veneno, congelamento, choque, cegueira, enfraquecer, outro) | MOTOR | `modelo.ts:469-470`, `:484-495` | fica |
| Efeito `selo` | SABE (ajuda, debuff, golpe com selo) | `modelo.ts:324`; `robo.ts:494-529` | fica |
| Efeito `cura` | SABE | `modelo.ts:327`; `robo.ts:431-476` | fica |
| Efeito `tirarSelos` | A CONFERIR na B3 (entra como cura quando `limpezaDe` lê; senão pula) | `modelo.ts:329`; `mecanicasAMao.ts:1441` | B5 (esperta tira o negativo pior) |
| Efeito `dreno` | MOTOR | `modelo.ts:331` | fica |
| Efeito `reviver` | PULA | `modelo.ts:333` | B5 |
| Efeito `mover` (empurra, puxa, leva quem usa) | IGNORA (sem `deslocarToken`) | `modelo.ts:335`; `mesa.ts:134` | B7 |
| Efeito `zona` | IGNORA (sem posição) | `modelo.ts:337`; `nucleo.ts:98` | B7 |
| Efeito `aMao` | PULA | `modelo.ts:339` | fica, com motivo |

### 2.6 Condições (`lib/condicoes/modelo.ts`)

| Família (`FAMILIAS_DA_CONDICAO`, `:65`) | Hoje | Etapa |
|---|---|---|
| `vez`, `atributo`, `danoCura`, `gatilho`, `marca`, `contra`, `anula`, `ataque` | MOTOR | fica |
| `bloqueio` perdeVez, naoReage, reageDesv, naoDesvia, naoTecnica, soSimples | MOTOR | fica |
| `bloqueio` **naoAlvo** | MOTOR recusa, e o robô perde a vez (alvo único) | B5 |
| `bloqueio` **naoMove** | IGNORA (ninguém anda) | B7 (o robô respeita) |
| `deslocamento` (% do passo, Lento) | IGNORA (ninguém anda; o limite já lê o %: `acoes.ts:98`) | B7 |
| `aura` | IGNORA (`nucleo.ts:93-108`) | B7 |
| Saídas (`TIPOS_DE_SAIDA`, `:174`): teste, pagar, cura, dano, agir | SABE (sempre tenta sair, `robo.ts:694`) | fica |
| Prazo (turnos, próximo golpe, até tirar, batalha) | MOTOR | fica |
| Condição **criada pelo mestre no catálogo** | IGNORA as peças (só o nome) | B4, opção `condicoesDoMestre` |
| Selos com regra pelo nome (`SELOS_COM_REGRA`, `lib/batalha/condicoes.ts:144`) | MOTOR | fica |

### 2.7 Itens e armas (`lib/itens/modelo.ts:18`, `lib/batalha/itemNaBatalha.ts`)

| Coisa | Hoje | Onde | Etapa |
|---|---|---|---|
| Arma corpo / fogo / híbrida / arremesso | SABE (Atacar) | `robo.ts:216-219`, `:323-334` | fica |
| Arma **montada** (construtor C8, efeito com usos) | PULA | `robo.ts:308-310` | B5 (o dano das peças pela mesma leitura do item) |
| Arma de dano à mão | PULA | `robo.ts:218` | fica, com motivo |
| Arma de pente vazio ou recarregando | PULA até voltar | `robo.ts:218` | fica |
| Munição / balas especiais | PULA a especial | `robo.ts:315` | B5 |
| **Consumível** ("Ao usar": curar, tirar condição, condição, dano, muda atributo) | PULA | `itemNaBatalha.ts:46`, `:157` | B5 |
| Equipamento (bônus de CA, Escudo, atributo) | MOTOR | `lib/itens/editorDoItem.ts:74` | fica |
| "Ao acertar" da arma | MOTOR | `lib/batalha/aoAcertarDoItem.ts` | fica |
| Outros (só narra) | não se aplica | `itemNaBatalha.ts:56-69` | fica |

### 2.8 Companions, invocação

| Coisa | Hoje | Onde | Etapa |
|---|---|---|---|
| Companions da ficha (Rei Lázaro com 3) | ~~IGNORA~~ **SABE desde a B8 (01/12, `6b10442e3`)**: entram antes da 1ª vez (`levarOsCompanions`), vaga `a1c1` na mesa (`porCompanionsAoLado`) | `mesaEmMemoria.ts` (`comOsCompanionsDasFichas`), `lutaAutomatica.ts` | B8, opção `companions` |
| Técnica de invocação | PULA (e a mesa sem `criarInvocado`) | `robo.ts:113`; `mesa.ts:45-56` | B8, opção `invocacao` |
| Dano de vaga nascida no meio da luta | fica FORA do balanço; **B8: o do companion soma no dono** (dano e cura, `companionDe`); o golpe do bando soma no dono desde a L2 | `balanceador.ts` (`balancoDasLutas`) | B8 (soma no dono) |

### 2.9 Mapa e cena

| Coisa | Hoje | Etapa |
|---|---|---|
| Posição, alcance, parede | IGNORA (`golpe.ts:1031-1038`; `MAPA_SEM_PAREDES` em `lib/batalha/alcance/quemEntra.ts:25`) | B7 |
| Luz e escuridão (requisito) | IGNORA ("não sei", `mesa.ts:80-83`) | fica, com motivo (a arena de teste não tem luz) |
| Regras do campo da cena | IGNORA (`lutaAutomatica.ts:250`) | fica, com motivo |

---

## 3. O menu "O que considerar"

### 3.1 Onde e como

Um bloco recolhível **"O que considerar"** na tela, entre a meta e os botões Testar / Achar os números
(`BalanceadorDaLuta.tsx:445`). Uma linha por opção com chave liga/desliga e uma frase do que ela faz.
Embaixo, o seletor **Estratégia do robô: Simples ou Esperta**. Padrão: **tudo ligado** e **Esperta**.
Botão "Ligar tudo". O menu mostra **só as opções já construídas** (cada etapa acrescenta as suas): nada de
chave apagada esperando etapa futura.

As opções vivem em um objeto só, `OpcoesDoRobo` (arquivo novo `lib/treino/opcoesDoRobo.ts`, puro):

```ts
// ilustrativo
interface OpcoesDoRobo {
  estrategia: 'simples' | 'esperta'
  cura: boolean; apoio: boolean; concentrar: boolean; passivas: boolean; marca: boolean
  formas: boolean; consumiveis: boolean; imbuir: boolean; custoPerguntado: boolean
  reacoes: boolean; contraAtaque: boolean; mapa: boolean
  companions: boolean; invocacao: boolean; condicoesDoMestre: boolean
}
OPCOES_DE_HOJE        // exatamente o robô de hoje: o site e a Arena usam este
OPCOES_DO_BALANCEADOR // tudo ligado + 'esperta': o padrão da tela
```

| Opção (rótulo na tela) | Desligada = | Etapa |
|---|---|---|
| Curar aliados | o robô nunca cura | B4 (já existe) |
| Buff e Debuff | nunca usa técnica de apoio | B4 (já existe) |
| Concentrar | nunca concentra | B4 (já existe) |
| Passivas e lembretes | responde todo lembrete com "Agora não" e nunca ativa | B4 (já existe) |
| Marca | responde "Agora não" à marca | B4 |
| Transformações | nunca ativa forma | B4 (já existe) |
| Condições do mestre | a criada no catálogo vale só pelo nome (o de hoje) | B4 |
| Itens consumíveis e balas | nunca usa item nem bala especial | B5 |
| Imbuir | sempre "Não" | B5 |
| Custo perguntado na hora | pula a técnica de custo "pergunta" | B5 |
| Técnicas de reação | defende só com o d20 | B6 |
| Contra-ataque | nunca escolhe a saída contra | B6 |
| Mapa (andar, alcance, área, aura, zona, empurrar) | luta sem posição, como hoje | B7 |
| Companions | o dono luta sozinho (as fichas ligadas não entram) | B8 (feita, 01/12) |
| Invocação | pula a técnica de invocar | B8 |
| Estratégia Simples / Esperta | Simples = o robô de hoje | B9 (Esperta; seletor feito na B9a, 01/12) |

### 3.2 A opção vale no Worker

- `protocoloDoBalanceador.ts`: os dois pedidos (`balanco`, `achar`) ganham `opcoes?: OpcoesDoRobo`.
- `atendimentoDoBalanceador.ts`: `opcoesDoFio(valor)` relê; chave desconhecida é ignorada, chave ausente
  vale o padrão do balanceador (página e worker saem no mesmo pacote), tipo torto = erro de forma.
- `balanceador.ts`: `rodarBalanco` e `medir` (do "Achar os números") passam `opcoes` para
  `lutaContada`/`lutaAutomatica` (`PedidoDeLuta.opcoes`, ausente = `OPCOES_DE_HOJE`). A luta típica refeita
  (`balanceador.ts:198`) leva as mesmas opções.
- `stores/balanceadorStore.ts`: `opcoes` no estado e na chave da montagem (`chaveDaMontagem(..., extra)`):
  mudar uma opção deixa o resultado de antes marcado como velho, como mudar a semente.
- Mesma semente + mesmas opções = mesma luta. Opção diferente = outra luta (dito no resultado).

### 3.3 O resultado diz o que ficou de fora

`BalancoDaSerie` ganha `cobertura` (tipo em `balanceadorComum.ts`), montada no worker:

1. **Desligado por você:** as opções desligadas, por nome.
2. **O robô ainda não faz:** as linhas `pula` do registro (§4) que aparecem nas fichas desta luta, com o
   motivo do registro ("luz e escuridão: a arena de teste não tem luz").
3. **Técnicas puladas, por ficha:** inventário estático das fichas (arquivo novo
   `lib/treino/inventarioDaLuta.ts`, roda uma vez antes das lutas, usa as mesmas leituras do robô:
   `tecnicasNoMenu`, `formasNoMenu`, `passivasDe`, `vagasDeUsarNaBatalha`). Frase:
   "Vincent: pulou 3 técnicas: Olhar Artístico (custo perguntado na hora), Desenho Livre (dano à mão),
   Golpe Final (o custo em HP o derrubaria)."
4. **Nunca usou em N lutas:** técnica que o robô sabe usar mas teve 0 usos (dos `usos` que `lutaContada` já
   conta). Frase: "Bolha: nunca usada em 100 lutas (ninguém ficou abaixo de 60%)", quando o motivo é
   conhecido, ou só "nunca usada".

Na tela (`ResultadoDoBalanco.tsx`), um cartão **"O que ficou de fora"** logo abaixo do placar, recolhido
quando está vazio ("Considerou tudo o que as fichas têm").

---

## 4. O "sempre": toda peça nova entra no balanceador

### 4.1 O registro único

Arquivo novo **`client/src/lib/treino/coberturaDoRobo.ts`** (puro, sem React, sem store). Uma tabela por
eixo, cada uma tipada como `Record` exaustivo da união do motor, com `satisfies`:

```ts
// ilustrativo
type Cobertura =
  | { como: 'motor' }                                            // a regra aplica sozinha
  | { como: 'robo'; opcao: keyof OpcoesDoRobo | null }           // o robô decide (null = sempre)
  | { como: 'pula'; motivo: string; opcao?: keyof OpcoesDoRobo } // o motivo vai para a tela

COBERTURA_DAS_PECAS          satisfies Record<FamiliaDaPeca | 'acumulador', Cobertura>
COBERTURA_DOS_EFEITOS        satisfies Record<Efeito['tipo'], Cobertura>
COBERTURA_DOS_USOS           satisfies Record<UsoDaMecanica, Cobertura>
COBERTURA_DAS_FORMAS         satisfies Record<FormaDoAlvo['tipo'], Cobertura>
COBERTURA_DOS_TIPOS_DO_GOLPE satisfies Record<TipoDoGolpe, Cobertura>
COBERTURA_DA_CONDICAO        satisfies Record<FamiliaDaPecaDaCondicao, Cobertura>
COBERTURA_DOS_BLOQUEIOS      satisfies Record<BloqueioDaCondicao, Cobertura>
COBERTURA_DAS_SAIDAS         satisfies Record<TipoDaSaida, Cobertura>
COBERTURA_DOS_ITENS          satisfies Record<TipoDoItem, Cobertura>
COBERTURA_DAS_PECAS_DO_ITEM  satisfies Record<PecaDoItem['tipo'], Cobertura>
COBERTURA_DOS_PEDIDOS        satisfies Record<PedidoDeAcao['tipo'] | PedidoDeReacao['tipo'] | PedidoDePassiva['tipo'], Cobertura>
COBERTURA_DAS_ACOES_DA_LOJA  satisfies Record<AcaoDaLoja, Cobertura>          // cada função da store da batalha
COBERTURA_DA_MESA            satisfies Record<keyof MesaDaBatalha, Cobertura> // cada capacidade da mesa
```

O robô **lê os motivos daqui** (o "pula" do `robo.ts` deixa de ser texto solto). Assim o registro entra no
pacote do Worker (o robô é embutido em `lobby/nuvem` via `duelo.ts`): o tsc do Worker também confere.

### 4.2 Como falha

1. **tsc (portão principal, roda em toda publicação):** tipo novo na união (peça, efeito, uso, forma,
   família de condição, bloqueio, saída, tipo de item, pedido, função nova da store, capacidade nova da
   mesa) sem linha na tabela = erro de tipo no `satisfies`. O `scripts/publicar-versao.cjs` roda o tsc de
   `lobby/nuvem` e a publicação do app roda o tsc do client: nada sai sem a linha. É o portão que não
   depende de alguém lembrar de rodar teste (o dono pediu testes só quando ele mandar).
2. **`coberturaDoRobo.test.ts` (o que o tsc não vê):**
   - cada lista de execução (`FAMILIAS_DAS_PECAS`, `FAMILIAS_DA_CONDICAO`, `BLOQUEIOS_DA_CONDICAO`,
     `TIPOS_DE_SAIDA`, `TIPOS_DO_ITEM`, `TIPOS_QUE_BATEM` + `TIPOS_QUE_CAUSAM`, `SELOS_COM_REGRA`, as chaves
     de `REGISTRO_DAS_PECAS` do editor, as funções do estado da store criada por `criarBatalhaStore`) tem
     linha, e nenhuma linha sobra;
   - cada `opcao` citada existe em `OpcoesDoRobo`, e cada motivo tem pelo menos 12 caracteres;
   - o inventário (`inventarioDaLuta`) passado em **todos os modelos de técnica e de item de fábrica**
     (`mecanica/modelos.ts`, `modelosDaArma.ts`, `modelosDeItem.ts`) e nas condições de fábrica não dá
     nenhuma classificação "desconhecida".
   Mensagem do vermelho: "Peça nova XYZ sem linha em lib/treino/coberturaDoRobo.ts: diga como o robô a usa
   ou por que pula."
3. **Quem cria mecânica nova** faz 3 coisas: a linha no registro; se for `robo`, o uso no robô atrás da
   opção; se pedir opção nova, a chave no menu. O cabeçalho de `coberturaDoRobo.ts` e o do registro do
   editor (`components/batalha/editor/pecas/registro.ts`) dizem isso em uma linha.

---

## 5. Mapa simples e custo de performance

### 5.1 O custo de hoje (medido em 28/11, `tmp/rel-kit-magnetico/notas.md:100-122`)

| Medida | Valor |
|---|---|
| 100 lutas 6x6 (sonda `rodarSerie`, Marinheiro, semente 1) | 2,6 a 4,2 s em 06/11; **22,6 s** em 28/11 (1540 rodadas) |
| Por luta | ~225 ms (~15 rodadas, ~1,2 ms por vez) |
| Perfil dos 22,6 s | `setState` do zustand 3,0 s (copia o estado a cada gravação), `normalizar` 1,0 s, `danoSugeridoDoAtaque` 1,6 s, o robô decidindo 4,1 s, o resto espalhado |
| "Testar" 500 lutas 6x6 hoje (conta sobre o medido) | ~110 s |
| "Achar os números" 6x6 hoje (40 lutas x 8 a 20 tentativas + 200 de conferência; conta) | ~2 a 4 min |

### 5.2 Estimativa do mapa (ordem de grandeza, sobre o perfil medido)

- Andar: uma busca em largura em 96 casas (12x8) por vez: 10^2 a 10^3 operações, menos de 0,05 ms.
- Conferir alcance e área: `foraDasCasas` por tentativa de golpe, 3 a 10 tentativas por vez: menos de 1 ms
  por luta.
- Aura e zona: `fichasNaAura` com 12 fichas, só quando há selo de aura (`temAura` corta antes).
- **O caro é o passo a mais:** andar é uma gravação a mais na store por vez (~180 por luta 6x6, sobre ~500
  passos de hoje). Com o `setState` de hoje, **+25% a +40%** no tempo. Sem otimizar: 22,6 s viram ~30 s por
  100 lutas 6x6. Por isso a otimização (B1) vem antes e o mapa (B7) tem portão de tempo medido.

### 5.3 O mapa do teste

- **Grade:** a da Arena que a mesa já usa para nascer: 12x8 com 2 lados (`GRADE_DO_TREINO`), casas iniciais
  de `casasIniciais` (Lado A nas 2 colunas da esquerda, B nas 2 da direita, `mesaEmMemoria.ts:271-291`).
  Distância entre os lados: 8 a 11 casas. Sem paredes (o mapa do alcance com a grade real e sem segmentos).
- **Mesa:** `criarMesaEmMemoria` ganha posições mutáveis (só com `opcoes.mapa`) e passa a oferecer
  `posicaoDoToken`, `mapaDoAlcance`, `deslocarToken`, `empurrarToken`, `voltarEmpurrao`. Com isso o motor
  liga sozinho o alcance (`golpe.ts:1038`), a aura e a zona (`nucleo.ts:98`) e o empurrar/puxar.
- **Andar do robô** (arquivo novo `lib/treino/movimentoDoRobo.ts`, puro e determinístico):
  1. a vez começa; se `naoMove`, não anda;
  2. para cada golpe candidato, na ordem de hoje: se o alvo já está no alcance, nada a andar;
  3. senão, busca a casa mais perto (passos de `passoEmBatalha`, sem paredes, casas ocupadas fora) dentro do
     limite da vez (`acoes.blocos.limite`, que já lê o rank de Agilidade e o % de deslocamento,
     `acoes.ts:98`) de onde o golpe alcança; vale o primeiro golpe que dá; empate pela ordem das casas;
  4. nenhum alcança: anda o limite inteiro na direção do alvo e tenta o que couber (concentrar, apoio);
  5. limite nulo (ficha sem rank de Agilidade): 6 casas por vez, e o resultado avisa.
  Cada andar é um passo da luta: `somarCaminho` na store e a posição na mesa.
- **Área:** com o mapa, a técnica de área escolhe o centro e a direção que pegam mais inimigos e nenhum
  aliado (quando pega todos), por `fichasNaForma` (`lib/batalha/alcance/quemEntra.ts:102`); o pedido leva
  `ponto`, `centroId` e `direcao`.
- **A luta gravada** (`LutaGravada`, pausar e voltar) ganha as posições: `VERSAO_DA_LUTA_GRAVADA` 2; a 1
  continua sendo lida (sem mapa).
- **Portão de tempo da B7:** 100 lutas 6x6 com mapa até 1,4x o número da B1 (meta: 7 s ou menos).
  **Nota da T0 (01/12, auditor do bloco 8):** a meta de 7 s vale para os Marinheiros (o 6x6 da B1: 2,7 a 2,9 s com e sem
  o mapa, dentro). As personas do laboratório NÃO cabem nela, nem sem o mapa: sem 20 a 29 s, com 17 a 26 s (máquina
  disputada); o mapa não é a causa (razão 0,93x, medida sem viés). O que falta para elas está na B7d ("Ficou da B7c" (f); antes, "Ficou da B7" (f)).

---

## 6. Etapas (em sequência, 1 dono por vez)

Antes de cada etapa: `git status` (não pegar `net/protocol.ts`, `stores/batalha/ordem.ts` nem arquivos de
outras frentes), disco de 8 GB ou mais, RAM de 6 GB ou mais, **1 tsc por vez**
(`NODE_OPTIONS=--max-old-space-size=6656`). Commit só dos próprios caminhos (`git commit -- <caminhos>`). Ao
fim de cada etapa: tsc do client e, quando mexer no robô ou na store, `tsc -p lobby/nuvem/tsconfig.json` +
`lib/nuvem/pureza.test.ts`. Testes: os 1 a 3 de cada etapa, e só eles (a B1 é linha de otimização: com
testes, regra do dono). Modelo: Opus xhigh; nenhuma etapa pede max.

### B0. Esperar a leva das condições

- Pronto quando: o workflow `wf_d5315db6-c40` fechou (E1-E8), passou no verificador e saiu publicado; a
  0.6.16 também.
- Nada a construir. Ler o PLANO das condições para as famílias novas da v7 (entram no registro da B3).

### B1. Otimizar o motor do treino (1 thread)

- Dono: `otimizador-performance`.
- Arquivos: `stores/batalha/*` (**[CRUZA]** `stores/batalha/selos.ts`, E3 das condições; `nucleo.ts`, onde a
  leva lê `condicoesCriadas`), `stores/batalhaFabrica.ts`, `lib/batalha/golpe.ts` (cache de
  `danoSugeridoDoAtaque` por ficha e arma dentro da vez), `lib/treino/robo.ts` (o que não muda dentro da vez
  calculado uma vez), `lib/treino/lutaAutomatica.ts`.
- Rumo (medir antes de cada mudança, perfil no `cemLutas.desempenho`): gravação da store sem copiar o estado
  inteiro no modo treino (`criarBatalhaStore` já recebe `treino: true`), `normalizar` só do que mudou,
  registro de texto opcional nas lutas contadas (a luta típica é refeita com registro), a fórmula do dano
  lida uma vez por vez.
- Pronto quando: 100 lutas 6x6 em **5 s ou menos** (o alvo do teste de desempenho), medido 3 vezes; e a
  mesma semente dá **o mesmo resumo** de antes, byte a byte, no treino, no duelo e na luta v4.
- Testes (3): `cemLutas.desempenho.test.ts` (existe); novo `lutaAutomatica.igual.test.ts`: 20 sementes 2x1 e
  6x6, o hash do registro igual ao gravado antes da otimização (gravado na main antes de mexer);
  `lutasNoWorker.test.ts` (existe).

**B1: FEITA em 30/11/2026** (`otimizador-performance`). Commits: `d072ec931` (o hash gravado na main antes de
mexer), `6d2a6c4be` (a store), `c2b2148f0` (`normalizar`), `4d71a2070` (a vida e os cartões ligados + o teste
da cobertura), `d4a97bac2` (o hash por Web Crypto e o teste no grupo `lento`). Nenhuma regra mudou.

- **O hash** (`lib/treino/lutaAutomatica.igual.test.ts`, grupo `lento`, 50 a 130 s): 20 sementes
  (`sementeDaLuta(1, i)`) em 8 casos. Treino passo a passo: 2x1 (Zé e Lia x Marinheiro) e 6x6 de Marinheiros com
  `OPCOES_DO_TREINO`; e as personas do laboratório com `OPCOES_DO_BALANCEADOR` e o catálogo
  `CONDICOES_DO_LABORATORIO`, em 6x6 (as 12 fichas) e em 2x1 (Mira e Presa x Bastião; Bastião e Clériga x Brakka):
  é por aí que entram o Devolve (Revide do Brakka), o "Age fora da vez" (comando da Mira na Presa), a Guarda
  (Bastião na Clériga) e a condição criada do catálogo (Ferida Aberta). Duelo (`aplicarJogada`) e luta v4 em
  times (`aplicarJogadaNaLuta`), 2x1 e 6x6, jogados pelo robô. O hash leva cada passo, a linha nova do registro e o
  resumo do fim; tira a hora (`quando`) e troca os ids de `crypto.randomUUID` pela ordem em que aparecem (sem
  isso, duas rodadas da main já davam hashes diferentes). O duelo e a luta v4 dão o mesmo hash (o mesmo motor).
  Conferido igual depois de cada commit.
- **Medidas** (`cemLutas.desempenho.test.ts`, 100 lutas pelo `atenderPedido`, ms, 3 vezes cada):

  | | 6x6 em espelho | 2x1 |
  |---|---|---|
  | Antes (main `5988dd7c0`) | 5320 / 6716 / 5594 | 1212 / 1828 / 1446 |
  | Depois, máquina quieta (CPU de fora ~16%) | 2714 / 2478 / 2434 | 870 / 981 / 911 |
  | Depois, máquina disputada (CPU de fora ~32%) | 4425 / 4249 / 4472 | 1088 / 1156 / 1056 |

  O alvo (5 s ou menos, 3 vezes) passou nas duas. Os 22,6 s do §5.1 (28/11) não se repetiram hoje com o mesmo
  teste: a máquina de 28/11 estava mais lenta (o rebaixamento do processo de segundo plano que o teste descreve).
- **Perfil** (`node:inspector` dentro do vitest, 100 lutas 6x6, semente 1): antes 4796 ms, com o `setState` do
  zustand 872 ms próprios (copiava as centenas de ações a cada gravação) e o `normalizar` 278 ms; depois da store
  3067 ms; depois de tudo, numa rodada quieta, ~2,4 s. Hoje o custo está espalhado: `agirComACarta`,
  `avisarDosCaidos`, `lutadoresDePe`, `rastrear`, `reagir` (cada um de 3% a 6%).
- **O que mudou:** (1) `criarBatalhaStore` com `treino: true` (treino, duelo, luta v4) usa
  `storeSemCopiarAsAcoes`: o mesmo contrato do zustand (estado novo a cada gravação, o velho intacto, ouvintes),
  com as ações no protótipo; a store da mesa e da Arena seguem no zustand. (2) `normalizar` guarda o que já
  normalizou (teto de 4096). (3) `vidaDoPersonagem` guarda a vida por ficha e recurso enquanto `recursos`,
  `maximos`, `modificadoresDosRecursos`, `abas`, `cartoesAtivos`, `tipo` e `combate` são os mesmos objetos;
  `cartoesLigados` guarda o índice id → cartão por objeto `abas`. Invariante escrita no código: esses campos mudam
  por cópia, nunca no lugar.
- **Decisões do Claude:** o `coberturaDoRobo.test.ts` passou a ler as ações também do protótipo do estado (o
  teste listava `Object.entries(getState())`, que na store nova só dá os dados); o rumo "registro de texto
  opcional" e "a fórmula do dano lida uma vez por vez" não foi feito: o alvo chegou sem eles e cada um mexe em
  regra visível (o registro da luta típica) ou em cache por vez.

**Ficou da B1:**
- (a) Dono `otimizador-performance`, na **B7** (portão de tempo do mapa): se as 100 lutas 6x6 com mapa
  passarem de 1,4x estas medidas, começar pelo que a B1 deixou: `danoSugeridoDoAtaque` uma vez por ficha e arma
  na vez, `lutadoresDePe` uma vez por passo, o registro de texto opcional nas lutas contadas.
- (b) Dono `programador-frontend`, na **B5** (itens): o hash da B1 não tem item (a linha `item` do robô é
  `pula(SEM_ITENS)`), então a condição do item com pilhas, força e ajuste (LC-3c) e a condição criada na peça
  ainda não estão nele. Quando a B5 ligar o item no robô, somar um caso com item ao `lutaAutomatica.igual.test.ts`
  e regravar os hashes NO MESMO commit da regra nova, dizendo qual regra mudou.
  **FEITO na B5a (`2a854b919`):** caso `itens2x1` (o Zé com Poção, Frasco de Ácido e Pluma, a Lia com a Granada de
  Clarão, contra o Marinheiro, robô do balanceador), hash gravado no mesmo commit; os 8 hashes de antes **não mudaram**
  (as opções novas não mudam escolha nenhuma das personas e ficam desligadas no site, no duelo e na luta v4).
- (c) A medida de tempo mente sob carga (2,4 s quieta, 4,4 s disputada, mesmo código): quem medir a B2 e a B7
  mede 3 vezes e anota a CPU de fora.

### B2. Lutas em paralelo

- Dono: `programador-frontend`.
- Arquivos: `lib/treino/balanceadorNoWorker.ts`, `balanceador.worker.ts`, `atendimentoDoBalanceador.ts`,
  `balanceador.ts` (as N lutas por índice divididas em K partes; a soma na ordem do índice), novo
  `lib/treino/divisaoDasLutas.ts` (puro: dividir e juntar).
- K = o menor entre 4 e `navigator.hardwareConcurrency - 1`, e 1 quando `navigator.deviceMemory` é 4 ou
  menos (a máquina do dono fica sem RAM). O "Achar os números" divide cada tentativa de 40 lutas. Cancelar
  fecha todos.
- Pronto quando: K workers dão o **mesmo** `BalancoDaSerie` e a mesma proposta que 1 worker; 500 lutas 6x6
  na metade do tempo da B1 ou menos numa máquina de 4 núcleos.
- Testes (2): `divisaoDasLutas.test.ts` (dividir + juntar = o de 1 worker, com 3 partes); medir 500 lutas com
  1 e com K workers (impresso, sem teto).

**B2: FEITA em 30/11/2026** (`programador-frontend`). Commits: `cc9e2f250` (as lutas em K workers e o
`divisaoDasLutas.test.ts`), `75b5cd907` (a medida com os workers de verdade, `e2e/b2-lutas-em-paralelo.spec.ts`, e os
tipos mínimos do Node dela, `e2e/node-minimo.d.ts`). Nenhuma regra mudou; nenhuma mecânica nova (nada entra no
`coberturaDoRobo.ts`).

- **Como:** K = `quantosWorkers(navigator.hardwareConcurrency, navigator.deviceMemory)` (`divisaoDasLutas.ts`): o menor
  entre 4 e os núcleos menos 1; 1 com `deviceMemory` de 4 ou menos, ou sem saber os núcleos; fora do Chromium (sem
  `deviceMemory`), pelos núcleos. **Testar:** `dividirLutas(n, K)` em partes contíguas por índice; cada worker luta a
  sua (pedido `lutas`, `lutasDoBalanco`) e devolve cada luta (rodada, vencedor, de pé, contadores); a página junta na
  ordem do índice (`juntarLutas`) e o worker 0 soma (pedido `fecharBalanco`, `balancoDasLutas`: a mesma função que o
  `rodarBalanco` de 1 worker usa, na mesma ordem, então o mesmo balanço byte a byte; a luta típica é refeita lá). Os
  outros workers fecham assim que entregam. **Achar os números:** a busca virou gerador (`buscarNumeros` pede cada
  medida e recebe as lutas); com 1 worker o `acharNumeros` conduz dentro do worker, como antes; com K a página conduz
  (`acharEmPartes`) e divide cada medida (as 40 lutas de cada tentativa e as 200 da conferência) nos K (pedido
  `medida`). A página relê o pedido do Achar pela mesma função do worker (`pedidoDoAchar`): pedido torto dá a mesma
  mensagem. Cancelar, erro de qualquer worker ou o fim fecham todos (`emTurma` em `balanceadorNoWorker.ts`).
- **Testes:** `divisaoDasLutas.test.ts` (2, grupo `rapido`, ~9 s): o Testar de 100 lutas 2x1 em 3 workers dá o mesmo
  JSON que 1 worker, as partes de `dividirLutas(100, 3)`, o `juntarLutas` recusando parte que falta, o K por núcleo e
  memória, e o Cancelar fechando os 3; o Achar (meta de 6 turnos, botão HP) em 3 workers dá a mesma proposta que 1.
  Visto vermelho antes do conserto: `AssertionError: expected [ 1, 1, 1 ] to deeply equal [ 1, 3, 3 ]` (só 1 worker
  abria). A medida (`e2e/b2-lutas-em-paralelo.spec.ts`) vista vermelha sobre o `balanceadorNoWorker.ts` de antes:
  `TypeError: workersDaMaquina is not a function`.
- **Medida** (Edge pelo Playwright, o vite de desenvolvimento na porta 1466 sem HMR, 500 lutas 6x6 em espelho, semente
  1, 3 rodadas alternadas; esta máquina: 20 núcleos, `deviceMemory` 32, então K = 4):

  | Rodada | 1 worker | CPU de fora | 4 workers | CPU de fora |
  |---|---|---|---|---|
  | 1 | 13 992 ms (com o vite transformando os módulos pela 1ª vez) | 24% | 5 912 ms | 14% |
  | 2 | 8 311 ms | 19% | 3 728 ms | 20% |
  | 3 | 7 750 ms | 20% | 3 698 ms | 14% |

  4 workers = 0,45 a 0,48 do tempo de 1 nas rodadas 2 e 3. Contra a B1 (100 lutas 6x6 em 2,4 a 2,7 s no vitest, então
  500 em ~12 a 13,5 s numa thread), os 3,7 s ficam abaixo da metade. O balanço de 4 workers saiu igual ao de 1 nas 3
  rodadas, pelo clone estruturado de verdade. A jornada `e2e/b3-marca-no-balanceador.spec.ts` (o Testar pela tela, com
  os 4 workers) também passou (24,6 s); os prints dela voltaram ao commitado (tela igual).
- **Memória** (privada, do processo do Edge e dos filhos dele; os workers são threads do processo da página; amostra a
  cada 200 ms): 1 worker, pico de 456 / 701 / 735 MB (+199 / +15 / +61 MB sobre o começo da rodada); 4 workers, pico
  de 860 / 846 / 855 MB (+473 / +438 / +185 MB). Pior caso: +0,47 GB sobre o começo da rodada e ~0,4 GB acima do menor
  pico de 1 worker (860 − 456 MB). Abaixo do limite de ~1,5 GB a mais. O começo de cada rodada varia porque o coletor de
  lixo devolve a memória da rodada anterior aos poucos.
- **Decisões do Claude:** (1) com K = 1 o caminho é o de antes, sem mudança (um pedido `balanco` ou `achar`); (2) a soma
  e a luta típica ficam num worker (`fecharBalanco`), não na página, que não refaz luta; (3) a busca do Achar roda na
  página (só contas; as lutas ficam nos workers), então a página passa a importar `balanceador.ts` e
  `atendimentoDoBalanceador.ts`; (4) cada luta volta inteira, e não em somas parciais, para a soma sair na ordem do
  índice igual à de 1 worker até nos números com vírgula; (5) os workers do Testar que entregam a parte fecham antes do
  fim, para a memória voltar mais cedo.

**Ficou da B2:**
- (a) Dono `programador-frontend`, na **B10**: medir o pacote da página "Comparar e balancear" antes e depois da B2. A
  página importa `balanceador.ts` (a busca) e `atendimentoDoBalanceador.ts` (a releitura do pedido); o tree-shaking do
  build deve deixar o motor de fora, e isso não foi conferido.
- (b) Dono `verificador-realidade`, na **B10**: o "Pronto quando" pede a metade do tempo "numa máquina de 4 núcleos"
  (lá K = 3). Só foi medido nesta, de 20 núcleos. Medir num PC de 4 núcleos, se houver; senão, anotar que ficou sem
  medida.
- (c) Dono `otimizador-performance`, na **B7**: o portão de tempo do mapa mede com K workers e com 1, pelo mesmo
  `e2e/b2-lutas-em-paralelo.spec.ts` (3 vezes, com a CPU de fora anotada, sobra (c) da B1).
  **FEITO na T0 (01/12, auditor do bloco 8, achado 2):** teste novo "B7: 100 lutas 6x6 das personas com o mapa" no mesmo
  arquivo (as personas, porque os Marinheiros não andam); números na B7b, "A medida com K workers (B2 (c), T0)".
- (d) Dono `verificador-realidade`, na **B10**: o `navigator.deviceMemory` é a RAM instalada (o Edge desta máquina diz
  32), não a livre; não há no navegador leitura da memória livre. Com o Minecraft aberto o K continua 4 (o risco 7 do
  §7 dizia "caem para 1 com pouca memória"). Decisão do Claude: seguir o PLANO (1 só com `deviceMemory` de 4 ou menos),
  porque o custo medido é de +0,2 a +0,5 GB. Medir a memória da B2 com o Minecraft aberto; se a máquina trocar para o
  disco, a saída é uma opção liga/desliga "Lutas em paralelo" no menu do balanceador (dono `programador-frontend`).

### B3. Conserto da marca, as opções e o registro (o "sempre")

- Dono: `programador-frontend`.
- Arquivos: `lib/treino/lutaAutomatica.ts` (a marca antes das passivas, como `luta.ts:429-433`;
  `PedidoDeLuta.opcoes`), novo `lib/treino/opcoesDoRobo.ts`, novo `lib/treino/coberturaDoRobo.ts` + teste,
  `lib/treino/robo.ts` (recebe `opcoes`, padrão `OPCOES_DE_HOJE`; motivos do registro), `lib/treino/luta.ts`
  e `lobby-site/dados/roboDoDuelo.ts` (passam `OPCOES_DE_HOJE` de forma explícita), cabeçalho de
  `components/batalha/editor/pecas/registro.ts` (1 linha) **[CRUZA: lê `FamiliaDaPeca`, `Efeito`,
  `FamiliaDaPecaDaCondicao`, `BLOQUEIOS_DA_CONDICAO` e a v7, que a leva muda]**.
- Pronto quando: a luta automática responde a marca; o registro cobre tudo do §2 (inclusive a v7) e as duas
  linhas "A CONFERIR" (`manter`, `tirarSelos`) estão classificadas; tsc do client e do Worker limpos.
- Testes (3): (1) Vincent contra Marinheiro em `lutaAutomatica`: o lembrete é respondido e o "Marcado" entra;
  (2) `coberturaDoRobo.test.ts`; (3) o duelo e a luta v4 com `OPCOES_DE_HOJE` dão o mesmo registro de antes
  (o site não muda).

### B4. O menu e o "o que ficou de fora" (mais as condições do mestre)

- Dono: `programador-frontend` (com as skills de design do §2l para o bloco novo).
- Arquivos: `components/livros/BalanceadorDaLuta.tsx`, `ResultadoDoBalanco.tsx`, `balancear.css`,
  `stores/balanceadorStore.ts`, `lib/treino/protocoloDoBalanceador.ts`, `atendimentoDoBalanceador.ts`,
  `balanceador.ts`, `balanceadorComum.ts`, novo `lib/treino/inventarioDaLuta.ts`, `lib/treino/mesaEmMemoria.ts`
  (`condicoesCriadas` com o catálogo do mestre que o pedido leva) **[CRUZA: `condicoesCriadas` é lida em
  `stores/batalha/selos.ts:200` e `nucleo.ts`, que a leva mexe]**.
- Opções desta etapa: cura, apoio, concentrar, passivas, marca, formas, condições do mestre.
- Pronto quando: desligar uma opção muda o resultado e aparece em "Desligado por você"; o cartão "O que
  ficou de fora" lista as técnicas puladas por ficha com o motivo; a condição criada no catálogo vale com as
  peças. Até 3 prints da tela e passeio só por cliques (memória "jornada só por gesto").
- Testes (3): (1) `opcoesDoFio`: torto recusado, ausente = padrão; (2) `inventarioDaLuta` de uma ficha com
  técnica À mão, custo perguntado e custo em HP que derruba: as 3 com os motivos certos; (3) técnica que põe
  uma condição criada do mestre com "Efeito na vez 5" tira 5 no balanceador com a opção ligada, e só o nome
  vale com ela desligada.
- Avisos do laboratório (PLANO do laboratório §5), anotados ao começar: a condição do mestre no treino entra por
  `catalogoDeCondicoes` (o contrato da L1), **não** por `condicoesCriadas`; a tela a 1280 x 800 com o Assistente aberto
  (nome da ficha com largura zero nos Aliados e Inimigos, dica cortada, "Técnicas mais usadas" em 3 linhas) consertada
  com print; o NPC do bestiário como molde da invocação conferido na tela com print (a sobra do G1 na L2).
- **FEITA em 30/11/2026** (commits `0a9474d7` lib e testes, `e34f8557` tela, jornada e provas):
  - `lib/treino/opcoesDoRobo.ts`: `condicoesDoMestre` (desligada em `OPCOES_DE_HOJE`: o site, a luta v4 e o duelo não
    mudam), `OPCOES_DO_BALANCEADOR` e `OPCOES_NO_MENU` (rótulo e frase de cada chave, na ordem da tela);
    `coberturaDoRobo.ts`: `catalogoDeCondicoes` virou `pelaOpcao('condicoesDoMestre')`.
  - `mesaEmMemoria.ts`: `criarMesaEmMemoria(..., catalogo)` oferece o catálogo por `catalogoDeCondicoes` (nunca
    `condicoesCriadas`); `PedidoDeLuta.catalogo` e `retomarLuta(..., catalogo)`; vale só com a opção ligada.
  - Worker: `opcoes` e `catalogo` nos dois pedidos; `opcoesDoFio` (ausente = padrão, chave ausente = padrão, chave
    desconhecida ignorada, tipo torto = erro de forma); o catálogo relido por `lerCatalogoDeCondicoes`.
  - `lib/treino/inventarioDaLuta.ts` (novo) e `BalancoDaSerie.cobertura` (`CoberturaDoBalanco` em `balanceadorComum.ts`):
    desligadas, "o robô ainda não faz", técnicas puladas por ficha (`motivoDoPulo`), nunca usadas (com "X desligado"
    quando a opção que a liga estava desligada; `opcaoDaTecnica` em `robo.ts`).
  - Tela: bloco recolhível "O que considerar" (resumo fechado "tudo ligado" / "desligado: ..."; "Ligar tudo"); as
    opções e o catálogo na chave da montagem (mudar deixa o resultado velho); cartão "O que ficou de fora" logo abaixo
    do placar ("Considerou tudo o que as fichas têm" quando vazio). As quebras da tela olham a largura que a mesa e o
    resultado têm (container query `bl-mesa` e `bl-res`), não a da janela: com o Assistente aberto os lados empilham
    e o resultado dobra em 1 coluna; a dica do gráfico "Quanto dura" não sai mais da área dele.
  - Testes: `atendimentoDoBalanceador.test.ts`, `inventarioDaLuta.test.ts`, `condicoesDoMestreNoTreino.test.ts`, os 3
    vistos vermelhos com o conserto tirado; jornada só de cliques `e2e/b4-o-que-considerar.spec.ts` (vista vermelha
    com o menu escondido); provas `docs/design/laboratorio-de-mecanicas/provas/B4-01.png` (menu e lados a 1280 com o
    Assistente), `B4-02.png` (o invocado "Chamar o Guarda 1" bate com o Sabre da ficha do Guarda do bestiário: o molde
    vale na tela; as "Técnicas mais usadas" numa linha) e `B4-03.png` (Invocação desligada: "Desligado por você",
    técnica pulada, "Chamar o Guarda (Invocação desligado)").
  - Decisões do Claude (desfazíveis): o seletor "Estratégia do robô: Simples ou Esperta" não aparece (a Esperta é da
    B9; o §3.1 manda mostrar só o que já existe); a chave "Invocação" entra no menu já agora (construída na L2, antes
    da B8); `OPCOES_DO_BALANCEADOR` = `OPCOES_DO_TREINO` (tudo ligado; as 100 lutas da Arena não levam catálogo e ficam
    iguais); a "dica cortada" foi lida como a dica do gráfico "Quanto dura" (a única que pode sair da caixa); a
    passiva de marca, quando nunca usada, aponta a opção "Marca", e as outras passivas a "Passivas e lembretes".
  - Ficou para outras etapas (escrito lá): "o robô ainda não faz" lido dos itens da mochila (B5); o motivo conhecido do
    "nunca usada" além da opção desligada ("ninguém ficou abaixo de 60%", B9); o "ainda não faz" das condições criadas
    (famílias, bloqueios, saídas) e da mesa (luz) e a conferência em print da dica do gráfico com o mouse (B10).

### B5. Itens, vários alvos, alvo trancado, Imbuir, custo perguntado

- Dono: `programador-frontend`.
- Arquivos: `lib/treino/robo.ts` e arquivo novo `lib/treino/roboDosItens.ts` (o robô já tem 743 linhas: os
  itens moram à parte), `coberturaDoRobo.ts`, `inventarioDaLuta.ts`. Lê `lib/batalha/itemNaBatalha.ts`
  **[CRUZA: `aoAcertarDoItem.ts` é da E3 das condições; aqui só leitura]**.
- O que entra: consumível de cura no lugar da técnica de cura que falta (mesmo limiar de 60% e 30%);
  consumível de dano ou de condição como golpe candidato; a melhor bala que tiver; arma montada pelo dano das
  peças; "vários (até N)" nos N inimigos mais feridos; alvo que a regra recusa (`naoAlvo`) = o próximo
  inimigo; Reviver no aliado caído; Imbuir "Sim" quando paga e sobra SP para o golpe mais forte; custo
  "pergunta" pago pelo valor de partida.
- Pronto quando: as opções novas aparecem no menu e as coisas delas somem do "ficou de fora".
- Testes (3): (1) ficha só com Poção, abaixo de 60%: bebe; (2) técnica "até 3 alvos" contra 3 inimigos: os 3
  levam dano; (3) o alvo mais ferido com "não pode ser alvo": o robô bate no seguinte e não passa a vez.
- **Parte do robô (B5a) FEITA em 30/11/2026** (`programador-frontend`; commits `2a854b919` lib, testes e o hash da B1,
  `9626881df` jornada e provas B5-01 e B5-02):
  - 7 opções novas em `opcoesDoRobo.ts` (tudo personalizável), ligadas **só** no `OPCOES_DO_BALANCEADOR`; o site, o
    duelo, a luta v4 e as 100 lutas da Arena seguem iguais (como as reações na B6): "Itens consumíveis e balas"
    (`consumiveis`), "Imbuir", "Custo perguntado na hora", "Vários alvos", "Trocar o alvo recusado", "Reviver aliados" e
    "Arma montada", cada uma com a frase no menu "O que considerar".
  - `lib/treino/roboDosItens.ts` (novo): o item lido como a técnica que ele vira (`cartaoDoItem`/`fichaComOItem`, o
    caminho do host), o pedido `item`, a melhor bala, a resposta do Imbuir e o custo de partida. `robo.ts`: cura por item
    onde falta a técnica (60% e 30%), item de dano como golpe candidato, item de condição sem dano como Debuff, reviver
    (técnica ou item) antes da cura no 1º aliado caído, "vários (até N)" nos N mais feridos (dividir o dano = 1 alvo),
    `naoAlvo` = o próximo inimigo, a arma montada pelo dano das peças, a bala de mais dano, o Imbuir "Sim" no elemento de
    mais dano que deixa SP para a técnica mais forte.
  - Cobertura: as linhas de item, Imbuir, reviver, vários e `naoAlvo` saíram de `pula` para `pelaOpcao`; tabela nova
    `COBERTURA_DAS_ESCOLHAS_DA_MIRA` (bala, arma montada, custo perguntado). O inventário lê a mochila (o item pulado com
    o motivo, o usável com o id `item:<vaga>`) e o "ficou de fora" diz a opção desligada ("<rótulo> desligado").
  - Testes: `roboDosItens.test.ts` (os 3 do plano; vermelhos por sabotagem das 3 opções: (1) "expected { tipo:
    'atacar', armaId: null, …(3) } to match object { tipo: 'item', vagaId: 'vaga_pocao' }", (2) "expected 1 to be 3",
    (3) "Error: a vez não chegou"); `inventarioDaLuta.test.ts` mudou de propósito (o "10% do SP" tem valor de partida e
    saiu das puladas). Jornada `e2e/b5-itens-no-balanceador.spec.ts` vista vermelha ("expect(locator).toBeChecked()
    failed … element(s) not found", a linha do menu tirada) e verde.
  - **Decisões do Claude (30/11, o dono não responde perguntas; desfazíveis):** as opções ligam só no balanceador; o
    custo perguntado **sem** sugestão continua pulado (a tela começa vazia, o robô não chuta); o Imbuir com "Vale em" não
    é respondido (evita a recusa; vale o "Não"); o item de condição sem dano entra como Debuff; o reviver vem antes da
    cura; "vários alvos" ordena pela soma do dano; a bala só troca com dano estritamente maior.
  - **Ficou da B5a (com dono):**
    - (a) No caso `itens2x1` (20 sementes) o robô usou a Poção (36x) e a Pluma (14x); o Frasco de Ácido e a Granada de
      Clarão **não saíram**. Não separei a causa (o Frasco perde no dano para o golpe do Zé? a Granada de área recusada
      sem mapa?). Dono: a **B5b** (`programador-frontend`), 1 teste com a ficha só com o Frasco e outro só com a Granada.
    - (b) A granada e o item de área sem mapa podem ser recusados pela regra da área: dono a **B7** (o mapa).
    - (c) As balas e a arma montada não entram no inventário de técnicas (o "ficou de fora" não as lista): dono a **B10**.
    - (d) O Imbuir com "Vale em" e o custo perguntado sem sugestão ficam fora do robô com o motivo: dono a **B9**
      (Estratégia Esperta), se ela quiser escolher.
  - As "Sobras do fechamento 2" acima **não são do robô**: ficam para a **B5b** (`programador-frontend`), inteiras.
- **B5b FEITA em 30/11/2026** (`programador-frontend`; commits `405776007` reparo dos alvos, `6e504c60a` dois consertos
  da ficha, `6aaa0f8ee` testes velhos, `722696204` TS2589 do e2e em parte, `f69a9a8cc` o Frasco no robô). Com ela, a
  **B5 inteira está FEITA** (B5a + B5b); o que ficou vai abaixo, cada um com dono.
  - **Reparo dos alvos (`405776007`):** `lib/itens/conversao/reparoDosAlvos.ts` (puro) e `repararAlvosDoMapa` em
    `stores/conversaoDosItens.ts`, rodado na abertura do mapa logo depois da conversão. Só a arma com "Confira" da conversão
    ainda lá e `ataque.alvos` 1 vai a `ALVOS_MAX` (12), com a linha "Confira" nova (antes 1, depois 12). Antes de gravar:
    `rpg.json.antes-do-reparo-dos-alvos` ao lado das fichas do mapa e `itens.json.antes-do-reparo-dos-alvos` no Acervo, uma
    vez cada; nada é apagado; as vagas das fichas do mapa seguem a coisa (`fichaComOsDadosMudados`). Teste visto vermelho
    ("expected [] to deeply equal [ [ 'espada', 12 ] ]"). Smoke de descarte com disco falso (típico e sem os opcionais),
    apagado.
  - **Decisões do Claude (30/11, desfazíveis):** a cópia do `itens.json` também (é o arquivo que muda; o `rpg.json` muda
    junto pelas vagas); "não conferida" = o item ainda tem alguma linha "Confira" (o campo só nasce da conversão) e nenhuma
    linha que acaba em "confira os alvos".
  - **Vermelhos velhos, cada um decidido:**
    - Código quebrado, consertado (`6e504c60a`): a aba "Mochila e equipamento" contava as vagas e a grade somava as pilhas
      (o E4b, `030a5d291`, quebrou a regra de 16/11 de as duas baterem): agora soma as pilhas. Vermelho visto no
      `RpgDialogs.mochila` ("expected { aba: '1', grade: '2' } to deeply equal { aba: '2', grade: '2' }"). E a cópia única
      trazida de outra ficha abria sem o aviso "veio de … É uma cópia" (o `abrir` o limpava): agora fica. Vermelho visto no
      `FichaAbas.trazer` (o `.lb-trazer__veio` vazio).
    - Teste velho, atualizado citando o commit: `RpgDialogs.mochila` e `PlayerFicha.inventario` (a aba nova, `030a5d291`;
      o "Passar para a mochila" saiu no `5c650369f`, E7, e os 2 testes que só cobriam o botão saíram junto),
      `FichaAbas.trazer` (o editor da habilidade, `82419b02b`), `AcervoDeItensPanel` (`043052451` e `e32166c46`),
      `TokenContextMenu` (`9949ec1ed`, `30578cf39`, `a2dcb5ff7`), `PinLojaControls` (o preço em berries, `a810fe600`),
      `SistemaDeRpg.lugar` (a seção virou "Jogadores", `7d0e9d706`: era a causa não achada) e `ScenesSection.miniaturas`
      (a miniatura WebP do canvas, `4f98792d6`). Os 8 arquivos passam (rodados juntos com os vizinhos: 25 de 26 arquivos
      verdes, 262 testes; o 26º é o das texturas).
    - `TexturasControls` (6): causa conferida em 30/11, a mesma escrita acima (35 texturas, "Duna", "arenito-em-lajes", a
      forma "Masmorra" nas Lajotas, `ab3316b13` e `0f3cc4f3c`): o teste ficou velho. **Dono: a frente de arte** (as
      texturas), que atualiza o teste. Não editado aqui. `PropertiesPanel.mobilia`: passa.
  - **Sobra (a) da B5a:** o Frasco de Ácido sozinho na mochila sai na 1ª vez (`f69a9a8cc`; no `itens2x1` ele perde no
    dano para o golpe do Zé, o que está certo). A Granada de Clarão **não sai nem sozinha** (vermelho visto: "expected {
    tipo: 'atacar', … } to match object { tipo: 'item', vagaId: 'vaga_granadaDeClarao' }"); todos os filtros de `ajudas()`
    passam (Debuff, Cego, preparo) e o pedido do item é montado, então a suspeita é a área "raio 2 num ponto" sem centro.
    Vai para a **B7** (escrito lá).
  - **Ficou da B5b (com dono):**
    - (a) `tsc -p tsconfig.e2e.json` segue com exit 2. O TS2589 vem do `Unboxed<…>` do Playwright sobre `MapData` e
      `Prop`, e o tsc mostra um lugar por vez: 8 lugares em 7 specs de camadas foram consertados em 3 rodadas (`722696204`;
      texto com `page.evaluate<void, string>`) e o seguinte é `e2e/task-guias-desenho.spec.ts(40,23)` (`Prop[]`). Dono:
      `programador-frontend`, na **L11** do laboratório (o nº 5 das sobras da AGR já mora lá). Rumo: o mesmo conserto nos
      `page.evaluate` que levam `Prop`/`MapData` do Node, ou um tipo do argumento que corte o `Unboxed` num lugar só.
    - (b) `e2e/task-camadas-mover-item.spec.ts`: 3 testes vermelhos ("data-alvo-do-item" sem "recusa", o seletor
      "Camada"), **iguais com o spec de antes** do `722696204` (rodado à parte e apagado): vermelho antigo, não meu. Dono: a
      **L11** ("A suíte inteira uma vez, com dono para cada vermelho").
    - (c) As jornadas do G2 **não feitas** (o botão "Arma padrão" na tela do jogador e o campo "Alvos do golpe" no editor
      do item, 1 jornada só por cliques vista vermelha): dono `programador-frontend`, na **L11**, junto do item 11 da LC.
    - (d) O reparo dos alvos não foi visto no app instalado (fs do Tauri), só com o disco falso: vai às "Provas que só o
      app instalado ou a medição dão" da **L11**.
  - **R0 (30/11, auditor do bloco 6, achado 2): a B5 fica FEITA em parte** até a sobra (c) da B5b (na L11, junto da B10),
    a Granada da B7 e as duas opções abaixo sem caso. Casos de robô novos em `lib/treino/roboDosItens.test.ts`
    (`5b50e04b8`), ligada usa e desligada não: "Reviver" (o Curandeiro revive o aliado caído na 1ª vez), "Custo
    perguntado na hora" (o "10% do SP" sai pago) e a bala dos "Consumíveis" (o tiro leva o `balaId` da Bala Explosiva do
    pente). Vistos vermelhos com a opção sabotada em `robo.ts` (desfeita): "expected { tipo: 'atacar', armaId: null, …(3) }
    to match object { tipo: 'habilidade', …(1) }" (2x) e "expected { tipo: 'atacar', …(4) } to match object { tipo:
    'atacar', …(1) }"; verde "7 passed".
  - **Ficou da R0 (com dono; nada cortado):**
    - (a) **"Imbuir" sem caso de robô.** Numa luta 1x1 de 400 passos, o robô nunca liga o Imbuir Elementos (o inventário o
      dá como usável pelo "apoio"), nem com um selo de buff (Fortalecido +10 de Força) junto: sem a técnica ligada, o
      `respostaDoImbuir` não roda e a opção não muda a luta. Rumo: conferir por que a ajuda "Ligar e manter" com selo não
      sai em `ajudaComEfeito`/`seloQueOGolpePoe` (`robo.ts:706`) e, ligando, o caso "o golpe leva o elemento". Dono:
      `programador-frontend`, na **B10** (o fechamento do balanceador, junto da L11).
    - (b) **"Arma montada" sem caminho.** Desde a E6a o Atacar lê só as armas equipadas da mochila, e `armasDaVaga`
      (`lib/batalha/leituraDaFicha.ts:641`) nunca põe `mecanica` nelas: `cartaoMontado(arma)` é sempre falso na batalha, e
      a opção (`robo.ts:410`) não tem o que ligar. Decisão do Claude: não tirar a opção do menu (o dono pediu; cortar é
      dele) e registrar aqui. Rumo: na B10, ou ligar a opção ao item com "Ao acertar" montado (o Bumerangue), ou dizer no
      menu que ela não tem arma a ligar hoje. Dono: `programador-frontend`, na **B10**. **FEITA no bloco 17 (04/12,
      `bca2767d6`; linhas 10 e 11c do laboratório, decisão 38 (b)): a frase da opção diz que hoje ela não muda a luta,
      porque desde a E6a nenhuma arma da batalha é montada; a asserção está em `lib/treino/opcoesDoRobo.b10h.test.ts`,
      vista vermelha (`expected [ false, false ] to deeply equal [ true, true ]`).**
- **Sobras do fechamento 2 (30/11; fonte: o retorno do G2 no workflow do fechamento, commits 6e0129a7 e c1b24782, e o
  do G1).** O G2 fechou os 5 testes vermelhos sem dono (`coisaERegra` 2, `gruposDaBiblioteca` 2,
  `FichaDePersonagemDialog:176`: 95fe3d74, e9fc4146, e1d7e8e2) e os 3 bugs de 28/11 (o golpe Híbrido sem teto de alvos e
  as armas convertidas com Alvos 1 em 6e0129a7; o jogador que não marcava a Arma padrão em c1b24782). **Nota de 03/12:
  os vermelhos de itens que a F2 do laboratório mandou para cá (grupo (d): `party.itens` 4, `inventario.acervo` 1,
  `imagemDoItem` 1) foram FEITOS na N3 da trilha Itens (`ff4568f57`, teste velho; `docs/design/itens-rework/PLANO.md`
  §5): saem da B5.** O que ficou:
  - **Arma convertida antes do 6e0129a7 continua com Alvos 1 no Acervo.** A conversão só roda uma vez; o dado salvo não
    foi reescrito, porque o mestre pode ter posto 1 de propósito. Decisão do Claude (30/11, o dono não responde
    perguntas; desfazível): um reparo de uma vez só, só nos itens que ainda têm a linha "Confira" da conversão não
    conferida e `ataque.alvos` 1, que passam a `ALVOS_MAX` (12) com uma linha "Confira" nova; antes, a cópia
    `rpg.json.antes-do-reparo-dos-alvos` (como a dos requisitos); nada é apagado. 1 teste (o item conferido fica com 1).
  - **Vermelhos de teste sem dono (o G2 viu; pelas mensagens, nenhum vem dos commits dele, mas não rodou no commit pai):**
    `components/AcervoDeItensPanel.test.tsx` (2: o editor novo do item não tem o campo "categoria" nem o texto "Nenhum
    personagem com token"), `components/RpgDialogs.mochila.test.tsx` (6: a aba Itens não existe desde a E4b, 030a5d29),
    `player/PlayerFicha.inventario.test.tsx` (4: mesma causa), `components/FichaAbas.trazer.test.tsx` (1: procura
    `.lb-cartao--edit`, que saiu no 82419b02), `components/TokenContextMenu.test.tsx` (3: o menu ganhou itens),
    `components/PinLojaControls.test.tsx` (1), `components/SistemaDeRpg.lugar.test.tsx` (1) e
    `components/ScenesSection.miniaturas.test.tsx` (1). Os de item e mochila são desta etapa: conferir se o teste está
    velho (mudança de propósito, citar o commit) ou se o código quebrou. `components/TexturasControls.test.tsx` (6) e
    `components/PropertiesPanel.mobilia.test.tsx` (2) estão nas áreas de texturas e mobília: a B5 só confere a causa e
    entrega ao dono da frente de arte, sem editar `texturas/*` nem `lib/mobilia/*`.
    **As causas, rodadas de novo em 30/11 (N0 do laboratório, auditor do bloco 3; `git log -S`/`-G` no código, fora dos
    testes; nenhum consertado lá):**
    - `AcervoDeItensPanel` (2): "Error: sem a categoria" e "expected 'Editar PoçãoO que é este item?…' to contain
      'Nenhum personagem com token nas cenas…'". O editor do item por tipo (`043052451`, 26/11) tirou o campo e o "Dar a…"
      do Acervo (`e32166c46`, 26/11) mexeu no texto.
    - `RpgDialogs.mochila` (6) e `PlayerFicha.inventario` (4): "a aba Itens não está na tela/ficha". É o `030a5d291`
      (E4b, 26/11: a aba Mochila e equipamento troca Armas e Itens).
    - `FichaAbas.trazer` (1): "the given combination of arguments (undefined and string) is invalid" na linha 110 (o
      `.lb-trazer__veio`), antes do `.lb-cartao--edit` da 113. É o `82419b02b` (E7: a aba das habilidades virou a
      `ListaDeHabilidades`), não o `ad81dd478` que a L3 do laboratório suspeitava.
    - `TokenContextMenu` (3): "expected [ 'Congelar', 'Vida›', …(4) ] to deeply equal [ 'Congelar', 'Enviar para cena›' ]".
      É o `9949ec1ed` (25/11: a vida rápida no menu do token).
    - `PinLojaControls` (1): "expected last 'vi.fn()' call to have been called with [ [ { id: 'x', …(3) } ] ]" no preço
      digitado ("2 moedas"). Os três consertos da loja de 25/11 (`a810fe600`, `45e4b4b60`, `d6b2b5122`) mexeram no preço do
      `PinLojaControls.tsx` (`git log -G preco`); qual deles mudou a gravação não foi separado.
    - `ScenesSection.miniaturas` (1): "expected [] to have a length of 2" no `.lb-cenas__mini`. É o `4f98792d6` (25/11: a
      miniatura da cena pintada como o mapa).
    - `SistemaDeRpg.lugar` (1): "expected -1 to be greater than 83" (o "Personagens" não sai no `RoomPanel` com a sala
      fechada). Causa **não achada** pelo `git log -S` (nem ">Personagens<" nem "A mesa está vazia" apontam uma mudança
      que explique). Fica para a B5 conferir.
    - `TexturasControls` (6): a biblioteca tem 35 texturas, não 22 ("Duna", "arenito-em-lajes"), e as Lajotas ganharam a
      forma "Masmorra". É a frente de arte (`ab3316b13` e `0f3cc4f3c`, 28/11, o registro das texturas novas): o teste
      ficou velho.
    - `PropertiesPanel.mobilia` (2): **passa** em 30/11 (rodado junto); sai da lista.
  - **`tsc -p tsconfig.e2e.json`: `e2e/task-camadas-desempenho.spec.ts(207,23)` TS2589** ("type instantiation is
    excessively deep"). Já existia antes da leva das condições (conferido com `git archive 7f3dcabd~1`,
    `docs/design/condicoes-personalizaveis/PENDENCIAS.md:62`; também em `docs/design/habilidades-rework/PENDENCIAS.md:90`
    e no retorno do G1). O `MapData` não alcança `combate.ts` nem `mecanica/pecas.ts`. A B5 tenta o conserto (tipar o
    ponto da linha 207); se não for de item, anota o dono.
  - **Não visto no navegador (G2):** o botão "Arma padrão" na tela do jogador (LAN e site) e o campo "Alvos do golpe" no
    editor do item (`components/ItemDoCatalogoDialog.tsx`). Só a lógica foi testada. 1 jornada só por cliques, vista
    vermelha antes.
  - **Não visto de ponta a ponta (G2):** a LAN com host Tauri e um navegador de jogador marcando a arma padrão
    (`mochila.padrao`, `net/protocoloDaMochila.ts`); no site, o Worker de verdade aplicando `pedidoDeArmaPadrao`. Fazer
    junto da jornada do jogador da LAN de mentira (item 11 da LC do laboratório).
  - **Fica (só observação):** nenhum diagrama do `docs/diagrams/INDEX.md` cobre `protocoloDaMochila`, a conversão nem a
    `leituraDaFicha`, então o G2 não tinha diagrama a atualizar. Se a B5 criar um diagrama de itens na batalha, ele
    entra no INDEX.
- **Sobra da B4 (30/11, commit `0a9474d7`): FEITA na B5a (`2a854b919`: o inventário lê a mochila).** o "O robô ainda não faz" do cartão "O que ficou de fora"
  (`lib/treino/inventarioDaLuta.ts`, `coberturasDaTecnica`) lê só as técnicas (uso, forma do alvo, efeitos, peças). Ler
  também a mochila de cada ficha (`COBERTURA_DOS_ITENS` e `COBERTURA_DAS_PECAS_DO_ITEM`), junto com as opções desta
  etapa (consumíveis, Imbuir, custo perguntado): o item que o robô não usa aparece com o motivo, e some quando a opção
  nova o cobre.

### B6. Defesa: técnica de reação e contra-ataque

- Dono: `programador-frontend`.
- Arquivos: `lib/arena/reacaoDoBoneco.ts` (função nova `reacaoDoRobo` com as opções; `reacaoDoBoneco` fica
  igual para a Arena do app), arquivo novo `lib/treino/roboDaReacao.ts`, `lib/treino/robo.ts`
  (`reacaoPendente`), `lib/treino/lutaAutomatica.ts` (o contra-ataque guardado em `turnos.contras` vira golpe
  com `contraDe`). Lê `lib/batalha/reacaoComTecnica.ts`.
- Regra (Simples e Esperta iguais aqui): golpe de Overload ou Surpresa = a técnica com `valeContra`, se tiver;
  senão, a técnica de reação que anula quando o golpe tira 25% ou mais da vida de agora e ele paga; senão, o
  d20 de hoje. Contra-ataque: quando o dado o libera e o melhor golpe dele vale mais que a metade do dano que
  a esquiva evitaria.
- Pronto quando: reação com técnica e contra-ataque aparecem nos usos da tabela "mais usadas".
- Testes (3): (1) golpe de Overload contra quem tem reação que vale contra Overload: usa; (2) golpe forte
  contra quem tem "anula": usa e paga; (3) mesma semente, opção desligada = o registro de hoje.
- **FEITA em 30/11/2026** (commits `8ee84b5e` lib e testes, `b53662ec` jornada e provas):
  - `lib/arena/reacaoDoBoneco.ts`: `reacaoDoRobo(..., escolhas)` com `EscolhasDaReacao` (a técnica antes do d20; o
    contra-ataque no 20); `reacaoDoBoneco` virou o mesmo passo com `escolhas` `null`, letra por letra (a Arena do app, o
    site, o ensaio e a luta v4 não mudam).
  - `lib/treino/roboDaReacao.ts` (novo): `tecnicaDaReacao` é a **escolha única** da técnica (o aviso da L3:
    a defesa combinada entra aqui; **FEITO na L3 DEV do laboratório, `601a6af38`**: `saidaDoRobo` usa a saída que devolve
    e prefere "defender e devolver"; `COBERTURA_DO_DEVOLVE` em `coberturaDoRobo.ts`); `saidaDoRobo` (a saída que deixa passar menos dano: no golpe comum só a que anula,
    contra Overload e Surpresa qualquer uma que segure alguma parte; tabela, peça Devolve e texto pelo mesmo caminho);
    `contraVale`; `escolhasDoRobo` liga as duas pelas opções; `reacaoQueORoboUsa` para a tela.
  - `lib/treino/robo.ts`: `reacaoPendente` com as opções; `lerACarta` (a leitura da carta, extraída de `golpesDoRobo`,
    com `acoes` `null` no contra-ataque, como `podeAgir`); `contraDoRobo` (o guardado em `turnos.contras` vira golpe com
    `contraDe` em quem atacou, e o Mover por último gasta o contra que nenhum golpe usou); a técnica só de reação sai
    da vez pelo `puloDaTecnica` (`reacaoQueNaoAnula`) e liga pela opção `reacoes` (`opcaoDaTecnica`).
    **L3 FORA do laboratório (`75cf047b2`):** o "Age fora da vez" é o contra-ataque generalizado e usa a mesma opção
    `contraAtaque` (rótulo novo: "Contra-ataque e ação fora da vez"): `comandos` usa a técnica que dá a ação (no colega ou
    nele), e `contraDoRobo` não gasta no Mover a ação com "só isto". A linha `COBERTURA_DOS_EFEITOS.foraDaVez` e o caso
    `roboForaDaVez.test.ts`. Ficou para a **B7** (dono `programador-frontend`): o robô não usa comando de Ação Bônus,
    porque ninguém dá a Bônus na luta de teste. Se o dono quiser, isso vira a opção "o mestre dá a Bônus na vez".
    **L3 GUA do laboratório (`e85570882`):** a guarda (peça Dano e cura) vale no motor da luta de teste (sem posição,
    vale sempre); o robô a põe pela opção `apoio`, lendo a condição como a store (`pedidoComACondicao` com o catálogo da
    mesa, `VistaDoRobo.catalogo`), só num colega. A linha `COBERTURA_DAS_OPCOES_DO_DANO_CURA.guarda` e o caso
    `roboDaGuarda.test.ts` (20 lutas, a Guarda nas "Técnicas mais usadas"). Na **B7** (o mapa no treino), a distância passa a
    contar: a Guarda de 1 casa só vale colada, e o robô precisa andar para perto do colega que guarda (dono
    `programador-frontend`, junto do Mover da B7).
  - `lib/treino/lutaAutomatica.ts`: a reação esperando primeiro, depois o contra-ataque guardado (fora da vez, sem vez
    esperada, sem contar nos golpes da vez), depois a vez; o golpe com `contraDe` conta nos usos como `USO_DO_CONTRA`
    ("Contra-ataque" nas "Técnicas mais usadas", `balanceador.ts`).
  - Opções `reacoes` e `contraAtaque` em `OpcoesDoRobo` e no menu "O que considerar" ("Técnicas de reação",
    "Contra-ataque"); `OPCOES_DE_HOJE` desligadas. Cobertura: `reacao`, `tecnica` e `devolve` viraram
    `pelaOpcao('reacoes')`; tabela nova `COBERTURA_DAS_SAIDAS_DA_REACAO` (`contra` = `pelaOpcao('contraAtaque')`).
  - Testes: `lib/treino/roboDaReacao.test.ts` (os 3 do plano, vistos vermelhos antes do conserto; o (3) com o registro
    gravado no robô de `95b3a6fc` e, ligadas, a técnica e o contra-ataque nos usos de 10 lutas); jornada só de cliques
    `e2e/b6-reacao-e-contra-ataque.spec.ts` (vista vermelha com as duas opções desligadas no padrão); provas
    `docs/design/laboratorio-de-mecanicas/provas/B6-01.png` (o Passo Rápido 3 e o Contra-ataque 0,5 e 0,3 por luta nas
    mais usadas: o "pronto quando") e `B6-02.png` (as duas desligadas: "Desligado por você", "Passo Rápido (Técnicas
    de reação desligado)").
  - Conferido: a lacuna do fechamento 2 (`RESPOSTAS_DA_MARCA` sem `passou`) já estava fechada no código (B3,
    `robo.ts`: `['teste', 'passou', 'sp', 'agoraNao']`); nada a mudar.
  - Decisões do Claude (desfazíveis): as duas opções ligam só em `OPCOES_DO_BALANCEADOR`; as 100 lutas da Arena
    (`OPCOES_DO_TREINO`, sem menu) seguem defendendo só com o d20; a técnica Overload de reação fica guardada para o golpe
    de Overload (uma vez por batalha); a técnica "escolher" (o texto não diz a saída) e a que rola o d20 com ela (Giro da
    Lança) ficam de fora, com o motivo na tela; com a peça Devolve "duas saídas", o robô defende e nunca toma o golpe
    para devolver; o "anula" é "nada chega" (esquiva, contra, ou fator 0 na tabela); o contra-ataque conta como
    "Contra-ataque" nos usos, e não como uso da técnica que ele golpeou.
  - Ficou para outras etapas (escrito lá): a técnica de reação que rola o d20 e a de saída "escolher" (B9); o SP que a
    reação gasta e o golpe forte deixa de usar (B9); a técnica usada só no contra-ataque aparece como "nunca usada"
    (B9); "reagir por perto" (`por`, B7).

### B7. Mapa simples

- Dono: `programador-frontend`.
- **B7a, parte do motor: FEITA (30/11, commit `26d707355`).** A opção `mapa` (menu "Mapa"): a mesa em memória sabe a
  casa de cada ficha (grade 12 x 8 da Arena, sem paredes) e dá `posicaoDoToken`, `mapaDoAlcance`, `deslocarToken`,
  `empurrarToken`, `voltarEmpurrao` e `andar`; o host confere o alcance, a aura e a zona pegam pela casa, o empurrão move.
  `lib/treino/movimentoDoRobo.ts` (novo): a colocação da área que pega mais inimigos (centro na casa ou na ficha de um
  inimigo, direção nas formas que têm; nunca pega aliado quando a forma pega todos), o teste de alcance e o destino do
  andar. O robô só tenta o golpe que alcança da casa de agora, refaz a área nos alvos da colocação com `ponto`/`centroId`/
  `direcao`, a área de Debuff (a Granada) ganha o centro, e a vez anda antes (rank de Agilidade x blocos menos o andado;
  `naoMove` fica; sem rank, 6 casas). Passo novo `andar` (soma no Mov pela `somarCaminho`); `LutaGravada` v2 com as casas
  (a v1 continua lida). Cobertura: mover, zona, aura, as 5 formas de área, deslocamento, naoMove, empurrar, somarCaminho
  e os 5 da mesa viraram `pelaOpcao('mapa')`. Testes do plano em `lib/treino/roboDoMapa.test.ts`, vistos vermelhos com o
  mapa desligado: "(1) expected { tipo: 'agir', …(2) } to match object { tipo: 'andar', blocos: 8 }" (spec:64) e
  "(2) expected [ 'treino_tok_b2' ] to deeply equal [ 'treino_tok_b1', 'treino_tok_b2' ]" (spec:90). Os 9 hashes do
  `lutaAutomatica.igual` não mudaram.
- **Decisão do Claude (30/11):** o `mapa` entra DESLIGADO em `OPCOES_DO_BALANCEADOR`: ligado, os lados começam a 8-11
  casas e ~20 testes do robô esperam o golpe na 1ª vez. Os testes que fixam a lista de desligadas ganharam "Mapa"; o
  estresse do laboratório desculpa o Lamaçal (zona) enquanto o robô das 100 lutas não tem mapa.
- **Ficou da B7a (dono: `programador-frontend`, na B7b):** (a) o portão de tempo (100 lutas 6x6 com o mapa, 3 medidas,
  carga de CPU de fora anotada) e o teste (3) impresso em `cemLutas.desempenho.test.ts` NÃO foram medidos; (b) o caso da
  Granada com o mapa no `roboDosItens.test.ts` (1b), visto vermelho, NÃO escrito (o código que dá o centro está no
  `26d707355`); (c) os hashes novos do `lutaAutomatica.igual` só para casos com o mapa NÃO gravados; (d) ligar o mapa por
  padrão no balanceador revendo os ~20 testes; (e) a frente da ficha (`alvoDeCostas`), o andar fora da vez (contra-ataque
  gasto em se mover, `arrasta`) e o andar até o aliado para curar ou ajudar; (f) "Ficou da B1" (a) só depois do portão.
- **Vem da B5b (30/11):** a Granada de Clarão (área "raio 2 num ponto", alcance 6) não sai do robô nem sozinha na mochila
  (o teste está no comentário do `roboDosItens.test.ts`, caso 1b; vermelho: "expected { tipo: 'atacar', … } to match
  object { tipo: 'item', vagaId: 'vaga_granadaDeClarao' }"). Os filtros de `ajudas()` passam e o pedido do item é montado
  com só o token, sem o centro: dar o centro (o ponto do inimigo) e pôr o caso no teste, visto vermelho antes.
- Arquivos: `lib/treino/mesaEmMemoria.ts`, `lib/treino/lutaAutomatica.ts` (o passo de andar, `LutaGravada`
  v2), novo `lib/treino/movimentoDoRobo.ts`, `lib/treino/robo.ts` (golpe filtrado pelo alcance, área com
  centro e direção), `coberturaDoRobo.ts`, `cemLutas.desempenho.test.ts` (caso com mapa). Lê
  `lib/batalha/{movimentoEmBatalha,deslocamento,zona,aura}.ts` e `lib/batalha/alcance/quemEntra.ts`.
- Pronto quando: com o mapa ligado, o corpo a corpo anda até o alvo, a área pega quem está junto, a aura e
  a zona valem, empurrar move; **portão de tempo**: 100 lutas 6x6 com mapa até 1,4x a B1.
- Testes (3): (1) espadachim a 9 casas: anda e bate na mesma vez quando o limite deixa, e só anda quando
  não deixa; (2) raio 1 em 2 inimigos colados e 1 aliado longe: pega os 2 e poupa o aliado; (3) o desempenho
  com mapa (impresso, com o teto).
- **Sobra da B6 (30/11, commit `8ee84b5e`):** "reagir por perto" (o Aplauso no lugar do aliado, pedido `tecnica` com
  `por`, `reacoesPorPerto` em `lib/batalha/reacaoComTecnica.ts`) precisa do "perto" do mapa. Entra em
  `tecnicaDaReacao` (`lib/treino/roboDaReacao.ts`, a escolha única) com a opção `mapa`, e a linha `tecnica` de
  `COBERTURA_DOS_PEDIDOS` diz isso no comentário. O contra-ataque gasto em Mover (`contraDoRobo`, em `robo.ts`) hoje
  só marca; com o mapa, o Mover pode andar de verdade.
- **Sobra da L4 SOS (30/11, auditor do bloco 4, achado 3):** o "pelas costas" (requisito D7 `alvoDeCostas`, no "Só se"
  do multiplicador extra) lê a frente da ficha (`posicaoDoToken().direcao`); no treino, sem mapa e sem frente, dá "não
  sei" e o "Só se" não liga. Hoje é `pula` em `COBERTURA_DOS_REQUISITOS_DO_SO_SE` (`lib/treino/coberturaDoRobo.ts`), com
  o caso em `lib/treino/roboDoSoSe.test.ts` (2). Com o mapa: dar a frente às fichas (para onde andaram), passar a
  `frenteDoToken` no contexto do golpe do treino, virar a linha para `MOTOR` (ou a opção `mapa`) e trocar o caso (2)
  para "dobra só nas costas".
- **Sobra da AGR (30/11, sobra 7 da AGR no PLANO do laboratório):** o robô não arrasta: o "arrasta" do Agarrão é
  `pula` em `opcoesDoAgarra` (sem mapa). Com o mapa, quem segura e anda leva o agarrado junto (o `comOsArrastados` da
  Arena), e a linha vira `MOTOR`.
- **B7b, as sobras que esperavam o mapa: FEITA (01/12, commits `884d94353` motor, robô e casos; `b2b0eda5a` portão de
  tempo e hashes; `52e8c0fe2` jornada e print).** Com a opção `mapa`:
  - **A frente das fichas (sobra da L4 SOS):** cada ficha começa olhando para o meio da grade (`frenteParaOMeio`) e vira
    para onde anda (`frenteDoPasso`: o eixo que mais andou; empate, leste/oeste); o empurrão e o deslocamento não viram.
    A mesa em memória dá a frente em `posicaoDoToken().direcao`, que o golpe do treino já lia (`frenteDoToken`). A
    `LutaGravada` v2 leva `frentes` (a de antes, sem elas, volta olhando para o meio). `COBERTURA_DOS_REQUISITOS_DO_SO_SE
    .alvoDeCostas` = `pelaOpcao('mapa')`; o caso (2) do `roboDoSoSe.test.ts` virou "dobra só nas costas" (o começo de
    sempre, de frente, e 5 lutas com o Bastião de costas para o Brakka). Vermelho com a frente sabotada (`direcao: null`):
    "expected [ [], [], false ] to deeply equal [ [ 200 ], [ 100 ], true ]". **T0 (01/12, auditor do bloco 8, achado 5):**
    essa linha era de uma versão de 3 elementos; a asserção de hoje (4 elementos, `roboDoSoSe.test.ts:129`) foi vista
    vermelha com a mesma sabotagem (`direcao: null` em `mesaEmMemoria.ts:469`, desfeita, diff vazio): "AssertionError:
    expected [ [], false, false, false ] to deeply equal [ [ 200 ], true, false, true ]" em `roboDoSoSe.test.ts:129:131`.
  - **O robô arrasta (sobra 7 da AGR):** quem segura com "arrasta" e anda leva o agarrado (o mesmo passo, ou a casa que ele
    deixou, a regra da Arena), sem virar e sem somar caminho (`arrastarJunto` em `lutaAutomatica.ts`; o passo `andar` diz
    `arrastados`). `COBERTURA_DAS_OPCOES_DO_AGARRA.arrasta` = `pelaOpcao('mapa')`. Caso `roboDoMapa.test.ts` (3); vermelho
    com o arrasto sabotado: "Error: o Juggernaut nunca andou com o Goblin agarrado".
  - **O Mover do contra-ataque anda (sobra da B6):** `andarDoContra` (em `robo.ts`): um Movimento inteiro fora da vez, para
    onde um golpe alcança quem atacou, pela conta do andar da vez; o passo `andar` leva `contraDe`. `COBERTURA_DOS_PEDIDOS
    .mover` = `pelaOpcao('mapa')`. Caso `roboDoMapa.test.ts` (4) (a Presa com a ação "qualquer" do Comando, longe do
    Bastião); vermelho com o andar sabotado: "Error: ninguém andou com a ação fora da vez".
  - **O "reagir por perto" (sobra da B6):** `tecnicaDaReacao` (a escolha única) usa, no Overload que o alvo não segura, a
    técnica que rebate por perto de outra vaga (`alvo.porPerto`, que o host monta pelo mapa), com `por` e a saída
    `contra`; só com o mapa (`escolhasDoRobo`). A linha `tecnica` diz isso. Caso `roboDaReacao.test.ts` (4) (o Aplauso da
    May); vermelho sem o "por perto": "AssertionError: expected null to match object { tipo: 'tecnica', …(4) }".
  - **A Granada de Clarão (B5a (b), Ficou da B7a (b)):** caso `roboDosItens.test.ts` "(1b) com o mapa": o Dono anda e joga
    a granada com o centro no Saco. Vermelho com o centro sabotado (`debuffNoMapa` sempre no alvo): "expected { tipo:
    'atacar', armaId: null, …(3) } to match object { tipo: 'item', …(2) }".
  - **O portão de tempo (Ficou da B7a (a); o (3) do plano):** `cemLutas.desempenho.test.ts`, "B7 (3)": as 100 lutas 6x6
    sem e com o mapa, depois de 10 de aquecimento, uma depois da outra; teto 1,4x. 3 medidas (nenhum outro tsc/vitest;
    CPU de fora 4%, 12%, 19%): Marinheiros (o 6x6 da B1) 2465/1947, 2461/1992, 2462/1951 ms (0,79x, 0,81x, 0,79x);
    personas do laboratório 20050/17013, 26373/17205, 20021/17143 ms (0,85x, 0,65x, 0,86x). Passou; com o mapa sai até
    mais rápido (o robô só pesa o golpe que alcança). Por isso a "Ficou da B1" (a) (f) segue sem pressa: o mapa não pediu.
    **Correção da T0 (01/12, auditor do bloco 8, achado 1; `15a443820`): a medida acima estava viciada.** Os Marinheiros fazem a mesma
    luta com e sem o mapa (sem alcance, ninguém anda), e o "com" saía ~20% mais rápido só por rodar depois do "sem" (o JIT
    mais quente). Agora o teste intercala luta a luta, trocando a ordem a cada semente (sem/com, com/sem), e os Marinheiros
    são o CONTROLE: a razão deles tem de ficar entre 0,85x e 1,25x. Vermelho com a ordem velha (em blocos): "AssertionError:
    o controle (os Marinheiros não andam: com e sem o mapa é a mesma luta): expected 0.7132276569946463 to be greater than
    or equal to 0.85" em `cemLutas.desempenho.test.ts:100:96` (personas 0,83x na mesma corrida). Com a ordem intercalada,
    verde 5 vezes seguidas (CPU de fora em 4 delas: 10%, 58%, 26% e 26%, com o Playwright da outra frente rodando); a única com os
    números impressos (`--reporter=verbose`): Marinheiros 2702/2919 ms (1,08x, o controle), personas 28636/26488 ms
    (0,93x). O portão passa sem viés: o mapa não pesa mais que 1,4x. A meta de 7 s (§5) vale para os Marinheiros; as
    personas passam dela com e sem o mapa (a "Ficou da B7" (f)).
  - **A medida com K workers (B2 (c), T0; `10f5bca30`):** `e2e/b2-lutas-em-paralelo.spec.ts`, teste "B7: 100 lutas 6x6 das personas
    com o mapa", 1 worker e K, 3 vezes alternadas, CPU de fora antes de cada uma (máquina de 20 núcleos, K = 4, com o
    Playwright da outra frente rodando), o mesmo balanço nas 6 ("1 passed (1.5m)"): rodada 1, 1 worker 17243 ms (CPU 46%)
    e 4 workers 10054 ms (CPU 54%); rodada 2, 16142 ms (38%) e 8640 ms (21%); rodada 3, 19611 ms (27%) e 10205 ms (26%).
    Com 4 workers, 1,7x a 1,9x mais rápido; as 100 lutas das personas com o mapa ficam em 8,6 a 10,2 s no "Testar",
    acima da meta de 7 s (a "Ficou da B7" (f)).
  - **Os hashes com o mapa (Ficou da B7a (c)):** `personas6x6Mapa` e `itens2x1Mapa` no `lutaAutomatica.igual.test.ts`. O
    dos itens é igual ao `itens2x1`: as fichas do `SISTEMA_DO_TESTE` (Zé, Lia, Marinheiro) não têm alcance definido, e o
    golpe sem alcance sai de qualquer casa, então ninguém anda nem com o mapa. Os 9 hashes de antes não mudaram.
  - **A tela:** jornada só de cliques `e2e/b7-mapa-no-balanceador.spec.ts` (a chave "Mapa" desligada por padrão, com a
    frase; o teste diz "Mapa" em "Desligado por você"; ligada, sai, e o resumo do menu diz "tudo ligado"), vista vermelha
    com a linha do Mapa tirada do menu: "waiting for getByRole('region', { name: /O que ficou de fora/ }).getByRole
    ('heading', { name: 'Desligado por você' })"; print `docs/design/laboratorio-de-mecanicas/provas/B7-01.png` (1280).
    **T0 (01/12, auditor do bloco 8, achado 6):** a parte "ligada, sai do Desligado por você" nunca tinha sido vista
    vermelha. Agora a jornada espera o resultado NOVO (o aviso "A montagem mudou depois deste teste." aparece ao ligar a
    chave e só some quando o teste com o mapa chega) antes de conferir; vermelha com o `opcoesDesligadas` sabotado para
    sempre dizer "Mapa" (desfeito, diff vazio): "expect(locator).toHaveCount(expected) failed, Expected: 0, Received: 1"
    em `b7-mapa-no-balanceador.spec.ts:84:57`; sem a sabotagem, "2 passed (26.5s)" (junto da `lab-l6-encantar`; vite sem
    HMR na 1466). O print B7-01 saiu igual (sem diff).
  - **Decisões do Claude (01/12, desfazíveis):** a frente só vira ao andar (atacar não vira; o empurrão leva sem virar);
    o arrastado não soma caminho nem vira; o contra-ataque continua escolhido só quando um golpe alcança daqui (o
    `contraVale` lê os golpes do mapa), então o Mover que anda aparece sobretudo na ação "qualquer" do "Age fora da vez";
    o mapa segue DESLIGADO por padrão (a (d) abaixo).
- **Pronto quando da B7: conferido (01/12).** O corpo a corpo anda até o alvo e a área pega quem está junto (casos (1) e
  (2) do `roboDoMapa.test.ts`, B7a); a aura, a zona e o empurrão valem pelo motor (B7a); o portão de tempo passou (acima).
- **Ficou da B7 (dono `programador-frontend`, na B7c, logo depois desta, nº 13a da fila do laboratório desde a T0;
  nada cortado, só adiado por passos):** (a)
  ligar o mapa por padrão em `OPCOES_DO_BALANCEADOR`, revendo um a um os ~20 testes do robô que esperam o golpe na 1ª vez
  (Ficou da B7a (d)); (b) o andar até o aliado para curar, ajudar ou reviver, e para perto do colega que guarda (a Guarda
  de 1 casa só vale colada; Ficou da B7a (e) e a nota da L3 GUA na B6); (c) o aviso no resultado quando a ficha sem rank
  de Agilidade anda pelo teto do robô (`CASAS_SEM_LIMITE` = 6; o passo `andar` já traz `semLimite`, nada chega à tela);
  (d) a escolha de área lê o "em quem" de cada efeito (a cura em aliado na área conta como ganho; nota da B7 no §5 do
  plano do laboratório); as casas da Muralha como parede no `movimentoDoRobo` ficam para a L7, que cria a Muralha;
  (e) a opção "o mestre dá a Bônus na vez" (L3 FORA (e)) segue condicional: só se o dono pedir.
  Somados pela T0 (01/12, auditor do bloco 8; mesmo dono, salvo o (f)): (f) dono `otimizador-performance`: as 100 lutas
  6x6 das PERSONAS passam da meta de 7 s com e sem o mapa (17 a 29 s no node, 8,6 a 10,2 s com 4 workers; a B7b e o §5);
  começar pela "Ficou da B1" (a) (o `danoSugeridoDoAtaque` uma vez por ficha e arma na vez, o `lutadoresDePe` uma vez por
  passo, o registro de texto opcional nas lutas contadas), com os 11 hashes do `lutaAutomatica.igual.test.ts` iguais, e
  medir de novo pelo "B7 (3)" de `cemLutas.desempenho.test.ts` e pelo teste "B7" de `b2-lutas-em-paralelo.spec.ts`;
  decisão do Claude: a T0 não começou a otimização (o "Ficou da B1" (a) pede passar de 1,4x, e a razão sem viés é
  0,93x; a meta de 7 s das personas nunca foi medida antes, então vira item próprio, não corte). (g) O golpe de FRENTE de
  350 no caso "pelas costas" (`roboDoSoSe.test.ts:127`, o comentário diz "de outro bônus da luta"): origem não apurada;
  achar qual bônus dá 350 (3,5x a base de 100) nas lutas longas com o mapa e escrever no teste qual é, ou consertar se for
  defeito.
- **B7c, o resto do mapa no treino: FEITA em parte (01/12, commits `bdb445c79` (d) e (g); `818d05834` (b); `242122a47`
  (b2); `41ef039c3` diagramas).** Item a item da "Ficou da B7":
  - **(g) O golpe de frente de 350: apurado, não é defeito.** É a carga 3 do Concentrar (x3,5, `MULTIPLICADOR_DA_CARGA` em
    `lib/batalha/combate.ts`): com o mapa o Brakka e o Bastião começam longe; nas vezes em que nenhum golpe alcança, o robô
    concentra (o `CONCENTRAR` depois dos golpes), e a Execução que chega gasta as 3 cargas (a linha do registro: "Brakka usa
    Execução em Bastião: 350", `carga` 3 no golpe; 20 golpes de 350 em 25 lutas, um por luta, sempre o primeiro). O caso
    (2) do `roboDoSoSe.test.ts` guarda a carga de cada golpe e confere que todo golpe de frente é a base vezes a carga dele.
    Vermelho com a carga gravada como 0: "AssertionError: expected [ [ 200 ], true, false, true, false ] to deeply equal
    [ [ 200 ], true, false, true, true ]" em `roboDoSoSe.test.ts:135:141`.
  - **(d) A área lê o "em quem" de cada efeito.** `aliadoNaAreaDe` (`robo.ts`) e `AliadoNaArea` (`movimentoDoRobo.ts`): a
    área que pega todos com o dano só nos inimigos e algo bom só nos aliados (a cura, o tirar condições, o selo com "Pega
    em: aliados") conta o aliado dentro como ganho (o mesmo peso de um inimigo) e o marca; o host aplica cada efeito no lado
    dele. O dano em todos, ou um efeito sem lado (o selo sem "Pega em", o empurrão, a zona), segue a regra de antes: a
    colocação não cai em cima de aliado. Linha nova `COBERTURA_DO_LADO_DO_EFEITO.aliadoNaArea` (opção `mapa`); caso
    `roboDoMapa.test.ts` (5) (a Clériga, raio 1 em volta, cura o Ferido colado de 300 para 340 e bate nos 2 inimigos).
    Vermelho antes do conserto: "AssertionError: expected [ 'treino_tok_b1' ] to deeply equal [ 'treino_tok_a2', …(2) ]"
    em `roboDoMapa.test.ts:180:19`.
  - **(b) O andar até o aliado para reviver, curar ou ajudar.** `andarDoApoio` (`robo.ts`): o primeiro pedido de apoio de
    alvo escolhido num aliado (ou num caído) que já alcança daqui segura a ficha onde está (o apoio sai antes do andar até
    o inimigo); o que alcança de uma casa livre no que sobra do limite da vez faz andar até a mais perto delas. Tabela nova
    `COBERTURA_DO_ANDAR` (no `TABELAS_DA_COBERTURA`): `ateOInimigo`, `ateOAliado`, `pertoDoGuardado`, todas da opção
    `mapa`. Caso `roboDoMapa.test.ts` (6) (a Curandeira anda 5 casas e cura o Ferido na mesma vez). Vermelho: "AssertionError:
    expected [ 'andar', null ] to deeply equal [ 'andar', [ 'treino_tok_a2' ] ]" em `roboDoMapa.test.ts:199:143`.
  - **(b2) Perto do colega que a Guarda protege.** `guardadosDaVez` (`robo.ts`, a mesma leitura do `guardaNoAlvo` do host):
    quem pôs a Guarda só anda para casas a até N casas de cada colega guardado (`PedidoDoAndar.permitida` em
    `movimentoDoRobo.ts`) e, longe dele, volta antes de tudo. Caso `roboDoMapa.test.ts` (7) (o Guardião de 8 casas por vez
    não deixa a Guardada para trás). Vermelho: "AssertionError: expected [ true, false ] to deeply equal [ true, true ]" em
    `roboDoMapa.test.ts:226:70`.
  - **Decisões do Claude (01/12, desfazíveis):** o aliado que nem andando se alcança nesta vez não puxa a ficha (ela segue
    para o inimigo); a área de apoio (a cura em volta) e o apoio "em si" saem de onde estiverem; o apoio vem antes do andar
    até o inimigo; a Guarda vale mais que o andar até o inimigo (quem guarda não sai do raio dela para bater); na área de
    ganho, o aliado pesa como um inimigo.
  - **(B2 (c), K workers):** já feita pela T0 (`10f5bca30`, a B7b acima); nada a fazer aqui.
  - **O portão de tempo, de novo depois do robô novo (sem viés, a ordem intercalada da T0):** `cemLutas.desempenho.test.ts`,
    "B7 (3)", 2 medidas, nenhum outro tsc/vitest: CPU de fora 9%: Marinheiros (o controle) 2313/2488 ms (1,08x), personas
    21302/19011 ms (0,89x); CPU de fora 3%: Marinheiros 2291/2493 ms (1,09x), personas 21645/19273 ms (0,89x). Passou (até
    1,4x), com o controle entre 0,85x e 1,25x.
  - **Os hashes:** os 9 hashes de antes e o `itens2x1Mapa` não mudaram. O `personas6x6Mapa` muda com a (b) e a (b2), de
    propósito (o robô novo anda até o aliado e fica perto do guardado): `6a694562e924dc2aa000657ef82395697b74e816c8d49a83334135396c297d24`
    na árvore de agora (era `d0f6aa0a…` depois da (d), antes da (b)). NÃO regravei: o `lutaAutomatica.igual.test.ts` já
    estava vermelho antes desta etapa também no `personas6x6` SEM mapa (`08fd8f18…`, a L6e (j) do laboratório, origem não
    achada), e regravar o do mapa agora esconderia a (j) nele. Quem fizer a L6e (j) regrava os dois, com este porquê.
- **Pronto quando da B7: conferido (01/12, de novo).** O corpo a corpo anda até o alvo e a área pega quem está junto
  (`roboDoMapa.test.ts` (1) e (2)), a aura, a zona e o empurrão valem pelo motor (B7a), e o portão de tempo passou sem viés
  com o robô novo (acima). **A B7 fica FEITA** (o mapa no treino); o que sobrou é de outros donos ou condicional, na B7d.
- **Ficou da B7c, a B7d (nada cortado, só adiado por passos; nº 13c da fila do laboratório):**
  - (a) dono `programador-frontend`: ligar o mapa por padrão em `OPCOES_DO_BALANCEADOR`, revendo um a um os ~20 testes do
    robô que esperam o golpe na 1ª vez (Ficou da B7a (d)); não coube nos passos desta etapa.
  - (c) dono `programador-frontend`: o aviso no resultado quando a ficha sem rank de Agilidade anda pelo teto do robô
    (`CASAS_SEM_LIMITE` = 6). Receita: `ContadorDaVaga.andouSemLimite?: true` no `lutaContada` (do passo `andar` com
    `semLimite`), `VagaNoBalanco.andouSemLimite?: true` no `balancoDasLutas`, e uma recomendação "alerta" em
    `components/livros/ResultadoDoBalanco.tsx` (junto da do SP). A jornada só de cliques precisa de uma ficha sem rank de
    Agilidade (um sistema sem a Agilidade no rank): é o que pesa; ver antes como montá-la só por cliques.
  - (e) a opção "o mestre dá a Bônus na vez" (L3 FORA (e)): segue condicional, só se o dono pedir.
  - (f) dono `otimizador-performance`: as personas acima da meta de 7 s com e sem o mapa (19 a 21 s no node agora);
    começar pela "Ficou da B1" (a), como escrito acima.
  - (h) dono quem fizer a L6e (j): regravar `personas6x6` e `personas6x6Mapa` do `lutaAutomatica.igual.test.ts` com o porquê
    (o do mapa muda pela B7c (b) e (b2), acima).
    **FEITA em 01/12 (`e93bc6860`).** A origem do `personas6x6` é `36c9d873d` (L5e GUA (h): o dano da guarda tira de quem
    a pôs o selo que sai com dano), regra nova decidida, não defeito; achada por bisseção (detalhe na L6d (j) do plano do
    laboratório). O do mapa: `36c9d873d` (`d0f6aa0a…`), `818d05834` B7c (b) (`3c6b16ed…`) e `242122a47` B7c (b2)
    (`6a694562…`, o gravado). O teste ficou "2 passed" na main.
  - (i) dono `programador-frontend`, na L7: as casas da Muralha como parede no `movimentoDoRobo` (a L7 cria a Muralha).
    **FEITA na L7b-muralha (01/12, `bbd2c2523`):** `COBERTURA_DA_MURALHA`, o caso `roboDoMapa.test.ts` (9); detalhe no PLANO
    do laboratório, §6 L7, "MUR FEITA".
- **B7d, o resto do mapa no treino: FEITA (01/12, commits `42306c5c2` (a); `4c92a3e06` (c); `773296878` diagrama).** Item a
  item da "Ficou da B7c":
  - **(a) O mapa LIGADO por padrão.** `OPCOES_DO_BALANCEADOR.mapa = true`: o menu "O que considerar", o "Ligar tudo" e o
    pedido ao worker sem opções (`opcoesDoFio`, também o Worker da nuvem: fica commitado para a próxima versão). O site, o
    duelo, a luta v4 e as 100 lutas da Arena seguem sem posição. Revisão um a um: os 25 arquivos de teste que usam o padrão
    do balanceador rodaram com o mapa ligado; 20 passaram sem mudança, 5 ficaram vermelhos (9 casos), mais 2 casos do
    `balanceadorTecnicas.test.ts` e as jornadas `b7` e `p4`. O que cada um virou:
    - `condicoesDoMestreNoTreino.test.ts` e `inventarioDaLuta.test.ts` esperavam "Mapa" em "Desligado por você"; agora o
      esperado segue o padrão novo. Vermelhos: "AssertionError: expected [ 'Invocação', 'Condições do mestre' ] to deeply
      equal [ 'Invocação', …(2) ]" (`condicoesDoMestreNoTreino.test.ts:63:42`) e "AssertionError: expected [] to deeply equal
      [ 'Mapa' ]" (`inventarioDaLuta.test.ts:57:31`).
    - `mapa: false`, com o porquê na própria linha, nos que testam outra coisa sem posição: `roboDosItens.test.ts` (a 1ª
      vez: "AssertionError: expected 'concentrar' to be 'atacar'" `:94:71`, e mais 3 casos; o caso com o mapa já diz
      `mapa: true`), `roboDoSoSe.test.ts` (sem `mapa` no ajudante é a luta sem posição: "AssertionError: expected [ true,
      [ 420, 120 ] ] to deeply equal [ true, [ 120 ] ]" `:144:84`; o mapa com a carga é o caso (2)), `roboDoEnquanto.test.ts`
      (o dano de base; com o mapa vem a carga do Concentrar, x3,5: "AssertionError: expected { abaixo: [ 105, 367 ], …(1) }
      to deeply equal { abaixo: [ 105 ], acima: [ 85 ] }" `:57:37`) e `balanceadorTecnicas.test.ts` (com o mapa o Zé e a Lia
      atiram de longe e vencem 98,5% já de partida: "AssertionError: expected 0.985 to be less than 0.45" `:39:42` e
      "AssertionError: expected 1 to be less than 1" `:57:35`).
    - `lutaAutomatica.igual.test.ts`: `SEM_O_MAPA` nos 3 hashes sem posição (`personas6x6`, `personas2x1`, `itens2x1`),
      com o porquê escrito; **nenhum hash regravado**, os 11 iguais ("10 passed" com os outros 4 arquivos).
    - Jornada `e2e/b7-mapa-no-balanceador.spec.ts` invertida: o padrão ligado, e desligar põe o "Mapa" em "Desligado por
      você". Vermelha com o padrão antigo: "Error: expect(locator).toHaveCount(expected) failed Expected: 0 Received: 1"
      (`b7-mapa-no-balanceador.spec.ts:64:57`); verde depois. Print `provas/B7-01.png` (o Mapa desmarcado e o "Ligar tudo").
    - Jornada `e2e/p4-tecnicas-no-balanceador.spec.ts`: a conta do Brutamontes é sem posição, então ela desliga o "Mapa" por
      clique antes do "Achar os números". Vermelha com o mapa: o "Achei: Brutamontes com dano das técnicas ×" não chega em
      240 s (`:82:26`; com o padrão antigo, "1 passed (21.5s)"); verde depois, "1 passed (24.6s)".
    - As jornadas `b2`, `b3`, `b4`, `b5`, `b6` passaram com o mapa ligado, sem mudança ("7 passed (7.6m)", no Edge, porta
      1466).
  - **(c) O aviso do `semLimite` no resultado.** `ContadorDaVaga.andouSemLimite` (`lutaContada`, do passo `andar` com
    `semLimite`), `VagaNoBalanco.andouSemLimite` (`balancoDasLutas`) e a recomendação "alerta" em
    `components/livros/ResultadoDoBalanco.tsx`, depois da do SP: "Andarilho, Saco não têm rank de Agilidade: no mapa, o robô
    andou até 6 casas por vez, o teto dele, e não o que a ficha anda" (o número vem de `CASAS_SEM_LIMITE`). Linha nova
    `COBERTURA_DO_ANDAR.semLimite` (opção `mapa`); caso `roboDoMapa.test.ts` (10). Vermelho: "AssertionError: expected
    [ [ false, false ], [ false, false ] ] to deeply equal [ [ true, true ], [ false, false ] ]" (`roboDoMapa.test.ts:279:72`).
    Teste de tela `ResultadoDoBalanco.semLimite.test.tsx`, vermelho com a recomendação desligada: "AssertionError: expected
    [ false, false ] to deeply equal [ true, false ]" (`:60:20`).
    **Decisão do Claude (01/12): a jornada só de cliques não dá hoje.** Só o One Piece embutido abre o "Comparar e
    balancear" (`temMundoDoLivro`, `screens/LivrosScreen.tsx:48`), e ele sempre tem a tabela da Agilidade (rank inicial 1).
    A tentativa com um sistema do mestre sem a tabela, posto no disco de mentira, parou no cartão desabilitado "Mar Sem
    Ventos · Ainda sem mundo do livro". O aviso fica conferido pelo teste de tela com o balanço de verdade; a jornada entra
    quando um sistema do mestre abrir o mundo do livro (a "Ficou da B7d" abaixo).
  - **(e) A Bônus na vez:** segue condicional, só se o dono pedir. Nada feito.
  - **(f) As personas e a meta de 7 s: medido; a meta nova, com o porquê (decisão do Claude, 01/12).** Medida descartável
    (o motor empacotado, 30 lutas 6x6 das personas, sem e com o mapa intercalados, a mesma semente; apagada depois), CPU de
    fora 61% (outras sessões): prioridade normal 27,5 s / 22,9 s e 25,3 s / 21,8 s por 100 lutas (sem / com o mapa);
    prioridade alta 21,8 s / 19,2 s e 22,1 s / 18,8 s. O hash das 30 lutas igual nas 4 medidas (`f2cfbefeeafe82db`). O
    rebaixamento do Windows para processo de segundo plano pesa só ~15% aqui. O perfil (`node --cpu-prof`, 20 lutas com o
    mapa) é plano, sem um gargalo: o tempo inclusivo fica no robô e na store, `vezDoRobo` 27,5%, `invocadosNaVez` 21,7%
    (dele, `golpesDoBando` 11,3%: o golpe de cada membro do bando refeito a cada passo), `agirComACarta` 20,7%, `reagir`
    17,9%, `lerACarta` 17,5%, `passarVez` 9,3%, `comLembretesDoMomento` 7,2%; a maior função sozinha é 3,3%. Cortar 3x
    precisa mexer no caminho do `agir` da store e na leitura das cartas, com os 11 hashes em jogo: é etapa própria, não
    sobra desta. **A meta nova:** os 7 s seguem a meta dos Marinheiros (o 6x6 da B1, que cabem); para as 12 personas do
    laboratório (invocação, passivas, reações, condições do catálogo) a meta é não piorar o medido hoje, até 22 s por 100
    lutas numa thread com prioridade alta e até 1,4x com o mapa (o portão da razão, que passa: 0,83x a 0,88x aqui), e a tela
    com 4 workers como já medido na B2 (8,6 a 10,2 s). O "meta da B7 7000 ms" que o `cemLutas.desempenho.test.ts` imprime é
    a dos Marinheiros. A otimização em si fica na "Ficou da B7d" (f) abaixo, com o perfil como ponto de partida.
  - **(h)** feita em `e93bc6860`; **(i)** feita em `bbd2c2523` (acima).
- **Pronto quando da B7: conferido de novo (01/12).** O mapa entra no padrão do balanceador e os testes do robô passam
  com ele (acima). **A B7 fica FEITA**, a B7d inclusive; o que ficou tem dono e linha abaixo.
- **Ficou da B7d (nada cortado):**
  - (c2) **FEITO no bloco 17 (05/12, linha 13c, `341a07d7d`).** O sistema do mestre já abre o mundo do livro: pelo editor,
    Grupo › Jogadores › "Abrir o mundo do <sistema>" (`PersonagensSection.tsx`, `onAbrirMundo`, para qualquer sistema da
    pasta de mapas que manda); o `temMundoDoLivro` só vale para a tela Livros do início. A jornada só de cliques
    `e2e/b7d-aviso-sem-rank-sistema-do-mestre.spec.ts`: o mestre faz o sistema pela tela (Configurações do mapa › Sistema
    de RPG › "Trocar sistema da pasta…" › Novo sistema › Copiar de One Piece › "Copiar e editar", nome "Mar Sem Ventos",
    Atributos › a Agilidade sem "Tem rank"), salva, escolhe o sistema para a pasta, abre o mundo dele e testa Andarilho
    contra Saco (desarmados) com o mapa do padrão; o resultado diz "Andarilho, Saco não têm rank de Agilidade: no mapa, o
    robô andou até 6 casas por vez". Vermelha com o `semLimite` do passo `andar` forçado a `false` em `lutaAutomatica.ts`
    (mutação de teste, desfeita; o Vite sem vigiar reiniciado): "expect(locator).toBeVisible() failed … element(s) not
    found" (`:100:23`); verde sem ela, "1 passed" (porta 1470, Edge). Print `provas/B7d-c2-01-aviso-sem-rank-1280.png`.
    Visto no print, sem ser desta linha: com as duas fichas iguais, "Os aliados perdem 71% das lutas" e 41% batem no teto
    de 30 turnos (o lado que começa? a meta conta o teto como derrota?); registrado aqui para não se perder, sem dono
    ainda (o auditor do bloco decide se vira linha). **FECHADO no bloco 18 (05/12, trilha Balanceador, dono
    `programador-frontend`, `94dd44612`).** Medido com as fichas da jornada (atributos 20, 400 de vida, desarmados),
    100 lutas por caso, o robô do bloco 18 (aliados a inimigos e no teto): com o mapa e a Agilidade sem rank, 38% a 27% e 35% no teto; sem o mapa, 29% a 39% e 32% no teto;
    com rank e mapa, 29% a 23% e 48% no teto. O teto vem sem o mapa também, e em toda luta alguém age a cada vez (20 de
    dano por acerto, 10 na defesa, contra 400 de vida): é o equilíbrio das fichas (dados), não robô parado, e não é a
    causa do robô parado no mapa (lá eram os caídos; aqui é 1 contra 1). O lado que começa não pesa (as vitórias trocam
    de lado entre os casos, dentro do ruído de 100 lutas). O defeito era a frase: "Os aliados perdem" mostrava `1 -
    vitória`, com o teto contado como derrota (29% de vitória virava "perdem 71%"). Agora conta só as derrotas, diz à
    parte as lutas sem vencedor e só aparece quando perdem mais do que vencem (`ResultadoDoBalanco.tsx`, `recomendar`).
    Teste `ResultadoDoBalanco.semLimite.test.tsx` (2), vermelho antes: "expected [ false, true, true ] to deeply equal
    [ true, false, false ]". Decisão do Claude 44 (c) do laboratório.
  - (e) a opção "o mestre dá a Bônus na vez" (L3 FORA (e)): só se o dono pedir.
  - (f) **EM PARTE no bloco 17 (05/12, linha 13c, `cd0c8cfe6`).** Medido como na B7d (as personas 6x6 da `personas.testkit`,
    a Simples, sem e com o mapa intercalados luta a luta, a ordem trocando, as mesmas sementes 1 a 30; o motor empacotado
    com esbuild numa pasta descartável, o de antes com os 3 arquivos do HEAD no lugar, os dois intercalados no mesmo
    processo; prioridade alta, CPU de fora 35%): **antes 31,2 s / 27,9 s por 100 lutas (sem / com o mapa), depois 28,3 s /
    25,2 s: 0,91x e 0,90x**, o hash das 60 lutas igual nos dois (`f2cfbefeeafe82db`, o mesmo da B7d). O guarda
    `lutaAutomatica.igual.test.ts` verde com os hashes antigos ("5 passed", arquivo intocado). Os cortes, só nos pontos do
    perfil (`node --cpu-prof`, 24 lutas): (1) `golpesDoBando` preguiçoso (`roboDosInvocados.ts`): a lista refazia o
    `golpesDoRobo` de todos os membros a cada passo e quem chama para no 1º aceito (9% inclusivo; deu ~2%, o bando
    costuma ter 1 ou 2); (2) `valoresDaFicha` com a memória pelas abas, não pela ficha (`lib/batalha/valoresDaFicha.ts`:
    a vida troca o objeto da ficha a cada golpe; ~4%); (3) `mecanicaLidaDoCartao` sem montar uma string de chave por
    leitura (`lib/batalha/mecanica/leitura.ts`: 3,8% de tempo próprio caiu para 0,8%). **Exceção de trilha:** os dois
    arquivos de `lib/batalha` são da trilha LAB 2; estavam limpos (`git diff --stat` vazio) e o corte não muda o que
    devolvem. O "agir que a store recusa" não é gargalo: contadas as chamadas da store em 20 lutas, 42 recusas em 3857
    `agir` (6 ms de 9,6 s). **Por que não chega perto de 7 s (decisão 24 do §9):** o perfil é plano (a maior função
    sozinha tem 4,1% de tempo próprio, o `agirComACarta` da store); por área, 42% em `lib/batalha` (a leitura da ficha e
    as regras), 24% no robô e 24% na store, e o registro e as reversões entram no hash. **O que falta, dono
    `otimizador-performance`, trilha Balanceador:** o HEAD de hoje (31,2 s) já passava da meta da B7d (até 22 s por 100
    lutas com prioridade alta, medidos em 01/12 com CPU de fora a 61%); depois dos cortes, 28,3 s. Achar a piora entre
    01/12 e hoje (empacotar o motor em commits do meio, do jeito acima, e comparar intercalado) e cortar nela, sem mudar
    os hashes, até a meta da B7d passar de novo; o "B7 (3)" de `cemLutas.desempenho.test.ts` (a razão do mapa) segue
    como portão (0,90x aqui).
    **FEITO no bloco 18 (05/12, trilha Balanceador, linha 13c, dono `otimizador-performance`, `c93a1e5e2`; decisão 49 do
    laboratório).** Medido como pedido: o motor empacotado por commit (a ferramenta `medida-intercalada/`: `build.mjs`
    empacota com o esbuild fora do repo, não é build do app; `run.mjs` intercala luta a luta, a ordem girando, 3 de
    aquecimento; `alta.ps1` põe prioridade alta e amostra a CPU da máquina), as personas 6x6 na Simples, sementes 1 a N.
    (1) **Não há piora de código entre 01/12 e hoje.** 100 lutas, o motor de 01/12 (`e2a3ab56a`, o que mediu 21,8 s em
    01/12) contra o HEAD `703118ac1` com `contornar: false` (as mesmas lutas: hash `4241c03f96e07d40` sem o mapa e
    `248e05886a633234` com, iguais nos dois), duas rodadas: 35,4 s / 30,9 s contra 34,6 s / 30,5 s (sem / com o mapa; CPU
    da máquina 41%) e 26,7 s / 23,5 s contra 26,1 s / 23,2 s (31%): **o HEAD é 0,98x sem o mapa e 0,99x com**. Com 30
    lutas, mais duas rodadas: 1,01x e 0,98x. (2) **A piora existiu e já está cortada:** o commit antes dos cortes do bloco
    17 (`745fa5e97`) media 1,07x e 1,10x o de 01/12 (30 lutas, duas rodadas). A bissecção por quartos dos ~127 commits do
    motor no meio (`84af6b47f`, `4a621d3c9`, `50097ba47` e, dentro do 1º quarto, `e83e53d18`, `3dc76b41c`, `5f61e0c35`)
    deu a piora espalhada (as mecânicas novas, 1% a 5% cada, dentro do ruído de ±8% entre rodadas), sem um commit que
    se corte sozinho; os 3 cortes do bloco 17 (`cd0c8cfe6`, 0,91x) a devolveram. (3) **Os 22 s medem a máquina, não o
    código:** o mesmo bundle de 01/12 deu hoje 26,7 s, 33,8 s, 35,4 s, 37,0 s, 40,8 s e 43,7 s por 100 lutas, conforme a
    carga (CPU da máquina de 15% a 60%) e o núcleo (preso nos núcleos P, 42,4 s; nos E, 52,0 s; na mesma hora). (4) **A
    meta na forma que mede o código (decisão 49):** o HEAD até 1,0x o motor de 01/12 (`e2a3ab56a`) medido intercalado, 100
    lutas, prioridade alta. A meta da B7d era "não piorar o medido hoje" (01/12); os 22 s eram esse medido naquela hora.
    Passa: 0,98x e 0,99x. O "B7 (3)" (a razão do mapa) segue portão: 0,89x (23,2 / 26,1). O padrão do balanceador com o
    "Dá a volta" do bloco 18 (outras lutas com o mapa, hash `a2e4c8917c5f1377`) custa 10,5 ms por rodada contra 9,9 sem a
    opção (+4%, a busca em largura): fica, é a mecânica pedida. (5) **Corte novo: nenhum.** O perfil do HEAD
    (`node --cpu-prof`, 12 lutas) segue plano: por arquivo, `lib/treino/robo.ts` 14% do tempo próprio,
    `stores/batalha/golpe.ts` 8,5%, `stores/batalha/nucleo.ts` 7%, `lib/batalha/golpe.ts` 5,9%; por função, nenhuma passa
    de 4,2% (`agirComACarta`). O que daria no robô (guardar `lutadoresDePe` e `caidosDoLado` por vista, 3% a 4%) fica
    abaixo do ganho de 20% que paga a complexidade e não é piora. Nenhum arquivo de código mudou; o guarda
    `lutaAutomatica.igual.test.ts` verde ("5 passed"). **Para medir de novo:** `node
    docs/design/balanceador-completo/medida-intercalada/build.mjs e2a3ab56a HEAD` e `alta.ps1 <saída.txt> 100 2 e2a3ab56a
    <HEAD curto>`, com `EXTRA` apontando um JSON `{ "<HEAD curto>": { "contornar": false } }` (as mesmas lutas).
  - Visto na jornada, fora desta trilha (sem dono aqui; registrado para não se perder): ao abrir o app, a página lança
    "TypeError: Cannot read properties of undefined (reading 'unregisterListener')" em `src/sonsJanela/controleDaJanela.ts:228`
    e `:272` (no `parar`), sem derrubar a tela.

### B8. Companions e invocação

- Dono: `programador-frontend`.
- Arquivos: `lib/treino/mesaEmMemoria.ts` (vagas que nascem na luta, ids como `a1c1` e `a1i1`;
  `porCompanionsAoLado`, `tirarTokensDosCompanions`, `criarInvocado`, `tirarInvocado`, `limparInvocados`),
  `lib/treino/lutaAutomatica.ts` (`escolherCompanions` com todos os companions da ficha antes da 1ª vez),
  arquivo novo `lib/treino/roboDosInvocados.ts` (invocar, colocar ao lado, jogar a carta do bando com
  `agirComInvocado`), `lib/treino/balanceador.ts` (a vaga nascida soma no dono: "Rei Lázaro (com
  companions)").
- Pronto quando: os companions da ficha entram e batem; a técnica de invocação invoca e o invocado age; o dano
  deles aparece na linha do dono.
- Testes (3): (1) Rei Lázaro com 3 companions: 3 vagas novas no Lado A, cada uma com dano acima de 0 em 20
  lutas; (2) técnica de invocação: o invocado nasce e golpeia na carta do bando; (3) o contador do companion
  soma no dono e o total do lado fecha.
- **FEITA (01/12, `6b10442e3`; a invocação já tinha vindo na L2 do laboratório, fila nº 16).** A opção `companions`
  (`OpcoesDoRobo`, rótulo "Companions" no "O que considerar", ligada só em `OPCOES_DO_BALANCEADOR`; `OPCOES_DE_HOJE` e
  `OPCOES_DO_TREINO` desligadas). A página monta com `comOsCompanionsDasFichas` (`lib/treino/mesaEmMemoria.ts`, antes do
  `comOsMoldesDoBestiario`): cada ficha ligada no grupo do dono (o dele ou o do modelo) ganha cópia `treino_a1c1` e vaga
  que espera (`LutadoresDaLuta.companions`, com `companionDe`), e os grupos da cópia do dono apontam para as cópias. A mesa
  com `comCompanions` (7º argumento de `criarMesaEmMemoria`) oferece `porCompanionsAoLado`: a vaga que esperava entra na
  casa livre mais perto do dono (`casaParaOInvocado`, que veio de `roboDosInvocados.ts` para a mesa). Antes da 1ª vez,
  `levarOsCompanions` (`lutaAutomatica.ts`) faz cada dono levar a escolha de sempre da ficha pelo `escolherCompanions` da
  batalha (carta própria pela Agilidade, o lado pelo `quemLutaPeloDono`). `ContadorDaVaga.companionDe`; `balancoDasLutas`
  soma o dano e a cura do companion na linha do dono, que se chama "Rei Lázaro (com companions)" (`SUFIXO_DOS_COMPANIONS`).
  O fio do worker relê `companions` e `companionDe` (`atendimentoDasLutas.ts`); `ajustarLutadores` os leva junto.
  Cobertura: `escolherCompanions` e `porCompanionsAoLado` = `pelaOpcao('companions')`; `tirarTokensDosCompanions` pula (a
  luta de teste não desliga a batalha).
  - Testes (`lib/treino/roboDosCompanions.test.ts`), vistos vermelhos: (1) com a entrada desligada (a chamada de
    `levarOsCompanions` tirada): `AssertionError: expected [] to deeply equal [ 'a1c1', 'a1c2', 'a1c3' ]`; (2) é a opção
    desligada (a luta fica a de antes; o (2) do plano, a invocação, já está em `roboDosInvocados.test.ts` da L2), com a
    mesa ignorando a opção: `AssertionError: expected [ { vaga: 'a1c1', …(8) }, …(2) ] to deeply equal []`; (3) com a
    entrada desligada: `AssertionError: expected 'Rei Lázaro' to be 'Rei Lázaro (com companions)'`. Depois, com os focados
    (`roboDosGatilhos`, `coberturaDoRobo`, `atendimentoDoBalanceador`, `opcoesDoRobo`, `roboDosInvocados`,
    `sobrasDaInvocacao`, `lutaAutomatica.contadores` e `lutaAutomatica.igual`): "Test Files 9 passed (9), Tests 27 passed
    (27)". **Os hashes do `lutaAutomatica.igual.test.ts` não mudaram** (nenhuma persona tem companion com ficha na luta:
    a Presa da Mira aponta para o id da ficha, não para a cópia).
  - Jornada só de cliques `client/e2e/b8-companions-no-balanceador.spec.ts` (o rei com 3 lobos contra o Marinheiro; a
    chave ligada dá "Rei Lázaro (com companions)", desligada entra em "Desligado por você"), vista vermelha com a entrada
    desligada: `getByText('Rei Lázaro (com companions)').first() ... Expected: visible ... element(s) not found`
    (`b8-companions-no-balanceador.spec.ts:73:56`); depois "1 passed (37.1s)" (Edge, `LAB_PORTA=1470`, o vite do próprio
    Playwright). Print `docs/design/laboratorio-de-mecanicas/provas/B8-01.png` (a chave desligada, a 1280).
  - `tsc --noEmit`: client, `lobby/nuvem/tsconfig.json` e `tsconfig.e2e.json`, exit 0, sem saída.
  - **Decisões do Claude (01/12, desfazíveis; também no §9, item 12):** (a) entram os companions da escolha de sempre da
    ficha (a última escolha; sem ela, os primeiros de pé até o limite do grupo), como a Arena (`entrarComOsCompanions`);
    o plano dizia "todos": com o limite do grupo cheio, são todos; (b) a opção liga só no balanceador (como as reações):
    as 100 lutas da Arena, o site, o duelo e a luta v4 seguem iguais; (c) o companion reage com o d20 como qualquer vaga
    (o invocado fica parado); (d) na linha do dono somam só o dano causado e a cura do companion: o dano sofrido, a queda
    e o SP são do corpo do dono; (e) a ficha que já está na luta como vaga (a Presa ao lado da Mira) entra como companion
    sem carta nova (`criado: false`, a regra do app).
- **Ficou da B8 (dono `programador-frontend`, na etapa indicada):** (a) **B10:** as técnicas do companion não entram em
  "Técnicas mais usadas" nem no "O que ficou de fora" (`inventarioDaLuta` lê só as vagas do pedido; os usos do companion
  não somam no dono); (b) **B10:** o "de pé no fim" (`dePe` em `lutasDoBalanco`) conta o companion de pé, então o Lado A
  pode mostrar mais de pé que fichas; decidir se conta só as fichas escolhidas; (c) **B9 (Achar os números):** o ajuste do
  alvo não mexe nos companions dele (só a ficha do alvo escala); (d) **dono do laboratório (trilha LAB):** a Arena
  (`entrarComOsCompanions` em `stores/arenaStore.ts`) e o treino (`levarOsCompanions`) fazem a mesma conta
  (`gruposParaEscolha` → `padrao`); se quiser um lugar só, o recorte é uma função `escolhaDeSempreDosCompanions(dono,
  personagens, sistema)` em `lib/caracteristicas/companions.ts`, chamada pelas duas; (e) **B10:** a luta pausada
  (`gravar`/`retomarLuta`) leva os companions que esperam em `lutadores.companions`, sem teste próprio.

### B9. Estratégia Esperta e formas completas

- **B9a FEITA (01/12, `1a05b3451` código e testes, `75c521a8a` jornada e print).** `lib/treino/roboEsperto.ts` com a Esperta
  = a Simples mais (a) o abate (`alvoDoAbate`: o inimigo que cai com o melhor golpe esperado de agora, contando a vida e o
  Escudo; mais de um, o que bate mais, `golpeMaisForteDaFicha`; empate, o mais ferido), (b) o dano esperado (`danoEsperado`:
  a mesma ordem de `acertoComOsCortes`: o "toma 0" com o d20 da média 10, as % da forma, raça, Determinação, dos selos do
  alvo pelo tipo do golpe e do dano causado de quem bate, e os números), (c) o preparo (forma, Buff, Debuff, cura que custa o
  golpe) em qualquer rodada quando não há abate (`preparoDaVez` em `robo.ts`; com abate, nenhum preparo que custe o golpe), e
  (g) o Buff com número de dano que mira inimigo vira golpe com o selo da mira (`papelDaTecnica(tecnica, esperta)`; a montada
  "em si" ou "nos aliados" segue de fora). `OpcoesDoRobo.estrategia`: `simples` no `OPCOES_DE_HOJE`/`OPCOES_DO_TREINO` (site,
  Arena, 100 lutas), `esperta` no `OPCOES_DO_BALANCEADOR` (o padrão da tela); `opcoesDoFio` lê (ausente = Esperta; fora das
  duas = erro de forma); a chave da montagem leva a estratégia. Na tela, o seletor "Estratégia do robô" (rádio) embaixo das
  chaves do "O que considerar", o resumo fechado diz a escolhida, e o cartão "O que ficou de fora" diz "Estratégia: Esperta"
  (`CoberturaDoBalanco.estrategia`). Registro: `danoCura` e `anula` da condição = `pelaOpcao('estrategia')`.
  - Testes (`lib/treino/roboEsperto.test.ts`), vistos vermelhos com a Esperta neutralizada: (1) "AssertionError: expected
    'Tanque' to be 'Frágil'"; (2) "AssertionError: expected 'Lâmina' to be 'Soco'"; (3) "AssertionError: expected [ …(125) ]
    to not deeply equal [ …(125) ]". Verdes depois. O caso (2) usa Cortante, não Fogo: ver o (h) da B9b.
  - `lutaAutomatica.igual.test.ts`: os 11 hashes de antes são da Simples e NÃO mudaram (`COM_O_MAPA`/`SEM_O_MAPA` dizem
    `estrategia: 'simples'`); hash novo `personas6x6Esperta` = `fb505f0a…bf453f`, visto vermelho ("A GRAVAR") antes de gravar.
  - `roboDoControle.test.ts` (LAD): com a Esperta o antigo colega tirou 0 do encantado nas 20 lutas; o caso mede o lado de
    agora (L6c), então joga com a Simples (como o `mapa: false` da B7d). Os outros 108 testes das fichas do balanceador
    passaram com a Esperta sem mudança (35 arquivos).
  - Jornada só de cliques `client/e2e/b9-estrategia-esperta.spec.ts`, vista vermelha: "getByText('Estratégia: Esperta')
    Expected: visible ... element(s) not found" (:65:55); verde "1 passed (19.2s)" (Edge, porta 1471, vite sem HMR). Print
    `docs/design/laboratorio-de-mecanicas/provas/B9-01.png`.
- **B9b (dono `programador-frontend`; o que a B9a não fez, nada cortado; estado em 03/12: (d) a montada FEITA pela L10 (e), a à mão conferida na B10e (e) com o conserto na B10f; (h) é da trilha LAB; (i) e (k) FEITOS; (e), (f) e (j) na B10f, "Ficou da B10e" (e)):**
  - (d) a Pergunta na hora pela resposta de mais dano. O recorte: o host confia no `alvos[].dano` do pedido (só confere a
    faixa, `lib/batalha/golpe.ts:407`) e soma só o `somaDasRespostas`; a fórmula que a resposta troca
    (`respostasMudam.dano`, `formulaDaMecanica(cartao, respostas)`) não é refeita no host, então a Esperta tem de escolher a
    opção E mandar o dano lido com ela. Conferir antes se a Simples de hoje (1ª opção, dano da fórmula base) já manda dano
    errado na técnica cuja 1ª resposta troca a fórmula.
  - (e) formas completas: trocar a forma ligada do grupo quando a nova dá mais; forma do mestre com os números de partida
    (sem eles, pula com motivo, decisão 9); desfazer a forma quando o custo por turno deixaria sem SP para o golpe.
  - (f) gastar o acumulador "na hora" quando dá abate.
  - (h) o tipo Fogo pela Queimadura: o motor de hoje não dá o tipo ao golpe pelo que ele causa (`tiposDoGolpe` em
    `lib/batalha/golpe.ts` lê `pecasDoCartao(...).golpe.causa`, mas `pecasParaOMotor` já trocou o `golpe` pelos selos, então
    a lista vem vazia; o `bate` vem certo porque `bateDoCartao` lê a mecânica crua). Recorte para a trilha do laboratório:
    ler a `causa` da mecânica crua (como `bateDoCartao`) e exportar `tiposDoGolpe`; aí `TIPO_DA_CAUSA` de `roboEsperto.ts`
    sai e o caso (2) ganha o Fogo. O elemento do Imbuir (o rótulo da resposta) também não entra em `tiposDoGolpeDoRobo`.
  - (i) o inventário não sabe a estratégia: com a Esperta, o Buff com dano que mira inimigo é usado, mas `puloDaTecnica`
    (`ajudaComDano`) ainda o põe em "pulou"; passar `opcoes.estrategia` a `inventarioDaLuta`/`motivoDoPulo`.
  - (j) o "Só se" (L4) em cada alvo no dano esperado (fila do laboratório, §5); o abate da técnica "vários (até N)" usa a
    soma dos alvos (superestima no principal); a marca e a reação ficam fora da conta.
  - (k) medir o custo da Esperta (o abate lê os golpes em cada inimigo a cada vez) no `cemLutas.desempenho` com a meta da B1.
  - As sobras abaixo (B4 2, B6 1 a 3, EMQ dissipar, P4 1 a 3, B8 Achar com companions) seguem para a B9b.
- **B9b sobras: FEITA (01/12, `5a878e69c` o robô, `9811c0f4b` o inventário e o dano por técnica, `5f61e0c35` a frase do
  menu, `7cb5d81e5` jornada e print; decisão 14 do §9).** Item a item:
  - **EMQ (dissipar puro): FEITO** em `5a878e69c`. `papelDaTecnica(tecnica, esperta)` dá `dissipa` à montada sem dano que
    só tira condições no inimigo (`dissipaPuro`: sem a cura, lado do tirar fora dos aliados); `dissipares` (robo.ts) a põe
    no inimigo de quem `selosQueALimpezaTira` tira mais condições positivas e nenhuma negativa (empate: o que mais bate),
    pelo `debuffNoMapa`, com a chave do apoio, antes das ajudas. Registro: `ladoDoEfeito.dissipaSemDano` = `pelaOpcao('estrategia')`.
  - **B6 item 1 (a reação que rola o d20): FEITO** em `5a878e69c`. `rolarValeMais` (roboDaReacao.ts) compara a média dos 20
    lados: rolar a técnica (`anulaCom` contra o modificador da ficha, `rolagemDaTabela`) contra o d20 puro da vaga com a
    melhor saída (`saidasPossiveis`, o modificador vem de `QuemReage.modificador`). `reacaoQueORoboUsa(..., esperta)`.
  - **B6 item 2 (guardar o SP do golpe que derruba): FEITO** em `5a878e69c`. `spLivreDaVaga` (robo.ts) lê a carta fora da vez
    (como o contra-ataque), acha o abate (`abateDaVez`) e dá SP de agora menos o custo do golpe dele; `gastaOSpDoAbate`
    pula a técnica de SP que passa disso quando o golpe que chega não derruba quem reage.
  - **B6 item 3 e B4 item 2 (o motivo do "nunca usada"): FEITOS** em `9811c0f4b`. `ContadorDaVaga.noContra` (lutaContada)
    conta a técnica do contra-ataque; o cartão diz "usada só no contra-ataque (N vezes em M lutas)". `porQueNuncaSai`
    (robo.ts) dá o motivo pelo papel ("o golpe de mais dano (Corte Duplo) sempre ganhou dela", "a cura só sai com alguém do
    lado abaixo de 60% da vida", "a reação só sai no golpe que tira 25% da vida de agora ou mais", "nenhum inimigo teve
    condição positiva que ela tira"); `TecnicaUsavel.porQue`; `coberturaDoBalanco` ganhou o 5º argumento `noContraDaVaga`.
    Junto, o **(i) da B9b: FEITO** (o inventário lê a estratégia: `inventarioDaLuta(..., esperta)`, `motivoDoPulo`,
    `opcoesDaTecnica` e `puloDaTecnica` com `esperta`; o Buff com dano que mira inimigo sai das puladas na Esperta).
  - **P4 item 1 (o "pesa mais" pelo dano real): FEITO** em `9811c0f4b`. `ContadorDaVaga.danoPorUso` (o HP + Escudo do outro
    lado no passo do golpe e na reação logo depois, pela chave do golpe do agressor; o contra-ataque pela técnica);
    `AlvoNaLuta.danoPorUso`, `PropostaDoAchar.danoDasTecnicas` (só com o botão Técnicas); `tecnicasDaProposta`
    (ResultadoDoBalanco.tsx) pesa pelo dano real e volta à estimativa sem ele.
  - **P4 itens 2 e 3: ficam escritos, com o porquê (decisão do Claude, desfazível).** (2) a técnica só de texto, o dano em
    "% da vida do alvo", o "soma +N" do multiplicador extra e o custo de HP não escalam no botão Técnicas: o texto não tem
    número que a escala ache sem reescrever a frase da ficha (seria mudar o que o dono escreveu); o "% da vida" já escala
    com a vida do alvo; o "+N" e o custo de HP mexem no risco do próprio usuário, não no dano. Virar chave liga/desliga no
    menu do Achar fica para quando o dono pedir (dono `programador-frontend`, na B10, junto da tela). (3) o Técnicas segue
    só na meta de vitória e sem segunda tentativa pelo Dano: na meta de duração, HP e Escudo medem a mesma coisa sem mudar
    as técnicas que o dono escreveu, e a segunda tentativa dobraria as lutas da busca (medir antes no `cemLutas.desempenho`,
    o (k)).
  - Testes, vistos vermelhos antes do conserto: `lib/treino/roboEsperto.sobras.test.ts` (1) "AssertionError: expected [] to
    deeply equal [ 'Abençoado' ]", (2) "AssertionError: expected 0 to be greater than 0" (:84:61), (3) "AssertionError:
    expected 1 to be +0" (:99:62); `lib/treino/inventarioDaLuta.motivos.test.ts` (1) "expected 'nunca usada em 10 lutas' to
    be 'nunca usada em 10 lutas: o golpe de m…'", (2) "expected 'nunca usada em 10 lutas' to be 'usada só no contra-ataque
    (3 vezes em…'"; `balanceadorTecnicas.test.ts` (a linha nova do dano real) "AssertionError: expected 0 to be greater than
    0" (com o balanceador de antes; com o 1º conserto, o dano caía na reação e seguia 0: a chave passou a ser a do golpe do
    agressor). Depois, verdes: "Test Files 27 passed (27), Tests 79 passed (79)" (`lib/treino/robo*`, `balanceador*`,
    `inventario*`). O teste da B4 (`inventarioDaLuta.test.ts`) mudou de propósito: o Olhar Fundo bate menos que o Corte
    Duplo e agora diz o motivo.
  - **`lutaAutomatica.igual.test.ts`: os 12 hashes NÃO mudaram** (nem o `personas6x6Esperta`: nenhuma persona tem dissipar
    puro, reação de rolar com chance melhor, nem reação de SP com abate de SP na vez seguinte).
  - Jornada só de cliques `client/e2e/b9b-motivo-do-nunca-usada.spec.ts` (o Zé com um Peteleco de 1 contra o Marinheiro),
    vista vermelha com o inventário de antes: "getByText(/o golpe de mais dano \(Corte Duplo\) sempre ganhou dela/) Expected:
    visible ... element(s) not found" (:73:91; o cartão dizia "Peteleco (nunca usada em 100 lutas)."); verde "1 passed
    (19.4s)" (Edge, porta 1470, vite sem HMR, derrubado e `.vite-1470` apagada). Print
    `docs/design/laboratorio-de-mecanicas/provas/B9b-01.png`.
  - `tsc --noEmit`: client, `lobby/nuvem/tsconfig.json` e `tsconfig.e2e.json`, exit 0, sem saída.
- **Ainda da B9b (dono `programador-frontend`, nada cortado; na B10c (03/12): (k) FEITO, (d) coberto pela L10 (e) na montada, o resto em "Ficou da B10c" (e) e (f), dono B10e):** (d) a Pergunta na hora pela resposta de mais dano; (e) as
  formas completas; (f) o acumulador "na hora" no abate; (h) o tipo Fogo pela Queimadura (recorte da trilha LAB, fila nº 17);
  (j) o "Só se" em cada alvo no dano esperado e o abate de "vários (até N)"; (k) medir o custo da Esperta no
  `cemLutas.desempenho` (agora com o `spLivreDaVaga`, que lê a carta fora da vez a cada golpe forte com técnica de SP); a da
  B8 (o Achar escalando os companions do alvo, abaixo). Novo, visto nesta etapa: o dano por técnica não conta a condição que
  sangra nas vezes seguintes (o Queimando da técnica soma no `danoCausado`, não no `danoPorUso` dela); se o dono quiser, a
  condição guarda o cartão que a pôs e o dano dela vai para a técnica (dono `programador-frontend`, B10). **FEITO na B10i
  (`fd9da4c9e`, a linha 17 da fila do laboratório): o contador anota quem pôs o selo; ver a B10i abaixo.**
- **Medida para o (k), vista na L9 do laboratório (01/12/2026; fonte: `docs/design/laboratorio-de-mecanicas/PLANO.md` §6
  L9, "Ficou da L9" (g)):** o `cemLutas.desempenho.test.ts` "B7 (3)" ESTOUROU o tempo do caso (`TETO_MS * 8` = 120 s) nesta
  máquina, com a CPU a 40-43% (o Playwright da trilha LAB rodando): personas na Esperta 56331 ms sem mapa / 60412 ms com
  mapa (1,07x), Marinheiros na Simples 3563/3823 ms (1,07x); os casos "2×1" e "6×6 em espelho" passaram. As medidas de
  antes da B9a (§6 B7, "O portão de tempo") davam personas 20000 a 28636 ms sem mapa. A L9 pesa pouco: A/B intercalado, 30
  lutas das personas na Esperta sem mapa, com e sem o que ela pôs na vez (o preparo e a cura pelo recurso): 19881 ms
  contra 19424 ms (1,023x). Rumo do (k): medir a Esperta inteira sem carga de fora e, se for ela, perfilar o abate
  (`abateDaVez` lê os golpes em cada inimigo) e o `spLivreDaVaga`; e decidir se o caso "B7 (3)" ganha mais tempo ou passa
  a medir as personas na Simples (o que ele mede é o mapa, não a estratégia).
- Dono: `programador-frontend`.
- Arquivos: `lib/treino/robo.ts` e arquivo novo `lib/treino/roboEsperto.ts`, `coberturaDoRobo.ts`.
- Esperta = a Simples mais: (a) o alvo que cai com um golpe vem primeiro (abate); (b) o dano esperado com o
  que o alvo anula, resiste e recebe a mais (selos dele), não o dano cru; (c) apoio quando não há abate, sem a
  regra da rodada ímpar; (d) a Pergunta na hora com a resposta de mais dano; (e) troca de forma quando a nova
  dá mais; forma do mestre com os números de partida (sem eles, pula com motivo); desfaz a forma quando o
  custo por turno deixaria sem SP para o golpe; (f) gasta o acumulador "na hora" quando dá abate; (g) Buff
  com número de dano vira golpe com selo.
- Pronto quando: Esperta é o padrão da tela e o resultado diz "Estratégia: Esperta".
- Testes (3): (1) dois inimigos, um a 1 golpe de cair: a Esperta o derruba, a Simples bate no mais ferido em
  %; (2) alvo que anula fogo: a Esperta usa o golpe físico; (3) mesma semente + mesmas opções = mesmo resumo
  (determinismo).
- **Sobras da B4 (30/11; o (1) FEITO na B9a, o (2) FEITO na B9b, `9811c0f4b`):** (1) o seletor "Estratégia do robô: Simples ou Esperta" entra no bloco "O que considerar"
  (`OQueConsiderar` em `components/livros/BalanceadorDaLuta.tsx`, embaixo das chaves; a B4 não o mostrou porque a
  Esperta não existia) e `OpcoesDoRobo.estrategia` entra em `OPCOES_NO_MENU`/`opcoesDoFio`; (2) o "nunca usada" do
  cartão diz hoje só "nunca usada em N lutas" ou "X desligado" (`coberturaDoBalanco` em `lib/treino/inventarioDaLuta.ts`):
  dar o motivo conhecido do robô quando há um ("ninguém ficou abaixo de 60%" na cura, "o golpe mais forte sempre
  ganhou" no golpe), como o §3.3 item 4 pede.
- **Sobras da B6 (30/11, commit `8ee84b5e`; as três FEITAS na B9b, `5a878e69c` e `9811c0f4b`):** (1) a técnica de reação que rola o d20 com ela (Giro da Lança,
  `rolagem` da tabela, "anula com 10 ou mais") e a de saída "escolher" (o texto não diz) ficam de fora hoje
  (`saidaDoRobo` em `lib/treino/roboDaReacao.ts`, motivo `reacaoQueNaoAnula`); a Esperta pode usar a de rolar quando a
  chance de anular (o modificador da ficha contra o `anulaCom`) for melhor que a do d20 puro. (2) A reação gasta o SP
  que o golpe forte usaria: na prova B6-01 o Zé usa o Passo Rápido 3 vezes por luta e o Corte Duplo 1 (90 de SP gasto);
  a Esperta pode guardar o SP do golpe que derruba em vez de esquivar. (3) A técnica que só saiu no contra-ataque conta
  como "Contra-ataque" nos usos (`USO_DO_CONTRA`, `lutaAutomatica.ts`) e aparece como "nunca usada": junto do item (2)
  das sobras da B4, dizer "usada só no contra-ataque" quando for o caso.
- **Da L4 do laboratório (EMQ, 30/11, `af6a7540c`; FEITA na B9b, `5a878e69c`):** a técnica sem dano que só tira condições do inimigo (o dissipar
  puro) está `pula` no registro (`COBERTURA_DO_LADO_DO_EFEITO.dissipaSemDano`, `lib/treino/coberturaDoRobo.ts`): o robô
  ainda não escolhe em quem dissipar. A Esperta pode usá-la no inimigo com a condição positiva mais forte. A de dano que
  também limpa no inimigo já é golpe (`papelDaTecnica`, `lib/treino/robo.ts`). Dono: quem fizer a B9.
- **Do pedido de 30/11 (P4, o botão "Técnicas" no "Achar os números"): FEITO** em `ec0796bbb` (o 5º botão em
  `BOTOES_DO_AJUSTE`, `ajustarFicha` escala o dano e o custo de SP das técnicas montadas, o resolvedor com o custo que cai
  quando o SP acaba antes, a proposta Hoje → Proposta por técnica com o selo "pesa mais", o Aplicar que cria a cópia) e
  `a45ea7f9b` (jornada só de cliques e prints). Etapa AGR do laboratório (fila nº 9a). **Ficou, para a B9 (dono: quem
  fizer a B9; o (1) FEITO na B9b, `9811c0f4b`; o (2) e o (3) escritos com o porquê na B9b, decisão 14 (f)):** (1) o "pesa mais" é estimado por usos × dano da proposta; medir o dano real de cada técnica pede um
  contador por técnica no `lutaContada` (`lib/treino/lutaAutomatica.ts`); (2) não escalam no botão: a técnica só de texto
  (sem mecânica montada), o dano em "% da vida do alvo", o "soma +N" do multiplicador extra e o custo de HP; se o dono
  quiser, cada um vira opção liga/desliga no menu do Achar; (3) o "Técnicas" serve só à meta de vitória (ameaça); na meta
  de duração ficam HP e Escudo; e, com Técnicas e Dano ligados, não há segunda tentativa pelo Dano quando o Técnicas bate
  no limite.

- **Da B8 (01/12, `6b10442e3`; dono: quem fizer a B9):** o "Achar os números" escala só a ficha do alvo; os companions
  dele (as cópias `treino_<vaga>c<n>` de `comOsCompanionsDasFichas`) ficam com os números da ficha deles. Se o dono
  quiser, o ajuste do alvo vale também nos companions dele (`ajustarLutadores` em `lib/treino/balanceadorComum.ts`).

### B10. Fechamento

**Estado no bloco 17 (05/12, B10i): FEITA no que cabe no repo** (`fd9da4c9e`, `ce834a495`; a B10i abaixo). Fica fora do repo
só a publicação ("Fica para a publicação" (1): o verificador, o app e o Worker publicados juntos), que é a linha 20e da
fila do laboratório, dono `automacao-devops` quando o dono pedir a versão. Estado em 03/12 (B10f): FEITA EM PARTE. Feitos: B10 (a) a (c) da B8 (B10c), L8c (d), L9 (a) a (f), L10 (e), o guarda das
personas com o mapa e dos caminhos (3x3 e 3x3b); na B10f, o "Ficou da B10e" (a), (b) e (c). O que falta tem dono e linha
em "Ficou da B10f" (etapa B10g, linha 20c da fila do laboratório) e em "Fica para a publicação".

- **Da B8 (01/12, `6b10442e3`; dono `programador-frontend`; (a), (b) e (c) FEITOS na B10c, `d99ea2c6d`):** (a) as técnicas do companion entram em "Técnicas mais
  usadas" e no "O que ficou de fora" (hoje `inventarioDaLuta` lê só as vagas do pedido e os usos do companion não somam
  no dono: dar a linha "Lobo Cinza (de Rei Lázaro)" na lista); (b) o `dePe` de `lutasDoBalanco` conta o companion de pé:
  contar só as fichas escolhidas (ou dizer "com companions"); (c) um teste da luta pausada com companions esperando
  (`gravar`/`retomarLuta` levam `lutadores.companions`).
- **Do laboratório (Q1, 30/11, achado 7 do auditor do bloco 5; dono `programador-frontend`):** as tabelas das opções
  de uma peça (`COBERTURA_DO_LADO_DO_EFEITO` e as outras que a Q1 pôs em `TABELAS_DA_COBERTURA`) não entram na tela "O
  que ficou de fora", que lê só as tabelas da técnica (`coberturasDaTecnica`, `lib/treino/inventarioDaLuta.ts:42`). A
  única linha "pula" delas é `ladoDoEfeito.dissipaSemDano`: conferir se a técnica de dissipar puro (sem dano, só tira
  condições do inimigo) aparece em "O que ficou de fora" com o motivo e, se não, casá-la em `coberturasDaTecnica`.
- Donos: `verificador-realidade` (item a item contra o literal do dono e o §2: cada linha PULA ou IGNORA
  virou SABE ou tem motivo na tela), depois `automacao-devops` (publicar o app e o Worker juntos, pelo
  `scripts/publicar-versao.cjs`).
- Arquivos: `docs/design/balanceamento/NOTAS.md` (o que o robô considera agora), `PEDIDOS.md` (linha de
  feito), `HANDOFF.md`.
- Pronto quando: o verificador aprova; a release está no ar (`gh release view`, `latest.json`); o Worker
  publicado.
- **Sobras da B4 (30/11):** (1) o "O robô ainda não faz" também das condições criadas que as técnicas da luta põem
  (`COBERTURA_DA_CONDICAO`, `COBERTURA_DOS_BLOQUEIOS`, `COBERTURA_DAS_SAIDAS`) e da mesa do teste (`COBERTURA_DA_MESA`:
  a luz, o alcance), hoje fora de `coberturasDaTecnica`; (2) conferir com print, passando o mouse no 1º e no último
  turno do gráfico "Quanto dura" a 1280 com o Assistente aberto, que a dica fica inteira (a B4 mudou o ponto de apoio
  dela, `ResultadoDoBalanco.tsx`, mas a jornada só de cliques não passa o mouse); (3) na mesma largura, a frase da
  meta quebra "% das lutas." numa linha sozinha (`.bl-meta__frase`, de antes da B4): avaliar se incomoda. **As três FECHADAS: (1) na B10 (`b2c35dfb5`:
  `coberturasDaCondicao` e `DA_MESA_QUE_PESA` em `inventarioDaLuta.ts`); (2) na B10i (`ce834a495`): o print achou a dica do
  último turno com uma palavra por linha, consertada; (3) na B10-robô (`.bl-meta__junto`), vista no print `B10i-01`.**
- **Do laboratório (L8a SAL, 01/12, "Ficou da L8a" (c); dono `programador-frontend`):** o 2º golpe que salta já roda no
  motor com o mapa (`COBERTURA_DO_SALTO`, caso `roboDoMapa.test.ts` (12)), mas o robô escolhe o 1º alvo como sempre: não
  conta o que os saltos rendem (o inimigo com outros colados vale mais). Na Esperta, somar ao valor do alvo o dano dos
  saltos que o motor daria dali (`alvosDosSaltos` em `lib/batalha/salto.ts`), com um caso de robô que prefere o alvo colado.
- **Do laboratório (L8b ARM, 01/12, "Ficou da L8b" (a); dono `programador-frontend`):** a armadilha já dispara no motor com o
  mapa e o robô não para na que vê (`COBERTURA_DA_ARMADILHA`, caso `roboDoMapa.test.ts` (13)), mas ele não sabe PÔR a
  armadilha (a linha `poe` pula): ela sai onde a área cai, como as outras áreas. Na Esperta, pôr a armadilha na casa por onde
  o inimigo mais perto passa para chegar a quem usa (o caminho de `caminhoDoAndar`), com um caso de robô que a põe na frente.
- **Do laboratório (L7c, 01/12, "Ficou da L7c" (k); acrescentado na T1 do bloco 10, auditor da trilha das mecânicas; dono
  `programador-frontend`):** o motor troca de lugar, puxa o aliado (o Resgate, Mover em aliado) e ergue a Muralha com o mapa,
  mas o robô não usa nenhum dos três: as linhas `troca` e `emAliado` de `COBERTURA_DO_MOVER` e `ergue` de
  `COBERTURA_DA_MURALHA` (`lib/treino/coberturaDoRobo.ts:748-749` e `:763`) seguem "pula", e a tela "O que ficou de fora"
  lê só a linha `mover` dos efeitos. Na Esperta, o papel do robô para a técnica que só move ou só ergue parede: (1) trocar de
  lugar com o aliado ferido que está colado num inimigo; (2) puxar o aliado caído ou abaixo da metade para longe de quem o
  cerca (o Resgate); (3) erguer a Muralha entre quem usa e o inimigo de alcance curto mais perto. Um caso de robô para cada
  um em `roboDoMapa.test.ts`, e as 3 linhas viram SABE (ou ganham motivo na tela). Antes da (d) da L7a e da (i) da L7b,
  que esperam isto no plano do laboratório.
- **Do laboratório (B10b; copiado em 02/12 do §6 do plano do laboratório, achado 1 do auditor do bloco 11: os recortes
  diziam "B10" e não estavam aqui; dono de todos `programador-frontend`, trilha Balanceador, etapa B10b):**
  - **L8c (d):** o robô escolher o salto pelo que rende (hoje pede sem `saltos` e o motor pega o mais perto). Com
    `SaltoDoGolpe.escolhe`, o robô pode mandar `saltos` no pedido (os candidatos de `opcoesDoSalto`); a linha `escolhe` da
    `COBERTURA_DO_SALTO` vira esse peso.
  - **L9 (a):** o preparo pelo acumulador só conhece a subida "ao usar a técnica X" (o golpe X vai na frente, ou a técnica
    de apoio "em si" X sai antes). As outras subidas (acerta, apanha, esquiva, derruba, começo da vez, gasta SP, gasta
    reação) o robô não prepara: as de golpe já sobem batendo; as do inimigo não dependem dele.
  - **L9 (b):** o preparo da condição em si só usa a técnica de apoio com alvo "em si"; a postura (golpe no inimigo com o
    selo "em quem usa") que liberaria o golpe barrado não é posta na frente.
  - **L9 (c):** o "paga vida" dentro de um "Um destes" não entra na soma (quem usa escolhe qual paga), e o custo "% do
    máximo ao usar" (`custoDoMaximo`) só conta se a leitura do menu já o põe no `custo` (não conferido).
  - **L9 (d):** `soPoeNegativaNoInimigo` lê a condição pelo nome e pela natureza escrita (`seloNegativo`); a criada na
    técnica (`propria`) ou a variação (`ajuste`) positiva sem natureza conta como negativa. Rumo: ler pela condição que a
    store monta (`pedidoComACondicao`, como `seloQueGuarda`).
  - **L9 (e)** (era da B9b (j)): o robô não confere os requisitos no menu, então o golpe barrado segue entre os `golpes`
    (o host recusa e o robô passa ao próximo) e o abate da Esperta (`abateDaVez`) pode contar o golpe barrado como o melhor.
  - **L9 (f):** o Escudo vai em quem está sem Escudo, do mais ferido ao menos (quem o inimigo sugerido escolhe); não olha
    quem o inimigo mira de fato nem quanto Escudo sobra (1 de Escudo conta como com Escudo).
  - **L10 (e):** a Esperta escolhe a resposta paga pela soma de dano, mas o peso do golpe no ranking (`golpeNosAlvos`) não
    soma a resposta (o host soma); e a resposta padrão que não cabe (a 1ª) faz a Simples ter o golpe recusado e passar ao
    próximo, sem trocar de resposta.
  - Para cada um: caso de robô visto vermelho, linha na cobertura (`lib/treino/coberturaDoRobo.ts`) e o guarda
    `lutaAutomatica.igual` sem mudar hash antigo (hash novo só com o porquê e o commit culpado).

#### B10b, o que o laboratório mandou: FEITA EM PARTE (02/12; não publicada; `b90b23900`, `979ed976f`, `98c481423`, `e88e552bf`, `76d475e5c`, `fa88fcdd7`)

- **L8c (d) FEITO (`979ed976f`):** na Esperta com o mapa, o golpe de "quem usa escolhe" leva no pedido os `saltos` que
  rendem mais que os do motor (`saltosQueRendem` em `lib/treino/roboDoTerreno.ts`: anda por todas as cadeias que a mira
  aceitaria, `opcoesDoSalto`; mais inimigos derrubados, depois mais dano que conta pelo peso da Esperta). Rende igual: vai sem
  `saltos`, como antes (o (12b) segue igual). Linha: `COBERTURA_DO_SALTO.escolhe` = `pelaOpcao('estrategia')`. Caso
  `roboDoMapa.test.ts` (19), vermelho antes: `AssertionError: expected [ undefined, false ] to deeply equal [ [
  'treino_tok_b3' ], true ]`.
- **L10 (e) FEITO (`98c481423`):** (e1) a Esperta soma no peso de cada alvo o "+N" das respostas que manda
  (`somaDasRespostas`, como o host) e lê o tipo delas (`golpeNosLutadores`); (e2) a Simples manda a 1ª resposta que paga
  (`respostasQueCabem`), não a 1ª que o host recusava. Linhas: `COBERTURA_DA_RESPOSTA.custo` = SEMPRE, `.dano` =
  `pelaOpcao('estrategia')`. Casos `roboDaL10.test.ts` (e1) e (e2), vermelhos antes: (e1) `AssertionError: expected [ …(2) ]
  to deeply equal [ …(2) ]` (a Rajada no lugar do Pacto); (e2) `AssertionError: expected [ null, 35 ] to deeply equal [ [ …(2)
  ], 25 ]`.
- **L9 (e) FEITO (`e88e552bf`):** a Esperta lê os requisitos para usar como o menu os apaga (`barradoNoMenu`:
  `motivoDosRequisitosNoMenu` com os selos de quem usa no retrato); o golpe barrado vai depois dos que saem e não conta no
  abate. Linha nova: `COBERTURA_DAS_LEITURAS_DA_ESPERTA.requisitosNoMenu`. Caso `roboEsperto.l9.test.ts` B10b (e), vermelho
  antes: `AssertionError: expected [ 300, 85 ] to deeply equal [ 290, 90 ]`.
- **L9 (d) FEITO (`76d475e5c`):** `soPoeNegativaNoInimigo` lê cada selo como a store o põe (`seloDaPeca` e
  `pedidoComACondicao`): a criada na técnica positiva sem natureza não vira Debuff. Linha:
  `leiturasDaEsperta.condicaoComoAStorePoe`. Caso B10b (d), vermelho antes: `AssertionError: expected [ [ +0 ], [ null, …(1)
  ] ] to deeply equal [ [ +0 ], [ …(2) ] ]`.
- **L9 (f) FEITO EM PARTE (`fa88fcdd7`):** o Escudo que sobra conta (`semEscudo` com o `quanto` da técnica: abaixo do que
  ela dá é "sem Escudo"). Linha: `leiturasDaEsperta.escudoQueSobra`. Caso B10b (f), vermelho antes: `AssertionError:
  expected false to be true`.
- Guarda `lutaAutomatica.igual`: verde depois de cada parte, nenhum hash mudou (nenhuma persona tem salto que escolhe,
  resposta com preço ou "+N", requisito que falta, condição criada positiva sem natureza, nem aliado com pouco Escudo).

##### Ficou da B10b (dono `programador-frontend`, trilha Balanceador, etapa B10c; nada cortado; na B10c: (b) e (c) FEITOS, o resto em "Ficou da B10c", dono B10e)

- (a) **L9 (a)**, o preparo pelas outras subidas do acumulador (acerta, apanha, esquiva, derruba, começo da vez, gasta SP,
  gasta reação): não feito. Recomendação do Claude: só "gasta SP" e "gasta reação" dependem de quem usa e valem um preparo;
  as de golpe já sobem batendo e as do inimigo não dependem dele. Caso de robô e linha em `leiturasDaEsperta` juntos.
- (b) **L9 (b)**, a postura (golpe no inimigo com o selo "em quem usa") que liberaria o golpe barrado: não feita.
  `pedidosQueLiberam` só olha a técnica de apoio "em si"; o rumo é aceitar também o golpe cujo selo vai `em: 'quemUsa'`
  com o nome pedido, posto na frente como o `comOQueSobeNaFrente`.
- (c) **L9 (c)**, o "paga vida" dentro de um "Um destes" e o `custoDoMaximo`: não feito nem conferido. Rumo: no "Um
  destes" em que toda opção paga vida, somar a menor em `hpQueATecnicaCusta`; conferir se a leitura do menu já põe o "% do
  máximo" no `custo`.
- (d) **L9 (f), a outra metade:** o Escudo ainda vai do mais ferido ao menos, sem olhar quem o inimigo mira de fato.
- (e) **Do (19):** o 1º alvo pelos saltos (`alvoPelosSaltos`) ainda soma o salto do motor (o mais perto), não o escolhido;
  e o valor dos saltos sem "escolhe" segue o dano cru ("Ficou da B10-robô" (d)).
- (f) Não verificado: a tela "O que ficou de fora" com a linha `escolhe` agora "robô" (só o teste do inventário); a Arena e o
  site, onde a Simples agora troca a resposta de preço que não cabe (o NPC do mestre também: é a mesma Simples).

#### B10c, a retomada de 03/12: FEITA EM PARTE (não publicada; `d99ea2c6d`, `cdef5dfff`, `403e7a584`, `3f9808fad`, `8536435d1`)

O trabalho sem commit de 02/12 (a sessão caiu) foi lido, conferido e rodado antes do commit; a medida de descarte
`zzB10cMedida.test.ts` foi usada e apagada (1 luta fria das personas: Simples 1997 ms, Esperta 2703 ms sem mapa; 1424 e 1873
ms com mapa).

- **B10 (a), (b) e (c) da B8: FEITOS (`d99ea2c6d`).** (a) os usos do companion têm a linha dele, "Lobo Cinza (de Rei
  Lázaro)" (`nomeDoCompanion` em `inventarioDaLuta.ts`), em "Técnicas mais usadas" e no "O que ficou de fora" (o inventário lê
  `lutadores.companions`; o balanço soma usos e contra-ataque do companion à parte do dono). (b) o "de pé" conta só as fichas
  escolhidas. (c) a luta pausada no meio com os companions, gravada em JSON e retomada, termina igual à inteira (o `gravar`
  já os levava: o caso é guarda). Casos `roboDosCompanions.test.ts` (6), (4) e (5), vermelhos antes: (6) `AssertionError:
  expected [] to deeply equal [ 'Lobo Branco (de Rei Lázaro)', …(2) ]`; (4) `AssertionError: expected [ …(2) ] to deeply equal
  [ [], true ]`; (5), por mutação (o `gravar` sem as vagas dos companions), `AssertionError: expected [] to deeply equal [
  'a1c1', 'a1c2', 'a1c3' ]`.
- **"Ficou da B10b" (c), L9 (c): FEITO (`cdef5dfff`).** O "Um destes" em que toda opção paga vida soma a menor no custo que
  derruba (`hpQueATecnicaCusta`). Conferido: o "% do máximo ao usar" já vem no `custo` do menu (`custoDasPecas` lê
  `de: 'maximo'`). Linha `leiturasDaEsperta.pagaVidaNoUmDestes` = SEMPRE (vale nas duas estratégias). Caso
  `roboEsperto.l9.test.ts` (c), vermelho antes: `AssertionError: expected [ 1, 1 ] to deeply equal [ +0, +0 ]`.
- **"Ficou da B10b" (b), L9 (b): FEITO (`8536435d1`).** A postura (golpe no inimigo com o selo `em: 'quemUsa'` do nome que o
  golpe barrado pede) vai na frente (`comAPosturaNaFrente`). Linha `leiturasDaEsperta.posturaQueLibera` =
  `pelaOpcao('estrategia')`. Caso `roboEsperto.l9.test.ts` (b), vermelho antes: `AssertionError: expected [ false, false ] to
  deeply equal [ true, true ]`.
- **O guarda (achados do auditor do bloco 11): FEITO (`403e7a584`).** Hashes novos, os antigos sem mudança:
  `personas6x6EspertaMapa` = `52ae8409…5595c1c` (a Esperta com o mapa, o padrão da tela, não tinha hash desde que o
  `COM_O_MAPA` passou à Simples) e `caminhosDaEsperta3x3` = `71c2f16c…353790` (`caminhosDaEsperta.testkit.ts`: uma ficha por
  caminho que as personas não andam). Por que o `personas6x6Esperta` não mudou com a B9b, a L9 e a L10: nenhuma persona tem
  as peças que essas etapas ensinaram (dissipar puro, reação de rolar, Debuff só com condição, requisito em si, Escudo que
  sobra, Pergunta com preço). O caso confere que cada caminho SAIU nas 20 lutas (Aparar, Lentidão, Barreira, Mirar, Tiro
  Certeiro e o Pacto pago no Médio). Visto morder: com o `barradoNoMenu` desligado o hash do 3×3 mudou (`5f69a466…`) e o das
  personas não.
- **B9b (k): FEITO (`3f9808fad`).** Medido com a CPU a 51% de fora (03/12): a Esperta custa **1,52×** a Simples por rodada
  nas personas sem mapa (20 lutas: Simples 13372 ms em 608 rodadas, Esperta 18835 ms em 564; 100 lutas ≈ 67 s e 94 s). O
  lento são as personas, não a Esperta: sem perfil do abate. Decisão do Claude: o "B7 (3)" mede o mapa, então as personas
  jogam com a Simples e o caso ganha 240 s (os Marinheiros levaram 19,5 s e as personas 42 s por série nesta carga: 156 s;
  razões 1,10× e 0,94×, verde); caso novo "B9b (k)" com teto de 2,5× por rodada, visto vermelho com o teto em 0
  (`expected 1.518483737924974 to be less than or equal to 0`), verde depois.
- **B9b (d): já coberto pela L10 (e) (`98c481423`)** na técnica montada (a Esperta manda a resposta paga de mais dano e o dano
  com ela; a Simples a 1ª que cabe). Fica a de mecânica à mão (`respostasMudam.dano`), abaixo.
- Conferido depois do último conserto: `tsc --noEmit -p .` (client) e `-p ../lobby/nuvem/tsconfig.json`, exit 0, sem saída;
  vitest focado verde: `lutaAutomatica.igual` (3), `coberturaDoRobo*`, `roboEsperto*`, `inventarioDaLuta*`, `balanceador*`,
  `roboDosCompanions`, `roboDaL10`; `cemLutas.desempenho` "B7 (3)" e "B9b (k)" verdes.

##### Ficou da B10c (dono `programador-frontend`, trilha Balanceador, etapa B10e; nada cortado; na B10e: (a), (b), (c) e (g) FEITOS, (e) conferido, o resto em "Ficou da B10e", dono B10f)

- (a) **"Ficou da B10b" (a), L9 (a):** o preparo pelas subidas "gasta SP" e "gasta reação" do acumulador (recomendação do
  Claude de 02/12 segue: as de golpe já sobem batendo e as do inimigo não dependem dele). Rumo: em `oQueLibera` (robo.ts),
  além do `usaTecnica`, devolver a liberação `gastaSp` (a técnica de SP mais barata que alcança o nível) e `gastaReacao`.
- (b) **"Ficou da B10b" (d), L9 (f), a outra metade:** o Escudo vai do mais ferido ao menos; ler quem o inimigo mira (o
  sugerido dele, `sugestaoDoNpc` do lado de lá) e dar a Barreira nele primeiro.
- (c) **"Ficou da B10b" (e):** `alvoPelosSaltos` soma o salto do motor e o dano cru (`rendeDoGolpe`); trocar por
  `saltosQueRendem` (com "escolhe") e pelo peso da Esperta (`pesoNoAlvo`, como `pedidoComOsSaltos`), com um caso em
  `roboDoMapa.test.ts` (20). Junto, o "Ficou da B10-robô" (d).
- (d) **"Ficou da B10b" (f):** a tela "O que ficou de fora" com a linha `escolhe` e a Arena/site com a Simples que troca a
  resposta de preço: conferir no navegador (jornada só de cliques).
- (e) **B9b (d), a mecânica à mão:** a técnica de tabela à mão com `respostasMudam.dano` (o Fogo do Siegfried, o "vital") vai
  sem respostas no pedido do robô (`!cartaoMontado` em `tecnicasDeGolpe`); conferir se o host refaz o dano pela resposta
  padrão e, se não, mandar a resposta e o dano lido com ela.
- (f) **B9b (e), (f), (j):** as formas completas (trocar a forma do grupo, forma do mestre com os números, desfazer pelo custo
  por turno); o acumulador gasto "na hora" no abate (o gasto A4 com `bonusDoGasto`, `acumuladorNaBatalha.ts`); o "Só se" em
  cada alvo no dano esperado e o abate de "vários (até N)" pela soma (superestima). Não começados.
- (g) **O guarda:** o Dissipar do `caminhosDaEsperta3x3` não saiu nas 20 lutas, nem com o Fortalecido (positiva de fábrica) do
  Defensor; o porquê não foi achado (o `seloDeRegra` só barra selo de passiva). Achar e, com ele saindo, um hash novo com o
  porquê (o de hoje não muda). A postura (L9 (b)) e o "Um destes" que paga vida também não estão em ficha do guarda: entram
  no mesmo caso novo.
- (h) As sobras antigas da B10 que seguem: a frase da Esperta no menu ("Fica para a publicação" (2)), "Ficou da B10-robô"
  (a) a (e), as sobras da B4 (2), e o novo da B9b (a condição que sangra na técnica que a pôs).

#### B10e, o "Ficou da B10c": FEITA EM PARTE (03/12; não publicada; `5e620c13b` o robô (a) a (c), `7651307e8` o guarda (g))

- **(a) L9 (a): FEITO (`5e620c13b`).** O preparo pelas subidas "gasta SP" e "gasta reação" do acumulador. `oQueLibera`
  devolve, depois do "ao usar a técnica X" (a ficha que tinha os dois segue igual), a liberação `gastaSp` (o SP que falta
  para o nível, a cada `cada`) e `gastaReacao` (com a reação livre agora). Na vez, `comOPreparoNaFrente` põe na frente o
  golpe que sai e gasta o SP que falta (o mais barato; nenhum gasta tudo, o que mais gasta; o que custa menos que `cada`
  não sobe nada) ou o golpe com o requisito "reação livre" (que a gasta). Linha:
  `leiturasDaEsperta.preparoPeloGasto` = `pelaOpcao('estrategia')`. Caso `roboEsperto.l9.test.ts` B10e (a), vermelho antes:
  `AssertionError: expected [ [ false, false ], …(2) ] to deeply equal [ Array(3) ]`.
- **(b) L9 (f), a outra metade: FEITO (`5e620c13b`).** A Barreira (a cura pelo recurso Escudo) vai primeiro em quem o
  inimigo mira de fato (`primeiroOsMirados`): o alvo que o app sugere a cada inimigo é o mais ferido, a mesma ordem de
  `aliados`, a não ser que ele esteja provocado ("Só mira quem pôs", `provocacaoDe`); então quem o provocou passa à frente.
  Linha: `leiturasDaEsperta.escudoEmQuemOInimigoMira`. Caso B10e (b), vermelho antes: `AssertionError: expected [
  'Clériga', 'Tanque' ] to deeply equal [ 'Tanque', 'Clériga' ]`.
- **(c) "Ficou da B10b" (e) e "Ficou da B10-robô" (d), a 1ª metade: FEITO (`5e620c13b`).** `alvoPelosSaltos` soma o que os
  saltos rendem pelo peso da Esperta em cada salto (`rendeNoSalto`: `pesoNoAlvo` até o que falta para cair; o "toma 0" e o
  que passa da vida não contam) e, com "quem usa escolhe", pela cadeia que ela manda (`valorDosSaltos` em
  `roboDoTerreno.ts`, a mesma conta de `saltosQueRendem`), não pela do motor com o dano cru. Linha:
  `leiturasDaEsperta.saltoPeloQueRende`. Caso `roboDoMapa.test.ts` (20), vermelho antes: `AssertionError: expected
  'treino_tok_b2' to be 'treino_tok_b1'`.
- **(g) O guarda: FEITO (`7651307e8`).** O porquê do Dissipar que não sai no `caminhosDaEsperta3x3`, medido nas 20 lutas (a
  medida de descarte foi apagada): o Dissipar está na lista da Clériga em toda vez com o Fortalecido (338 de 676), mas sempre
  atrás da Barreira, que sai 468 vezes. O robô lê o Escudo pelo `vidaDoPersonagem`, que o limita ao máximo (o Escudo Fino tem
  máximo 1), e a Barreira do motor soma sem teto (o Escudo Fino chega a 231): para o robô ele fica "sem Escudo" para sempre,
  e a Barreira (cura, que vem antes do preparo) toma a ação. Consertar a leitura mudaria o hash antigo do 3×3: fica na B10f,
  abaixo. Hash novo, os antigos sem mudança: `caminhosDaEsperta3x3b` = `4ffa7bee…d88486e` (`ladosDosCaminhosB10e` em
  `caminhosDaEsperta.testkit.ts`: o Dissipar sem a Barreira na frente, a postura da L9 (b), o "Um destes" que paga vida
  da L9 (c) e as subidas "gasta SP" e "gasta reação" da (a)); o teste confere que as 8 técnicas desses caminhos SAÍRAM nas
  20 lutas. Visto morder: com o preparo pelo SP desligado o hash vira `92e41e3e…` e saem só 5 das 8.
- **(e) B9b (d), a mecânica à mão: CONFERIDO, conserto na B10f.** O host NÃO refaz a resposta padrão: `somaDasRespostas`
  (`lib/batalha/mecanicasAMao.ts:1942`) devolve 0 com `respostas` ausente, e o dano que a resposta troca
  (`respostasMudam.dano`, o "vital") só vale com a resposta no pedido. Então o golpe à mão do robô (o Fogo do Siegfried,
  o "vital") sai sem o "+10" e sem o dano da resposta.
- Conferido depois do último conserto: `tsc --noEmit -p .` (client) e `-p ../lobby/nuvem/tsconfig.json`, os dois com saída vazia e exit 0;
  vitest focado verde: `lutaAutomatica.igual` (4), `coberturaDoRobo*`, `roboEsperto*`, `roboDoMapa`.

##### Ficou da B10e (dono `programador-frontend`, trilha Balanceador, etapa B10f; nada cortado; (h) veio do laboratório na L10e; na B10f: (a), (b) e (c) FEITOS, o resto em "Ficou da B10f", dono B10g)

- (a) **A leitura do Escudo do robô (achado da B10e (g)):** `semEscudo` (`lib/treino/robo.ts`) lê o Escudo limitado ao
  máximo e o motor soma a Barreira sem teto. Recomendação do Claude: ler o Escudo como o motor o guarda (o número da ficha,
  sem o limite) e, antes, perguntar à trilha LAB se o Escudo acima do máximo é regra (como vida temporária) ou defeito da
  cura do Escudo (recorte para o LAB: a cura de `recurso: 'escudo'` respeitar o máximo, ou não). Muda o hash antigo
  `caminhosDaEsperta3x3` (a Barreira deixa de ir no Escudo Fino): só com o porquê escrito e o commit culpado, e o hash
  antigo fica gravado ao lado (regra do guarda).
- (b) **B9b (d), a mecânica à mão (B10e (e)):** a técnica de tabela à mão com `respostasMudam` vai sem respostas no
  pedido do robô (`!cartaoMontado` em `tecnicasDeGolpe`, `robo.ts`). Rumo: mandar `respostasPadrao` (Simples) ou a resposta
  de mais dano (Esperta) também na à mão, com o dano lido com ela (`formulaDaMecanica(cartao, respostas)`); um caso de
  robô com o Fogo do Siegfried (o "+10" no dano) e a linha em `COBERTURA_DA_RESPOSTA`. Confere antes se a Simples muda o
  hash antigo (o Zé e os Marinheiros do guarda não têm técnica à mão com resposta: conferir).
- (c) **"Ficou da B10-robô" (d), a 2ª metade:** o empate de distância no salto segue a ordem do robô (do mais ferido ao
  menos, `noTerreno(mapa, vez.inimigos)`), não a ordem das cartas que o motor usa em `alvosDosSaltos`.
- (d) **"Ficou da B10b" (f):** a tela "O que ficou de fora" com a linha `escolhe` (e as três linhas novas da B10e, que
  são leituras e não aparecem na tela) e a Arena/site com a Simples que troca a resposta de preço: conferir no navegador
  por jornada só de cliques (Vite 1470, sem HMR). Não feito na B10e por falta de passos.
- (e) **B9b (e), (f), (j):** as formas completas (trocar a forma do grupo, forma do mestre com os números, desfazer pelo
  custo por turno); o acumulador gasto "na hora" no abate (o gasto A4 com `bonusDoGasto`, `acumuladorNaBatalha.ts`); o
  "Só se" em cada alvo no dano esperado e o abate de "vários (até N)" pela soma (superestima). Não começados.
- (f) **As sobras antigas da B10:** a frase da Esperta no menu ("Fica para a publicação" (2), agora também o preparo pelo
  SP e pela reação, a Barreira em quem o inimigo mira e os saltos pelo que rendem), "Ficou da B10-robô" (a), (b), (c) e
  (e), as sobras da B4 (2) e o novo da B9b (a condição que sangra contada na técnica que a pôs).
- (g) **Da (a) da B10e:** a técnica de apoio "em si" que gasta SP ou a reação não prepara (só o golpe vai na frente); e a
  Barreira em quem o inimigo mira lê só a provocação: o empate de vida segue a ordem das vagas (a sugestão do app segue a
  das cartas), de propósito (decisão 16).
- (h) **Do laboratório, L10e (03/12, `b5460d691`; plano do laboratório §6 L10 "Na L10e" (b), fila 19b (b)): o caso de robô
  com arma de pente das balas como preço da resposta**, no mesmo trabalho que a regra pede. A resposta da Pergunta agora
  pode custar `{ recurso: 'balas', valor: N }`: o tiro gasta 1 e a resposta mais N da bala do pedido; o host recusa sem
  elas ("Balas insuficientes: custa 3, você tem 2") e a mira apaga. Recorte exato: em `lib/treino/robo.ts`, o `tem` que vai
  ao `respostasQueCabem` (`:799`) e ao `respostasDeMaisDano` (`:824`) ganha `balas`, pela bala que o robô manda no
  pedido da técnica (`balasParaAResposta([bala])` de `lib/batalha/mecanicasAMao.ts`; sem bala, `[]` = 0); hoje o campo
  fica ausente (`QueQuemUsaTem.balas?`, "não olha as balas"), e a Esperta escolheria a resposta de balas que o host
  recusa. Caso de robô em `lib/treino/roboDaL10.test.ts`: a Rajada do Vincent (a técnica "Dano da Bala" com "Um tiro" e
  "Três tiros (+2 balas)", como em `stores/batalhaFabrica.l10eBalas.test.ts`) com 2 no pente da Rosa: a Esperta manda
  "Um tiro"; com 6, "Três tiros", e o pente desce 3. Visto vermelho sem o `balas` no `tem`. A linha na cobertura já
  existe (`COBERTURA_DA_RESPOSTA.custo: SEMPRE`): só o comentário dela passa a citar o caso. Confere antes se o guarda
  `lutaAutomatica.igual` muda (nenhuma ficha dele tem resposta com preço: não deve).
- (i) **Do laboratório, L7g (04/12, `71d4c2055`; plano do laboratório §6 L7 "Ficou da L7g" (b), fila 14e (b)): o objeto
  Metálico do mapa no "há metal ali?" do J, Passo de Tração**, no mesmo trabalho em que a trilha LAB fizer o host ler o
  objeto (fila 14e (a)). O mapa já guarda a etiqueta (`Prop.metalico`) e `casasDeMetal(map)` (`lib/metalDoMapa.ts`) dá as
  casas cobertas. Recorte: o robô do J (`lib/treino/robo.ts`, a casa escolhida do mover com `metal`) passa a aceitar a
  casa colada numa casa de metal do mapa, além da ficha Polarizada ou Metálica; linha em `COBERTURA_DO_METAL`
  (`lib/treino/coberturaDoRobo.ts`) e um caso em `roboDoMapa.test.ts` com a grade de ferro (sem ficha de metal na luta, o
  robô anda até colar na grade), visto vermelho antes. O guarda `lutaAutomatica.igual` não muda (nenhum mapa dele tem
  objeto Metálico).

#### B10f, o "Ficou da B10e": FEITA EM PARTE (03/12; não publicada, sem deploy do Worker; `60bbeb069` (a) a (c))

- **(a) A leitura do Escudo: FEITO.** Decisão do Claude 18 (a): o Escudo acima do máximo é REGRA do motor, não defeito, e o
  motor não muda (sem recorte para a trilha LAB): `curaDoRecurso.ts` escreve "Escudo: soma por cima do que tem, sem teto (a
  Barreira é uma camada a mais, não 'encher' o Escudo)" e o dano gasta o número inteiro da ficha (`ajustesDoDano`,
  `reacao.ts`). O robô é que lia errado. `escudoComoOMotor` (`roboEsperto.ts`) lê o número da ficha sem o limite (a ficha que
  não conta Escudo segue fora, como antes); vale no `semEscudo` (`robo.ts`, a Barreira) e no `quantoFaltaParaCair` (o abate:
  o mesmo defeito, uma coisa num lugar). Linha: `leiturasDaEsperta.escudoComoOMotor` = `pelaOpcao('estrategia')`. Caso
  `roboEsperto.l9.test.ts` B10f (a), vermelho antes: `AssertionError: expected [ 'Escudo Fino' ] to deeply equal []`. O
  guarda: o hash antigo `caminhosDaEsperta3x3` mudou de propósito, `71c2f16c…ab353790` → `5021d0f1…0eefccd9`; o antigo
  fica gravado ao lado (`CAMINHOS_3X3_ANTES_DA_B10F` em `lutaAutomatica.igual.test.ts`), com o porquê e este commit como
  culpado. O Dissipar agora SAI nas 20 lutas (o teste passou a pedir todas as técnicas dos caminhos). Nenhum outro hash
  mudou (B1, personas, `personas6x6EspertaMapa`, `caminhosDaEsperta3x3b`). **Desfeito na R1 do bloco 15 (04/12,
  `e6421caf8`; decisão 18 revista):** o hash antigo voltou; a leitura nova é a opção `escudoAcimaDoMaximo`, e o
  comportamento novo tem hash acrescentado (`GRAVADO_DA_R1`). Ver "Ficou da B10f" (i).
- **(b) A técnica da tabela à mão com a Pergunta na hora: FEITO.** `respostasDoGolpe` (`robo.ts`) manda as respostas também
  na à mão (a Esperta, a paga de mais `soma`; a Simples, a 1ª que cabe), `semARespostaVetada` troca a resposta que a forma
  ligada veta (o fogo com a Ignição, `perguntasComAsFormas`, a conta da mira) pela 1ª que fica, e `danoNoAlvo` lê o dano
  com a resposta que troca a fórmula (o host usa o número do pedido na à mão). A Simples NÃO muda o hash antigo (conferido:
  nenhuma ficha do guarda tem técnica da tabela à mão). Linha: `COBERTURA_DA_RESPOSTA_DA_TABELA` (`soma` pela
  `estrategia`, `dano` sempre), no registro como `respostaDaTabela`. Casos `roboDaL10.test.ts` B10f (b1) (a Gram do
  Siegfried: a Esperta manda "sim" e o Alvo toma 40 + 10; a Simples, "nao" e 40) e (b2) (com a Ignição ligada, a Esperta
  manda "nao" e o golpe sai), vermelhos com a à mão desligada: `expected [ Array(2) ] to deeply equal [ [ 'sim', 50 ], [
  'nao', 40 ] ]` (`:203:88`) e `expected [ undefined, 40 ] to deeply equal [ 'nao', 40 ]` (`:210:60`).
- **(c) O empate de distância no salto: FEITO.** `naOrdemDasCartas` (`robo.ts`) põe os inimigos livres na ordem das cartas
  da cena, a que o motor dá aos candidatos (`baseDosSaltos` em `golpe.ts`), no `rendeDoGolpe` e no `pedidoComOsSaltos`.
  Linha: `leiturasDaEsperta.saltoNaOrdemDasCartas`. Caso `roboDoMapa.test.ts` (23): dois inimigos a 2 casas do Um, o de
  depois nas cartas mais ferido e Intangível; o motor salta no 1º das cartas (20 de dano) e a Esperta vai no Um (40 + 20),
  não no Isolado (40). Vermelho antes: recebeu `'treino_tok_b1'` no lugar de `'treino_tok_b2'`.
- Conferido depois do último conserto: `tsc --noEmit -p .` (client) e `-p ../lobby/nuvem/tsconfig.json`, os dois com saída
  vazia e exit 0; vitest focado verde: `lutaAutomatica.igual` (4, com o `caminhosDaEsperta3x3` novo), `coberturaDoRobo*`,
  `roboEsperto*`, `roboDaL10*`, `roboDoMapa`, `inventarioDaLuta.b10` e os `duelo*` do site (12 arquivos, 127 testes).
  O robô do site (Worker) só muda com o deploy, quando o dono pedir.

##### Ficou da B10f (dono `programador-frontend`, trilha Balanceador, etapa B10g, linha 20c da fila do laboratório; nada cortado)

- (a) **= "Ficou da B10e" (h), o caso de robô da arma de pente (as balas como preço).** Achado da B10f: o recorte da (h)
  supõe "a bala que o robô manda no pedido da técnica", e o robô NÃO manda bala na técnica: `pedidoDaTecnica` (`robo.ts`)
  não leva `balaId` (só o Atacar leva, `ataqueCom` com `melhorBala`), então o "Dano da Bala" da técnica lê 0 e o host
  conta 0 balas para a resposta ("Balas insuficientes: custa 3, você tem 0"). Recorte, tudo em `lib/treino/robo.ts`: (1) na
  técnica cuja fórmula usa "Dano da Bala" (`formulaUsaBala`) com arma de bala, escolher a bala como o Atacar (`melhorBala`,
  com a opção `consumiveis`), mandar o `balaId` no pedido e ler o dano com ela (o `bala` do contexto da fórmula); (2) o
  `tem` de `respostasDoGolpe` ganha `balas: balasParaAResposta([bala])` (sem bala, `[]` = 0); (3) o caso da (h) em
  `roboDaL10.test.ts` (a Rajada com 2 e com 6 no pente da Rosa), visto vermelho; (4) conferir o guarda (a Lia tem a Rosa
  Fúnebre: se alguma técnica dela diz "Dano da Bala", o hash muda e precisa do porquê). O comentário de
  `COBERTURA_DA_RESPOSTA` já diz que o `custo` em balas falta (B10g).
- (b) = "Ficou da B10e" (d): a jornada só de cliques do "O que ficou de fora" (a linha `escolhe` e agora a tabela
  `respostaDaTabela`) e da Simples que troca a resposta de preço na Arena e no site (Vite 1470 ou 1471, sem HMR).
- (c) = "Ficou da B10e" (e): B9b (e) as formas completas, (f) o acumulador gasto "na hora" no abate, (j) o "Só se" em cada
  alvo e o abate de "vários (até N)". Não começados.
- (d) = "Ficou da B10e" (f): a frase da Esperta no menu (agora também o Escudo como o motor, o salto na ordem das cartas e a
  resposta da tabela à mão), "Ficou da B10-robô" (a), (b), (c) e (e), as sobras da B4 (2) e a condição que sangra contada
  na técnica que a pôs.
- (e) = "Ficou da B10e" (g), a 1ª metade: a técnica de apoio "em si" que gasta SP ou a reação não prepara (a 2ª metade, o
  empate de vida da Barreira, é de propósito, decisão 16).
- (f) **Novo da B10f (b):** a Esperta escolhe a resposta da tabela à mão só pela `soma`; o fogo do Vagn troca a FÓRMULA
  (`dano: 'Espírito + 20 + 10'`, sem `soma`), então ela fica no "Não". Decisão 18 (b): o robô não escolhe pela fórmula
  porque a tabela não separa escolha de fato ("Acertou ponto vital?"). Recorte para a trilha LAB (`lib/batalha/
  mecanicasAMao.ts`): marcar na pergunta que é ESCOLHA de quem usa (ex.: `escolha: true` na `PerguntaNaHora`, ou o fogo do
  Vagn como `soma: 10` sobre "Espírito + 20", como o do Siegfried); depois a B10g pesa a fórmula só nessas, com 1 caso.
- (g) **Novo da B10f (b):** só o GOLPE manda as respostas da tabela à mão; as outras chamadas de `pedidoDaTecnica` (apoio,
  cura, Debuff, terreno, `robo.ts`) seguem sem respostas na à mão (ex.: a Bênção da Aira, "quantos turnos"). Recorte: as
  respostas padrão com o veto (`semARespostaVetada`) nessas chamadas, 1 caso de robô e o guarda conferido.
- (i) **R1 do bloco 15 (o hash antigo do guarda de volta): FEITO (04/12, `e6421caf8`; linha 20a da fila do laboratório).**
  O auditor do bloco 14 achou a regra do dono quebrada: a B10f (a) trocou o hash antigo `caminhosDaEsperta3x3`. Conserto
  (decisão 18 revista): a opção `escudoAcimaDoMaximo` em `opcoesDoRobo.ts` (linha "Escudo acima do máximo" no menu,
  ligada por padrão), lida por `escudoDeAgora` (`roboEsperto.ts`, ex-`escudoComoOMotor`) no `semEscudo` e no
  `quantoFaltaParaCair` (`robo.ts`, pelo `vez.opcoes`); a linha `leiturasDaEsperta.escudoComoOMotor` passou a
  `pelaOpcao('escudoAcimaDoMaximo')` (entrou por acidente no commit da trilha LAB `2fe1889e7`, que levou o
  `coberturaDoRobo.ts` com a minha edição ainda sem commit; o `e6421caf8` é o que faz compilar). Provas: (1) o guarda com o
  3x3 da opção desligada e o hash antigo, vermelho antes no HEAD: `AssertionError: expected [ 'Aparar', 'Barreira', …(5) ]
  to deeply equal [ 'Aparar', 'Barreira', …(4) ]` (+ "Dissipar"; o hash saía `5021d0f1…`), verde depois, e o hash
  acrescentado `GRAVADO_DA_R1` (opção ligada, o Dissipar sai); `git diff 60bbeb069^ HEAD -- lutaAutomatica.igual.test.ts`
  sem nenhuma linha de hash removida, só a acrescentada. (2) Caso de robô `roboEsperto.l9.test.ts` B10f (a) R1 (opção
  desligada, o Escudo Fino com 200 de máximo 1 recebe a Barreira de novo), vermelho antes: `AssertionError: expected [] to
  deeply equal [ 'Escudo Fino' ]`. (3) Jornada só de cliques `e2e/b10f-escudo-acima-do-maximo.spec.ts` (a chave ligada por
  padrão; desligada, entra no "Desligado por você"), vermelha com a linha do menu tirada à mão: `expect(locator).
  toBeChecked() failed … element(s) not found` (:73); verde: "1 passed (24.6s)"; print `provas/R1-01-escudo-acima-do-
  maximo-desligado-1280.png`. tsc do client, do Worker e do e2e: exit 0. Nada ficou da R1. O que muda no (d): a leitura
  do Escudo já tem frase própria no menu (a linha nova); a frase da Esperta segue no (d).
- (h) **Do laboratório, L8g (04/12; plano do laboratório §6 L8, "Ficou da L8f" (c), fila 15e (c); escrito pela trilha LAB,
  que não edita `lib/treino`): o 1º alvo do ITEM que salta pelos saltos.** A L8f (d) fez o robô mandar os saltos no pedido
  `item` (`pedidoComOsSaltos` lê `vez.itens`), e o `rendeDoGolpe` já acha a técnica do item, mas a escolha do 1º alvo pelos
  saltos nem roda para quem só tem o item: `temSalto` (`robo.ts`, hoje `:1942`) olha só `vez.menus`, e o `alvoPelosSaltos`
  (`:1734`) só é chamado com ele `true`. Conferido na L8g: `temSalto` = `vez.mapa !== null && vez.menus.some(... salta ...)`.
  Recorte, tudo em `lib/treino/robo.ts`: (1) `temSalto` olha também `vez.itens.some((item) => pecasDoCartao(item.tecnica.cartao)
  ?.dano?.segundoGolpe?.salta !== undefined)`; (2) conferir que `golpesNoAlvo` traz o golpe do item (senão o item não entra
  na conta do `alvoPelosSaltos`); (3) 1 caso de robô em `roboDoMapa.test.ts` no molde do (22): a ficha só com a Pedra Guiada
  (o item com o Ricochete Guiado), o Um e o Frágil ao lado de quem cai; a Esperta vai no alvo cujo salto derruba, visto
  vermelho com o `temSalto` de antes; (4) a cobertura: a mesma linha `COBERTURA_DO_SALTO.escolhe` (decisão 30 (b) do
  laboratório), só o comentário cita o caso; (5) o guarda `lutaAutomatica.igual` não deve mudar (nenhuma ficha dele tem
  item com salto): conferir. Dono: `programador-frontend`, trilha Balanceador, etapa B10g, linha 20c (h) da fila.

#### B10g-1, (a), (h) e (b) do "Ficou da B10f": FEITA (04/12, bloco 15; não publicada, sem deploy do Worker; `d1bdb2cd2`, `27cfdacf1`, `804500d2f`)

- **(a) As balas como preço no robô: FEITO (`d1bdb2cd2`).** `balaDaTecnica` (`robo.ts`): na técnica cuja fórmula diz "Dano
  da Bala" (a peça, senão o campo Dano, como o host), com `consumiveis` e arma de bala, vai a bala de mais dano lido na
  técnica (`melhorBalaPor`, a mesma escolha do `melhorBala`, em `roboDosItens.ts`); nenhuma passa o sem bala (a munição do
  pente tem `dano: ''` e lê 0 no "Dano da Bala"), então só a resposta de preço em balas pede uma, e vai a que mais tem
  (`balaQueMaisTem`). O pedido leva o `balaId` (`pedidoDaTecnica`), o dano é lido com a bala (`golpeNosLutadores`,
  `danoNoAlvo`), e `respostasDoGolpe` conta as balas dela no `tem` (`balasParaAResposta`; sem bala, 0) nas duas estratégias.
  Decisão do Claude 19 (04/12): sem resposta de balas, o empate fica sem bala (não gasta munição por nada). Caso
  `roboDaL10.test.ts` B10g (a Rajada do Vincent, "Dano da Bala + 200", com 2 e com 6 no pente da Rosa): vermelho antes,
  `expected [ [ undefined, undefined, undefined ], … ] to deeply equal [ [ 'Um tiro', 'municao:item_bala-de-prata', 1 ],
  [ 'Três tiros', 'municao:item_bala-de-prata', 3 ] ]` (o host recusava os "Três tiros" sem bala e a Rajada nunca saía);
  verde depois. Linha: `COBERTURA_DA_RESPOSTA.custo` (SEMPRE), o comentário cita o caso. Prova: `rg -c balas
  client/src/lib/treino/robo.ts` = 7. Guarda `lutaAutomatica.igual` "4 passed", nenhum hash mudou.
- **(h) O 1º alvo do item que salta: FEITO (`27cfdacf1`).** `temSalto` olha também `vez.itens`; o golpe do item já entra em
  `golpesNoAlvo` (`tecnicasDeGolpe`). Caso em arquivo próprio, `roboDoMapa.itemQueSalta.test.ts` (decisão do Claude: o
  `roboDoMapa.test.ts` estava com o caso (24) da trilha LAB sem commit havia mais de 20 min), no molde do (17) e do (22): só
  com a Pedra Guiada, a Esperta joga o item no Um (40 + 20 do salto), não no Isolado mais ferido (40). Vermelho antes:
  `AssertionError: expected [ 'treino_tok_b2', 'treino_tok_b3' ] to include 'treino_tok_b1'`. Linha:
  `COBERTURA_DO_SALTO.escolhe`, o comentário cita o caso. Guarda verde, sem hash mudado; os casos (17), (19), (20), (22) e
  (23) do `roboDoMapa.test.ts` seguem verdes. Fica uma linha de comentário velha no (22) ("`temSalto` lê só as técnicas"):
  quem editar o `roboDoMapa.test.ts` depois do commit da trilha LAB troca por "o abate vem antes do salto" (dono trilha
  Balanceador, etapa B10g-2).
- **(b) A jornada só de cliques: FEITA (`804500d2f`).** `e2e/b10g-o-que-ficou-de-fora-e-a-simples.spec.ts` (Livros › One
  Piece › Comparar e balancear, Simples): a Rosa Guiada (o salto que "quem usa escolhe") e a Gram do Siegfried (a tabela à
  mão) fora do "O robô ainda não faz", e o Pacto Caro da Lyra (Forte +40 HP com 35 de vida) em "Técnicas mais usadas" (a
  Simples manda o Fraco). Achado da jornada: o inventário não lia a tabela à mão, e a linha `respostaDaTabela` nunca chegava à
  tela; `coberturasDaTabela` (`inventarioDaLuta.ts`) passou a ler. Vermelha por mutação, as duas vezes com a jornada: (1) as
  linhas `escolhe` e `respostaDaTabela.soma` como `pula` e a Simples com as respostas padrão: "MUTACAO B10g escolhe /
  Ricochete Guiado (Rosa Guiada)" no "O robô ainda não faz" e "Nunca usadas / Lyra: não usou 1 técnica: Pacto Caro"; (2)
  depois do conserto do inventário, só a tabela como `pula`: "MUTACAO B10g tabela / Gram: Alvorada (Siegfried)". Verde: "1
  passed (13.8s)" (Vite 1471 sem HMR, Edge). Print `provas/B10g-01-o-que-ficou-de-fora-e-a-simples-1280.png`. A Arena do
  mestre e o treino do site usam a mesma Simples (`jogadaDoRobo`); a jornada no site fica com a da W1c (e), fila 20d.
- Conferido depois do último conserto: tsc do client só com erros de arquivo de outra trilha (`lib/condicoes/diag-l10f.test.ts`,
  sem rastreio; antes, `player/PlayerInventory.tsx`, já consertado pela trilha Itens), tsc do Worker e do e2e exit 0.
- **Segue na B10g-2 (linha 20c da fila, mesma trilha):** os itens (c), (d), (e), (f) e (g) do "Ficou da B10f", não
  começados nesta etapa (a etapa era a 1ª metade). Achado para a trilha LAB (fila 20c, recorte, prioridade baixa): o
  "Dano da Bala" da técnica lê 0 com a munição do pente (`BalaDaArma.dano` = `''`), enquanto o Atacar lê a regra da vaga
  ("+Percepção / 2" da Prata); conferir se a técnica deve ler a mesma regra. **Resolvido no bloco 17 (05/12, trilha LAB 1,
  linha 20 da fila do laboratório e decisão 41 de lá; `cae3ac94b`):** a técnica e o Atacar já liam a mesma `BalaDaArma`; o
  0 vinha do pente sem a cópia da regra. O defeito real era o pente à mão do mestre sem a pilha da bala, que agora copia a
  regra e o nome do Acervo (`mochilaComPenteAjustado`). O caso B10g do robô (o pente sem a cópia) continua certo como está.
  Referência cruzada anotada no Fechamento F8 do bloco 17.

#### B10g-2, o resto do "Ficou da B10f": EM PARTE (04/12, bloco 15; não publicada, sem deploy do Worker; `1c72a93d8`, `3266a9618`, `88c87d3e9`)

- **(c) B9b (e), as formas completas: FEITO (`1c72a93d8`).** Caso `roboDasFormas.b10g.test.ts`. (e1) A Esperta troca a forma
  ligada do grupo pela que dá mais (`quantoAFormaDa`: a soma de "de → para" da prévia da tira, que já desliga a do grupo;
  decisão do Claude 20: a mesma conta da tela, sem peso por atributo); a Simples segue sem trocar. Vermelho antes:
  `expected [ [ 'Fera Fraca' ], [ 'Fera Fraca' ] ] to deeply equal [ [ 'Fera Forte' ], [ 'Fera Fraca' ] ]`. (e2) A forma do
  mestre com os números de partida (os modificadores que o cartão guarda) é pedida, e a luta sem mestre (a de teste,
  `lutaAutomatica.ts`, e a do site, `luta.ts`) a decide com eles (`decisoesDasFormasDoMestre` em `robo.ts`, o
  `decidirForma` da store); sem os números, o robô não a pede (decisão 9). Na Arena decide o mestre. Vermelho antes:
  `expected [ [], [], +0 ] to deeply equal [ [ 'Sulong' ], [], +0 ]`. (e3) A Esperta não paga o lembrete do custo por turno
  em SP que deixaria sem SP para o golpe (hoje algum golpe de SP de fora da forma cabe, depois de pagar nenhum) e desfaz a
  forma na vez, ação livre (`formaQueTiraOSpDoGolpe`); a Simples paga. Vermelho antes (a leitura desligada à mão):
  `AssertionError: expected [ …(2) ] to deeply equal [ [ [], true, false ], …(1) ]`. Conferido: o lembrete do custo da
  forma desfeita não fica preso (sumiu na luta do caso). Linhas: `leiturasDaEsperta.formaQueDaMais` e
  `desfazFormaPeloCusto` (`estrategia`), `COBERTURA_DOS_PEDIDOS.decidirForma` e `destransformar` = `pelaOpcao('formas')`
  (eram `pula`); o `cancelarForma` segue `pula`.
- **(c) B9b (f), o acumulador gasto "na hora" no abate: FEITO (`3266a9618`).** O A4 com `gasta` e `ate` (quem usa escolhe
  de `nivel` até o teto; sem resposta, o host gasta o teto): o dano do golpe soma o que o gasto dá (`danoDoGastoNaHora`,
  `bonusDoGasto`, nas duas estratégias; antes o robô lia o dano sem ele), e a Esperta manda o teto só quando ele derruba o
  principal; senão gasta o mínimo e guarda a carga (`gastoGuardado`). Caso `roboDoAcumulador.b10g.test.ts`: (f1) sem abate
  a Esperta guarda a Carga (5) e a Simples gasta tudo (0), vermelho antes `expected [ +0, +0 ] to deeply equal [ 5, +0 ]`;
  (f2) com abate a Esperta gasta tudo e o Alvo cai na 1ª Descarga, vermelho com o dano do gasto fora da conta
  `expected [ 5, false ] to deeply equal [ +0, true ]`. Linha: `leiturasDaEsperta.gastoNaHoraNoAbate`.
- **(c) B9b (j), a 1ª metade: FEITO (`88c87d3e9`).** O golpe de "vários (até N)" derruba pelo que chega no principal
  (`noPrincipal` no candidato), não pela soma dos alvos, e no abate o golpe que mais tira do principal vai primeiro
  (`pelaQuedaNoPrincipal`; sem golpe de vários alvos, a mesma lista). Caso `roboDoAbate.b10g.test.ts` (j): a Esperta derruba o
  Tanque com o Soco (95), não com a Rajada (50 em cada, 100 na soma); vermelho antes `expected [ false, true ] to deeply
  equal [ true, true ]`. Linha: `leiturasDaEsperta.abateNoPrincipal`.
- Guarda `lutaAutomatica.igual`: verde depois de cada parte, nenhum hash mudou, o arquivo não foi tocado. tsc do client e do
  Worker: exit 0 depois do último conserto.
- **Segue na 20c (mesma linha da fila, EM PARTE; dono `programador-frontend`, trilha Balanceador), NÃO COMEÇADOS nesta
  etapa, por falta de passos:** a 2ª metade da (j), o "Só se" (L4) em cada alvo no dano esperado; o (d) (a frase da
  Esperta no menu, agora também com a troca e o desfazer da forma, o gasto na hora e o abate pelo principal; "Ficou da
  B10-robô" (a), (b), (c) e (e); as sobras da B4 (2); a condição que sangra contada na técnica que a pôs); o (e) (a técnica
  de apoio "em si" que gasta SP ou reação); o (f) (o fogo do Vagn, com o recorte da pergunta de escolha para a trilha LAB);
  o (g) (as respostas da tabela à mão fora do golpe). E a frase velha no caso (22) do `roboDoMapa.test.ts` ("`temSalto` lê só
  as técnicas"), que segue: o arquivo estava com mudança sem commit da trilha LAB.

#### B10h, o resto da 20c: EM PARTE (04/12, bloco 16; não publicada, sem build nem deploy; `22a0b9b20`, `34f244684`, `881640458`, `b0419d69c`)

- **(j) a 2ª metade, o "Só se" (L4) em cada alvo no dano esperado: FEITO (`22a0b9b20`).** A Esperta confere o "Só se" de
  cada extra com o retrato dos requisitos daquele alvo só (`soSeDoGolpe`, `contextoDosRequisitos` com o alvo, como o host em
  `multiplicadoresNoGolpe`) e pesa o dano com o "+N" na base e os extras por cima (`comOSoSe`, a ordem de `danoQueChega`). O
  "pelas costas" fica fora da conta do robô (a vista do mapa não tem a frente das fichas; o host o aplica): decisão do Claude
  21 (04/12). Caso `roboDoSoSe.b10h.test.ts` (o Choque x3 abaixo de 50% contra o Soco 50), vermelho antes: `expected [
  'Soco', 'Soco' ] to deeply equal [ 'Choque', 'Soco' ]`. Linha `leiturasDaEsperta.soSeNoAlvo`. O abate de "vários (até N)"
  já era a 1ª metade (`88c87d3e9`).
- **(e) a técnica de apoio "em si" que gasta SP ou a reação: FEITO (`34f244684`).** Com o acumulador que sobe ao gastar SP
  ou a reação e nenhum golpe que os gaste, a técnica de apoio "em si" que os gasta prepara (`gastoEmSiQuePrepara` em
  `robo.ts`, a mais barata em SP; a que custa o golpe só na vez de preparo). Caso `roboDoPreparo.b10h.test.ts` (a Meditação,
  ação livre, 30 de SP, sobe a Fúria e solta o Golpe Final; a Simples não), vermelho antes: `expected [ [ false, false ], [
  false, false ] ] to deeply equal [ [ true, true ], [ false, false ] ]`. Linha `leiturasDaEsperta.apoioEmSiPeloGasto`.
  Achado: a Ação Bônus da técnica fica "só quando o mestre dá" no menu do treino, por isso o caso usa a ação livre.
- **(g) as respostas da tabela à mão fora do golpe: FEITO (`881640458`).** Toda chamada fora do golpe (cura, apoio, Debuff,
  dissipar, comando, terreno, salto, preparo) passa por `pedidoForaDoGolpe`: as respostas padrão, também na tabela à mão,
  menos a que a forma ligada veta (`semARespostaVetada`). Caso `roboDaTabelaAMao.b10h.test.ts` (a Bênção da Aira), vermelho
  antes: `expected [ [ null, false ], [ null, false ] ] to deeply equal [ [ 1, true ], [ 1, true ] ]` (sem respostas o host
  punha a Bênção de uma Raposa sem turnos e sem o bônus no físico). Linha nova `tabelaForaDoGolpe.seloDasRespostas` (SEMPRE).
- **(d), a frase da Esperta no menu: FEITA (`b0419d69c`; "Fica para a publicação" (2)).** A frase de `ESTRATEGIAS_NO_MENU`
  cita agora a troca de lugar, o Resgate, a Muralha, a armadilha, os saltos na ordem das cartas, a troca e o desfazer da
  forma, o acumulador na hora só no abate, o abate pelo principal, a tabela à mão, o "Só se" e o Escudo. Caso
  `opcoesDoRobo.b10h.test.ts`, vermelho antes com 11 trechos faltando. Não vista na tela (a frase só mudou de texto).
- Guarda `lutaAutomatica.igual`: verde depois de cada parte ("5 passed"), o arquivo não foi tocado, nenhum hash mudou nem foi
  acrescentado. Rodado no fim: `npx vitest run src/lib/treino/lutaAutomatica.igual.test.ts src/lib/treino/roboDoMapa.test.ts
  src/lib/treino/roboDaL10.test.ts --maxWorkers=2` = "Test Files 3 passed (3), Tests 39 passed (39)".
- **Segue na 20c (mesma linha da fila, EM PARTE; dono `programador-frontend`, trilha Balanceador), NÃO FECHADOS no bloco 16,
  por falta de passos:**
  - **(f) o fogo do Vagn, COMEÇADO e desfeito:** a marca `escolha?: true` na `PerguntaNaHora` (`lib/batalha/perguntaNaHora.ts`)
    e no `PERGUNTA_DO_FOGO` (`mecanicasAMao.ts`), e `comAFormulaQueDaMais` em `robo.ts` (a Esperta lê o dano com cada opção
    da pergunta de escolha cuja resposta troca a fórmula). O robô passou a pedir 65 ("35 Espírito + 20 + 10") com o fogo, mas
    o 1º golpe da Projeção Letal no caso ainda saiu 55 nas duas estratégias: há uma 2ª chamada com `fogo: 'nao'` (vista no
    `danoNoAlvo`) que ganha. Falta achar de onde ela vem (suspeitas: o pedido que o host recusa e o robô troca pelo seguinte,
    ou outro caminho de candidatos). O diff e o caso estão em `tmp/rel-bloco-16/b10h-f-fogo-do-vagn-em-andamento.patch` e
    `tmp/rel-bloco-16/roboDoFogo.b10h.test.ts.txt` (o caso: `expected [ true, +0 ] to deeply equal [ true, 10 ]`). Os três
    arquivos voltaram ao HEAD; nada da (f) foi commitado.
    **(f) FEITO no bloco 17 (04/12, `201a556bd`).** A 2ª chamada não era do host nem de outro caminho de candidatos: o Vagn
    de `vagnCom()` tem a Ignição na aba das transformações, e o robô a liga antes do golpe (ação livre, 1 ataque a mais,
    opção `formas`); com ela ligada, a regra veta o fogo (`respostaVetada`, "apagado com a Ignição ligada") e o
    `semARespostaVetada` troca o "Sim" pelo "Não" (55). O robô estava certo; o caso misturava a fórmula com o veto. O caso
    (`lib/treino/roboDoFogo.b10h.test.ts`) agora usa o Vagn sem a aba das transformações (isola a fórmula: a Esperta 65, a
    Simples 55) e confere, no mesmo teste, que com a Ignição já ligada o veto vence a escolha da Esperta (55). Visto vermelho
    sem o conserto (`robo.ts` do HEAD): `expected [ true, +0, true ] to deeply equal [ true, 10, true ]`; verde com ele. O
    patch do bloco 16 entrou como estava (a marca `escolha?: true` na `PerguntaNaHora` e no `PERGUNTA_DO_FOGO`, exceção da
    trilha LAB 2 escrita com os dois arquivos limpos; `comAFormulaQueDaMais` em `robo.ts`). Linha nova na cobertura:
    `COBERTURA_DA_PERGUNTA_DE_ESCOLHA` (`escolha`, pela opção `estrategia`), também lida pelo inventário
    (`coberturasDaTabela` em `inventarioDaLuta.ts`). O guarda (`lutaAutomatica.igual.test.ts`) passou com os hashes
    antigos (5 testes). Decisão 22 abaixo.
  - **(d) o resto:** "Ficou da B10-robô" (a) os prints (o "Quanto dura" a 1280 com o Assistente e a frase da meta; também a
    sobra da B4 (2)), (b) a armadilha à vista como parede contra o robô, (c) a Muralha "num ponto", (e) a troca e o Resgate
    sem medir a casa de chegada; e a condição que sangra contada na técnica que a pôs. Não começados.
    **FEITOS no bloco 17, na B10i (abaixo): a 20c, a 20a, a 17 e a B10 fecham com ela.**
- tsc: ver a linha da fila 20c (rodado só se a RAM deixou, regra da máquina). **Rodado na E1 (04/12), abaixo: os três
  projetos com exit 0, depois do conserto de tipo do `roboDoPreparo.b10h.test.ts`.**

#### B10i, o resto do (d) da 20c e a linha 17: FEITA (04-05/12, bloco 17; não publicada, sem build nem deploy; `fd9da4c9e`, `ce834a495`)

O "Ficou da B10-robô" (a), (b), (c) e (e), as sobras (2) e (3) da B4 e o novo da B9b (a condição que sangra contada na
técnica que a pôs, a linha 17 da fila do laboratório). Cada um com caso visto vermelho e linha na cobertura; o guarda sem
hash mudado. Os casos de robô: `lib/treino/roboDoTerreno.b10i.test.ts` (1) a (4). Decisão 23.

- **(b) a armadilha à vista (`fd9da4c9e`).** Opção nova `pisaNaArmadilha` ("Pisa na armadilha à vista" no "O que considerar";
  ligada só no `OPCOES_DO_BALANCEADOR`, desligada no `OPCOES_DE_HOJE`: o site, o duelo, a luta v4 e as 100 lutas da Arena
  ficam iguais). A vez do robô sem golpe (só o Concentrar) com armadilha à vista no caminho é refeita com ele pisando
  (`vezPisando` em `lutaAutomatica.ts`: o token em `pisando` deixa de evitar as casas dela), quando a soma dos disparos das
  armadilhas à vista é menor que a vida dele; vale a refeita com golpe ou com andar para outra casa (o golpe vem no passo
  depois do andar). Caso (1): desligada `[0, false, 1]`, ligada `[60, true, 0]`; vermelho antes: `expected [ [ +0, false,
  1 ], [ +0, false, 1 ] ] to deeply equal [ [ +0, false, 1 ], [ 60, true, +0 ] ]`. O caso (13) de `roboDoMapa.test.ts` passou
  a dizer `pisaNaArmadilha: false` (é ele que prova a parede). Cobertura `COBERTURA_DA_ARMADILHA.pisa`, que o inventário
  mostra na armadilha à vista.
- **(c) a Muralha "num ponto" (`fd9da4c9e`).** `pontoDaMuralha` (`roboDoTerreno.ts`): entre as casas que o alcance acende, o
  centro cuja explosão (toda livre) mais fica entre quem usa e o inimigo de alcance curto, como a direção de
  `ladoDaMuralha`; `muralhaDaVez` manda `ponto` na forma `ponto`. Caso (2); vermelho antes: `expected [ undefined, false ]
  to deeply equal [ [], true ]`. Cobertura `COBERTURA_DA_MURALHA.ergueNumPonto`, que o inventário mostra na Muralha "em
  volta de uma casa".
- **(e) a casa de chegada (`fd9da4c9e`).** `chegadaDoPuxao` (o caminho do puxão do motor, `caminhoDoDeslocamento`, parando
  antes da casa ocupada, da Muralha e da borda) e `chegaLongeDosInimigos`; na troca, a casa de quem usa com o tamanho do
  aliado. A troca e o Resgate só saem no aliado que chega longe de inimigo. Caso (3): o Resgate de 5 casas sai, o de 1
  casa (a aliada pararia colada no Outro) não; vermelho com o `robo.ts` do HEAD: `expected [ [ 'treino_tok_a2' ], …(1) ] to
  deeply equal [ [ 'treino_tok_a2' ], null ]`. A troca usa a mesma conta, sem caso de luta próprio: na luta de teste toda
  ficha tem 1 casa e quem troca já não pode estar colado em inimigo, então a chegada da troca só muda com ficha maior.
  Cobertura `COBERTURA_DA_CHEGADA_DO_MOVER` (`troca`, `emAliado`), que o inventário mostra nas duas.
- **(linha 17) a condição que sangra (`fd9da4c9e`).** O selo não guarda quem o pôs, então `lutaContada` anota, a cada golpe,
  os selos que nasceram ou renovaram o prazo do lado de lá do agressor (`anotarQuemPos`), com a vaga e a chave do golpe; o
  Aplicar do sangramento (o lembrete, cujo `cartaoId` é o id do selo) soma o dano nessa vaga e nessa técnica. Achado no
  caminho: o selo nasce no passo da REAÇÃO de quem leva o golpe (o "cheio" ou a "metade"), não no `agir`. Caso (4): a soma
  do dano por técnica da Lyra é todo o dano que o Saco sofreu (900); vermelho antes: `expected [ true, true, 642 ] to deeply
  equal [ true, true, 900 ]`. Muda o `danoPorUso` (o "dano por técnica" e o "pesa mais" do Achar) e o `danoCausado` do
  Aplicar, que antes ia para o último agressor (às vezes do mesmo lado de quem sangrava, e aí não contava). Revê a decisão
  14 (e). Cobertura `COBERTURA_DO_DANO_DA_CONDICAO.naTecnicaQueAPos`.
- **(a) os prints, e a sobra (2) da B4 (`ce834a495`).** Jornada só de cliques `e2e/b10i-quanto-dura-1280.spec.ts` (1280 x 800,
  o Assistente aberto, o Marujo contra o Marinheiro): a frase da meta numa linha e a dica do 1º e do último turno dentro da
  área do gráfico. O print achou defeito: no último turno a dica ficava com uma palavra por linha (o `left` alto deixava
  quase nenhuma largura). Conserto em `balancear.css` (`.bl-hist__dica`: `width: max-content`, `max-width: min(260px,
  100%)`). Vista vermelha com a altura medida: `Expected: <= 30, Received: 136`; verde depois. Prints
  `docs/design/laboratorio-de-mecanicas/provas/B10i-01-meta-1280.png`, `B10i-02-dica-1o-turno-1280.png` e
  `B10i-03-dica-ultimo-turno-1280.png` (Edge, Vite sem HMR na 1471, derrubado e `.vite-1471` apagada). A frase da meta:
  "70 % das lutas." juntos numa linha (a sobra (3) da B4 não volta). O `balancear.css` tinha 5 linhas de outra sessão sem
  commit (o `.bl-como`): só o trecho da dica foi commitado.
- Guarda `lutaAutomatica.igual.test.ts`: verde, arquivo não tocado, nenhum hash mudado nem acrescentado. Rodado junto:
  cobertura, inventário (3), opções (2), `lutaAutomatica` e contadores, `roboDoMapa` (2) e os 4 casos: "Test Files 12
  passed (12), Tests 56 passed (56)".
- tsc depois do último conserto (05/12, RAM >= 7 GB, nenhum outro tsc): `-p lobby/nuvem/tsconfig.json` exit 0 e
  `-p tsconfig.e2e.json` exit 0, os dois sem saída; o do client exit 2 com 9 erros, todos em arquivos sem rastreio de outra
  sessão no Achar os números (`achar.antes.tmp.test.ts`, `achar.antigo.tmp.ts`, `achar.depurar.test.ts`,
  `achar.extremos.test.ts`: `process` sem os tipos do Node e um campo `botao`), nenhum em arquivo da B10i.
- Diagramas: não editados (funções novas em arquivos que já existiam, uma opção e duas tabelas na cobertura; a estrutura
  das áreas não mudou).

#### B10d-Worker-duelo: FEITA (03/12; não publicada, sem deploy; `71b3c9618`)

O `node fumaca.mjs duelo` vermelho da F2 (laboratório, §6 L11, "FEITA na F2" (4)). Só o roteiro da fumaça mudou
(`lobby/nuvem/fumaca.mjs`); o motor e o Worker não.

- **Qual regra recusava:** o Worker já mandava o texto da regra no `duelo.recusado` (`texto`); a fumaça só imprimia o
  `motivo`. Agora imprime os dois. Vermelho, antes do conserto: "FALHOU  agir recusado: regra (A arma não está
  equipada)". Não era o alcance: a arma sem alcance no item não entra na conta das casas.
- **O commit culpado:** `f0924b71c` (E6a dos itens, 26/11): o Atacar lista só as armas EQUIPADAS da mochila (`armasDe`), e
  as fichas da fumaça ainda traziam a arma só como cartão da aba Armas. É a mudança de propósito dos itens, não regressão.
  Conserto no roteiro: `lutadoraDoDuelo` monta a ficha como o app a publica depois da conversão (o cartão com
  `naMochila`, a vaga equipada com o ataque na `regra`, como `blocosDaArma` converte: o dano do cartão, a Força somada, a
  ação vazia, 12 alvos, sem alcance), e o Atacar pede `mochila:<vaga>` (`armaEquipadaDe`), no duelo e na luta.
- **Rodado (`wrangler dev --local`, porta 8797; a 8787 é de outro projeto do dono e não foi tocada):** `duelo` exit 0
  ("DUELO OK", 1º golpe 80 = Bastão 20 + Força 60, a Nami vence na rodada 2); W1 exit 0 (30 ok); `encanto` exit 0;
  `bordas` exit 0 (12 ok); `luta` exit 0 (27 ok, "LUTA OK"; o j12 sai da ordem 180 s depois da queda, o robô assume o
  Judge). A 1ª rodada da `luta` deu 2 vermelhos nas ausências de 3 min ("não saiu", "não assumiu"): o `wrangler dev`
  recarregou no meio da espera ("Reloading local server", outra trilha editando o client que o Worker empacota). Com o
  bundle congelado (`wrangler deploy src/dev.ts --dry-run --outdir`, depois `wrangler dev <pasta>/dev.js -c wrangler.toml
  --no-bundle`), nenhuma recarga e tudo verde. O jeito está no cabeçalho da `fumaca.mjs`. `tsc -p lobby/nuvem/tsconfig.json`:
  exit 0, saída vazia.
- **Ficou, com dono (não conferido aqui):** uma campanha publicada antes de 26/11 e não publicada de novo guarda na
  nuvem fichas com a arma só no cartão; no duelo do site, o Atacar delas volta "A arma não está equipada" até o mestre
  abrir o app (a conversão `stores/conversaoDosItens.ts` e `net/nuvem/migracaoDaMochila.ts`) e publicar. Conferir se a
  publicação manda as fichas já convertidas e, se não mandar, decidir o que fazer: trilha Itens, `programador-frontend`.
  **FEITO na W1 (abaixo):** a publicação de antes NÃO mandava as fichas convertidas; o Worker passou a converter na
  leitura.

#### W1-fumaças-do-Worker: FEITA (03/12; bloco 13, trilha Balanceador; não publicada, sem deploy; `40d09061f`, `1159f69c9`)

O item 4 do que segura a 0.6.23 (auditor do bloco 12: "as fumaças do Worker rodadas de novo antes do deploy"), a
pendência acima da B10d e a metade do Worker da L6h (e) do laboratório.

- **As fumaças, `wrangler dev --local` na porta 8797** (a 8787 é do `mtg-server.exe` de outro projeto do dono, não foi
  tocada), com o bundle congelado do cabeçalho da `fumaca.mjs` (`wrangler deploy src/dev.ts --dry-run --outdir`, depois
  `wrangler dev <pasta>/dev.js -c wrangler.toml --no-bundle`): nenhuma recarga no meio (0 "Reloading"). **Antes do
  conserto** (o Worker do HEAD `e3a83843a`): W1 exit 0 ("TUDO OK", 30 ok), `encanto` exit 0, `bordas` exit 0 ("BORDAS
  OK", 12 ok), `duelo` exit 0 ("DUELO OK", 17 ok), `luta` exit 0 ("LUTA OK", 27 ok). **Depois** (o Worker com a
  `fichaDaLuta`): W1 exit 0 (30 ok), `encanto` exit 0 (o Zoro com o Encantado, vitória da Nami no seq 1), `bordas` exit
  0 (12 ok), `duelo` exit 0 ("DUELO OK", 18 ok: 1º golpe 80 = Bastão 20 + Força 60, a Nami vence na rodada 2, e o caso
  novo da arma só no cartão), `erguer` exit 0 ("ERGUER OK", 5 ok, modo novo), `luta` exit 0 ("LUTA OK", 27 ok; o robô
  assume o Judge depois dos 3 min; maior frame enviado 777 bytes, maior `luta.estado` 11164 bytes).
- **A arma só no cartão (a pendência da B10d):** conferido que a publicação de antes de 26/11 não manda a ficha
  convertida: o app só leva a ficha convertida ao Lobby quando o mestre abre o mapa (`converterFichasDoMapa`, que chama
  `levarFichasAoLobby`). Conserto no Worker, na leitura: `lobby/nuvem/src/fichaDaLuta.ts` roda a mesma conversão do app
  (`converterFicha` de `lib/itens/conversao/ficha.ts`) com o Acervo vazio, sem gravar, nas três leituras da luta
  (`fichasDaConta` do duelo e da luta v4, `fichasDoTreino` e `baseDoJuiz`). A ficha já convertida volta a mesma. Teste
  `lib/treino/duelo.armaDoCartao.test.ts`, vermelho antes: "AssertionError: expected [] to deeply equal [ 'Espada' ]";
  verde depois (o Atacar do Zé tira 80 do Marinheiro). Na fumaça, o caso novo do `duelo` (`armaSoNoCartao`) no Worker de
  antes: "FALHOU  a ficha treino_a1 não tem arma equipada na mochila"; no novo, "ok … o Worker a equipa na leitura e o
  Atacar sai com o dano da ficha" (80, vida 150 -> 70).
- **O bundle continua sem Tauri, React e Pixi:** a 1ª versão puxava `lib/acervoDeItens.ts` (Tauri, o `toastStore` com
  React, o disco do mapa): 107 módulos a mais, 2974 KiB. A conversão importava dele o `itemParaDar` (que já mora em
  `lib/itemParaDar.ts`) e a constante `ITEM_SEM_NOME`, que passou para `lib/leituraDoItem.ts` (o `acervoDeItens.ts`
  reexporta; quem importa de lá não muda). Agora: 6 módulos a mais, todos puros (`mochila/municao`, `itemParaDar`,
  `itens/conversao/comum`, `acervo`, `ficha` e a `fichaDaLuta`), 2640 KiB (antes 2615), 0 `@tauri-apps`, 0 `react`.
- **O Erguer no duelo do site (L6h (e) do laboratório), modo novo `node fumaca.mjs erguer`** (fichas em
  `lobby/nuvem/fumaca-erguer.json`, das personas: Yume Encantadora e Morvath Erguedor da Nami contra o Recruta e o Brakka
  do Zoro; a Yume derruba o Recruta e o Morvath o ergue). Com o bando ligado: o Recruta com o Erguido, vida 10, entra na
  carta do bando do Morvath (`treino_tok_b1` nos `invocados`), o duelo segue. Com o bando desligado: o Erguido, vida 10,
  ninguém no bando, e o Recruta joga pela carta própria. Igual no Worker de antes e no novo.
- **Achado, com dono (Ficou da W1 (a)):** sem o bando, a vez própria do erguido no duelo do site é jogada pelo **Zoro**, o
  dono da ficha ("a Nami: naoEDaConta"): `podeJogar` do duelo (`lib/treino/duelo.ts:1015`) olha o lado de partida da
  vaga, não o de agora. Com o bando ligado não acontece (a carta do bando é do Morvath). Decisão do Claude (17, abaixo).
- `tsc --noEmit -p .` (client) e `-p lobby/nuvem/tsconfig.json`, depois do último conserto, com `NODE_OPTIONS=--max-old-space-size=8192`: os dois exit 0, saída vazia. `duelo.armaDoCartao.test.ts`: 1 passed.
- **Ficou da W1 (nada cortado; dono `programador-frontend`, trilha Balanceador, linha 20b da fila do laboratório):**
  **(a) FEITO na W1b (04/12, `db65d3db3`, abaixo); (b) FEITO na W1c-b (04/12, `8a4e7da71`); (c) e (d) seguem na linha 20d (W1c), "Ficou da W1b".**
  (a) no duelo do site, a vez própria do erguido (e do encantado) com carta própria vai para a conta do lado de AGORA
  (decisão 17): `podeJogar` em `lib/treino/duelo.ts` com o lado de agora (`ladoNaLutaDaVaga`/`noLadoDeAgora` de
  `lib/treino/fimDaLuta.ts`), também a reação dele; 1 teste de duelo vermelho antes (o molde é o
  `duelo.l6d.test.ts`) e a fumaça `erguer` passa a conferir a conta. Na luta v4 (`lib/treino/luta.ts:394`, por conta) o
  mesmo, se o erguido for de outra conta. (b) Uma guarda que barre a volta de import de Tauri na conversão: o
  `lib/nuvem/pureza.test.ts` não aceita `lib/itens/conversao/ficha.ts` como entrada porque ele segue também o
  `import type` relativo (o `ItemDoCatalogo` mora em `acervoDeItens.ts`); tentado e desfeito aqui (com o import de
  antes: "src/lib/acervoDeItens.ts: importa o pacote @tauri-apps/plugin-fs, fora de PACOTES_PERMITIDOS"; com o novo, o
  mesmo, pelo `import type`). Recorte para a trilha Itens: mover o tipo `ItemDoCatalogo` para um módulo puro (por
  exemplo `lib/itens/modelo.ts`) e depois pôr a conversão nas entradas da guarda. Até lá, a prova é a lista de módulos do
  bundle (`--dry-run`), como acima. (c) A fumaça só roda com o `wrangler dev`: o deploy segue para a próxima versão,
  quando o dono pedir.
  (d) (achado da L5j do laboratório, 03/12, `bd77fb8fb`; dois donos no mesmo commit) o motivo dos requisitos da técnica
  NA REAÇÃO no duelo do site: o host passa `requisitos: motivoDoPortao(portaoDaReacao(…))` a `motivoDaReacaoComTecnica`
  (`stores/batalha/golpe.ts`, `reagirComTecnicaNaCena`) e o duelo não tem a mesa (posições, aliados) para montar o
  portão, então a recusa por requisito sai sem texto. Recorte: a trilha LAB cria `motivoDoReagir(sceneKey, autor,
  pedido)` na store, como o `motivoDoAgir`, com o motivo de cada `return false` de `reagirComTecnicaNaCena`; esta trilha
  troca o espelho de `textoDaReacaoRecusada` (`lib/treino/duelo.ts`: selos e saída tirada, feito na L5j) pela leitura
  dele, e 1 caso de duelo com técnica de reação com requisito que falta, visto vermelho. Linha 20b (d) da fila.

#### W1b-conta-do-lado-de-agora: FEITA EM PARTE (04/12; bloco 14, trilha Balanceador; não publicada, sem deploy; `db65d3db3`, `714ad31cf`)

O "Ficou da W1", item a item. (a) feito; (b), (c) e (d) não são desta trilha sozinha e foram para a linha nova 20d (W1c)
da fila do laboratório, com o recorte abaixo.

- **(a) FEITO: a vez e a reação do encantado e do erguido com carta própria são da conta de quem os pôs** (decisão 17).
  Função nova `vagaQueComanda(vagas, turnos, vaga)` em `lib/treino/fimDaLuta.ts`: a vaga de quem encantou ou ergueu, no
  mesmo salto a salto do `ladoNaLutaDaVaga` (que agora lê dela; uma regra, um lugar), ou a própria vaga. No duelo do site
  (`aplicarJogada`, `lib/treino/duelo.ts`) o `podeJogar` compara o lado dessa vaga com o da conta; na luta v4
  (`aplicarJogadaNaLuta`, `lib/treino/luta.ts`) compara a conta dela (`contaQueComanda`), e o robô do Judge (`doRobo` do
  `jogarPeloRobo`) joga também o que uma ficha dele comanda, lido nos turnos de cada passo. Quem pôs e saiu da luta v4
  (`fora`) não leva a ficha junto: ela volta à conta de sempre (decisão 19). A reação passa pelo mesmo `podeJogar` (o
  caso `reagir` do `jogarNaLoja`). Cobertura: a linha `lutaPorQuemPos` de `COBERTURA_DOS_BLOQUEIOS` ganhou o W1b e o caso.
- **Teste** `lib/treino/duelo.w1b.test.ts` (a Yume da Ana encanta a Rosa da Bia; a Yume Encantadora da Bia segue de pé),
  4 casos, os 4 vistos vermelhos antes do conserto: duelo, vez da Rosa: "AssertionError: expected { Object (ok, duelo) }
  to deeply equal { ok: false, motivo: 'naoEDaConta' }" (:129:58); duelo, a reação da Rosa à Lâmina da Bia: a mesma
  falha (:142:61); luta v4, vez da Rosa: "expected { Object (ok, luta) } to deeply equal { ok: false, motivo:
  'naoEDaConta' }" (:151:63); luta v4 com a conta da Ana no robô (o caso de robô): "AssertionError: expected
  'treino_tok_b1' not to be 'treino_tok_b1'" (:171:93, a vez parava na Rosa). Depois: 4 passed. Vizinhos (duelo, bordas,
  segurança, l6d, luta, fimDaLuta, arbitroDaLuta, marcaNoTreino, opcoesDoRobo, roboDoControle e o guarda
  `lutaAutomatica.igual`), com o W1b: 12 arquivos, 105 passed; nenhum hash do guarda mudou (a luta automática não passa pelo `podeJogar`).
- **A tela do site (achado nesta etapa, `714ad31cf`):** só a regra não bastava. A vista da Bia já dizia que a vez da Rosa
  encantada não é dela (`comandadaPeloMestre`), e a da Ana não tinha o token: ninguém via "sua vez", e o duelo parava ali
  pela tela. Agora `vistaDoDuelo.ts` (`vagasDoLado`) e `vistaDaLuta.ts` (`minhas`) acrescentam a vaga que uma ficha do
  lado ou da conta comanda (`vagaQueComanda`; o `contaQueComanda` foi para `fimDaLuta.ts`, e a jogada, o robô e a vista
  leem dali). O dono de sempre segue vendo a ficha como dele, sem a vez. 2 casos a mais em `duelo.w1b.test.ts` (vista do
  duelo e da luta v4), vistos vermelhos: "AssertionError: expected [ false, false ] to deeply equal [ true, false ]"
  (:183:148 e :190:86). Depois: 6 passed; `vistaDoDuelo.test`, `luta.test`, `fimDaLuta.test`, `l6d` e as telas do site
  (`lobby-site/telas/luta` e `treino`, 38 passed) verdes. Não houve jornada só de cliques no site (pede o Worker e o site
  juntos; está na 20d (e)).
- **Fumaça `erguer`** (`lobby/nuvem/fumaca.mjs`): sem o bando, o Zoro tenta passar a vez do Recruta erguido primeiro e
  depois a Nami, sobre o mesmo `seq`; confere "o Zoro recebe naoEDaConta, a Nami a passa". No Worker de antes, a W1
  imprimiu "a Nami: naoEDaConta" (o Zoro jogava), que é o vermelho deste conferir; não reconstruí o Worker de antes.
- **Rodado** (`wrangler dev --local`, porta 8797, bundle congelado do cabeçalho da `fumaca.mjs`; a 8787 é do outro
  projeto do dono e seguiu de pé, não foi tocada; 0 "Reloading"; 0 `@tauri-apps` no bundle, 2649,59 KiB): padrão exit 0
  ("TUDO OK"); `duelo` exit 0 ("DUELO OK", com a arma só no cartão: servidor 80, antes 150, depois 70); `erguer` exit 0
  ("ERGUER OK"; "sem o bando: a vez própria do Recruta erguido é jogada por a Nami (quem ergueu) (o Zoro: naoEDaConta)");
  `bordas` exit 0 ("BORDAS OK"); `encanto` exit 0 (o Zoro com o Encantado, vitória da Nami no seq 1); `luta` exit 0
  ("LUTA OK", 27 jogadas aceitas, maior frame 777 bytes, maior `luta.estado` 10838 bytes). Worker derrubado e o bundle
  apagado. **De novo com a vista (`714ad31cf`, bundle 2650,05 KiB, 0 `@tauri-apps`, 0 "Reloading"):** as seis exit 0
  ("TUDO OK", "DUELO OK", "ERGUER OK" com "o Zoro: naoEDaConta", "BORDAS OK", o `encanto` com a vitória da Nami no seq 1,
  "LUTA OK" com 24 jogadas aceitas e maior `luta.estado` 10768 bytes). A 8787 seguiu de pé.
- `tsc --noEmit -p .` (client) e `-p lobby/nuvem/tsconfig.json`, depois do último conserto, com
  `NODE_OPTIONS=--max-old-space-size=8192`: os dois exit 0, saída vazia.
- **Ficou da W1b (nada cortado; linha 20d (W1c) da fila do laboratório):** (b) **FEITO na W1c-b (04/12, trilha Itens,
  `8a4e7da71`; PLANO dos itens, "W1c-b")**: o `ItemDoCatalogo` (e o `TiroDaMunicao`) mora no módulo puro
  `lib/itens/modelo.ts`, o `acervoDeItens.ts` reexporta, e a conversão (`lib/itens/conversao/ficha.ts`) é entrada do
  `lib/nuvem/pureza.test.ts`, vista vermelha antes com o import de antes ("src/lib/acervoDeItens.ts: importa o pacote
  @tauri-apps/plugin-fs, fora de PACOTES_PERMITIDOS"); o arquivo inteiro "5 passed", o bundle do Worker incluído. (c) O deploy do Worker
  (`fichaDaLuta`, versão 14 e agora a conta de quem pôs) com a próxima versão, quando o dono pedir. (d) O motivo dos
  requisitos na reação do duelo: **a parte LAB FEITA na W1c-d (04/12, `2c8a61be4`; a linha `motivoDoReagir: MOTOR` de
  `COBERTURA_DAS_ACOES_DA_LOJA` entrou pelo commit `3266a9618` desta trilha, que levou a linha do disco junto).
  ESTA TRILHA JÁ PODE LER.** A assinatura, em `BatalhaState` (`stores/batalha/tipos.ts`) e na loja:
  `motivoDoReagir: (sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeReacao) => string | null`; no duelo,
  `loja.getState().motivoDoReagir(CENA_DO_DUELO, autor, refeito.pedido)`, como o `motivoDoAgir` do caso 'agir' do
  `jogarNaLoja`. Ela só lê e passa pela MESMA porta do host (`portaDaReacaoComTecnica`, que o `reagirComTecnicaNaCena`
  confere antes de gravar): o rebate de perto, a ficha sem personagem, `motivoDaReacaoComTecnica` com
  `requisitos: motivoDoPortao(portaoDaReacao(…))` (o portão "na reação", com a mesa da loja: posições e aliados), o
  "Não pode reagir", o "Não pode usar técnica" e, fora do 'rolar', a saída tirada ("Não pode desviar agora",
  `motivoDaSaidaTiradaNaReacao`). Antes disso: 'A batalha não está ligada nesta cena', o modificador fora do teto, a
  ficha fora da ordem na reação livre e 'Esse golpe já foi resolvido' (a frase do `TEXTO_DO_GOLPE_RESOLVIDO` do duelo).
  `null` = a regra deixa (a recusa que sobra é da mesa ao gravar: custo, gastos dos requisitos, item, dano), e também no
  d20, no Passar e no "sem dano" depois do golpe achado (o mesmo `null` do espelho de hoje). Teste
  `stores/batalhaFabrica.w1cMotivoDoReagir.test.ts` (o Passo de Valsa com o requisito de selo "Mirando"), visto
  vermelho com o `golpe.ts` do HEAD de antes: "TypeError: loja.getState(...).motivoDoReagir is not a function" nos 2
  casos; depois 2 passed. **(d), desta trilha, FEITO na W1c (04/12, `92f733d2b`, abaixo):** trocar o espelho de `textoDaReacaoRecusada` (`lib/treino/duelo.ts`)
  pela leitura dele, com 1 caso de duelo de técnica de reação com requisito que falta, visto vermelho.
  (e) Não visto: o erguido no mapa da aventura (print, L6h (e) do laboratório, trilha LAB) e a reação do erguido pela
  fumaça (só o teste a confere). E a jornada só de cliques no site (`lobby-site`, a `ArenaDaLuta`/`LutaNaArena`, com o
  Worker local): a Ana encanta a Rosa da Bia e, na vez da Rosa, o "Passar" e as técnicas aparecem na tela da Ana e não
  na da Bia; conferir também que frase a tela da Bia mostra nessa vez (a vista diz que a vez é "do mestre", e no site
  não há mestre). Dono: trilha Balanceador, `programador-frontend`, na 20d. **(e) FEITO na W1c (04/12, `ef50d8b02`, abaixo).**
- **W1c-o-balanceador-da-20d: FEITA (04/12; bloco 15, trilha Balanceador; não publicada, sem deploy; `92f733d2b` (d), `ef50d8b02` (e)).** Com ela a linha 20d
  (e a 20b, que apontava para ela) fica FEITA; o (c), o deploy do Worker (`fichaDaLuta`, versão 14, a conta de quem pôs e agora
  a vista sem o "mestre"), é do dono e sai com a próxima versão, quando ele pedir.
  - **(d)** `jogarNaLoja` (`lib/treino/duelo.ts`), caso `reagir`: a recusa da loja vira `motivoDoReagir(CENA_DO_DUELO, autor, pedido)`,
    como o `motivoDoAgir` do caso `agir`; o espelho `textoDaReacaoRecusada` e o `motivoDaSaidaTirada` saíram (e 9 imports).
    Caso novo em `duelo.bordas.test.ts` (a Valsa do Marinheiro que só vale Mirando), vermelho antes: "expected { ok: false,
    motivo: 'regra' } to deeply equal { ok: false, motivo: 'regra', …(1) }" (o texto faltava). Depois: duelo, bordas, w1b,
    segurança, l6d, o `w1cMotivoDoReagir` da loja e o guarda `lutaAutomatica.igual`: 7 arquivos, 84 passed, nenhum hash mudou.
  - **(e)** Jornada só de cliques `client/e2e/w1c-encantado-no-site.spec.ts`: o site de verdade (vite do site na 1471, sem HMR)
    e o Worker de verdade (bundle congelado de `src/dev.ts` no `wrangler dev --local` da 8797; a 8787 não foi tocada); a rede de
    cada navegador leva o `/api` ao Worker com o `?eu=` da conta (o papel do portão), o HTTP por `route.fetch` e o WebSocket por
    repasse. A Ana desafia a Bia com a Yume; a Bia aceita com a Rosa e a Lia; a Yume encanta a Rosa (tenta de novo se o d20 não
    pegar). Na vez da Rosa encantada: na tela da Ana, o Passar, o menu da Rosa com o Tiro Certeiro e o "O robô escolhe", que
    joga a vez; na da Bia, nada disso, a faixa sem "mestre" e a frase "Rosa está sob encanto: nesta vez quem joga é Ana."
    Vermelhos: (1) "O robô escolhe" não achado na tela da Ana; (2) a faixa da Bia "Vez de Rosa · o mestre comanda"; (3) as
    Habilidades da Rosa na Ana: "Nenhuma habilidade na ficha" (e a carta "Sem vida na ficha"); (4) com o `ladoDoToken` mutado
    de volta para `vaga.lado`: "o \"O robô escolhe\" da Ana não jogou a vez da Rosa". Verde: 3 passed seguidos (`--repeat-each=3`)
    e 1 passed de novo depois do último conserto. Prints `provas/W1c-01-vez-da-rosa-encantada-na-tela-da-ana-1280.png` e
    `provas/W1c-02-vez-da-rosa-encantada-na-tela-da-bia-1280.png`.
  - **Consertos do (e):** `vistaSemMestre` (`lib/treino/vistaDoDuelo.ts`, também na luta v4 por `vistaDaLuta.ts`) tira o
    `vezDoMestre` da vista do site; os 2 casos de vista de `duelo.w1b.test.ts` ganharam essa conferência, vermelhos antes:
    "expected [ true, false, true ] to deeply equal [ true, false, undefined ]". O site lê a vaga que comanda (`vagaQueComanda` e
    `contaQueComanda`, de `fimDaLuta.ts`, a regra do `podeJogar`; uma regra, um lugar): as cópias que o HUD lê (`ArenaDaLuta`,
    `meus`: as do lado e as que o lado joga agora), o andar (`podeAndar` no `TelaDuelo` e no `LutaNaArena`), o `oQueEsperaDeMim`
    (`quemJoga.ts`) e o lado do robô do site (`ladoDoToken` em `lobby-site/dados/roboDoDuelo.ts`, também no robô do treino).
    A frase da dona: `vezJogadaPeloOutro` (`quemJoga.ts`) no aviso do cabeçalho do duelo (`TelaDuelo`).
  - **Decisão do Claude 21 (o dono não responde; o recomendado):** (a) a frase da dona mora no aviso do cabeçalho do site e não
    na `FaixaDaOrdem` (arquivo da trilha LAB, que segue dizendo "o mestre comanda" na mesa da LAN, onde é verdade); o site tira o
    `vezDoMestre` da vista porque lá ninguém é mestre. (b) Erguido usa "luta pelo lado de <conta>"; encantado, "está sob encanto".
    (c) Regra 2: não há mecânica nova; o robô do site passou a ler a mesma regra que o duelo já conferia (`lutaPorQuemPos` de
    `COBERTURA_DOS_BLOQUEIOS`, sem linha nova), provado pela jornada com a mutação.
  - **Fumaças do Worker** (bundle 2727953 bytes, 0 `@tauri-apps`, 0 "Reloading" no log): padrão "TUDO OK"; `duelo` "DUELO OK";
    `erguer` "ERGUER OK" (o Zoro: naoEDaConta); `bordas` "BORDAS OK"; `encanto` com o Encantado no Zoro e a vitória da Nami no
    seq 1; `luta` "LUTA OK" (26 jogadas aceitas, maior frame 777 bytes, maior `luta.estado` 11277 bytes). Todas exit 0, 0 FALHOU.
  - `tsc --noEmit` com `NODE_OPTIONS=--max-old-space-size=8192`, depois do último conserto: `-p .` (client), `-p
    lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json`, os três exit 0 e saída vazia.
  - **Não verificado:** a luta v4 na tela (o `LutaNaArena` ganhou o mesmo `ehMinha`/`podeAndar` pela conta que comanda, sem
    jornada própria; a vista v4 está no caso de `duelo.w1b.test.ts`); a frase da dona na luta v4 (lá a linha de estado diz
    "Vez de Rosa (Lado B)", sem "mestre" e sem dizer quem joga); o app Tauri real; o site publicado (só com o deploy).
    **A luta v4 na tela e a frase da dona nela: FEITAS na E1 (bloco 16, abaixo).**
- **E1-a-frase-do-encantado-na-luta-v4: FEITA (04/12; bloco 16, trilha Balanceador; sem build, sem deploy; `3d60b91dd`;
  linha 20d da fila do laboratório; a P1 da trilha LAB confere).** A sobra da W1c que o auditor do bloco 15 achou sem linha
  na fila: na luta v4 do site (a "Luta com vários", `LutaNaArena`), na vez da ficha encantada ou erguida que a conta de quem
  a pôs joga, a tela da dona não dizia quem joga.
  - **O que mudou:** a frase mora num lugar só, `fraseDaVezJogadaPorOutro` (`lobby-site/telas/treino/quemJoga.ts`), lida
    pelo duelo (`vezJogadaPeloOutro`) e pela luta v4 (`vezDaLutaJogadaPorOutraConta`, pela conta: a vez é de uma ficha da
    conta e `contaQueComanda` diz outra). Na `LutaNaArena`, a frase vai ao aviso do cabeçalho, como no duelo (decisão 21
    (a)): "Rosa está sob encanto: nesta vez quem joga é Ana." A linha de estado passa a dizer o lado em que a ficha luta
    agora (`ladoNaLutaDaVaga`, como a carta da ordem já mostrava "Lado A"): "Vez de Rosa (Ana)", e não "Vez de Rosa
    (você)", que contradizia o aviso. Isso vale também para quem assiste e para o árbitro.
  - **O ramo do erguido da decisão 21 (b) não saía:** o Encantar e o Erguer põem o mesmo "Luta por quem pôs", e o
    `quemEncantou` não separa os dois, então o erguido também lia "está sob encanto". Agora quem separa é a marca do Erguer
    no selo (`SeloDaBatalha.erguido`, L6f): o erguido "luta pelo lado de <conta>".
  - **Testes vistos vermelhos:** 2 casos em `lib/treino/duelo.w1b.test.ts`. (1) Luta v4, a frase nas telas da Bia e da
    Ana: "TypeError: vezDaLutaJogadaPorOutraConta is not a function". (2) Duelo com a marca do Erguer, contra o
    `quemJoga.ts` do HEAD: "Expected: 'Rosa luta pelo lado de Ana: nesta vez quem joga é Ana.' Received: 'Rosa está sob
    encanto: nesta vez quem joga é Ana.'". Depois do conserto: o arquivo inteiro com 8 passed, e com `olharDaLuta`,
    `fioDaLuta` e o guarda `lutaAutomatica.igual`, 4 arquivos e 17 passed. O guarda não foi tocado e nenhum hash mudou.
  - **Jornada só de cliques:** `client/e2e/e1-encantado-na-luta-v4.spec.ts`, com o site no vite da 1471 (sem HMR) e o
    Worker de verdade no `wrangler dev src/dev.ts --local --port 8797` (a 8787 não foi tocada). A Ana cria a luta de todos
    contra todos com a Yume e chama a Bia; a Bia aceita com a Rosa e a Lia; a Ana começa; a Yume encanta a Rosa. Na vez
    da Rosa, a tela da Bia mostra a frase e nenhum menu nem Passar da Rosa; a tela da Ana mostra o menu da Rosa e o Passar.
    Vermelhos: (1) sem o aviso, "getByRole('status').filter({ hasText: 'Rosa está sob encanto' }) … element(s) not
    found"; (2) a linha de estado: "Expected substring: 'Vez de Rosa (Ana)' Received string: 'Vez de Rosa (você). Sem
    relógio: cada um joga quando puder.'". Verde: "1 passed (12.0s)", e "1 passed (16.7s)" depois do último conserto.
    Prints: `provas/E1-01-vez-da-rosa-encantada-na-luta-v4-tela-da-bia-1280.png` e `provas/E1-02-…-tela-da-ana-1280.png`.
  - **Regra 2:** não há mecânica nova, só a tela lendo a regra que a jogada, o robô e a vista já leem (`contaQueComanda`,
    `lutaPorQuemPos` de `COBERTURA_DOS_BLOQUEIOS`). Por isso não entrou linha nova na cobertura.
  - **Decisão do Claude 22 (o dono não responde; ficou o recomendado):** na luta v4, a frase vai ao aviso do cabeçalho,
    como no duelo, e a linha de estado só corrige o lado. Assim a frase não aparece duas vezes. O erguido é reconhecido
    pela marca do selo, e não pelo nome da condição, porque a condição pode ter qualquer nome.
  - **tsc, depois do último conserto** (com `NODE_OPTIONS=--max-old-space-size=8192`): `-p .` (client), `-p
    lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json`, os três com exit 0 e saída vazia. Antes, o do client deu 1 erro do
    B10h (e), que tinha ficado sem tsc: "roboDoPreparo.b10h.test.ts(30,33): error TS2322: Type 'AcumuladorDaFicha' is not
    assignable to type 'Readonly<Record<string, unknown>>'". Consertado como nos outros casos (`acumulador: { ...acumulador
    }`), e o caso seguiu verde, com 1 passed. Com isso, a pendência "tsc não rodado" da B10h está fechada.
  - **Não verificado:** o app Tauri real; o site publicado (só com o deploy, que é do dono); o erguido na tela do site
    (só o teste confere, porque o erguido marcado age na carta do bando de quem o ergueu e não tem vez própria).
- **Ficou da L7h (b) (linha 14e da fila do laboratório; escrito na W1c-d, 04/12; dono trilha Balanceador,
  `programador-frontend`; a L7 só fecha com isto):** a parte LAB da L7h está feita (`2fe1889e7`: o host lê os objetos
  Metálicos do mapa em `casasDeMetal`; a linha `casasDeMetal` de `COBERTURA_DA_MESA`, a grade de ferro do treino em
  `comMapa.metal` e `LutaGravada.metal`). Falta o robô do J (Passo de Tração) escolher a casa colada no metal. Recorte:
  (1) `lib/treino/robo.ts`: em `MapaDaVista`, `readonly casasDeMetal?: readonly Casa[]`; `saltoDaTecnica` devolve também
  `metal: mover.metal === true`; em `saltoDaVez`, com `salto.metal` e `casasDeMetal` não vazia, depois da casa de antes, uma
  2ª candidata: livre, a até `teto`, de onde `alcancaDe` o melhor golpe, a até 1 de uma casa de metal
  (`distanciaEntreFichas(aqui, pegadaDaCasa(metal)) <= 1`), mais perto do alvo e, no empate, de quem usa; devolver
  `[antes, colada]` sem repetir. (2) `lib/treino/lutaAutomatica.ts`, no `mapaDaVista`: `get casasDeMetal() { return
  mesa.casasDeMetal?.(CENA_DO_TREINO, '') ?? [] }`. (3) O caso (24) de `lib/treino/roboDoMapa.test.ts` já está no disco, sem
  commit, visto vermelho na L7h ("AssertionError: expected null to deeply equal { col: 5, row: 4 }"); commitar junto com
  robo.ts e lutaAutomatica.ts depois de `roboDoMapa` e `lutaAutomatica.igual` verdes (os hashes antigos sem mudança; hash
  novo só se acrescenta, com o porquê). **FEITO na F6 (04/12, Fechamento do bloco 15, `9f62973e0`), pelo recorte acima:**
  `casaDoSalto` (a busca da casa, uma só para as duas candidatas) e a 2ª candidata colada no objeto Metálico; o caso
  (24) passou e `roboDoMapa` + `lutaAutomatica.igual` deram "31 passed", nenhum hash mudou nem foi acrescentado. O
  comentário do caso (22) ("`temSalto` lê só as técnicas", sobra da B10g-1) foi trocado no mesmo commit.

#### B10-robô do mapa e casos: FEITA (01/12; não publicada; `2798a6186`, `b2c35dfb5`, `c442a65bf`, `074a7d8f4`)

Feito só a parte do robô e da tela. A publicação continua para quando o dono pedir (ver "Fica para a publicação").

- **L7c (k), na Esperta com o mapa** (`terrenos` em `lib/treino/robo.ts` e as contas puras no módulo novo
  `lib/treino/roboDoTerreno.ts`). A técnica sem dano que só troca de lugar, só puxa o aliado ou só ergue a Muralha
  (`jeitoDoTerreno`) ganha o papel `terreno`. A Simples continua a tratá-la como antes. (1) **Troca** (`quemTrocar`): com o
  aliado abaixo da metade colado num inimigo, ao alcance, com menos vida que quem usa, e quem usa não colado em inimigo.
  (2) **Resgate** (`quemResgatar`): com o aliado caído (só com a opção `reviver`) ou abaixo da metade, colado num inimigo,
  ao alcance, e quem usa longe de inimigos. Puxa primeiro o mais ferido. (3) **Muralha** (`muralhaDaVez` e `ladoDaMuralha`):
  no inimigo de alcance curto (o golpe mais longe dele cola, `alcanceMaiorDaFicha`) mais perto, a 2 casas ou mais. A direção
  é a que tem mais casas num caminho mais curto entre os dois, com todas as casas livres. Uma Muralha de pé de quem usa
  basta. As três vêm antes do outro preparo e só quando a vez pode trocar o golpe por preparo (sem abate). As linhas
  `mover.troca`, `mover.emAliado` e `muralha.ergue` viram SABE (`pelaOpcao('estrategia')`). O motivo do "nunca usada" de
  cada uma fica em `PORQUE_DO_TERRENO`. Casos: `roboDoMapa.test.ts` (14), (15) e (16).
- **L8a (c)** (`alvoPelosSaltos` e `rendeDoGolpe`): na Esperta com o mapa, o valor de cada inimigo é o do melhor golpe
  nele mais o que os saltos rendem dali (`rendeDosSaltos`, que usa `alvosDosSaltos` só para leitura, com a fração do
  anterior arredondada para baixo, como o motor). O que vale mais que o sugerido vira o alvo, com esse golpe na frente. No
  empate fica o sugerido. Só roda quando a ficha tem técnica que salta (`temSalto`). O abate continua contando só o dano no
  alvo. Caso: `roboDoMapa.test.ts` (17).
- **L8b (a)** (`armadilhaDaVez`): na Esperta com o mapa, quando nenhum golpe alcança daqui, a armadilha "em volta de uma
  casa" cai na 1ª casa do caminho do inimigo mais perto até quem usa (`caminhoDoAndar`) que a área alcança. Isso substitui
  o andar. Com inimigo no alcance, ela continua caindo nele como golpe, porque dispara na hora com o mesmo dano. Uma
  armadilha de pé de quem usa basta. A linha `armadilha.poe` vira SABE. Caso: `roboDoMapa.test.ts` (18).
- **Imbuir** (linha 10 do RESUMO): o caso de robô está em `roboDosItens.test.ts`. A luta gravada leva o selo `ligada` do
  Imbuir Elementos. Com a opção, o Corte leva a resposta do elemento; desligada, vai sem ela. **Arma montada** (linha 11c):
  continua sem caso, porque a opção não alcança a luta. Ver "Fica para a publicação" (3).
- **Tela "O que ficou de fora"** (`coberturasDaTecnica` em `lib/treino/inventarioDaLuta.ts`). Casa agora também: o jeito do
  Mover (`COBERTURA_DO_MOVER`), a Muralha, a armadilha, os saltos, o dissipar puro (`ladoDoEfeito.dissipaSemDano` no lugar
  do "só tirar condições") e a condição criada na técnica (as peças em `COBERTURA_DA_CONDICAO`, os itens do bloqueio e as
  saídas). A mesa do teste entra uma vez por balanço (`DA_MESA_QUE_PESA`: a luz e a escuridão, com onde = "a mesa da luta
  de teste"). A linha `efeitos.tirarSelos` passou a `pelaOpcao('estrategia')`, porque a Esperta usa a que só tira
  condições nos dois lados (L9 e B9b). Caso: `inventarioDaLuta.b10.test.ts` (1).
- **Sobra (3) da B4:** o número e o "% das lutas." da frase da meta quebram juntos (`.bl-meta__junto`,
  `BalanceadorDaLuta.tsx` e `balancear.css`). Decisão: incomodava, porque uma unidade sozinha numa linha lê como frase
  quebrada.
- **Vermelhos vistos antes do conserto** (o robô de antes, `git show HEAD:…/robo.ts`, depois o arquivo de volta):
  (14) `AssertionError: expected undefined to deeply equal [ 'treino_tok_a2' ]`; (15) idem; (16)
  `AssertionError: expected null to match object { alvos: [], direcao: 'leste' }`; (17)
  `AssertionError: expected [ 'treino_tok_b2', 'treino_tok_b3' ] to include 'treino_tok_b1'`; (18)
  `AssertionError: expected [ undefined, false, undefined ] to deeply equal [ 3, true, false ]`. Imbuir (mutação: o robô
  sem a resposta do Imbuir) `AssertionError: expected [ false, +0 ] to deeply equal [ true, +0 ]`. Inventário (1), com a
  linha `efeitos.tirarSelos` de antes: `AssertionError: expected [ false, 'pula', true, true ] to deeply equal [ false,
  'robo', true, true ]`.

##### Hashes da B10-robô

- `2798a6186`: o robô (`roboDoTerreno.ts`, `robo.ts`), as 5 linhas do registro e os casos (14) a (18) e o do Imbuir.
- `b2c35dfb5`: a tela "O que ficou de fora" (`inventarioDaLuta.ts`) e o caso `inventarioDaLuta.b10.test.ts` (1).
- `c442a65bf`: a frase da meta (sobra (3) da B4).
- `074a7d8f4`: a nota no diagrama `arena-multijogador` e a linha do INDEX.
- Conferido depois do último conserto: `npx tsc --noEmit -p .` (client) e `-p ../lobby/nuvem/tsconfig.json`, os dois com
  saída vazia e exit 0; vitest focado (`--maxWorkers=2`): roboDoMapa, roboDosItens, inventarioDaLuta, inventarioDaLuta.b10,
  coberturaDoRobo, roboEsperto* e lutaAutomatica.igual, todos verdes. Os hashes do `lutaAutomatica.igual` não mudaram.

##### Fica para a publicação (só quando o dono pedir; dono `verificador-realidade`, depois `automacao-devops`)

1. O `verificador-realidade` lê, item a item, cada linha PULA e IGNORA do registro contra o literal do dono e o §2. Depois
   o app e o Worker são publicados juntos (`scripts/publicar-versao.cjs`). O Worker leva `roboDoTerreno.ts` porque o
   `robo.ts` o importa; o arquivo é puro.
2. A frase da Esperta no menu (`opcoesDoRobo.ts`) ainda não fala de troca, Resgate, Muralha, saltos nem armadilha. Fica com
   o `programador-frontend` na publicação. Hoje o texto continua certo, só não está completo.
3. **Arma montada (dono decide; recomendação do Claude: manter a opção e escrever na frase dela que hoje não muda nada).**
   Desde a E6a nenhuma arma da batalha é montada (`armasDaVaga` em `lib/batalha/leituraDaFicha.ts` não leva `mecanica`).
   Por isso a chave "Arma montada" do menu não muda luta nenhuma e não há caso de robô possível sem mexer na leitura da
   mochila, que é da trilha LAB. Recorte para a trilha LAB, se o dono quiser a arma montada de volta: `armasDaVaga` levar a
   `mecanica` do item do Acervo. Depois disso, um caso em `roboDosItens.test.ts`. **FEITA no bloco 17 (04/12,
   `bca2767d6`), pelo recomendado (decisão 38 (b) do laboratório): a opção ficou e a frase diz "hoje não muda a luta: desde
   a E6a nenhuma arma da batalha é montada (quando houver, ataca pelo dano das peças dela)", com a asserção num teste do
   menu vista vermelha. Trazer a arma montada de volta continua sendo escolha do dono, e não há pedido dele para isso.**

##### Ficou da B10-robô (dono `programador-frontend`, B10 ou etapa nova) — TUDO FEITO: (d) na B10e e na B10f; (a), (b), (c) e (e) na B10i (bloco 17)

- (a) Print da sobra (2) da B4 (a dica do "Quanto dura" a 1280 com o Assistente, no 1º e no último turno) e print da frase
  da meta depois do `.bl-meta__junto`: não tirados nesta etapa, por falta de passos (o teto de 200 do agente). A frase da
  meta mudou só no CSS e não foi vista no navegador. **FEITO na B10i (`ce834a495`): os prints, e a dica do último turno consertada.**
- (b) Contra o robô, a armadilha à vista funciona como parede: o inimigo robô não para nem passa no que vê
  (`casasDasArmadilhasQueEvita`). Só a escondida dispara nele. Para gente na mesa, ela é armadilha de verdade. **FEITO na
  B10i (`fd9da4c9e`): a opção `pisaNaArmadilha`.**
- (c) A Muralha de forma "num ponto" (sem direção) não sai: `ladoDaMuralha` só olha as formas com direção. **FEITO na B10i
  (`fd9da4c9e`): `pontoDaMuralha`.**
- (d) O valor dos saltos usa o dano cru de cada salto, não o "toma 0" da Esperta (`danoEsperado`) no alvo do salto. O
  empate de distância no salto segue a ordem do robô (do mais ferido ao menos), não a ordem das cartas do motor.
- (e) A troca e o Resgate não medem para onde o aliado vai parar. O Resgate leva o aliado para perto de quem usa, que está
  longe de inimigos, mas a casa exata de chegada não é conferida. **FEITO na B10i (`fd9da4c9e`): `chegadaDoPuxao`.**

### Resumo dos cruzamentos com a leva das condições

| Arquivo | Leva das condições | Aqui |
|---|---|---|
| `stores/batalha/selos.ts`, `stores/batalha/nucleo.ts` | E3 (selos, condições criadas) | B1 (otimizar), B4 (`condicoesCriadas` na mesa do treino) |
| `lib/batalha/mecanica/{modelo,pecas}.ts` | E2 (v7, opções das peças) | B3 (só leitura de tipos para o registro) |
| `lib/condicoes/modelo.ts` | E1 (modelo aditivo) | B3 (só leitura de tipos e listas) |
| `lib/batalha/{condicoes,marca}.ts` | E3 | B3 (lê `SELOS_COM_REGRA`), B9 (lê o que o alvo anula) |
| `lib/batalha/aoAcertarDoItem.ts` | E3 | B5 (só leitura) |
| `components/batalha/editor/pecas/*` | E5 | B3 (1 linha no cabeçalho de `registro.ts`) |
| `lib/treino/duelo.ts` (Worker) | o teste (2) da E3 confere o duelo | B3 e B6 (o site com `OPCOES_DE_HOJE`) |

---

## 7. A Arena do site e o Worker

- O robô é o mesmo na Arena do app, no treino do site e no Worker (`lib/treino/duelo.ts` e `luta.ts`
  embutidos em `lobby/nuvem`). **Fica igual:** todo comportamento novo está atrás de `OpcoesDoRobo`, e o site
  e a Arena passam `OPCOES_DE_HOJE` de forma explícita (B3). O duelo online não muda de resultado.
- **Muda para todos:** a otimização da B1 (as mesmas lutas, mais rápidas, também no Worker). O conserto da
  marca mora só em `lutaAutomatica` (o site já respondia a marca).
- **O pacote do Worker cresce** com os arquivos novos do robô (todos puros): `pureza.test.ts` e o tsc de
  `lobby/nuvem` em cada etapa que mexe no robô. `VERSAO_DO_MOTOR_DA_LUTA` não sobe (o estado do duelo não
  muda).
- Fora deste plano e já na FILA (item 2 do HANDOFF): o NPC do treino do site luta de mão nua
  (`lib/nuvem/projecao.ts:70` tira a mochila). Enquanto isso não for consertado, consumível e arma no site
  não existem, com ou sem opção.

---

## 8. Riscos

1. **Mudar o resultado do site sem querer.** Detecta: o teste (3) da B3 (registro igual com `OPCOES_DE_HOJE`)
   e o (3) da B6.
2. **A otimização mudar a regra.** Detecta: o hash do registro em 20 sementes (B1). Se mudar, a otimização
   volta.
3. **O mapa deixar tudo lento de novo.** Detecta: o portão de 1,4x da B7. Se passar, o mapa sai como opção
   desligada por padrão até otimizar mais (o dono vê no menu).
4. **A Esperta deixar o NPC forte demais**, e o "Achar os números" passar a enfraquecer inimigos que na mesa
   real o mestre joga pior. Mitiga: o seletor Simples ou Esperta e a frase "Estratégia: Esperta" no resultado.
5. **Registro com motivo genérico** ("não sabe") para fugir do vermelho. Detecta: o verificador da B10 lê
   cada motivo; o teste rejeita motivo com menos de 12 caracteres.
6. **Peça da v7 que a leva cria e este plano não viu.** O tsc da B3 obriga a linha: é o próprio mecanismo.
7. **RAM da máquina** (o dono joga Minecraft): os K workers da B2 caem para 1 com pouca memória; 1 tsc por
   vez; nenhuma etapa em paralelo com outra frente que rode tsc.
8. **Luta gravada de antes** (pausada antes da B7): a versão 1 continua lida, sem mapa.

---

## 9. Decisões do Claude (o dono não responde perguntas; todas desfazíveis)

1. **Registro único com `Record` exaustivo + `satisfies`** em `lib/treino/coberturaDoRobo.ts`, com o tsc
   como portão principal (roda em toda publicação) e um teste para as listas de execução. Rejeitados: só um
   teste (não roda se ninguém mandar) e uma lista em documento (ninguém atualiza).
2. **Padrão = tudo ligado e Estratégia Esperta** na tela; o menu mostra só o que já foi construído.
3. **O site e a Arena ficam com o robô de hoje** (`OPCOES_DE_HOJE`); só a otimização e o conserto da marca
   (que só existe na luta automática) mudam algo fora da tela.
4. **Otimizar antes de ligar o mapa**: meta de 5 s por 100 lutas 6x6 em 1 thread, e lutas em paralelo
   depois (até 4 workers, 1 com pouca RAM).
5. **Mapa = a grade 12x8 da Arena, sem paredes**, com as casas de nascer de hoje; o limite de passo é o da
   ficha, 6 casas quando a ficha não diz.
6. Fica pulado de propósito, com motivo na tela: À mão, dano ilegível, custo em HP que derruba, Surpresa,
   Ponto Saga, Evoluir, contador manual, pedir ajuda ao aliado, pôr selo à mão, variante dos chips, luz e
   escuridão, regras do campo.
7. Companion e invocado **somam na linha do dono** no balanço.
8. As condições criadas pelo mestre entram na luta pelo catálogo que a página manda ao worker (B4).
9. Forma do mestre: os números de partida; sem eles, pula com motivo.
10. Cada etapa tem 1 a 3 testes; a B1 é linha de otimização, com os testes dela.
11. A aba das 100 lutas do treino (`cemLutas`) e o treino do site seguem com `OPCOES_DE_HOJE`: o pedido foi
    sobre o Comparar e balancear.
12. B8 (01/12): os companions entram com a escolha de sempre da ficha (a da Arena), só no balanceador; somam na
    linha do dono o dano e a cura, não o dano sofrido nem a queda; o companion reage com o d20.
13. B9a (01/12): na Esperta, empate de abates = cai primeiro quem bate mais (`golpeMaisForteDaFicha`), depois o mais
    ferido; o "Anula o dano" da passiva com teste conta com o d20 10; o abate conta o Escudo; o preparo que custa o golpe
    (forma, Buff, Debuff, cura) vale em qualquer rodada sem abate e nunca com abate; a estratégia é um seletor (não entra em
    "Desligado por você"), dita numa linha própria do cartão; "Ligar tudo" não mexe na estratégia; o teste (2) usa Cortante
    no lugar de Fogo porque o motor não dá o tipo Fogo pela Queimadura (B9b (h)); o caso LAD do `roboDoControle` joga com a
    Simples.
14. B9b sobras (01/12): tudo só na Esperta (a Simples, o site e a Arena iguais). (a) O dissipar puro vai no inimigo de
    quem ele tira mais condições positivas (empate: o que mais bate), nunca em quem perderia uma negativa, só sem a cura
    junto, pela chave do apoio; (b) a reação que rola o d20 dela sai quando o dano esperado (média dos 20 lados, o 1 crítico)
    é menor que o do d20 puro da vaga com a melhor saída (contar a "metade" do d20 puro, não só a esquiva); (c) a reação de
    SP fica guardada só quando o golpe que chega não derruba quem reage e há abate na próxima vez com golpe de SP (o SP livre
    = SP de agora menos o custo desse golpe); (d) o motivo do "nunca usada" sai do papel da técnica: golpe mais fraco que o
    de mais dano da ficha (o pulado não conta), cura (a regra dos 60%), reação (a regra dos 25%), dissipar (nada a tirar); o
    golpe mais forte e o Buff/Debuff ficam com o "nunca usada em N lutas" (o motivo deles depende da luta); (e) o dano por
    técnica é o HP + Escudo do outro lado no passo do golpe e na reação logo depois (a chave do agressor); a condição que
    sangra depois não conta; (f) o P4 itens 2 e 3 ficam escritos com o porquê, sem opção nova (ver "B9b sobras: FEITA").
15. B10-robô (01/12): tudo só na Esperta com o mapa (a Simples, o site e a Arena iguais). (a) "Ferido" = abaixo da metade
    da vida, o mesmo corte da troca e do Resgate; (b) a troca exige quem usa longe de inimigos e com mais vida que o aliado;
    o Resgate exige quem usa longe de inimigos (puxar para perto dele não salvaria ninguém); (c) "alcance curto" = o golpe
    mais longe do inimigo cola (1 casa); a Muralha sai na direção com mais casas num caminho mais curto entre os dois, e não
    sai de novo enquanto a de quem usa está de pé; (d) os saltos entram só na escolha do alvo (o abate continua com o dano no
    alvo); (e) a armadilha vai no caminho do inimigo mais perto só quando nenhum golpe alcança daqui; com inimigo no alcance,
    cai nele (dispara na hora, o mesmo dano); (f) a linha `efeitos.tirarSelos` vira `pelaOpcao('estrategia')`; (g) a mesa
    entra no "O que ficou de fora" só pela luz e pela escuridão (o resto que pula na mesa é do mestre ou da aventura); (h) a
    frase da meta quebra com o número e a unidade juntos.
16. B10e (03/12): tudo só na Esperta, menos o que já valia nas duas. (a) Só "gasta SP" e "gasta reação" ganham preparo (as
    subidas de golpe já sobem batendo, as do inimigo não dependem de quem usa); o "ao usar a técnica X" vem antes, para a
    ficha que tinha os dois seguir igual; o golpe vai na frente, a técnica de apoio não. (b) "Quem o inimigo mira" = o
    provocador do inimigo provocado; sem provocação, o mais ferido (a mesma ordem de sempre); o empate de vida fica na
    ordem das vagas, para não mudar as lutas que o guarda já fixou. (c) O valor dos saltos no 1º alvo usa o mesmo peso do
    pedido dos saltos (o que falta para cair é o teto). (g) O Escudo lido com o limite do máximo ficou como está nesta
    etapa: consertar muda um hash antigo, e a regra do dono diz que hash antigo não muda sem o porquê e o commit culpado;
    o caso novo do guarda anda pelos caminhos sem a Barreira.
17. W1 (03/12): (a) A ficha da nuvem com a arma só no cartão é convertida pelo Worker na LEITURA, sem gravar, com o Acervo
    vazio (o Acervo não vai à nuvem): o cartão vira o próprio item, como o app faz sem Acervo. Quando o mestre abrir o
    mapa, a conversão do app (com o Acervo dele) leva a ficha de verdade ao Lobby e a do Worker deixa de ter o que mudar.
    Gravar no Worker foi descartado: mudaria a ficha do mestre sem o app. (b) `ITEM_SEM_NOME` mora em
    `lib/leituraDoItem.ts` (puro) e o `acervoDeItens.ts` reexporta: uma constante, um lugar, e o Worker sem Tauri. (c) No
    duelo do site, a vez própria do erguido ou do encantado deve ser da conta do lado de AGORA (quem ergueu ou encantou),
    como a carta do bando já é; hoje é da conta do dono da ficha. Fica para a W1 (a), com teste vermelho antes.
18. B10f (03/12): (a) O Escudo acima do máximo é regra do motor ("a Barreira é uma camada a mais", `curaDoRecurso.ts`; o
    dano gasta o número inteiro): o motor fica como está e o robô passa a ler como ele (`escudoComoOMotor`), no "sem
    Escudo" da Barreira e no que falta para cair do abate. Muda o hash antigo `caminhosDaEsperta3x3`, com o antigo gravado
    ao lado e o porquê (a regra do guarda). **Revista na R1 do bloco 15 (04/12, `e6421caf8`), decisão do Claude:** a regra
    do dono é "hash antigo nunca muda", sem exceção com porquê; o auditor do bloco 14 apontou a troca. A leitura nova foi
    para trás da opção `escudoAcimaDoMaximo` ("Escudo acima do máximo" no "O que considerar"; `escudoDeAgora` em
    `roboEsperto.ts`), LIGADA em todas as opções de fábrica (`OPCOES_DE_HOJE` e as que a herdam: o robô já lia assim desde a
    B10f, e só a Esperta a usa, então o site, o duelo e a luta v4, na Simples, não mudam). Escolhi o "O que considerar", e
    não um ajuste escondido da Esperta, pela regra "tudo personalizável" e porque o fio do Worker já lê a chave ausente como
    o padrão (`opcoesDoFio`). O 3x3 da B10c roda com ela DESLIGADA e o hash antigo `71c2f16c…ab353790` voltou ao
    `GRAVADO_DA_B10C`; o comportamento novo ganhou o hash ACRESCENTADO `GRAVADO_DA_R1.caminhosDaEsperta3x3EscudoAcimaDoMaximo`
    = `5021d0f1…0eefccd9`, com o porquê. O `CAMINHOS_3X3_ANTES_DA_B10F` saiu (o antigo está de volta no lugar dele). (b) Na tabela à mão, a Esperta escolhe a resposta pela `soma` (o "+10" do fogo);
    a resposta que troca a fórmula fica na padrão, porque a tabela não separa a escolha de quem usa do fato do golpe
    ("Acertou ponto vital?"): escolher pelo dano seria o robô mentir o dado. Só o golpe manda as respostas da à mão nesta
    etapa (o resto tem dono, "Ficou da B10f" (g)). (c) No empate de distância, o salto segue a ordem das cartas da cena,
    a mesma do motor; quem não tem carta vai no fim.
19. W1b (04/12): (a) A conta que joga o encantado e o erguido com carta própria sai da vaga de quem os pôs
    (`vagaQueComanda`), a mesma regra do lado do fim e do robô; o `ladoNaLutaDaVaga` passou a ler dela, para não haver
    duas cópias do salto a salto. (b) Na luta v4, se a vaga de quem pôs saiu da luta (`fora`), a ficha volta à conta de
    sempre: sem isso a vez dela pararia sem ninguém que a jogasse (a saída tira da ordem só as cartas da conta que sai). O
    lado do fim não muda por isso (o `noLadoDeAgora` segue contando pelo lado de quem pôs). (c) O robô do Judge na luta
    v4 joga também o encantado e o erguido que uma ficha do Judge comanda, para a vez deles não parar com o mestre fora.
    (d) O (b) da W1 (o tipo do item num módulo puro) ficou com a trilha Itens, como a W1 escreveu: os arquivos não são
    desta trilha, e a guarda de pureza só muda junto com eles.
20. B10g-2 (04/12): a troca da forma do grupo sai quando a prévia da nova soma mais ("de → para" da tira), sem peso por
    atributo: é a mesma conta que a tela mostra ao jogador; o desfazer pelo custo olha o golpe de SP mais barato de fora da
    forma; o gasto na hora decide pelo dano cru contra o que falta para cair (o "toma 0" fica de fora, como no resto do abate).
21. B10h (04/12): o "Só se" do multiplicador extra entra no dano esperado da Esperta alvo a alvo; o "pelas costas" fica
    fora da conta do robô (a vista do mapa não tem a frente das fichas), o host o aplica. O apoio "em si" que gasta SP ou a
    reação só prepara quando nenhum golpe os gasta (o golpe prepara batendo). Fora do golpe, a técnica vai com as respostas
    padrão também na tabela à mão (a 1ª opção, o mínimo no número), menos a vetada pela forma ligada.
22. B10h (f), bloco 17 (04/12): a Esperta escolhe pela fórmula só na pergunta marcada `escolha` (hoje o "Imbuir fogo?"
    do Vagn e do Siegfried); a pergunta de fato fica como veio. O veto da forma ligada vence a escolha (o robô não pede o
    que a regra tira). A Esperta não pesa "ligar a forma que veta a resposta" contra "ficar sem ela": no Vagn a Ignição dá
    1 ataque a mais (`ataquesExtras: '1'` em `lib/batalha/fichasDaFatiaD.testkit.ts`), e 2 golpes de 55 passam 1 de 65,
    então ligar segue sendo a escolha certa. As duas fichas com o fogo vetado por forma (Vagn e Siegfried, a Ignição) são
    as únicas da tabela à mão com `respostaVetada` em pergunta de escolha; sem pedido do dono, a conta da forma contra a
    resposta não entra (decisão do Claude, desfazível).

23. B10i, bloco 17 (05/12): (a) `pisaNaArmadilha` ligada só no balanceador (o site, o duelo, a luta v4 e as 100 lutas da
    Arena iguais); o robô pisa só quando a vez sem pisar fica sem golpe e a soma dos disparos das armadilhas à vista é menor
    que a vida dele (não se mata para chegar). (b) A chegada do Resgate é prevista com as casas que o robô vê ocupadas (a
    armadilha à vista dele conta; o motor a atravessaria): a previsão erra para o lado cauteloso. (c) A Muralha sem
    direção só sai na forma "num ponto"; a que nasce em volta de quem usa (`volta`, `cruz`) o cercaria, e a "na ficha" cai
    sobre uma ficha (a casa não está livre); nenhuma técnica tem essas hoje. (d) O sangramento vai para quem pôs o selo
    pela anotação do contador, sem mudar o selo (guardar quem pôs no selo mudaria o motor e o registro, trilha LAB): o selo
    nascido ou renovado no golpe (ou na reação ao golpe) do agressor, do lado de lá. Revê a 14 (e).
24. Linha 13c, bloco 17 (05/12), B7d (f) e (c2): (a) **A meta "perto de 7 s" das personas sai.** Com o perfil plano (a
    maior função sozinha tem 4,1%; 42% do tempo na leitura da ficha e nas regras de `lib/batalha`, 24% no robô, 24% na
    store) e o registro e as reversões dentro do hash, 3x mais rápido pede refazer a regra, não cortar o que sobra. Fica a
    meta da B7d (até 22 s por 100 lutas com prioridade alta e até 1,4x com o mapa), e a 13c segue Em parte só até ela
    passar de novo. (b) O corte entrou em dois arquivos da trilha LAB 2 (`valoresDaFicha.ts`, `mecanica/leitura.ts`),
    limpos na hora, porque era ali o ponto medido; a trilha LAB 2 não precisava parar. (c) A jornada (c2) faz o sistema
    pela cópia do One Piece com a Agilidade sem "Tem rank", e não pelo "Em branco": é o que o mestre faria para usar as
    fichas que já tem (os ids das partes ficam os do One Piece). (d) O vermelho da jornada veio de uma mutação de teste
    (o `semLimite` forçado a `false`), como o teste de tela da B7d (c): não havia defeito a consertar no caminho.

---

## 10. O que o dono vai perceber

- Na tela **Comparar e balancear** aparece o bloco **"O que considerar"**: uma lista de chaves (curar, buff,
  transformações, itens, reações, mapa, companions...) e a escolha **Simples ou Esperta**. Vem tudo ligado.
  Desligar uma coisa e testar de novo mostra a luta sem ela.
- Embaixo do resultado aparece **"O que ficou de fora"**: o que você desligou, o que o robô ainda não faz e,
  ficha por ficha, as técnicas que ele pulou e por quê ("pulou 3 técnicas: ..."). Quando não sobra nada:
  "Considerou tudo o que as fichas têm".
- O robô passa a **beber poção, usar bala especial, imbuir, se defender com técnica de reação, contra-atacar,
  andar até o alvo, acertar vários de uma vez, usar aura e zona, levar os companions e invocar**. A marca do
  Vincent passa a valer: antes ele nunca marcava nas lutas do balanceador, e o resultado de fichas com marca
  saía mais fraco do que é.
- **Fica mais rápido antes de ficar mais completo**: as 100 lutas grandes (6 contra 6) voltam a levar poucos
  segundos em vez de ~20, e o "Achar os números" usa mais de um núcleo do PC.
- **Daqui para frente, toda mecânica nova entra no balanceador**: se alguém (eu inclusive) criar uma peça e
  não disser ao robô como usá-la ou por que pula, o programa nem publica.
- Na **Arena e no site nada muda** na luta online; só fica mais rápido.
- Como verificar, no fim: abrir Livros > Testar a luta > Comparar e balancear, pôr o Vincent contra 2
  Marinheiros, Testar 100 lutas e ver o "Marcar" na tabela de técnicas mais usadas; desligar "Marca" e testar
  de novo: o número cai.

---

## Próximo passo

Quando a leva das condições e a 0.6.16 estiverem publicadas (B0), o `otimizador-performance` começa a **B1**
com: este arquivo (§5.1 e §6 B1), o perfil em `tmp/rel-kit-magnetico/notas.md:100-122` e a regra de gravar
o hash do registro de 20 sementes na main **antes** de mexer. Depois, uma etapa por vez, o
`programador-frontend` da B2 à B9, e `verificador-realidade` + `automacao-devops` na B10.

## Achar os números em situações extremas (04/12)

Pedido do dono (04/12 ~23h, PEDIDOS.md, print `tmp/achar-os-numeros/pedido-07.png`): "eu quero que você de uma checada
nessa parte de achar numeros, ele não ta conseguindo, faça esse simulação e faça funcionar em cituações extremas até
conseguir." O caso do print: Vincent G. e Hector contra a Juggernaut Armor, meta 15 turnos e 50%, tudo ligado, e a tela
dizia "Não achei números melhores que os de hoje" com a proposta igual à de hoje (aliados 0%).

### A causa

Reproduzida por teste (`achar.extremos.test.ts`, cenário (a), as fichas do dono copiadas só nos números em
`lib/treino/achar.casoDoDono.json`, nomes trocados para Pintor, Pistoleiro e Armadura). Instrumentada luta a luta:

1. **A meta de turnos batia por coincidência.** Hoje a Armadura derruba os aliados na rodada 15 em quase toda luta
   (o Abraço Armado de 120 sem reação, todo turno): mediana 14,9 para 15 pedidos. A procura velha dava a duração só ao
   HP (`balanceador.ts`, o `procurar(ctx, pool, 'turnos', ...)` do laço das duas metas, antigas linhas 637-643) e parava
   na 1ª tentativa (0,3 de tolerância): o HP nunca mexia.
2. **A vitória ia só para um botão de ameaça, e só ele não chega.** Com as Técnicas a ×0,10 a Armadura quase não bate,
   mas os aliados também não a derrubam: a Defesa de Ferro corta 50% do dano, e 1.500 de HP + 200 de Escudo passam de 30
   rodadas. A luta vira empate pelo teto (30 rodadas), e empate não é vitória: 0% em ×1, ×0,56, ×0,17 e ×0,10. O que
   faltava era DESCER o HP junto, e a procura velha nunca combinava os dois eixos.
3. **A métrica parada devolvia o ponto de hoje sem dizer nada.** Com todas as tentativas no mesmo 0%, o "melhor"
   (o `<` estrito do `anotar`, antiga linha 528) ficava na 1ª (×1). A borda achada na 1ª volta se perdia na volta
   seguinte (4 tentativas acabavam antes de ver a borda, e o `vence` de cada volta sobrescrevia o anterior, antigas
   linhas 639-643 e 664): avisos vazios e a proposta neutra = "Não achei números melhores que os de hoje".

### O conserto

`balanceador.ts`, a procura do "Achar os números" refeita (a luta não mudou):

- **Dois eixos em log, que descem e sobem:** a VIDA (HP, depois Escudo, que agora também tira o Escudo de hoje) e a
  AMEAÇA (Técnicas, depois Dano, depois Atributos). O segundo botão do eixo só mexe quando o primeiro bate no limite
  (combina os botões quando um só não basta).
- **Duas retas quase independentes:** a FORÇA (vida + ameaça) leva a vitória à meta; a PROPORÇÃO (vida − ameaça), com
  a mesma força, leva a duração. A procura alterna as duas (até 3 voltas de 40 lutas), cada reta alarga o passo até
  cercar a meta (secante; parada, o passo dobra até a borda) e divide o cerco pela falsa posição com margem.
- **Ajuste fino com 160 lutas** do ponto mais perto (a vitória de 40 lutas erra ~8 pontos), mais uma volta curta se
  ainda longe. O que vai para a ficha é o que foi medido (o ajuste sai arredondado já na tentativa).
- **O porquê quando não chega:** o botão preso no limite (no mínimo ou no máximo), o teto de 30 rodadas (aviso novo
  `tetoDaLuta`), a métrica que parou de andar (`longe`, com o mais perto), um tipo só de botão (`semVida`, como o
  `semAmeaca`), nenhum botão que mexa na ficha (`semBotao`).
- **Teto de tempo:** 2.800 lutas de procura no máximo, mais as 200 da conferência.

A tela (`ResultadoDoBalanco.tsx`): o "Como achei" virou um painel por meta (turnos e vitória por tentativa, na ordem,
com a luta de hoje, as de 160 lutas maiores e o anel na proposta) e a lista dos botões que a procura mexeu, de quanto a
quanto (abaixo de ×1 inclusive). Os avisos dizem o lado do limite ("com as Técnicas no mínimo (×0,1)"). O Escudo
negativo sai "Escudo −200". A trava "Para mudar quanto a luta dura, deixe o app mexer no HP ou no Escudo" saiu do
`BalanceadorDaLuta.tsx`: menos dano também alonga a luta.

### A bateria

`client/src/lib/treino/achar.extremos.test.ts` (projeto `lento`), sementes fixas. Critério do dono: alcançável =
mediana conferida a até ±1,5 turno e vitória a até ±10 pontos da meta, nas 200 lutas novas. Impossível = a proposta diz
por quê (um aviso que não só informa) e fica pelo menos tão perto da meta quanto hoje (folga de 0,25 tolerância).

Antes = a procura velha (HEAD de 04/12 23h49) nos mesmos cenários; depois = a procura nova. Números da conferência
(200 lutas novas). Projeto `lento`, `--maxWorkers=2`, máquina dividida com o workflow do bloco 17.

| Cenário | Meta | Antes | Depois | Passa (antes / depois) |
|---|---|---|---|---|
| (a) o caso do dono, 2×1, tudo ligado | 15 t, 50% | 14,9 t 0%, igual a hoje, sem aviso | 16,3 t 55% (HP ×0,27, Técnicas ×0,36), aviso `longe` | não / sim |
| (b) inimigo forte (golpe 800, sem mapa) | 8 t, 50% | 6,9 t 52% | 7,3 t 55% | sim / sim |
| (c) inimigo fraco (Recruta, sem mapa) | 10 t, 50% | 9,1 t 100% | 10,0 t 47% | não / sim |
| (d) 1 contra 6 (Bastião x 6 Presas) | 10 t, 50% | com mapa: 6,9 t 0%, igual a hoje | sem mapa: 8,5 t 60% (HP ×0,14, Dano ×0,9, Técnicas ×0,1), aviso `longe` | não / **não, por 0,02 turno** (pendente) |
| (e) 6 contra 1 | 8 t, 50% | 7,9 t 100% | 7,7 t 50% | não / sim |
| (f1) 3 turnos (sem mapa) | 3 t, 50% | 3,0 t 98% | 2,8 t 41% | não / sim |
| (f2) 25 turnos | 25 t, 50% | 9,4 t 0% | 25,7 t 52% | não / sim |
| (f3) 40 turnos (impossível) | 40 t | 9,4 t, `limiteTurnos` | 30,6 t, `tetoDaLuta` | sim / sim |
| (g1) vitória 5% | 10 t, 5% | 9,3 t 7% | 11,0 t 4% | sim / sim |
| (g2) vitória 95% | 10 t, 95% | 9,3 t 7% | 9,1 t 97% | não / sim |
| (h1) só HP | 8,5 t | 8,4 t | 8,4 t | sim / sim |
| (h2) só Escudo | 8,5 t | 8,3 t (+220) | 8,4 t (+250) | sim / sim |
| (h3) só Dano | 50% | 45% | 60%, aviso `longe` | sim / sim |
| (h4) só Atributos | 50% | 45% | 60%, aviso `longe` | sim / sim |
| (h5) só Técnicas (golpe 800) | 50% | 60% | 60%, aviso `longe` | sim / sim |
| (i) 3×3, cura + Escudo + companion | 15 t, 50% | (meta 10 t) 13,5 t 97% | 16,1 t 59% (HP ×0,18, Atributos ×2,58, Técnicas ×8) | não / sim |
| (j1) 1 turno (impossível) | 1 t, 50% | 1,2 t 100%, mais longe que hoje | 2,0 t 43%, aviso `longe` | não / sim |
| (j2) só Escudo contra golpe 800 (impossível) | 50% | 1%, `limiteVitoria` | 1%, `limiteVitoria` | sim / sim |

**Antes: 9 de 18. Depois: 17 de 18**, e o (d) roda como `it.fails` com o porquê escrito no cenário. A 1ª rodada do
antes (com (h1) e (h2) em 12 turnos, impossíveis por qualquer procura) deu 7 de 18 em 443 s.

### O tempo

- **Na tela, o caso do dono (100 lutas, 4 workers):** antes 20,9 s (15 tentativas, e a proposta era a de hoje); depois
  **31,7 s** (12 tentativas, 1.080 lutas + 200 da conferência). Dentro dos 60 s.
- **A bateria (um worker só por cenário):** antes 443 s; depois 729 a 1.085 s, conforme a carga da máquina. O mais caro é
  o (i), 3×3 com cura e companion: 221 a 348 s num worker só (31 tentativas, ~1.900 lutas). Na tela, dividido em 4
  workers, deve ficar perto de 1 minuto e meio: acima dos 60 s, ver "O que ficou".
- O teto da procura: 2.800 lutas de 40 + 3 de 160 no ajuste fino + 200 da conferência.

### Decisões do Claude (o dono não responde perguntas; todas desfazíveis)

1. A ordem dos botões em cada eixo: HP antes de Escudo; Técnicas antes de Dano antes de Atributos (a ordem de prioridade
   que já existia). O Escudo agora pode tirar o de hoje (até 0).
2. Com um tipo só de botão e as duas metas, a vida persegue a duração e a ameaça a vitória; a outra meta sai com aviso
   (`semAmeaca` / `semVida`), como antes.
3. Meta de turnos acima do teto de 30 rodadas: a procura vai até o teto e avisa (`tetoDaLuta`). A tela já limita a meta a
   30; a bateria pede 40 direto na procura.
4. Multiplicadores de Dano, Atributos e Técnicas arredondados de 0,01 em 0,01 (antes 0,05): ×0,13 não vira ×0,15.
5. As fichas do caso do dono no repo só com os números e as técnicas, sem descrição, retrato, histórico nem imagens, e
   com os nomes trocados (o repo é público).
6. Tolerância usada: a do pedido (±1,5 turno, ±10 pontos), mais justa que a "média" da confiança (que é a mesma) e mais
   frouxa que a "alta" (±0,6 / ±5).
7. A régua para escolher a tentativa mais perto é a do pedido (1,5 turno vale 10 pontos de vitória). A régua de parar
   (0,5 turno = 5 pontos) escolhia 7 turnos e 8% no lugar de 14 turnos e 55% numa meta de 10 e 50%.
8. Métrica parada até a borda (o golpe de 800 derruba igual com o Dano a ×0,5): a proposta vai para a borda e o aviso diz
   o botão no limite, em vez de devolver os números de hoje sem porquê. O teste antigo `balanceadorTecnicas.test.ts`
   (o `limiteVitoria` do Dano) passou a valer por isso.
9. Cenários trocados na bateria, com o porquê escrito no próprio cenário: (h1) e (h2) pedem 8,5 turnos (12 era
   impossível só com a vida), (i) pede 15 turnos (10 não cabe com HP e Técnicas no limite), e (d) roda sem mapa (com o
   mapa, as Presas fracas param de agir). O (d) segue pendente (`it.fails`), ver "O que ficou".
10. A bateria fica no projeto `lento` do `vitest.projetos.json` (12 a 18 minutos).

### O que ficou

1. **(d) 1 contra 6, por 0,02 turno.** A conferência fica em 8,48 turnos e 60% (a tolerância é 1,5 turno). No 1 contra
   6 a duração e a vitória andam em degraus: o Dano das Presas de ×0,78 para ×0,80 leva 8,9 turnos e 88% a 10,5
   turnos e 28% (sementes fixas), e nenhuma das 44 tentativas, com e sem mapa, ficou dentro de 10 turnos e 50%. A
   tela mostra os números mais perto e o aviso de que a duração parou perto de 8,2. O teste roda como `it.fails`
   (avisa se passar a acertar).
2. **Com o mapa, as Presas enfraquecidas param de agir.** Com HP ×0,1 e Atributos ×0,2 as lutas empatam no teto de 30
   rodadas, e o registro só tem "Vez:". É do robô ou do mapa (a trilha BALANCEADOR do bloco 17 mexe no `robo.ts`), não
   da procura: por isso o (d) roda sem mapa. A procura trata a luta parada (o `LUTA_PARADA`), mas não a conserta.
3. **"Confiança baixa" no caso do dono.** 16,3 turnos está dentro do ±1,5 do pedido, mas o aviso `longe` dispara a partir
   de 1 turno (e 6 pontos de vitória), mais justo. O aviso fala do ajuste fino (16,1, em 160 lutas) e a frase de cima
   da conferência (16,3, em 200 lutas novas): os dois números aparecem.
4. **Tempo do 3×3.** O (i) passa de 60 s na tela. Um teto por tempo deixaria a procura dependente da máquina (as
   sementes fixas deixariam de dar o mesmo resultado): ficou o teto por lutas. **FEITO no bloco 18 (05/12,
   `cca17fa03`):** medido na tela, não passava (40 a 45 s; 58,4 s com a máquina dividida); com 8 workers no "Achar",
   30,5 a 38,0 s, a mesma proposta. Ver "O 3×3 na tela, medido", no fim desta parte.
5. A meta de 10 turnos do (i) não cabe: com o HP no mínimo (×0,1) e as Técnicas no máximo (×8), a cura da Clériga ainda
   leva a luta a ~14 turnos. A bateria pede 15. **Mudou no bloco 19 (`7009f5357`):** com o resgate do ajuste fino, o
   (i-10) chega a 11,4 turnos e 52% com os Atributos no máximo (×6) e virou alcançável na bateria; ver o FEITO do
   "Achado, com dono" no fim desta parte.

### Rodada 2 (05/12): uma régua só, os cenários difíceis de volta

Pedido do coordenador depois do print 01: a tela se contradizia (no alto "Achei", 16,3 turnos e 55%; embaixo "Confiança
baixa" e, em vermelho, "Não cheguei a 15 turnos").

1. **Uma régua só.** `TOLERANCIA_DO_PEDIDO` (±1,5 turno e ±10 pontos, em `balanceadorComum.ts`) vale para a procura (o
   aviso `longe` e a escolha do mais perto), para a tela e para a bateria. A tela lê a proposta por `lerProposta`, pela
   conferência: dentro da régua, os avisos de distância (`longe`, `limiteTurnos`, `limiteVitoria`) saem e a confiança
   diz em tom neutro "ficou a 1,3 turno da meta de duração e a 5 pontos da meta de vitória, dentro da margem pedida";
   o vermelho e o "não cheguei" ficam só fora da régua. Teste `leituraDaProposta.test.ts`, visto vermelho nas linhas 19
   e 32 antes da troca.
2. **O (d), 1 contra 6.** Tentei uma volta extra do ajuste fino com o passo 3 vezes menor, entre os degraus: o (d)
   ficou nos mesmos 8,5 turnos e 60% (26 tentativas) e o (i) saiu da régua (16,0 turnos e 61%). A volta saiu. A régua
   não cabe no 1 contra 6 com estas fichas: o Dano das Presas de ×0,78 para ×0,80 leva 8,9 turnos e 88% a 10,5 turnos e
   28%. O (d) virou impossível na régua, e o teste confere o porquê que a tela dá (o aviso `longe`: a duração parou perto
   de 8,2).
3. **Os cenários difíceis de volta**, conferindo o aviso: (h1-12) e (h2-12), só HP ou só Escudo em 12 turnos
   (`limiteTurnos`: HP ×25 e Escudo +12.000 param em 9,4 turnos); (i-10), o 3×3 em 10 turnos e 50% (`longe`: 11,8
   turnos e 36%). (f3) confere `tetoDaLuta` e (j2) confere `limiteVitoria`. O (j1), 1 turno e 50%, chega a 2,0 turnos e
   43%, dentro da régua: virou alcançável.
4. **O 3×3 na tela.** Num worker só, o (i) leva 221 a 348 s (31 tentativas, ~1.900 lutas). Na tela, com 4 workers, a
   estimativa é 60 a 90 s. Não medi na tela: o disco de mentira da jornada só tem as fichas do caso do dono. Cortar
   lutas nas tentativas longe da meta mudaria todas as medidas da bateria (as sementes fixas), e o teto por tempo
   deixaria a procura dependente da máquina. Ficou o teto por lutas: 2.800 de procura + 480 do fino + 200 da conferência.
   **Medido no bloco 18 (05/12):** a estimativa errou para cima. Na tela, com 4 workers, 40 a 45 s (58,4 s com a
   máquina dividida); com 8 workers no "Achar" (`cca17fa03`), 30,5 a 38,0 s, a mesma proposta. Ver "O 3×3 na tela,
   medido", no fim desta parte.

5. **Com o código final:** a jornada `achar-os-numeros-extremos.spec.ts` passou (1 passed, 1,1 min) e o print 01 foi
   refeito: "Confiança média: ficou a 1,3 turno da meta de duração e a 5 pontos da meta de vitória", sem vermelho. O
   caso do dono levou 34,6 s na tela. A bateria tem 21 cenários e todos passam: os 2 que a volta extra tinha mudado,
   (d) e (i), foram rodados de novo com o código final (8,5 turnos e 60% com o aviso `longe`; 16,1 turnos e 59%).

### Para o bloco 18: o robô parado no mapa

Reproduzido em `client/src/lib/treino/roboParadoNoMapa.test.ts`: o Bastião contra 6 Presas com HP ×0,1, Dano ×0,5,
Atributos ×0,2 e Técnicas ×0,1, semente 4242, 10 lutas. **Sem o mapa** a luta acaba antes do teto (o teste passa).
**Com o mapa** a maioria empata no teto de 30 rodadas: as Presas não agem e o registro só tem "Vez:". O caso com mapa
roda como `it.fails` e vai ficar vermelho quando o robô (`robo.ts` / `roboDoTerreno.ts`) ou o mapa consertar. Aí o
`fails` sai e o (d) da bateria pode voltar a usar o mapa. O recorte: por que a Presa enfraquecida, no mapa, passa a vez
sem andar nem atacar (alcance, custo de SP das técnicas a ×0,1, ou a escolha de alvo com Atributos ×0,2).

**FEITO no bloco 18 (05/12, trilha Balanceador, `768c4340d`).** A causa era o andar do robô, não a procura nem
o alcance: as Presas fracas andam 1 casa por vez (Agilidade 9), o Bastião derruba quem chega (40 de dano em 30 de vida),
e quem cai fica na casa dele, como na Arena (`casaOcupadaNaArena` conta todo token). O andar (`destinoDoAndar`,
`movimentoDoRobo.ts`) só aceitava a casa que fica mais perto do alvo na conta do xadrez; com as casas da frente tapadas
por caídos (e por colegas), nenhuma ficava, e a ficha passava a vez sem andar. Na 2ª luta da semente 4242 o Bastião ficou
na beira de cima, em (5,0), com os 5 vizinhos ocupados por Presas caídas: nem ele saía, nem a Presa de pé chegava, e as
10 lutas bateram no teto. Conserto, na opção nova **`contornar` ("Dá a volta")**, ligada só no `OPCOES_DO_BALANCEADOR`
(o site, o duelo, a luta v4 e as 100 lutas seguem sem): (1) quando nenhuma casa do limite fica mais perto no xadrez, o
andar vai pela distância a pé, dando a volta nas ocupadas (`passosAteOAlvo`, busca em largura a partir do alvo); (2) no
andar do robô a casa de quem caiu não tapa (`ocupadaNoAndar` no mapa do robô, `caiuNaMesa` e o `pisavel` do
`mesa.andar`, `lutaAutomatica.ts` e `mesaEmMemoria.ts`): o robô passa e para nela, como o mestre arrastaria o corpo para o
lado. Só o (1) deixava 4 de 10 lutas no teto (os cercos completos); com os dois, 0 de 10. O caso
`roboParadoNoMapa.test.ts` perdeu o `it.fails`: vermelho com `contornar: false` ("AssertionError: expected 10 to be less
than 5"), verde com a opção. Guarda: com a opção ligada, `personas6x6Mapa` e `personas6x6EspertaMapa` mudavam (as
personas também se cercam de caídos); o `lutaAutomatica.igual.test.ts` diz `contornar: false` nas constantes
(`ANDAR_DE_ANTES`) e nenhum hash mudou (5 de 5 verdes). Decisão do Claude 44 do laboratório (§9). O (d) da bateria do
"Achar os números" segue sem mapa: ela mede a procura, e a luta parada já tem o caso dela (decisão 44 (d)).
**Ficou do bloco 18 (dono `programador-frontend`, trilha Balanceador, nada fora do repo):** a chave nova "Dá a volta" do
"O que considerar" (sai sozinha da lista `OPCOES_NO_MENU`) não ganhou jornada só de cliques: abrir Comparar e balancear,
desligar "Dá a volta", Testar a luta e ver "Desligado por você: Dá a volta" no resultado, vista vermelha com a linha fora
do menu, até 2 prints. Não coube nos passos da etapa. Verdes nesta etapa: o guarda (5 de 5, nenhum hash mudou), a bateria
do "Achar os números" (21 de 21) e o resto de `lib/treino` com a tela do balanceador (72 de 73 arquivos; o 73º, o
`coberturaDoRobo.test.ts`, ficou vermelho sem a linha da opção e verde com ela, `2c3a7533c`).
**FEITO no bloco 19 (05/12, trilha Balanceador, `311c87331`).** A jornada só de cliques
`client/e2e/b18-da-a-volta-no-balanceador.spec.ts` (o Zé contra o Marinheiro, disco de mentira, como a do Escudo R1):
testa com o padrão e "Dá a volta" não entra no "O que ficou de fora"; o menu "O que considerar" diz "tudo ligado", a chave
está marcada com a frase dela; desligar põe "desligado: Dá a volta" no resumo, "Testar de novo" troca o resultado velho e
o "Desligado por você" diz "Dá a volta". **Vista vermelha** com a linha `contornar` fora do `OPCOES_NO_MENU`:
"Error: expect(locator).toBeChecked() failed … getByRole('checkbox', { name: /^Dá a volta/ }) … element(s) not found"
(linha 74 da jornada); **verde** com a linha de volta (1 passed, 14,1 s, Edge, Vite sem HMR na 1470). Prints
`provas/B18-01-da-a-volta-desligada-no-menu-1280.png` (a chave desmarcada entre as outras) e
`provas/B18-02-da-a-volta-no-desligado-por-voce-1280.png` (o resultado). `tsc -p tsconfig.e2e.json`: exit 0, saída vazia.
Nenhum código de produto mudou (a opção, a linha do menu e a da cobertura são do bloco 18); nenhum hash do guarda mexido.

### O 3×3 na tela, medido (bloco 18, 05/12, trilha Balanceador, `cca17fa03`)

O "O que ficou" (4) e a Rodada 2 (4) diziam: o (i), 3×3 com cura, Escudo e companion, deve levar 60 a 90 s na tela (estimado
pela bateria num worker só, sem medir na tela). **Medido, não passava de 60 s; ficou mais rápido mesmo assim, com a mesma
proposta.**

- **A jornada só de cliques** (`e2e/achar-os-numeros-extremos.spec.ts`, 2º teste): o disco de mentira ganhou as fichas do
  (i) (Brakka, Rosa e Bastião contra Clériga, Mira com a loba Presa e Kael Fera), meta 15 turnos e 50%, os cinco botões
  ligados, a semente da tela (2026). O tempo é o que a tela escreve embaixo do título ("27 tentativas (1.680 lutas) + 200
  lutas novas para conferir · 30,5 s"), o da procura no worker; a jornada reprova acima de 60 s. Print
  `provas/achar-os-numeros-03-tres-contra-tres.png`.
- **Antes (4 workers, `d326d57b1`):** 40,1 / 44,0 / 44,6 s com a máquina sem outra carga pesada (CPU de 8% a 36% no
  começo) e **58,4 s** com uma bateria do vitest rodando ao lado. Não passava de 60 s, mas a folga com a máquina dividida
  era de 1,6 s.
- **No lib** (o mesmo (i) com a semente 2026, `acharNumeros` num worker só, vitest, outra jornada ao lado): 300,3 s, 27
  tentativas, 1.880 lutas, 160 ms por luta em média e 952 ms a mais longa (as de 31 rodadas, o teto, que são todas as
  lutas de hoje: a luta neutra do 3×3 nunca acaba). A bateria (semente 4242) segue nos 221 a 348 s de antes: ela roda
  num worker só por cenário e não mudou.
- **Onde vai o tempo** (perfil `node --cpu-prof`, 40 lutas do 3×3, 20 de hoje e 20 da proposta): plano, como o da 13c (f).
  A maior função própria é `agirComACarta` com 3,2%; o robô (`jogadaDoRobo`, `abateDaVez`, `candidatosNoAlvo`) soma ~43%
  do tempo total, espalhado. A mensagem de cada medida ao worker (reler as fichas, o catálogo e o ajuste) custa menos que o
  ruído da medida (0,5 ms de clone, a releitura some dentro dos ~100 ms de uma luta). Cortar o motor mexeria nos hashes
  sem um alvo que pague; o que sobrava era a divisão das lutas entre os workers.
- **O corte:** o "Achar os números" usa até 8 workers (`WORKERS_DO_ACHAR_NO_MAXIMO`, `divisaoDasLutas.ts`; os núcleos
  menos 1, e 1 com 4 GB ou menos, como antes); o "Testar" segue com até 4. As lutas continuam divididas por índice e
  juntadas na ordem do índice, então a proposta é a mesma byte a byte: teste novo em `divisaoDasLutas.test.ts` (8 workers
  dão a mesma proposta que 1), vermelho no HEAD com `AssertionError: expected [ 4, 4, 1, 4 ] to deeply equal [ 8, 5, 1, 4 ]`
  e verde depois. Nenhum arquivo do motor mudou: nenhum hash do guarda se mexe.
- **Depois (8 workers), alternado com o antes na mesma hora:** 36,0 / 35,2 / 37,5 / 38,0 / 32,8 / 32,3 / 32,4 s e, com o
  código final, **30,5 s** (a jornada do caso do dono passou junto: 2 passed, 1,1 min). Mediana 34,0 s contra 44,0 s:
  **0,77x**. A proposta e a conferência iguais em todas as rodadas: HP ×0,15, Atributos ×3,03, Técnicas ×8; 14,1 turnos e
  64% (de 57% a 70%).
- **A memória:** pico privado do Edge da jornada (o processo e os filhos, amostra a cada 0,7 s) de 1,42 / 1,40 GB com 4
  workers para 1,99 / 2,04 GB com 8: **+0,6 GB, só durante a procura**. Dentro do teto de ~1,5 GB a mais da B2.
- **O que medi e não ficou:** servir cada medida em fila (o worker que entrega pega a próxima parte, em partes que
  encolhem). No papel, com o tempo de cada luta do lib, a fila tirava 8% (4 workers) a 13% (8 workers) da espera pelo
  worker que pegou as lutas de 31 rodadas. Na tela não apareceu: com 4 workers, 48,4 / 41,9 s contra 44,0 / 44,6 s sem
  fila; com 8, 32,3 / 32,4 s contra 30,7 / 32,9 s sem fila. Ganho não comprovado não paga 40 linhas a mais: saiu.
- **Para medir de novo:** o Vite de dev numa porta livre, sem HMR (`tmp/rel-sobras/vite-sem-hmr.config.ts`), e
  `LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/achar-os-numeros-extremos.spec.ts -g "3×3" --workers=1 --trace=off`;
  o tempo sai na linha `[3x3]` e na anotação do teste.

**Achado, com dono (trilha Balanceador, o "Achar os números"; nada fora do repo):** com a semente da tela (2026) o (i)
não chega à régua do pedido: a conferência dá 14,1 turnos (dentro de ±1,5) e **64% de vitória (fora dos ±10 pontos)**, e a
tela diz "Confiança baixa" e "Não cheguei a 50% de vitória: o mais perto foi 67%" (está no print 03). Com a semente da
bateria (4242) o mesmo cenário passa (16,1 turnos e 59%). Não é do tempo (antes e depois dão a mesma proposta) e mexer na
procura mudaria as medidas da bateria. O recorte: por que a reta da força para em 64-67% no 3×3 com a semente 2026 (as
Técnicas já no máximo ×8 e os Atributos subindo; o HP no mínimo ×0,1 a ×0,15); o caso entra na bateria como o (i) com a
semente 2026, visto vermelho, e só fecha com a conferência dentro da régua ou com o porquê certo na tela (o botão no
limite, não "a luta não muda mais nesse rumo").

**FEITO no bloco 19 (05/12, trilha Balanceador, etapa achar-3x3-semente-2026, `7009f5357`; decisão 55 do laboratório):
fechou pelo jeito (a), a procura acha os números dentro da régua do pedido.**

- **Por que parava** (as 27 tentativas da semente 2026, gravadas por um diagnóstico de descarte, já apagado): não era o
  degrau dos botões nem o limite. A força estava longe da borda (HP ×0,15 numa faixa de ×0,1 a ×25; Atributos ×3,03 de
  ×0,2 a ×6). A procura grossa (22 tentativas de 40 lutas) fechou as 3 voltas em 12,5 turnos e 70%. O ajuste fino (160
  lutas) só tem 3 tentativas por reta: na da força cercou a vitória entre 78% (Atributos ×3,52) e 21% (×4,76) e não
  sobrou tentativa para dividir o cerco; a da duração parou em 14,6 turnos e 67%, a proposta. Sobravam 1.120 lutas no
  teto da procura (1.680 de 2.800). Sondas de 160 lutas na mesma semente: Atributos ×4,3 dão 12,9 turnos e 54%; HP ×0,2
  com Atributos ×4,3, 12,6 turnos e 26%. A meta estava dentro do cerco.
- **O conserto** (`resgatarForaDaRegua`, `balanceador.ts`): o ajuste fino terminou fora da régua (`TOLERANCIA_DO_PEDIDO`,
  sem mudar) e ainda cabem lutas no teto: mais voltas pelas retas em 160 lutas, do ponto mais perto, com 5 tentativas por
  reta (`TENTATIVAS_NO_RESGATE`: cercar e ainda dividir). Para quando entra na régua, quando o teto acaba ou quando uma
  volta não aproxima. Dentro da régua nada roda: a procura de quem já chegava fica a mesma, medida a medida (a volta
  extra da Rodada 2, que rodava para todos, tinha tirado o (i) da régua).
- **Teste:** o cenário `(i-2026)` na bateria (`achar.extremos.test.ts`), visto VERMELHO antes do conserto:
  `AssertionError: o (i) com a semente da tela (2026): 15 turnos e 50%: (i-2026) hoje 31.0t 0% -> 14.1t 64% | hp ×0.148, atributos ×3.03, tecnicas ×8 | 27 tent. | 229.8 s | avisos longe: expected 1.35 to be less than or equal to 1`.
  Depois: 14,8 turnos e 54% (HP ×0,159, Atributos ×3,27, Técnicas ×8), 29 tentativas (2.000 lutas), sem aviso.
- **A bateria inteira antes e depois** (`--project lento`, `--maxWorkers=2`, `ACHAR_RELATORIO`), cenário a cenário: 17
  iguais tentativa a tentativa ((a) a (h5) fora (h1-12) e (h2-12), mais (i) e (j2); a mensagem do `7009f5357` diz 18 por
  erro de conta); (h1-12), (h2-12) e (j1) com a mesma proposta, a
  mesma conferência e o mesmo aviso, com 4 tentativas a mais cada (o resgate anda e não aproxima; (h1-12) levou 21,5 s
  contra 24,5 s antes, na máquina dividida); `(i-2026)` passou. **O (i-10) melhorou:** de 13,6 turnos e 78% (aviso
  `longe`) para 11,4 turnos e 52% (HP ×0,11, Atributos ×6, Técnicas ×8), dentro da régua. Ele era "impossível" na bateria
  e virou alcançável, com o porquê no cenário; no código antigo a distância dele era 2,8 réguas (vermelho como
  alcançável), agora 0,93 (verde, 159,9 s). Fim: 22 cenários verdes (21 da rodada de depois mais o (i-10) de novo).
- **Na tela:** a jornada `achar-os-numeros-extremos.spec.ts` ganhou no 3×3 a conferência dentro da régua e nenhum "Não
  cheguei a". Vista VERMELHA com o `balanceador.ts` do HEAD: `Error: Em 200 lutas novas com estes números: a luta dura 14,1 turnos (...) e os aliados vencem 64% (...)`,
  `expect(received).toBeLessThanOrEqual(expected)` na linha 156. Verde com o conserto: `2 passed (1.5m)`, `[3x3] 43.6 s na
  tela` (29 tentativas, 2.000 lutas + 200), abaixo de 60 s; o vermelho, com o código antigo, levou 37,3 s (são 320 lutas
  a mais, +17%). Edge, `--workers=1`, `--trace=off`, Vite de dev sem HMR na 1471. Print
  `provas/achar-os-numeros-03-tres-contra-tres.png` refeito: "Confiança alta: a mediana deu 14,8 turnos para 15 pedidos e
  a vitória deu 54% para 50%". Os prints 01 e 02 (o caso do dono, sem mudança) voltaram ao HEAD.
- **Guarda e tipos:** `lutaAutomatica.igual.test.ts` 5/5, "treino, duelo e luta v4: o mesmo hash de antes"; nenhum
  arquivo do motor mudou. `tsc` -p ., -p ../lobby/nuvem/tsconfig.json e -p tsconfig.e2e.json: exit 0, saída vazia.
  `balanceadorTecnicas`, `divisaoDasLutas` e os testes de `components/livros`: 9/9.
- Não é mecânica de jogo (é a procura do balanceador): não há linha nova na cobertura do robô. O diagrama da área
  (`combate-tres-entradas`) não desenha a procura por dentro: sem nota.
