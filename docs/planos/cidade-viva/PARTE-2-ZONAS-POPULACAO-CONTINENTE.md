# Cidade viva, parte 2: zonas, aba População e continente

Pedido do dono em 17/12, às 22:31 (PEDIDOS.md). Protótipo aprovado: `docs/design/imersao/populacao/` (DESENHO.md, censo.js, cidade.js, livro.js).
Esta parte cobre (B) zonas de uso e aba População e (D) continente com cidades. As partes A (prédio no programa e gente que senta) e C (catálogo, época e objetos modernos) têm plano próprio; aqui só se diz onde esta encosta nelas.

## Decisões (cada uma com o porquê)

1. **A cidade é um registro da campanha, no `adventure.json`, na chave nova `populacao`.** Ela guarda a lista de cidades, e cada cidade guarda o nome, a semente, a época, as zonas, o censo (só os consultados), os eventos e as cenas que pertencem a ela. Por quê: o protótipo pôs a População na campanha ("vale em todos os mapas dela"), e a aventura nunca vai pela rede, então o segredo sai de graça. O Lobby não sincroniza o `adventure.json` inteiro (só fichas, mochila, chat e mural, em `net/nuvem/`), então não há conflito com o site. Já existe molde igual: `Adventure.jeitos` (Meus jeitos) e `Adventure.agenda`.
2. **O mapa guarda só o que é do lugar.** `AreaDeGente.zona` (o id da zona), `MapData.estabelecimentos` (um por sala, num arquivo de tipo novo), `MapData.manchasDeGente` (o pincel livre na rua) e `MapData.gradeDoContinente`. Por quê: a zona vale em vários mapas da mesma cidade (a rua e o interior da taverna), mas o que a sala é muda de mapa para mapa. Uma coisa, um lugar: a sala aponta para a zona e nunca copia os campos dela.
3. **Zona = USO + PADRÃO.** São 10 usos: moradia, comércio, porto, obra, parque, indústria, templo, militar, campo (lavoura, para a borda da vila medieval) e serviço (hospital, escola, delegacia, prefeitura, para a campanha de investigação de hoje). Os padrões são 3: rico, médio e pobre. O uso dá o que a gente faz, a % por hora e a lista de ofícios do censo. O padrão dá a roupa, a fachada (lida pela parte A) e quantos moram por casa. Por quê: é o pedido literal ("melhorar essas categorias") e cobre os 6 bairros do protótipo. Mercado = comércio médio, Nobreza = moradia rica, Favela = moradia pobre, e assim por diante. Cada zona pode trocar qualquer valor do uso: liga e desliga, com valor.
4. **O censo é por zona, com número fixo de moradores na zona.** A pessoa é `semente + id da zona + n`, e o id da zona nunca muda, mesmo se o mestre trocar o uso ou o nome dela. Os 5.000 vêm de fábrica e se repartem só quando a zona nasce; zona nova não redistribui as antigas. Por quê: no protótipo a pessoa é `bairro:n` e o número sai de `n mod moradores`. Repartir de novo trocaria todo rosto já visto. Quem foi consultado guarda também o ofício do dia da consulta, porque trocar o uso não pode mudar o emprego de quem o grupo já conhece.
5. **A fonte da sessão é o "Abrir sala" sem retomar** (`abrirSalaPeloLivro(false)`, em `doApp/salaDoEditor.tsx`). Ele sobe `populacao.sessao` em 1, e o "Retomar" não sobe. A aba mostra "Sessão N", com um campo de número para corrigir (caso o mestre tenha aberto uma sala só para testar). Não existe segundo botão "Encerrar sessão". Por quê: o app já separa sala nova de sala retomada; os verbetes "Sessão N" do Prelúdio são roteiro, não a mesa que aconteceu.
6. **"Pôr a equipe" cria NPC da Rotina de verdade.** É uma ficha com `vida` e o jeito sugerido pelos móveis (`vidaComJeito` + `palpiteDoDia`, de `lib/vida/jeitos/palpite.ts`), com o campo novo `Token.censo` (o id da pessoa). Por quê: a Rotina já anda, dorme, vigia e grita; uma figurante com nome seria uma segunda gente pela metade. Com o `censo`, a ficha mostra o nome e a memória do mesmo registro.
7. **O continente grande é uma cena Continente com a chave nova `MapData.gradeDoContinente`, e não uma cena normal maior.** O `continente?: true` de hoje (`types/map.ts:268`, o tipo de mapa Continente: pino no lugar da ficha, relevo, caravana) não muda: vai ao jogador e é lido em `mapFactory`, `mapFile`, `marcadorDeContinente` e outros.
   Como os dois convivem: o mapa com `continente: true` ganha a grade como opção ("Chão por bioma, até 1000x1000"); sem a grade, fica igual a hoje. A grade só vale com `continente: true`; fora dele, o leitor tolerante a ignora com aviso. O tipo `GradeDoContinente` mora em `types/mapa/continente.ts` (novo); a fachada `types/map.ts` recebe só a linha da chave no `MapData`, sem tipo nem lógica.
   O teto de 500 casas (`MAP_SIDE_MAX`, `lib/mapFactory.ts:383`) continua para o resto; com a grade, vai a 1.000. Ele tem chão próprio: uma grade de bioma por bloco de 4x4 casas (250x250 = 62.500 bytes, com RLE no arquivo), pintada em ladrilhos. Lá não há parede, sala, água, gás, gente de fundo nem chão Meio-Termo. Por quê: a otimização de 200x200 mostrou que o chão pintado na CPU cresce com o mapa (`pintarLinhas`, 712 ms/s a 200x200). Um continente com as ferramentas da cena normal não cabe no orçamento.
