# Variações dos interiores de casa (pesquisa de 17/12/2026)

Pedido do dono: "Procure na internet por designs diferentes multiplos quero varias variações umas 20-100 variações".
Esta parte cobre os cômodos de casa: quarto, sala de estar, cozinha, banheiro, cela e depósito, com 33 variantes.
Os arranjos foram descritos com palavras próprias, a partir da ideia de cada fonte; nenhum texto ou arte foi copiado.
O formato segue `client/src/regras/interior/modelos.ts` (`PecaDoModelo`), e os candidatos vêm de `client/src/lib/mobilia/tipos.ts`.

Como ler cada peça: `id (papel, onde, quantas) candidatos`.
- `*` antes do id: a peça é obrigatória. As palavras de "onde" são as do `OndeFica`: parede, canto, meio, fileira e "junto de X" (com o lado). "Longe/perto da porta" é o campo `porta`.
- Quantas: `0-2/12` quer dizer mínimo 0, máximo 2, mais 1 a cada 12 casas de chão (o `porCasas`).
- Entre parênteses depois do candidato vem o padrão ou a época dele, quando não serve para todos.
- FALTA: o tipo não existe no catálogo de hoje. Logo depois vem o que a peça seria, e `(M4)` marca o lote da parte 3 que já a planeja.
- Tamanho em casas, largura x fundo, contando 1 casa = 1,5 m. O "mín" é a menor sala em que a principal e as obrigatórias cabem.

## Quarto (6 variantes; o `QUARTO` de hoje é o "quarto simples" e continua)

### Q1 Casal com lareira · medieval · médio, rico · mín 4x4, ideal 6x5
Conceito: a cama de casal fica no fundo e a lareira na parede da frente, com duas poltronas viradas para o fogo; o quarto é também a sala da noite. Fontes: https://www.medievalists.net/2024/11/inside-medieval-homes/ (a lareira na parede oposta à porta, a cama grande no fundo) e https://castlesandmanorhouses.com/life_01_rooms.htm (o solar com lareira e o penico junto da cama).
- *cama (cama, parede longe da porta, 1) camaDeCasal · *lareira (fogo, parede, 1) lareira · criados (guarda, um junto da cama a leste e outro a oeste, 0-1 cada) criadoMudo
- poltronas (assento, junto da lareira sul, 0-2/12) poltrona, cadeiraDeEspaldarAlto (rico) · baú (guarda, junto da cama sul, 0-1/10) bau · tapete (enfeite, junto da lareira sul, 0-1/16) tapete · penico (guarda, junto da cama, 0-1) FALTA penico de barro

### Q2 Dormitório de beliches · ambas · pobre, médio · mín 5x4, ideal 7x6
Conceito: o quarto de estalagem, quartel ou república tem beliches de cabeceira nas duas paredes compridas, um baú ao pé de cada um e o corredor do meio livre. Fontes: https://marketplace.roll20.net/browse/set/31713/lord-stendors-chest-of-maps-inns-and-taverns (quartos de quatro com beliche, catres no chão da estalagem rural) e https://binhampriory.org/?p=1117 (o dormitório dos monges, com os colchões em fila nas duas paredes).
- *beliches (cama, parede, 2-4/8) beliche (moderno), FALTA beliche de madeira (medieval) · baús (guarda, junto dos beliches sul, 0-4/8) bau (médio), bauDeFerro (moderno), trouxaDeRoupa (pobre)
- armários (armario, parede perto da porta, 0-2/12) armarioDeFerro (moderno), guardaRoupa (medieval) · mesa (mesaComCadeiras, meio, 0-1/24) mesa, mesaDeCaixote (pobre), cadeiras banqueta 2-4 · ganchos (enfeite, parede, 0-2/10) FALTA cabideiro de parede com roupa · luz (enfeite, parede, 0-1/16) lampiao

### Q3 Quarto pobre de catre e baú · ambas · pobre · mín 2x2, ideal 3x3
Conceito: um catre ou um monte de palha no canto mais longe da porta, a roupa num baú ou numa trouxa, a vela no chão e o penico. Não cabe mais nada. Fontes: https://castlesandmanorhouses.com/life_01_rooms.htm (os criados dormiam no chão, só com cobertores) e https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England (os baús de guardar).
- *catre (cama, canto longe da porta, 1) camaDeTrapos, catreDesarrumado, camaDeCaixotes, esteiraDePalha (medieval) · baú (guarda, junto do catre sul, 0-1) caixa, trouxaDeRoupa
- vela (enfeite, junto do catre leste, 0-1) velaNoPires · penico (guarda, junto do catre oeste, 0-1) FALTA penico de barro (hoje só o baldeDeDejetos) · banco (assento, parede, 0-1/8) bancoDeTronco (medieval), cadeiraDePlastico (moderno) · ganchos (enfeite, parede, 0-1) FALTA cabideiro de parede com roupa

