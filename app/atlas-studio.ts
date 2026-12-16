// Only one atlas source is displayed at a time. The female trunk does not
// contain complete lungs/heart; show compatible tissue parts, not substitute meshes.
export const atlasStudioViscera={
  male:['right_ventricle','left_ventricle','right_atrium','left_atrium','trachea','superior_lobe_of_right_lung','middle_lobe_of_right_lung','inferior_lobe_of_right_lung','superior_lobe_of_left_lung','inferior_lobe_of_left_lung','liver','spleen','stomach','gallbladder','pancreas','duodenum','kidney_l','kidney_r'],
  female:['gallbladder','head_of_pancreas','neck_of_pancreas','body_of_pancreas','tail_of_pancreas','uncinate_process_of_pancreas','fibrous_capsule_of_kidney_l','fibrous_capsule_of_kidney_r','diaphragmatic_surface_of_liver','quadrate_lobe_of_liver','caudate_lobe_of_liver','diaphragmatic_surface_of_spleen'],
};

const sides=(...ids:string[])=>ids.flatMap(id=>[id+'_l', id+'_r']);
// Use complementary parts, never their duplicate origin/insertion or whole-muscle meshes.
export const atlasStudioMuscleShapes=[
  ...sides('acromial_part_of_deltoid_muscle','clavicular_part_of_deltoid_muscle',
    'scapular_spinal_part_of_deltoid_muscle','clavicular_head_of_pectoralis_major_muscle',
    'sternocostal_head_of_pectoralis_major_muscle','rectus_femoris_muscle',
    'vastus_lateralis_muscle','vastus_medialis_muscle','sartorius_muscle','long_head_of_biceps_femoris',
    'short_head_of_biceps_femoris','rectus_abdominis_muscle','external_abdominal_oblique_muscle',
    'tibialis_anterior_muscle','medial_head_of_gastrocnemius','lateral_head_of_gastrocnemius',
    'flexor_carpi_radialis','extensor_carpi_radialis_longus'),
  ...sides('short_head_of_biceps_brachii','long_head_of_biceps_brachii','lateral_head_of_triceps_brachii','long_head_of_triceps_brachii','medial_head_of_triceps_brachii','sternocleidomastoid_muscle'),
];
export const atlasStudioIntegrated={
 male:[...atlasStudioMuscleShapes,...atlasStudioViscera.male,'frontal_bone','occipital_bone','mandible',
    'body_of_sternum','manubrium_of_sternum','sacrum',
    ...sides('temporal_bone','parietal_bone','clavicle','scapula','humerus','radius','ulna','hip_bone',
    'femur','tibia','fibula','patella','talus','calcaneus')],
 female:[...atlasStudioViscera.female,'vertebra_t1','vertebra_t2','vertebra_t3','vertebra_t4','vertebra_t5',
    'vertebra_t6','vertebra_t7','vertebra_t8','vertebra_t9','vertebra_t10','vertebra_t11','vertebra_t12',
    'vertebra_l1','vertebra_l2','vertebra_l3','vertebra_l4','vertebra_l5'],
};

// The same regional mesh coordinates are used at each step. Hiding a layer
// here is not a surgical incision, and no missing female muscles are substituted.
const colon=['ascending_colon','transverse_colon','descending_colon','sigmoid_colon','jejunum'];
export type AtlasAbdomenLayer='skin'|'wall'|'viscera'|'bowel'|'posterior';
export const atlasAbdomenLayers:Record<AtlasAbdomenLayer,{label:string; observation:string; male:string[];female:string[]}> = {
  skin:{label:'Pele · didática',observation:'Janela cutânea esquemática, separada das malhas de referência. Os acervos do app não incluem pele abdominal contínua.',male:[],female:[]},
  wall:{label:'Parede muscular',observation:'Compare os retos junto à linha média e os oblíquos na lateral.',male:['linea_alba',...sides('rectus_abdominis_muscle','external_abdominal_oblique_muscle','internal_abdominal_oblique_muscle','inguinal_ligament')],female:[]},
  viscera:{label:'Vísceras superiores',observation:'Gire para ver as relações entre a vesícula e as estruturas ao redor.',male:['liver','stomach','spleen','pancreas','gallbladder','duodenum','transverse_colon'],female:[...atlasStudioViscera.female.filter(id=>!id.startsWith('fibrous_capsule_of_kidney')),'transverse_colon']},
  bowel:{label:'Intestino',observation:'Siga os segmentos do cólon. As malhas mostram a forma externa, não o interior do lúmen.',male:[...colon,'duodenum'],female:[...colon,'ileum']},
  posterior:{label:'Retroperitônio',observation:'Compare os rins ou suas cápsulas com as estruturas posteriores disponíveis.',male:[...sides('kidney','psoas_major'),'abdominal_aorta','inferior_vena_cava_abdominal_part'],female:[...sides('fibrous_capsule_of_kidney','hilum_of_kidney'),'descending_aorta_lower','vertebra_l2','vertebra_l3']},
};
