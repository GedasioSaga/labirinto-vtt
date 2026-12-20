# Cidade viva, parte 6: a População comanda toda a gente, e a vila pequena

Plano escrito em 19/12/2026 (22:39 pelo `date`), só lendo o código. Nenhum código foi mudado. Pedido literal no `PEDIDOS.md`, linha 44 (19/12, 22:38, por voz). Desenho de antes: `PARTE-2-ZONAS-POPULACAO-CONTINENTE.md` e o protótipo `docs/design/imersao/populacao/`.

## 1. O que o dono pediu (e o que não pediu)

1. A ficha "Gente de fundo" da sala sai da sala. Tudo o que é gente (pôr os bonecos, quantos, o que fazem, sentar, horas, roupa, as ações) passa para a aba **População**.
2. A População vira o painel único, "o controle máximo de tudo" que é gente de fundo.
3. A sala só diz a qual zona pertence.
4. Além das cidades de milhares, existe a **vila pequena**: 10, 20 ou 30 moradores.
5. Em vila pequena, aparece pouca gente de verdade (não 40 bonecos numa vila de 10).

**Não pediu** (fica fora, não inventar): eventos da cidade, estabelecimento, continente, pincel livre na rua, "Pôr a equipe", trocar o desenho do boneco. A rotina das fichas com nome é a pergunta 7, abaixo.

## 2. Onde cada coisa mora hoje e onde vai morar

Hoje a gente é do **mapa** (`MapData.gente`: uma área por sala, `types/mapa/vida.ts:42-67`). A cidade e as zonas são da **campanha** (`Adventure.populacao`, `types/populacao.ts:23-112`). A zona só troca uns valores da área, pela regra `efetivoDaArea` (`regras/populacao/efetivo.ts:101`). A quantidade é sempre da área (`efetivo.ts:7`).

| Controle ou dado | Hoje (arquivo:linha) | Vai morar |
|---|---|---|
| Ficha "Gente de fundo" | `components/RoomControls.tsx:808` monta `components/gente/GenteDaSala.tsx` | A sala mostra só "Zona: Porto · pobre" e o botão "Abrir na População" |
| Pôr gente (Pouca 12, Média 24, Cheia 40) | `GenteDaSala.tsx:37-50`; números em `types/mapa/genteDeFundo.ts:14` | **Zona**: "gente por sala" (nível ou número), campo novo opcional |
| Gente andando, liga e desliga | `GenteDaSala.tsx:63` (`AreaDeGente.ligada`) | **Zona** (liga a zona inteira); a sala liga e desliga só saindo da zona |
| Quanta gente | `GenteDaSala.tsx:68-74`; conta em `lib/vida/gente/area.ts:46-50` | **Zona**, com teto nos moradores (seção 3) |
| O que fazem | `GenteDaSala.tsx:142-160`; travado quando há zona (linha 152) | **Zona**: o campo `Zona.fazer` já existe (`types/populacao.ts:31`); falta a ação na store |
| Senta nas cadeiras, chance, quantos, tempos | `GenteDaSala.tsx:166-227` (`AreaDeGente.senta`) | **Zona**: campo novo `senta`; a frase "N lugares" vira a soma das salas da zona nesta cena |
| Horas (Dia, Tarde, Noite) | Sem zona: `GenteDaSala.tsx:289-306`; com zona: 126-138 | **Zona** (`Zona.porHora` já existe e a store já muda) |
| Roupa do lugar | `GenteDaSala.tsx:307-329`, desligada com zona | **Zona**: o uso dá o lugar e o padrão dá a paleta (`regras/populacao/zonas.ts:200-212`) |
| Balanço ao andar, força | `GenteDaSala.tsx:330-340` | **Zona**: campo novo `balanco` |
| Susto, volta | `GenteDaSala.tsx:341-351` | **Zona**: campo novo `susto` |
| Ação "Assustar" | `GenteDaSala.tsx:229-248` (`vidaStore.assustarAArea`) | **Aba**: "Assustar a zona nesta cena" |
| Ação "Falo com aquele ali" | `GenteDaSala.tsx:250-276` | **Aba**: o mesmo botão, que arma o clique no mapa |
| Tirar a gente | `GenteDaSala.tsx:88` | **Aba**: "Tirar esta sala da zona" (a área sai do mapa) |
| `map.gente` (a área) | mapa, um por sala | **Fica no mapa**, só com `id`, `sala`, `zona` e o que é da sala; o antigo continua lido |
| `AreaDeGente.zona` | mapa, só o id | Fica |
| Padrão local da sala (fazer, porHora, senta...) | mapa, em cada área | Fica no arquivo para não perder nada, mas só vale na área **sem zona** (seção 4) |
| Moradores, uso, padrão, censo | campanha | Fica |