### Q4 Câmara do nobre · medieval · rico · mín 5x5, ideal 7x6
Conceito: a cama de dossel fica no meio da parede do fundo, com candelabros dos dois lados e o baú de enxoval ao pé. Completam o quarto as tapeçarias, a penteadeira e o biombo de vestir. Fontes: https://castlesandmanorhouses.com/life_01_rooms.htm (a câmara grande: colchões de pena, tapeçarias, lareira) e https://www.livingetc.com/ideas/bedroom-layout-ideas (a cama na parede mais longa com um criado de cada lado; o biombo que divide as zonas).
- *cama (cama, parede longe da porta, 1) camaDeDossel · candelabros (enfeite, um junto da cama a leste e outro a oeste, 0-1 cada) candelabroDeChao · baú (guarda, junto da cama sul, 1) bau, cofre
- penteadeira (armario, parede, 0-1/12) FALTA penteadeira com espelho · biombo (armario, canto, 0-1/16) biombo · guarda-roupa (armario, parede, 0-1/14) guardaRoupa · tapeçarias (enfeite, parede, 0-2/12) tapecariaDeParede
- tapete (enfeite, junto da cama sul, 0-1/20) tapete · lareira (fogo, parede, 0-1/25) lareira · assento (assento, junto da lareira sul, 0-1) cadeiraDeEspaldarAlto

### Q5 Quarto de criança · ambas · médio, rico · mín 3x3, ideal 5x4
Conceito: duas camas de solteiro, pé com pé ou lado a lado com um criado no meio. O berço fica no canto, com a cadeira de balanço ao lado; o baú de brinquedos vai na parede e o tapete de brincar no meio. Fontes: https://www.homesandgardens.com/ideas/shared-bedroom-ideas (camas lado a lado com a mesinha comum, ou pé com pé) e https://happiestbaby.com/blogs/nursery-design/nursery-layouts (o berço no canto com a cadeira ao lado e a cômoda-trocador na frente).
- *camas (cama, parede, 1-2/10) catre · criado (guarda, junto da cama leste, 0-1) criadoMudo · berço (cama, canto, 0-1/12) berco · balanço (assento, junto do berço, 0-1) FALTA cadeira de balanço
- trocador (armario, parede, 0-1/12) FALTA cômoda (M4; aqui com o trocador em cima) · brinquedos (guarda, parede, 0-1/10) bau, FALTA baú de brinquedos · tapete (enfeite, meio, 0-1/12) tapete · cavalinho (enfeite, meio, 0-1/16) FALTA cavalinho de balanço · livros (estante, parede, 0-1/14) estanteDeLivros

### Q6 Casal moderno com cantinho de trabalho · moderno · médio, rico · mín 4x4, ideal 5x5
Conceito: a cama fica no meio da parede mais longa, com um criado de cada lado. Na parede da frente vai a cômoda com a TV em cima, e a escrivaninha ocupa o canto em diagonal à cama. Fonte: https://www.livingetc.com/ideas/bedroom-layout-ideas (a mesa compacta no canto em diagonal à cama; o assento de frente para a cama).
- *cama (cama, parede longe da porta, 1) camaDeCasal, FALTA cama box (M4) · criados (guarda, um junto da cama a leste e outro a oeste, 0-1 cada) criadoMudo, FALTA criado-mudo com abajur
- cômoda (armario, parede, 0-1/10) FALTA cômoda (M4) · tv (enfeite, em cima da cômoda, 0-1) FALTA televisão (M9) · trabalho (mesaComCadeiras, canto, 0-1/14) mesaComComputador, cadeiras cadeiraGiratoria 1
- guarda-roupa (armario, parede, 0-1/12) guardaRoupa · tapete (enfeite, junto da cama sul, 0-1/16) tapete · clima (enfeite, parede, 0-1/16) FALTA ar-condicionado ou ventilador de pé (M4)

## Sala de estar (6 variantes; a `SALA_DE_ESTAR` de hoje fica entre S3 e S4)

### S1 Salão da casa (o hall) · medieval · médio, rico · mín 5x4, ideal 8x6
Conceito: o hall medieval é a sala de tudo. A lareira fica no fundo, a mesa comprida com bancos no meio, e o banco corrido, o baú e o aparador nas paredes; no rico entram ainda a tapeçaria e a mesa de banquete. Fontes: https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England (a vida em volta do fogo, os baús e as tinas) e https://castlesandmanorhouses.com/life_01_rooms.htm (o hall, com a copa e a despensa do outro lado da passagem).
- *lareira (fogo, parede longe da porta, 1) lareira · *mesa (mesaComCadeiras, meio, 1-2/30) mesa, mesaDeBanquete (rico), cadeiras bancoCorrido, banqueta 2-6
- banco (assento, parede, 0-2/14) bancoCorrido · baú (guarda, parede, 0-1/12) bau · aparador (armario, parede, 0-1/16) aparador · tapeçaria (enfeite, parede, 0-2/14) tapecariaDeParede (rico) · lustre (enfeite, meio, 0-1/30) lustreDeVelas (rico)

