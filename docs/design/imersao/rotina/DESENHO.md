# Rotina de NPC: o desenho, revisado depois do terceiro conselho

Vale para as ideias 11 (guarda que investiga) e 12 (gente de fundo). O protótipo é o `index.html` desta pasta: abre com dois cliques, sem internet. O lugar, Forte da Ponta, é inventado.

Os números são valores de partida. Os que mudam o jogo estão na tela (Ficha do guarda, Cena e "Avançado", que continua fechado no fim da página Cena). Os miúdos ficaram só no código do protótipo e viram opção na obra. O que mudou nesta volta está marcado com **(novo)** ou **(mudou)**. Medido em 14/12/2026.

**O que esta volta mudou, em uma linha cada:**

- Alcançar não decide mais a partida: quem decide é o mestre (seção 1).
- O painel do fim conta só os olhares que a Ana viu na tela (seção 7).
- "Voltar ao começo" e "Devolver todos" perguntam antes, e o Desfazer fica até a próxima mudança (seção 2).
- A tela do mestre tem legenda, e o figurante é desenhado como gente (seção 2).
- A tela do jogador diz só "Te viram". O resto virou opção do mestre, desligada (seção 7).
- "Sempre igual, o dia todo" e "Testar com um boneco" foram para Ajustes, que abre fechado (seção 2).
- Os números de dificuldade foram medidos de novo, agora com o mestre decidindo, e o núcleo da ideia 11 ganhou números próprios (seções 5 e 8).

## 1. A ideia

**"Solto um jeito em cima do boneco e ele passa a viver."** O mestre aprende quatro palavras:

- **Jeito**: quem ele é. Guarda, Trabalhador, Vendedor, Morador ou Bicho. Preenche todo o resto.
- **O dia dele**: o que faz e onde, de Dia, de Tarde e de Noite. Pode ser igual o dia todo.
- **Barulho**: um ponto no mapa com alcance em casas.
- **Gente**: a multidão. São figurantes, não fichas.

**Quem manda, do mais forte ao mais fraco:** mão do mestre, pausa, luta, alarme e susto, o que viu ou ouviu, o dia dele, vida miúda. Quando o de cima acaba, vale a hora de agora.

**Ao abrir, o dia passa sozinho.** Dia, Tarde e Noite em 90 segundos. O dia para quando alguém pega a Ana.

**A travessia: o dono joga. (novo)** Situação "A travessia", na faixa do alto. É a mesma partida que o robô jogou 200 vezes: Ana no portão, Tomé e Bento em ronda, o Comando do outro lado do pátio.

- A tela do mestre fica **coberta de verdade**: não dá para clicar nela, os atalhos dela não valem e a frase do alto e a história ficam escondidas. "Descobrir a tela do mestre" abre; "Cobrir de novo" fecha.
- A tela da Ana mostra o destino: o contorno do Comando no chão e, quando ele está fora da tela, uma placa "Comando" no canto apontando o lado.
- **Chegar** é ficar 6 segundos dentro do Comando sem ver ninguém atrás dela. A tela conta: "No Comando. Fique mais 3 segundos." A mesma regra julga o robô.
- **Alcançar não decide a partida. (mudou)** Quando um guarda alcança a Ana, a tela dela diz só "Tomé te alcançou…" e espera. A tela do mestre se descobre sozinha, com o cartão do guarda: "Abrir batalha", "Conversar", "Prender a Ana" e "Deixar escapar". Sem clique, nada acaba.
- **Ser pega** é o mestre prender a Ana ou abrir batalha. "Deixar escapar" e "Conversar" deixam a partida seguir: a tela do mestre se cobre de novo e a tampa diz o que houve ("Você deixou a Ana escapar. A partida segue.").
- **Enquanto o guarda está com ela, o relógio da chegada para. (novo)** Antes, com o mestre pensando, a Ana alcançada dentro do Comando "chegava" depois de 6 segundos.
- No fim, um painel diz como foi ("Tomé a prendeu em 12 segundos. Viram a Ana 2 vezes. Escapou 1 vez."), a tela do mestre se abre para ele ver onde estavam os guardas, e "De novo" começa a partida seguinte das 200, com os guardas em outros pontos da ronda. O placar fica no alto: "Chegou 1, pega 2".

