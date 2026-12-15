export const SECTIONS = [
  { id: 'explore', n: '01', label: 'Explorar el producto', short: 'Explorar' },
  { id: 'func', n: '02', label: 'Funcionamiento', short: 'Funcionamiento' },
  { id: 'assembly', n: '03', label: 'Ensamble', short: 'Ensamble' },
  { id: 'usage', n: '04', label: 'Uso y mantenimiento', short: 'Uso' },
  { id: 'process', n: '05', label: 'Proceso de diseño', short: 'Proceso' },
  { id: 'prototype', n: '06', label: 'Prototipo real', short: 'Prototipo' },
];

export const INTRO = {
  title: 'La atracción del fuego',
  subtitle: 'Estufa exterior a pellets',
  cta: 'Explorar FRAGA',
  attractTitle: 'Descubrí FRAGA',
  attractSub: 'Tocá la pantalla para explorar',
  credit: ['Trabajo Final de Diseño Industrial · UADE 2026', 'Tomás Croce · Franco Depirro · Julieta Ponce · Gonzalo Santarcangelo'],
};

export const STORY = {
  eyebrow: 'Idea rectora',
  title: 'La atracción del fuego',
  text: 'Durante las noches de frío, los restaurantes pierden gran parte de sus espacios exteriores. FRAGA da protagonismo a un producto que normalmente pasa desapercibido: combina calefacción, ambientación, identidad y presencia visual, con pellets como combustible de origen renovable.',
};

export const FUNC = [
  {
    id: 'alimentacion',
    title: 'Alimentación',
    text: 'Los pellets se cargan en la tolva. Su piso inclinado a 25° y las paredes internas los conducen hacia la salida, desde donde el caño de pellets los lleva al interior del quemador.',
    legend: [['Recorrido de los pellets', '#e0b47a']],
    view: { t: [-0.04, 0.5, 0], az: 0, el: 6, d: 1.85 },
  },
  {
    id: 'regulacion',
    title: 'Regulación',
    text: 'La placa de corte se desliza sobre el piso de la tolva. Retirada, deja pasar los pellets hacia el quemador. Colocada, corta el paso: la estufa consume lo que quedó en el quemador y se apaga.',
    legend: [['Placa de corte', '#f6f3eb'], ['Pellets', '#e0b47a']],
    view: { t: [-0.13, 0.44, 0], az: 0, el: 8, d: 1.05 },
  },
  {
    id: 'combustion',
    title: 'Combustión',
    text: 'El quemador incorpora una rejilla de contención que sostiene los pellets y los separa del cenicero. Una entrada de aire inferior favorece la combustión y ayuda a mantener viva la llama.',
    legend: [['Ingreso de aire', '#8fd0ff'], ['Zona de combustión', '#ff8a3d'], ['Pellets', '#e0b47a']],
    view: { t: [0.075, 0.28, 0], az: 0, el: 6, d: 1.15 },
  },
  {
    id: 'llama',
    title: 'Llama y calor',
    text: 'La llama se desarrolla desde el quemador hacia el tubo vitrocerámico, donde se vuelve protagonista. El calor se irradia hacia el entorno mientras las varillas evitan el contacto con el tubo caliente.',
    legend: [['Desarrollo de la llama', '#ffb347'], ['Calor irradiado', '#ff7043']],
    view: { t: [0.06, 0.94, 0], az: 0, el: 4, d: 3.7 },
  },
];

export const ASSEMBLY = [
  {
    title: 'Colocación del tubo vitrocerámico',
    text: 'El tubo se introduce desde arriba y apoya sobre la tela cerámica del asiento inferior.',
    parts: ['vidrio', 'asiento'],
    view: { t: [0.098, 1.1, 0], az: 24, el: 10, d: 3.5 },
    media: 'ensamble-vidrio',
  },
  {
    title: 'Montaje de las varillas',
    text: 'Las diez varillas rodean el tubo y se enroscan en su extremo inferior, con rosca macho M6.',
    parts: ['varillas'],
    view: { t: [0.098, 1.1, 0], az: -24, el: 10, d: 3.5 },
    media: 'ensamble-varillas',
  },
  {
    title: 'Soporte superior del tubo',
    text: 'El soporte superior se coloca guiado por dos varillas opuestas y recibe el extremo superior del tubo.',
    parts: ['soporte'],
    view: { t: [0.098, 1.68, 0], az: 22, el: 18, d: 1.1 },
    media: 'ensamble-soporte',
  },
  {
    title: 'Ajuste de los tornillos prisioneros',
    text: 'Dos tornillos prisioneros aprietan el aro externo contra las varillas y evitan que el soporte se deslice.',
    parts: ['prisioneros'],
    view: { t: [0.098, 1.75, 0.03], az: 8, el: 14, d: 0.55 },
    media: 'ensamble-soporte',
  },
  {
    title: 'Colocación del sombrero',
    text: 'El sombrero baja sobre las varillas: cinco encastran en sus alojamientos y cinco, con rosca hembra superior, quedan listas para el atornillado.',
    parts: ['techo'],
    view: { t: [0.098, 1.74, 0], az: -30, el: 22, d: 1.1 },
    media: 'techo',
  },
  {
    title: 'Fijación con tornillos superiores',
    text: 'Cinco tornillos de cabeza fresada M6 fijan el sombrero a las varillas y quedan al ras de su superficie.',
    parts: ['tornillos'],
    view: { t: [0.098, 1.79, 0], az: -20, el: 52, d: 0.7 },
    media: 'techo',
  },
];