### S2 Sala de visitas vitoriana · ambas · rico · mín 5x5, ideal 7x6
Conceito: tudo gira em volta da lareira, no meio da parede comprida. Dois sofás ficam frente a frente, perpendiculares ao fogo, com a mesa de centro entre eles e as poltronas fechando o U; o piano, as estantes e o louceiro ocupam as outras paredes. Fontes: https://www.gla.ac.uk/myglasgow/library/files/special/teach/domestic/drawing.html (a lareira centrada na parede lateral, oposta às janelas; os cantinhos ao lado; as mesinhas de enfeite) e https://castlery.com/us/blog/living-room-furniture-layout (a sala simétrica formal, com os assentos de frente).
- *lareira (fogo, parede, 1) lareira (hoje marcada só medieval nos modelos) · *sofás (assento, junto da lareira sul, frente a frente, 2) sofa · centro (mesaComCadeiras sem cadeiras, meio, 0-1) FALTA mesa de centro baixa
- poltronas (assento, junto da mesa de centro sul, 0-2/14) poltrona · piano (enfeite, parede, 0-1/24) piano · louceiro (estante, parede, 0-1/16) FALTA louceiro ou étagère com louça · livros (estante, parede, 0-1/16) estanteDeLivros
- vasos (enfeite, canto, 0-2/14) vaso · relógio (enfeite, canto, 0-1/24) relogioDePe · quadros (enfeite, parede, 0-2/12) pintura · tapete (enfeite, meio, 0-1/20) tapete

### S3 Sala da TV · moderno · pobre, médio · mín 4x4, ideal 6x5
Conceito: a TV fica numa parede e o sofá na da frente, virado para ela, com as poltronas ao lado. A mesa de centro e o tapete ocupam o meio, e a luminária e o ventilador, os cantos. Fonte: https://castlery.com/us/blog/living-room-furniture-layout (a TV no centro de uma parede, o sofá de frente e as poltronas ao lado).
- *sofá (assento, parede longe da porta, 1) sofa, FALTA sofá moderno (M4) · *tv (enfeite, parede oposta ao sofá, 1) FALTA televisão com rack (M9) · poltronas (assento, uma junto do sofá a leste e outra a oeste, 0-1 cada) poltrona, FALTA poltrona reclinável (M4)
- centro (mesaComCadeiras sem cadeiras, junto do sofá sul, 0-1) FALTA mesa de centro (M4) · tapete (enfeite, junto do sofá sul, 0-1/16) tapete · luz (enfeite, canto, 0-1/14) FALTA luminária de chão (M4) · vento (enfeite, canto, 0-1/16) FALTA ar-condicionado ou ventilador de pé (M4) · estante (estante, parede, 0-1/16) estanteDeLivros, FALTA estante moderna (M4)

### S4 Canto em L · ambas · médio · mín 3x3, ideal 4x4
Conceito: na sala pequena, o sofá encosta num canto, a poltrona fecha o L e a mesinha fica no ângulo. No canto oposto vai a poltrona de leitura, com a luz e a estante. Fonte: https://castlery.com/us/blog/living-room-furniture-layout (o arranjo em L e o canto de leitura).
- *sofá (assento, canto, 1) sofa, bancoCorrido (pobre), FALTA sofá de canto em L · poltrona (assento, junto do sofá leste, 0-1) poltrona · mesinha (mesaComCadeiras sem cadeiras, junto do sofá sul, 0-1) mesaRedonda
- leitura (assento, canto, 0-1/9) poltrona · luz (enfeite, junto da leitura, 0-1) candelabroDeChao (medieval), FALTA luminária de chão (M4, moderno) · livros (estante, parede, 0-1/10) estanteDeLivros · vaso (enfeite, canto, 0-1/12) vaso

### S5 Casa de um cômodo, chão de terra · medieval · pobre · mín 3x3, ideal 4x4
Conceito: o fogo fica aceso no meio do chão, sem chaminé, com bancos de tronco em volta. Há a esteira, a mesa de caixote encostada, a roca no canto, o barril e os sacos: ali se cozinha, se come, se fia e se conversa. Fontes: https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England (o fogo central sempre aceso), https://inkwellideas.com/2013/11/7-medieval-home-battlemats/ (as casas pobres de chão de terra, com um cômodo para cozinhar, comer e viver) e https://www.medievalists.net/2024/11/inside-medieval-homes/ (as ferramentas de fiar e tecer).
- *fogo (fogo, meio, 1) caldeirao, fogueira · bancos (assento, um junto do fogo ao norte e outro ao sul, 0-1 cada) bancoDeTronco · mesa (mesaComCadeiras, parede, 0-1/10) mesaDeCaixote, cadeiras cadeiraRemendada 1-2
- roca (bancada, canto, 0-1/12) rocaDeFiar, tearDePedal (médio) · esteira (enfeite, parede, 0-1/10) esteiraDePalha · barril (guarda, canto, 0-1/10) barril, sacosDeGrao · cesto (guarda, canto, 0-1/12) cestoDeVime

### S6 Quitinete (sala, cozinha e cama num cômodo só) · moderno · pobre, médio · mín 5x4, ideal 8x4
Conceito: as zonas vão em fila, do público ao privado. Perto da porta fica a cozinha de uma parede só; depois vem a mesa de dois lugares; o sofá fica de costas para a cama e serve de divisória; a cama fica no fundo. Fontes: https://www.livingetc.com/ideas/studio-apartment-layout-ideas (a planta linear sala-cozinha-quarto-banheiro e as divisórias) e https://www.dezeen.com/2021/07/29/dezeen-guide-kitchen-layouts/ (a cozinha de uma parede só para o espaço pequeno).
- *sofá (assento, meio, 1) sofa, FALTA sofá moderno (M4) · cama (cama, parede longe da porta, 0-1) camaDeCasal (médio), catre (pobre) · cozinha (bancada, parede perto da porta, 1-2/10) pia, fogao, geladeira
- mesa (mesaComCadeiras, parede, 0-1/12) mesaQuadrada, cadeiras cadeiraDePlastico 2 · micro (bancada, em cima da cozinha, 0-1) FALTA micro-ondas (M4) · divisória (armario, junto da cama sul, 0-1) biombo, FALTA estante moderna vazada (M4) · tv (enfeite, parede, 0-1) FALTA televisão (M9)

