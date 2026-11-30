/**
 * Colours of real products, to choose by name. The screen colours are close approximations:
 * always check a real sample before ordering.
 */
export type CatalogKind = 'front' | 'counter' | 'wall' | 'handle';
export type StonePattern = 'solid' | 'speckle' | 'veined' | 'bold' | 'concrete' | 'wood';

export interface CatalogItem {
  id: string;
  kind: CatalogKind;
  brand: string;
  code?: string;
  name: string;
  /** Hebrew description */
  he?: string;
  hex: string;
  /** stones: vein / speckle colour and pattern */
  vein?: string;
  pattern?: StonePattern;
  finish?: 'matte' | 'gloss';
}

const front = (brand: string, name: string, hex: string, he?: string, code?: string, finish?: 'matte' | 'gloss'): CatalogItem =>
  ({ id: `f-${brand}-${code ?? name}`.replace(/\s+/g, '_'), kind: 'front', brand, code, name, hex, he, finish });
const stone = (brand: string, name: string, hex: string, vein: string, pattern: StonePattern, he?: string, code?: string): CatalogItem =>
  ({ id: `c-${brand}-${code ?? name}`.replace(/\s+/g, '_'), kind: 'counter', brand, code, name, hex, vein, pattern, he });
const paint = (name: string, hex: string): CatalogItem => ({ id: `w-${name}`.replace(/\s+/g, '_'), kind: 'wall', brand: 'צבע קיר', name, hex });
const metal = (name: string, hex: string): CatalogItem => ({ id: `h-${name}`.replace(/\s+/g, '_'), kind: 'handle', brand: 'ידיות', name, hex });

