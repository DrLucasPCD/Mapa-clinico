export type AtlasFolder = {
  label: string;
  description: string;
  groups: { label: string; match: string; limit?: number }[];
};
export const atlasFolders: Record<string,AtlasFolder> = {
  encefalo:{ label:'Encéfalo',description:'Separe relevo cortical, núcleos, cavidades e vasos. O Laboratório 3D complementa a função com simulações.',
    groups:[{label:'Giros e sulcos',match:'(^|_)(gyri|gyrus|sulcus|sulci)_[lr]$',limit:100},
    {label:'Núcleos e diencéfalo',match:'^(thalamus|hypothalamus|caudate_nucleus|putamen|globus_pallidus|amygdala|hippocampus)_[lr]$'},
    {label:'Ventrículos e substância branca',match:'^(lateral_ventricle|third_ventricle|fourth_ventricle|corpus_callosum|internal_capsule|arcuate_fasciculus|fornix)(_|$)',limit:65},
    {label:'Circulação encefálica',match:'^(middle_cerebral_artery_m[12]_segment|anterior_cerebral_artery|posterior_cerebral_artery|basilar_artery|anterior_communicating_artery|posterior_communicating_artery)(_|$)',limit:48}]},
  cabeca:{label:'Cabeça e pescoço',description:'Explore músculos, nervos cranianos e as malhas ósseas que dão contexto às passagens. Nem todo forame é uma peça selecionável.',
    groups:[{label:'Base do crânio e face',match:'^(sphenoid_bone|temporal_bone|occipital_bone|ethmoid_bone|maxilla|mandible|frontal_bone)(_|$)',limit:25},
    {label:'Nervos cranianos',match:'^(optic_nerve|oculomotor_nerve|trigeminal_nerve|facial_nerve|vestibulocochlear_nerve|hypoglossal_nerve|vagus_nerve)(_|$)',limit:36},
    {label:'Pescoço e tireoide',match:'^(thyroid_gland|superior_parathyroid_gland|inferior_parathyroid_gland|sternocleidomastoid_muscle|scalenus_anterior|platysma|hyoid_bone|larynx)(_|$)',limit:40}]},
  coracao:{label:'Coração',description:'Compare cavidades, valvas e coronárias. O Laboratório 3D anima o modelo de referência, não um coração do paciente.',
    groups:[{label:'Câmaras e parede',match:'^(right_atrium|left_atrium|left_ventricle|right_ventricle|interventricular_septum|.*papillary_muscle.*)$',limit:26},
    {label:'Valvas e papilares',match:'^(.*papillary_muscle.*|.*leaflet|.*chordae_tendineae.*|.*atrioventricular_valve.*|.*aortic_valve.*|.*pulmonary_valve.*)$',limit:35},
    {label:'Coronárias e vasos da base',match:'^(right_coronary_artery|left_coronary_artery|.*interventricular_branch.*|.*interventricular_artery|circumflex_artery_of_heart|.*cardiac_vein|circumflex_branch.*|coronary_sinus|ascending_aorta|pulmonary_trunk|superior_vena_cava|inferior_vena_cava)$'}]},
  torax:{label:'Tórax e respiração',description:'Compare lobos e ramos brônquicos segmentares. Visualizar um brônquio ou uma artéria não equivale a ter o volume segmentar do pulmão.',
    groups:[{label:'Pulmões, pleura e diafragma',match:'^(.*_lobe_of_(left|right)_lung|pleura|diaphragm)$'},
    {label:'Árvore traqueobrônquica',match:'^(trachea|.*main_bronchus|.*lobar_bronchus.*|.*segmental_bronchus.*)$'},
    {label:'Vasos pulmonares',match:'^(pulmonary_trunk|.*_pulmonary_artery|.*_pulmonary_vein|pulmonary_artery(_[lr])?|pulmonary_vein(_[lr])?|.*segmental_artery_of_.*_lung.*)$',limit:70}]},
  abdome:{label:'Abdome',description:'Veja a posição e as relações entre vísceras, ductos e circulação, ou abra um plano de dissecção didático separado.',
    groups:[
    {label:'Órgãos sólidos e vizinhança',match:'^(liver|gallbladder|spleen|pancreas|stomach|duodenum|kidney_[lr]|suprarenal_gland_[lr]|diaphragm)$'},
    {label:'Vias biliares e ductos pancreáticos',match:'^(liver|gallbladder|bile_duct|hepatopancreatic_ampulla|common_bile_duct|cystic_duct|common_hepatic_duct|left_hepatic_duct|right_hepatic_duct|pancreas|pancreatic_duct|accessory_pancreatic_duct|duodenum)$'},
    {label:'Veia porta e drenagem hepática',match:'^(liver|hepatic_portal_vein|left_branch_of_hepatic_portal_vein|right_branch_of_hepatic_portal_vein|hepatic_veins|splenic_vein|inferior_mesenteric_vein|superior_mesenteric_vein|inferior_vena_cava_abdominal_part|spleen|pancreas)$'},
    {label:'Tronco celíaco e ramos',match:'^(abdominal_aorta|coeliac_trunk|common_hepatic_artery|proper_hepatic_artery|left_gastric_artery|right_gastric_artery|splenic_artery|gastroduodenal_artery|stomach|liver)$'},
    {label:'Circulação mesentérica',match:'^(abdominal_aorta|inferior_mesenteric_artery|superior_mesenteric_artery|inferior_mesenteric_vein|superior_mesenteric_vein|.*colic_artery|ileocolic_artery|.*jejunal_arteries|.*ileal_arteries|hepatic_portal_vein)$'},
    {label:'Tubo digestivo',match:'^(stomach|esophagus|oesophagus|duodenum|.*part_of_duodenum|jejunum|ileum|terminal_ileum|caecum|cecum|vermiform_appendix|ascending_colon|transverse_colon|descending_colon|sigmoid_colon|rectum)(_|$)',limit:55},
    {label:'Omentos e planos peritoneais',match:'^(greater_omentum|lesser_omentum|falciform_ligament|round_ligament_of_liver|hepatoduodenal_ligament|stomach|transverse_colon|liver|small_intestine|jejunum|ileum)$'},
    {label:'Retroperitônio e sistema renal',match:'^(kidney_[lr]|ureter_[lr]|suprarenal_gland_[lr]|left_renal_artery|right_renal_artery|left_renal_vein|right_renal_vein|intrarenal_veins_of_.*_kidney|.*_branch_of_renal_artery_[lr]|inferior_vena_cava_abdominal_part|abdominal_aorta|psoas_major_[lr])$'},
    {label:'Parede abdominal e região inguinal',match:'^(linea_alba|(?:inguinal_ligament|rectus_abdominis_muscle|external_abdominal_oblique_muscle|internal_abdominal_oblique_muscle|transversus_abdominis_muscle|iliopsoas_fascia|quadratus_lumborum_muscle|psoas_major)_[lr])$'},
    {label:'Linfonodos abdominais',match:'^(coeliac_nodes|right_gastric_nodes|juxta_intestinal_mesenteric_nodes|central_superior_mesenteric_nodes|paracolic_superior_mesenteric_nodes|intermediate_lumbar_nodes)$'},
    ]},
  pelve:{label:'Pelve',description:'Compare estruturas geniturinárias. O tronco feminino é um acervo distinto, não uma variação geométrica do corpo masculino.',
    groups:[{label:'Órgãos pélvicos',match:'^(urinary_bladder|rectum|prostate|.*of_uterus|ovary_[lr]|vagina|seminal_vesicle_[lr])$',limit:38},
    {label:'Assoalho e articulações',match:'^(levator_ani|puborectalis|obturator_internus|sacrum|acetabular_labrum|coccygeus|iliacus_muscle|iliac_bone)(_|$)',limit:40},
    {label:'Ramos ilíacos',match:'^(common_iliac|internal_iliac|external_iliac|uterine_artery|ovarian_artery|inferior_gluteal_artery)(_|$)',limit:65}]},
  superior:{label:'Braço e mão',description:'Compare ossos, articulações, tendões e feixes selecionados. Mão ao vivo continua sendo um laboratório separado.',
    groups:[{label:'Ombro e braço',match:'^(clavicle|scapula|humerus|ulna|radius|.*part_of_deltoid|supraspinatus_muscle|infraspinatus_muscle|subscapularis_muscle|biceps_brachii_muscle|triceps_brachii_muscle)(_|$)',limit:63},
    {label:'Carpo, metacarpos e falanges',match:'^(.*_metacarpal_bone|.*_phalanx_of_.*_finger_of_hand|scaphoid_bone|lunate_bone|triquetrum_bone|hamate_bone|capitate_bone|pisiform_bone|trapezium_bone|trapezoid_bone)_[lr]$'},
    {label:'Nervos e flexores',match:'^(median_nerve|ulnar_nerve|radial_nerve|flexor_digitorum_profundus|.*flexor_digitorum_superficialis|extensor_digitorum|lumbrical_muscles_of_hand)_[lr]$'}]},
  inferior:{label:'Perna e pé',description:'Abra referências detalhadas da articulação ou explore a Perna ao vivo sem perder o Atlas.',
    groups:[{label:'Quadril e joelho',match:'^(femur|patella|tibia|fibula|.*meniscus|.*cruciate_ligament|.*collateral_ligament_of_knee|acetabular_labrum)(_|$)',limit:55},
    {label:'Tornozelo e pé',match:'^(talus|calcaneus|.*_metatarsal_bone|.*_phalanx_of_.*_toe|navicular_bone_of_foot|cuboid_bone|.*cuneiform_bone|plantar_aponeurosis|calcaneal_tendon)(_|$)',limit:75},
    {label:'Músculos do quadril e perna',match:'^(gluteus_medius_muscle|tibialis_anterior_muscle|gastrocnemius|soleus_muscle|rectus_femoris_muscle)(_|$)',limit:35},
    {label:'Nervos e vasos',match:'^(sciatic_nerve|tibial_nerve|common_fibular_nerve|femoral_artery|popliteal_artery|anterior_tibial_artery|posterior_tibial_artery)_[lr]$'}]},
  planos:{label:'Planos de tecidos',description:'Camadas anatômicas disponíveis em áreas específicas. Pele e fáscia não são completas no mesmo acervo.',
    groups:[{label:'Pele, fáscias e retináculos',match:'^(integument|skin|.*fascia|.*retinaculum)(_[lr])?$',limit:65},
    {label:'Coluna e discos',match:'^(vertebra|intervertebral_disc)(_|$)',limit:65}]},
};
type Source = {sourceId?:string};
export function matchingAtlasGuide<T extends Source>(entries:readonly T[], group:AtlasFolder['groups'][number]) {
  const match=new RegExp(group.match,'i');
  return Array.from(new Map(entries.filter(e=>e.sourceId&&match.test(e.sourceId)).map(e=>[e.sourceId,e])).values());
}
export function canonicalAtlasId(source:string){ return source.replace(/_l$/,'_left').replace(/_r$/,'_right').replace(/_/g,'-'); }
export const caseAtlasReferences: Record<string, {sourceId:string; label:string; description:string}[]> = {
  '2604':[
    {sourceId:'middle_cerebral_artery_m1_segment_r',label:'Cerebral média direita · M1',description:'Referência do trajeto arterial do sinal hiperdenso.'},
    {sourceId:'precentral_gyrus_r',label:'Giro pré-central direito',description:'Referência cortical para relacionar o território aos sintomas, não uma máscara do AVC.'},
  ],
  '87566':[
    {sourceId:'superior_occipital_gyri_l',label:'Região occipital esquerda',description:'Referência da topografia parieto-occipital descrita.'},
    {sourceId:'middle_temporal_gyrus_l',label:'Região temporal esquerda',description:'Referência da segunda topografia descrita.'},
  ],
  '164685':[
    {sourceId:'fifth_metacarpal_bone_r',label:'Quinto metacarpo direito',description:'Compare corpo, colo e cabeça. A fratura vista na radiografia não está registrada na malha.'},
  ],
};

