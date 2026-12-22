# Pacote de referências: mobília e divisão de casas

Montado em 19/12/2026, a pedido do dono ("Monte um pacote de referências, para mobiliar e também para o negócio mais avançado que a gente está fazendo, de separar uma casa e separar os cômodos da casa"), depois de a primeira mobília sair com "objetos em lugar nada a ver". A regra deste pacote: referência real antes de inventar; toda fonte com URL e licença; número sem fonte = **PALPITE**.

## Os arquivos

| Arquivo | O que tem |
|---|---|
| `medidas-e-folgas.md` | Números de móvel, folga e circulação, em metros e em casas (moderno e medieval), cada um com fonte ou PALPITE. Abre com a régua: 1 casa = 1,5 m e o catálogo de móveis é 2 a 6 vezes maior que a vida em área |
| `como-se-divide-uma-casa.md` | Como casas reais se dividem (programa por família, tipos de cômodo, gradiente, casa de um cômodo, casa longa, casa de salão, casa de cidade, taverna) e 14 regras numeradas para o gerador |
| `como-se-mobilia-um-comodo.md` | Cômodo por cômodo (sala, cozinha, quarto, banheiro, jantar, despensa, oficina, loja, taverna, escritório, anexos, hall): o que encosta, o que fica no meio, as folgas |
| `cotejo-com-o-gerador.md` | A tabela do gerador de hoje (arquivo:linha) contra a referência, os 5 pontos do conselho e a proposta de mudança em ordem de impacto (nada aplicado) |
| `escritorio.md`, `delegacia.md`, `cela.md`, `templo.md` | Rodada 10: arrumação de referência do escritório, do posto da guarda e da delegacia, da cela e do templo. Fontes vistas, regras com número e arranjos casa a casa |
| `deposito.md`, `estabulo.md`, `paiol.md`, `quintal.md` | Rodada 10: o mesmo para o depósito (base, armazém e garagem de casa), o estábulo, o paiol e o quintal |
| `imagens/` | 5 imagens em domínio público (2 plantas de Viollet-le-Duc, 3 móveis do Met), com `imagens/ATRIBUICOES.md` |

## As fontes

Confiabilidade: **alta** = norma, guia oficial, museu ou trabalho acadêmico lido de fato; **média** = enciclopédia (terciária) ou cópia secundária de norma; **baixa** = blog, fórum ou site local.

