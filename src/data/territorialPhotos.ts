import type { Circuito, DepartamentoJujuy } from '../types';

export interface TerritorialPhoto {
  id: string;
  src: string;
  alt: string;
  titulo: string;
  ubicacion: string;
  fechaEtiqueta: string;
}

const PHOTO_CAPITAL_CENTRO: TerritorialPhoto = {
  id: 'photo-capital-centro',
  src: '/src/assets/images/jujuy_capital_centro_1795881450727.jpg',
  alt: 'Voluntarios conversando con vecinos en Plaza Belgrano y casco céntrico de San Salvador de Jujuy',
  titulo: 'Diálogo vecinal en Plaza Belgrano y casco céntrico',
  ubicacion: 'San Salvador de Jujuy · Valles',
  fechaEtiqueta: 'Recorrida matinal',
};

const PHOTO_BARRIOS_VALLES: TerritorialPhoto = {
  id: 'photo-barrios-valles',
  src: '/src/assets/images/jujuy_barrios_territorio_1795881452246.jpg',
  alt: 'Equipo territorial caminando por calles barriales junto a vecinos y comercios de Alto Comedero y Valles',
  titulo: 'Relevamiento casa por casa y comercios de cercanía',
  ubicacion: 'Barrios de Capital y Valles',
  fechaEtiqueta: 'Trabajo territorial',
};

const PHOTO_QUEBRADA: TerritorialPhoto = {
  id: 'photo-quebrada',
  src: '/src/assets/images/jujuy_quebrada_campo_1795881452357.jpg',
  alt: 'Reunión comunitaria al aire libre en plaza de la Quebrada de Humahuaca con cerros multicolores detrás',
  titulo: 'Asamblea comunitaria con referentes de la Quebrada',
  ubicacion: 'Quebrada de Humahuaca',
  fechaEtiqueta: 'Encuentro zonal',
};

const PHOTO_RAMAL: TerritorialPhoto = {
  id: 'photo-ramal',
  src: '/src/assets/images/jujuy_ramal_recorrida_1795881452840.jpg',
  alt: 'Organizadores dialogando con familias frente a establecimiento escolar en el Ramal jujeño',
  titulo: 'Relevamiento de escuelas y familias en el Ramal',
  ubicacion: 'Región Ramal · Jujuy',
  fechaEtiqueta: 'Fiscalización y campo',
};

const PHOTO_PUNA: TerritorialPhoto = {
  id: 'photo-puna',
  src: '/src/assets/images/jujuy_puna_altura_1795881453339.jpg',
  alt: 'Referentes y vecinos dialogando en plaza andina frente a salón comunitario de la Puna jujeña',
  titulo: 'Coordinación territorial en altura y comisiones locales',
  ubicacion: 'Puna Jujeña',
  fechaEtiqueta: 'Cobertura regional',
};

const QUEBRADA_DEPTS: DepartamentoJujuy[] = ['Tumbaya', 'Tilcara', 'Humahuaca'];
const RAMAL_DEPTS: DepartamentoJujuy[] = [
  'San Pedro',
  'Santa Bárbara',
  'Ledesma',
  'Valle Grande',
];
const PUNA_DEPTS: DepartamentoJujuy[] = [
  'Cochinoca',
  'Yavi',
  'Rinconada',
  'Santa Catalina',
  'Susques',
];

export function getTerritorialPhotosForCircuito(
  circuito: Circuito
): TerritorialPhoto[] {
  const dept = circuito.departamento ?? 'Dr. Manuel Belgrano';

  if (QUEBRADA_DEPTS.includes(dept)) {
    return [
      { ...PHOTO_QUEBRADA, ubicacion: `${circuito.localidad} · Dpto. ${dept}` },
      { ...PHOTO_PUNA, ubicacion: `Corredor Quebrada · ${circuito.seccion}` },
    ];
  }

  if (RAMAL_DEPTS.includes(dept)) {
    return [
      { ...PHOTO_RAMAL, ubicacion: `${circuito.localidad} · Dpto. ${dept}` },
      { ...PHOTO_BARRIOS_VALLES, ubicacion: `Barrios de ${circuito.localidad}` },
    ];
  }

  if (PUNA_DEPTS.includes(dept)) {
    return [
      { ...PHOTO_PUNA, ubicacion: `${circuito.localidad} · Dpto. ${dept}` },
      { ...PHOTO_QUEBRADA, ubicacion: `Referentes locales · ${circuito.seccion}` },
    ];
  }

  // Dr. Manuel Belgrano, Palpalá, El Carmen, San Antonio
  const esCentroCapital =
    dept === 'Dr. Manuel Belgrano' && [1, 2, 4, 5, 13, 14, 15].includes(circuito.numero);

  if (esCentroCapital) {
    return [
      { ...PHOTO_CAPITAL_CENTRO, ubicacion: `${circuito.nombre}` },
      { ...PHOTO_BARRIOS_VALLES, ubicacion: `${circuito.seccion}` },
    ];
  }

  return [
    { ...PHOTO_BARRIOS_VALLES, ubicacion: `${circuito.localidad} · ${circuito.nombre}` },
    { ...PHOTO_CAPITAL_CENTRO, ubicacion: `Dpto. ${dept} · ${circuito.seccion}` },
  ];
}

export const TERRITORIAL_GALLERY: TerritorialPhoto[] = [
  PHOTO_CAPITAL_CENTRO,
  PHOTO_BARRIOS_VALLES,
  PHOTO_RAMAL,
  PHOTO_QUEBRADA,
  PHOTO_PUNA,
];
