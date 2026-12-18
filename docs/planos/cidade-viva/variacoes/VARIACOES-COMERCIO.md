# Variações de interior: comércio, trabalho e mistério

Pesquisa de 17-18/12/2026 para os interiores prontos (parte 4 da Cidade viva, `client/src/regras/interior/`).
6 cômodos x 6 variantes = 36 arranjos. Só a ideia de cada arranjo, escrita com palavras nossas; nada copiado de texto nem de arte.

Como ler:
- Cabeçalho: época · padrão · tamanho em casas (mínimo e ideal) e o conceito em 1 linha.
- Peça: **nome**: papel, onde, quantas → candidatos. `obrig.` = obrigatória. Quantas: `1`, `0-3`, `1-4 /12c` (mais uma a cada 12 casas de chão).
- Onde: `parede`, `parede longe` / `parede perto` (da porta), `canto`, `meio`, `fileira`, `junto de X (lado)`. O papel é um dos 12 de `PapelDaPeca`; o palco, o caixão e o círculo usam `altar` porque são o foco no fundo ou no centro.
- `≈tipo` = tapa-buraco que serve, mas não é a peça certa. `FALTA: ...` = não existe no catálogo; `(M1)` e `(M2)` = já está nos lotes planejados da parte 3.
- Inspiração: `(lida)` = abri e li a página; `(busca)` = só o resumo da busca (a página recusou o acesso ou não abri).

## Taverna (Bar no moderno)

### T1. Taverna de porto, balcão em L e barris
medieval · pobre, médio · mín 6x5, ideal 9x7. Marinheiros bebem em pé no balcão em L; barris atrás; o mar pendurado nas paredes; bancos colados nas paredes.
- **balcão**: balcao, parede longe, 1, obrig. → balcaoDeTaverna · **perna do L**: balcao, junto do balcão (leste), 0-1 → balcao · **barris**: guarda, junto do balcão (norte), 1-4 /12c → barril, barrisDeitados · **bancos de parede**: assento, parede, 1-3 /12c → bancoCorrido
- **mesas**: mesaComCadeiras, meio, 1-3 /16c (cadeiras 2-4: banqueta, cadeiraRemendada) → mesaDeCaixote (pobre), mesaQuadrada (médio) · **peixe**: guarda, canto, 0-2 /15c → barrilDePeixe, caixoteDePeixe · **o mar**: enfeite, parede, 0-3 /14c → redeDePesca, ancora, timao, cordasEnroladas · **luz**: enfeite, parede, 0-2 → lampiao
- Inspiração (lida): taverna assombrada do cais, assentos estofados ao longo das paredes e água em volta. https://www.czepeku.com/blog/dnd-maps-tavern-inn

### T2. Estalagem de fogo central e mesas compridas
medieval · médio, rico · mín 8x6, ideal 12x9. Salão comprido com o fogo no meio, mesas de cavalete com bancos corridos e um balcão curto junto da porta da cozinha.
- **fogo**: fogo, meio, 1, obrig. → ≈fogueira; FALTA: lareira central de chão com borda de pedra · **caldeirão**: bancada, junto do fogo, 0-1 → caldeirao · **mesas compridas**: mesaComCadeiras, meio, 2-4 /20c (cadeiras 2: bancoCorrido) → mesaDeBanquete (rico), mesa (médio)
- **balcão**: balcao, parede longe, 1, obrig. → balcaoDeTaverna · **tonéis**: guarda, junto do balcão (norte), 1-3 → tonelDeAdega, barril · **pratos**: estante, parede, 0-2 → prateleiraDePotes · **cadeira do dono**: assento, junto do fogo, 0-1 → cadeiraDeEspaldarAlto
- Inspiração (lida): fogo no centro do salão e mesas sobre cavaletes, https://en.wikipedia.org/wiki/Great_hall ; mesas de cavalete, banquinhos, cadeira do dono, prateleira de pratos e caldeirão no fogo, https://onestopforwriters.com/scene_settings/medieval-tavern-speculative

### T3. Bar de beco apertado
ambas · pobre · mín 3x5, ideal 4x8 (comprido e estreito). Um corredor: balcão na parede comprida com banquinhos colados, uma mesa no fundo, nada no meio.
- **balcão**: balcao, parede, 1-2 /10c, obrig. → balcaoDeTaverna (medieval), balcao (moderno) · **banquinhos**: assento, junto do balcão (sul), 2-5 /4c → banqueta; FALTA no moderno: banquinho alto de balcão (M2)
- **barris**: guarda, canto longe, 1-2 → barril · **mesa do fundo**: mesaComCadeiras, canto longe, 0-1 (cadeiras 2: cadeiraRemendada, cadeiraDePlastico) → mesaDeCaixote · **vela**: enfeite, junto da mesa, 0-1 → velaNoPires · **caixas**: guarda, canto perto, 0-1 → pilhaDeCaixas
- Inspiração (lida): quem bebe senta de um lado do balcão e quem serve fica do outro. https://en.wikipedia.org/wiki/Lunch_counter

### T4. Salão nobre com palco do bardo
ambas (no moderno: casa de música) · rico · mín 9x7, ideal 14x10. Palco no fundo oposto à porta, mesas redondas em leque, balcão de lado, lustre no meio.
- **palco**: altar (o foco), parede longe, 1, obrig. → palcoDeBardo · **instrumentos**: enfeite, junto do palco, 0-2 → harpa, tambores, piano · **mesas**: mesaComCadeiras, meio, 2-6 /14c (cadeiras 2-4: cadeiraDeEspaldarAlto, cadeira) → mesaRedonda
- **balcão**: balcao, parede, 1 → balcaoDeTaverna, balcao · **lustre**: enfeite, meio, 0-1 /40c → lustreDeVelas · **paredes**: enfeite, parede, 0-3 → tapecariaDeParede, estandarteDePe · **passadeira**: enfeite, meio, 0-1 → tapeteLongo
- Inspiração (lida): balcão de madeira retorcida com área de palco, https://www.czepeku.com/blog/dnd-maps-tavern-inn ; galeria dos músicos sobre a entrada do salão, https://en.wikipedia.org/wiki/Great_hall

