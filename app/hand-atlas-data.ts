export const atlasLayers = [
  'Ossos',
  'Ligamentos',
  'Músculos e tendões',
  'Nervos e vasos',
];
const bones: Record<string, string> = {
  scaphoid: 'Escafoide',
  lunate: 'Semilunar',
  triquetrum: 'Piramidal',
  pisiform: 'Pisiforme',
  trapezium: 'Trapézio',
  trapezoid: 'Trapezoide',
  capitate: 'Capitato',
  hamate: 'Hamato',
};
const details: [number, string, string][] = [
  [
    1,
    'articular_capsules_of_metacarpophalangeal_joints',
    'Cápsulas metacarpofalângicas',
  ],
  [
    1,
    'dorsal_carpometacarpal_ligaments',
    'Ligamentos carpometacárpicos dorsais',
  ],
  [
    1,
    'palmar_carpometacarpal_ligaments',
    'Ligamentos carpometacárpicos palmares',
  ],
  [
    1,
    'collateral_interphalangeal_ligaments_of_hand',
    'Ligamentos colaterais interfalângicos',
  ],
  [
    1,
    'collateral_metacarpophalangeal_ligaments',
    'Ligamentos colaterais metacarpofalângicos',
  ],
  [1, 'scapholunate_interosseous_ligament', 'Ligamento interósseo escafolunar'],
  [2, 'lumbrical_muscles_of_hand', 'Lumbricais'],
  [2, 'dorsal_interossei_muscles_of_hand', 'Interósseos dorsais'],
  [2, 'abductor_pollicis_brevis', 'Abdutor curto do polegar'],
  [2, 'opponens_pollicis_muscle', 'Oponente do polegar'],
  [2, 'abductor_digiti_minimi_of_hand', 'Abdutor do dedo mínimo'],
  [
    2,
    'flexor_digitorum_profundus',
    'Flexor profundo dos dedos · segmento distal',
  ],
  [2, 'extensor_digitorum', 'Extensor dos dedos · segmento distal'],
  [2, 'synovial_sheaths_of_digits_of_hand', 'Bainhas sinoviais dos dedos'],
  [
    2,
    'tendon_sheath_of_extensor_digitorum_and_extensor_indicis',
    'Bainha do extensor dos dedos e do indicador',
  ],
  [3, 'superficial_palmar_arch', 'Arco palmar superficial'],
  [3, 'deep_palmar_arch', 'Arco palmar profundo'],
  [3, 'common_palmar_digital_arteries', 'Artérias digitais palmares comuns'],
  [
    3,
    'common_palmar_digital_branches_of_median_nerve',
    'Ramos digitais palmares comuns do mediano',
  ],
  [
    3,
    'proper_palmar_digital_branches_of_ulnar_nerve',
    'Ramos digitais palmares próprios do ulnar',
  ],
  [3, 'dorsal_venous_network_of_hand', 'Rede venosa dorsal'],
];
export function handAtlasCatalog(right: boolean) {
  return [
    ...Object.entries(bones).map(([id, label]) => ({
      id: id + '_bone',
      label,
      layer: 0,
      digit: -1,
    })),
    ...['first', 'second', 'third', 'fourth', 'fifth'].flatMap((ord, digit) => [
      {
        id: ord + '_metacarpal_bone',
        label: 'Metacarpal ' + (digit + 1),
        digit,
        layer: 0,
      },
      ...[
        ['proximal', 'proximal'],
        ['middle', 'média'],
        ['distal', 'distal'],
      ]
        .filter(([id]) => digit !== 0 || id !== 'middle')
        .map(([id, label]) => ({
          id: id + '_phalanx_of_' + ord + '_finger_of_hand',
          label:
            'Falange ' +
            label +
            ' · ' +
            ['polegar', 'indicador', 'médio', 'anelar', 'mínimo'][digit],
          digit,
          layer: 0,
        })),
    ]),
    ...details.map(([layer, id, label]) => ({ id, label, layer, digit: -1 })),
  ].map((o) => ({ ...o, id: o.id + (right ? '_r' : '_l') }));
}