8. **A cidade no continente é um pino de viagem com o campo novo `cidade`** (o id da cidade). O destino é a cena principal da cidade, e o pino par fica na porta da cidade. Por quê: o pino de viagem já tem ida e volta, o par, a transição, o "pede ao mestre" e o recorte pela névoa. A posição da cidade mora só no pino; o registro da cidade não guarda x e y.
9. **Orçamento de gente: o teto de 80 (`TETO_DE_GENTE_POR_CENA`) não muda.** O que muda é a repartição: quando passa de 80, a cota vai primeiro para as áreas perto do centro da vista do mestre e das fichas de jogador, refeita no máximo a cada 500 ms. Por quê: o mestre está a 16,8 ms de 17 com 80 figurantes, 30 fichas e 5 jogadoras, e não há folga para mais bonecos.
10. **Os eventos (feira, toque de recolher, incêndio, festa) são da cidade e são calculados na hora de ler**, como no `efetivo` do protótipo. O dado base nunca muda, e desligar o evento devolve tudo como estava.

## Etapas (cada uma cabe num dia; "pronto quando" é verificável por outra pessoa)

**E0. Contrato (um escritor só por vez, partido por versão; a tabela está no `PLANO.md`).** Cada versão traz só os campos dela, na 1ª onda dela.
- No contrato da V4: `types/populacao.ts` (novo: Cidade, Zona, UsoDaZona, Consultado, EventosDaCidade; o `PadraoDaZona` já veio na V1, em `types/mapa/epoca.ts`); `types/mapa/vida.ts` (`AreaDeGente.zona`); `lib/adventure.ts` (`Adventure.populacao`); o tipo do Token (`censo`).
- No contrato da V5: `types/mapa/estabelecimento.ts` (novo) e a chave `estabelecimentos`.
- No contrato da V6: `types/mapa/continente.ts` (novo, `GradeDoContinente`); `AreaDeGente.mancha`; as chaves `gradeDoContinente` e `manchasDeGente` (uma linha cada no `MapData`); `Pin.cidade`.
- Cada chave nova do mapa entra como `fica` em `lib/nevoa/pacoteDoRecorte.ts`; o `continente: 'vai'` de hoje não muda.
- Pronto quando: `tsc` e guarda passam e ficam verdes `lib/mapFile.legacy.test.ts` (mapa antigo, inclusive um de continente, abre igual), `lib/mapFile.persistencia.test.ts` e `lib/campanhaInteira.idaEVolta.test.ts`.

**B1. Regra pura do censo e da zona.**
- Arquivos: `regras/populacao/censo.ts` (porta do `censo.js`: hash, sorteio, pessoa, consultar, lembrar, lembranças, esquecer, salvar e ler), `regras/populacao/zonas.ts` (os 10 usos e 3 padrões, com fazer, % por hora, ofícios medievais e modernos, roupa e moradores por casa), `regras/populacao/leitor.ts` (leitor tolerante), `regras/CLAUDE.md`.
- Pronto quando: há 2 testes verdes, (a) mesma semente, mesma pessoa; 2ª consulta não duplica; a memória volta na sessão seguinte; o disco não guarda nome e (b) campo torto sai com aviso e o resto vale. O `tsc` e a guarda passam.

