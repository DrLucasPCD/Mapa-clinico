const bilateral=(...ids:string[])=>ids.flatMap(id=>[id+'_l',id+'_r']);
const open='https://openstax.org/books/anatomy-and-physiology-2e/pages/';
const heart=['right_atrium','right_ventricle','left_atrium','left_ventricle'];
const lungs=['superior_lobe_of_right_lung','middle_lobe_of_right_lung','inferior_lobe_of_right_lung','superior_lobe_of_left_lung','inferior_lobe_of_left_lung'];
const cortex=bilateral('superior_frontal_gyrus','middle_frontal_gyrus','precentral_gyrus','postcentral_gyrus','superior_parietal_lobule','angular_gyrus','supramarginal_gyrus','middle_temporal_gyrus','inferior_temporal_gyrus','superior_occipital_gyri','lingual_gyrus','cuneus','precuneus','orbital_gyri','occipital_pole','transverse_temporal_gyri','temporal_plane','opercular_part_of_inferior_frontal_gyrus','triangular_part_of_inferior_frontal_gyrus','temporal_pole','lateral_occipitotemporal_gyrus');
const layer=(label:string,note:string,male:string[],female:string[]=[])=>({label,note,male,female});
export const regionStudios={
 coracao:{label:'Coração',reference:open+'19-1-heart-anatomy',layers:[
   layer('Forma e grandes vasos','Observe as quatro câmaras e o nascimento dos grandes vasos. Gire para ver as veias pulmonares.',[...heart,'ascending_aorta','pulmonary_trunk','superior_vena_cava','inferior_vena_cava_thoracic_part','right_inferior_pulmonary_vein','left_inferior_pulmonary_vein','right_superior_pulmonary_vein','left_superior_pulmonary_vein']),
   layer('Valvas e papilares','Compare folhetos e papilares disponíveis. A malha não contém todas as cordas tendíneas.',[
     'inferior_leaflet_of_right_atrioventricular_valve','septal_leaflet_of_right_atrioventricular_valve','posterior_leaflet_of_left_atrioventricular_valve','inferior_papillary_muscle_of_left_ventricle','anterior_papillary_muscle_of_right_ventricle','inferior_papillary_muscle_of_right_ventricle','septal_papillary_muscle_of_right_ventricle','right_coronary_leaflet','left_coronary_leaflet','non_coronary_leaflet','right_semilunar_leaflet_of_pulmonary_valve','left_semilunar_leaflet_of_pulmonary_valve','anterior_semilunar_leaflet_of_pulmonary_valve']),
   layer('Coronárias','Compare o ramo interventricular anterior, a circunflexa e o seio coronário sobre as câmaras. Isole um vaso para vê-lo sem as paredes.',[...heart,'left_coronary_artery','right_coronary_artery','anterior_interventricular_artery','circumflex_artery_of_heart','coronary_sinus']),
 ]},
 torax:{label:'Pulmões e tórax',reference:open+'22-2-the-lungs',layers:[
   layer('Lobos e diafragma','Compare os três lobos direitos com os dois esquerdos. Observe a base sobre o diafragma.',[...lungs,'diaphragm','trachea','right_main_bronchus','left_main_bronchus']),
   layer('Árvore brônquica','Siga a bifurcação da traqueia até ramos lobares e segmentares selecionados. A vista não delimita volumes de segmentos.', ['trachea','right_main_bronchus','left_main_bronchus','right_superior_lobar_bronchus','left_superior_lobar_bronchus','middle_lobar_bronchus_r','right_inferior_lobar_bronchus','left_inferior_lobar_bronchus','apical_segmental_bronchus_of_right_lung_bi','apicoposterior_segmental_bronchus_of_left_lung_bi_bii','anterior_basal_segmental_bronchus_of_right_lung_bviii','anterior_basal_segmental_bronchus_of_left_lung_bviii']),
   layer('Hilos e mediastino','Compare os vasos de cada lado com os brônquios e a posição central das câmaras cardíacas.',[...heart,'trachea','right_main_bronchus','left_main_bronchus','pulmonary_trunk','right_pulmonary_artery','left_pulmonary_artery','right_superior_pulmonary_vein','left_superior_pulmonary_vein','ascending_aorta']),
 ]},
 encefalo:{label:'Encéfalo',reference:'https://www.openanatomy.org/atlas-pages/atlas-spl-nac-brain.html',layers:[
   layer('Superfície e sulcos','O contorno é formado por áreas corticais selecionadas do acervo. Compare giros pré e pós-central junto ao sulco central. Não é uma reconstrução contínua de todo o encéfalo.',[...cortex,...bilateral('central_sulcus','calcarine_sulcus')]),
   layer('Núcleos e ventrículos','Gire para observar tálamo, núcleos da base e cavidades. As peças representam a anatomia, não o fluxo do líquido.',[...bilateral('thalamus','caudate_nucleus','putamen','globus_pallidus','hippocampus','lateral_ventricle'),'third_ventricle','fourth_ventricle','corpus_callosum']),
   layer('Tronco e circulação','Compare mesencéfalo, ponte e bulbo com a circulação basilar e os segmentos M1.',[...bilateral('midbrain','pons','medulla_oblongata','middle_cerebral_artery_m1_segment','internal_carotid_artery'),'basilar_artery','anterior_communicating_artery']),
 ]},
 cabeca:{label:'Cabeça e pescoço',reference:'https://www.openanatomy.org/atlas-pages/atlas-spl-head-and-neck.html',layers:[
   layer('Base e face','Localize o esfenoide, temporais e mandíbula. Os forames não são peças independentes nesta vista.', ['frontal_bone','occipital_bone','sphenoid_bone','mandible',...bilateral('temporal_bone','parietal_bone','orbicularis_oris_muscle','orbital_part_of_orbicularis_oculi')]),
   layer('Nervos cranianos','Compare segmentos disponíveis junto à base do crânio, sem inferir terminações que o atlas não modela.', ['sphenoid_bone',...bilateral('temporal_bone','optic_nerve_ii','oculomotor_nerve_iii','trochlear_nerve_iv','abducens_nerve_vi','facial_nerve_vii','vestibulocochlear_nerve_viii','trigeminal_nerve_v')]),
   layer('Eixos cervicais','Use o hioide e a traqueia como referências para vasos e tireoide.', ['hyoid_bone','thyroid_gland','thyroid_cartilage','cricoid_cartilage','trachea','right_common_carotid_artery','left_common_carotid_artery',...bilateral('internal_jugular_vein')]),
 ]},
};
export type StudyAtlasRegion=keyof typeof regionStudios;
