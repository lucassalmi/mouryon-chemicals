export const TAREFAS = {
  1: {
    etapa: "Recebimento",
    titulo: "Conferir a carga",
    dica: "Vá até o caminhão e aperte E no painel laranja.",
    passos: {
      panel: "Ler o painel laranja e o losango de risco",
      docs: "Falar com o motorista",
      decide: "Decidir: liberar a entrada ou mandar embora",
      radio: "Chamar o supervisor no rádio da baia",
      panel2: "Conferir o painel do caminhão que chegou",
      docs2: "Falar com o motorista que chegou",
      decide2: "Decidir: liberar a entrada ou mandar embora",
    },
  },
  2: {
    etapa: "Paramentação",
    titulo: "Conferir e vestir o EPI",
    dica: "Confira cada peça antes de vestir: macacão, botas, luvas, máscara e capuz.",
    passos: {
      locker: "Abrir o armário de EPI e pôr o protetor auricular",
      suitChk: "Inspecionar o macacão: furos, rasgos e zíper",
      suit: "Vestir o macacão (ou trocar)",
      bootsChk: "Inspecionar as botas: sola e cano",
      boots: "Calçar as botas com a calça por fora (ou trocar)",
      glovesChk: "Testar as luvas: inflar e ver se seguram o ar",
      gloves: "Calçar as luvas com a manga por fora (ou trocar)",
      maskChk: "Conferir os cartuchos da máscara (validade)",
      mask: "Colocar a máscara e fazer o teste de vedação (ou trocar)",
      hoodChk: "Inspecionar o capuz: visor e costuras",
      hood: "Subir o capuz (ou trocar)",
    },
  },
  4: {
    etapa: "Isolamento",
    titulo: "Isolar a baia",
    dica: "Corrente de um poste ao outro e vire a placa.",
    passos: {
      chainA: "Pegar a corrente no poste da esquerda",
      chainB: "Esticar e prender no poste da direita",
      sign: "Virar a placa e posicionar os cones",
    },
  },
  5: {
    etapa: "Isolamento",
    titulo: "Testar chuveiro e lava-olhos",
    dica: "Puxe a haste do chuveiro e empurre o lava-olhos.",
    passos: {
      shower: "Puxar a haste do chuveiro (3 s de água)",
      eyewash: "Empurrar a placa do lava-olhos",
      tag: "Anotar a inspeção na etiqueta",
    },
  },
  6: {
    etapa: "Isolamento",
    titulo: "Calçar as rodas",
    dica: "Pegue os calços no suporte e encaixe nas rodas de trás.",
    passos: {
      chock1: "Pegar o calço 1 no suporte",
      chockL: "Encaixar na roda traseira esquerda",
      chock2: "Pegar o calço 2 no suporte",
      chockR: "Encaixar na roda traseira direita",
    },
  },
  7: {
    etapa: "Isolamento",
    titulo: "Bloqueio da chave",
    dica: "Peça a chave ao motorista e coloque no guarda-chaves.",
    passos: {
      key: "Pedir a chave ao motorista",
      lock: "Guardar a chave no guarda-chaves e passar o cadeado",
    },
  },
  8: {
    etapa: "Isolamento",
    titulo: "Aterramento",
    dica: "Puxe o cabo e prenda a garra no chassi até a luz verde.",
    passos: {
      reel: "Puxar o cabo do carretel",
      clamp: "Prender a garra no chassi",
      monitor: "Conferir a luz verde do monitor",
    },
  },
  9: {
    etapa: "Inspeção",
    titulo: "Lacres e espaço no tanque",
    dica: "Confira os lacres com a nota e o visor do tanque.",
    passos: {
      sealB: "Conferir o lacre da válvula de fundo",
      sealS: "Conferir o lacre da válvula de amostra",
      sight: "Ler o nível no visor do tanque da linha",
    },
  },
  10: {
    etapa: "Inspeção",
    titulo: "Amostra e laboratório",
    dica: "Encha o frasco na válvula de amostra e leve ao laboratório.",
    passos: {
      bottle: "Pegar o frasco de amostra",
      fit: "Encaixar o frasco na válvula de amostra",
      fill: "Abrir devagar e encher o frasco",
      label: "Fechar, tampar e etiquetar o frasco",
      deliver: "Entregar na caixa do laboratório",
      lab: "Laboratório analisando...",
    },
  },
  11: {
    etapa: "Conexão",
    titulo: "Aliviar a pressão pelo respiro",
    dica: "Suba a escada e segure E no respiro até zerar.",
    passos: {
      up: "Subir a escada do caminhão (W)",
      gauge: "Conferir o manômetro do tanque",
      vent: "Abrir o respiro até o manômetro zerar",
      comp: "Abrir o compartimento ou confiar no manômetro",
      down: "Descer a escada (S)",
    },
  },
  12: {
    etapa: "Conexão",
    titulo: "Tampão da saída do caminhão",
    dica: "Bandeja embaixo e desrosqueie o tampão (segure E).",
    passos: {
      tray: "Posicionar a bandeja coletora",
      cap: "Desrosquear o tampão da saída",
    },
  },
  13: {
    etapa: "Conexão",
    titulo: "Tampão da entrada da bomba",
    dica: "Válvulas fechadas? Desrosqueie o tampão da bomba certa.",
    passos: {
      check: "Conferir que as válvulas da linha estão fechadas",
      pcap: "Desrosquear o tampão da entrada da bomba",
    },
  },
  14: {
    etapa: "Conexão",
    titulo: "Pegar o mangote",
    dica: "Confira a etiqueta de teste e pegue o mangote.",
    passos: {
      tag: "Conferir a etiqueta de teste e as gaxetas",
      take: "Pegar o mangote no suporte",
    },
  },
  15: {
    etapa: "Conexão",
    titulo: "Acoplar no caminhão",
    dica: "Encaixe, feche as duas alavancas e passe o pino.",
    passos: {
      fit: "Encaixar o engate na saída do caminhão",
      leverL: "Fechar a alavanca esquerda",
      leverR: "Fechar a alavanca direita",
      pin: "Passar o pino de segurança",
    },
  },
  16: {
    etapa: "Conexão",
    titulo: "Acoplar na bomba",
    dica: "Na bomba da linha certa: encaixe, alavancas e pino.",
    passos: {
      fit: "Encaixar o engate na entrada da bomba",
      levers: "Fechar as duas alavancas",
      pin: "Passar o pino de segurança",
    },
  },
  17: {
    etapa: "Transferência",
    titulo: "Abrir a linha",
    dica: "Primeiro o recalque, depois a sucção (segure E).",
    passos: {
      rec: "Abrir a válvula de recalque",
      suc: "Abrir a válvula de sucção",
    },
  },
  18: {
    etapa: "Transferência",
    titulo: "Abrir o fundo do caminhão",
    dica: "Abra a válvula de fundo (segure E).",
    passos: {
      bottom: "Abrir a válvula de fundo do caminhão",
    },
  },
  19: {
    etapa: "Transferência",
    titulo: "Bomba e acompanhamento",
    dica: "Ligue a bomba e fique de olho nos engates e no nível.",
    passos: {
      pumpOn: "Ligar a bomba no painel",
      press: "Conferir a pressão de recalque (~2 bar)",
      round: "Fazer a ronda nos engates",
      watch: "Acompanhar o nível até 85%",
      lkBottom: "VAZAMENTO! Fechar a válvula de fundo",
      lkPump: "Desligar a bomba",
      lkTight: "Apertar o engate (E repetido)",
      lkOpen: "Abrir o fundo de novo",
      lkOn: "Religar a bomba",
    },
  },
  20: {
    etapa: "Encerramento",
    titulo: "Fechar o fundo",
    dica: "Chegou em 85%? Feche o fundo agora.",
    passos: {
      close: "Fechar a válvula de fundo",
    },
  },
  21: {
    etapa: "Encerramento",
    titulo: "Desligar a bomba e fechar a linha",
    dica: "Desligue a bomba, feche sucção e recalque.",
    passos: {
      off: "Desligar a bomba no painel",
      suc: "Fechar a válvula de sucção",
      rec: "Fechar a válvula de recalque",
    },
  },
  22: {
    etapa: "Encerramento",
    titulo: "Dreno",
    dica: "Abra o dreno, espere escorrer e feche.",
    passos: {
      open: "Abrir o dreno pro poço de contenção",
      wait: "Esperar escorrer",
      close: "Fechar o dreno",
    },
  },
  23: {
    etapa: "Encerramento",
    titulo: "Desacoplar e guardar o mangote",
    dica: "Solte do caminhão, depois da bomba, e guarde.",
    passos: {
      offTruck: "Desacoplar do caminhão erguendo a ponta",
      offPump: "Desacoplar da bomba",
      store: "Guardar o mangote no suporte",
    },
  },
  24: {
    etapa: "Encerramento",
    titulo: "Tampões de volta",
    dica: "Rosqueie os dois tampões e esvazie a bandeja.",
    passos: {
      cap: "Rosquear o tampão da saída do caminhão",
      pcap: "Rosquear o tampão da bomba",
      tray: "Recolher a bandeja coletora",
      sump: "Despejar a bandeja no poço",
    },
  },
  25: {
    etapa: "Encerramento",
    titulo: "Liberar o caminhão",
    dica: "Respiro, aterramento, calços, cadeado e chave de volta.",
    passos: {
      up: "Subir a escada (W)",
      vent: "Fechar o respiro",
      ventTampa: "Fechar a tampa e o respiro",
      down: "Descer a escada (S)",
      unclamp: "Soltar a garra do aterramento",
      reel: "Enrolar o cabo no carretel",
      chockL: "Retirar o calço esquerdo",
      rack1: "Guardar no suporte",
      chockR: "Retirar o calço direito",
      rack2: "Guardar no suporte",
      unlock: "Tirar o seu cadeado e pegar a chave",
      giveKey: "Devolver a chave ao motorista",
      chain: "Retirar a corrente e os cones",
      depart: "O caminhão vai embora",
    },
  },
};

