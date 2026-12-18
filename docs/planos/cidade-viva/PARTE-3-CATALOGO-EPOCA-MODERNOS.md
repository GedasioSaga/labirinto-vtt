# Cidade viva, parte 3: catálogo, época e objetos modernos

Pedido literal do dono (17/12 22:31): "atualmente o meu rpg é medieval mas gostaria que adicionasse coisa modernas de cidades pois quero fazer um de investigação no ano atual eu acho até que da para melhorar essas categorias". Sobre separar: "algum lugar na imagem pois veja, mesmo tendo coisa modernas eu posso querer usar algo moderno no medieval e virce versa".
Esta parte cobre (E) objetos modernos e (F) categorias e época no painel Objeto. As partes 1 (prédio, gente que senta) e 2 (zonas, padrão, População, continente) só leem o que esta parte cria.

## O que existe hoje (lido no código em 17/12)
- Catálogo: 449 objetos em 24 grupos, em `client/src/lib/mobilia/gruposDoObjeto.ts` (1.142 linhas, fora da catraca por ser tabela). O print mostra 14 grupos; o painel tem mais 10 abaixo (Magia e alquimia, Necrotério e laboratório, Tesouro, Castelo, Cerco e defesa, Base militar, Mar e piratas, Taverna e festa, Descanso e brincadeira, Cidade e vila).
- Painel: `client/src/components/livro/EscolhaDoObjeto.tsx` (busca sem acento, "Usados há pouco", grupos recolhíveis lembrados por id). Já existe o bloco de achados "da outra ferramenta" na busca: o molde do bloco "De outra época".
- Já há 35 objetos modernos espalhados: poste moderno, semáforo, hidrante, placa de trânsito, lixeira de rua, carro moderno, cone, ponto de ônibus (em Cidade e vila); o banheiro moderno; cadeira de plástico, mesa com computador, cadeira giratória, máquina de escrever, leito hospitalar, mesa de autópsia; gerador, holofote, rádio (Base militar). A rua pedida está quase pronta.
- Não existe ideia de época em lugar nenhum do app.

## Princípio
Categoria = lugar ou função (onde o mestre procuraria). Época = etiqueta à parte. Nunca uma categoria "Moderno". Assim a mesa simples, o barril e o esgoto servem às duas épocas sem cópia, e o filtro só esconde, nunca tranca.

## (F) As categorias novas
Ordem de cima para baixo no painel, pela seção (sem título de seção por enquanto, só a ordem). "Hoje" = objetos que já existem; "+lote" = o que os lotes modernos trazem.