### T5. Casa de jogo
ambas · pobre, médio · mín 7x6, ideal 11x8. O meio é das mesas de jogo; balcão pequeno; dardos e queda de braço nas paredes; a caixa do banqueiro no fundo.
- **mesas de jogo**: mesaComCadeiras, meio, 2-5 /12c, obrig. (cadeiras 2-4: banqueta) → mesaDeJogo · **sinuca**: mesaComCadeiras sem cadeira, meio, 0-1 /40c → mesaDeSinuca · **queda de braço**: mesaComCadeiras, meio, 0-1 → mesaDeQuedaDeBraco · **dardos**: enfeite, parede, 0-1 → alvoDeDardos
- **balcão**: balcao, parede, 1 → balcaoDeTaverna, balcao · **caixa do banqueiro**: guarda, canto longe, 1 → cofre · **ringue**: bancada, meio, 0-1 /60c, só pobre → ringueDeLuta · **roleta**: mesaComCadeiras, meio, 0-1, rico → FALTA: mesa de roleta
- Inspiração: mesas de jogo sob lanternas e um piso de cassino (lida), https://www.czepeku.com/blog/dnd-maps-tavern-inn ; dados, cartas e luta no porão (busca), https://gamewire.belloflostsouls.net/?p=45986

### T6. Lanchonete de estrada (diner)
moderno · pobre, médio · mín 6x5, ideal 10x6. Balcão comprido com banquinhos, cabines nas janelas da parede oposta, mesas de dois perto da janela, chapa atrás do balcão.
- **balcão**: balcao, parede longe, 1, obrig. → balcao · **banquinhos**: assento, junto do balcão (sul), 3-8 /3c → ≈banqueta; FALTA: banquinho alto de balcão (M2) · **chapa e geladeira**: bancada, junto do balcão (norte), 1-2 → fogao, geladeira
- **cabines**: mesaComCadeiras, parede, 1-4 /10c → FALTA: cabine (mesa presa à parede entre dois sofás de encosto alto), ≈mesa com sofa · **mesas de dois**: mesaComCadeiras, meio, 0-3 /15c (cadeiras 2: cadeira) → ≈mesaQuadrada; FALTA: mesa de lanchonete (M2) · **café**: bancada, junto do balcão, 0-1 → FALTA: máquina de café (M2) · **jukebox**: enfeite, canto, 0-1 → FALTA: jukebox
- Inspiração (lida): balcão com banquetas, cabines e mesas pequenas perto da janela, https://www.affordableseating.net/resources/guides/diner-layout-and-design-concepts ; https://en.wikipedia.org/wiki/Lunch_counter

## Loja

### L1. Armas e armaduras
medieval · médio, rico · mín 5x4, ideal 8x6. Balcão perto da porta para o dono vigiar; parede do fundo coberta de armas; manequins com armadura no meio.
- **balcão**: balcao, parede perto, 1, obrig. → balcao · **armas**: armario, parede, 1-4 /8c → suporteDeArmas, panoplia (rico) · **armaduras**: armario, meio, 0-3 /12c → manequimComArmadura, armadura (rico) · **flechas**: guarda, parede, 0-2 → aljavasEFlechas
- **amolar**: bancada, canto, 0-1 → pedraDeAmolar · **estoque**: guarda, canto longe, 0-2 → bau, caixa · **cofre**: guarda, canto longe, 0-1, rico → cofre
- Inspiração: loja de armaduras do Eckart (lida, sem descrição da planta), https://marketplace.roll20.net/browse/set/8727/medieval-armour-shop-battle-map ; loja de armas pronta num conjunto de vila (busca), https://marketplace.roll20.net/browse/set/43430/shops-and-taverns

### L2. Ervanário e boticário
medieval · pobre (curandeira), médio · mín 4x4, ideal 7x5. Parede de potes atrás do balcão, ervas secando no teto, bancada de preparo e caldeirão nos fundos, balança no balcão.
- **balcão**: balcao, parede perto, 1, obrig. → balcao · **potes**: estante, parede, 2-5 /6c → prateleiraDePotes, estanteDePocoes (rico) · **preparo**: bancada, parede longe, 1 → FALTA: bancada de boticário com almofariz e pilão, ≈mesa
- **caldeirão**: fogo, canto, 0-1 → caldeirao · **balança**: enfeite, junto do balcão, 0-1 → balancaDeMercador · **cestos**: guarda, parede, 0-3 → cestoDeVime, anforasDeBarro, sacosDeGrao · **ervas**: enfeite, parede, 0-2 → FALTA: varal de ervas secando
- Inspiração: botica alemã do séc. 17 reconstruída, com potes, almofarizes grandes e uma tartaruga pendurada no teto (busca), https://wellcomecollection.org/works/pfzudreb ; frascos de formato próprio para o veneno (lida), https://en.wikipedia.org/wiki/Apothecary

### L3. Alfaiate
ambas · médio, rico · mín 5x4, ideal 7x6. Mesa de corte grande na luz da porta, rolos de tecido nas prateleiras, biombo de prova com espelho, manequim de costura.
- **mesa de corte**: bancada, parede perto, 1, obrig. → FALTA: mesa de alfaiate comprida (tesoura, giz, fita), ≈mesa · **tecidos**: estante, parede, 1-4 /7c → rolosDeTecido, prateleiraDeDeposito · **provador**: armario, canto longe, 0-1 → biombo · **espelho**: enfeite, junto do provador, 0-1 → FALTA: espelho de corpo inteiro
- **manequim**: armario, meio, 0-2 → FALTA: manequim de costura (busto); no moderno, manequim de loja (M2) · **fiar**: bancada, canto, 0-1, medieval pobre → tearDePedal, rocaDeFiar · **roupas prontas**: armario, parede, 0-2 → guardaRoupa; FALTA no moderno: arara de roupas (M2) · **espera**: assento, parede, 0-1, rico → poltrona
- Inspiração (lida): prateleiras de tecido e miudezas, medida tomada na loja, costura sentada sobre a mesa. https://sites.udel.edu/materialmatters/2017/08/02/made-to-measure-the-tailor-shop-at-colonial-williamsburg