export const USAGE = [
  { id: 'carga', title: 'Carga de pellets', text: 'Se abre la tapa y se cargan los pellets en la tolva, que puede almacenar hasta 10 kg.', media: 'carga' },
  { id: 'regulacion', title: 'Regulación de la alimentación', text: 'Retirar la manija de la placa de corte permite el paso de los pellets; se guarda hasta el apagado.', media: 'regulador' },
  { id: 'encendido', title: 'Funcionamiento y encendido', text: 'Colocar el cenicero con el activador de fuego que se utilice. 1. Insertar en su alojamiento. 2. Elevar hasta el punto de encastre. 3. Girar y trabar, de izquierda a derecha.', media: 'encendido' },
  { id: 'traslado', title: 'Traslado', text: 'Empujar desde la manija agarrando el sector cromado. Las ruedas pequeñas tienen 120° de giro. Ante escalones, apoyar el pie sobre la zona cromada para inclinar y levantar la estufa.', media: 'traslado' },
  { id: 'posicion', title: 'Posicionamiento', text: 'Las ruedas de mayor diámetro aportan estabilidad y cuentan con freno para fijar la estufa en su lugar dentro del restaurante.', media: 'ruedas' },
  { id: 'cenicero', title: 'Extracción del cenicero', text: 'Girar el cenicero para liberar el encastre bayoneta, bajarlo y retirarlo por la abertura posterior.', media: 'cenicero' },
  { id: 'limpieza', title: 'Limpieza', text: 'Con la estufa apagada y completamente fría, retirar el cenicero, vaciar las cenizas y limpiar la rejilla del quemador.', media: 'limpieza' },
  { id: 'desmontaje', title: 'Desmontaje de componentes', text: 'Para el mantenimiento del tubo vitrocerámico, se retiran los tornillos superiores, el sombrero, el soporte y las varillas, en orden inverso al ensamble.', media: 'desmontaje' },
];

export const USAGE_NOTE = 'Las tareas de limpieza y mantenimiento se realizan con la estufa apagada y completamente fría.';

export const PROCESS = [
  { n: '01', title: 'Mesa con calefacción integrada', text: 'La primera propuesta del grupo integraba la calefacción en la mesa. Al avanzar entendimos que mesa y sistema de calefacción eran dos desarrollos diferentes.', image: 'proceso-01' },
  { n: '02', title: 'Primera estufa facetada', text: 'Primera aproximación a una estufa exterior, con geometrías angulares y diagonales.', image: 'proceso-02' },
  { n: '03', title: 'Estructura abierta de varillas', text: 'Reconfiguración formal: el fuego gana visibilidad con una estructura más abierta de varillas.', image: 'proceso-03' },
  { n: '04', title: 'Tolva y simplificación', text: 'Se integra la tolva al volumen y se simplifica la morfología del conjunto.', image: 'proceso-04' },
  { n: '05', title: 'FRAGA', text: 'Producto final: calefacción, ambientación, identidad y presencia visual alrededor del fuego.', image: 'proceso-05' },
];

export const PROTOTYPE = {
  categories: [
    { id: 'all', label: 'Todo' },
    { id: 'fabricacion', label: 'Fabricación' },
    { id: 'montaje', label: 'Montaje' },
    { id: 'funcionamiento', label: 'Funcionamiento' },
  ],
};

export const CREDITS = {
  product: 'Diseño de producto: Tomás Croce, Franco Depirro, Julieta Ponce y Gonzalo Santarcangelo · Trabajo Final de Diseño Industrial, UADE 2026',
  dev: 'Experiencia web desarrollada por Lucio Tedeschi',
  role: 'Desarrollador web',
  note: 'Desarrollo web únicamente. El diseño de FRAGA pertenece a sus autores.',
  linkedin: 'https://www.linkedin.com/in/luciotedeschi',
  instagram: '',
};

export const DEMO_CAPTIONS = {
  intro: ['Idea rectora', 'La atracción del fuego', 'FRAGA es una estufa exterior a pellets para restaurantes y espacios gastronómicos. Combina calefacción, ambientación, identidad y presencia visual alrededor del fuego.'],
  explode: ['Vista explotada', 'Despiece', 'Los componentes se separan siguiendo la lógica constructiva del producto: la columna de fuego hacia arriba, la tolva hacia atrás y el sistema de movilidad hacia abajo.'],
  assembly: ['Ensamble', 'Paso a paso', 'Secuencia de montaje de la columna: tubo vitrocerámico, varillas, soporte superior, prisioneros, sombrero y tornillos.'],
};