## Cozinha (6 variantes; a `COZINHA` de hoje fica perto da C4)

### C1 Cozinha de castelo · medieval · rico · mín 6x5, ideal 8x7
Conceito: no fundo fica a lareira comprida de cozinhar, com caldeirão e espeto, e o forno de pão ao lado. As mesas de trabalho ocupam o meio e as paredes; a carne fica pendurada, os barris e os potes nos cantos, e o lugar de lavar a louça num canto. Fontes: https://www.encyclopedia.com/history/news-wires-white-papers-and-books/lords-and-ladies-kitchens-castles (a lareira de 2,5 a 3 m, as varas para as panelas, os espetos, o forno de barro e as fileiras de mesas nas paredes e no meio) e https://castlesandmanorhouses.com/life_01_rooms.htm (os ganchos de carne da despensa fria).
- *fogo (fogo, parede longe da porta, 1) lareira, FALTA lareira de cozinha com espeto e cremalheira · forno (fogo, junto do fogo leste, 0-1) fornoDePao · caldeirão (fogo, junto do fogo sul, 0-1) caldeirao
- mesas (bancada, meio, 1-2/20) mesaDeCorte, mesa · bancadas (bancada, parede, 1-3/10) aparador, armario · carne (guarda, parede, 0-2/14) ganchoComCarne · louça (bancada, canto, 0-1/20) FALTA pia de pedra (tanque de lavar)
- barris (guarda, canto, 0-3/10) barril, sacosDeGrao · potes (estante, parede, 0-2/14) prateleiraDePotes · balde (guarda, junto do fogo, 0-1) balde

### C2 Cozinha de chão do camponês · medieval · pobre · mín 3x3, ideal 4x4
Conceito: o caldeirão fica sobre o fogo aberto, no meio do chão. A mesa e o banco encostam na parede, e em volta ficam os potes de barro, as ânforas, os sacos e, num canto, a tina de fermentar a cerveja. Fonte: https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England (a panela no fogo ou pendurada sobre ele, as vasilhas de barro e de latão, os baús e as tinas, a cerveja feita em casa).
- *fogo (fogo, meio, 1) caldeirao, fogueira · mesa (mesaComCadeiras, parede, 0-1/9) mesaDeCaixote, mesa (médio), cadeiras bancoCorrido, banqueta 1-2
- potes (estante, parede, 0-1/10) prateleiraDePotes · ânforas (guarda, canto, 0-1/10) anforasDeBarro · grãos (guarda, parede, 0-1/10) sacosDeGrao · tina (guarda, canto, 0-1/14) FALTA tina de fermentar · cesto (guarda, canto, 0-1/12) cestoDeVime · balde (guarda, junto do fogo, 0-1) balde

### C3 Cozinha corredor · ambas · médio · mín 3x4, ideal 3x6
Conceito: na cozinha estreita, duas filas de bancada correm pelas paredes compridas, com o fogão de um lado e a pia do outro; a passagem do meio leva à sala do fundo. Fonte: https://www.dezeen.com/2021/07/29/dezeen-guide-kitchen-layouts/ (a cozinha galley: duas filas paralelas, o triângulo de trabalho e a refeição do outro lado da cozinha).
- *fogão (fogo, parede, 1) fogao · *bancadas (bancada, parede, 2-4/5) armario, aparador · pia (bancada, parede oposta ao fogão, 0-1) pia (moderno), FALTA pia de pedra (medieval)
- fria (guarda, parede perto da porta, 0-1) geladeira (moderno), barril (medieval) · potes (estante, parede, 0-1/10) prateleiraDePotes · lixo (guarda, canto, 0-1/12) lixeiraDePedal (moderno)

### C4 Cozinha em U com mesa · ambas · médio · mín 4x4, ideal 5x5
Conceito: as bancadas cobrem três paredes, o fundo e as laterais, com o fogão no fundo; no meio fica a mesa redonda da família. Fonte: https://www.dezeen.com/2021/07/29/dezeen-guide-kitchen-layouts/ (o U com o fogão, a pia e a geladeira perto; a cozinha com a mesa de jantar junto).
- *fogão (fogo, parede longe da porta, 1) fogao · *bancadas (bancada, parede, 2-4/6) armario, aparador, FALTA armário de cozinha (M4, moderno) · cantos (bancada, canto, 0-2) aparador
- pia (bancada, parede, 0-1) pia (moderno), FALTA pia de pedra (medieval) · fria (guarda, canto, 0-1) geladeira (moderno), barril (medieval) · *mesa (mesaComCadeiras, meio, 1) mesaRedonda, mesa, cadeiras cadeira 3-4

