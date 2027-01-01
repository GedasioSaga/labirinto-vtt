# O Construtor de cidade dentro do programa

Uma mecânica só no lugar de Bairro, Zona e População: desenhar a forma do bairro, puxar a rua, clicar na casa e em quem mora nela, e
mudar tudo depois. Vem do protótipo aprovado (`docs/design/construtor-a/`). Entra em sete partes, uma por pull request. O Construtor cresce
ao lado do que existe, e os botões antigos só saem na última.

| Parte | O que entrega | Estado |
|---|---|---|
| A | Este plano | feito |
| B | A conta pura em `client/src/regras/construtor/`, igual ao protótipo, e a cidade de hoje entrando e saindo dela | feito |
| C1 | O chão da ferramenta, sem tela: arquivo (formato 82), o desenho do que o mapa não sabia guardar, a conta no worker, os gestos e a seleção na store | feito |
| C2 | A ferramenta Cidade vira o Construtor: barra, gavetas, ficha, barrinha, alças, rascunho do gesto; os nomes que a jogadora conhece | feito |
| C3 | O uso: cada ferramenta do Construtor usada com a mão, a gaveta mais baixa, a pintura do meio da vista para fora | feito |
| D | A gente: moradores, ofícios, horários, lojas e NPC na mesma ficha; gente na rua; Vistas | feito |
| E | Água e muros por pontos: rio, lago, canal, costa, cais, píer, quebra-mar e muralha, com ponte e portão sozinhos, torre, portão e canhão um a um, e a Seta que leva ao Construtor (formato 90) | feito; o peso com milhares de casas está por medir no PC do dono |
| F | Cidade pronta: todos os tipos e formatos de hoje como ponto de partida, editáveis depois | |
| G | Saem os botões Bairro e Zona e a página População; a busca de ferramenta leva ao Construtor | |

## O modelo de dados

Um registro por coisa que o mestre mexe, em nove tabelas (`regras/construtor/tipos.ts`), em casas da grade da cidade: `aguas`, `obras` (cais,
píer, quebra-mar), `muros`, `zonas` (com contorno é bairro; sem contorno, só beira pintada), `ruas`, `areas` (praça, plantação), `casas`,
`plantas` e `npcs`. Lote, quarteirão, contorno suave e morador **não são gravados**: saem de conta, e por isso voltam iguais no desfazer. Da
pessoa só fica gravado o que ele mudou. Quem manda em quem: água > forma do bairro > rua > lote > casa > pessoa.

**Onde mora no arquivo (parte C):** `MapData.cidade.construtor = { dados, elo, marca }`, só do mestre, no formato 82. As casas, ruas, águas e
muralhas de hoje continuam no mapa, escritas a partir dele: o desenho, as paredes, a gente da rua, o mapa do mundo e o recorte da jogadora
seguem lendo o que já leem. `elo` diz que registro é que peça. `marca` é o resumo da cidade da última vez que os dois combinaram: se outra
ferramenta mexeu no mapa depois, o Construtor lê o mapa de novo e mantém, pelo número, o que só ele sabe de cada registro que sobrou.

## Como cada dado de hoje entra e sai

`deHoje.ts` faz a ida, `paraHoje.ts` a volta. Regra da volta: **o que ele não mexeu continua a mesma peça**; do que mexeu, só muda o campo
mexido. Nada mudou, o mapa é o mesmo objeto. Ao abrir nada nasce: o lote sem casa entra como "vazio de propósito".

| Hoje | No Construtor | O que fica guardado no mapa sem ser lido |
|---|---|---|
| `BairroDoMapa` | zona com contorno, mesmo número | `vazios`, campo em volta, classe |
| Zona da População ligada ao bairro | o tipo do bairro, pessoas por casa, riqueza | a zona inteira (some na G, convertida na D) |
| `CasaLeve` | casa, mesmo número; a medida e a cor livres viram números acima dos da lista | nada |
| Casa aberta (sala de verdade) | casa trancada: ela só anda depois de fechada | a sala, os móveis, o que a mesa já viu |
| Casa em cima de ponte | não entra: nasce e sai com a ponte | a casa |
| Caminho com material | rua; a do bairro que ninguém mexeu leva o dono em `da` | material que a cidade não calça |
| Ponte de casas, balsa, barco | travessia automática, até ele escolher outra | a travessia de hoje |
| Cais, píer, quebra-mar | obra | trechos e lanternas, refeitos na volta |
| `MuralhaDoMapa` | muro, mesmo número | degrau; peças, portões e portas refeitos na volta, e a porta guarda o estado |
| Rio, lago, mar | água; cada ilha e cada lagoa do mar é uma forma por cima | cor, ondas, areia, correnteza, barcos |
| Praça do bairro | praça; puxar anda e cresce com as lajes e as peças | as peças dela |
| Moinhos, monumentos, aquedutos, estilo, terreno em volta, luzes, cor da hora | não mudam na B; entram na ficha da cidade na F | tudo |
| Consultados, memórias, eventos, festas, toque de recolher, lojas, onde cada um está | continuam na População até a D | tudo |