## 2. Montar

| O mestre quer | Faz | Gestos |
|---|---|---|
| Dar vida a uma ficha | arrasta o jeito até ela | 1 |
| NPC do nada | arrasta o jeito para o chão | 1 |
| Guarda completo, com ronda de 3 pontos | arrasta, lápis, 3 cliques, Enter | **6, contados à mão** no roteiro de clique: arrastar 1, lápis 1, três cliques no chão, Enter 1. O `provas.js` não conta gestos, porque não tem tela |
| Pátio cheio | arrasta Gente para a sala | 1 |
| Alarme | arrasta Alarme para a parede | 1 |

- **O palpite**: ao soltar o jeito, o programa procura até 20 casas em volta, por caminho livre, um móvel que sirva.
- **Quem não tem rotina diz isso no mapa. (mudou)** "sem rotina: arraste / um jeito até aqui", em duas linhas embaixo do nome e longe das marcas "?" e "!". Antes era "parado: dê um jeito nele", que soava como "elimine".
- **"Meus jeitos" vão junto. (mudou)** Guardado em "Um dia no forte", o jeito aparece no Acervo de qualquer outra situação e pode ser arrastado lá. Fica até fechar a página.
- **O Desfazer fica até a próxima mudança. (mudou)** Antes sumia em 10 segundos. Agora o botão do alto diz o que volta ("Desfazer: apagar") e continua lá, também 60 segundos depois. Guarda até 30 passos. Vale para apagar, trocar o jeito, redesenhar a ronda, mudar hora ou lugar, tirar a rotina e tirar a gente. Ctrl+Z faz o mesmo. Trocar de situação começa um mundo novo e limpa a lista.
- **Nada em massa se perde num clique errado. (novo)** "Voltar ao começo" e "Devolver todos" (na lista "Quem faz o quê") pedem o segundo clique, como "Todos esquecem": o primeiro troca o rótulo por "Voltar tudo ao começo?" ou "Devolver 2 à rotina?". Sem resposta, volta sozinho em 5 s. Esc e sair do botão cancelam, e o clique duplo não conta como dois.
- **A tela se explica. (novo)** Uma legenda de três linhas fica no canto de cima da tela do mestre: "A cor diz o jeito", "Área proibida" (a hachura vermelha) e "Figurante". Um clique recolhe a legenda para "Legenda", e outro clique abre de novo. Os nomes desviam dela. Em 1280 ela cobre um canto do Alojamento. Por isso dá para recolher.
- **Figurante é gente. (mudou)** Antes era um oval com um ponto. Agora tem cabeça, cabelo, ombros e roupa de 8 cores, com 5 tons de pele, e balança um pouco ao andar (parado com "Menos movimento"). Ficha tem anel e letra; figurante, não.
- **"Sempre igual, o dia todo" e "Testar com um boneco" saíram do primeiro olhar. (mudou)** Moram em Ajustes, no fim da ficha, que abre fechado.
- **O fim da ficha tem só "Apagar a ficha", separado do resto. (mudou)** Parar e esquecer moram no botão direito do boneco.
- **A hora avisa antes**: "Noite: 10 vão mudar de lugar. 1 pessoa dorme no chão, sem cama. [Ir andando] [Já estar lá]".

## 3. O que o guarda percebe

**Olhos.** Cone de 80 graus e 9 casas. Cada guarda tem uma suspeita de 0 a 100 para cada jogador.

| Onde está o jogador | Parado, enche em | Cada casa andada soma |
|---|---|---|
| Até metade do alcance | 3 s | 9 |
| Da metade até a borda | 10 s | 2 |
| Fora do cone, atrás de parede ou de porta fechada | não enche | 0 |