### C5 Cozinha moderna com ilha · moderno · rico · mín 5x4, ideal 6x5
Conceito: as bancadas formam um L numa esquina, com o fogão e a pia, e a geladeira fica na ponta. A ilha fica solta no meio, com banquetas de um lado para o café. Fonte: https://www.dezeen.com/2021/07/29/dezeen-guide-kitchen-layouts/ (o L na esquina; a ilha solta com balcão de café).
- *fogão (fogo, parede, 1) fogao, FALTA fogão a gás (M4) · *bancadas (bancada, canto e parede, 2-4/6) armario, FALTA armário de cozinha (M4) · pia (bancada, parede, 1) pia · geladeira (guarda, canto, 1) geladeira
- *ilha (balcao, meio, 1) balcao, FALTA ilha de cozinha · banquetas (assento, junto da ilha sul, 2-3) banqueta, FALTA banquinho de balcão (M2) · micro (bancada, em cima da bancada, 0-1) FALTA micro-ondas (M4) · lixo (guarda, canto, 0-1) lixeiraDePedal

### C6 Cozinha de fazenda · ambas · médio · mín 4x4, ideal 6x5
Conceito: no centro fica a mesa comprida onde a família inteira come. O fogão a lenha fica no fundo, com a lenha ao lado, o louceiro na parede e os barris e cestos nos cantos. Fontes: https://marketplace.roll20.net/browse/set/31713/lord-stendors-chest-of-maps-inns-and-taverns (a estalagem rural: cozinha com despensa ao lado, cervejaria com tinas e barris) e https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England (as vasilhas, os baús e as tinas da cozinha).
- *fogo (fogo, parede longe da porta, 1) fogao, fornoDePao (rico), FALTA fogão a lenha de ferro · lenha (guarda, junto do fogo leste, 0-1) troncos · *mesa (mesaComCadeiras, meio, 1) mesa, mesaDeBanquete (rico), cadeiras bancoCorrido 2-4
- louceiro (estante, parede, 0-1/14) aparador, FALTA louceiro ou étagère com louça · pia (bancada, parede, 0-1) FALTA pia de pedra · barris (guarda, canto, 0-2/12) barril · cestos (guarda, canto, 0-1/12) cestoDeVime · potes (estante, parede, 0-1/14) prateleiraDePotes

## Banheiro (5 variantes; o `BANHEIRO` de hoje fica entre B1 e B3)

### B1 Banho de tina com tenda · medieval · médio, rico · mín 3x3, ideal 4x4
Conceito: a tina de madeira fica no meio, com um pano armado por cima como uma tenda. O braseiro esquenta a água, e em volta ficam os baldes, o banquinho, o lavatório com jarro e o biombo. Fonte: https://www.medievalists.net/2023/11/people-middle-ages-baths/ (a tina de madeira com o pano em forma de tenda, a água quente trazida em jarros, os lençóis pendurados, as ervas).
- *tina (banheiro, meio, 1) tinaDeMadeira, banheira (rico), FALTA tina com dossel de pano · fogo (fogo, canto, 0-1) braseiro, lareira (rico) · baldes (guarda, junto da tina, 0-2/8) balde
- banco (assento, junto da tina sul, 0-1) banqueta · lavatório (banheiro, parede, 0-1/8) lavatorioComJarro · biombo (armario, parede perto da porta, 0-1/12) biombo · toalhas (armario, parede, 0-1/12) prateleiraDeToalhas

### B2 Latrina de parede (garderobe) · medieval · pobre, médio · mín 1x2 (nicho), ideal 2x2
Conceito: é um cubículo apertado, com o assento de tábua sobre o furo na parede de fora, o balde e o cesto de feno ou de folhas. No castelo, também guarda as capas penduradas. Fontes: https://en.wikipedia.org/wiki/Garderobe (o furo na parede que despeja no fosso; o quartinho que guardava roupa) e https://castlesandmanorhouses.com/life_01_rooms.htm (as capas guardadas na latrina).
- *assento (banheiro, parede longe da porta, 1) privada, latrinaDeCela (pobre) · balde (guarda, canto, 0-1) balde · feno (guarda, junto do assento, 0-1) cestoDeVime · capas (enfeite, parede, 0-1) FALTA cabideiro de parede com roupa

### B3 Banheiro em linha · moderno · pobre, médio · mín 2x3, ideal 2x4
Conceito: é o banheiro de apartamento: a pia perto da porta, o vaso no meio e a banheira ou o box no fundo, tudo na mesma parede comprida. Fonte: https://www.bobvila.com/interior/bathroom-layout-ideas/ (o banheiro em linha: o gabinete na porta, depois o vaso, depois a banheira no fundo).
- *vaso (banheiro, parede, 1) vasoSanitarioModerno · banho (banheiro, parede longe da porta, 1) banheiraModerna (médio), boxDeChuveiro (pobre) · pia (banheiro, parede perto da porta, 1) gabineteDeBanheiro
- papel (enfeite, junto do vaso leste, 0-1) portaPapel · lixeira (guarda, junto do vaso oeste, 0-1) lixeiraDePedal · toalha (armario, junto do banho, 0-1) toalheiro · tapete (enfeite, junto do banho sul, 0-1) tapeteDeBanheiro · cesto (guarda, canto, 0-1/8) cestoDeRoupa