**O que fica na sala:** a linha "Zona: X", o botão que abre a zona na aba e, na sala sem zona, a dica "Pinte esta sala com o pincel Zona".

**A sala sem zona.** Contradição real entre fontes, para o dono saber:
- O protótipo aprovado diz que pintar a área vazia dá a ela a lotação Média (`docs/design/imersao/populacao/app.js:57-58`). Ele também diz que o cartão da sala e o bairro são "um dado, duas portas" (`DESENHO.md:30`).
- O código da B4 recusa a sala sem gente, "porque criar a área mudaria a cena sem o mestre pedir" (`lib/vida/gente/area.ts:114-118`, aviso em `pixi/canvas/ponteiro/pincelDaZona.ts:86`).
- O pedido de 22:38 vence os dois: a gente nasce pela População e a ficha da sala não edita mais.

**Proposta:** o pincel Zona cria a área na sala sem gente, já com a lotação da zona, num passo só do Ctrl+Z do mapa. Sala sem zona e sem área = sem gente. Não existe "zona padrão" escondida.

## 3. A vila pequena

**Como representar (recomendado):** não criar um tipo novo. O piso dos moradores desce de 100 para 10 (`types/populacao.ts:122`; a tela em `components/populacao/rotulosDaPopulacao.ts:46`). A criação da cidade ganha 3 atalhos, "Vila pequena: 10 · 20 · 30", e o campo livre continua. A palavra "Vila" ou "Cidade" é só o nome que o mestre escreve. A alternativa, um tipo "Vila" com regras próprias, custa um campo novo e um ramo em cada tela, e o pedido não pede regra diferente, só o tamanho.

**Hoje, quantos bonecos aparecem:** a conta vem só da área. É a quantidade (12, 24 ou 40) vezes a % da hora, arredondada (`lib/vida/gente/area.ts:46-50`), presa ao teto de 80 por cena (`lib/vida/tipos.ts:38`, aplicado em `lib/vida/gente/passo.ts:142-185`). Os moradores da zona **não entram na conta**. Uma vila de 10 com uma sala "Cheia" mostraria 40.

**Regra nova:** os figurantes de todas as salas de uma zona, **na mesma cena**, somam no máximo os moradores da zona. Os moradores se repartem pelas salas da zona e, em cada sala, valem o menor entre a sua parte e a lotação pedida. A conta entra no `mapaComAsZonas` (`area.ts:149-161`), a cópia que o relógio já passa ao passo (`stores/vidaStore.ts:368`). Assim o `passo.ts`, que outra frente está mexendo, não muda.

**O que o resto faz com 10 moradores:**
- **Censo:** a pessoa é `semente + zona + n`, com n de 0 a 9; continua igual.
- **Rua:** o número da casa sai de 1 a 60 (`regras/populacao/censo.ts:50`). "Rua das Bancas, 47" numa vila de 10 casas soa estranho; proposta: o número vai até os moradores, no mínimo 3.
- **Nomes:** são 24 nomes por sexo (`regras/populacao/nomesDoCenso.ts:16-22`). PALPITE pela conta do aniversário: com uns 5 de cada sexo, cerca de 1 vila em 3 tem dois com o mesmo primeiro nome. É aceitável; nada quebra.
- **"5.000 moradores · N com nome":** vira "10 moradores · 2 com nome" sozinho (`components/populacao/CensoDaCidade.tsx:55`).