| Seção | Categoria (id) | Hoje | +lote | Vem de |
|---|---|---|---|---|
| Casa | Mesas e assentos (`mesasEAssentos`) | 12 | +2 | Sala e quarto |
| Casa | Sala (`sala`) | 13 | +5 | Sala e quarto |
| Casa | Quarto (`quarto`) | 8 | +2 | Sala e quarto |
| Casa | Cozinha (`cozinha`) | 12 | +3 | fica |
| Casa | Banheiro (`banheiro`) | 20 | 0 | fica |
| Cidade | Rua e calçada (`ruaECalcada`) | 20 | +10 | Rua e jardim + Cidade e vila |
| Cidade | Veículos e transporte (`veiculos`) | 5 | +9 | Feira + Cidade e vila |
| Cidade | Jardim e quintal (`ruaEJardim`, id fica) | 20 | 0 | Rua e jardim |
| Cidade | Esgoto e canal (`esgotoECanal`) | 9 | 0 | Cidade e vila |
| Cidade | Loja e mercado (`lojaEMercado`) | 0 | +14 | nova |
| Cidade | Feira e barraca (`feira`, id fica) | 10 | 0 | fica |
| Cidade | Taverna e festa | 13 | 0 | fica |
| Cidade | Lazer, jogo e esporte (`esporteELazer`, id fica) | 24 | 0 | Esporte e lazer + Descanso e brincadeira |
| Cidade | Armazenagem | 12 | 0 | fica |
| Trabalho | Escritório e delegacia (`escritorioEDelegacia`) | 3 | +11 | Necrotério e lab + Sala e quarto |
| Trabalho | Hospital e necrotério (`necroterioELaboratorio`, id fica) | 7 | +10 | Necrotério e laboratório |
| Trabalho | Perícia e laboratório (`periciaELaboratorio`) | 3 | +18 | Necrotério e laboratório |
| Trabalho | Aparelhos e eletrônicos (`eletronicos`) | 0 | +11 | nova |
| Trabalho | Obra e canteiro (`obra`) | 2 | +8 | Oficina |
| Trabalho | Ferraria e mina (`oficina`, id fica) | 18 | 0 | Oficina |
| Trabalho | Fábrica e usina (`fabricaEUsina`) | 19 | 0 | Oficina |
| Trabalho | Fazenda | 14 | 0 | fica + 4 de Cidade e vila |
| Trabalho | Porto e navio | 13 | 0 | fica |
| Aventura | Castelo | 15 | 0 | fica + ponte levadiça |
| Aventura | Cerco e defesa / Base militar / Mar e piratas / Tesouro / Destroços e sucata | 20/16/14/8/15 | 0 | ficam |
| Mistério | Templo e ruína (`temploEMasmorra`, id fica) | 16 | 0 | Templo e masmorra |
| Mistério | Prisão e cela (`prisaoECela`) | 19 | +1 | Templo e masmorra |
| Mistério | Masmorra e armadilha (`masmorraEArmadilha`) | 19 | 0 | Templo e masmorra |
| Mistério | Sala de tortura / Cemitério | 17/21 | 0 | ficam |
| Mistério | Magia e alquimia | 12 | 0 | fica + 6 de Templo e masmorra |

Somem: Sala e quarto, Cidade e vila, Descanso e brincadeira. Soma de hoje: 449, nenhum objeto perdido. Construções (os 9 grupos de `construcoes.ts`) não mudam.

Para onde vai cada objeto que muda de grupo (o resto fica onde está):
- Sala e quarto (34). Mesas e assentos: mesa, cadeira, mesaQuadrada, mesaRedonda, sofa, poltrona, banqueta, cadeiraDeEspaldarAlto, centroDeMesa, mesaDeCaixote, cadeiraRemendada, cadeiraDePlastico. Quarto: catre, guardaRoupa, criadoMudo, camaDeCasal, berco, catreDesarrumado, camaDeCaixotes, camaDeTrapos. Escritório: mesaComComputador. Sala: o resto (13).
- Templo e masmorra (60). Prisão e cela: celaComGrade, corrente, cadeiraDeFerro, mesaDeFerro, catreDeFerro, esteiraDePalha, baldeDeDejetos, grilhoesDeParede, bolaDeFerroComCorrente, latrinaDeCela, bancoDePedra, mesaDoCarcereiro, quadroDeChaves, jaulaDeChao, bauDeFerro, gradeDeCorredor, pertencesConfiscados, mesinhaDeCela, portaoDeJaula. Magia e alquimia: circuloMagico, seloDeOrbitas, seloDeCristal, pedestalComCristal, arandelaDeCristal, braseiroDeChamaFria. Masmorra e armadilha: armadura, armadilhaDeEspinhos, teiaDeAranha, tochaDeParede, tochaDePe, alcapao, corpoAmortalhado, lanternaGradeada, placaDePressao, escadaDeMao, correntePendurada, laminaPendular, respiradouroVulcanico, estacaComCranio, pilarDeOssos, alavancaDeParede, alavancaDeChao, painelDeAlavancas, manivelaDeValvula. Templo e ruína: os outros 16 (altares, colunas, ídolo, estela, frontão, muro em ruína).
- Oficina (39). Fábrica e usina: caldeiraAVapor, painelDeValvulas, tubulao, tubulaoVertical, feixeDeCanos, chamineIndustrial, caldeiraColossal, tamborQuimico, guardaCorpoDeAco, respiroBlindado, bombaDePistao, cadinhoDeFundicao, colunaDeDescarga, cubaDeComposto, destiladorIndustrial, dinamoGigante, escadaDeMarinheiro, quadroDeDisjuntores, ventiladorGigante. Obra e canteiro: guindasteDeTorre, vigaTrelicada. Ferraria e mina: os outros 18.
- Cidade e vila (33). Esgoto e canal: bueiro, cano, saidaDeEsgoto, comporta, fungosPequenos, fungosMedios, fungosGrandes, degrausParaOCanal, cisterna. Fazenda: tearDePedal, rocaDeFiar, lagarDeUva, moDePedra. Veículos: liteira, carroAntigo, carroModerno. Castelo: ponteLevadica. Rua e calçada: os outros 16.
- Rua e jardim (24): placaDeSeta, lampiao, bancoDePraca, placaDeLoja vão para Rua e calçada; os 20 ficam em Jardim e quintal. Feira: carroca e treno vão para Veículos.
- Necrotério e laboratório (12): mesaDeLaboratorio, luminariaArticulada, tanqueDeVidro vão para Perícia e laboratório; maquinaDeEscrever e cadeiraGiratoria para Escritório; os 7 ficam (Hospital e necrotério).

