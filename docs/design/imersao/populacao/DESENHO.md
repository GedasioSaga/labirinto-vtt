# Protótipo: População (Pop.) e salas que parecem prédios

Pedidos do dono em 17/12, às 21:37 e às 21:41 (PEDIDOS.md, commits df8dc82 e 426f33a). Este protótipo segue o veredito do conselho: a complexidade mora no dado, isto é no censo e no que o mestre escreve, e não numa simulação.

**Como abrir:** dê dois cliques em `index.html`. Não precisa de servidor nem de instalar nada. A tela inicial abre com o bloco **Como testar**: 5 passos, as 3 perguntas para o dono e o aviso da próxima peça (o andar de cima por dentro, se o dono quiser).

A faixa "Experimente" no topo leva direto a cada situação:
- Como testar (reabre o roteiro)
- A cidade inteira (volta ao começo da cidade)
- Taverna por dentro
- Bia entra na taverna
- Prédio de 8 andares no meio da rua
- Cidade em branco
- Noite
- Feira
- Incêndio
- Jogadora na rua
- Como é hoje
- Próxima sessão

**Volta 2 (17/12, depois do conselho):** ficha nunca tapada, arraste de ficha pelo mestre, cidade em branco, estabelecimento já configurado e o painel seguindo a sala, tela da Bia sem o painel do mestre, contas que fecham e sem jargão, e o roteiro "Como testar".

## As peças