- Conta o caminho, não só a chegada. Parado conta no máximo 4 s, para a conversa na mesa não punir ninguém.
- Quem ele estranha é escolha do mestre: qualquer jogador, ou só em área proibida.
- Multiplicam: devagar 0,5; escuro sem luz própria 0,3; no meio de gente 0,4; Atenção 0,6, 1 ou 1,5. Arisco e cena em alerta não somam: vale o maior.
- Só flagra quem podia vê-lo: fora da tela do jogador, a suspeita para em 99.

**Ouvidos.** Cada barulho solta uma onda pelo mapa. Casa livre custa 1, porta fechada mais 4, parede mais 8. Barulho sozinho nunca flagra: só chama. No terceiro no mesmo lugar, o guarda não vai e fica arisco.

**O aviso do barulho diz a verdade. (mudou)** Cada linha da Cena tem Não, Me avisa e Ouvem, e o texto conta quem, dos jogadores, recebeu o som na tela:

| Modo | O mestre lê |
|---|---|
| Não | na história: "Ruído do mestre: desligado na Cena, os NPCs não reagem. Ana ouviu." |
| Me avisa | no cartão: "Ruído do mestre: pátio. Os NPCs não reagem. Ana ouviu." |
| Ouvem | "Tomé ouviu claro e vai ver. Os outros só olharam. Ana ouviu." |

Quando ninguém ouviu, diz "Nenhum jogador ouviu". "Só você soube" não existe mais: o jogador já tinha recebido o som. O alcance do som que toca na tela é o mesmo do barulho.

**Sala secreta. (mudou)** A mancha do barulho para na parede da sala até o mestre clicar em "Deixar ouvirem"; ninguém de fora ouve, NPC ou jogador. Quem está dentro da mesma sala ouve. Luta lá dentro também não vaza.

## 4. O guarda, do começo ao fim

| Estado | Faz | Sai |
|---|---|---|
| Na rotina | o dia dele, 2 casas/s | suspeita 30 ou barulho |
| Estranhou "?" | para e vira por 2,5 s | passou de 60 ou ouviu claro: vai ver |
| Vai ver "?" | 2,5 casas/s até o ponto, olha em volta | 100: flagrou. Nada: volta |
| Flagrou "!" | para 2 s e grita: é a chance de fugir | o "Ao flagrar" escolhido |
| Corre atrás "!" | 4 casas/s, no máximo 20 s | a 1,5 casa: alcançou. 2 s sem ver: procura |
| Procura "?" | 20 s, até 3 pontos num raio de 5 casas | viu: flagrou. Nada: volta |
| Alcançou | para e chama o mestre; a partida espera **(mudou)** | resposta do mestre |
| Prendeu a ficha **(mudou o nome)** | fica com ela, que não anda | "Soltar a Cris" |
| Volta | vai para a rotina da hora | chegou |

**Botões sem sentido duplo. (mudou)** Todo verbo leva o nome de quem sofre a ação:

- Guarda: "Parar o Tomé" e, depois, "Fazer o Tomé andar"; "Tomé esquece"; "Deixar passar"; "Tirar a rotina".
- Ficha alcançada: "Prender a Cris", "Deixar escapar", "Abrir batalha", "Conversar". Presa: "Soltar a Cris", no cartão, na ficha do guarda e no botão direito em cima dela.
- Escada: "Mandar atrás" ou "Não mandar". Pedido de esconder: "Pode se esconder" ou "Não pode".
- **"Todos esquecem" pergunta antes. (novo)** O primeiro clique troca o rótulo pelo que vai acontecer: "Soltar a Cris e acalmar?", "Soltar 2 fichas e acalmar?", "Encerrar a caçada e acalmar?". O segundo faz. Sem resposta, volta sozinho em 5 s; Esc e sair do botão cancelam; clique duplo não conta como dois. Com a cena já calma, faz direto. "Acalmar também", depois de calar o alarme, pergunta do mesmo jeito quando há ficha presa.

Seguem iguais: "Ao flagrar" (Corre atrás, Me pergunta, Vai ao alarme, Só me avisa); Furtividade desligada só avisa; um guarda basta por ficha; porta não fecha com alguém no vão; pausa congela tudo, com dois relógios (o dos NPCs, que para, e o da mesa, que não para); um cartão só para todos os guardas, no máximo 3 no canto.

