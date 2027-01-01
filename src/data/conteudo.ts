import type {
  ItemDica,
  ItemGlossario,
  ItemMedida,
  MissaoCriativa,
  PlantaModelo,
} from '../types/app';

export const PLANTAS_MODELO: PlantaModelo[] = [
  {
    id: 'modelo-quarto-gamer',
    nome: 'Quarto de estudos e jogos',
    resumo: 'Um quarto compacto com mesa larga, cama e espaço livre para circular.',
    larguraM: 4,
    comprimentoM: 3.5,
    comodos: ['Cama', 'Escrivaninha', 'Guarda-roupa'],
    dificuldade: 'Fácil',
  },
  {
    id: 'modelo-casa-compacta',
    nome: 'Casa compacta de 1 quarto',
    resumo: 'Sala e cozinha juntas, quarto confortável e banheiro com boa luz.',
    larguraM: 7,
    comprimentoM: 6,
    comodos: ['Sala', 'Cozinha', 'Quarto', 'Banheiro'],
    dificuldade: 'Fácil',
  },
  {
    id: 'modelo-casa-varanda',
    nome: 'Casa térrea com varanda',
    resumo: 'Dois quartos, sala arejada e varanda coberta na frente para descansar.',
    larguraM: 10,
    comprimentoM: 8,
    comodos: ['Varanda', 'Sala', 'Cozinha', '2 Quartos', 'Banheiro'],
    dificuldade: 'Médio',
  },
  {
    id: 'modelo-lanchonete',
    nome: 'Pequena lanchonete de bairro',
    resumo: 'Balcão de atendimento, cozinha nos fundos e quatro mesas para clientes.',
    larguraM: 8,
    comprimentoM: 6.5,
    comodos: ['Salão', 'Balcão', 'Cozinha', 'Banheiro'],
    dificuldade: 'Médio',
  },
];

export const MISSOES_CRIATIVAS: MissaoCriativa[] = [
  {
    id: 'missao-tio-churrasco',
    cliente: 'Seu Marcos, o tio do churrasco',
    titulo: 'Cantinho de domingo no quintal',
    pedido:
      'Quero uma área coberta simples nos fundos para reunir a família, com espaço para mesa grande e sem atrapalhar a passagem.',
    areaSugerida: '6,0 m × 4,0 m',
    itensDesejados: ['Churrasqueira', 'Pia pequena', 'Mesa para 6 pessoas', 'Corredor livre'],
    dicaOpcional: 'Deixe pelo menos 90 cm livres atrás das cadeiras para todo mundo passar sem esbarrar.',
    larguraM: 6,
    comprimentoM: 4,
  },
  {
    id: 'missao-casa-arvore',
    cliente: 'Bia, 11 anos',
    titulo: 'Abrigo de leitura super aconchegante',
    pedido:
      'Quero um cantinho silencioso para ler gibis, desenhar e guardar livros perto de uma janela grande com luz do sol.',
    areaSugerida: '3,5 m × 3,0 m',
    itensDesejados: ['Janela larga', 'Estante baixa', 'Poltrona ou pufe', 'Mesa de desenho'],
    dicaOpcional: 'Coloque a mesa de lado para a janela, assim a mão não faz sombra no caderno.',
    larguraM: 3.5,
    comprimentoM: 3,
  },
  {
    id: 'missao-oficina',
    cliente: 'Dona Lúcia, artesã',
    titulo: 'Ateliê de costura com boa luz',
    pedido:
      'Preciso de uma sala clara para minha máquina de costura, mesa para cortar tecidos e armário alto para caixas.',
    areaSugerida: '4,5 m × 3,5 m',
    itensDesejados: ['Bancada de corte', 'Espaço da máquina', 'Prateleira', 'Porta larga'],
    dicaOpcional: 'Uma mesa no centro fica mais prática se você deixar espaço livre dos quatro lados.',
    larguraM: 4.5,
    comprimentoM: 3.5,
  },
  {
    id: 'missao-padaria',
    cliente: 'Seu João da esquina',
    titulo: 'Cafeteria minúscula e acolhedora',
    pedido:
      'Tenho um espaço pequenininho na frente da rua e quero vender café passado, bolo e pão quente com 3 mesinhas.',
    areaSugerida: '7,0 m × 4,5 m',
    itensDesejados: ['Balcão com vitrine', 'Área de café', '3 mesas', 'Entrada bem visível'],
    dicaOpcional: 'Deixe a porta alinhada com um caminho direto até o balcão para facilitar o atendimento.',
    larguraM: 7,
    comprimentoM: 4.5,
  },
];