**O que o mapa de hoje ainda não sabe guardar** volta na lista `soNoConstrutor`, para ninguém perder em silêncio: beira só pintada, praça e
plantação desenhadas, planta plantada, NPC. Desde a C1 a praça, a plantação e a planta são desenhadas no mestre e na jogadora a partir de
`construtor.dados` (`regras/construtor/quintal.ts`), como quintal da cidade: ela recebe só o pedaço que já viu, sem número nem nome. NPC fica
para a D.

## O que ele mexe à mão sobrevive ao refazer

1. A casa que nasceu sozinha cede. Mexida (mover, puxar, pintar, andar, nome, gente) fica `mao`: dá um passo ao lado se preciso.
2. Trancada não sai do lugar: o gesto que precisa dele não acontece, e a tela diz qual casa segurou.
3. Casa apagada deixa o lote vazio, até "Encher vazios".
4. Árvore plantada à mão segura o lote; a da mata sai do caminho.
5. Rua, contorno ou água mexida deixa de ser de quem a criou: refazer o bairro não a leva.
6. Nome só o que ele escreve. Sem nome, a ficha diz o que é e o mapa não mostra nada. Morador nasce com nome, e há botão para trocar.

## O que vai para a jogadora

Nada novo na mensagem: `casasVistas`, `quintalVisto`, as ruas e as águas que ela já viu, pelo recorte que existe. `cidade`, com `construtor`
dentro, nunca sai do mestre. Bairro, tipo, dono, ofício, morador e nome escondido não vão, nem por id, contagem ou ordem: o id da casa é o
lugar dela, e os da rua e da água nova são resumos do número, e não o número. Nome de rua, bairro, praça ou porto só vai com a chave
"A jogadora conhece", desligada de fábrica, e só do que ela já viu: `nomesVistos` no mapa do recorte (`lib/nevoa/nomesParaJogador.ts`). A plaquinha
fica no meio do pedaço que ELA conhece, para não contar o tamanho nem o meio do bairro. A TV da mesa recebe o mesmo.

## A tabela do protótipo, linha por linha

| Função, como no protótipo | Parte |
|---|---|
| Bairro por forma: à mão, pincel, retângulo, círculo, ponto a ponto, quarteirão | C |
| Zona em lugar sem rua abre as ruas sozinha | C |
| Pintar só a beira da rua ("Só pinta") | C |
| Como as ruas nascem: torto, grade, anel, sem ruas | C |
| Casas tortas e beira arredondada, antes e depois | C |
| Contorno que se puxa; losango cria ponto; dois cliques ou botão direito tiram; Shift reto | C |
| Mover e girar com alça em tudo que tem pontos | C (casa, rua, bairro), E (água, obra, muro) |
| Aumentar e Diminuir com pincel ou forma | C |
| Refazer, Copiar, Apagar o bairro | C |
| Deixar vazio; "Encher N vazios" | C |
| Um pedaço diferente dentro do bairro, pintando ou desenhando | C |
| Clicar de novo pega o quarteirão, e depois a casa | C |
| Encher só este quarteirão com outra coisa | C |
| Trilha Bairro, Quarteirão, Casa no alto da ficha | C |
| Barrinha ao lado do escolhido (a mesma do relevo e da caverna, quando estiver na main) | C, E |
| Rua, casa e praça dentro da forma: as ruas de dentro abrem lugar | C |
| Um estilo e uma cor por bairro, quatro estilos | C |
| Riqueza e perigo por bairro | D |
| Pessoas por casa, ofícios, horários | D |
| Árvores no quintal; tamanho da planta de 50% a 260%; tirar só um tipo (Verde) | C |
| Rua: largura e chão separados | C |
| Ponte com torres; ponte onde a rua cruza a água | E |
| Casas ao puxar rua fora de bairro: tipo, lado, "Nada" desliga | C |
| Dividir no clique, juntar, apagar trecho | C |
| Muralha: grossura, torre a cada N, fechar a volta; portão onde a rua cruza | E |
| Casa: puxar os lados; Menor e Maior | C |
| O que funciona na casa: lista de lojas, ao pôr e depois | C (ficha), D (loja da População) |
| Cor livre do telhado, e a paleta | C |
| Virar para a rua: ao arrastar e no botão | C |
| Pincel de gente e contador por casa | D |
| Trocar o nome do morador: escrevendo e no botão | D |
| Pincel de apagar: plantas, casas ou os dois, nas seis formas | C |
| Ofícios que faltam: etiquetas no alto que põem a peça na mão, e lista na ficha | D |
| Placar com quem mora e quem trabalha | D |
| Vistas de cor no canto e na gaveta | D |
| Ficar na mão, com chave por ferramenta | C |
| Convite no mapa vazio | C |
| Letras V B U C A M G P X, e números; Ctrl+D; Backspace tira o último ponto | C |
| Ver como jogadora; "A jogadora conhece este bairro" | C |
| Nome de água, muralha, cais e praça, vazio até ele escrever | E (praça na C) |
| Cidade pronta em três tamanhos, estilo e semente; os tipos e formatos de hoje | F |
| Guardar sozinho e em arquivo | C: é o salvar do programa; o arquivo solto da cidade entra na F |