/** Ultrasound references are views of these structures, never registered volumes. */
export const ultrasoundAtlasReference = {
  liver:['liver','hepatic_portal_vein'],
  gallbladder:['gallbladder','bile_duct','liver'],
  'right-kidney':['kidney_r'],
  'left-kidney':['kidney_l'],
  spleen:['spleen'],
  bladder:['urinary_bladder'],
} as const;
export const abdominalTerms: Record<string,string> = {
  liver:'Fígado',gallbladder:'Vesícula biliar',stomach:'Estômago',pancreas:'Pâncreas',spleen:'Baço',
  duodenum:'Duodeno',jejunum:'Jejuno',ileum:'Íleo',diaphragm:'Diafragma',
  kidney_r:'Rim direito',kidney_l:'Rim esquerdo',suprarenal_gland_r:'Suprarrenal direita',suprarenal_gland_l:'Suprarrenal esquerda',
  ureter_l:'Ureter esquerdo',ureter_r:'Ureter direito',
  abdominal_aorta:'Aorta abdominal',hepatic_portal_vein:'Veia porta hepática',hepatic_veins:'Veias hepáticas',
  inferior_vena_cava_abdominal_part:'Veia cava inferior · porção abdominal',
  splenic_vein:'Veia esplênica',renal_vein:'Veia renal',left_renal_vein:'Veia renal esquerda',right_renal_vein:'Veia renal direita',
  right_renal_artery:'Artéria renal direita',left_renal_artery:'Artéria renal esquerda',
  superior_mesenteric_vein:'Veia mesentérica superior',inferior_mesenteric_vein:'Veia mesentérica inferior',
  superior_mesenteric_artery:'Artéria mesentérica superior',inferior_mesenteric_artery:'Artéria mesentérica inferior',
  common_hepatic_artery:'Artéria hepática comum',proper_hepatic_artery:'Artéria hepática própria',
  coeliac_trunk:'Tronco celíaco',splenic_artery:'Artéria esplênica',
  left_gastric_artery:'Artéria gástrica esquerda',gastroduodenal_artery:'Artéria gastroduodenal',
  right_colic_artery:'Artéria cólica direita',middle_colic_artery:'Artéria cólica média',left_colic_artery:'Artéria cólica esquerda',ileocolic_artery:'Artéria ileocólica',
  bile_duct:'Ducto colédoco',pancreatic_duct:'Ducto pancreático principal',accessory_pancreatic_duct:'Ducto pancreático acessório',
  greater_omentum:'Omento maior',lesser_omentum:'Omento menor',vermiform_appendix:'Apêndice vermiforme',
  cystic_duct:'Ducto cístico',common_hepatic_duct:'Ducto hepático comum',left_hepatic_duct:'Ducto hepático esquerdo',right_hepatic_duct:'Ducto hepático direito',common_bile_duct:'Ducto colédoco',
  left_branch_of_hepatic_portal_vein:'Ramo esquerdo da veia porta',right_branch_of_hepatic_portal_vein:'Ramo direito da veia porta',
  superior_part_of_duodenum:'Duodeno · porção superior',descending_part_of_duodenum:'Duodeno · porção descendente',horizontal_part_of_duodenum:'Duodeno · porção horizontal',ascending_part_of_duodenum:'Duodeno · porção ascendente',
  terminal_ileum:'Íleo terminal',caecum:'Ceco',cecum:'Ceco',
  falciform_ligament:'Ligamento falciforme',hepatoduodenal_ligament:'Ligamento hepatoduodenal',
  anterior_branch_of_renal_artery_l:'Ramo anterior da artéria renal esquerda',anterior_branch_of_renal_artery_r:'Ramo anterior da artéria renal direita',
  posterior_branch_of_renal_artery_l:'Ramo posterior da artéria renal esquerda',posterior_branch_of_renal_artery_r:'Ramo posterior da artéria renal direita',
  hepatopancreatic_ampulla:'Ampola hepatopancreática',round_ligament_of_liver:'Ligamento redondo do fígado',
  external_abdominal_oblique_muscle_l:'Oblíquo externo esquerdo',external_abdominal_oblique_muscle_r:'Oblíquo externo direito',
  internal_abdominal_oblique_muscle_l:'Oblíquo interno esquerdo',internal_abdominal_oblique_muscle_r:'Oblíquo interno direito',
  transversus_abdominis_muscle_l:'Transverso abdominal esquerdo',transversus_abdominis_muscle_r:'Transverso abdominal direito',
  rectus_abdominis_muscle_l:'Reto abdominal esquerdo',rectus_abdominis_muscle_r:'Reto abdominal direito',
  inguinal_ligament_l:'Ligamento inguinal esquerdo',inguinal_ligament_r:'Ligamento inguinal direito',
  quadratus_lumborum_muscle_l:'Quadrado lombar esquerdo',quadratus_lumborum_muscle_r:'Quadrado lombar direito',
  psoas_major_l:'Psoas maior esquerdo',psoas_major_r:'Psoas maior direito',
  head_of_pancreas:'Cabeça do pâncreas',body_of_pancreas:'Corpo do pâncreas',tail_of_pancreas:'Cauda do pâncreas',
  gastric_impression_of_spleen:'Impressão gástrica do baço',ilio_inguinal_nerve_r:'Nervo ilioinguinal direito',
  superior_epigastric_artery_r:'Artéria epigástrica superior direita',inferior_epigastric_artery_r:'Artéria epigástrica inferior direita',external_iliac_artery_r:'Artéria ilíaca externa direita',
  inferior_pancreaticoduodenal_artery:'Artéria pancreaticoduodenal inferior',anterior_inferior_pancreaticoduodenal_artery:'Artéria pancreaticoduodenal inferior anterior',
  intrarenal_arteries_of_right_kidney:'Artérias intrarrenais direitas',intrarenal_arteries_of_left_kidney:'Artérias intrarrenais esquerdas',
  intrarenal_veins_of_right_kidney:'Veias intrarrenais direitas',intrarenal_veins_of_left_kidney:'Veias intrarrenais esquerdas',
  hilum_of_kidney_r:'Hilo renal direito',hilum_of_kidney_l:'Hilo renal esquerdo',renal_pelvis_r:'Pelve renal direita',renal_pelvis_l:'Pelve renal esquerda',
  renal_cortex_r:'Córtex renal direito',renal_cortex_l:'Córtex renal esquerdo',fibrous_capsule_of_kidney_r:'Cápsula fibrosa do rim direito',fibrous_capsule_of_kidney_l:'Cápsula fibrosa do rim esquerdo',
  linea_alba:'Linha alba',coeliac_nodes:'Linfonodos celíacos',right_gastric_nodes:'Linfonodos gástricos direitos',
  juxta_intestinal_mesenteric_nodes:'Linfonodos mesentéricos justaintestinais',central_superior_mesenteric_nodes:'Linfonodos mesentéricos superiores centrais',
  paracolic_superior_mesenteric_nodes:'Linfonodos mesentéricos superiores paracólicos',intermediate_lumbar_nodes:'Linfonodos lombares intermediários',
  ascending_colon:'Cólon ascendente',transverse_colon:'Cólon transverso',descending_colon:'Cólon descendente',sigmoid_colon:'Cólon sigmoide',rectum:'Reto',
};
export const abdominalDissection = [
  ['hepatic','Segmentos de Couinaud'],['abdomen','Vias biliares'],['foregut','Estômago e pâncreas'],
  ['peritoneum','Peritônio e omentos'],['vessels','Vasos abdominais'],['bowel','Tubo digestivo'],['renal','Vias urinárias'],
] as const;
export const abdominalNotes=[
  'Observe o fígado à direita, o baço à esquerda e o pâncreas posteriormente ao estômago. Gire para diferenciar profundidade de sobreposição na perspectiva anterior.',
  'Compare a via biliar principal com os ductos pancreáticos. A presença e a drenagem do ducto acessório variam; as malhas não demonstram todas as variantes.',
  'Compare o sistema porta que chega ao fígado com as veias hepáticas que saem para a cava. O trajeto da veia mesentérica inferior pode variar.',
  'O tronco celíaco é um ramo da aorta abdominal. Siga hepática comum, esplênica e gástrica esquerda antes de observar seus ramos.',
  'Compare a origem dos ramos mesentéricos na aorta e o retorno venoso no sistema porta. A proximidade no modelo não assegura variante individual.',
  'Siga o tubo digestivo da região gastroduodenal até o cólon. Posição e contorno das alças variam com distensão e posição corporal.',
  'O omento maior desce diante das alças; o menor liga a região do fígado à pequena curvatura e ao duodeno proximal. Para afastar camadas, use o simulador didático.',
  'Veja os rins posteriormente e compare a relação do hilo com a aorta e a cava. Compare com TC em plano axial quando houver DICOM adequado.',
  'Compare o plano anterior da linha alba e dos retos com o plano posterior do psoas e quadrado lombar. Isole uma estrutura por vez para separar profundidades.',
  'A camada mostra apenas os grupos de linfonodos disponíveis. Ela não demonstra regiões completas de drenagem nem o plexo nervoso.',
] as const;