export const REASON_TEXT = {
  noEPI: 'Foi trabalhar na baia sem o EPI completo.',
  noEPIacid: 'Mexeu com ácido sem o EPI completo.',
  epiDefect: 'Vestiu uma peça de EPI com defeito e ela falhou no ácido.',
  wrongTruckFire: 'Liberou um caminhão de combustível na baia de ácido.',
  wrongTruckBoom: 'Liberou um caminhão de gás na baia de ácido.',
  wrongTruckToxic: 'Liberou um caminhão de amônia na baia de ácido.',
  sentRightTruckAway: 'Mandou embora o caminhão certo.',
  noInvoice: 'Deixou entrar um caminhão sem nota fiscal.',
  skippedCheck: 'Falou com o motorista sem conferir o painel do caminhão.',
  truckLeft: 'Ninguém foi conferir a carga e o caminhão foi embora.',
  capPressurized: 'Abriu o tampão com o tanque do caminhão pressurizado.',
  bottomNoHose: 'Abriu a válvula de fundo sem o mangote travado.',
  uncoupleLive: 'Desacoplou o mangote com a linha viva.',
  overflow: 'O tanque passou de 95% e transbordou.',
  leakUntreated: 'O engate vazou e não foi apertado a tempo.',
  lineClosedPumpOn: 'Fechou a linha com a bomba ligada.',
  drainDuringTransfer: 'Abriu o dreno com produto passando.',
  removedWhileCoupled: 'Mexeu em calço, garra ou chave com o mangote engatado.',
  wrongLine: 'Foi mexer na linha do outro ácido.',
  valveOrder: 'Abriu as válvulas fora de ordem.',
  timeout: 'O tempo da tarefa acabou.',
  pressaoOculta: 'O manômetro marcava zero, mas o tanque ainda tinha pressão. A bomba puxou com o compartimento fechado.',
};