| Peça | O que faz no protótipo | Onde |
|---|---|---|
| Aba **População** | Fica no livro do mestre, entre Docs e Roteiros, com o nome por extenso. É da campanha (Vila do Vau), não do mapa. Ficha, Docs, Roteiros e Acervo aparecem desligados, com o motivo escrito no título | `livro.js` |
| **Pincel de bairro** | Seis bairros: Mercado, Porto, Templo, Quartel, Nobreza e Favela. Cada pincelada define a roupa (paleta), o que fazem (passeia, assiste, trabalha, faz fila) e a % por hora (Dia, Tarde, Noite). Aceita clique ou arrasto sobre salas e ruas. Ctrl+Z desfaz a pincelada inteira | `app.js`, `mapa.js` |
| **Pincel livre de casas** | Só funciona na rua aberta, fora de sala. Cada casa soma 6 moradores ao censo do bairro dela. Passando o mouse, a dica diz por que um lugar não aceita casa | `app.js`, `mapa.js` |
| **Um dado, duas portas** | O cartão "Gente de fundo" da sala, na página Cena, mostra e muda o MESMO registro do bairro. O texto avisa quantas áreas a mudança atinge | `livro.js` |
| **Estabelecimento** | Sala com função: taverna, ferraria, templo, loja, estalagem, peixaria ou quartel. Já nasce com dono (uma pessoa do censo, trocável em "Outro"), horário (% da lotação em cada hora; 0 = fechado), fila no balcão com tamanho máximo, preço, boato e placa na fachada. Os móveis dizem o que a gente faz ali, e cada grupo de móveis liga e desliga: balcão vira fila, bancada e forja viram trabalho, mesa vira assistir. Os móveis também sugerem a equipe da Rotina de NPC (Guarda, Trabalhador, Vendedor, Morador, Bicho), e "Pôr a equipe no mapa" transforma essas pessoas do censo em fichas | `cidade.js`, `livro.js` |
| **Censo preguiçoso** | A cidade tem 5.000 moradores e ninguém tem nome até o mestre falar com ele. Cada pessoa sai da semente fixa `bairro:n`, e o mesmo lugar no mapa devolve o mesmo rosto. Só quem ganhou nome é guardado; o arquivo guarda os ids e as memórias, nunca os nomes gerados. O topo mostra "5.000 moradores · N com nome" | `censo.js` |
| **"Falo com aquele ali"** | Clicar num figurante abre o cartão dele: retrato, nome, ofício, idade, casa e jeito. Há um campo "O que vai lembrar desta sessão", com três atalhos. "Encerrar sessão" faz a pessoa voltar na sessão seguinte com a linha "Lembra: vocês pagaram a rodada (sessão 1)". "Tirar do censo" apaga a pessoa salva | `mapa.js`, `censo.js` |
| **Orçamento de gente** | Uma conta que fecha: "77 na tela (máx. 80) · 206 na cidade" e, embaixo, "Os outros 129 estão em prédio fechado ou fora da vista". Só aparece na tela quem está à vista: rua na tela, ou sala com o corte aberto. Prédio fechado mostra o número no telhado ("12 dentro"), e o cartão da sala diz a mesma coisa ("Agora (Dia): 12 pessoas aqui, 0 na tela"). Acima de 80, a cota se divide pelas áreas, com prioridade para o centro da vista | `gente.js`, `app.js` |
| **Eventos de um botão** | Feira (+% no Mercado e fila nas barracas), toque de recolher, incêndio (com "Onde") e festa. Cada um liga e desliga e tem um valor. Só mexem nos controles que já existem (lotação, % por hora, o que fazem) e dizem o porquê em "Agora: ..." | `cidade.js` (`efetivo`) |
| **Lista da cidade** | Bairros e estabelecimentos numa página só, com filtro Dia/Tarde/Noite e botão "Ir" para cada um. Esc fecha e devolve o foco; o Tab não sai da janela | `lista.js` |
| **Salas-prédio** | Campo Andares, de 1 a 8. Por fora: telhado, fachada que cresce com os andares, uma fileira de janelas por andar, porta no térreo, sombra que cresce com a altura, janelas acesas à noite e placa conforme a função. Por dentro: o telhado sobe e some, e a fachada desce até um toco de parede | `predio.js` |
| **Prédios nesta cena** | Cinco efeitos, cada um com chave e valor: altura por andar, sombra, janelas acesas, corte ao entrar e "figurante que entra abre o prédio". A situação "Como é hoje" desliga a altura e mostra o mapa como ele é hoje | `livro.js` (página Cena) |
| **Mestre / Jogadora na rua** | A tela da Bia não tem o painel do mestre: sem livro, sem censo, sem contas e sem desfazer. Ela vê só em volta dela, com os prédios fechados e nenhum figurante atrás deles. Quando ela entra por uma porta, o prédio abre para ela | `mapa.js`, `estilo.css` |
| **Ficha nunca tapada** | O prédio que está na frente de uma ficha fica translúcido (véu de 36%, entra em ~150 ms) e a ficha ganha um anel tracejado por cima de tudo. Vale para o mestre e para a jogadora | `mapa.js` (`cobre`, `veuDe`), `predio.js` |
| **Arrastar a ficha** | No modo mestre, com a ferramenta Olhar, o clique em cima da ficha pega a ficha (não o prédio nem o figurante). Arrastar move; parede, móvel e água não aceitam a ficha. Soltar dentro de um prédio abre o prédio e o painel passa a mostrar essa sala. Ctrl+Z devolve a ficha | `mapa.js` (`fichaEm`, `arrastarFicha`, `soltarFicha`) |
| **Cidade em branco** | Tira todos os bairros, a gente e as casas, e arma o pincel. Área vazia que recebe uma pincelada ganha lotação Média e a gente aparece. "A cidade inteira" devolve a cidade do começo | `app.js` |

## Decisões do Claude (o dono pode trocar)