### L4. Livraria e sebo
ambas · médio · mín 5x5, ideal 9x7. Estantes em todas as paredes e algumas no meio formando corredores; mesa de leitura; o livro raro num pedestal.
- **estantes**: estante, parede, 2-8 /5c, obrig. → estanteDeLivros · **estantes do meio**: estante, meio, 0-3 /15c → estanteDeLivros · **balcão**: balcao, parede perto, 1 → balcao · **leitura**: mesaComCadeiras, meio, 0-1 /20c (cadeiras 1-2: cadeira, poltrona) → mesa
- **livro raro**: enfeite, meio, 0-1 → pedestalComLivro · **escada**: enfeite, junto de estante, 0-1 → escadaDeMao · **globo**: enfeite, canto, 0-1 → globoTerrestre · **pilhas**: enfeite, canto, 0-2 → FALTA: pilhas de livros no chão
- Inspiração (lida): livraria com estantes ao longo do casco e mesas cheias de curiosidades; biblioteca de fileiras compridas. https://www.czepeku.com/blog/dnd-maps-libraries-archives-bookshops

### L5. Casa de penhores
ambas · pobre, médio · mín 4x4, ideal 7x5. Balcão de vidro trancado com o cofre atrás; corredores estreitos de prateleiras com tudo misturado; espelhos no fundo.
- **balcão**: balcao, parede longe, 1, obrig. → balcao; FALTA: vitrine de balcão com tampo de vidro (M2) · **cofre**: guarda, junto do balcão (norte), 1 → cofre · **corredores**: estante, meio, 1-3 /10c → prateleiraDeDeposito · **parede de coisas**: estante, parede, 1-4 /8c → prateleiraDeDeposito
- **instrumentos**: enfeite, parede, 0-2 → harpa, tambores · **armas**: armario, parede, 0-1 → suporteDeArmas (medieval), armarioDeFerro (moderno) · **miudezas**: enfeite, canto, 0-3 → relogioDePe, pintura, navioNaGarrafa, globoTerrestre · **espelho**: enfeite, parede longe, 0-1 → FALTA: espelho de corpo inteiro
- Inspiração (lida): balcão de vidro trancado, cofre atrás dele, prateleiras em corredores estreitos e espelhos na parede do fundo. https://onestopforwriters.com/scene_settings/pawn-shop

### L6. Loja de conveniência
moderno · médio · mín 5x5, ideal 8x6. Caixa colado à porta olhando a entrada; geladeiras na parede do fundo; 2 ou 3 gôndolas paralelas apontando para elas.
- **caixa**: balcao, parede perto, 1, obrig. → ≈balcao; FALTA: balcão com caixa registradora (M2) · **geladeiras**: estante, parede longe, 1-4 /8c → ≈geladeira; FALTA: geladeira de bebidas de porta de vidro (M2) · **gôndolas**: estante, meio, 2-3 /12c → ≈prateleiraDeDeposito; FALTA: gôndola (M2)
- **freezer**: guarda, meio, 0-1 → FALTA: freezer horizontal (M2) · **café**: bancada, canto, 0-1 → FALTA: máquina de café (M2) · **lixo**: enfeite, junto da porta, 0-1 → lixeiraDePedal · **caixa eletrônico**: enfeite, parede, 0-1 → FALTA: caixa eletrônico
- Inspiração (lida): caixa de frente para a porta, geladeiras no fundo, 2 a 3 gôndolas perpendiculares a elas, miudezas no balcão. https://nrsplus.com/blog/how-to-lay-out-your-convenience-store/

## Ferraria (só medieval hoje; a F6 pede a época moderna, com o nome Oficina)

### F1. Ferraria de vila
medieval · médio · mín 5x5, ideal 8x7. Fornalha no meio da parede do fundo com o fole ao lado; bigorna a dois passos; tina d'água colada à fornalha; ferro e carvão num canto.
- **fornalha**: fogo, parede longe, 1, obrig. → fornalha · **fole**: bancada, junto da fornalha (leste ou oeste), 0-1 → fole · **bigorna**: bancada, meio, 1, obrig. → bigorna · **tina**: guarda, junto da fornalha, 1 → ≈tinaDeMadeira, balde
- **bancadas**: bancada, parede, 1-2 /12c → bancadaDeFerramentas · **ferro**: guarda, canto, 0-1 → pilhaDeLingotes · **carvão**: guarda, canto, 0-1 → FALTA: monte de carvão, ≈troncos
- Inspiração (lida): a forja tem fornalha com fole, bigorna, água ao lado da fornalha e lugar para combustível e ferro; uma parede às vezes separa o fole do fogo. https://historicalmetallurgy.org/media/mxiorxzr/hmsdatasheet303.pdf