export const COMPARTIMENTO = {
  pergunta: 'O manômetro marca zero. O que você faz?',
  abrir: 'Abrir o compartimento',
  confiar: 'Confiar no manômetro e não perder mais tempo',
};

export const CHUVEIRO = {
  alerta: 'ÁCIDO NO TRAJE! CORRA PARA O CHUVEIRO: {segundos} s',
  radio: '{nome}, ÁCIDO EM VOCÊ! CORRE PRO CHUVEIRO, AGORA!',
  soChuveiro: 'Agora não! CHUVEIRO, JÁ!',
  banho: 'Fique embaixo da água...',
  ok: 'Ufa... Lavou? Volta pro serviço e presta atenção, que da próxima o traje não segura.',
  naoChegou: ' Não chegou ao chuveiro a tempo.',
};

export const SUPERVISOR = {
  noEPI: ['Cadê o EPI, {nome}? Quer virar estatística? Volta e se paramenta!'],
  noEPIacid: ['Mexeu com ácido sem EPI. Pronto, virou notícia. De novo, e dessa vez com a roupa amarela!'],
  epiDefect: ['O turno da noite largou EPI furado e você vestiu sem olhar, {nome}? Do zero, e confere cada peça!'],
  wrongTruckFire: ['LIBEROU COMBUSTÍVEL NA BAIA DE ÁCIDO?! Pegou fogo em tudo! Isso aqui não é parquinho!'],
  wrongTruckBoom: ['Caminhão de GÁS na baia de ácido... explodiu, né. Você não leu a placa, {nome}!'],
  wrongTruckToxic: ['Amônia! Nuvem tóxica na baia inteira. Placa 268, {nome}. DUZENTOS E SESSENTA E OITO!'],
  sentRightTruckAway: ['Mandou embora o caminhão CERTO? Agora a produção vai parar. Parabéns. Do zero!'],
  noInvoice: ['Você está de brincadeira com a minha cara, {nome}? Sem nota fiscal? Se formou aonde, no SENAI?'],
  skippedCheck: ['Começou sem conferir? E se fosse gasolina? Entrou na empresa hoje, fracote? Do começo!'],
  truckLeft: ['O caminhão foi embora, {nome}?! Ta dormindo, zé preguiça? Sabia que não ia aguentar o trampo! Do começo, agora!'],
  capPressurized: ['Abriu o tampão com o caminhão pressurizado?! Banho de ácido. Alivia o respiro primeiro, gênio!'],
  bottomNoHose: ['Abriu o fundo sem o mangote travado? Ácido no chão, no pé, em tudo. Do zero!'],
  uncoupleLive: ['Desacoplou com a linha viva?! Quer morrer cedo? Do zero!'],
  overflow: ['Transbordou o tanque! Sorte que a bacia segurou. Olho no visor!'],
  leakUntreated: ['Vazou e você ficou olhando? Fecha o fundo, desliga a bomba e aperta o engate. Faz direito!'],
  lineClosedPumpOn: ['Fechou a linha com a bomba ligada? Vai queimar a bomba, e o conserto sai do seu salário!'],
  drainDuringTransfer: ['Abriu o dreno com produto passando? Tá regando a canaleta com ácido? Volta!'],
  removedWhileCoupled: ['Tirou o calço com o mangote engatado? Se o caminhão anda, arranca tudo!'],
  wrongLine: ['Ia jogar ácido no tanque errado?! Lê a placa da linha, {nome}!', 'Ia misturar ácido no tanque errado?! Lê a placa!'],
  valveOrder: ['Ordem das válvulas: recalque, sucção e só depois o fundo. Decora isso!'],
  timeout: ['Tá de férias, {nome}? O tempo acabou. Faz de novo e mexe esse esqueleto!'],
  pressaoOculta: ['Manômetro também quebra, {nome}! Na dúvida, abre o compartimento e confere com os próprios olhos.'],
};