| # | Fonte | URL | O que dá | Licença exata | Imagem no repo? | Confiab. |
|---|---|---|---|---|---|---|
| F1 | Technical housing standards: Nationally Described Space Standard (governo do Reino Unido, 2015) | https://www.gov.uk/government/publications/technical-housing-standards-nationally-described-space-standard/technical-housing-standards-nationally-described-space-standard | área mínima da casa por quartos e pessoas; quarto de solteiro 7,5 m², de casal 11,5 m²; larguras; pé-direito | Open Government Licence v3.0 (Crown copyright) | sim, com atribuição (não guardei nenhuma) | alta |
| F2 | NKBA, *Kitchen Planning Guidelines with Access Standards* (base IRC 2015 e ICC A117.1-2009) | https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf | as diretrizes de cozinha: porta, triângulo, corredor de trabalho, passagem, folga atrás da cadeira, bancadas de apoio; cita ICC A117.1 (giro de 1,52 m) | direitos reservados da NKBA (documento público, sem licença aberta) | **não** | alta (guia de associação, não lei) |
| F3 | NKBA, *Kitchen & Bath Planning Guidelines with Support Spaces and Accessibility*, 4ª ed. (resumo de 2023) | https://kb.nkba.org/uploads/2023/05/2023-DC-Guidelines-1.pdf | porta, passagem, área livre de 0,76-0,815 x 1,22-1,32 m em cada aparelho | © 2022 NKBA, All Rights Reserved | **não** | alta; os números de banheiro de 18 pol e de 2 pias vieram de sites secundários (Hunker, JLC): média |
| F4 | ICC, *International Residential Code* 2021 (R304, R305, R307, R311), só por cópias secundárias | ex.: https://www.cityofboise.org/media/3924/434-irc-code-section-r305-ceiling-height.pdf ; https://larimer.gov/sites/default/files/bathroom-clearances.pdf ; https://www.revisor.mn.gov/rules/1309.0305/ | área mínima de cômodo, pé-direito, folgas do vaso, corredor, escada | o texto do ICC tem direitos reservados; as páginas do ICC recusaram a leitura (403) | **não** | média (cópias municipais; a numeração muda entre edições) |
| F5 | ICC A117.1-2009 (acessibilidade), como citada no F2 | (dentro do F2) | giro de 60 pol, área livre de 30 x 48 pol | direitos reservados | não | alta pelo F2 |
| F6 | Lifetime Homes, critério 7 (Circulation Space), Centre for Accessible Environments | https://cae.org.uk/our-services/housing-services/lifetime-homes/7-circulation-space/ | 0,75 m em volta da cama, 1,2 m na frente da bancada, giro de 1,5 m na sala | a página não traz licença (direitos do CAE) | **não** | alta (substituído em 2015 pela Part M, M4(2), na Inglaterra) |
| F7 | CubiCasa5K (Kalervo et al., 2019) | https://arxiv.org/abs/1904.01920 ; https://github.com/CubiCasa/CubiCasa5k ; https://zenodo.org/records/2613548 | 5.000 plantas (quase todas finlandesas), 12 classes de cômodo e 11 de ícone; sem estatística de área | **conflito**: o `LICENSE` do GitHub diz CC BY-NC 4.0; o Zenodo diz CC BY-NC-SA 4.0; o artigo tem a licença não exclusiva do arXiv | **não** (não comercial e o dado não foi baixado: 5,5 GB) | alta |
| F8 | ResPlan (Abouagour e Garyfallidis, 2025) | https://arxiv.org/abs/2508.14006v1 ; https://github.com/m-agour/ResPlan | 17.000 plantas do sul da Ásia, contagem de quartos e banheiros | artigo: CC BY 4.0 (arXiv); dado: o repositório diz CC BY 4.0 (não abri o LICENSE) | sim, com atribuição, se confirmado | alta (o artigo); viés regional |
| F9 | Swiss Dwellings v3.0.0 (Archilyse) | https://zenodo.org/records/7788422 | 45.176 apartamentos, ~370 mil cômodos, tipos de área (ROOM, LIVING_DINING, KITCHEN, BATHROOM...) | Creative Commons Attribution 4.0 International | sim, com atribuição | alta (não baixado) |
| F10 | Modified Swiss Dwellings (MSD), TU Delft | https://doi.org/10.4121/e1d89cb5-6872-48fc-be63-aadd687ee6f9 | 5.372 plantas filtradas para aprendizado de máquina | CC BY 4.0 (pelo resumo da busca; página não aberta) | sim, se confirmado | média |
| F11 | RPLAN (Wu et al., 2019) | (sem página oficial achada) | ~80 mil plantas chinesas | **não achada** | não | — |
| F12 | The Metropolitan Museum of Art, Open Access (obj. 463632, 464374, 193335, 208966, 191124, 197166, 471240, 471300) | https://www.metmuseum.org/art/collection/search/463632 (e os outros números) | medidas de arcas, mesas, banco e banquinho dos séc. XV-XVI | domínio público / CC0 (Open Access; `isPublicDomain: true` na API) | **sim** (3 guardadas) | alta |
| F13 | Smith, S. V., *A Social Archaeology of the Late Medieval English Peasantry*, tese, Univ. de Sheffield, 2006 (cita Andrews e Milne 1979, Wrathmell 1989, Hayfield 1984, Farmer 1968, Hurst 1983, Grenville 1997, Johnson 1993) | https://etheses.whiterose.ac.uk/12847/1/434513_vol1.pdf | casa longa de 12 a 27,5 m em Wharram Percy, >= 10 m em Wawne, casas de um cômodo de 5,5 m em Osgodby, lote de ~18 m, a divisão em três | direitos da autora (White Rose eTheses, leitura aberta) | não | alta |
| F13 nota | Hurst, J. G., "The Medieval Peasant House", *The Fourth Viking Congress*, 1961, repostado | https://www.medievalists.net/2008/10/the-medieval-peasant-house/ | parede baixa de 46 cm em Wharram Percy | direitos do autor e do site | não | média |
| F14 | Wikipedia, "Wealden hall house" | https://en.wikipedia.org/wiki/Wealden_hall_house | 4 vãos, salão nos 2 do meio, buttery e pantry, parlours, solars, passagem cruzada | CC BY-SA 4.0 (texto) | só imagem que a Commons der como livre | média (terciária) |
| F15 | Wikipedia, "Hall house" | https://en.wikipedia.org/wiki/Hall_house | salão, passagem, ponta de baixo e de cima, lareira na ponta de baixo; Rufford Old Hall 14,2 x 6,7 m | CC BY-SA 4.0 | idem | média |
| F16 | Wikipedia, "Longhouse" | https://en.wikipedia.org/wiki/Longhouse | casa longa de Dartmoor e Exmoor: 2 vãos + passagem + 2 vãos, gado na ponta de baixo | CC BY-SA 4.0 | idem | média |
| F17 | Weald and Downland Living Museum, "Bayleaf Farmstead" | https://www.wealddown.co.uk/?p=16303 | casa real de c. 1405-30: 6 cômodos, salão de 2 vãos, mesa alta, buttery, pantry, parlour, solar, mobília de 1540 | a página não traz licença; imagens do museu | **não** | alta (museu) |
| F18 | Wikipedia, "Peasant homes in medieval England" (cita Dyer 2000, Alcock 2014, Woolgar 2016) | https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England | 1 ou 2 cômodos, fogo central, o que havia na cozinha, prédios à parte na casa maior | CC BY-SA 4.0 | idem | média |
| F19 | Hound Tor: English Heritage (página recusou a leitura; dado do trecho da busca), Legendary Dartmoor, Dartmoor Explorations | https://www.english-heritage.org.uk/visit/places/hound-tor-deserted-medieval-village/history ; https://www.legendarydartmoor.co.uk/?p=745 ; https://dartmoorexplorations.co.uk/?p=45717 | maior casa longa quase 19 m; largura de ~4 a 4,3 m | direitos dos sites | não | baixa a média |
| F20 | Viollet-le-Duc, *Dictionnaire raisonné de l'architecture française*, verbete "Maison" (1854-68), pela Wikimedia Commons | https://commons.wikimedia.org/wiki/File:Plan.maison.XIIe.siecle.Montreale.png ; https://commons.wikimedia.org/wiki/File:Plan.maison.XIIIe.siecle.Bourgogne.png | duas plantas de casa de cidade do séc. XIII com escala gráfica | domínio público | **sim** (2 guardadas) | média (reconstrução do séc. XIX) |
| F21 | Alexander et al., *A Pattern Language* (1977), padrão 127, Intimacy Gradient; resumo | https://patterns-dev.github.io/patterns/clean2/apl127/apl127.htm | o gradiente da rua ao fundo | livro com direitos reservados | não | alta (ideia de projeto, não norma) |
| F22 | Marson e Musse, "Automatic Real-Time Generation of Floor Plans Based on Squarified Treemaps", 2010 (já usado no plano) | https://onlinelibrary.wiley.com/doi/10.1155/2010/624817 | zonas social, serviço e privada | não conferida (a página recusou a leitura) | não | alta |
| F23 | Wikipedia, "Tavern" | https://en.wikipedia.org/wiki/Tavern | taverna = dormida + bar; taverna, casa de cerveja e estalagem | CC BY-SA 4.0 | idem | baixa (pouca fonte) |
| F24 | Wikipedia, "Lady Row" | https://en.wikipedia.org/wiki/Lady_Row | fila de York de 1316, moradias de um vão nos dois pisos | CC BY-SA 4.0 | idem | média |
| F25 | Paizo, "How big is a medieval house" | https://paizo.com/threads/rzs2supz | nenhum número útil (pedido de fonte e piadas) | direitos da Paizo e dos autores | não | baixa |
| F26 | Watabou, FAQ do Procgen Arcana (cobre o Dwellings?) | https://watabou.github.io/faq.html | "use os mapas como quiser: copiar, modificar, incluir em aventuras comerciais"; atribuição apreciada, não exigida; o autor desaprova vender os mapas gerados. O FAQ não nomeia o Dwellings | licença informal do autor | a saída gerada, sim (com crédito, por cortesia); mapas não guardados | média |
| F27 | Dyson Logos, mapas comerciais | https://dysonlogos.blog/maps/commercial-maps/ | licença comercial livre de royalties, crédito "Dyson Logos" obrigatório, só nos mapas marcados | licença própria do autor (não é CC) | sim, nos mapas marcados, com crédito (não guardei nenhum) | média (não estudei os mapas) |
| F28 | 2-Minute Tabletop | https://2minutetabletop.com/ (FAQ por trecho de busca) | assets de prédios medievais | CC BY-NC 4.0 pelo FAQ, sem redistribuir (não abri o texto) | **não** | baixa (licença não lida na fonte) |
| F29 | Role-arts, *Scenery Floorplans: Village Houses Vol 1* | https://role-arts.itch.io/scenery-floorplans-village-houses-vol-1 | 11 casas modernas (séc. XIX-XX), PDF pago | não achada; o produto irmão (Mansions) diz "só uso privado, pessoal, não comercial" | **não** | baixa |
| F30 | Neufert, *Architects' Data* (4ª ed., Wiley-Blackwell, 2012) e blogs de loja que dizem repetir os números dele (umebluje.pl, IKEA Indonésia) | https://umebluje.pl/gb/blog/how-much-space-should-you-leave-around-a-bed-minimum-clearance-in-the-bedroom.html ; https://www.ikea.co.id/en/inspirations/how-to-measure-a-wardrobe-that-fits-your-bedroom | 60 a 80 cm ao lado da cama, 90 a 100 cm na frente do guarda-roupa | livro com direitos reservados; blogs idem | não | **baixa: o Neufert não foi aberto** |
| F31 | Panero e Zelnik, *Human Dimension & Interior Space* (1979) | — | medidas do corpo e folgas | livro com direitos reservados | não | não consultado |
| F32 | Dyer, C., *Peasants Making History: Living in an English Region, 1200-1540*; e "English Peasant Buildings in the Later Middle Ages", *Medieval Archaeology* 30 (1986) | https://archaeopresspublishing.com/ojs/index.php/msr/article/download/2401/1981/15926 (resenha, por trecho de busca) | casas de 1 a 5 vãos, a maioria 2 ou 3 | direitos reservados | não | média (o artigo de 1986 não foi lido) |
| F33 | Wikipedia, "Burgage" | https://en.wikipedia.org/wiki/Burgage | lote de cidade comprido e estreito, frente pequena | CC BY-SA 4.0 | idem | média |