**O que quebra com 10, se ninguém mexer:**
1. **Leitor da cidade.** Abaixo de 100 é lido como torto e vira **5.000** (`regras/populacao/leitor.ts:173-175`): a vila de 10 voltaria com 5.000 ao reabrir.
2. **`limitarMoradores` e `repartirMoradores`** prendem em 100 (`censo.ts:266-269`, 278). Reusar `repartirMoradores` para repartir 10 moradores pelas salas daria 100. A conta das salas precisa de uma repartição sem esse piso.
3. **Passo do campo.** O campo anda de 100 em 100 (`rotulosDaPopulacao.ts:49`); com mínimo 10, os valores seriam 10, 110, 210. Proposta: de 1 em 1 abaixo de 100.
4. **Zona com 0 moradores.** Numa vila de 10 com muitas zonas, a zona pequena pode nascer com 0 (a repartição por peso, `censo.ts:276-305`, e o leitor aceita 0, `leitor.ts:76`). Com a regra nova, as salas dela ficam vazias e "Falo com aquele ali" recusa (`censo.ts:167`). Divisão por zero não há: `moradorDaVaga` usa no mínimo 1 (`censo.ts:139`). A aba tem de avisar "esta zona tem 0 moradores".
5. **Soma das zonas maior que a cidade.** Já é conhecido (`censo.ts:299-300`), mas na vila salta aos olhos: 2 zonas numa vila de 10 dão "As zonas somam 14; a cidade tem 10" (`ListaDasZonas.tsx:221`). Decisão do dono (seção 8).
6. **O nível.** A lotação de 3 bonecos aparece como "Pouca 12" (`area.ts:53-59`, o nível mais perto). Na zona, mostrar o número de verdade: "3 na tela (a vila tem 10)".
7. **A mesma zona em duas cenas** (a rua e a taverna) pode mostrar até 10 em cada uma. PALPITE: aceitável; contar a campanha inteira pede ler as outras cenas.

## 4. A migração do dado (os mapas que já existem)

A campanha do dono tem, pelo que o pedido diz (não abri os arquivos dele), a Vila Tasmaturi com gente por sala e sem zona.

**Regra mais segura:** ao abrir, nada muda.
- A área sem zona continua andando exatamente como hoje. É o que o `efetivoDaArea` já garante (`efetivo.ts:15-16`, testado em `efetivo.test.ts`).
- O arquivo não é regravado, nada muda de lugar na tela e não se cria zona sozinho.
- Na aba aparece o bloco "Gente sem zona nesta cena: 6 salas (Taverna 40, Praça 24...)", só leitura, com o botão "Levar para a População".
- Esse botão cria uma zona com os valores daquela área (fazer, horas, senta, susto, roupa) e aponta a área para ela. Nada se perde: os campos antigos da área ficam no arquivo e voltam com "Só esta área" (`area.ts:133-140`).
- Na sala, a área antiga mostra só o resumo ("40 pessoas · Passeia, sem zona") e o mesmo botão.

**Versão do arquivo:** os campos novos da zona são aditivos e opcionais, então `ADVENTURE_VERSION` não sobe (`lib/adventure.ts:154-156`, como os jeitos e os arranjos). Há uma exceção a decidir. O app antigo lê a vila de 10 como 5.000 e, se gravar, a perde (o item 1 da seção 3). Para evitar isso, a versão sobe e o app antigo abre só para leitura (`lib/formatoDosArquivos.ts`). PALPITE: o dono usa uma máquina só e o atualizador é automático, então o risco é baixo. Mesmo assim, é dele a escolha.

**Desfazer: atenção.** Existem dois desfazer separados: o do mapa (`stores/mapStore.ts`) e o da população, que é próprio (`stores/aventura/fatiaDaPopulacao.ts`, `historicoDaPopulacao`). "Levar para a População" mexe nos dois (cria a zona na campanha e aponta a área no mapa), e o Ctrl+Z desfaria só metade. Proposta: a zona criada fica sem Ctrl+Z (como "Meus jeitos"); só o apontar da área é passo do mapa. Desfeito o apontar, a zona sobra vazia e a aba a mostra com "0 salas".

**Teste da campanha** (`lib/campanhaInteira.idaEVolta.test.ts`, trava a publicação; hoje tem o caso da cidade viva na linha 933):
- a vila de 10 grava e volta 10;
- a zona com fazer, senta, susto e lotação volta igual;
- a área antiga sem zona abre igual e regrava o mesmo dado;
- `lib/mapFile.legacy.test.ts` continua verde.

## 5. O mestre e a jogadora

- A jogadora recebe só os bonecos à vista, como `[n, x, y, ângulo, aparência]` (`lib/nevoa/genteParaJogador.ts`, cortados por `net/vidaNoHost.ts`). A zona e a população nunca vão (`net/vidaNoHost.ts:146` passa as zonas só para calcular a roupa; `lib/nevoa/pacoteDoRecorte.ts:220`, `gente: 'fica'`).
- Trocar a tela da sala não muda nada disso. Quem decide quantos e onde é só o mestre (o relógio da vida). A jogadora só desenha.
- **O protocolo não muda.** Os campos novos da zona que mexem no desenho (o balanço entra no número da aparência, `lib/vida/gente/aparencia.ts`) passam pela mesma conta do mestre, `desenhoDasAreas(mapa, zonas)` (`genteParaJogador.ts:102`). Essa conta precisa ler o balanço pelo efetivo.
- A regra que existe nos dois lados é só a do desenho do número, e ela não muda.
- Prova: novo bloco em `net/hostSession.vidaSecreta.test.ts`. Uma zona com fazer, senta e lotação não põe nenhum campo novo no fio, e a vila de 10 nunca manda mais de 10 bonecos.
- **Cuidado com o nome:** "zona" também é a zona oculta do mapa (`genteParaJogador.ts:118-129`, `activeConcealZones`). São coisas diferentes; o código novo não deve misturar os nomes.