## 5. Dificuldade: o que os números dizem

**Medidos com o mestre decidindo. (mudou)** O robô da Ana joga como gente: 250 ms de atraso, erro de mão, e lembra sozinho de quem viu por 7 segundos. Agora há também um **robô do mestre**: a cada alcance ele lê o cartão e aperta "Prender a Ana" entre 5 e 15 segundos depois, sorteado (medido: de 5,0 a 15,0 s). Enquanto isso a Ana espera parada, como o jogador espera o mestre na mesa. O juiz é o mesmo da página (`Robo.juiz` em `robo.js`): "pega" só com prisão ou batalha. Mesmas 200 partidas da página "A travessia" (sementes 101 a 300). Cada célula: quantos chegaram, quantos foram pegos, quantos ficaram sem tempo (4 minutos).

| Fôlego | Com cuidado | Andando direto | Correndo reto |
|---|---|---|---|
| **Sempre: 5 casas a cada 3 s** | **76%** (151 / 49 / 0) | **15%** (30 / 170 / 0) | **0%** (0 / 200 / 0) |
| Só perseguido | 47% (94 / 106 / 0) | 28% (55 / 145 / 0) | 35% (70 / 130 / 0) |
| Nunca | 80% (159 / 22 / 19) | 45% (89 / 111 / 0) | 48% (95 / 105 / 0) |

- **Os números saíram iguais aos de antes, e isso é o esperado.** O robô do mestre sempre prende, e a Ana parada esperando não muda nada. O que a regra nova muda é a escolha do dono: com o robô do mestre deixando escapar em todo alcance, 199 de 200 partidas terminam com a Ana chegando (seção 8).
- **Na primeira medida com o mestre lento, "andando direto" subiu para 41%. Era defeito.** A Ana alcançada dentro do Comando "chegava" enquanto o mestre pensava. O relógio da chegada agora para enquanto um guarda está com ela, e o número voltou a 15%.
- **A meta antiga de 35 a 60% para quem anda direto não foi cumprida e não é mais meta.** Ela veio de um número com defeito (a porta que prendia o guarda). Quem decide a dureza é o dono, jogando a travessia.
- "Sempre" continua a recomendação: é a única em que o cuidado vale muito mais do que a pressa.
- Atenção do guarda, com o mestre decidindo: Distraído 81%, 23% e 0%; Esperto 63%, 13% e 0%.

**Em grupo: 5 fichas, 3 guardas, 200 partidas de cada jeito, medidos com o mestre decidindo. (mudou)** O robô do mestre prende de 5 a 15 s depois de cada alcance (antes, 2,5 s).

| | Chegam, na média | Menos de 3 chegam | Presas por partida | Fichas sem tempo |
|---|---|---|---|---|
| Com cuidado, presas soltas em 10 s | **3,1** | 56 de 200 | 1,9 | 1 de 1.000 |
| Andando direto, presas soltas em 10 s | **4,2** | 0 de 200 | 0,9 | 0 de 1.000 |
| Com cuidado, presas ficam presas | **2,92** | 63 de 200 | 1,5 | **110 de 1.000** |
| Andando direto, presas ficam presas | **4,1** | 0 de 200 | 0,9 | 0 de 1.000 |

- Cartões novos, com presas soltas em 10 s: 0,8 por minuto com cuidado, 1,5 andando direto; nunca mais de 1 ao mesmo tempo e no pior minuto 2. Decisões: 1,5 e 1,5 por minuto. Somando cartão e decisão, o pior minuto chega a 5 em 10 das 200 partidas com cuidado.
- **Em grupo, quem corre o risco passa mais que quem se esconde.** Cada guarda cuida de uma ficha por vez, e as outras passam. Na volta passada, com o mestre de 2,5 s, medi o grito mais forte: de 10 para 18 casas, e 30 casas chamando 3 vizinhos. Quase nada muda: andando direto continua 4,1; com cuidado cai de 3,1 para 2,9. O que fecha a diferença é um guarda parado na porta do Comando: andando direto cai para 3,0, mas com cuidado despenca para 0,8.