## O que ficou sem verificar

- **Neufert e Panero-Zelnik**: não abertos. Os números de "cama a 75 cm da parede" e "1 m entre o pé da cama e o armário", vindos de slide de segunda mão, **não foram confirmados** neles. O que ficou no pacote para essas folgas vem do Lifetime Homes (0,75 m, alta) e de blogs (baixa).
- **IRC**: lido só em cópias municipais e de estado; o R311.6 (corredor de 3 pés) não foi achado nem em cópia; a numeração (R307.1 ou P2705.1, R304.2 ou R305) muda entre edições. O box de chuveiro de 30 x 30 pol é de memória: PALPITE.
- **ADA** (Standards for Accessible Design de 2010): não aberto; os números de 36 pol e giro de 60 pol vieram da ICC A117.1 citada pela NKBA.
- **NKBA banheiro**: o texto completo da 4ª ed. não foi lido (há uma 5ª ed. de 2026 com a seção do vaso revista); os 18 pol do vaso são de site secundário.
- **CubiCasa5K**: licença em conflito (BY-NC no GitHub, BY-NC-SA no Zenodo); vale a mais restrita. O dado não foi baixado (5,5 GB; o disco tem ~16 GB e o piso é 8).
- **Swiss Dwellings e ResPlan**: dão para tirar a área por tipo de cômodo e a vizinhança, mas exigem baixar e medir; não feito.
- **Larguras de casa medieval**: só fontes locais fracas (Hound Tor, 4 a 4,3 m). O vão de 4,5 a 5 m (16 pés) é PALPITE. O artigo de Dyer de 1986 e o Wharram VI (1989) teriam as plantas; não achei cópia aberta.
- **Taverna medieval**: nenhuma planta nem medida em fonte aberta.
- **Loja na frente da casa medieval**: tradição conhecida, mas não provada por fonte lida aqui; o verbete "Maison" de Viollet-le-Duc (domínio público) é o próximo a ler.
- **Plantas de RPG**: só as licenças foram conferidas; os mapas não foram estudados.
- **RPLAN**: licença não achada.
- Nenhuma página nem resultado de busca trouxe instrução para o agente (nada a relatar).