export const GLOSSARIO_ARQUITETURA: ItemGlossario[] = [
  {
    id: 'gloss-planta-baixa',
    termo: 'Planta baixa',
    explicacao:
      'É o desenho de uma casa vista bem de cima, como se o telhado tivesse sido tirado para mostrar onde ficam paredes, portas e móveis.',
    exemplo: 'É o desenho principal que você vai montar na aba Criar.',
  },
  {
    id: 'gloss-cota',
    termo: 'Cota',
    explicacao:
      'É o número que mostra a medida real de uma parede, porta ou cômodo, normalmente em metros ou centímetros.',
    exemplo: 'Uma parede marcada com 4,00 m tem quatro metros de largura.',
  },
  {
    id: 'gloss-escala',
    termo: 'Escala',
    explicacao:
      'É a comparação entre o tamanho no desenho e o tamanho real da construção.',
    exemplo: 'Na escala 1:50, cada pedacinho do desenho representa 50 vezes mais no mundo real.',
  },
  {
    id: 'gloss-circulacao',
    termo: 'Circulação',
    explicacao:
      'É o caminho livre por onde as pessoas andam dentro do lugar sem bater em móveis ou quinas.',
    exemplo: 'Um corredor bom costuma ter pelo menos 90 cm de largura.',
  },
  {
    id: 'gloss-pe-direito',
    termo: 'Pé-direito',
    explicacao:
      'É a altura do chão até o teto de um cômodo.',
    exemplo: 'Na maioria das casas brasileiras, fica entre 2,60 m e 2,80 m.',
  },
  {
    id: 'gloss-vao',
    termo: 'Vão',
    explicacao:
      'É a abertura deixada na parede para encaixar uma porta, uma janela ou uma passagem sem folha.',
  },
];

export const MEDIDAS_UTEIS: ItemMedida[] = [
  {
    id: 'med-porta-quarto',
    nome: 'Porta de quarto ou sala',
    valor: '0,80 m',
    detalhe: 'Largura comum para passar com conforto.',
  },
  {
    id: 'med-porta-banheiro',
    nome: 'Porta de banheiro',
    valor: '0,70 m',
    detalhe: 'Usada em banheiros menores.',
  },
  {
    id: 'med-porta-entrada',
    nome: 'Porta de entrada',
    valor: '0,90 m',
    detalhe: 'Mais larga para entrar móveis e receber pessoas.',
  },
  {
    id: 'med-corredor',
    nome: 'Corredor simples',
    valor: '0,90 m',
    detalhe: 'Espaço mínimo para uma pessoa andar tranquila.',
  },
  {
    id: 'med-cama-solteiro',
    nome: 'Cama de solteiro',
    valor: '0,88 × 1,88 m',
    detalhe: 'Medida tradicional do colchão no Brasil.',
  },
  {
    id: 'med-cama-casal',
    nome: 'Cama de casal',
    valor: '1,38 × 1,88 m',
    detalhe: 'Deixe pelo menos 60 cm livres ao lado se puder.',
  },
  {
    id: 'med-pe-direito',
    nome: 'Altura do teto',
    valor: '2,70 m',
    detalhe: 'Deixa o ambiente mais fresco e iluminado.',
  },
];

export const DICAS_RAPIDAS: ItemDica[] = [
  {
    id: 'dica-nao-tem-errado',
    titulo: 'Comece rabiscando sem medo',
    texto: 'No TraçoLab não existe nota nem jeito único. Teste paredes diferentes até gostar do espaço.',
  },
  {
    id: 'dica-portas',
    titulo: 'Cuidado com a abertura da porta',
    texto: 'Pense sempre para qual lado a porta gira. Se ela bater na cama ou na pia, vale trocar de lugar.',
  },
  {
    id: 'dica-janelas',
    titulo: 'Luz natural muda tudo',
    texto: 'Sempre que puder, coloque uma janela em quartos, salas e cozinhas para o ar circular melhor.',
  },
  {
    id: 'dica-medida-real',
    titulo: 'Compare com o seu quarto',
    texto: 'Se ficar na dúvida se 3,00 m é grande ou pequeno, conte passos largos: cada passo tem quase 1 metro.',
  },
];