export const EPI_DEFECT_LINE = {
  macacao: 'Macacão furado no ácido, {nome}? Virou peneira! Confere o furo e o zíper. Do zero!',
  botas: 'Sola rachada e ácido no pé, {nome}? Derreteu a meia! Olha a sola antes de calçar. Do zero!',
  luvas: 'Luva murcha, mão fervendo, {nome}! Teste de inflar existe pra isso. Do zero!',
  mascara: 'Cartucho vencido ou da cor errada, {nome}? Respirou ácido igual chaleira. Confere a validade! Do zero!',
  capuz: 'Visor trincado, ácido na cara, {nome}! Olha o visor antes de subir o capuz. Do zero!',
};

export const EPI_DEATH_LINE = {
  luvas: 'Luva é enfeite pra você, {nome}? Olha essa mão! De novo, e calça as luvas!',
  mascara: 'Respirou ácido? Agora tá apitando igual chaleira. A máscara serve pra isso, {nome}! De novo!',
  botas: 'De sapato na baia de ácido? Derreteu até a sola da alma. De novo, e de bota!',
  macacao: 'Uniforme de algodão contra ácido? Virou queijo suíço. De novo!',
  capuz: 'Sem capuz? Agora vai olhar pro lado o resto da vida. De novo!',
};
export const SUPERVISOR_INTRO = [
  'Bom dia, {nome}.',
  'Já que fez um café-da-manhã reforçado, hoje vai ser tranquilinho pra você, né?',
  'Milagre você ter chegado 15 minutos mais cedo, aproveita pra explorar e ver onde estão as ferramentas. O turno da noite deixou tudo em lugares diferentes... Turno A que se vire, né? Como dizem eles.',
  'A portaria avisou que tem uma Quimitek chegando para 02, hoje quero seu 100%.',
];
export const SUPERVISOR_PONTO = {
  entrando: 'Ponto batido, {nome}. Quimitek entrando na 02. Confere a carga antes de deixar entrar.',
  lembrete: 'Olha a hora, {nome}. Já bateu esse ponto?',
  atrasado: 'Passou das 07:00 e nada de ponto, {nome}? Vestiário. Agora.',
};
export const CRACHA = { cargo: 'OP. LOGÍSTICA' };
export const CONVERSA = {
  bomDia: 'Bom dia!',
  bravo: 'BOM DIA SÓ PRA VOCÊ!!',
  portariaBom: 'Bom dia, meu patrão! A portaria já conferiu a nota, carimbou e mandou eu encostar aqui na Baia 02. Papelada mais em dia que o humor da minha mulher.',
  portariaBravo: 'Fiquei aqui buzinando igual pato! A portaria já viu a nota e mandou vir pra cá. Agora anda, que eu não tenho o dia todo!',
  pergunta: 'Quer pedir a nota fiscal?',
  nao: 'Não',
  sim: 'Sim',
};
export const PONTO = {
  etapa: 'Turno A',
  titulo: 'Bater o ponto',
  dica: 'Vá ao vestiário da Baia 02 e bata o ponto no relógio. O trabalho começa depois disso.',
  passo: 'Bater o ponto com o QR code atrás do seu crachá',
  acao: 'Bater o ponto',
  placa: 'RELÓGIO DE PONTO',
  visorTitulo: 'MOURYON',
  visorEspera: 'APROXIME O CRACHÁ',
  visorOk: 'PONTO REGISTRADO',
  visorCargo: 'Op. Logística',
  visorAtraso: 'ATRASADO!',
};
export const SUPERVISOR_RADIO_WRONG = 'Recebido. Vou reclamar com a gestora do time de liberação na portaria. A próxima carreta já tá entrando, continue prestando atenção, esses seus momentos de acertos são raros e até me assustam.';
export const RADIO_RECUSA = {
  primeira: SUPERVISOR_RADIO_WRONG,
  segunda: 'Outra, {nome}?! Essa portaria hoje tá de sacanagem. Confere direitinho a próxima, que já tá chegando, me passaram um rádio que está vindo outra.',
  voltouErrada: 'Essa aí é a mesma carreta que quase acabou com você, eu e a fábrica toda, {nome}! Dessa vez você viu, estava achando que você não sabia ler. Portaria disse que tem outra vindo. Já vai conferir logo.',
  voltouSemNota: 'Olha só, ele sabe trabalhar quando quer né, {nome}! Sem nota não entra, como você disse. Me irrita esse motorista não saber nem meu nome direito. Está chegando uma aí mané, vai conferir.',
};
export const SUPERVISOR_SEM_NOTA = 'Pera aí, apressadinho! A portaria acabou de me passar um rádio que passou um caminhão sem nota fiscal e você nem conferiu se é esse? Vou averiguar com o motorista!';
export const SUPERVISOR_END = 'Boa, {nome}. Tanque cheio, caminhão liberado. Passa no escritório pra assinar o relatório.';