1. **Projeção 3/4 de cima, com o chão no lugar.** O piso da sala fica onde está no mapa, a fachada sul sobe a partir da parede de baixo e o telhado flutua acima. Por isso a porta da fachada cai em cima da porta do mapa, e as fichas, a névoa e o clique continuam iguais. Os prédios se desenham por ordem de base (o que está mais ao sul fica na frente). O mestre vê silhuetas atrás dos prédios; a jogadora não vê ninguém ali.
2. **A lotação (Pouca, Média, Cheia) continua sendo da área, e o bairro guarda roupa, o que fazem e % por hora.** É a leitura literal do pedido: uma pincelada define essas três coisas. A lotação depende do tamanho do lugar, não do bairro.
3. **Área sem bairro tem registro próprio**, chamado "Só esta área", no mesmo formato do bairro. Por isso o cartão de hoje continua valendo para mapa sem bairro.
4. **Dentro de um estabelecimento, cada coisa vem de um lugar.** O horário dá a % da hora e vence o bairro: a taverna enche de noite mesmo com o Mercado a 10%. Os móveis dão a mistura do que fazem. O bairro dá a roupa.
5. **Eventos são calculados na hora de ler, como modificadores.** O dado base nunca é alterado, então desligar o evento devolve tudo como estava, sem precisar desfazer.
6. **O corte abre com três gatilhos:** "Ver dentro" do mestre, uma ficha que entra, e um figurante que entra. O terceiro vem desligado, porque com gente entrando toda hora o prédio pisca. Quando abre, fica aberto pelo valor, de 1 a 10 s. Para a jogadora, o "Ver dentro" do mestre não abre nada: ela só vê dentro quando a Bia está dentro.
7. **O corte dura 280 ms, com ease-out nas duas direções e pode ser interrompido.** O movimento é um decaimento até o alvo, que recomeça de onde parou. Desligado, a troca é seca. Em "Menos movimento", o telhado não sobe, só desbota; o fogo e as bandeirinhas ficam parados.
8. **Cada casa do pincel livre vale 6 moradores no censo.** Em área sem bairro, o censo usa o Mercado.
9. **Uma tela só, com a chave Mestre / Jogadora na rua**, no lugar de dois painéis. Assim o mapa fica grande, que é onde mora a peça nova.
10. **O dono do estabelecimento já nasce puxado do censo e conta entre os "com nome"**, porque o mestre o escolheu ao montar a cidade. "Outro" troca. "Pôr a equipe" não troca o dono.
11. **A ficha tapada deixa o prédio translúcido, em vez de esconder o prédio.** O prédio continua lá (o mestre vê o que tapa); a ficha fica achável pelo anel. Figurante atrás de prédio continua só silhueta para o mestre e some para a jogadora.
12. **O painel segue a sala da ficha.** Quando a Bia entra numa sala (andando ou arrastada pelo mestre), o livro mostra essa sala, com o estabelecimento no topo. No modo mestre só.
13. **Pintar área vazia dá lotação Média.** Sem isso, a cidade em branco pintada continuaria vazia, e o pincel pareceria não funcionar.
14. **A altura do andar é Baixa, Média ou Alta**, no lugar de um número em "casas".

## Números medidos

| Prova | Resultado | Comando |
|---|---|---|
| Regras do censo, em node | **5 de 5 passaram**: semente fixa, a 1ª consulta salva, a 2ª não duplica, a próxima sessão devolve a mesma pessoa com a memória (também depois de salvar e abrir) e o disco não guarda nome | `node provas/censo.test.js` |
| Travada, no Chromium 153 headless a 1920x1080 por 8 s, com 80 figurantes na tela (113 pedidos; 33 à vista ficaram de fora pelo teto), Feira ligada, taverna aberta e a cidade inteira na tela | **p95 do quadro 16,8 ms**, p50 16,7 ms, pior quadro 16,8 ms, **nenhuma tarefa longa** (a meta era nenhuma ≥ 200 ms). Volta 1: p95 16,8 ms, pior 33,3 ms | `node provas/medir.js` (grava em `provas/medida.json`) |
| Erros de console | Zero erros, em todos os passos dos prints (arraste da ficha e pinceladas feitos pelo mouse) e num roteiro de cliques (pincel com arrasto, Ctrl+Z, casa, equipe, função nova, incêndio, Esc na lista e no cartão, clique no figurante, clique na ficha sem trocar a sala escolhida, arraste da ficha e Ctrl+Z devolvendo a ficha) | `node provas/fotos.js` |