## 6. Alarme, gente e luta

- **Alarme**: serve para qualquer peça que o mestre pendurar. O guarda corre até ele e leva 3 s para tocar. Dá para cortar a corda antes.
- **Nível da cena**: Calmo, Atento e Caçada, só em quem tem jeito.
- **Gente**: Pouca 12, Média 24, Cheia 40. Dia 100%, Tarde 60%, Noite 10%. Susto (tiro, luta, alarme): corre para longe e volta aos poucos em 60 s.
- **"Falo com aquele ali"**: o figurante vira ficha, no mesmo lugar e com a mesma cara.
- **Luta**: gente foge, NPC para, e o mestre decide se os guardas entram.

## 7. O que o jogador recebe

**Sempre:** quem a ficha dele vê, e a marca "?" ou "!" só quando a causa foi ele, um colega que ele vê ou um barulho que ele também ouviu.

**Com Furtividade ligada:** o anel do passo, o medidor em quatro degraus, o olhar do guarda que some aos poucos, o aviso "Te viram", esconderijo, pedra, lanterna e fôlego.

**"Te viram", e só. (mudou)** O jogador lia "Te viram: a 4 casas, no claro, correndo". Agora lê só "Te viram". A frase longa virou opção do mestre em Cena > Furtividade, "Contar ao jogador como foi visto", que começa desligada. O mestre continua lendo o porquê na história.

**O painel do fim conta o que a Ana viu. (mudou)** "Viram a Ana N vezes" contava todo flagra, até o de um guarda fora da tela dela. Agora conta só os "Te viram" que apareceram na tela da Ana. Dois flagras no mesmo segundo aparecem uma vez e contam uma vez. Em 200 partidas, o painel e a tela deram o mesmo número, com 0 de diferença (seção 8).

**Alcançada:** "Tomé te alcançou…", até o mestre decidir. **Escondida:** o rótulo dela diz "Ana, escondida". Antes dizia só "Escondida".

**A borda vermelha não conta mais o que ele não vê. (mudou)** Ela acende só com o perseguidor na tela e some num tempo fixo depois que ele sai dela (4 s, ajustável em Cena > Furtividade, e dá para desligar), desistindo o guarda ou não. O fôlego e o porquê seguem a mesma regra. Antes a borda ficava acesa enquanto o guarda corria em qualquer lugar e apagava na hora em que ele desistia.

**Esconder precisa de alcance de verdade. (novo)** "Esconder: guarda-roupa" aparecia com a parede no meio, contando que havia um móvel do outro lado. Agora parede e porta fechada no meio tiram o botão.

**Balão sem dono não aparece. (novo)** Fala de quem está fora da tela não fica boiando.

**Presa:** "Um guarda prendeu você. Só o mestre solta."

**Nunca:** jeito, dia, ronda, estado, cone inteiro, número da suspeita, quantos figurantes existem, nada de sala secreta. **A linha "A Ana não vê: 5 fichas, 4 figurantes, 1 sala secreta" saiu de baixo da tela do jogador (mudou)**: agora fica no alto da tela do mestre, à direita, e some enquanto o dono joga a travessia.

## 8. As provas

Rodam em `node provas.js 200 <nome>`, sem tela. A página não carrega esse arquivo. Os cliques rodam num roteiro fora do repositório, só com mouse e teclado, em 1280 e em 1920.

**O núcleo da ideia 11, em números. (novo)** Os quatro saem de `node provas.js 200 barulhoVolta` e `node provas.js 200 perseguicoes`, e repetem iguais, porque as sementes são fixas.