### F2. Oficina de dois ferreiros
medieval · médio, rico · mín 8x6, ideal 11x8. Fornalha dupla na parede do fundo, uma bigorna por ferreiro, tenazes penduradas na frente do fogo, bancadas sob as janelas, porta larga.
- **fornalhas**: fogo, parede longe, 2, obrig. → fornalha · **bigornas**: bancada, meio, 2 → bigorna · **tenazes**: enfeite, junto da fornalha (sul), 0-1 → FALTA: suporte de tenazes · **tinas**: guarda, junto da fornalha, 1-2 → ≈tinaDeMadeira
- **bancadas**: bancada, parede, 2-4 /8c → bancadaDeFerramentas · **amolar**: bancada, canto perto, 0-1 → pedraDeAmolar · **martelo de pedal**: bancada, parede perto, 0-1 → FALTA: martelo de pedal · **carvão**: guarda, canto, 0-1 → FALTA: monte de carvão
- Inspiração (lida): forja dupla no meio da parede de trás, foles dos dois lados, cabide de tenazes na frente, bancadas sob as janelas. https://beautifuliron.com/cf_OldSturbridge.htm

### F3. Ferrador
medieval · pobre, médio · mín 6x5, ideal 9x7. Metade da sala livre para o cavalo, amarrado perto da porta larga; forja pequena num canto; feno e cocho.
- **fornalha**: fogo, canto longe, 1, obrig. → fornalha · **bigorna**: bancada, junto da fornalha, 1 → bigorna · **amarrar**: guarda, parede perto, 1 → posteDeAmarrarCavalos · **tronco de ferrar**: bancada, meio, 0-1 → FALTA: tronco de ferrar (armação que segura o cavalo)
- **ferraduras**: enfeite, parede, 0-1 → FALTA: painel de ferraduras · **feno**: guarda, canto, 0-2 → feno · **cocho**: guarda, parede, 0-1 → cocho · **balde**: guarda, junto da bigorna, 0-1 → balde · **roda**: enfeite, parede, 0-1 → rodaDeCarroca
- Inspiração (busca): oficina com ferramentas de ferrar no inventário, https://www.nps.gov/parkhistory/online_books/fova/hsr/hsr2-5b.htm ; série sobre a planta das oficinas de ferrador, https://www.americanfarriers.com/topics/686-in-the-farrier-shop

### F4. Armeiro
medieval · rico · mín 6x5, ideal 9x7. Oficina de armaduras com venda na frente: manequins com peças a meio caminho, armas prontas na parede, pedra de amolar.
- **bigorna**: bancada, meio, 1, obrig. → bigorna · **fornalha**: fogo, parede longe, 1 → fornalha · **manequins**: armario, parede, 1-3 /10c → manequimComArmadura, armadura · **armas prontas**: armario, parede, 1-2 → suporteDeArmas, panoplia
- **amolar**: bancada, canto, 1 → pedraDeAmolar · **bancada**: bancada, parede, 1 → bancadaDeFerramentas · **conserto**: guarda, canto, 0-1 → armaduraEnferrujada, armaduraDespedacada · **balcão**: balcao, parede perto, 0-1 → balcao · **tina**: guarda, junto da fornalha, 0-1 → ≈tinaDeMadeira
- Inspiração (lida): loja medieval que fazia e vendia no mesmo lugar, venda pela frente e oficina atrás, https://www.wealddown.co.uk/buildings/medieval-shop-from-horsham/ ; https://marketplace.roll20.net/browse/set/8727/medieval-armour-shop-battle-map

### F5. Fundição anã
medieval · rico · mín 8x8, ideal 12x10. Cadinho no centro, bigorna grande, minério chegando de carrinho pelo trilho, lingotes empilhados, braseiros nos cantos.
- **cadinho**: fogo, meio, 1, obrig. → cadinhoDeFundicao · **bigorna**: bancada, meio, 1-2 → bigorna · **fornalhas**: fogo, parede, 1-2 → fornalha · **minério**: guarda, canto, 1-2 → pilhaDeMinerio · **carrinho**: guarda, junto do minério, 0-1 → carrinhoDeMina, trilhoDeMina
- **lingotes**: guarda, parede, 1-2 → pilhaDeLingotes · **luz**: fogo, canto, 0-2 → pilarComBraseiro, braseiro · **tina**: guarda, junto da bigorna, 0-1 → ≈tinaDeMadeira · **carvão**: guarda, canto, 0-1 → FALTA: monte de carvão
- Inspiração (busca): bigorna grande numa plataforma central, https://marketplace.roll20.net/browse/set/5205/ironworks-part-3-battlemap ; forja anã da cidade, https://marketplace.roll20.net/browse/set/36246/dm-andy-maps-the-dwarven-anvil

### F6. Oficina mecânica e serralheria
moderno · pobre, médio · mín 6x6, ideal 10x8. O carro ocupa a baia do meio; bancada e ferramentas no fundo; peças em prateleiras perto da baia; balcão junto da porta, separado do serviço.
- **carro**: bancada, meio, 1, obrig. → carroModerno, carroAntigo; FALTA: elevador automotivo de duas colunas · **bancada**: bancada, parede longe, 1-2 → bancadaDeFerramentas · **peças**: estante, parede, 1-3 /10c → prateleiraDeDeposito, prateleiraDeCanos
- **carrinho**: guarda, junto do carro, 0-1 → FALTA: carrinho de ferramentas · **tambores**: guarda, canto, 0-2 → tamborQuimico · **sucata**: guarda, canto, 0-1 → sucataEngrenagens, sucataTambores · **gerador**: bancada, canto, 0-1 → gerador · **balcão**: balcao, parede perto, 0-1 → balcao · **espera**: assento, junto da porta, 0-2 → cadeiraDePlastico
- Inspiração (lida): baias no centro, carrinho de ferramentas no fundo de cada baia, peças perto delas, recepção de frente para a porta e separada da espera. https://autoleap.com/blog/auto-shop-layout-ideas-to-maximize-efficiency/

## Escritório

