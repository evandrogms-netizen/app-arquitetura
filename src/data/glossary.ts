export type GlossaryGlyph =
  | 'plan'
  | 'dimension'
  | 'scale'
  | 'height'
  | 'cobogo'
  | 'wind'
  | 'brise'
  | 'column'
  | 'beam'
  | 'slab'
  | 'pilotis'
  | 'section'
  | 'facade'
  | 'hatch'
  | 'zones'
  | 'flow'
  | 'brick'
  | 'span'
  | 'parapet'
  | 'mezzanine'
  | 'sun'
  | 'suite'
  | 'island'
  | 'balcony'
  | 'area'
  | 'setback';

export interface GlossaryEntry {
  id: string;
  termo: string;
  explicacao: string;
  exemplo: string;
  glyph: GlossaryGlyph;
}

export interface GoldenMeasure {
  id: string;
  categoria: string;
  nome: string;
  valor: string;
  detalhe: string;
}

export interface MicroTipGroup {
  id: string;
  titulo: string;
  cor: 'primaria' | 'musgo' | 'terracota';
  cards: Array<{
    titulo: string;
    texto: string;
  }>;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'planta-baixa',
    termo: 'Planta baixa',
    explicacao: 'É o desenho de uma casa vista bem de cima, como se o telhado tivesse sido tirado para mostrar paredes, portas e móveis.',
    exemplo: 'É exatamente o desenho que você monta na aba Criar.',
    glyph: 'plan',
  },
  {
    id: 'cota',
    termo: 'Cota',
    explicacao: 'É o número que mostra a medida real de uma parede, porta ou janela, sempre em metros ou centímetros.',
    exemplo: 'Uma parede com a etiqueta 4,00 m tem quatro metros de ponta a ponta.',
    glyph: 'dimension',
  },
  {
    id: 'escala',
    termo: 'Escala',
    explicacao: 'É a comparação entre o tamanho no desenho e o tamanho verdadeiro lá no terreno.',
    exemplo: 'Na escala 1:50, cada pedacinho na folha vale 50 vezes mais na vida real.',
    glyph: 'scale',
  },
  {
    id: 'pe-direito',
    termo: 'Pé-direito',
    explicacao: 'É a altura que vai do chão até o teto de um cômodo.',
    exemplo: 'Em casas brasileiras, normalmente fica entre 2,60 m e 2,80 m.',
    glyph: 'height',
  },
  {
    id: 'cobogo',
    termo: 'Cobogó',
    explicacao: 'São blocos vazados de cimento ou cerâmica que formam uma parede com furinhos, deixando o vento e a luz passarem.',
    exemplo: 'Muito usado em fachadas e varandas no Brasil para refrescar a casa.',
    glyph: 'cobogo',
  },
  {
    id: 'ventilacao-cruzada',
    termo: 'Ventilação cruzada',
    explicacao: 'Acontece quando o ar entra por uma janela de um lado e sai por outra abertura do lado oposto, refrescando o ambiente.',
    exemplo: 'Ajuda a casa a ficar fresquinha mesmo em dias bem quentes.',
    glyph: 'wind',
  },
  {
    id: 'brise',
    termo: 'Brise',
    explicacao: 'São lâminas de madeira, metal ou concreto na frente de janelas que barram o sol forte sem tapar a vista nem o vento.',
    exemplo: 'Funciona como um boné gigante para proteger a parede da casa.',
    glyph: 'brise',
  },
  {
    id: 'pilar',
    termo: 'Pilar',
    explicacao: 'É a coluna vertical que segura o peso das vigas, lajes e telhado e leva tudo até o chão.',
    exemplo: 'Como se fosse a perna de uma mesa gigante que sustenta a casa.',
    glyph: 'column',
  },
  {
    id: 'viga',
    termo: 'Viga',
    explicacao: 'É a barra deitada (horizontal) que liga um pilar ao outro e segura o peso da laje ou das paredes de cima.',
    exemplo: 'Geralmente fica escondida bem em cima das portas e janelas.',
    glyph: 'beam',
  },
  {
    id: 'laje',
    termo: 'Laje',
    explicacao: 'É a placa plana e firme que forma o teto de um andar e o chão do andar de cima.',
    exemplo: 'Permite construir casas com dois ou mais andares.',
    glyph: 'slab',
  },
  {
    id: 'pilotis',
    termo: 'Pilotis',
    explicacao: 'É um conjunto de pilares que levanta a construção do chão, deixando o espaço de baixo aberto para passar ou estacionar.',
    exemplo: 'Famoso nos prédios de Brasília e em casas suspensas.',
    glyph: 'pilotis',
  },
  {
    id: 'corte',
    termo: 'Corte',
    explicacao: 'É um desenho que mostra a casa fatiada de lado, como um bolo, para enxergar alturas, escadas e o teto.',
    exemplo: 'Ótimo para entender se o pé-direito está confortável.',
    glyph: 'section',
  },
  {
    id: 'fachada',
    termo: 'Fachada',
    explicacao: 'É a frente (ou qualquer lado externo) da casa vista por quem está olhando da rua.',
    exemplo: 'Mostra o estilo, as cores, o portão e as janelas externas.',
    glyph: 'facade',
  },
  {
    id: 'hachura',
    termo: 'Hachura',
    explicacao: 'São risquinhos ou padrões repetidos usados no desenho para mostrar que material existe ali, como madeira, pedra ou grama.',
    exemplo: 'Facilita saber onde tem piso molhado ou área verde só de bater o olho.',
    glyph: 'hatch',
  },
  {
    id: 'setorizacao',
    termo: 'Setorização',
    explicacao: 'É organizar a casa em grupos: área social (sala), área íntima (quartos) e área de serviço (cozinha e lavanderia).',
    exemplo: 'Assim os quartos ficam mais silenciosos longe da entrada.',
    glyph: 'zones',
  },
  {
    id: 'circulacao',
    termo: 'Circulação',
    explicacao: 'É o caminho livre por onde as pessoas andam entre os cômodos sem esbarrar em móveis ou quinas.',
    exemplo: 'Corredores bons têm pelo menos 90 cm de largura.',
    glyph: 'flow',
  },
  {
    id: 'alvenaria',
    termo: 'Alvenaria',
    explicacao: 'É o jeito tradicional de levantar paredes usando tijolos ou blocos unidos com cimento.',
    exemplo: 'É o sistema mais comum nas casas brasileiras.',
    glyph: 'brick',
  },
  {
    id: 'vao-livre',
    termo: 'Vão livre',
    explicacao: 'É a distância aberta entre dois apoios (pilares ou paredes) sem nenhuma coluna no meio atrapalhando.',
    exemplo: 'Salas grandes e garagens precisam de um bom vão livre.',
    glyph: 'span',
  },
  {
    id: 'platibanda',
    termo: 'Platibanda',
    explicacao: 'É uma muretinha pequena no alto da casa que esconde as telhas, dando aquele visual reto e moderno.',
    exemplo: 'Muito usada em casas de linhas retas e caixas d’água escondidas.',
    glyph: 'parapet',
  },
  {
    id: 'mezanino',
    termo: 'Mezanino',
    explicacao: 'É um mini-andar que fica no meio do caminho entre o chão e o teto em lugares bem altos.',
    exemplo: 'Muito legal para criar um cantinho de leitura ou escritório.',
    glyph: 'mezzanine',
  },
  {
    id: 'insolacao',
    termo: 'Insolação',
    explicacao: 'É a quantidade de sol que bate nas paredes e janelas durante o dia inteiro.',
    exemplo: 'O sol da manhã costuma ser ótimo para quartos e cozinhas.',
    glyph: 'sun',
  },
  {
    id: 'suite',
    termo: 'Suíte',
    explicacao: 'É um quarto que tem um banheiro só dele, ligado diretamente por uma porta interna.',
    exemplo: 'Traz mais privacidade em casas com mais de um morador.',
    glyph: 'suite',
  },
  {
    id: 'ilha',
    termo: 'Ilha de cozinha',
    explicacao: 'É uma bancada solta bem no meio da cozinha, sem encostar em nenhuma parede.',
    exemplo: 'Serve para preparar comida, apoiar pratos e conversar junto.',
    glyph: 'island',
  },
  {
    id: 'varanda-gourmet',
    termo: 'Varanda gourmet',
    explicacao: 'É uma área coberta na varanda equipada com churrasqueira, pia e mesa para reunir a família.',
    exemplo: 'Costuma ficar bem perto da sala ou da piscina.',
    glyph: 'balcony',
  },
  {
    id: 'area-util',
    termo: 'Área útil',
    explicacao: 'É o espaço de piso que você realmente consegue usar dentro dos cômodos, sem contar a grossura das paredes.',
    exemplo: 'Um quarto de 4,00 × 3,00 m tem 12,00 m² de área útil.',
    glyph: 'area',
  },
  {
    id: 'recuo',
    termo: 'Recuo',
    explicacao: 'É a faixa vazia deixada entre a casa e o muro do terreno (na frente, atrás ou nos lados).',
    exemplo: 'Permite abrir janelas com privacidade e fazer jardim.',
    glyph: 'setback',
  },
];