export const DRIVER = {
  docs: 'Tá aqui a nota, chefe. Onde eu encosto?',
  late: 'Ô, estátua! Vai vir aqui ou vou ter que descer e te buscar no colo? Tenho mais três entregas hoje!',
  honkPlayer: 'Qual foi meu amigo, ta querendo se matar essas horas? Haha, você é gente fina, só presta atenção em!',
  parked: 'Pirralho, muito obrigado em! Nessa portaria ninguém sabe explicar nada, eu nunca acerto o caminho, muito grande essa fábrica Depois te salvo numa coquinha.',
  wrongBay: [
    [
      'De novo?! Isso é sacanagem com minha cara, seus incompetentes! O rapaz da portaria falou que era aqui e agora você fala que não, você é novo aqui?',
      'Gasolina, ácido... é tudo líquido, chefe.',
      'Tá bom, tô saindo. Fica aí com sua plaquinha. E se não for lá, eu vou voltar aqui e a gente vai conversar de pertinho.',
    ],
    [
      'Rodei a madrugada inteira, comi poeira na estrada, e você me barra por causa de uma plaquinha laranja?!',
      'Na outra fábrica o rapaz nem olhou, abriu o portão e mandou encostar.',
      'Tá, tô indo. Mas se eu perder a próxima entrega, a multa vai no seu nome!',
    ],
    [
      "Três horas na fila da portaria pra ouvir 'não é aqui'?! Eu tenho cara de turista, rapaz?",
      'Chama o seu supervisor que eu quero falar com ele! ... Tá ocupado? Sei...',
      'Beleza... vou dar a volta na fábrica inteira de novo. Obrigado pela simpatia, viu!',
    ],
    [
      'Ô meu amigo, você sabe quanto custa o diesel pra eu ficar passeando nessa fábrica?',
      'Depois o seu chefe pergunta e a culpa é de quem? Do motorista, como sempre!',
      'Tô saindo! E nem adianta acenar depois, que eu não volto!',
    ],
    [
      'Não acredito... Tá escrito aqui na ordem de carga: Baia 02! Olha aqui, ó!',
      'A papelada diz uma coisa, você diz outra, e eu fico no meio feito bolinha de pingue-pongue!',
      'Fui! Mas lá no posto eu vou contar que aqui ninguém se entende!',
    ],
  ],
  semNotaNaoTem: 'Eu conheço o Alonso pô, o encarregado de vocês aí... a nota não veio comigo mas fica tranquilo eu mando em PDF.',
  semNotaRecusado: 'O quê? É só um papel, meu amigo! Vai fazer eu ligar pra programadora uma hora dessas? É sacanagem!',
  keyHandOver: 'Desliguei e puxei o freio. Toma a chave, mas cuida que é a única.',
  keyBack: 'Valeu, chefe. Até a próxima!',
};
export const LAB_OK = 'Amostra aprovada, pode descarregar.';