| Prova | Meta | Deu |
|---|---|---|
| **Barulho e volta** (`barulhoVolta`): 200 barulhos sorteados que um guarda em ronda ouve claro (até 5,5 de custo de som), sem ninguém por perto | vai ao ponto, olha em volta e volta à ronda da hora | **200 foram ao ponto, 200 olharam em volta, 200 voltaram à ronda**; 0 não voltou. Do barulho até a rotina, **10 s na média e 13 no pior**. 3 s depois de voltar, no máximo 0,51 casa da linha da ronda. 566.676 passos: 0 parede, 0 preso |
| **Quem saiu do posto voltou?** (`perseguicoes`): 200 perseguições com o robô do mestre clicando "Deixar escapar" de 5 a 15 s depois | todo guarda que saiu do que fazia volta à ronda | **350 guardas saíram; 350 voltaram ao posto e 0 não voltaram**. Quem perdeu a Ana de vista (98 vezes): 55 acharam de novo e 43 voltaram, em **10 s na média e 20 no pior** |

| Prova | Meta | Deu |
|---|---|---|
| **Alcançar não acaba (novo)** (`escapar`): 200 partidas com alcance, de três jeitos de andar; em cada alcance o robô do mestre clica "Deixar escapar", de 5 a 15 s depois | 0 tela "foi pega"; 200 partidas que seguem | **207 alcances, 0 "foi pega", 200 seguiram** (199 chegaram depois, 1 ficou sem tempo) |
| **O painel conta o que a tela mostrou (novo)** (`vistas`): 200 partidas; a cada passo, conta os "Te viram" novos na vista da Ana | o painel igual à tela | **186 no painel, 186 na tela, 0 de diferença**. A regra antiga dava 190, errando em 4 partidas. Menor intervalo entre dois avisos: 1,00 s |
| **A tela não conta o guarda fora da vista (novo)**: 50 partidas; a cada quarto de segundo, cada guarda que a Ana não vê passa por correr, procurar, voltar, flagrar e rondar | a tela dela igual, letra por letra | **151.940 trocas, 0 diferença** |
| A borda some no tempo dela (novo) | 4 s depois de ver o perseguidor, desistindo ou não | **26 vezes, sempre entre 4,00 e 4,05 s** (17 com o guarda já desistido, 9 ainda procurando) |
| **O cartão do barulho diz a verdade (novo)**: 600 barulhos, 200 em cada modo, 198 na sala secreta, alguns com a cena pausada | nomes no texto iguais aos que receberam o som; nunca "Só você soube" | **0 diferença; 0 mancha fora da sala** |
| As duas provas novas reprovam o defeito antigo? | reprovar | **sim**: numa cópia com a borda e o cartão antigos, 17.044 trocas mudaram a tela, a borda sumiu entre 0,05 e 3,6 s, 60 textos erraram e 36 manchas vazaram |
| Ana atravessa o pátio da abertura, 200 vezes | ninguém estranha | **200 chegaram, 0 estranhou** |
| Furtividade desligada, 200 partidas | 0 corrida | **0** |
| Pausa no meio de 7 estados | tudo igual na volta | **igual nos 7** |
| Pancada na sala secreta, 12 NPCs e 24 figurantes | 0 reage sem o mestre deixar | **0**; depois de deixar, 30 |
| 200 perseguições, agora com o mestre levando de 5 a 15 s para decidir (774.114 passos) | 0 parede, 0 preso | **0 e 0** |
| Uma hora de vida sozinha (789.114 passos) | 0 parede, 0 preso | **0 e 0** |
| Guarda completo do zero, por clique | até 6 gestos | **6, contados à mão** no roteiro de clique (arrastar, lápis, três cliques, Enter) |
| Nomes por cima uns dos outros, 264 amostras em 11 situações, nas duas larguras | 0 | **0** |
| Jornadas por clique desta volta, em 1280 e em 1920 | 0 falha, console limpo | **0 falha em 59 provas por largura** (39 no roteiro do dia, 20 no da travessia e do grupo), console limpo |
| 12 NPCs e 60 figurantes desenhados como gente, 1920, 3 medidas de 20 s | 60 quadros/s, nenhuma tarefa de 200 ms | **103 a 120**, 95% em até 8,4 a 16,7 ms, **nenhuma tarefa longa**. Numa das três, um quadro de 492 ms sem JavaScript no meio (o mais lento rodou 5 ms): foi o navegador sem janela, não a página |
| O mesmo em 1280 | igual | **120**, 95% em até 8,5 ms, nenhuma tarefa longa; o pior quadro, 16,7 ms |