### E1. Casa de contas do mercador
medieval · médio, rico · mín 5x4, ideal 8x6. Mesa do mercador no fundo; escriturários em fileira virados para ela; balança, cofre e amostras de mercadoria; frio e sem enfeite.
- **mesa do mercador**: mesaComCadeiras, parede longe, 1, obrig. (cadeira 1: cadeiraDeEspaldarAlto) → escrivaninha · **escriturários**: mesaComCadeiras, fileira, 1-4 /8c (cadeira 1: banqueta) → ≈escrivaninha; FALTA: carteira alta de escriturário · **contar**: bancada, meio, 0-1 → FALTA: mesa de contar com tabuleiro de fichas
- **balança**: bancada, parede, 1 → balancaDeMercador · **cofre**: guarda, canto longe, 1 → cofre, bauDeFerro · **livros**: estante, parede, 1-2 → estanteDeLivros · **amostras**: guarda, parede perto, 0-3 → sacosDeGrao, rolosDeTecido, anforasDeBarro
- Inspiração (lida): o lugar das contas e dos avisos de pagamento, com as somas feitas num tabuleiro à vista. https://en.wikipedia.org/wiki/Counting_house

### E2. Scriptorium
medieval · médio · mín 6x5, ideal 10x7. Mesas de copista coladas nas paredes de janela, mesa grande no meio, bancos nas outras paredes, armário de livros.
- **mesas de copista**: mesaComCadeiras, parede, 2-7 /6c, obrig. (cadeira 1: banqueta) → ≈escrivaninha; FALTA: mesa de copista de tampo inclinado · **mesa central**: bancada, meio, 1 → mesa · **bancos**: assento, parede, 1-2 → bancoCorrido
- **livros**: estante, parede, 1-2 → estanteDeLivros, bau · **luz**: enfeite, junto das mesas, 0-3 → velaNoPires, candelabroDeChao
- Inspiração: copistas sentados com tinteiro, pena e lâmina; sala perto do calefatório (lida), https://en.wikipedia.org/wiki/Scriptorium ; plano de St. Gall com mesas e janelas alternadas e bancos nas paredes oeste e sul (busca), https://www.historytoday.com/secrets-scriptoria

### E3. Sala de guerra do comandante
medieval · rico · mín 6x6, ideal 9x8. Mesa de guerra com o mapa no centro; estantes dos lados com crônicas e troféus; estandartes e armadura de pé.
- **mesa de guerra**: mesaComCadeiras, meio, 1, obrig. (cadeiras 2-6: cadeiraDeEspaldarAlto) → mesaDeGuerra · **estantes**: estante, parede, 1-3 → estanteDeLivros · **estandartes**: enfeite, canto, 0-2 → estandarteDePe
- **armadura**: armario, parede, 0-2 → armadura, manequimComArmadura · **troféus**: enfeite, parede, 0-2 → panoplia, tapecariaDeParede · **lareira**: fogo, parede, 0-1 → lareira
- Inspiração (lida): mesa redonda de estratégia com o continente em relevo, estátuas de cavaleiros e estantes com histórias de campanha. https://www.czepeku.com/blog/dnd-maps-libraries-archives-bookshops

### E4. Gabinete do mago
medieval · médio, rico · mín 5x5, ideal 8x7. Escrivaninhas e estantes na parede de fora, mesa de estudo no meio, instrumentos, telescópio na janela, círculo num canto.
- **escrivaninha**: mesaComCadeiras, parede, 1-2, obrig. → escrivaninha · **estantes**: estante, parede, 2-4 → estanteDeLivros, estanteDePocoes · **mesa de estudo**: mesaComCadeiras, meio, 0-1 → mesaRedonda
- **instrumentos**: enfeite, canto, 1-3 → esferaArmilar, bolaDeCristal, globoTerrestre · **telescópio**: enfeite, parede, 0-1 → telescopio · **círculo**: enfeite, canto longe, 0-1 → circuloMagico · **poções**: fogo, canto, 0-1 → caldeirao · **livro aberto**: enfeite, meio, 0-1 → pedestalComLivro
- Inspiração (lida): biblioteca e estudo com mesas e estantes na parede de fora e mesa de estudo coletiva; telescópio no teto; círculo mágico no porão. https://inkwellideas.com/2021/01/wizards-tower-battlemat/

### E5. Escritório de detetive particular
moderno · pobre, médio · mín 4x4, ideal 6x5. Mesa pesada no fundo, virada para a porta; arquivo atrás; quadro de investigação na parede lateral; poltronas do cliente na frente da mesa.
- **mesa**: mesaComCadeiras, parede longe, 1, obrig. (cadeira 1: cadeiraGiratoria) → ≈escrivaninha; FALTA: mesa de escritório (M1) · **cliente**: assento, junto da mesa (sul), 1-2 → poltrona, cadeira · **arquivo**: armario, parede, 1-2 → ≈armarioDeFerro; FALTA: gaveteiro de arquivo (M1)
- **quadro**: enfeite, parede, 1 → ≈quadroDeAvisos; FALTA: quadro de investigação (M1) · **luz**: enfeite, junto da mesa, 0-1 → luminariaArticulada · **máquina**: enfeite, junto da mesa, 0-1 → maquinaDeEscrever · **sofá**: assento, parede, 0-1 → sofa · **cabide**: enfeite, canto perto, 0-1 → FALTA: cabide de pé
- Inspiração (busca): sala em três zonas, mesa angulada para a porta e estante atrás, https://www.coohom.com/article/optimizing-small-rooms-into-cozy-detective-offices ; sofás de couro na frente da mesa do chefe, https://www.washingtonian.com/2025/03/13/inside-the-world-of-private-investigators