### B4 Banheiro de suíte · moderno · rico · mín 4x3, ideal 5x4
Conceito: as duas pias ficam lado a lado numa parede, e o vaso e o bidê num nicho da parede oposta. O box vai no canto do fundo e a banheira fica solta no meio. Fonte: https://www.bobvila.com/interior/bathroom-layout-ideas/ (o banheiro principal dividido: pias duplas, o vaso separado, o box no fundo e a banheira solta ao lado).
- *banheira (banheiro, meio, 1) banheiraModerna, FALTA banheira de pés solta · box (banheiro, canto longe da porta, 0-1) boxDeChuveiro · pias (banheiro, parede, 1-2) gabineteDeBanheiro, FALTA pia dupla
- vaso (banheiro, parede, 1) vasoSanitarioModerno · bidê (banheiro, junto do vaso leste, 0-1) bide · armário (armario, parede, 0-1/10) armarioDeBanheiro · frascos (estante, parede, 0-1/12) prateleiraDeFrascos · toalha (armario, parede, 0-1) toalheiro · tapete (enfeite, junto da banheira sul, 0-1) tapeteDeBanheiro

### B5 Banheiro coletivo · ambas · pobre, médio · mín 4x4, ideal 6x5
Conceito: é o vestiário de quartel, escola ou pensão. Os chuveiros ficam em fila numa parede, as privadas com divisória na outra, o banco no meio e os armários na porta. No medieval, é a latrina do dormitório, com várias bocas numa tábua comprida. Fontes: https://www.bobvila.com/interior/bathroom-layout-ideas/ (o banheiro galley, com as peças em paredes opostas e a passagem no meio) e https://binhampriory.org/?p=1117 (a latrina do dormitório: assentos de madeira sobre uma vala comprida).
- *chuveiros (banheiro, parede, 2-5/4) chuveiroColetivo (moderno), tinaDeMadeira (medieval) · *privadas (banheiro, parede, 1-4/5) vasoSanitarioModerno (moderno), FALTA latrina coletiva de tábua (medieval) · divisórias (armario, junto das privadas, 0-4) FALTA divisória de box sanitário
- banco (assento, meio, 0-2/10) bancoCorrido · armários (armario, parede perto da porta, 0-4/6) armarioDeVestiario (moderno) · pias (banheiro, parede, 0-2/8) gabineteDeBanheiro, FALTA pia coletiva de calha · ralo (enfeite, meio, 0-1) raloDeMasmorra

## Cela (5 variantes; a `CELA` de hoje fica entre X2 e X3)

### X1 Masmorra · medieval · pobre · mín 2x2, ideal 3x3
Conceito: não há cama. A palha fica no canto, os grilhões e a bola de ferro na parede do fundo, e há o balde de dejetos, o ralo e os ossos de quem veio antes. Fontes: https://czepeku.com/store/product/medieval-jail (as celas, os instrumentos de tortura e as variantes alagada e "humana") e https://en.wikipedia.org/wiki/Prison_cell (a solitária, às vezes sem móvel nenhum).
- *grilhões (guarda, parede longe da porta, 1) grilhoesDeParede · palha (cama, canto, 0-1) esteiraDePalha, camaDeTrapos · bola (enfeite, junto dos grilhões sul, 0-1) bolaDeFerroComCorrente
- balde (guarda, canto, 1) baldeDeDejetos · ralo (enfeite, meio, 0-1) raloDeMasmorra · ossos (enfeite, canto, 0-1/9) ossos, cranio · comida (guarda, junto da palha, 0-1) FALTA caneca e prato de prisioneiro

### X2 Cela da cadeia da vila · ambas · médio · mín 2x3, ideal 3x3
Conceito: é uma cela para dois, com um catre em cada parede comprida (ou um beliche), a latrina no canto do fundo, o banco e a trouxa de cada preso. Fonte: https://en.wikipedia.org/wiki/Prison_cell (a cela dupla com beliche; a área mínima de 5,4 m² por preso sozinho).
- *catres (cama, parede, 1-2) catreDeFerro, beliche (moderno), FALTA beliche de madeira (medieval) · latrina (banheiro, canto longe da porta, 1) latrinaDeCela (medieval), vasoComPiaDeAco (moderno)
- mesinha (mesaComCadeiras, parede, 0-1/8) mesinhaDeCela · banco (assento, parede, 0-1/8) bancoDePedra · trouxas (guarda, junto dos catres sul, 0-2) trouxaDeRoupa

### X3 Cela de delegacia (individual) · moderno · médio · mín 2x2, ideal 2x3
Conceito: só tem o que é fixo: a cama de aço ou a laje de concreto numa parede, o vaso-pia de inox no canto do fundo e uma prateleira. Fonte: https://en.wikipedia.org/wiki/Prison_cell (a cama de aço ou a laje com colchão; o vaso e a pia numa peça só de inox).
- *cama (cama, parede, 1) catreDeFerro, FALTA cama de laje de concreto · vaso (banheiro, canto longe da porta, 1) vasoComPiaDeAco · prateleira (estante, parede, 0-1) FALTA mesa e prateleira chumbadas na parede