As jornadas por clique que o conselho pediu, todas OK nas duas larguras: parar o Tomé e fazê-lo andar; prender a Ana pelo cartão, soltar pelo botão direito; "Todos esquecem" com clique duplo (só pergunta), sem resposta (volta) e com o segundo clique (solta e acalma); guardar um jeito em "Um dia no forte" e arrastá-lo em "O grupo"; os três modos do barulho; jogar a travessia só por arrasto até o alcance, esperar 4 s sem clique (nada acaba), "Deixar escapar" (a tampa volta e a Ana anda de novo), "Prender a Ana" (só então "foi pega"), "De novo", e até chegar; um clique em "Voltar ao começo" e em "Devolver todos" não muda nada, e o segundo clique faz; o Desfazer ainda desfaz 61 s depois; a legenda recolhe e volta; "Contar ao jogador como foi visto" começa desligada; "Sempre igual" e o teste do boneco só aparecem com Ajustes aberto; o grupo com cuidado e andando direto, com a chegada contada; uma ficha do grupo pega pelo dono chegando e sendo anunciada ("Eva chegou ao Comando. Já são 5.").

- **Abrir a página** faz uma tarefa longa de 345 a 530 ms quando o navegador acabou de abrir, e de 65 a 91 ms com ele já aberto. É o primeiro desenho do mapa do mestre (309 ms dele, na medida fria). Na volta passada eram 260 a 310 ms. A diferença está dentro do que o navegador frio varia, mas não provei isso. Fica anotado para a obra.
- **Nomes que somem com o zoom**: o roteiro dos nomes também conta 155 amostras de 264 com algum nome fora do desenho (boneco fora do zoom). Ele não diz se o número era o mesmo antes.
- **O que a medida não diz**: se é gostoso, se o guarda parece esperto e se os sons cansam. Isso só o dono responde, jogando.

## 9. Para a obra

Cabeça pura numa pasta nova, `client/src/lib/vida/`. O passo, o anel e a onda do barulho ficam em `client/src/regras/`, iguais no mestre e no jogador.

| Etapa (cada uma serve sozinha) | Aproveita |
|---|---|
| 1. Jeitos, palpite, hora da sessão, cartão e lista | `lib/rotinaDoNpc.ts`, `lib/rotinaAndando.ts`, `lib/patrulhaAndando.ts`, `lib/caminhamento/` |
| 2. Barulho único e olhos | `lib/noise.ts`, `lib/npcWatch.ts` |
| 3. Guarda completo e avisos | `net/guardNotices.ts`, `lib/collision.ts` |
| 4. Alarme, luta, pausa e outra cena | alarme da sala, `stores/npcsAndando.ts` |
| 5. Medida de peso e Gente | o filtro de fichas em `lib/nevoa/` |
| 6. Furtividade do jogador | `player/` |

Cuidados já vistos no código:

- **A borda e o fôlego do jogador vêm do que ele vê, nunca do estado do guarda.** O sinal sai do mestre já cortado pela vista, como o resto do filtro de `lib/nevoa/`.
- **O texto do aviso de barulho nasce da mesma lista que decide quem recebe o som.** Uma lista só, para o cartão nunca mentir.
- A hora da cena interna é sempre "dia" (`lib/periodo.ts`). A rotina nova tem de ler a hora da sessão.
- A pausa de cena mora em estado do React e o relógio não a enxerga. Precisa ir para uma store, com os dois relógios da seção 4.
- O aviso de guarda de hoje não separa piso. Corrigir junto.
- Campo novo é opcional, e ficha antiga fica igual até o mestre clicar em "Passar para o dia dele".
- Uma gravação por cena a cada tique, no máximo 5 envios por segundo. Andar fica fora do desfazer; o que o mestre monta fica dentro.
- Recurso que toca dado do grupo entra no teste da campanha inteira.
- **Alcançar chama o mestre e para o relógio da chegada; quem fecha a partida é o botão dele.** Um juiz só (`Robo.juiz` no protótipo) para a tela e para o teste, senão a prova mede uma regra e a mesa joga outra.
- **O contador de "Te viram" sai da mesma vista que vai para o jogador**, nunca da lista de flagras do mestre.
- **Botão que mexe em muita coisa pergunta antes** ("Voltar ao começo", "Devolver todos", "Todos esquecem"), e o Desfazer fica até a próxima mudança.