## Como usar

1. Antes de mexer num tamanho do gerador, ache a linha em `cotejo-com-o-gerador.md` §3 e a fonte dela aqui.
2. Para tamanho em casas, use a régua do catálogo (`medidas-e-folgas.md` §0 e `cotejo-com-o-gerador.md` §1), não m² ÷ 2,25.
3. Número novo sem fonte entra como PALPITE, com o nome de quem decidiu.

## Rodada 2 (19/12)

Pedido do dono, por voz, em 19/12: ver a referência de cima antes de pôr objeto ("Eu quero que você tenha a referência, VEJA a referência, e saiba o que está fazendo"). Na mesma noite ele restringiu o escopo à **taverna** ("procura pelo menos uns 20 a 30 imagens"). Cada imagem abaixo foi baixada e **aberta e vista** uma a uma. No repo só entraram as de domínio público ou CC0. As outras ficam como link e descrição.

Arquivos novos:
- `taverna.md`: o inventário, as 4 arrumações, o catálogo contra as referências e os 12 objetos que faltam.
- `objetos-e-paredes.md`: 12 regras com número em casas, e o que as referências têm que o nosso mapa não tem.
- 11 imagens `imagens/taverna-*`, com atribuição em `imagens/ATRIBUICOES.md`.

**Régua:** nos mapas de Dyson Logos e da 2-Minute Tabletop, 1 quadrado = 5 pés = 1 casa do jogo (escrito no próprio mapa em R6 e R25).