### X4 Xadrez coletivo (cela de triagem) · ambas · pobre · mín 3x4, ideal 4x6
Conceito: é a cela de quem acabou de ser preso. Os bancos de pedra ou de concreto correm pelas paredes, o ralo fica no meio e a latrina aberta no canto; quando lota, entram esteiras no chão. Fonte: https://en.wikipedia.org/wiki/Prison_cell (a cela de espera da delegacia; o alojamento coletivo com 3,4 m² por pessoa).
- *bancos (assento, parede, 2-4/6) bancoDePedra (medieval), bancoCorrido (moderno) · latrina (banheiro, canto, 1) latrinaDeCela (medieval), vasoComPiaDeAco (moderno)
- ralo (enfeite, meio, 0-1) raloDeMasmorra · esteiras (cama, parede, 0-3/8) esteiraDePalha (medieval), camaDeTrapos · balde (guarda, canto, 0-1) baldeDeDejetos

### X5 Prisão do refém nobre · medieval · rico · mín 3x3, ideal 4x4
Conceito: é uma prisão confortável numa torre, com cama de verdade, escrivaninha com vela para as cartas, baú, tapete e penico, e nada de grilhões. Fontes: https://lost-shores-workshop.itch.io/dreadhold-battlemaps (as celas de residentes voluntários e a cela "bem confortável") e https://czepeku.com/store/product/medieval-jail (a variante "humana", sem tortura).
- *cama (cama, parede longe da porta, 1) catre, camaDeCasal · escrita (mesaComCadeiras, parede, 0-1) escrivaninha, cadeiras cadeira 1 · vela (enfeite, junto da escrita leste, 0-1) velaNoPires
- baú (guarda, parede, 0-1) bau · tapete (enfeite, meio, 0-1/12) tapete · penico (guarda, canto, 0-1) FALTA penico de barro

## Depósito (5 variantes; o `DEPOSITO` de hoje é a D5 sem bancada)

### D1 Adega de barris · ambas · médio, rico · mín 3x4, ideal 5x7
Conceito: os barris ficam deitados em suportes nas duas paredes compridas, com o corredor no meio. O tonel grande vai no fundo, e perto da porta ficam a garrafeira e a mesinha de provar. Fontes: https://triskeleheritage.triskelepublishing.com/2025/07/15/mediaeval-mythbusting-blog-30-some-thoughts-on-cellars/ (os suportes de barril; a adega de cerveja e a de vinho, cada uma com sua escada) e https://en.wikipedia.org/wiki/Buttery_(room) (os barris e as garrafas; a escada para a adega de cerveja).
- *barris (guarda, parede, 2-6/5) barrisDeitados · tonel (guarda, parede longe da porta, 0-1/20) tonelDeAdega · garrafas (estante, parede, 0-2/10) FALTA garrafeira (estante de vinho)
- prova (mesaComCadeiras, parede perto da porta, 0-1/15) mesaRedonda, cadeiras banqueta 1-2 · soltos (guarda, canto, 0-2/10) barril · luz (enfeite, parede, 0-1) tochaDeParede (medieval)

### D2 Despensa · ambas · médio · mín 2x2, ideal 3x4
Conceito: as prateleiras de potes formam um U nas três paredes. A carne fica pendurada na parede fria, os sacos e os cestos no chão e o barril de salga no canto. Fontes: https://castlesandmanorhouses.com/life_01_rooms.htm (a despensa com ganchos de carne no teto, lajes e prateleiras, no lado mais frio) e https://www.homesandgardens.com/ideas/walk-in-pantry-ideas (as prateleiras até o teto e as coisas agrupadas em cestos).
- *potes (estante, parede, 1-4/4) prateleiraDePotes, prateleiraDeDeposito (moderno) · carne (guarda, parede, 0-2/8) ganchoComCarne (medieval) · grãos (guarda, canto, 0-2/8) sacosDeGrao
- cestos (guarda, canto, 0-2/8) cestoDeVime · ânforas (guarda, parede, 0-1/10) anforasDeBarro (medieval) · salga (guarda, canto, 0-1/12) barrilDePeixe · fria (guarda, parede, 0-1) geladeira (moderno)

### D3 Porão de raízes · ambas · pobre, médio · mín 2x3, ideal 3x4
Conceito: é o porão escuro da fazenda. As prateleiras de madeira ficam afastadas da parede, e no chão do fundo vão as caixas de areia com cenoura e beterraba. Completam o porão os sacos de batata, os potes de conserva e a escada de mão na entrada. Fonte: https://www.almanac.com/content/root-cellars-types-and-storage-tips (as prateleiras de madeira afastadas da parede, as caixas de areia, a parte úmida longe da porta).
- *prateleiras (estante, parede, 1-3/5) prateleiraDePotes, prateleiraDeDeposito · areia (guarda, parede longe da porta, 0-2/8) FALTA caixa de areia com raízes · sacos (guarda, canto, 0-2/8) sacosDeGrao
- potes (guarda, canto, 0-1/10) anforasDeBarro · cestos (guarda, canto, 0-1/10) cestoDeVime · escada (enfeite, parede perto da porta, 0-1) escadaDeMao, alcapao

