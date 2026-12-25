# Visuais dos puzzles: os próximos lotes

Ordem do dono em 24/12/2026, depois de ver os oito primeiros: "isso ficou muito bom, continue criando mais e mais, realmente não tem limites. quando não tiver ideia procure referencias na internet."

Não tem fim: sai um lote, começa outro, até ele mandar parar.

## O padrão, que ele aprovou

- Cada visual é uma máquina, uma porta ou uma mesa que se reconhece sem ler o título.
- O encaixe é uma parte da própria máquina (o eixo, o cano, o contato, a tranca), e não um buraco qualquer.
- Ao resolver, a máquina faz o que ela faz de verdade: a engrenagem gira, a água passa, a lâmpada acende. Cada visual tem a sua reação e o seu som.
- Meio-Termo, sem contorno preto, feito no Blender. O movimento sai do Godot.
- Puzzle que já existe não muda. O visual novo entra na lista e na sugestão pelo lugar.
- A imagem que chega ao jogador não conta a resposta.

## Como cada lote anda

1. Procurar na internet uma referência real de cada máquina: como ela funciona, que partes se mexem, que tamanho tem. Serve para a ideia e a medida. A arte é sempre própria, e nada de jogo ou de marca é copiado.
2. Fazer os oito, com a folha numerada e a folha do movimento, quadro a quadro.
3. Jornada por cliques: o mestre cria, o jogador resolve.
4. Outro agente confere.
5. As folhas são abertas na tela do dono.

## Lote 1: pronto e aprovado

Máquina de engrenagens, bancada de oficina, casa de máquinas, quadro de disjuntores, porta de aço, comporta, mesa de relojoeiro e porta de pedra.

## Lote 2: pronto, espera o sim ou não do dono