| # | Fonte | URL | Licença | O que mostra | No repo |
|---|---|---|---|---|---|
| R1 | Dyson Logos, Twelve Goats Tavern | https://dysonlogos.blog/2019/05/06/12goats/ | licença própria do autor (ver F27), não conferida neste mapa | balcão solto a 1 casa da parede, lareira com 1 casa livre, mesas compridas a 1 casa da parede, quartos em cima | não (link) |
| R2 | Dyson Logos, The Half-Cask | https://dysonlogos.blog/2019/07/03/halfcask/ | idem | mesas compridas em fila com 1 casa entre grupos, bar-nicho com barris em fila nas paredes | não |
| R3 | Dyson Logos, The Raven's Rum & Roosts | https://dysonlogos.blog/2020/08/10/the-ravens-rum-roosts-tavern-inn/ | idem | parede grossa com o móvel na face de dentro, mesas giradas na parede curva, corredor de quartos de 1 casa | não |
| R4 | Dyson Logos, Frogsmead Inn & Tavern | https://dysonlogos.blog/2022/04/14/frogsmead-inn-tavern/ | idem | fila de mesas compridas e mesas redondas soltas, cozinha e adega | não |
| R5 | Dyson Logos, The Strangled Imp | https://dysonlogos.blog/2024/01/07/the-strangled-imp-tavern/ | idem | arco de cada porta desenhado e vazio, banco corrido na parede inteira, barris em pé no balcão | não |
| R6 | Dyson Logos, The Lame Barghest ("1 square = 5 feet") | https://dysonlogos.blog/2024/01/16/the-lame-barghest-tavern/ | idem | balcão em L com 8 banquinhos e 1 casa atrás, mesas redondas em xadrez, reservados, mezanino | não |
| R7 | 2-Minute Tabletop, Typical Tavern (prévia dos assets) | https://2minutetabletop.com/typical-tavern-map-assets | CC BY-NC 4.0 pelo FAQ (F28), sem redistribuir | piso de pedra e de tábua por zona, barris deitados empilhados, cadeiras puxadas, canecas nas mesas | não |
| R8 | 2-Minute Tabletop, Twilight Tavern (prévia) | https://2minutetabletop.com/twilight-tavern-battle-map | idem | lareira central com bancos, prateleira de garrafas na parede inteira, tapetes sob os grupos | não |
| R9 | 2-Minute Tabletop, Dwarven Tavern (prévia) | https://2minutetabletop.com/dwarven-tavern-battle-map/ | idem | círculo de pedra de 3 casas em volta do fogo, balcão na boca do nicho, faixa de 3 casas da porta | não |
| R10 | 2-Minute Tabletop, The Seaside Bar (prévia) | https://2minutetabletop.com/the-seaside-bar/ | idem | balcão em L, depósito atrás, tapetes no deck | não |
| R11 | OpenGameArt, Medieval Tavern Interior (AnyRPG) | https://opengameart.org/content/medieval-tavern-interior | CC0 | a prévia é o modelo 3D por fora: **inútil** para arrumação | não |
| R12 | OpenGameArt, Monster Tavern (Chasersgaming) | https://opengameart.org/content/monster-tavern | CC0 | vista 3/4: balcão comprido com prateleira de pratos atrás | `imagens/taverna-oga-monster-tavern-cc0.png` |
| R13 | OpenGameArt, [LPC] Tavern (bluecarrot16 e outros) | https://opengameart.org/content/lpc-tavern | CC-BY-SA 3.0 | lareira de coifa larga com caldeirão, cadeiras viradas para o fogo | não (SA) |
| R14 | OpenGameArt, Roguelike Indoor Pack, amostra (Kenney) | https://opengameart.org/content/roguelike-indoor-pack | CC0 | tapete sob as poltronas, bancada em L, mesa comprida com cadeiras | `imagens/taverna-kenney-indoor-amostra-cc0.png` |
| R15 | OpenGameArt, Saloon/Pub assets (Lil Pie) | https://opengameart.org/content/saloonpub-assets | CC-BY 3.0 | mesa encostada sem cadeira no lado da parede, garrafas atrás do balcão | não (BY) |
| R16 | 2-Minute Tabletop, Typical Tavern (banner da planta) | https://www.2minutetabletop.com/tavern-inn-rpg-battle-map-floorplan | CC BY-NC 4.0 pelo FAQ (F28) | quartos: tapete sob a cama saindo pelo pé, tina no canto, corredor de 1,5 casa | não |
| R17 | HABS MA-694, Crocker Tavern (1754), planta do térreo | https://commons.wikimedia.org/wiki/File:Photocopy_of_incomplete_drawing_by_Frank_Chouteau_Brown_before_1962_restoration._FIRST_FLOOR_PLAN_-_Crocker_Tavern,_Main_Street,_Barnstable,_Barnstable_County,_MA_HABS_MASS,1-BAR,2-2.tif | domínio público (HABS, governo dos EUA) | chaminé central com 2 lareiras de costas, portas perto do canto com arco | `imagens/taverna-habs-crocker-1754-planta.jpg` |
| R18 | HABS NY-6321, Fraunces Tavern, 1º andar (1977) | https://commons.wikimedia.org/wiki/File:First_Floor_plan._-_Fraunces_Tavern_Museum_Complex,_54-58_Pearl_Street,101-103_Broad_Street_and_24-26_Water_Street,_New_York,_New_York_County,_NY_HABS_NY-6321_(sheet_3_of_15).png | domínio público | balcão em U paralelo à parede a ~1,5 m, portas duplas com arco | `imagens/taverna-habs-fraunces-planta.png` |
| R19 | HABS VA-1416, Tavern-Store-Kitchen, Madison VA (2006) | https://commons.wikimedia.org/wiki/File:First_floor_plan_-_Tavern-Store-Kitchen,_Route_29_and_Route_631,_Madison,_Madison_County,_VA_HABS_VA-1416_(sheet_3_of_13).png | domínio público | loja com balcões a ~0,6 casa da parede; taverna com lareira no oitão | `imagens/taverna-habs-madison-va-planta.png` |
| R20 | David Teniers II, *Interior de taverna com camponeses dançando* (1645) | https://commons.wikimedia.org/wiki/File:Interior-of-inn-with-dancing-peasants-by-david-teniers-ii.jpg | domínio público | barril em pé de mesa e palco, chapéu no prego, nicho com garrafa, peixe no teto | `imagens/taverna-teniers-danca-1645.jpg` |
| R21 | Adriaen van Ostade, *Interior de uma taverna* (desenho, c. 1653) | https://commons.wikimedia.org/wiki/File:Adriaen_van_Ostade_-_Interior_of_an_Inn_-_WGA16757.jpg | domínio público | escada encostada, banco de encosto na parede, mesas junto da janela | `imagens/taverna-ostade-desenho-1653.jpg` |
| R22 | Adriaen van Ostade, *Interior de taverna com nove camponeses* (1653), National Gallery NG2540 | https://commons.wikimedia.org/wiki/File:Adriaen_van_Ostade_-_The_Interior_of_an_Inn_with_Nine_Peasants_and_a_Hurdy-Gurdy_Player_NG_NG_NG2540.jpg | domínio público | lareira de coifa enorme, mesa com toalha sob a janela, cesto pendurado | `imagens/taverna-ostade-ng2540-1653.jpg` |
| R23 | David Teniers II, *Intérieur de cabaret* (c. 1660) | https://commons.wikimedia.org/wiki/File:Teniers_le_Jeune,_Int%C3%A9rieur_de_cabaret.jpg | domínio público | taverna de porão, prateleira alta de jarros, barril deitado num suporte, tinas no chão | `imagens/taverna-teniers-cabare-1660.jpg` |
| R24 | David Teniers II, *Dois homens jogando cartas na cozinha de uma taverna* (c. 1635-40) | https://commons.wikimedia.org/wiki/File:David_Teniers_the_Younger_-_Two_Men_playing_Cards_in_the_Kitchen_of_an_Inn.jpg | domínio público | mesinha perto da parede, tina e vassoura junto à parede, barril de mesinha | `imagens/taverna-teniers-cartas-na-cozinha.jpg` |
| R25 | Dyson Logos, Random & Market Tavern ("1 square = 5 feet") | https://dysonlogos.blog/2024/07/10/random-market-tavern/ | licença própria do autor (F27), não conferida | adega com barris em baias e corredor de 1 casa; mesas no torreão | não |
| R26 | Dyson Logos, Labhruinn's Downstairs Tavern | https://dysonlogos.blog/2019/11/11/labhruinn/ | idem | balcão curvo a 2 casas da parede, reservados entre pilares, latrinas em baias | não |
| R27 | OpenGameArt, Roguelike Indoor Pack, folha de peças (Kenney) | https://opengameart.org/content/roguelike-indoor-pack | CC0 | estante com fundo e livros (volume, não linha), cadeiras nos 4 sentidos | `imagens/taverna-kenney-indoor-pecas-cc0.png` |