export const DIRECTOR_NOTE = 'Prezado(a) {nome}, a Diretoria agradece pelo serviço cumprido com sucesso. Lembramos, porém, que aqui buscamos a excelência. Cumprir o procedimento é a sua obrigação; a nossa é cobrar pelo seu desempenho, que hoje foi de nível orelha do orelha, o quão péssimo foi seu rendimento. Seu quadro de Colaborador do Mês segue em análise. Indefinidamente. Atenciosamente, A Diretoria. P.S.: passe no RH após as atividades.';
export const FINAL = {
  promocaoTitulo: 'Promoção',
  promocao: 'Prezado(a) {nome}, parabéns! Descarga impecável, do começo ao fim. A partir de hoje você é Líder de Produção, com salário de R$ 7.250,00, mais horas extras e plantões. Atenciosamente, A Diretoria.',
  gancho: '{nome}, dois dias de gancho! Vai pra casa pensar na vida e volta sabendo trabalhar.',
  suspensaoTitulo: 'Suspensão de 2 dias',
  colega: 'Caio Beltrons',
  caronaNome: 'Cris',
  carona: ['Olha só, hein! Parabéns ao meu novo chefinho.', 'Tava pensando... será que posso te pedir uma carona até a minha casa? Meu carro está na oficina.'],
  caronaGagueja: 'Cla...',
  caronaResposta: 'Cla... Claro! Com certeza.',
};
export const QUADRO = {
  titulo: 'COLABORADOR DESTAQUE', doMes: 'DO MÊS', local: 'Planta Mouryon · Baia 02', pontuacao: 'PONTUAÇÃO', selo1: 'NOTA', selo2: 'MÁXIMA',
  cargo: 'Líder de Produção · Descarga de Químicos',
  cargoColega: 'Líder de Produção · Descarga de Químicos',
  lema: 'Química que chega inteira', assinatura: 'Affonso', assinaturaCargo: 'Supervisão do Turno A',
  brasao: { empresa: 'MOURYON CHEMICALS', cargo: 'LÍDER DE PRODUÇÃO', motivo: 'PROMOÇÃO POR EXCELÊNCIA', lema: 'MÉRITO & ESFORÇO' },
  tempo: 'Tempo total', tempoColega: 'Muito mais rápido que você!',
  elogio: 'Descarga perfeita do começo ao fim: placa conferida, EPI completo, válvulas na ordem e nenhuma gota fora do lugar.',
  elogioColega: 'Chegou, conferiu, descarregou e ainda sobrou tempo para o café. Exemplo para o turno.',
};
export const SCORE_LINE = 'Sua pontuação foi {score}/100. Tente chegar à pontuação máxima.';

export const TUTORIAL_CAPTIONS = [
  'Antes de iniciar a jornada, bata o ponto no relógio do vestiário. O turno só começa depois disso.',
  'WASD anda, Shift corre, o mouse vira a visão.',
  'E faz tudo. O objeto da vez brilha roxo. Tem ação de tocar, de segurar e de apertar várias vezes.',
  'Fique sempre de olho no quadro de tarefas, no canto de cima à esquerda: ele mostra o que fazer agora. A subtarefa da vez fica marcada em roxo.',
  'Confira a placa antes de liberar. Aceitos nesta baia: 80/1830 Ácido Sulfúrico 98% e 80/1789 Ácido Clorídrico 33%. Proibidos: 33/1203 Gasolina, 23/1075 GLP (gás) e 268/1005 Amônia.',
  'EPI: confira cada peça antes de vestir. Ordem: macacão, botas (calça por fora), luvas (manga por fora), máscara e capuz.',
  'Errou: bronca no rádio e a tarefa fica sem pontos. Erro grave: GAME OVER.',
  'Terminou no tempo: 2 pontos. Com 20% de folga: 4 pontos (o EPI vale o dobro). Máximo 100. Faça 100 e ganhe o quadro de Colaborador do Mês.',
];

export const INTRO = {
  bus: 'Segunda-feira, 06:40. Planta Mouryon.',
  bay: 'Segunda-feira, 06:45. Planta Mouryon, Baia 02 de ácidos. Turno A.',
};

export const NOT_YET = 'Ainda não é a hora.';
export const EPI_ORDER_HINT = 'Ordem do EPI: macacão, botas, luvas, máscara e capuz.';


export const NOMES = {
  nome1: "Supervisor Affonso",
  nome2: "Supervisor Affonso (rádio)",
  nome3: "Motorista Seu Jurandir",
  nome4: "Motorista",
  nome5: "Laboratório (Cris)",
};

export const ROTULOS = {
  timeclock: 'Relógio de ponto',
  'truck.panel': 'Painel laranja do caminhão', 'truck.cab': 'Cabine do caminhão', radio: 'Rádio da baia', locker: 'Armário de EPI',
  'epi.suit': 'Macacão', 'epi.boots': 'Botas de PVC', 'epi.gloves': 'Luvas', 'epi.mask': 'Máscara facial', 'epi.hood': 'Capuz',
  'chain.postA': 'Poste da corrente', 'chain.postB': 'Poste da corrente', sign: 'Placa da baia', 'shower.handle': 'Chuveiro de emergência',
  eyewash: 'Lava-olhos', 'shower.tag': 'Etiqueta de inspeção', 'chock.rack': 'Suporte dos calços', 'truck.chockL': 'Roda traseira esquerda',
  'truck.chockR': 'Roda traseira direita', lockbox: 'Guarda-chaves', 'ground.reel': 'Carretel de aterramento', 'ground.cableDrop': 'Pegar o cabo de aterramento', 'chain.drop': 'Pegar a corrente', 'truck.ground': 'Ponto de aterramento',
  'ground.monitor': 'Monitor de aterramento', 'truck.sealBottom': 'Lacre da válvula de fundo', 'truck.sealSample': 'Lacre da amostra',
  'sample.box': 'Caixa de frascos', 'truck.sampleValve': 'Válvula de amostra', 'lab.hatch': 'Caixa do laboratório', 'truck.ladder': 'Escada do caminhão',
  'truck.gauge': 'Manômetro do tanque', 'truck.vent': 'Respiro do tanque', 'truck.comp': 'Tampa do compartimento', 'truck.tray': 'Bandeja coletora', 'truck.cap': 'Tampão da saída',
  'hose.rack': 'Mangote', 'truck.outlet': 'Saída do caminhão', 'truck.bottomValve': 'Válvula de fundo', sump: 'Poço de contenção',
};
export const ROTULOS_DA_LINHA = { sight: 'Visor do tanque', pump: 'Bomba', pumpCap: 'Tampão da bomba', inlet: 'Engate da bomba', valveRec: 'Válvula de recalque',
  valveSuc: 'Válvula de sucção', pumpBtn: 'Botão da bomba', pressure: 'Manômetro de recalque', drain: 'Dreno' };