export const CATALOG_ITEMS: CatalogItem[] = [
  // ---------------------------------------------------------------- fronts: FENIX NTM (super-matte)
  front('Fenix', 'Bianco Kos', '#EDEBE6', 'לבן חם', undefined, 'matte'),
  front('Fenix', 'Bianco Alaska', '#F4F4F1', 'לבן קר', undefined, 'matte'),
  front('Fenix', 'Grigio Efeso', '#B9B6AF', 'אפור בהיר', undefined, 'matte'),
  front('Fenix', 'Grigio Londra', '#8D8C88', 'אפור לונדון', undefined, 'matte'),
  front('Fenix', 'Grigio Bromo', '#5F5F5C', 'אפור כהה', undefined, 'matte'),
  front('Fenix', 'Nero Ingo', '#2A2A2B', 'שחור', undefined, 'matte'),
  front('Fenix', 'Beige Arizona', '#C9BBA5', 'בז׳', undefined, 'matte'),
  front('Fenix', 'Castoro Ottawa', '#6E655C', 'חום־אפור', undefined, 'matte'),
  front('Fenix', 'Cacao Orinoco', '#4F3F35', 'קקאו', undefined, 'matte'),
  front('Fenix', 'Verde Comodoro', '#4D5A4B', 'ירוק זית כהה', undefined, 'matte'),
  front('Fenix', 'Blu Fes', '#2F3E54', 'כחול', undefined, 'matte'),
  front('Fenix', 'Rosso Jaipur', '#8C3B2F', 'אדום חמרה', undefined, 'matte'),
  // ---------------------------------------------------------------- fronts: EGGER
  front('Egger', 'Premium White', '#F3F2EE', 'לבן', 'W1000'),
  front('Egger', 'Platinum White', '#EEEDE8', 'לבן פלטינה', 'W980'),
  front('Egger', 'Light Grey', '#C9CACA', 'אפור בהיר', 'U708'),
  front('Egger', 'Pearl Grey', '#A6A7A5', 'אפור פנינה', 'U763'),
  front('Egger', 'Cashmere Grey', '#B6AEA2', 'קשמיר', 'U702'),
  front('Egger', 'Dust Grey', '#8E8E8A', 'אפור אבק', 'U732'),
  front('Egger', 'Stone Grey', '#7B7D7D', 'אפור אבן', 'U727'),
  front('Egger', 'Onyx Grey', '#3F4243', 'אפור אוניקס', 'U960'),
  front('Egger', 'Black', '#1E1E1F', 'שחור', 'U999'),
  front('Egger', 'Fjord Green', '#5B6D66', 'ירוק פיורד', 'U636'),
  front('Egger', 'Indigo Blue', '#2E3A4F', 'כחול אינדיגו', 'U599'),
  front('Egger', 'Natural Halifax Oak', '#9C7650', 'אלון הליפקס', 'H1180'),
  front('Egger', 'Natural Hamilton Oak', '#B28B61', 'אלון המילטון', 'H3303'),
  front('Egger', 'Natural Bardolino Oak', '#A98258', 'אלון ברדולינו', 'H1145'),
  front('Egger', 'Sand Gladstone Oak', '#B9A07F', 'אלון גלדסטון חולי', 'H3309'),
  front('Egger', 'Natural Carini Walnut', '#6A4A35', 'אגוז קריני', 'H3710'),
  // ---------------------------------------------------------------- fronts: lacquer by RAL code
  front('RAL', 'Pure White', '#F1ECE1', 'לבן טהור', '9010'),
  front('RAL', 'Traffic White', '#F1F0EA', 'לבן קר', '9016'),
  front('RAL', 'Cream', '#E9E0D2', 'קרם', '9001'),
  front('RAL', 'Oyster White', '#E3D9C6', 'לבן צדפה', '1013'),
  front('RAL', 'Grey Beige', '#A08F7D', 'בז׳ אפרפר', '1019'),
  front('RAL', 'Light Grey', '#CBD0CC', 'אפור בהיר', '7035'),
  front('RAL', 'Silk Grey', '#B7B3A8', 'אפור משי', '7044'),
  front('RAL', 'Anthracite Grey', '#383E42', 'אנתרציט', '7016'),
  front('RAL', 'Black Grey', '#2E3234', 'שחור־אפור', '7021'),
  front('RAL', 'Jet Black', '#0E0E10', 'שחור', '9005'),
  front('RAL', 'Steel Blue', '#1A2B3C', 'כחול פלדה', '5011'),
  front('RAL', 'Pigeon Blue', '#637D96', 'כחול יונה', '5014'),
  front('RAL', 'Pale Green', '#89AC76', 'ירוק חיוור', '6021'),
  front('RAL', 'Reseda Green', '#587F40', 'ירוק רסדה', '6011'),
  front('RAL', 'Olive Green', '#50533C', 'ירוק זית', '6003'),
  front('RAL', 'Oxide Red', '#6D342D', 'אדום חמרה', '3009'),
  front('RAL', 'Chocolate Brown', '#45302B', 'חום שוקולד', '8017'),
  // ---------------------------------------------------------------- fronts: wood veneers
  front('עץ', 'Natural oak', '#B08A5E', 'אלון טבעי'),
  front('עץ', 'Smoked oak', '#6F5641', 'אלון מעושן'),
  front('עץ', 'American walnut', '#6B4A33', 'אגוז אמריקאי'),
  front('עץ', 'Ash', '#CDB897', 'מילה (אש)'),

  // ---------------------------------------------------------------- countertops: Caesarstone (quartz)
  stone('Caesarstone', 'Pure White', '#F4F3EF', '#E6E4DE', 'solid', 'לבן חלק', '1141'),
  stone('Caesarstone', 'Alpine Mist', '#F1F0EC', '#CFCCC6', 'veined', 'לבן עם עורקים עדינים', '5110'),
  stone('Caesarstone', 'White Attica', '#F3F2EE', '#9C9A96', 'veined', 'לבן עם עורקים אפורים', '5143'),
  stone('Caesarstone', 'Calacatta Nuvo', '#F2F0EB', '#A39E95', 'bold', 'קלקטה, עורקים בולטים', '5131'),
  stone('Caesarstone', 'London Grey', '#D6D5D2', '#B3B1AD', 'veined', 'אפור בהיר מעונן', '5000'),
  stone('Caesarstone', 'Piatra Grey', '#6E6E6C', '#A7A6A2', 'veined', 'אפור כהה עם עורקים', '5003'),
  stone('Caesarstone', 'Noble Grey', '#7D7C79', '#5F5E5B', 'speckle', 'אפור מנוקד', '5211'),
  stone('Caesarstone', 'Georgian Bluffs', '#E9E6E0', '#7F7D79', 'bold', 'לבן עם עורקים כהים', '6134'),
  stone('Caesarstone', 'Fresh Concrete', '#CFCDC9', '#B7B4AF', 'concrete', 'בטון בהיר', '4001'),
  stone('Caesarstone', 'Raw Concrete', '#A9A7A2', '#8F8D88', 'concrete', 'בטון', '4004'),
  stone('Caesarstone', 'Rugged Concrete', '#8C8A86', '#6E6C68', 'concrete', 'בטון כהה', '4033'),
  stone('Caesarstone', 'Jet Black', '#161617', '#2C2C2E', 'speckle', 'שחור', '3100'),
  stone('Caesarstone', 'Black Tempal', '#1B1B1C', '#D8D6D0', 'bold', 'שחור עם עורקים לבנים', '5810'),
  // ---------------------------------------------------------------- countertops: Dekton (sintered stone)
  stone('Dekton', 'Zenith', '#F5F5F2', '#ECEBE7', 'solid', 'לבן חלק'),
  stone('Dekton', 'Aura', '#F2F0EB', '#A9A49B', 'veined', 'לבן עם עורקים'),
  stone('Dekton', 'Opera', '#F0EDE7', '#B4ABA0', 'bold', 'לבן עם עורקים חמים'),
  stone('Dekton', 'Entzo', '#F3F0E9', '#C7A774', 'bold', 'לבן עם עורקים זהובים'),
  stone('Dekton', 'Halo', '#EEEBE5', '#A5A098', 'veined', 'לבן מעונן'),
  stone('Dekton', 'Danae', '#D8D0C4', '#BDB3A5', 'concrete', 'בטון בז׳'),
  stone('Dekton', 'Sirius', '#1A1A1B', '#2E2E30', 'speckle', 'שחור'),
  stone('Dekton', 'Kelya', '#2A2826', '#3A3734', 'concrete', 'שחור מט'),
  stone('Dekton', 'Laurent', '#2E2622', '#B08A5A', 'bold', 'חום־שחור עם עורקים זהובים'),
  // ---------------------------------------------------------------- countertops: natural stone and wood
  stone('אבן טבעית', 'Carrara', '#EDEDEA', '#A9ABAD', 'veined', 'שיש קררה'),
  stone('אבן טבעית', 'Calacatta', '#F3F0EA', '#9E968B', 'bold', 'שיש קלקטה'),
  stone('אבן טבעית', 'Nero Marquina', '#1C1C1D', '#E6E4DF', 'bold', 'שיש שחור עם עורקים לבנים'),
  stone('אבן טבעית', 'Absolute Black', '#151516', '#262628', 'speckle', 'גרניט שחור'),
  stone('אבן טבעית', 'Travertine', '#D9C9AE', '#C2AE8E', 'veined', 'טרוורטין'),
  stone('עץ', 'Oak worktop', '#B98A5A', '#8B5E34', 'wood', 'משטח עץ אלון'),
  stone('עץ', 'Walnut worktop', '#6E4A30', '#4A2F1C', 'wood', 'משטח עץ אגוז'),

  // ---------------------------------------------------------------- wall paint
  paint('לבן חם', '#ECE9E4'), paint('לבן נקי', '#F6F6F4'), paint('לבן שמנת', '#EFE8DA'), paint('אבן', '#D9D3C9'),
  paint('גריג׳', '#C9C2B6'), paint('אפור עשן', '#B9BDBE'), paint('אפור כהה', '#6F7477'), paint('חול', '#E3D5BF'),
  paint('טרקוטה', '#C88B6E'), paint('ורוד עתיק', '#D8B5A8'), paint('ירוק מרווה', '#B5BFAE'), paint('ירוק זית', '#7D8063'),
  paint('תכלת אפרפר', '#B7C4CC'), paint('כחול עמוק', '#3C4B5E'), paint('חרדל', '#C9A24E'), paint('שחור רך', '#2E2F31'),

  // ---------------------------------------------------------------- handles
  metal('נירוסטה', '#C9CACC'), metal('שחור מט', '#1E1F21'), metal('זהב מוברש', '#C7A465'), metal('שמפניה', '#D6C3A0'),
  metal('נחושת', '#B87350'), metal('ברונזה', '#7A5C45'), metal('גאנמטל', '#5A5D61'), metal('לבן', '#EFEFEC'),
];

export const BRANDS: Record<CatalogKind, string[]> = {
  front: ['Fenix', 'Egger', 'RAL', 'עץ'],
  counter: ['Caesarstone', 'Dekton', 'אבן טבעית', 'עץ'],
  wall: [],
  handle: [],
};

export const itemLabel = (i: CatalogItem) => [i.brand !== 'צבע קיר' && i.brand !== 'ידיות' ? i.brand : '', i.code, i.name].filter(Boolean).join(' ');
export const findItem = (id: string | undefined) => (id ? CATALOG_ITEMS.find((i) => i.id === id) : undefined);