Comparação feita na rodada: a folha do jogo `docs/design/cidade-viva/p4-tapete-canto.png` (Taverna 9x7 média), aberta e vista.

O que ficou sem verificar nesta rodada:
- **Licenças de Dyson Logos mapa a mapa:** os mapas foram vistos, mas não abri o texto de licença de cada post. Por isso ficaram só como link.
- **2-Minute Tabletop:** a licença é a do FAQ (F28), não lida na página de cada mapa.
- **HABS na Library of Congress:** a busca pela API da biblioteca recusou (devolveu HTML). As 3 plantas vieram da cópia na Commons, e nenhuma das 3 tem móvel desenhado.
- **Plantas históricas de taverna com móvel:** não achei nenhuma aberta. Os móveis de época vêm das pinturas (vistas de frente, não de cima).
- **Nenhuma página nem imagem trouxe instrução para o agente.** Das páginas só se leram os endereços de imagem.

## Rodada 3 (sala de estar, 20/12)

Mesma ordem do dono da Rodada 2, um cômodo por vez: agora a **sala de estar**. Foram 38 imagens baixadas e **abertas e vistas** uma a uma:
- 13 plantas ou mapas vistos de cima, entre eles a planta da sala Phillips (c. 1900) com os móveis nomeados;
- 17 pinturas e fotos, de 1416 a 1975;
- 2 folhetos do USDA (1929, 1930);
- 6 folhas de arte de jogo CC0.