### E6. Repartição e cartório
moderno · médio · mín 6x5, ideal 9x7. Balcão de atendimento atravessado perto da porta; atrás, mesas com computador; arquivos de aço no fundo; espera separada do balcão.
- **balcão**: balcao, parede perto, 1, obrig. → ≈balcao; FALTA: balcão de atendimento (M1) · **mesas**: mesaComCadeiras, meio, 1-4 /10c (cadeira 1: cadeiraGiratoria) → mesaComComputador · **arquivos**: armario, parede longe, 1-4 → ≈armarioDeFerro; FALTA: gaveteiro de arquivo (M1)
- **espera**: assento, parede perto, 1-2 → ≈cadeiraDePlastico, bancoCorrido; FALTA: longarina (M1) · **avisos**: enfeite, parede, 0-1 → quadroDeAvisos · **bebedouro**: enfeite, canto perto, 0-1 → FALTA: bebedouro (M1) · **cofre**: guarda, canto longe, 0-1, rico → cofre
- Inspiração (lida): o balcão olha a porta, e juntar balcão e espera no mesmo canto é o erro comum. https://autoleap.com/blog/auto-shop-layout-ideas-to-maximize-efficiency/

## Posto da guarda (Delegacia no moderno)

### G1. Guarita do portão
medieval · pobre, médio · mín 3x3, ideal 5x4. Sala pequena colada no portão: braseiro, mesa com banquetas para o dado da ronda, armas na parede, o guincho da grade.
- **mesa**: mesaComCadeiras, meio, 1, obrig. (cadeiras 2: banqueta) → mesa, mesaDeCaixote (pobre) · **armas**: armario, parede, 1 → suporteDeArmas · **braseiro**: fogo, canto, 1 → braseiro · **chaves**: enfeite, parede perto, 0-1 → quadroDeChaves
- **flechas**: guarda, parede, 0-1 → aljavasEFlechas · **guincho da grade**: bancada, parede longe, 0-1 → guinchoDeCorrente
- Inspiração (busca): corte de castelo com a sala da guarda entre os cômodos típicos, https://www.worldhistory.org/Medieval_Castle/ ; sala da guarda reconstruída com seteiras e abóbada, https://historicengland.org.uk/services-skills/education/educational-images/outer-gatehouse-carlisle-castle-carlisle-10792

### G2. Alojamento da guarnição
ambas · pobre, médio · mín 6x5, ideal 10x7. Estrado de dormir comprido do lado oposto à lareira; mesa com bancos; baú ao pé de cada cama; armas na parede.
- **camas**: cama, parede, 2-8 /6c, obrig. → catre (medieval), beliche (moderno); FALTA: estrado de dormir corrido · **lareira**: fogo, parede, 1 → lareira (medieval), salamandra · **mesa**: mesaComCadeiras, meio, 1 (cadeiras 2: bancoCorrido) → mesa, mesaDePatio
- **baús**: guarda, junto da cama (sul), 0-4 → bau · **armas**: armario, parede, 1-2 → suporteDeArmas (medieval), armarioDeFerro (moderno) · **armários**: armario, parede, 0-3, moderno → armarioDeVestiario
- Inspiração (lida): seis soldados cozinham, comem e dormem na mesma sala; estrado em frente da lareira; mesa e bancos; seteiras. https://www.nps.gov/places/000/guardroom.htm

### G3. Gabinete do xerife
ambas (medieval: meirinho) · pobre, médio · mín 5x5, ideal 8x6, com a Cela de sub-sala. Escrivaninha perto da porta, armas e procurados na parede, fogão de ferro no meio, celas nos fundos.
- **escrivaninha**: mesaComCadeiras, parede perto, 1, obrig. → escrivaninha, mesaDoCarcereiro; FALTA: escrivaninha de tampa de correr · **armas**: armario, parede, 1 → suporteDeArmas · **procurados**: enfeite, parede, 1-2 → cartazDeProcurado, quadroDeAvisos
- **fogão**: fogo, meio, 0-1 → salamandra · **chaves**: enfeite, parede, 0-1 → quadroDeChaves · **espera**: assento, parede, 0-1 → bancoCorrido · **cela**: sub-sala → modelo Cela (com baldeDeDejetos)
- Inspiração (lida): escritório reconstruído com suporte de armas, quadro de procurados e escrivaninha de tampa; celas com beliches de três andares e balde. https://pioneeraz.org/sheriffs-office-reconstructed/

### G4. Recepção da delegacia
moderno · médio · mín 5x4, ideal 8x6. A frente pública: balcão atravessado, o policial de frente para a porta, espera nas paredes; atrás do balcão, mesas com computador.
- **balcão**: balcao, parede longe, 1, obrig. → ≈balcao; FALTA: balcão de atendimento (M1) · **espera**: assento, parede perto, 1-3 → ≈bancoCorrido, cadeiraDePlastico; FALTA: longarina (M1) · **mesas**: mesaComCadeiras, junto do balcão (norte), 1-2 (cadeira 1: cadeiraGiratoria) → mesaComComputador
- **arquivo**: armario, parede, 1-2 → ≈armarioDeFerro; FALTA: gaveteiro de arquivo (M1) · **avisos**: enfeite, parede, 1-2 → quadroDeAvisos, cartazDeProcurado · **bebedouro**: enfeite, canto perto, 0-1 → FALTA: bebedouro (M1) · **detector**: enfeite, junto da porta, 0-1 → FALTA: pórtico detector de metais (M1)
- Inspiração (lida): o preso é apresentado numa mesa diante do sargento de plantão, e há uma sala de escrita para a papelada. https://en.wikipedia.org/wiki/Custody_suite