export const AVISOS = {
  tenteDeNovo: 'TENTE DE NOVO',
  pontoBatido: 'Ponto batido às {hora}. Guarde o comprovante.',
  maosOcupadas: "Mãos ocupadas: não dá para subir carregando",
  descerEscada: "S pra descer a escada",
  subirEscada: "W pra subir a escada",
  segure: "Segure: {acao}",
  aperteRapido: "Aperte E rápido: {acao}",
  macacaoOk: "Macacão sem furos e com o zíper bom.",
  botasOk: "Botas inteiras, sola sem rachadura.",
  capuzOk: "Capuz com o visor inteiro.",
  epiAvisoTroca: "EPI com defeito! Escolha Trocar e pegue outra peça no armário de reserva.",
  epiDefeito: {
    hole: "Macacão furado! Está com um furo no peito.",
    zip: "Macacão com o zíper quebrado.",
    sole: "Bota com a sola rachada.",
    leak: "A luva murchou com um chiado: está furada.",
    expired: "Cartucho da máscara vencido (validade {validade}; o comprovante do ponto marca {hoje}).",
    color: "Cartucho da cor errada: verde é para amônia. O de ácido é amarelo.",
    visor: "Visor do capuz trincado.",
  },
  epiVestir: "Vestir",
  epiTrocar: "Trocar",
  epiPerguntaPeca: "O que fazer com {peca}?",
  epiTrocouBoa: "Peça trocada. A que estava no armário de reserva é nova.",
  epiTrocouDefeito: "Peça com defeito trocada por uma nova.",
  epiTrocouSemDefeito: "A peça estava boa. Trocar gastou tempo à toa.",
  luvasOk: "Luvas seguraram o ar. Sem furo.",
  cartuchosOk: "Cartuchos pra gases ácidos dentro da validade.",
  vedacaoOk: "Teste de vedação ok.",
  epiCompleto: "EPI completo.",
  inspecaoAnotada: "Inspeção anotada: chuveiro e lava-olhos ok.",
  aterradoOk: "ATERRADO OK",
  lacreFundo: "Lacre da válvula de fundo confere com a nota.",
  lacreAmostra: "Lacre da amostra confere com a nota.",
  nivelCabe: "Nível 20%. Livre: 20 m³. Carga: 16,3 m³. Cabe.",
  laboratorioAnalisando: "Laboratório analisando...",
  manometroPressurizado: "0,8 bar: tanque pressurizado. Alivia antes de abrir.",
  manometroZerado: "Manômetro zerado.",
  tampaoAberto: "Tampão aberto, pendurado na correntinha.",
  linhaFechadaConferida: "Recalque e sucção fechados.",
  tampaoBombaAberto: "Tampão da bomba aberto.",
  mangoteTestado: "Teste hidrostático válido até 03/2027. Gaxetas boas.",
  engateCaminhao: "Engate travado no caminhão.",
  engateBomba: "Engate travado na bomba.",
  linhaAberta: "Linha aberta.",
  mangoteEnchendo: "Mangote enchendo.",
  recalqueEstavel: "Recalque estável em 2,0 bar.",
  rondaOk: "Ronda: engates secos.",
  fundoFechado: "Fundo fechado.",
  engateApertado: "Engate apertado.",
  nivelParou: "Fundo fechado. O nível parou.",
  linhaFechada: "Linha fechada.",
  residuoPoco: "Resíduo no poço de contenção.",
  tampaoCaminhaoNoLugar: "Tampão do caminhão no lugar.",
  tampaoBombaNoLugar: "Tampão da bomba no lugar.",
  respiroFechado: "Respiro fechado.",
  frasco: "Frasco: {produto} · {data} · {nome}",
  aprovado: "APROVADO: {resultado}",
  resultadoClor: "Ácido Clorídrico 33,1%",
  resultadoSulf: "Ácido Sulfúrico 98,3%",
  perguntaMotorista: "E aí, chefe? Pode descarregar aqui?",
  respostaEntrar: "É nesta baia, pode entrar",
  respostaRecusar: "Baia errada, não é aqui",
  respostaSemNota: "Sem nota, não entra",
  vazamentoContido: "Vazamento contido. Bomba religada.",
  reabraERelique: "Engate apertado. Reabra o fundo e religue a bomba.",
  vazamento: "VAZAMENTO NO ENGATE! Fecha o fundo, desliga a bomba e aperta: {segundos} s",
  nivelAlto: "NÍVEL ALTO {nivel}%! Feche a válvula de fundo",
  fogo: "FOGO! CORRE!",
};