Arquivos novos:
- `sala-de-estar.md`: as referências `E1`-`E38` com fonte, licença e o que se viu (§1); 4 arrumações por época e riqueza (§2); o inventário (§3); 13 regras com número em casas do catálogo (§4); o catálogo contra as referências, com 13 objetos que faltam (§5); a densidade medida em 4 referências (§6).
- 12 imagens `imagens/sala-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

As de licença incerta ou BY-SA (Dyson Logos, Kiljander, LPC, Hall and parlor) ficaram só como link. A 2-Minute Tabletop recusou a leitura (403) e não entrou nesta rodada. Nenhuma página trouxe instrução para o agente.

## Rodada 4 (quarto, 20/12)

O próximo cômodo da mesma ordem: o **quarto**. Foram 33 imagens **abertas e vistas** (29 úteis):
- 6 plantas ou mapas vistos de cima, entre eles a planta da USDA de 1964 com os móveis desenhados e 2 mapas de Dyson Logos;
- 22 pinturas, gravuras e fotos de 1435 a 1946, e peças do Met (berço, cama de aparato).

Arquivos novos:
- `quarto.md`: as referências `Q1`-`Q33` (§1); 4 arrumações (§2); o inventário (§3); 15 regras com número em casas do catálogo (§4); o catálogo contra as referências, com 11 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/quarto-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Os mapas de Dyson Logos (licença livre do autor, não CC0) ficaram só como link. A API da Commons recusou pedidos rápidos demais; as baixas foram refeitas com pausa. Nenhuma página trouxe instrução para o agente.

## Rodada 5 (cozinha, 20/12)

O próximo cômodo da mesma ordem: a **cozinha**. Foram 41 imagens **abertas e vistas** (32 úteis, mais 4 páginas de texto da USDA):
- 12 plantas, cortes ou mapas vistos de cima. Entre eles: 2 cozinhas de abadia e o corte de castelo de Viollet-le-Duc; as cozinhas em U da USDA de 1952 e 1964; 2 mapas de Dyson Logos; 3 folhas CC0 reabertas e ampliadas.
- 20 pinturas, desenhos e fotos, de 1563 a 2026: Aertsen, Beuckelaer, Van Rijck, Teniers, os Ostade, Vermeer, Chardin, Drolling, as fotos FSA e NARA, e 2 ilhas modernas.

Arquivos novos:
- `cozinha.md`: as referências `C1`-`C40` (§1); 4 arrumações (§2); o inventário (§3); 16 regras com número em casas do catálogo (§4), entre elas o triângulo de trabalho, a boca do fogo livre e a pia sob a janela; o catálogo contra as referências, com 15 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/cozinha-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Ficaram só como link: Dyson Logos (licença livre do autor, não CC0) e as fotos CC BY e CC BY-SA (Sudbury Hall, Hampton Court, as 2 ilhas). Nenhuma imagem mostrou o forno de pão dentro da cozinha. Nenhuma página trouxe instrução para o agente.

## Rodada 6 (banheiro, 20/12)

O próximo cômodo da mesma ordem: o **banheiro**. Foram 49 imagens **abertas e vistas** (46 baixadas e 3 do repo reabertas):
- 21 plantas, cortes ou mapas. Entre eles: o folheto da USDA de 1948 só sobre o banheiro (7 plantas cotadas e as folgas em polegadas), 4 latrinas de castelo de Viollet-le-Duc, as Termas Estabianas, o banheiro coletivo do Fort Apache (1903) e um lavabo.
- 12 pinturas, gravuras e pranchas de catálogo, de c. 1310 a 1942: o Codex Manesse, Urs Graf, o Hausbuch de Wolfegg, Dürer, a casa de banhos de Zlatá Koruna, os catálogos Mott e Standard, Perkins Harnly.
- 16 fotos e peças de museu: Twain House, Tugendhat, a privada FSA de 1946, Breteuil, a sauna de 1952, e banheiros modernos CC0.

Arquivos novos:
- `banheiro.md`: as referências `B1`-`B49` (§1); 4 arrumações (§2); o inventário (§3); 16 regras com número em casas do catálogo (§4), entre elas o vaso numa faixa de 1 casa, a banheira de lado na parede, o meio vazio, a latrina na parede externa e a tina com o fogo numa ponta; o catálogo contra as referências, com 16 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/banheiro-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Ficaram só como link: as fotos CC BY e CC BY-SA (Breteuil, Kilfane, Ewelme, a sauna, o Urs Graf da Wellcome). As pinturas com nus (Valério Máximo, Dürer) foram vistas só pela disposição e não foram guardadas. A busca da Commons respondeu "too busy" e 429; as baixas foram refeitas com pausa. Nenhuma página trouxe instrução para o agente.

## Rodada 7 (loja, 20/12)

O próximo cômodo da mesma ordem: a **loja** (comércio de balcão). Foram 53 imagens **abertas e vistas** (50 úteis), mais a planta de Madison da Rodada 1 reaberta:
- 13 plantas ou mapas vistos de cima. Entre eles: a planta HABS de Madison com o balcão em L e o corredor do caixeiro, a planta da Sears de 1929, 5 lojas de Dyson Logos, 1 loja de jogo da itch.io e as folhas CC0 de Kenney.
- 22 pinturas, gravuras e iluminuras, de c. 1390 a c. 1870: o *Theatrum Sanitatis*, Petrus Christus, Massijs, Jost Amman, Bosse, Dou, Steen, Luyken, Watteau, Jelgerhuis, a *Encyclopédie*.
- 19 fotos, de 1898 a 2026: armazéns FSA (Evans, Russell Lee), drogarias de c. 1900, Tilburg 1921, Honolua (HABS) e 2 lojas de conveniência.

Arquivos novos:
- `loja.md`: as referências `L01`-`L45`, `H1`, `D1`-`D5`, `K1` e `I1`-`I4` (§1); 4 arrumações (§2: loja de janela, armazém de balcão comprido, loja rica de balcões, autosserviço); o inventário (§3); 16 regras com número em casas do catálogo (§4), entre elas o balcão paralelo à parede de trás com a faixa do dono, a passagem do cliente de 1,5 casa e a porta do estoque atrás do balcão; o catálogo contra as referências, com 17 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/loja-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Ficaram só como link: Dyson Logos (livre com crédito, não CC0), as lojas de jogo da itch.io (GabrielaTot, Mutterpixel) e as fotos CC BY e CC BY-SA (7-Eleven, Casey's, a botica de Gouda). Nenhuma planta aberta de loja de conveniência moderna nem imagem de cofre escondido. A busca da Commons respondeu "too busy" e 429; as baixas foram refeitas com pausa de 10 s. Nenhuma página trouxe instrução para o agente.

## Rodada 8 (adega, 20/12)

O próximo cômodo da mesma ordem: a **adega** (cave de vinho, de cerveja e depósito de bebida e mantimento do porão). Foram 35 imagens **abertas e vistas** (31 úteis):
- 6 plantas ou mapas vistos de cima: 4 porões de Dyson Logos (Metivier, Stonewill, Eastmeadow, Sephaton), a planta do porão do Palais Strousberg (1896) e a do Kirkwood House (1847).
- 19 pinturas, gravuras e iluminuras, de c. 1390 a 1906: o *Tacuinum*, o *Tratado dos Vícios* da British Library, Apiarius, Jost Amman, Dou, Neder, Grützner, Picken, a cervejaria Anheuser-Busch.
- 10 fotos, de c. 1870 a 2024: a Missão de San José (1904), Rishon LeZion (1939), a sala de provar de Buring (1947), Eberbach, Herculano.

Arquivos novos:
- `adega.md`: as referências `D1`-`D4`, `P1`-`P2`, `A01`-`A21` e `F01`-`F09` (§1); 4 arrumações (§2: porão pobre, adega de fileiras, cave abobadada rica, adega de garrafas e sala de provar); o inventário (§3); 16 regras com número em casas do catálogo (§4), entre elas o barril perpendicular à parede com a torneira para o corredor, o corredor de 1,5 casa entre as fileiras, o tonel na parede do fundo e a escada de costas numa parede com o pé livre; o catálogo contra as referências, com 11 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/adega-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Ficaram só como link: Dyson Logos (livre com crédito, não CC0) e as fotos CC BY (Eberbach, Turnbull, Areny-Plandolit). Nenhuma foto livre de adega moderna climatizada (geladeira de vinho, bancada de degustação) nem planta medieval com móvel. A busca da Commons respondeu "too busy" e 429; as listas saíram das categorias e as baixas foram refeitas com pausa. Nenhuma página trouxe instrução para o agente.

## Rodada 9 (oficina, 20/12)

A última sala da lista do dono: a **oficina** (ferraria, carpintaria e marcenaria, tear, curtume leve, laboratório de alquimista, ateliê de oleiro e relojoeiro, garagem mecânica). Foram 36 imagens **abertas e vistas** (33 úteis):
- 6 plantas ou mapas vistos de cima: 2 oficinas de Dyson Logos (o oleiro Rok e a *General Purpose Workshop & Store*), 3 folhas HABS de ferraria (Fugal e Fort Sam Houston) e 1 planta fora do assunto (Monroe Station).
- 15 pinturas, gravuras e iluminuras, de c. 1425 a 1884: o *Hausbuch* de Mendel, Bruegel, Jost Amman, Khunrath, Decker, Wijck, Hilleström, Chalon, a *Encyclopédie*, Weigel, Van Gogh.
- 15 fotos, de 1936 a 2013: as ferrarias HABS (Farley, Matlack, Baker-Booth, Guyn's Mill, Schulz), a carpintaria e a oficina de relógios dos Dominy (1940) e 4 garagens (Forbes, Thorne, 2 outras).

Arquivos novos:
- `oficina.md`: as referências `P1`-`P4`, `D1`-`D2`, `F01`-`F11`, `G1`-`G4` e `A01`-`A15` (§1); 4 arrumações (§2: ferraria de vila, oficina de banca, oficina de mestre e ateliê rico, garagem); o inventário (§3); 21 regras com número em casas do catálogo (§4), entre elas a forja de costas na parede longe da porta, o fole colado nela, a bigorna no cepo a 1 a 1,5 casa da boca com giro em 3 lados, a água ao alcance da bigorna, a banca de costas sob a janela e o meio livre; o catálogo contra as referências, com 16 objetos que faltam (§5); a densidade em 4 referências (§6).
- 12 imagens `imagens/oficina-*` em domínio público ou CC0, com atribuição em `imagens/ATRIBUICOES.md`.

Ficaram só como link: Dyson Logos (livre com crédito, não CC0) e a garagem CC BY-SA (Master Mechanics). Nenhuma planta de oficina com a forja desenhada além de Dyson, nenhuma garagem com elevador e nenhum tear em planta. A Wellcome Collection (alquimistas) é CC BY e não foi aberta. A busca da Commons foi feita com pausa entre os pedidos. Nenhuma página trouxe instrução para o agente.

## Rodada 10 (os 8 cômodos sem arrumação, 22/12)

Item 17 do goal de 22/12. Oito modelos do Mobiliar ainda punham os móveis peça a peça, sem arrumação de referência: `escritorio`, `delegacia`, `cela`, `templo`, `deposito` (a base, o armazém D4 e a garagem D5; as variantes D1 a D3 já usam a da adega), `estabulo`, `paiol` e `quintal`. A `ferraria` ficou de fora porque já usa a arrumação da oficina. Imagens **abertas e vistas** por cômodo (um mesmo mapa pode servir a dois):

| Cômodo | Vistas | Úteis | Plantas e mapas de cima | Pinturas e gravuras | Fotos |
|---|---|---|---|---|---|
| Escritório | 29 | 27 | 6 | 10 | 11 (e 2 fora) |
| Posto da guarda, delegacia | 30 | 26 | 18 (e 2 fora) | 6 | 4 |
| Cela | 30 | 26 | 14 | 6 | 10 |
| Templo | 21 | 18 | 14 (e 2 fora) | 2 | 3 |
| Depósito | 18 | 17 | 12 | 1 | 5 |
| Estábulo | 26 | 24 | 18 | 8 | 0 |
| Paiol | 24 | 20 | 10 | 6 | 8 |
| Quintal | 29 | 27 | 10 | 16 | 3 |

Arquivos novos, um por cômodo, no molde de `adega.md` e `oficina.md`, com uma seção a mais (§7, os arranjos casa a casa):
- `escritorio.md`: 14 regras `EC-` e 4 arranjos. A cadeira de quem manda fica ENTRE a mesa e a parede, de frente para a porta.
- `delegacia.md`: 13 regras `PG-` e 5 arranjos (3 do posto medieval, 2 da delegacia).
- `cela.md`: 12 regras `CE-` e 4 arranjos.
- `templo.md`: 13 regras `TE-` e 4 arranjos.
- `deposito.md`: 14 regras `DE-` e 4 arranjos.
- `estabulo.md`: 12 regras `ES-` e 3 arranjos.
- `paiol.md`: 12 regras `PA-` e 3 arranjos.
- `quintal.md`: 14 regras `QU-` e 3 arranjos. O poço nunca aparece no centro do pátio.

Os 30 arranjos usam só peças do catálogo. Um script conferiu cada um: pegada e época da peça, limite da sala, "encosta" a até 0,16 da parede, nenhuma sobreposição, 1 casa livre na porta e chegada a pé a cada peça. Eles não foram vistos no app.

Nenhuma imagem foi guardada no repo; tudo ficou como link. Dyson Logos é livre com crédito, não CC0, e dois dos mapas dele têm direitos de terceiros. Pouca fonte: a sala de trabalho da delegacia moderna (1 foto, de 1908), a garagem de casa (nenhuma nova; valem as 4 de `oficina.md`), o escritório aberto com computador (nenhuma) e o templo que não é cristão (1 planta). A Biblioteca do Congresso recusou a leitura (403), a busca da Commons respondeu "too busy" e as baixas deram 429; foram refeitas com pausa e em tamanho padrão. Nenhuma página trouxe instrução para o agente.
