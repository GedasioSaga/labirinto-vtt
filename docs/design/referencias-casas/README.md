# Pacote de referências: mobília e divisão de casas

Montado em 19/12/2026, a pedido do dono ("Monte um pacote de referências, para mobiliar e também para o negócio mais avançado que a gente está fazendo, de separar uma casa e separar os cômodos da casa"), depois de a primeira mobília sair com "objetos em lugar nada a ver". A regra deste pacote: referência real antes de inventar; toda fonte com URL e licença; número sem fonte = **PALPITE**.

## Os arquivos

| Arquivo | O que tem |
|---|---|
| `medidas-e-folgas.md` | Números de móvel, folga e circulação, em metros e em casas (moderno e medieval), cada um com fonte ou PALPITE. Abre com a régua: 1 casa = 1,5 m e o catálogo de móveis é 2 a 6 vezes maior que a vida em área |
| `como-se-divide-uma-casa.md` | Como casas reais se dividem (programa por família, tipos de cômodo, gradiente, casa de um cômodo, casa longa, casa de salão, casa de cidade, taverna) e 14 regras numeradas para o gerador |
| `como-se-mobilia-um-comodo.md` | Cômodo por cômodo (sala, cozinha, quarto, banheiro, jantar, despensa, oficina, loja, taverna, escritório, anexos, hall): o que encosta, o que fica no meio, as folgas |
| `cotejo-com-o-gerador.md` | A tabela do gerador de hoje (arquivo:linha) contra a referência, os 5 pontos do conselho e a proposta de mudança em ordem de impacto (nada aplicado) |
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