**B2. O dado na campanha e a sessão.**
- Arquivos: `stores/aventura/fatiaDaPopulacao.ts` (novo, com desfazer), `stores/aventura/estado.ts`, `stores/persistenciaDaAventura.ts`, `doApp/salaDoEditor.tsx` (sobe a sessão no "Abrir sala" sem retomar), `lib/campanhaInteira.idaEVolta.test.ts`, `stores/CLAUDE.md`.
- Pronto quando: o teste da campanha inteira grava uma cidade com 2 zonas e 3 consultados, fecha, reabre e confere tudo; abrir sala nova sobe a sessão e retomar não sobe.

**B3. A aba População.**
- Arquivos: `stores/livroDoMestreStore.ts` (página `populacao`), `components/livro/LivroDoMestre.tsx` (entre DOCS e Roteiros), `components/populacao/` (novo: PaginaPopulacao, ListaDasZonas, CensoDaCidade, `rotulosDaPopulacao.ts`, `populacao.css`).
- A aba mostra: as cidades; as zonas, cada uma com uso, padrão, % por hora e o que fazem; "5.000 moradores · N com nome"; a lista dos consultados com "Achar"; e a sessão.
- Pronto quando: uma jornada só de cliques (1 spec, vermelha antes) abre a aba na ordem Ficha, Cena, Aventura, Acervo, DOCS, População, Roteiros, cria uma cidade e uma zona Porto pobre, e o arquivo gravado tem as duas.

**B4. O pincel de zona nas salas e o cartão como atalho.**
- Arquivos: `regras/populacao/efetivo.ts` (o que vale agora: área, depois zona, depois estabelecimento, depois eventos, com o porquê), `lib/vida/gente/area.ts` e `gente/lugar.ts` (leem a zona pelo efetivo), `gente/aparencia.ts` (o padrão entra no número do fio, acima da faixa de hoje, então o número antigo continua igual), `types/tools.ts` e o gesto no `pixi/canvas/ponteiro/` (a ferramenta Zona: clique ou arrasto sobre salas, com Ctrl+Z da pincelada inteira), `components/gente/GenteDaSala.tsx` (mostra "Zona: Porto · pobre" e edita a MESMA zona, avisando "muda N áreas").
- Pronto quando: pintar duas salas de Porto muda a roupa e a % das duas; mudar a % no cartão de uma muda a outra; sala sem zona fica como hoje ("Só esta área"); o `tsc` passa.

**B5. O pincel livre na rua aberta (o de maior risco em B).**
- Arquivos: `regras/populacao/mancha.ts` (as casas pintadas viram uma mancha, guardada com RLE), `lib/vida/sala.ts` (área sem sala: a borda é a mancha e as paredes de sempre), `lib/vida/gente/passo.ts`.
- Pronto quando: a gente da mancha passeia por 60 s num teste com semente fixa sem entrar em sala nem cruzar parede (1 teste, com robô de 200 passos), e a dica do pincel diz por que uma casa dentro de sala não aceita.

**B6. O estabelecimento e a equipe.**
- Arquivos: `regras/populacao/estabelecimento.ts` (as funções: taverna, ferraria, templo, loja, estalagem, peixaria, quartel, e as modernas que a parte C trouxer; a leitura dos móveis pelo tipo do catálogo, reaproveitando `lib/vida/jeitos/moveis.ts`; a equipe sugerida), `stores/mapa/fatiaDoEstabelecimento.ts`, `components/populacao/CartaoDoEstabelecimento.tsx` (dono do censo, horário, fila, preço, boato), `lib/vida/gente/virarFicha.ts` (o "Pôr a equipe" com jeito e `censo`).
- Pronto quando: a taverna com horário Dia 0 fica vazia de Dia e cheia de Noite; o "Pôr a equipe" cria 3 NPCs que fazem o dia deles; e o teste de segredo (bloco novo em `net/hostSession.vidaSecreta.test.ts`) mostra que nada do estabelecimento vai ao recorte.

**B7. "Falo com aquele ali" pelo censo.**
- Arquivos: `lib/vida/gente/virarFicha.ts`, `components/gente/faloComAqueleAli.ts`, `components/populacao/CartaoDaPessoa.tsx` (retrato, nome, ofício, casa, jeito, "O que vai lembrar desta sessão", "Tirar do censo").
- Pronto quando: numa jornada só de cliques, falar com um figurante, escrever a memória, fechar a sala, abrir sala nova e clicar no mesmo lugar mostra a mesma pessoa com "Lembra: ... (sessão 1)".