### G5. Sala dos investigadores
moderno · médio · mín 7x6, ideal 10x8, com a sala do delegado de sub-sala. Mesas com computador em pares no meio, quadro de investigação na parede, arquivos de aço, café.
- **mesas**: mesaComCadeiras, meio, 2-6 /10c, obrig. (cadeiras 1-2: cadeiraGiratoria) → mesaComComputador; FALTA: mesa de escritório (M1) · **quadro**: enfeite, parede, 1 → ≈quadroDeAvisos; FALTA: quadro de investigação (M1)
- **arquivos**: armario, parede, 1-3 → ≈armarioDeFerro; FALTA: gaveteiro de arquivo (M1) · **evidências**: armario, canto longe, 0-1 → FALTA: armário de evidências (M1) · **café**: bancada, canto, 0-1 → FALTA: máquina de café (M2) · **luz**: enfeite, junto das mesas, 0-2 → luminariaArticulada · **retrô**: enfeite, junto da mesa, 0-1 → maquinaDeEscrever
- Inspiração (busca): mesas enfileiradas por divisão, com os arquivos ao alcance de quem está sentado, https://www.ki.com/spaces/case-studies/high-point-police-department/ ; investigação com áreas de detetive e de entrevista, https://files.portsmouthnh.gov/agendas/2025/Municipal%20Building%20Blue%20Ribbon%20Committee/IACP_DesignAdjacencies.pdf

### G6. Sala de interrogatório
ambas (medieval: sala do inquisidor) · pobre, médio · mín 3x3, ideal 4x4. Mesa no meio com uma cadeira de cada lado; paredes nuas; no medieval, a cadeira com correias e o braseiro com ferros.
- **mesa**: mesaComCadeiras, meio, 1, obrig. (cadeiras 2: cadeiraDeFerro; medieval: cadeiraDeInterrogatorio) → mesaDeFerro; FALTA: mesa de interrogatório (M1) · **luz**: enfeite, junto da mesa, 0-1 → luminariaArticulada (moderno), velaNoPires (medieval)
- **espelho**: enfeite, parede, 0-1, moderno → FALTA: espelho falso (vidro de observação) · **ferros**: fogo, canto, 0-1, medieval → braseiroComFerros · **grilhões**: enfeite, parede, 0-1, medieval → grilhoesDeParede
- Inspiração: salas de entrevista com gravação ao lado das celas (lida), https://en.wikipedia.org/wiki/Custody_suite ; sala de entrevista do tamanho de uma cela individual (busca), https://www.bia.gov/sites/default/files/dup/tcinfo/justice_detention_facilities_space_templates_june_30%2C_2011.pdf

## Templo (Capela no moderno)

### R1. Igreja de nave com bancos
ambas · médio, rico · mín 6x8, ideal 9x14. Altar no fundo sobre estrado, bancos em duas fileiras com o corredor no eixo, púlpito de lado, pia batismal e caixa de esmolas perto da porta.
- **altar**: altar, parede longe, 1, obrig. → altar · **estrado**: enfeite, junto do altar (sul), 0-1 → estradoEmMeiaLua · **bancos**: assento, fileira, 2-10 /6c → bancosDeCapela · **púlpito**: bancada, junto do altar (leste), 0-1 → FALTA: púlpito, ≈pedestalComLivro
- **pia batismal**: enfeite, meio perto da porta, 0-1 → FALTA: pia batismal · **esmolas**: enfeite, parede perto, 0-1 → FALTA: caixa de oferendas · **órgão**: enfeite, canto, 0-1, rico → ≈piano; FALTA: órgão · **velas**: enfeite, junto do altar, 1-2 → velasEOferendas, candelabroDeChao · **passadeira**: enfeite, meio, 0-1 → tapeteLongo
- Inspiração (lida): bancos fixos e bancos fechados só se espalham depois da Reforma, quando o sermão vira o centro. https://aleteia.org/2019/02/16/a-short-history-of-the-humble-pew/

### R2. Capela de vila sem bancos
medieval · pobre, médio · mín 4x6, ideal 6x10. Nave vazia onde se fica de pé; bancos de pedra só encostados nas paredes, para velhos e fracos; altar e cruz no fundo.
- **altar**: altar, parede longe, 1, obrig. → altar · **bancos de parede**: assento, parede, 2-6 /6c → bancoDePedra, bancoCorrido · **imagem**: enfeite, junto do altar (norte), 0-1 → cruzDeMadeira, estatua · **velas**: enfeite, junto do altar, 1-2 → velasEOferendas
- **esmolas**: enfeite, parede perto, 0-1 → FALTA: caixa de oferendas · regra: nenhuma peça no meio (a nave fica livre).
- Inspiração (lida): antes dos bancos de madeira, bancos de pedra sem encosto ao longo das paredes da nave. https://aleteia.org/2019/02/16/a-short-history-of-the-humble-pew/

### R3. Santuário oriental
ambas · médio · mín 5x5, ideal 8x7. Salão de oração com caixa de oferendas e sino na frente; o santuário interno fechado atrás; lanternas de pedra dos lados.
- **altar**: altar, parede longe, 1, obrig. → altar, altarRedondo · **oferendas**: enfeite, junto do altar (sul), 1 → FALTA: caixa de oferendas de madeira com grade · **sino**: enfeite, junto do altar, 0-1 → sinoNoSuporte
- **lanternas**: enfeite, parede, 2-4 → lanternaDePedra · **incenso**: fogo, meio, 0-1 → ≈braseiro; FALTA: incensário · **santuário interno**: sub-sala atrás do altar, fechada ao público.
- Inspiração (lida): o salão de culto fica na frente do santuário principal, onde o visitante não entra, https://en.wikipedia.org/wiki/Haiden_(Shinto) ; santuário no fim de uma passarela na floresta, https://www.czepeku.com/blog/dnd-maps-temples

### R4. Templo-enfermaria
ambas (moderno: hospital de caridade) · médio, rico · mín 6x8, ideal 8x16. Salão comprido com camas nas duas paredes longas, todas viradas para o altar no fundo; mesa e bancos no meio para as refeições.
- **altar**: altar, parede longe, 1, obrig. → altar · **camas**: cama, parede, 4-12 /6c → camaDeDossel (rico), catre; moderno: leitoHospitalar, macaComLencol · **mesa**: mesaComCadeiras, meio, 0-2 (cadeiras 2: bancoCorrido) → mesa
- **biombos**: enfeite, junto da cama, 0-3 → biombo · **lavar**: banheiro, parede, 0-2 → lavatorioComJarro, tinaDeMadeira · **velas**: enfeite, junto do altar, 1-2 → velasEOferendas
- Inspiração (lida): duas fileiras de camas com cortina, mesas e bancos no meio, e a capela logo depois do salão para os doentes ouvirem a missa da cama. https://en.wikipedia.org/wiki/Hospices_de_Beaune