Regra para objeto novo (vai no `CLAUDE.md` de `lib/mobilia`):
1. Categoria pelo lugar ou pela função, nunca pela época.
2. Categoria entre 8 e 30 objetos. Passou de 30: parte por lugar. Ficou abaixo de 8 por 2 lotes seguidos: junta com a vizinha.
3. Todo objeto novo entra com 4 coisas: grupo, época, palavras de busca e, se senta ou apoia, a marca de uso.
4. Mudar de categoria nunca muda o tipo. O mapa salvo guarda o tipo, então o mapa antigo abre igual.

## A etiqueta de época
- Arquivo novo `client/src/lib/mobilia/epocaDoObjeto.ts`: `EPOCA_DO_OBJETO`, um registro parcial tipo para época, com os valores `medieval`, `moderno` e `ambas`. Tipo ausente = `ambas`: um objeto esquecido nunca some do painel.
- Significado: `medieval` = só cabe antes da indústria (fantasia conta como medieval); `moderno` = só cabe hoje; `ambas` = cabe nos dois (mesa simples, cadeira, barril, caixa, esgoto, vaso, fábrica a vapor, sangue no chão).
- Estimativa de hoje: uns 280 medievais, 35 modernos e 135 ambas. A lista sai de um agente pela regra acima, e o dono corrige por número na vitrine.
- As construções entram na mesma tabela (prédio de janelas = ambas; torre de pedra = medieval).

## A época da cena e o controle no painel
- A época da cena mora em `MapData.epoca` (`client/src/types/mapa/`), valor `medieval` ou `moderno`, opcional. Sem a chave, o mapa antigo abre igual. Ela fica na cena, e não na aventura, porque o jogador recebe o mapa e não a aventura: a roupa da gente e a fachada (partes 1 e 2) precisam dela dos dois lados. Uma campanha medieval também pode ter uma cena moderna.
- Onde se escolhe: na ficha da cena, "Época: Medieval / Moderna". Cena nova copia a época da cena de onde foi criada.
- O controle no painel Objeto fica logo abaixo da busca, acima de "Usados há pouco". São 3 botões colados: Medieval, Moderno e Tudo.
  - Padrão: a época da cena. Cena sem época = Tudo, e o painel de hoje fica igual.
  - Trocar no painel não muda a cena: é só um filtro da vista. O painel lembra a troca até o mestre mudar de cena.
- Como mistura:
  - Medieval mostra `medieval` + `ambas`; Moderno mostra `moderno` + `ambas`; Tudo mostra tudo. Grupo sem nada na época some (a regra "grupo sem peça não aparece" já faz isso).
  - A busca acha sempre em todas as épocas. Quem é de fora do filtro aparece num bloco "De outra época", embaixo, no molde de "Em Construção". Por isso pôr um trono numa delegacia custa 1 busca, sem trocar o filtro.
  - A busca entende as palavras "moderno" e "medieval".
  - "Usados há pouco" mostra todos os usados, sem filtro. O objeto escolhido fica marcado mesmo escondido.