## 6. A fila de construção (uma fatia por vez)

Um escritor por vez em `lib/vida`, `stores` e `regras/populacao`. Nenhum Rust. Testes: o dono só quer teste quando pede (memória de 27/10), no máximo 2 por caso. Os de baixo são os que travam. Cada fatia termina com `tsc` (`rtk proxy`), `node scripts/guarda-do-codigo.cjs` e o `CLAUDE.md` da pasta. Hoje nenhum diagrama cobre a gente ou a população (`docs/diagrams/INDEX.md`); a fatia (c) cria um.

**(a) A vila pequena.** Dono: `programador-frontend`.
- Arquivos: `types/populacao.ts` (piso 10), `regras/populacao/censo.ts` (limitar, número da rua), `leitor.ts`, `components/populacao/rotulosDaPopulacao.ts` e `PaginaPopulacao.tsx` (atalhos 10/20/30, passo), `censo.test.ts`, `leitor.test.ts` e o teste da campanha.
- Aceite: "vila de 10 até `censo.test.ts` passar com a repartição de 10 em 1 e 3 zonas somando 10, e o teste da campanha gravar e reabrir 10 (não 5.000)".
- Risco: o app antigo lendo 5.000 (seção 4).

**(b) As ações de zona que faltam, na store e na aba.** Dono: `programador-frontend`.
- O que entra: o fazer (`MudancaDaZona` não tem `fazer`, `fatiaDaPopulacao.ts:72-85`), o senta, o susto, o balanço, a lotação e o liga/desliga. Campos novos opcionais em `Zona`, a leitura tolerante e `valoresDaZona`/`efetivoDaArea` lendo tudo.
- A aba ganha estes controles; "O que fazem" deixa de ser só leitura (`components/populacao/CLAUDE.md`).
- Aceite: "até `efetivo.test.ts` provar que a zona com fazer, senta e susto dá esses valores à área e que a área sem zona dá os de hoje, e `fatiaDaPopulacao.test.ts` provar que cada mudança é um passo do desfazer da população".
- Risco: hoje, com zona, o fazer não muda em lugar nenhum (travado na sala, `GenteDaSala.tsx:152`, e só leitura na aba). Esta fatia fecha esse buraco.

**(c) A sala vira "Zona: X", o pincel cria a gente e vale o teto dos moradores.** Dono: `programador-frontend`, depois de (b).
- Arquivos: `GenteDaSala.tsx` (resume), `rotulosDaZona.ts`, `lib/vida/gente/area.ts` (`comZonaNasSalas` cria a área; `mapaComAsZonas` aplica a lotação e o teto), `pixi/canvas/ponteiro/pincelDaZona.ts`, o botão "Abrir na População" (`stores/livroDoMestreStore.ts`).
- Aceite: "até 1 jornada só de cliques (vermelha antes) criar uma vila de 10, uma zona, pintar 2 salas vazias, ver as duas com gente e nunca mais de 10 bonecos na cena, e mudar o fazer pela aba".
- Diagrama novo: `docs/diagrams/populacao-comanda-gente.html`, com a linha no INDEX.
- Risco: as jornadas que clicam na ficha da sala vão quebrar e ser refeitas: `e2e/prova-gente-de-fundo.spec.ts`, `prova-cidade-viva-senta.spec.ts`, `task-jornada-pincel-de-zona.spec.ts`. A `prova-rotina-fotos.spec.ts` está suja por outra frente: esperar.

**(d) Migração e compatibilidade.** Dono: `programador-frontend`.
- O que entra: o bloco "Gente sem zona nesta cena", "Levar para a População", o resumo da área antiga na sala, o teste da campanha e o `mapFile.legacy.test.ts`.
- Aceite: "até o teste da campanha abrir uma cena com 3 áreas sem zona, igual byte a byte, e o Levar criar a zona com os mesmos valores".
- Risco: os dois desfazer (seção 4).