export const GOLDEN_MEASURES: GoldenMeasure[] = [
  { id: 'm1', categoria: 'Portas', nome: 'Porta de banheiro', valor: '0,70 m', detalhe: 'Largura padrão para espaços menores.' },
  { id: 'm2', categoria: 'Portas', nome: 'Porta de quarto ou sala', valor: '0,80 m', detalhe: 'Passa cama desmontada e pessoas com conforto.' },
  { id: 'm3', categoria: 'Portas', nome: 'Porta de entrada', valor: '0,90 m', detalhe: 'Mais larga para receber visitas e móveis.' },
  { id: 'm4', categoria: 'Passagens', nome: 'Corredor simples', valor: '0,90 m', detalhe: 'Mínimo bom para andar tranquilo.' },
  { id: 'm5', categoria: 'Passagens', nome: 'Espaço ao lado da cama', valor: '0,60 m', detalhe: 'Para conseguir arrumar o lençol e circular.' },
  { id: 'm6', categoria: 'Camas', nome: 'Cama de solteiro', valor: '1,90 × 0,90 m', detalhe: 'Ótima para quartos compactos.' },
  { id: 'm7', categoria: 'Camas', nome: 'Cama de casal', valor: '2,00 × 1,60 m', detalhe: 'Modelo confortável de casal/rainha.' },
  { id: 'm8', categoria: 'Móveis', nome: 'Escrivaninha / mesa', valor: '1,40 × 0,65 m', detalhe: 'Cabe monitor, caderno e apoio para os braços.' },
  { id: 'm9', categoria: 'Móveis', nome: 'Sofá de 3 lugares', valor: '2,10 × 0,90 m', detalhe: 'Deixe 45 cm até a mesa de centro.' },
  { id: 'm10', categoria: 'Cozinha', nome: 'Bancada / pia', valor: '0,60 m fundo', detalhe: 'Altura confortável entre 85 e 90 cm.' },
  { id: 'm11', categoria: 'Externa', nome: 'Vaga de garagem', valor: '5,00 × 2,50 m', detalhe: 'Cabe um carro e abre a porta sem bater.' },
  { id: 'm12', categoria: 'Alturas', nome: 'Pé-direito (teto)', valor: '2,70 m', detalhe: 'Deixa a casa mais arejada e iluminada.' },
];