| # | Visual | O que se encaixa | Ao resolver | Referência |
|---|---|---|---|---|
| 9 | Farol | Três lentes de vidro nos olhos da lente grande | O relógio de peso roda, a lâmpada acende por dentro do vidro e o facho varre a noite | [lente de Fresnel, NPS](https://www.nps.gov/caha/learn/historyculture/fresnellens.htm), [Wikipedia](https://en.wikipedia.org/wiki/Fresnel_lens) |
| 10 | Planetário de mesa | Os planetas nos braços de latão | A manivela roda os braços, cada um no seu passo, até os três pararem na seta; o sol acende | [orrery](https://en.wikipedia.org/wiki/Orrery), [um de madeira, peça por peça](https://www.instructables.com/Wooden-Orrery) |
| 11 | Órgão de tubos | As bocas dos três tubos grandes | O fole enche em três bombadas, as torres acendem uma a uma e a rosácea se ilumina | [tubos](https://en.wikipedia.org/wiki/Organ_pipe), [mecanismo](https://www.yamaha.com/en/musical_instrument_guide/pipeorgan/mechanism/mechanism003.html), [glossário](https://www.ibiblio.org/pipeorgan/Pages/Glossary.html) |
| 12 | Elevador de grade | O manípulo, o botão de subir e a engrenagem na caixa de comando | O contrapeso desce, a cabina chega acesa, o ponteiro vai ao 5 e a grade corre | [portas de elevador](https://elevatorworld.com/blog/the-lost-art-of-elevator-doors/), [grade pantográfica, patente](https://patents.google.com/patent/US826821A/en), [mostrador de andares](https://www.chairish.com/product/7834795/1910s-large-cast-iron-elevator-floor-indicator-dial) |
| 13 | Cabine do navio | Barômetro, cronômetro e nível de bolha | O telégrafo pede força, o timão corre, a bússola acha o norte, o mar nivela e amanhece | [timão](https://en.wikipedia.org/wiki/Ship%27s_wheel), [telégrafo de máquinas](https://www.marineinsight.com/marine-navigation/the-basics-of-engine-order-telegraph/), [uma ponte de comando](https://en.wikipedia.org/wiki/Titanic_navigation_bridge) |
| 14 | Moinho | A roda, a segurelha e o carrete no eixo da mó | A água gira a roda, a roda move o pinhão, o eixo leva o giro à mó e a farinha enche o saco | [maquinaria de um moinho](https://www.cobhammill.org.uk/mill-machinery/), [glossário](https://en.wikipedia.org/wiki/Glossary_of_mill_machinery), [moinho de água](https://norfolkmills.co.uk/watermill-machinery.html) |
| 15 | Central telefônica | Quatro plugues nas ligações | As lâmpadas acendem coluna por coluna e fecham o circuito da campainha | [mesa telefônica](https://en.wikipedia.org/wiki/Telephone_switchboard), [uma mesa manual](https://artsandculture.google.com/asset/l-m-ericsson-ob-2600-manual-switchboard-l-m-ericsson/NgGQRaseAplynQ) |
| 16 | Parede do templo do sol | Os discos de pedra e ouro | O raio de sol entra pela fresta e bate no disco; a laje desce e mostra a câmara de ouro | [o sol dentro de um templo](https://english.ahram.org.eg/News/580544.aspx), [o alinhamento](https://greekreporter.com/2026/10/23/rare-solar-event-ramses-ii-temple-egypt/), [Coricancha](https://www.worldhistory.org/Coricancha/) |

As referências servem para a ideia e a medida; a arte é própria. O que o lote 2 acrescentou ao programa e vale para os próximos:

- **Luz do fim** (`fim` em `maquinas.ts`): o estúdio faz o quadro apagado e o aceso, e `pos.py` tira a diferença numa imagem só de luz, somada por cima. É o que faz o final ser visto de longe. Onde há placa ou peça, `poupar` segura a luz para o texto não sumir.
- **Sombra da parte que gira**: ponteiro, agulha e alavanca saem com `sombra=False`. Com a sombra pintada na base, fica um segundo ponteiro no lugar antigo.
- **Nível do som** (`NIVEL_DB` em `somDasMaquinas.ts`): todo som novo é medido e entra no nível do acerto dos outros puzzles.

## Os visuais dos tipos novos: prontos, esperam o sim ou não do dono

| Visual | Tipo | O que se mexe |
|---|---|---|
| Cofre de latão | Cada um vê uma parte | A tecla afunda e a etapa acende na placa; ao errar, as teclas viram; ao resolver, os pinos correm e a porta redonda gira e abre |
| Porta de pedra | Cada um vê uma parte | A mesma mecânica em pedra talhada; as duas folhas correm para os lados e a câmara se ilumina |
| Mesa do mercador | Balança | O travessão desce com inércia curta, o ponteiro anda no arco e o giz anota a pesagem; ao resolver, a tampa do cofrinho sobe |
| Templo | Balança | A mesma mecânica em pedra e bronze; a tampa de laje sobe e mostra o tesouro |
| Bote, barco de pesca e navio de três mastros | Barco no estaleiro | Cada conserto aparece no desenho: o remendo entra prego a prego, a vela sobe costurada, o leme volta ao lugar; ao resolver, a maré sobe e o barco flutua |

## Lote 3: ideias guardadas

- Prensa de impressão: as letras de metal na forma; o prelo desce e a folha sai impressa com o texto do mestre.
- Alambique: os frascos e a serpentina; o líquido corre colorido até a última garrafa.
- Boneco autômato: as peças do peito; ele levanta a cabeça e escreve.
- Vitral quebrado: os cacos de vidro; a luz entra colorida.
- Relógio da torre: os ponteiros e os signos; as figuras saem pela portinha.
- Locomotiva: o painel da caldeira; a pressão sobe e o apito solta.
- Ponte levadiça: as correntes e os pesos; a ponte desce.
- Forja com moldes: as formas; o metal corre e brilha.

## Lote 4: ideias guardadas

- Submarino: o painel e o periscópio.
- Carrossel de feira: os cavalos e a música.
- Tear: os carretéis; o tecido se forma com um desenho.
- Raiz mágica: as pedras de seiva; os galhos se abrem.
- Caixa-segredo de madeira: as tampas que correm.
- Mesa de cirurgia antiga: os instrumentos na bandeja.
- Cofre de banco: os segredos e o volante.
- Observatório: a cúpula abre e a luneta aponta.