- Roupa da gente de fundo e fachada dos prédios (partes 1 e 2) seguem `MapData.epoca`. Recomendação: cada prédio e cada grupo de gente pode ter a própria época, e ausente segue a cena. Quem desenha e quem guarda esse campo do prédio ou da gente são as partes 1 e 2.

## A marca de uso: assento e mesa (para a parte 1)
- Quem cria e preenche `client/src/lib/mobilia/usoDoObjeto.ts` é a C1 da parte 1, na Onda 0 (28 tipos: assento com `lugares`, mesa e balcão, com a frente; lista numerada lá). Esta parte só acrescenta, pelo integrador, a linha de cada peça nova que senta ou apoia (banco de espera, longarina, banquinho de balcão, mesa de lanchonete, mesa de interrogatório, mesa de escritório, e a `mesaComComputador` no M1).
- A pose e o lado de onde a pessoa senta, pelo giro do móvel, são da parte 1 (`client/src/regras/`).
- Para as zonas (parte 2), as categorias que cada zona puxa: moradia = Casa; comércio = Loja e mercado, Feira e barraca, Taverna, Escritório; porto = Porto e navio, Armazenagem, Veículos; obra = Obra e canteiro, Destroços; parque = Jardim, Lazer, Rua e calçada. Se a parte 2 quiser a etiqueta rico/médio/pobre, ela usa o mesmo molde num arquivo dela.

## (E) Os lotes modernos (104 objetos; as estrelas vão na primeira cena)
| Lote | Objetos | Qtd | Vai para |
|---|---|---|---|
| M7 Cena de crime | fita de isolamento (esticável) estrela, marcador de prova numerado estrela, contorno de giz estrela, cápsulas no chão estrela, pegadas no chão, maleta de perícia estrela, saco mortuário, cavalete "POLÍCIA", pistola no chão, tripé com flash | 10 | Perícia e laboratório |
| M1 Escritório e delegacia | mesa de escritório estrela, gaveteiro de arquivo estrela, quadro de investigação (cortiça, fotos e barbante) estrela, mesa de interrogatório estrela, quadro branco, balcão de atendimento, banco de espera, armário de evidências, pórtico detector de metais, bebedouro, extintor, cela moderna (vai para Prisão e cela) | 12 | Escritório e delegacia |
| M8 Transporte | viatura de polícia estrela (giroflex liga/desliga), ambulância, moto, bicicleta, ônibus, furgão, caminhão, carro batido, food truck | 9 | Veículos |
| M9 Eletrônicos | televisão, notebook estrela, celular, telefone de mesa, monitor com teclado, impressora, copiadora, câmera de segurança, caixa eletrônico, rack de servidor, painel de monitores | 11 | Aparelhos e eletrônicos |
| M2 Loja e mercado | balcão com caixa registradora, gôndola, geladeira de bebidas, freezer horizontal, carrinho de compras, prateleira de loja, arara de roupas, provador, vitrine de balcão, manequim de loja, banquinho de balcão, mesa de lanchonete, máquina de café, letreiro luminoso | 14 | Loja e mercado |
| M3 Rua moderna | banca de jornal, contêiner de lixo, poste de rede elétrica, faixa de pedestre, parquímetro, caixa de correio, fradinho, bicicletário, quiosque, placa com nome de rua | 10 | Rua e calçada |
| M4 Casa moderna | fogão a gás, micro-ondas, armário de cozinha (Cozinha); cama box, cômoda (Quarto); ventilador de pé, ar-condicionado, luminária de chão, estante moderna, mesa de centro de vidro (Sala); sofá moderno, poltrona reclinável (Mesas e assentos) | 12 | Casa |
| M5 Hospital | suporte de soro, monitor cardíaco, cadeira de rodas, biombo hospitalar, armário de remédios, carrinho de emergência, longarina de espera, mesa de cirurgia com foco, cilindro de oxigênio, lixeira hospitalar | 10 | Hospital e necrotério |
| M6 Laboratório | microscópio, centrífuga, capela de exaustão, estante de reagentes, geladeira de amostras, mesa de luz, armário de inflamáveis, lava-olhos | 8 | Perícia e laboratório |
| M10 Obra (para a zona obra) | andaime, betoneira, caçamba de entulho, tapume, pilha de tijolos, sacos de cimento, cavalete de obra, banheiro químico | 8 | Obra e canteiro |