**Para colar no plano da obra.** Este agente só escreve nesta pasta; o coordenador aplica.

- `docs/planos/imersao/ROTINA-NO-PROGRAMA.md`, linha 18, a coluna da prova do R5 passa a ser: "robô de 0,25 s e mestre-robô que prende de 5 a 15 s depois, só como registro (a dureza quem decide é o dono, jogando a travessia): com cuidado 76%, andando direto 15%, correndo 0%; deixando escapar, 0 'foi pega' em 200 alcances; 0 parede e 0 guarda preso em 200 perseguições; com o guarda fora da vista, a tela do jogador fica igual".
- Mesma página, linha 35: "2. O fôlego vale sempre na cena com furtividade. Ele não bateu as três metas do robô (andando direto chegam 15%, não 35 a 60%). Foi escolhido porque é a única regra em que o cuidado vale muito mais do que a pressa. A dureza final espera o dono jogar a travessia."
- `PEDIDOS.md`, depois da fala dele sobre a 0.6.42, que fica literal: "Nota (14/12/2026): a faixa de 35 a 60% para quem anda direto saiu de um número com defeito (a porta que prendia o guarda). Medido de novo: 15%. Essa meta espera nova resposta do dono, depois de jogar 'A travessia' no protótipo."

**O maior risco é o guarda chato**, não o guarda quebrado: aviso demais na mesa e suspeita que pune conversa. O segundo é o peso na rede com a multidão: o protótipo mediu só o desenho e a conta, não a sala de verdade com cinco jogadores.

## 10. O que ficou de fora

- **Ajuste fino com o robô para salvar a meta antiga**: cortado pelo conselho. Só foi medido de novo o que os consertos mudaram.
- **Falas novas sobre o que aconteceu, hora no histórico e guarda disfarçado**: ideias do conselho que ficam para outra volta.
- **A travessia é só da Ana**: uma ficha, dois guardas. O grupo continua sendo o robô, e o dono pode pegar qualquer uma das cinco.
- **Oito cópias de uma vez**: o protótipo faz uma por vez. O editor do programa já seleciona várias com um retângulo (`pixi/canvas/ponteiro/`).
- **Fome, sono, amizade e fofoca**: o mestre deixaria de saber onde cada um está.
- **Botão "Medir esta travessia"**: o conselho mandou não criar. A medida fica no `provas.js`.
- **Robô do mestre que escolhe entre os quatro botões**: nas medidas ele sempre prende (dificuldade) ou sempre deixa escapar (prova do alcance). Conversar e abrir batalha não foram medidos em massa.
- **Passo "Trocar imagem" da rotina**: segue na fila dos pedidos.

## 11. Perguntas para depois de jogar

1. **Jogue "A travessia" três vezes, com "De novo".** Foi justo? Teve raiva em algum momento? Quando o guarda alcançar a Ana, a tela do mestre abre e espera você: prenda uma vez e deixe escapar outra. O robô com cuidado chega 76 em 100 e andando direto, 15, com o mestre sempre prendendo. Recomendo deixar assim e afrouxar por cena com "Atenção: Distraído" (andando direto sobe para 23).
2. **Em grupo, quem corre o risco passa mais que quem se esconde. O grito deve chamar os outros guardas mais cedo?** Recomendo que não. Medi o grito chegando a 18 e a 30 casas, chamando até 3 vizinhos, e o grupo andando direto continua passando 4,1 de 5. Se a mesa achar que o grupo passa fácil, o conserto que funciona é de mapa: um guarda parado na porta da sala de chegada (andando direto cai para 3,0), com Atenção mais branda para quem vai com cuidado não ser pego quase sempre.
3. Furtividade começa desligada e você liga em cada cena? Recomendo que sim.