## Contas a pagar em cada parte

- **C1 (paga).** O leitor do arquivo aceita a medida, a forma e a cor livres. O pintor tem as formas de telhado que só o Construtor tem, a cor
  livre e o estilo por bairro. Ida, gesto e volta correm no worker da cidade, que guarda a cidade aberta entre um gesto e outro. Medido com
  3.466 casas: abrir 1,3 s e cada gesto 0,13 a 0,38 s, tudo fora da tela; na tela, 17 ms para mandar a cidade uma vez, até 31 ms para receber
  os dados dela e menos de 2 ms por gesto. A campanha inteira de ida e volta tem uma cidade do Construtor.
- **C2 (paga).** A tela em `client/src/components/construtor/`: o rascunho na hora sai de `esperando`, e a tela por cima do mapa corre fora do React. A
  chave "A jogadora conhece" vale para bairro, rua, praça e plantação.
- **D (paga).** Cada pessoa tem um lugar só. Bairro ligado a uma zona da População: a pessoa é a do censo, e o que muda nela mora na campanha
  (`Cidade.mudados`). Bairro sem zona: ela sai da conta do Construtor, e o que muda mora em `casa.pessoas`, no mapa. Quem mora em que casa é
  sempre do mapa, e a casa de quem o grupo já consultou guarda os números da família ao abrir. Formato 86 só quando há dado novo de gente.
- **E (paga).** O rio da cidade vai a 60 casas de largura, e a largura é uma só do começo ao fim: um rio que alarga no meio ainda não há. A rua
  que já cruzava a água antes só ganha ponte quando ele mexe nela ou na água. A costa se puxa pela conta da costa (`fazerNaCidade`), que já leva
  areia, obra e casa: continente só se puxa; ilha também se leva, gira e apaga. O canhão é o objeto do catálogo, e o muro só guarda onde ele está.
  Ficou por fazer: medir o peso no PC do dono com 3.000 casas (só há a medida do GitHub, sem placa de vídeo: 250 ms puxando o rio e 396 ms ao
  soltar, e a muralha nunca foi medida); a largura que muda ao longo do rio; e a Terra por cima do Mar desenhado à mão num mapa sem costa, onde
  a beira se puxa pelos pontos. O cais e a ponte de pedra dos mapas antigos passam a mostrar a pedra de que são feitos, no lugar da tábua.
- **F.** As receitas de hoje escrevem a cidade no mapa e o Construtor a lê: nenhuma receita é reescrita.

## Decisões do Claude

- Três defeitos do protótipo foram consertados aqui e na cópia que gerou as marcas do teste: trocar o estilo do bairro estragava o telhado e os
  andares; a casa que mudava de tamanho perdia a chaminé e o sorteio; os cinco personagens de exemplo saíram, porque nada ganha nome sozinho.
- O bairro do protótipo sem contorno ("só pintado") não vira bairro no mapa de hoje: as casas dele vão, a beira fica no Construtor.
- A rua curva ganha pontos no meio quando o mapa e o Construtor fariam a curva de jeitos diferentes: sem isso a casa ficaria em cima dela.
- A casa de hoje que não dá para rua nenhuma (a do cais) entra como mexida à mão, para não sumir quando ele mexer ali perto.
- C1: a altura do telhado que só o Construtor tem vai até 5,5 casas: acima disso ele sairia da caixa que o palco repinta. A peça "torre" do
  protótipo é a torre em ruína do programa, e a pedra grande é o rochedo que já existe: o quintal não tem essas duas imagens.