### R5. Sala de ritual do culto
ambas · pobre, rico · mín 5x5, ideal 8x8. Círculo mágico no centro com a laje em cima, braseiros nos cantos, estátua encapuzada no fundo, velas pelo chão.
- **círculo**: altar, meio, 1, obrig. → circuloMagico · **laje**: altar, junto do círculo, 0-1 → lajeDeSacrificio, altarRedondo · **braseiros**: fogo, canto, 2-4 → braseiro, pilarComBraseiro, braseiroDeChamaFria · **ídolo**: enfeite, parede longe, 1 → estatuaEncapuzada, estatuaDeBesta, idoloDourado (rico)
- **velas**: enfeite, meio, 2-6 → velaNoPires, velasEOferendas · **livro**: enfeite, junto do círculo, 0-1 → pedestalComLivro · **sangue**: enfeite, meio, 0-1, pobre → sangueNoChao, pocoDeSangue
- Inspiração (lida): altar dentro da estátua do deus, depósito de ritual e o sangue dos sacrifícios guardado, https://www.enworld.org/threads/whats-in-a-temple.678603 ; igreja corrompida com nave em degraus até um portal, https://www.czepeku.com/blog/dnd-maps-temples

### R6. Capela de velório
moderno · médio · mín 5x6, ideal 8x10. Caixão no centro do fundo com espaço livre em volta; sofás da família na frente; fileiras de cadeiras atrás; flores, retrato e livro de presença.
- **caixão**: altar, parede longe, 1, obrig. → caixaoAberto, caixao · **família**: assento, junto do caixão (sul), 1-2 → sofa, poltrona · **cadeiras**: assento, fileira, 2-12 /4c → cadeira, bancosDeCapela; FALTA: cadeira dobrável
- **flores**: enfeite, junto do caixão, 1-4 → ≈vaso; FALTA: coroa de flores no tripé · **retrato**: enfeite, junto do caixão, 0-1 → ≈pintura; FALTA: cavalete com retrato · **velas**: enfeite, junto do caixão, 0-2 → candelabroDeChao · **púlpito**: bancada, parede longe, 0-1 → FALTA: púlpito · **presença**: enfeite, parede perto, 0-1 → pedestalComLivro · **piano**: enfeite, canto, 0-1 → piano
- Inspiração: espaço livre em volta do caixão, púlpito, piano, cavalete com retrato e livro de presença (lida), https://onestopforwriters.com/scene_settings/funeral-home ; sofás da família na frente do caixão (busca), https://pilonfamily.ca/80/Our-Facilities.html

## O que falta no catálogo (por quantas variantes pedem)

| # | Peça que falta | Variantes | Quantas | Lote |
|---|---|---|---|---|
| 1 | Gaveteiro de arquivo | E5, E6, G4, G5 | 4 | M1 |
| 2 | Máquina de café | T6, L6, G5 | 3 | M2 |
| 3 | Caixa de oferendas (esmolas, com grade no oriental) | R1, R2, R3 | 3 | nenhum |
| 4 | Monte de carvão | F1, F2, F5 | 3 | nenhum |

Pedidas por 2 variantes cada (empate no 5º lugar): púlpito (R1, R6) e espelho de corpo inteiro (L3, L5), fora dos lotes; banquinho alto de balcão (T3, T6, M2), mesa de escritório e quadro de investigação (E5, G5, M1), balcão de atendimento, longarina e bebedouro (E6, G4, M1).

Pedidas por 1 variante cada:
- Fora dos lotes: lareira central de chão (T2), mesa de roleta (T5), cabine de lanchonete (T6), jukebox (T6), bancada de boticário com almofariz e pilão (L2), varal de ervas secando (L2), mesa de alfaiate (L3), manequim de costura (L3), pilhas de livros no chão (L4), caixa eletrônico (L6), suporte de tenazes (F2), martelo de pedal (F2), tronco de ferrar (F3), painel de ferraduras (F3), elevador automotivo (F6), carrinho de ferramentas (F6), carteira alta de escriturário (E1), mesa de contar com tabuleiro (E1), mesa de copista inclinada (E2), cabide de pé (E5), espelho falso (G6), estrado de dormir corrido (G2), escrivaninha de tampa de correr (G3), pia batismal (R1), órgão (R1), incensário (R3), cadeira dobrável (R6), coroa de flores no tripé (R6), cavalete com retrato (R6).
- Já nos lotes: mesa de lanchonete (T6, M2), vitrine de balcão (L5, M2), balcão com caixa registradora (L6, M2), geladeira de bebidas (L6, M2), gôndola (L6, M2), freezer horizontal (L6, M2), arara de roupas (L3, M2), pórtico detector de metais (G4, M1), armário de evidências (G5, M1), mesa de interrogatório (G6, M1).

Tapa-buracos que se repetem (servem, mas uma peça própria ficaria melhor): tinaDeMadeira como tina de têmpera (F1, F2, F4, F5), armarioDeFerro como arquivo (E5, E6, G4, G5) e quadroDeAvisos como quadro de investigação (E5, G5).

Notas para o modelo: a perna do L (T1) já sai com o que existe, um segundo balcão `junto` do primeiro. A F6 pede que a Ferraria aceite a época moderna (nome Oficina) ou vire um modelo à parte. A R2 pede uma regra nova, "meio livre" (nada no centro da nave). G3 e G5 usam sub-sala, como o `subSala` da Delegacia de hoje.