Os prints de layout ficam em `fotos/` (10, todos a 1920x1080):
- `01` a tela inicial, com o bloco Como testar
- `02` a Bia dentro do Caneco Torto, com o painel do Caneco (dono, horário, fila, boato); os vizinhos fechados por fora
- `03` a torre com 8 andares e a Bia atrás dela: a torre translúcida e a ficha com anel
- `04` e `05` o arraste da ficha, antes e depois (a Bia dentro da Ferraria, aberta, e o painel da Ferraria)
- `06` a cidade em branco com duas zonas de Mercado pintadas e a gente nelas
- `07` a tela da jogadora, sem o painel do mestre
- `08` a Feira, com o cartão Eventos
- `09` o Incêndio no Armazém
- `10` a conversa e a próxima sessão com a memória

O Chromium headless roda a 60 Hz e numa máquina rápida. Isso **não é** o app: lá o Pixi desenha e a ponte manda as posições para os jogadores.

## Onde o dado aparece

| Dado | Aparece em | Ainda não aparece em |
|---|---|---|
| Bairro | Mapa (tinta e etiquetas), aba População, cartão "Gente de fundo" da Cena, lista da cidade | Vista da jogadora, onde só se vê a roupa e não o nome do bairro |
| Pessoa do censo | Cartão da conversa, lista do Censo (com "Achar"), dono do estabelecimento, equipe no mapa, lista da cidade | Fichas, Docs, Roteiros e Lobby |

## O que fica para o programa de verdade

- O censo vai para `client/src/regras/`, como regra pura, igual no mestre e no jogador. O registro dos consultados entra no dado da campanha, e o teste da campanha inteira precisa cobrir isso.
- `genteDeFundo.ts` ganha `bairro` na área, e o bairro vira registro da campanha. O cartão de hoje continua; só passa a ler e escrever no bairro.
- A sala ganha `andares` e `variacao`. A fachada e o corte vão para o Pixi (`lib/telhado/` mais um módulo novo de fachada), com o liga/desliga e o valor de cada efeito no padrão dos efeitos do mapa.
- O mestre manda o corte para cada jogador conforme a ficha dele. O figurante continua andando só no mestre e chega ao jogador como posição.
- "Pôr a equipe" passa a criar NPCs da Rotina de verdade, com os papéis sugeridos, em vez das fichas soltas deste protótipo.

## Fora do artefato (decisão do dono)

- **Sessão:** este protótipo tem um botão "Encerrar sessão" próprio. Se o programa já marca o início e o fim da sessão (por exemplo, no Prelúdio ou nos Roteiros), a memória do censo deveria usar essa marca e não ganhar um segundo botão. Preciso que o dono diga qual é a fonte da sessão.
- **Equipe e Rotina de NPC:** "Pôr a equipe no mapa" encosta na Rotina de NPC, que já existe. O que é preciso decidir é se a equipe vira NPC da Rotina ou continua como figurante com nome.

## Ficou de fora, ou está fraco

- Fora desta versão, por escolha do conselho: trânsito, economia, crescimento. Quer de volta? (Também ficaram de fora: felicidade, medo, linha do tempo que mata NPC e jornal no Lobby.)
- Próxima peça, se o dono quiser: o andar de cima por dentro. O corte mostra só o térreo; o dono decide.
- Ficou de fora: as predefinições de fachada por função além da placa e da torre do templo.
- Fraco: a arte (prédios, rostos e figurantes) é desenhada por código e só segue o Meio-Termo de longe. Não é a arte do app.
- Fraco: a escala. O censo fica de pé até 5.000 pessoas porque só as consultadas existem, mas este protótipo tem 12 prédios. Ninguém mediu um mapa grande.
- Corrigido sem prova em print: o retrato agora segue o nome (homem sem cabelo comprido, mulher sem calva). Não conferi em print o rosto do Xavier da volta 1.
- Fraco: a projeção oblíqua resolve o prédio sozinho, mas não foi testada com salas coladas umas nas outras, com a parede de uma sendo a da outra.