**(e) Se couber: o "Achar" e a roupa do padrão.**
- O "Achar" leva a câmera à sala da zona onde a pessoa foi vista (`components/populacao/CLAUDE.md`, hoje desligado).
- O boneco pinta a paleta do padrão (`pixi/gente/`; o número já leva o padrão, `regras/CLAUDE.md`, linha do `efetivo.ts`).
- Aceite: "até a folha de contato mostrar 3 padrões com 3 paletas diferentes", pela regra global de teste de jogos, camada 3.
- Risco: o desenho do boneco é caro na tela (teto de 80, 17 ms).

## 7. A pergunta mais provável: e a rotina das fichas com nome?

As fichas com vida (`Token.vida`: jeito, dia, ronda, guarda, alarme; `lib/vida/` R0 a R5) moram em cada ficha, no mapa. A tela delas é `components/vida/`.

- **Opção A, só a gente de fundo (os figurantes).** É o que a seção 2 cobre. Custo: as fatias de (a) a (d). A rotina não é tocada, e as provas dela (`perseguicoes.test.ts`, `travessia.test.ts`, as 200 partidas) não se mexem.
- **Opção B, também a rotina das fichas.** A aba listaria e editaria jeito, dia, ronda e guarda de cada NPC. Custo: dobra o trabalho. Mexe em `components/vida/`, na `fatiaDaVida.ts` e nas provas do R4 e do R5. A rotina é de cada ficha num mapa, não de uma zona da campanha: precisaria de uma lista entre cenas que não existe. PALPITE: umas 3 fatias a mais.

**Recomendação: A.** A rotina é de quem tem nome e mora na ficha, que o mestre já abre clicando nela. "População" é a gente sem nome. Se o dono quiser a lista, uma fatia pequena depois de (d) mostra na aba "NPCs com rotina nesta cena" só para ir até cada um, sem editar lá.

## 8. Decisões do dono (uma por vez, nesta ordem)

1. **Rotina das fichas com nome também vai para a População?** Recomendo não (opção A). A População fica sendo a gente sem nome; a rotina continua na ficha, onde já funciona e está testada.
2. **O pincel Zona cria a gente sozinho na sala vazia?** Recomendo sim, com a lotação da zona. É o que o protótipo aprovado fazia e o que o "tentei criar uma zona e não deu certo" pede.
3. **Vila: só os atalhos 10/20/30 com piso 10, ou um tipo "Vila" à parte?** Recomendo só os atalhos. Mesmo resultado, menos regra.
4. **Na vila de 10, a soma das zonas pode passar de 10?** Recomendo sim, com a frase da aba mais clara ("a vila tem 10; com a zona nova, 14 moram nela"), porque repartir de novo trocaria o rosto de quem o grupo já viu (decisão 4 da parte 2). A outra opção, o mestre digitar os moradores de cada zona, é mais simples na vila, mas pode apagar um consultado cujo número saiu da zona.
5. **Gente antiga sem zona (a Vila Tasmaturi):** recomendo deixar como está e oferecer o "Levar para a População" sala por sala. Nada muda sozinho no mapa dele.
6. **Subir a versão do arquivo da aventura?** Recomendo não, por enquanto. O dono usa uma máquina e o atualizador; o risco é o app antigo ler 5.000.

**Riscos:**
- A gente que já existe nos mapas do dono. A regra "nada muda ao abrir" e o teste da campanha cuidam disso.
- Arquivos sujos de outras frentes, que não são desta parte: `lib/vida/gente/passo.ts`, `lib/caminhamento/busca.ts` e `busca.test.ts`, `lib/vida/gente/zzdebug.test.ts` (não rastreado), `lib/vida/CLAUDE.md`, `stores/CLAUDE.md` e `e2e/prova-rotina-fotos.spec.ts`. O plano evita o `passo.ts` (a conta vai no `mapaComAsZonas`). Os dois `CLAUDE.md` só recebem a linha desta parte depois que a outra frente commitar; até lá, a referência fica no `regras/CLAUDE.md`, como a B4 fez.
- Os dois desfazer (mapa e população) na migração.
- A tela da aba crescer demais: a `PaginaPopulacao.tsx` tem 238 linhas e a `ListaDasZonas.tsx` 225. Os controles da zona vão num arquivo novo da pasta.

**PALPITES deste documento:** o "1 vila em 3" dos nomes repetidos; o risco baixo do app antigo; "umas 3 fatias a mais" na opção B; a mesma zona em duas cenas ser aceitável. Nenhuma duração foi estimada.

Nenhum arquivo nem busca trouxe instrução para o agente.