- C1: a casa vestida à mão vence o estilo branco da cidade, nas duas telas.
- C1: o asfalto do Construtor é o "Asfalto com óleo" que o programa já tem; o catálogo não tem o do protótipo.
- C1: o gesto que passa do teto de 10 mil casas é recusado inteiro, com a frase que a cidade já usa.
- C2: o botão Cidade abre o Construtor; o cartão de antes, com todos os tipos e formatos, é o botão "Cidade pronta" na barra, no convite e na ficha.
- C2: as letras V B U C P X do protótipo já são de outras ferramentas do programa, e ficam com elas. Aqui valem 1 a 6, R, Ctrl+D, Ctrl+C, Ctrl+X,
  Ctrl+V, Delete, Enter, Backspace e Esc.
- C2: com a Cidade na mão, a barra de atalhos do mestre se esconde, para o mapa não ficar tapado.
- C2: o nome sai na mesma plaquinha dos monumentos. No mestre, o nome que a jogadora não conhece fica esmaecido.
- C3: o losango no meio da rua põe o ponto onde a mão soltou; antes ele entrava na linha e a rua não dobrava.
- C3: a gaveta se arruma em colunas e vai até um terço da tela; o que não cabe rola dentro dela.
- C3: a cidade se pinta do meio da vista para fora, com o telhado antes do chão em cada lugar, e quem conta e quem pinta aquecem ao pegar o botão Cidade.
- C3: o lado esquerdo e o direito da rua são os de quem anda do começo ao fim dela; antes os dois nomes estavam trocados.
- C3: um clique parado no losango não põe ponto: era um passo do desfazer que não mudava nada à vista.
- C3: quando há mais para rolar na gaveta, a beira dela se apaga, embaixo e do lado.
- C1: se a conta quebrar, o gesto é recusado com uma frase, nada muda no mapa e o próximo gesto relê a cidade.
- D: o bairro ligado continua com as pessoas do censo. Converter tudo trocaria o nome de todo morador não consultado que o mestre já leu.
- D: o Ctrl+Z de uma mudança numa pessoa do censo usa a ordem que `stores/desfazerDaPagina.ts` já guarda, com a Cidade na mão. Fora da
  ferramenta ela volta pelo botão Desfazer da página População.
- D: o número de moradores da zona segue fixo. Faltou gente, o pincel recusa com a frase. Morador de bairro ligado só muda para casa da mesma zona.
- D: no bairro ligado, a riqueza é o padrão da zona em três níveis e o trabalho é o uso dela: os dois gravam na População.
- D: o NPC solto é a ficha comum do mapa (`Token.npc`), nasce sem nome para a jogadora e segue a regra de toda ficha.
- D: o ponto da loja nasce secreto e sem nome, na porta, na primeira vez que ele abre a loja da casa.
- D: a gente na rua é a área pintada que já existia, feita das ruas e praças do bairro, e desligada de fábrica.
- D: a gaveta Gente entra depois de Prédios. Verde, Chão e Apagar passam para as teclas 6, 7 e 8, e Vistas fica na 9.
- D: Ofício e Tipo de casa são duas vistas; no protótipo eram uma só, "Trabalho".
- D: a cópia de uma casa nasce com outra gente e com a mesma loja: seriam as mesmas pessoas em dois lugares.
- D: trocar a aparência muda só a casa. Quem mora, quantos são, os andares e o que funciona nela continuam.
- D: o lugar de quem saiu de uma casa fica vago para sempre: aumentar "Quantos moram" traz gente nova, e não a pessoa que foi levada.
- D: a casa guarda qual é o ponto da loja dela, e ele anda e gira com ela no mesmo Ctrl+Z. A loja que ele levou para longe da casa fica onde
  está, e a da casa apagada continua no mapa.
- D: a família de quem o grupo conhece vai com a casa para fora do bairro e para bairro de outra zona. A ficha diz de que zona ela é.
- D: a loja que ele põe numa casa do bairro ligado dá o ofício ao primeiro adulto dela que o grupo ainda não conhece. A loja que a casa sorteou
  não muda ninguém. O ofício entra no censo quando ele muda a pessoa ou a põe na rua; até lá a lista da População mostra o de antes.
- D: quantos por casa num bairro ligado vale enquanto a zona contar o mesmo número: o mapa de antes abre com as mesmas famílias.
- D: não há botão "Pôr morador": o + de "Quantos moram" faz isso.
- D: com as gavetas Gente e Vistas a barrinha do escolhido não aparece: ela tapava a casa vizinha, com o Apagar em cima dela.