Ordem: M7 e M1 juntos primeiro. Com o que já existe (carro, poste, semáforo, hidrante, banheiro, sofá, mesa de autópsia), eles dão a primeira cena jogável: o local do crime e a delegacia. Depois vêm M8 e M9, M2 e M3, M4 e M5, e por fim M6 e M10.

Como cada lote é feito (o molde dos lotes de 11/11 e 14/11):
- A lista numerada de cada lote fica em `docs/planos/cidade-viva/lote-Mx/LISTA.md` (versionada; as folhas ficam em `tmp/cidade-viva/lote-Mx/`, fora do git) e é escrita **antes** da onda em que o lote é desenhado; sem a LISTA, o desenhista não começa.
- Desenhistas (`designer-opus`, xhigh) com 3 ou 4 objetos cada. Na onda, o W3 é **1 desenhista** por vez (ele conta como escritor); o lote de 10 a 14 objetos anda em sequência dentro da onda. Cada um escreve só em arquivo novo em `client/src/texturas/meioTermo/moveis/` (o objeto complexo ganha a pasta `do<Nome>/`) e gera a própria folha com `moveis/folhaDeObjetosNovos.test.ts`, em `tmp/cidade-viva/lote-Mx/<letra>/folha.png`. A sessão principal olha a folha e aceita, e a folha vai também para a página do dono.
- Um integrador único (`programador-frontend`) registra o lote nos arquivos que todos dividem: `lib/mobilia/tipos.ts`, `pecasNovas.ts`, a tabela de grupos, `epocaDoObjeto.ts`, `usoDoObjeto.ts`, `moveis/index.ts`, `moveis/contexto.ts`, `components/icons.tsx` (leia com offset) e, se precisar, `materiais.ts` e `tresQuartos.ts`. O integrador roda só o `tsc`.
- No fim de cada par de lotes: atualizar a impressão digital da pintura (`moveis/doMotor/pinturaDoMotor.test.ts`, commit "refresh the furniture paint fingerprint") e a auditoria item por item contra a LISTA (`verificador-realidade`). No fim de tudo, a vitrine numerada.
- Arte original. Nenhuma marca real: a polícia, o mercado e o banco ganham emblema inventado.