### D4 Armazém do mercador · medieval · rico · mín 5x5, ideal 7x7
Conceito: é o porão abobadado de quem vende pano e vinho. As pilhas de caixas formam fileiras com corredores, os rolos de tecido ficam nas paredes, com as ânforas; a balança e a mesa do escrivão ficam na porta e o cofre no canto do fundo. Fontes: https://castlesandmanorhouses.com/life_01_rooms.htm (os porões abobadados de depósito, alguns alugados como loja) e https://triskeleheritage.triskelepublishing.com/2025/07/15/mediaeval-mythbusting-blog-30-some-thoughts-on-cellars/ (as adegas debaixo do salão).
- *pilhas (guarda, fileira, 2-6/8) pilhaDeCaixas, caixa · tecidos (estante, parede, 0-3/10) rolosDeTecido · ânforas (guarda, canto, 0-2/12) anforasDeBarro, barril
- balança (bancada, parede perto da porta, 0-1) balancaDeMercador · escrivão (mesaComCadeiras, parede perto da porta, 0-1/16) escrivaninha, cadeiras cadeira 1 · cofre (guarda, canto longe da porta, 0-1/20) cofre · baús (guarda, parede, 0-2/12) bau

### D5 Garagem e quartinho de bagunça · moderno · médio · mín 3x3, ideal 5x4
Conceito: a bancada de ferramentas fica na parede do fundo, com o armário trancado ao lado, e as estantes de metal na parede lateral. As caixas e os paletes ficam empilhados, a bicicleta na parede e o lixo perto da porta. Fonte: https://www.thisoldhouse.com/garages/create-your-own-garage-storage-plan (as zonas da garagem: a bancada no fundo com o armário trancado, as estantes estreitas na lateral, o uso diário perto da porta).
- *estantes (estante, parede, 1-4/6) prateleiraDeDeposito, FALTA estante de aço moderna · bancada (bancada, parede longe da porta, 0-1) bancadaDeFerramentas · armário (armario, junto da bancada leste, 0-1) armarioDeFerro
- caixas (guarda, canto, 0-3/6) caixa, pilhaDeCaixas, paletesDeMadeira · bicicleta (enfeite, parede, 0-1/12) FALTA bicicleta (M8) · lixo (guarda, parede perto da porta, 0-1) lixeiraDePedal · carrinho (guarda, canto, 0-1/14) carrinhoDeMao · lavar (bancada, parede, 0-1/14) maquinaDeLavar

## As peças que FALTAM, por quantas variantes pedem

| Peça que falta | Variantes | Quantas | Já planejada |
|---|---|---|---|
| pia de pedra (tanque de lavar medieval) | C1, C3, C4, C6 | 4 | não |
| televisão (com rack ou em cima da cômoda) | Q6, S3, S6 | 3 | M9 |
| penico de barro | Q1, Q3, X5 | 3 | não |
| cabideiro ou ganchos de parede com roupa | Q2, Q3, B2 | 3 | não |
| mesa de centro (baixa de madeira; de vidro no moderno) | S2, S3 | 2 | M4 (vidro) |
| cômoda | Q5, Q6 | 2 | M4 |
| ar-condicionado ou ventilador de pé | Q6, S3 | 2 | M4 |
| luminária de chão | S3, S4 | 2 | M4 |
| sofá moderno | S3, S6 | 2 | M4 |
| estante moderna (vazada, serve de divisória) | S3, S6 | 2 | M4 |
| micro-ondas | C5, S6 | 2 | M4 |
| armário de cozinha moderno | C4, C5 | 2 | M4 |
| louceiro ou étagère com louça | S2, C6 | 2 | não |
| beliche de madeira (medieval) | Q2, X2 | 2 | não |

Pedidas por uma variante só:
- Quarto: cama box (Q6, M4), criado-mudo com abajur (Q6), penteadeira com espelho (Q4), cadeira de balanço, cavalinho de balanço e baú de brinquedos (Q5).
- Sala: poltrona reclinável (S3, M4), sofá de canto em L (S4).
- Cozinha: lareira de cozinha com espeto e cremalheira (C1), tina de fermentar (C2), fogão a lenha de ferro (C6), fogão a gás (C5, M4), ilha de cozinha (C5), banquinho de balcão (C5, M2).
- Banheiro: tina com dossel de pano (B1), banheira de pés solta e pia dupla (B4), latrina coletiva de tábua, divisória de box sanitário e pia coletiva de calha (B5).
- Cela: caneca e prato de prisioneiro (X1), cama de laje de concreto e mesa e prateleira chumbadas na parede (X3).
- Depósito: garrafeira (D1), caixa de areia com raízes (D3), estante de aço moderna (D5), bicicleta (D5, M8).

## O que as variantes pedem do arranjo, além de peça nova
- "Na parede oposta a X" e "frente a frente": o sofá diante da TV (S3), os dois sofás vitorianos (S2), a pia diante do fogão (C3) e a lareira diante da cama (Q1).
- "Em cima de X": a TV na cômoda (Q6) e o micro-ondas na bancada (C5, S6).
- "Um de cada lado" numa peça só: hoje são duas peças, uma a leste e outra a oeste (Q1, Q4, Q6, S3, S5).
- "Fileira com corredor" sem peça principal para olhar: as pilhas do armazém (D4) e os beliches do dormitório (Q2).
- A lareira só vale como candidato medieval nos modelos; a sala vitoriana (S2) pede a lareira também no moderno.
- B2, X1, X3 e D2 funcionam em salas menores que 3x3, mas o teste de hoje começa em 3x3.
