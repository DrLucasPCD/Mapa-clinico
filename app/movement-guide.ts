export const lessons = {
  elbow: {
    name: 'Cotovelo',
    action: 'Flexão',
    range: 125,
    fixed: 'humerus_r',
    moving: 'radius_r ulna_r',
    muscles:
      'long_head_of_biceps_brachii_r brachialis_muscle_r long_head_of_triceps_brachii_r',
    labels: [
      'Úmero',
      'Rádio',
      'Ulna',
      'Bíceps braquial',
      'Braquial',
      'Tríceps',
    ],
    steps: [
      'Observe o antebraço estendido e localize o cotovelo.',
      'O braquial e o bíceps aproximam o antebraço do braço.',
      'O tríceps participa da extensão na volta ativa. Observe como o cotovelo funciona como fulcro.',
    ],
  },
  eye: {
    name: 'Olho',
    action: 'Abdução',
    range: 32,
    fixed: 'optic_nerve_ii_r',
    moving: 'sclera_r iris_r cornea_r',
    muscles:
      'lateral_rectus_muscle_r medial_rectus_muscle_r superior_rectus_muscle_r inferior_rectus_muscle_r',
    labels: [
      'Nervo óptico',
      'Esclera',
      'Íris',
      'Córnea',
      'Reto lateral',
      'Reto medial',
      'Reto superior',
      'Reto inferior',
    ],
    steps: [
      'Localize o olho direito e a saída do nervo óptico.',
      'O reto lateral, inervado pelo VI nervo, dirige o olhar para a têmpora.',
      'Na volta ao centro, o reto medial participa da adução pelo III nervo.',
    ],
  },
  shoulder: {
    name: 'Ombro',
    action: 'Abdução',
    range: 85,
    fixed: 'scapula_r clavicle_r',
    moving: 'humerus_r',
    muscles: 'acromial_part_of_deltoid_muscle_r supraspinatus_muscle_r',
    labels: ['Escápula', 'Clavícula', 'Úmero', 'Deltoide', 'Supraespinal'],
    steps: [
      'Observe a cabeça do úmero junto à glenoide.',
      'Supraespinal e deltoide cooperam na elevação lateral.',
      'O manguito ajuda a estabilizar a articulação. A escápula permanece fixa neste recorte.',
    ],
  },
  tongue: {
    name: 'Língua',
    action: 'Protrusão',
    range: 18,
    fixed: 'hyoid_bone',
    moving: 'tongue',
    muscles:
      'genioglossus_muscle_r hyoglossus_muscle_r genioglossus_muscle_l hyoglossus_muscle_l',
    labels: [
      'Hioide',
      'Língua',
      'Genioglosso D',
      'Hioglosso D',
      'Genioglosso E',
      'Hioglosso E',
    ],
    steps: [
      'Compare as inserções dos músculos extrínsecos.',
      'A ação bilateral dos genioglossos projeta a língua para frente.',
      'O hioglosso ajuda a deprimir a língua. Os músculos intrínsecos também alteram sua forma.',
    ],
  },
  ankle: {
    name: 'Tornozelo',
    action: 'Flexão plantar',
    range: 38,
    fixed: 'tibia_r fibula_r',
    moving: 'talus_r calcaneus_r navicular_bone_r cuboid_bone_r',
    muscles:
      'medial_head_of_gastrocnemius_r soleus_muscle_r tibialis_anterior_muscle_r calcaneal_tendon_r',
    labels: [
      'Tíbia',
      'Fíbula',
      'Tálus',
      'Calcâneo',
      'Navicular',
      'Cuboide',
      'Gastrocnêmio',
      'Sóleo',
      'Tibial anterior',
      'Tendão calcâneo',
    ],
    steps: [
      'O tendão calcâneo transmite força ao calcâneo.',
      'Gastrocnêmio e sóleo apontam o pé para baixo.',
      'O tibial anterior participa da dorsiflexão na volta ativa.',
    ],
  },
};
export type Lesson = keyof typeof lessons;
export function effort(scene: Lesson, i: number, t: number) {
  const up = t < 0.5;
  const f = Math.sin(Math.PI * (t % 0.5) * 2);
  const primary =
    scene === 'tongue' ? i % 2 === 0 : scene === 'eye' ? i === 0 : i < 2;
  return (
    f * (primary ? (up ? (i === 1 ? 0.78 : 0.94) : 0.18) : !up ? 0.73 : 0.09)
  );
}
