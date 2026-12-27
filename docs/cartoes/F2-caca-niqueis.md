# F2, caça-níqueis

O cartão abriu no quadro em 26/12/2026 às 22:28, depois de a obra já estar feita. Para tirar só esta parte, estes são os commits:

- 1adc44483, e77023379, 75f498525, 57828588c e 9845cd899: as máquinas, as fichas e a jornada.
- 457d886bc e 126eb210f: os consertos da primeira conferência.
- 47946eeac: só a chave ligada.
- 0c61d1e1c e 8f9012f27: a ilha por todos os lados, sem atravessar parede.
- c7a768cf0: a festa do prêmio grande com cada parte no painel, o mestre que espera os rolos dela, e a máquina escondida que não conta nada.
- 0fa7578d3: a prévia que nasce recolhida e o botão "Ficha do objeto".
- 366009d6c: a aposta no meio de um arrasto do mestre, e as partes da festa no formato 13.
- fix(cassino) de 27/12, "a reopened table keeps her at the machine": a mesa reaberta com ela na máquina, o giro sem resposta, a cópia da cena, o nome da ilha e o prêmio do Acervo na mochila do Grupo.

Falta: em campanha publicada no Lobby, as moedas sobem em cerca de 1 segundo e a conta de fichas só grava no Salvar. Fechar o app entre os dois, sem recuperar, perde ou cria moedas. O conserto pede uma fila única para gravar os arquivos de cena; ficou para a 0.6.65.

Conferido só por leitura, sem conserto: com a mesa reaberta, a dança, o fogo, a bolha, a alavanca, a pesca, o tiro, a alquimia, os jogos de mesa e o baú ainda não respondem ao pedido de uma sessão de antes. Os puzzles respondem.

Chave: `client/src/regras/cassino/chave.ts` (`CASSINO_COM_JOGO`).