export const TELA_TUTORIAL = {
  "segure": "Segure",
  "aceita": "ACEITA",
  "proibida": "PROIBIDA",
  "produtos": {
    "H2SO4": "Sulfúrico 98%",
    "HCl": "Clorídrico 33%",
    "GASOLINA": "Gasolina",
    "GLP": "GLP (gás)",
    "AMONIA": "Amônia"
  },
  "passosEPI": [
    "Inspecionar",
    "Macacão",
    "Botas",
    "Luvas",
    "Máscara",
    "Capuz"
  ],
  "gameOver": "ERROU",
  "gameOverTexto": "bronca no rádio e a tarefa fica sem pontos",
  "erroGrave": "GAME OVER",
  "erroGraveTexto": "erro grave: tudo recomeça do zero",
  "noTempo": "no tempo",
  "comFolga": "com 20% de folga",
  "maximo": "máximo"
};

export const CREDITOS = {
  equipe: [
    ["Game Writer", "SALMI"],
    ["Programmer", "SALMI"],
    ["Co-Worker Programmer", "PEDEPANO"],
    ["Props & Designs", "PEDEPANO"],
  ],
  caminhao: { funcao: "3D Truck", nome: "“Fuel Truck”", licenca: "by simonthedigger (Sketchfab) — CC BY 4.0, textures modified" },
  traje: { funcao: "Hazmat Suit", nome: "“Hazmat Suit”", licenca: "by assetfactory (Sketchfab) — Free Standard license, modified" },
  motores: { funcao: "Engine Sounds", lista: [["“Bus No.75”", "Tomlija (freesound.org) — CC BY 3.0, edited"], ["“New Bus Engine”", "Pedaling Prince (freesound.org) — CC BY 3.0, edited"], ["Truck engine", "ReadeOnly, kyles (freesound.org) — CC0"]] },
  musicas: { funcao: "Music", lista: [["“Never Give Up”", "Nicolai Heidlas"], ["“Don’t Count on Me”", "Melodic in Fusion"]] },
  dedicatoria: "Inspired by Affonso, a huge thanks.",
  obrigado: "Thanks for playing this shitty game, guys.",
  amor: "Love you all ❤️",
  citacao: "Olhamos para o horizonte e apontamos para lá, e sabemos que a nossa vitória está perto de chegar. Com fé em Deus, muitas montanhas o Senhor moverá!",
  autorCitacao: "Eduardo Lopes",
};

export const SEM_NOME = {
  titulo: "Cadê o crachá?",
  texto: "Sem nome ninguém entra na firma.",
  pergunta: "Qual seu nome?!",
};

export const TOQUE = {
  gire: "Gire o celular para jogar deitado. Se a tela não girar, desligue a trava de rotação.",
  ocultarBarra: "No iPhone, para jogar em tela maior: toque no menu ao lado do endereço do Safari e em “Ocultar Barra de Ferramentas” (pode estar em “Mais”). Evite tocar bem na beirada da tela: isso pode trazer a barra de volta.",
  dicas: {
    1: "Vá até o caminhão e toque em INTERAGIR no painel laranja.",
    11: "Suba a escada e segure INTERAGIR no respiro até zerar.",
    12: "Bandeja embaixo e desrosqueie o tampão (segure INTERAGIR).",
    17: "Primeiro o recalque, depois a sucção (segure INTERAGIR).",
    18: "Abra a válvula de fundo (segure INTERAGIR).",
  },
  subirCaminhao: "Subir a escada do caminhão (joystick pra cima)",
  subir: "Subir a escada (joystick pra cima)",
  descer: "Descer a escada (joystick pra baixo)",
  apertarEngate: "Apertar o engate (INTERAGIR repetido)",
  descerEscada: "Joystick pra baixo pra descer",
  subirEscada: "Joystick pra cima pra subir",
  aperteRapido: "Toque rápido: {acao}",
  tutorialAndar: "Arraste do lado esquerdo pra andar (até a borda, corre). Arraste do lado direito pra olhar.",
  tutorialInteragir: "O botão INTERAGIR faz tudo. O objeto da vez brilha roxo. Tem ação de tocar, de segurar e de tocar várias vezes.",
  escolha: "Toque na opção",
  fecharNota: "Fechar",
  botao: "INTERAGIR",
  andar: "andar",
  olhar: "olhar",
};