export const MICRO_TIPS: MicroTipGroup[] = [
  {
    id: 'tip-escala',
    titulo: 'Escala sem mistério',
    cor: 'primaria',
    cards: [
      {
        titulo: '1 passo grande ≈ 1 metro',
        texto: 'Ficou na dúvida se um quarto de 3 m é grande? Conte 3 passos largos no chão da sua casa.',
      },
      {
        titulo: 'Comece pelo móvel maior',
        texto: 'Em quartos pequenos, posicione primeiro a cama e o guarda-roupa. Depois encaixe o resto.',
      },
    ],
  },
  {
    id: 'tip-sol-vento',
    titulo: 'Ventilação e sol',
    cor: 'musgo',
    cards: [
      {
        titulo: 'Duas aberturas fazem milagre',
        texto: 'Se o ar entra por um lado e sai pelo outro, o quarto fica muito mais fresco no calor.',
      },
      {
        titulo: 'Janela ao lado da mesa',
        texto: 'A luz natural vindo de lado evita que sua própria mão faça sombra no caderno ou no teclado.',
      },
    ],
  },
  {
    id: 'tip-circulacao',
    titulo: 'Circulação livre',
    cor: 'terracota',
    cards: [
      {
        titulo: 'Olhe o arco da porta',
        texto: 'Sempre imagine a porta abrindo inteira. Se ela bater na cama ou na pia, toque em "Inverter".',
      },
      {
        titulo: 'Caminho reto ajuda muito',
        texto: 'Deixe um caminho simples da porta até a janela ou o sofá, sem precisar fazer zigue-zague.',
      },
    ],
  },
  {
    id: 'tip-setorizacao',
    titulo: 'Setorização inteligente',
    cor: 'primaria',
    cards: [
      {
        titulo: 'Junte áreas de água',
        texto: 'Colocar cozinha e banheiro perto um do outro economiza canos e facilita na obra real.',
      },
      {
        titulo: 'Silêncio para dormir',
        texto: 'Se der, deixe os quartos mais afastados da rua, da sala de TV e da churrasqueira.',
      },
    ],
  },
];

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
