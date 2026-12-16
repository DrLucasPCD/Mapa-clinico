// Roteiros ancorados nos organ_id do acervo masculino. Não misturar com o HRA.
const plane=(title:string,ids:string,relation:string,missing?:string)=>({title,structures:ids.split(' '),relation,missing});
const route=(title:string,...planes:ReturnType<typeof plane>[])=>({title,planes,source:'/models/detailed/manifest.json'});
export const regionalTracks: Record<string,ReturnType<typeof route>[]> = {
 coracao:[
 route('Fluxo pelas câmaras',
 plane('Retorno sistêmico','superior_vena_cava inferior_vena_cava_thoracic_part right_atrium','Compare as entradas superior e inferior no átrio direito.'),
 plane('Saída direita','right_atrium right_ventricle pulmonary_trunk right_pulmonary_artery left_pulmonary_artery','Siga o ventrículo direito até a bifurcação do tronco pulmonar.'),
 plane('Retorno pulmonar','left_atrium right_inferior_pulmonary_vein right_superior_pulmonary_vein left_inferior_pulmonary_vein left_superior_pulmonary_vein','Gire para a vista posterior e isole as veias que chegam ao átrio esquerdo.'),
 plane('Saída esquerda','left_atrium left_ventricle ascending_aorta','Compare a posição do átrio com a via de saída para a aorta.')),
 route('Aparelho valvar · peças disponíveis',
 plane('Tricúspide','inferior_leaflet_of_right_atrioventricular_valve septal_leaflet_of_right_atrioventricular_valve anterior_papillary_muscle_of_right_ventricle inferior_papillary_muscle_of_right_ventricle septal_papillary_muscle_of_right_ventricle','Compare os folhetos disponíveis e os músculos papilares direitos.','Conjunto parcial, sem cordas individualizadas.'),
 plane('Mitral','posterior_leaflet_of_left_atrioventricular_valve inferior_papillary_muscle_of_left_ventricle left_ventricle','Isole o folheto posterior e retorne à vista ventricular.','Não representa a valva completa nem a tensão das cordas.'),
 plane('Pulmonar','anterior_semilunar_leaflet_of_pulmonary_valve right_semilunar_leaflet_of_pulmonary_valve left_semilunar_leaflet_of_pulmonary_valve pulmonary_trunk','Isole cada cúspide na base do tronco pulmonar.'),
 plane('Aórtica','right_coronary_leaflet left_coronary_leaflet non_coronary_leaflet ascending_aorta right_coronary_artery left_coronary_artery','Compare as três cúspides e identifique a não coronariana.')),
 route('Circulação do miocárdio',
 plane('Origens','ascending_aorta right_coronary_artery left_coronary_artery','Compare as duas coronárias junto à raiz aórtica.'),
 plane('Ramos esquerdos','left_coronary_artery anterior_interventricular_artery septal_branches_of_anterior_interventricular_artery circumflex_artery_of_heart','Isole o ramo interventricular anterior e compare com a circunflexa.','Sem rede capilar ou território de isquemia individual.'),
 plane('Drenagem','great_cardiac_vein middle_cardiac_vein coronary_sinus right_atrium','Gire para trás e acompanhe o seio coronário até o átrio direito.'))],
 torax:[
 route('Envoltório e topografia',
 plane('Limites','pleura diaphragm','Observe a base pleural em relação ao diafragma.','A pleura é uma peça única.'),
 plane('Lobos','superior_lobe_of_right_lung middle_lobe_of_right_lung inferior_lobe_of_right_lung superior_lobe_of_left_lung inferior_lobe_of_left_lung diaphragm','Compare os lobos de cada lado sobre o diafragma.'),
 plane('Mediastino','trachea right_main_bronchus left_main_bronchus ascending_aorta pulmonary_trunk superior_vena_cava left_atrium','Gire a cena e compare brônquios, vasos e átrio esquerdo.')),
 route('Da traqueia aos brônquios segmentares',
 plane('Bifurcação','trachea right_main_bronchus left_main_bronchus','Compare o ângulo dos brônquios principais.'),
 plane('Lobo superior direito','right_main_bronchus right_superior_lobar_bronchus apical_segmental_bronchus_of_right_lung_bi posterior_segmental_bronchus_of_right_lung_bii anterior_segmental_bronchus_of_right_lung_biii','Explore os ramos apical, posterior e anterior.'),
 plane('Lobo médio','intermediate_bronchus_r middle_lobar_bronchus_r lateral_segmental_bronchus_of_right_lung_biv medial_segmental_bronchus_of_right_lung_bv','Compare B4 lateral e B5 medial.'),
 plane('Língula','left_main_bronchus left_superior_lobar_bronchus superior_lingular_segmental_bronchus_of_left_lung_biv inferior_lingular_segmental_bronchus_of_left_lung_bv','Veja os ramos superior e inferior da língula à esquerda.'),
 plane('Bases','right_inferior_lobar_bronchus left_inferior_lobar_bronchus anterior_basal_segmental_bronchus_of_right_lung_bviii anterior_basal_segmental_bronchus_of_left_lung_bviii lateral_basal_segmental_bronchus_of_right_lung_bix lateral_basal_segmental_bronchus_of_left_lung_bix posterior_basal_segmental_bronchus_of_right_lung_bx posterior_basal_segmental_bronchus_of_left_lung_bx','Compare B8, B9 e B10 dos dois lados.','Ramos selecionados, não volumes pulmonares.')),
 route('Hilos pulmonares',
 plane('Direito','right_main_bronchus right_pulmonary_artery right_superior_pulmonary_vein right_inferior_pulmonary_vein','Compare o brônquio, a artéria e as duas veias direitas.'),
 plane('Esquerdo','left_main_bronchus left_pulmonary_artery left_superior_pulmonary_vein left_inferior_pulmonary_vein','Mantenha a orientação e compare com o hilo direito.'))],
 cabeca:[
 route('Da base ao plano facial',
 plane('Base craniana','occipital_bone temporal_bone_l temporal_bone_r sphenoid_bone','Isole o esfenoide entre os temporais.','Forames não são peças independentes nesta vista.'),
 plane('Mímica facial','facial_nerve_vii_l facial_nerve_vii_r orbital_part_of_orbicularis_oculi_l orbital_part_of_orbicularis_oculi_r orbicularis_oris_muscle_l orbicularis_oris_muscle_r','Compare os músculos ao redor dos olhos e da boca com o nervo facial.','Não simula a contração nem mostra todas as terminações.')),
 route('Pares cranianos em contexto',
 plane('Órbita direita','sphenoid_bone optic_nerve_ii_r oculomotor_nerve_iii_r trochlear_nerve_iv_r abducens_nerve_vi_r','Compare o nervo óptico e os nervos III, IV e VI junto ao esfenoide.'),
 plane('Região temporal','temporal_bone_r facial_nerve_vii_r vestibulocochlear_nerve_viii_r trigeminal_nerve_v_r','Isole VII e VIII e compare seus trajetos com o V.')),
 route('Planos cervicais',
 plane('Superfície','platysma_r platysma_l sternocleidomastoid_muscle_r sternocleidomastoid_muscle_l','Compare o platisma com o esternocleidomastóideo.'),
 plane('Eixo vascular','right_common_carotid_artery left_common_carotid_artery internal_jugular_vein_l internal_jugular_vein_r trachea','Compare os vasos de cada lado em relação à traqueia.','Sem reconstrução dos espaços fasciais.'),
 plane('Eixo visceral','hyoid_bone thyroid_cartilage cricoid_cartilage trachea thyroid_gland superior_parathyroid_gland_r superior_parathyroid_gland_l inferior_parathyroid_gland_r inferior_parathyroid_gland_l','Gire para a face posterior da tireoide e localize as paratireoides deste modelo.'))]
};