**B8. Orçamento, eventos e lista da cidade.**
- Arquivos: `stores/vidaStore.ts` (a repartição pela vista), `components/populacao/EventosDaCidade.tsx`, `components/populacao/ListaDaCidade.tsx` (filtro Dia/Tarde/Noite, "Ir", Esc devolve o foco), `components/gente/GenteNoMapa.tsx` ("77 na tela (máx. 80) · 206 na cidade" e "Os outros 129 estão em prédio fechado ou fora da vista").
- Pronto quando: a cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts`, veja o `PLANO.md`) com a Feira ligada fica na cota (B 0,5 ms no mestre; bytes da `vida` até a base mais 10% na jogadora), nenhuma tarefa longa de 200 ms ou mais, e a conta da tela fecha.

**D1. Medir antes (meio dia).** Monta o continente sintético de 1.000x1.000 no `client/desempenho/mapa-grande.spec.ts`, com o teto levantado só no harness. Lista quem varre `width × height` ao abrir: exploração, malha do caminho, água, gás, perigo e minimapa.
- Pronto quando: `docs/desempenho/continente/medida.json` traz o tempo de abrir, o p95 do pan e os MB da GPU, mais a lista do que trava.

**D2. O tipo continente e a grade de bioma.**
- Arquivos: `regras/continente/bioma.ts` (os biomas mar, planície, floresta, montanha, deserto, neve e pântano; estrada e rio como linhas; RLE; leitor tolerante), `lib/mapFactory.ts` (`MAP_SIDE_MAX_DO_CONTINENTE = 1000`, só com `continente: true` e a grade), `screens/NewDungeonMap.tsx` ("Criar continente grande", que liga os dois), `lib/doMapFile/`.
- Pronto quando: cria um continente de 1.000x1.000, salva, fecha e reabre igual; o arquivo fica abaixo de 200 KB com o continente pintado à mão; `lib/mapFile.legacy.test.ts` ganha o caso "mapa antigo de continente (`continente: true`, sem grade) abre igual, byte a byte"; o teste da campanha inteira passa.

**D3. A pintura por região.**
- Arquivos: `pixi/continente/` (novo: ladrilhos de 32x32 blocos, 2 níveis de detalhe, cache com teto e só os ladrilhos na tela), o pincel de bioma, e a barra de ferramentas restrita no continente (bioma, estrada, rio, cidade, ficha, pino, texto).
- Pronto quando: as regras do `docs/desempenho/limites.json` (F1 textura: até 200 MB e lado até 4.096 px; F7 pan e zoom: p95 até 20 ms) passam no continente cheio.

**D4. A névoa grossa e o recorte.**
- Arquivos: `lib/exploration.ts` (célula mínima por bloco no continente: 62.500 bits, cerca de 8 KB no fio), `lib/nevoa/` (fase do continente: o bioma vai só nos blocos explorados), `stores/vidaStore.ts` (o relógio da gente não liga no continente).
- Pronto quando: o teste de segredo mostra que o jogador recebe só os blocos explorados e só os pinos de cidade à vista, e que a mensagem cabe em 16 KB.

**D5. Cidade no continente.**
- Arquivos: `types/mapa/pinos.ts` (`Pin.cidade`), o painel do pino ("Abrir a cidade", "Criar cidade aqui": cria o registro e uma cena de 120x120 com o pino par), e a aba População (a cidade mostra "no continente X").
- Pronto quando: uma jornada só de cliques marca a cidade, abre a cidade, volta pelo pino par e encontra a mesma cidade com as mesmas zonas.

## O que anda em paralelo (no máximo 3 escritores, em caminhos disjuntos)
- O contrato de cada versão (E0 partido) vem primeiro e sozinho na onda dele, porque é o único que mexe em `types/map.ts`, `pacoteDoRecorte.ts` e `lib/adventure.ts`.
- Depois do E0, há duas trilhas: B (`regras/populacao/`, `components/populacao/`, `lib/vida/gente/`) e D (`regras/continente/`, `pixi/continente/`, `lib/mapFactory.ts`). Dentro de cada trilha, em sequência: B1 › B2 › B3 › B4 › B6 › B7 › B8, e D1 › D2 › D3 › D4 › D5. O B5 entra depois do B4.
- Com a parte A, quem é dono de cada coisa: a parte A é dona de `FAZERES_DA_GENTE` (ela acrescenta `senta`) e da fachada, que lê `zona.padrao` e `estabelecimento.funcao/nome` para a placa. Esta parte só lê. `lib/vida/sala.ts` (B5) e a cadeira da parte A não andam ao mesmo tempo.
- Com a parte C, quem é dono de cada coisa: a parte C é dona do catálogo moderno e do filtro de época do painel Objeto. Esta parte guarda `Cidade.epoca` (medieval ou moderna) só para os nomes, os ofícios e a roupa do censo, e mapeia os móveis modernos (balcão de loja, mesa de escritório) para "o que fazem" quando a parte C publicar os tipos.

## Riscos e como aparecem cedo
- **O orçamento de 17 ms estourar.** Aparece no B8, no harness 80/30/5. Regra: nada novo por quadro. O efetivo é calculado quando algo muda e guardado por área e hora; a repartição roda no máximo a cada 500 ms.
- **Rosto que muda sozinho** (repartição do censo ou troca de uso). Aparece no teste (a) do B1, que deve incluir "trocar o uso não muda nome nem ofício de quem já foi consultado".
- **O continente travar no abrir**, por algo que varre um milhão de casas. Aparece no D1, antes de qualquer tela; tudo o que aparecer na lista ganha um desvio por `gradeDoContinente` no D2 (nunca por `continente: true`, que o continente pequeno de hoje usa).
- **O pincel livre deixar a gente atravessar parede.** Aparece no robô do B5. Se não fechar em um dia, o B5 sai da entrega e vai para o PEDIDOS como pendência, sem corte em silêncio.
- **A sessão subir à toa** (sala aberta só para testar). Aparece no uso; o campo de número na aba corrige.
- **O `adventure.json` inchar.** Teto de 2.000 consultados por cidade e 140 letras por memória, com aviso na aba a partir de 1.800.

## O que vai ao jogador pela rede e o que nunca vai
- **Vai:** a posição de cada figurante à vista, recortada pela névoa, com o número da aparência (que agora carrega o padrão). Vai a ficha da equipe, como qualquer ficha de NPC à vista. No continente, vão os blocos de bioma já explorados e os pinos de cidade à vista, com o rótulo que o mestre escreveu. A placa da fachada é da parte A e só vai quando a fachada está à vista.
- **Nunca vai:** a chave `populacao` inteira (cidades, zonas, censo, nomes, memórias, sessão, eventos); quantas pessoas há na cidade ou numa sala; `MapData.estabelecimentos` (dono, preço, boato, horário, fila); `manchasDeGente`; `AreaDeGente.zona`; `Token.censo` e `Token.vida`; o bioma de bloco não explorado; e o pino de cidade oculto. As três chaves novas do mapa (`estabelecimentos`, `manchasDeGente`, `gradeDoContinente`) entram como `fica` em `CHAVES_DO_RECORTE`, e o `Record<keyof MapData>` faz o `tsc` cobrar quem esquecer. A `gradeDoContinente` sai do `fica` só na D4, recortada pelos blocos explorados.

## Perguntas abertas (com a recomendação)
1. Fonte da sessão: "Abrir sala" sem retomar sobe o número; a aba tem um campo para corrigir. **DECISÃO DO CLAUDE.**
2. "Pôr a equipe" cria NPC da Rotina de verdade, ligado ao censo por `Token.censo`. **DECISÃO DO CLAUDE.**
3. Onde mora cada dado: na campanha ficam cidade, zonas, censo, eventos e sessão; no mapa ficam a zona da área (só o id), o estabelecimento, as manchas da rua e o continente. **DECISÃO DO CLAUDE.**
4. Mapa solto, sem aventura: sem cidade, e o cartão da gente funciona como hoje ("Só esta área"). **DECISÃO DO CLAUDE.**
5. Moradores da cidade: 5.000 de fábrica, editável de 100 a 50.000; o número fica fixo em cada zona ao nascer. **DECISÃO DO CLAUDE.**
6. Uma cena pertence a no máximo uma cidade; a lista mora em `Cidade.cenas`. **DECISÃO DO CLAUDE.**
7. Viagem pelo continente com tempo de estrada e encontro no caminho: fica de fora desta entrega (não foi pedida). Entra no PEDIDOS como ideia para o dono confirmar. **DECISÃO DO CLAUDE.**
8. Os usos `campo` e `serviço` foram acrescentados por conta própria. O dono pode tirar. **DECISÃO DO CLAUDE**, anotar no PEDIDOS.