## Etapas
1. Partir a tabela de grupos (Onda 0, W3). `gruposDoObjeto.ts` vira fachada, e `lib/mobilia/doGrupoDoObjeto/` ganha `grupos.ts`, `grupoPorTipo.ts`, `palavras.ts` e `busca.ts`. Agente: `programador`. Pronto quando, verificável: antes de partir, um teste de caracterização grava `grupoDoObjeto(tipo)` dos 449 tipos; depois, os 449 saem iguais. Ficam verdes `client/src/lib/toolVariants.test.ts` e `client/src/components/Toolbar.test.tsx`, sem mudar número. Guarda e `tsc` passam, e cada arquivo tem menos de 1.000 linhas.
2. Arrumar as categorias como na tabela. Arquivos: `doGrupoDoObjeto/grupos.ts`, `grupoPorTipo.ts`, `lib/toolVariants.test.ts`, `components/Toolbar.test.tsx`. Pronto quando: soma 449, nenhum em "Outros" que antes tinha grupo e o mapa de teste abre igual.
3. Época (Onda 2). Arquivo novo `epocaDoObjeto.ts`, preenchido, e o `lib/mobilia/CLAUDE.md` novo. O `usoDoObjeto.ts` já existe (C1). 1 teste: todo tipo do catálogo tem grupo e época declarados. Agente: `operario`. Pronto quando: o teste passa.
4. Época da cena e o filtro. Arquivos: `types/mapa/` (`epoca`), a ficha da cena, `EscolhaDoObjeto.tsx` com o seu css, e o recorte que vai ao jogador. Agente: `programador-frontend`. Pronto quando: a jornada só de cliques passa (vista vermelha antes), e ela abre o painel, escolhe Moderno, vê Castelo sumir, busca "trono", acha em "De outra época" e põe no mapa. O mapa antigo abre com o filtro em Tudo.
5. Lotes M7 e M1. O desenho do M7 é da Onda 1 e o do M1, da Onda 2 (1 desenhista em cada); a integração dos dois é da Onda 3, depois da etapa 3. Pronto quando: 22 objetos no catálogo, folhas aceitas, a impressão digital está em dia e a cena de investigação montada na vitrine.
6. Lotes M8 e M9, M2 e M3, M4 e M5, M6 e M10, no mesmo molde. Pronto quando: 104 objetos e a auditoria contra as listas sem falta.
7. Fecho: vitrine numerada para o dono, teste da campanha, auditoria contra o pedido literal e publicação.

## O que anda em paralelo
- O desenhista do lote é o W3 da onda (1 por vez, com a LISTA pronta antes) e só escreve arquivo novo. Teto: 5 agentes em voo e 3 escritores, contando o desenhista e o integrador. As ondas estão no `PLANO.md`.
- A etapa 3 anda junto com a 2, porque mexe só em arquivo novo.
- Em sequência, um escritor por vez: etapa 1, depois 2, depois cada integração, porque todas mexem na mesma tabela. A etapa 4 anda junto com as integrações, sem arquivo em comum.
- Combinar com as partes 1 e 2: `tipos.ts`, `pecasNovas.ts` e `icons.tsx` são de um integrador por vez entre as três partes. Commit só dos próprios caminhos.

## Riscos
- Teste de contagem do menu quebra quando um grupo muda (aconteceu em 14/11). Rodar os testes da área depois da etapa 2.
- O aberto/fechado dos grupos é lembrado por id. Os ids novos abrem fechados uma vez; os ids que ficam guardam o estado.
- Época errada esconderia objeto. A defesa: ausente = ambas, a busca acha sempre e "Usados há pouco" não filtra.
- Fita de isolamento esticável e marcador numerado são os desenhos mais difíceis. A fita segue o molde da cerca por peças; o número vem de uma opção na ficha (1 a 20), e nada fica embutido.
- O giroflex da viatura é efeito, então vira opção liga/desliga com valor.
- `MapData.epoca` precisa chegar ao jogador pelo recorte. Conferir na etapa 4, ou a roupa e a fachada divergem entre o mestre e o jogador.
- Disco: 13 GB livres em 17/12. Conferir o piso de 8 GB antes de cada par de lotes.

## Perguntas abertas (todas com DECISÃO DO CLAUDE)
1. Época na cena ou na aventura? Decisão do Claude: na cena (`MapData.epoca`), com a cena nova copiando a da cena de origem.
2. Padrão do filtro em cena sem época? Decisão do Claude: Tudo, para nada mudar em campanha antiga.
3. A busca mostra objeto de outra época? Decisão do Claude: sim, no bloco "De outra época".
4. Títulos de seção (Casa, Cidade...) no painel? Decisão do Claude: ainda não. Com o filtro, sobram cerca de 25 grupos por época; volta à mesa se o dono achar comprido.
5. Steampunk e indústria? Decisão do Claude: `ambas`, para servir de fábrica abandonada numa investigação.
6. O dono aprova a lista antes do desenho? Decisão do Claude: a lista passa pelo conselho e segue para o desenho (regra "plano: aplicar sem perguntar"). O dono pede refação por número na vitrine.
