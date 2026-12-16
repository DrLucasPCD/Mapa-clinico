const arm='https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'
const leg='https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs'
export const muscleCards: Record<string,{name:string; labels?:string[]; origin:string; insertion:string; action:string; source:string}> = {
  biceps_brachii_muscle:{name:'Bíceps braquial',labels:['biceps_brachii_muscle_el','biceps_brachii_muscle_er'],
    origin:'Cabeça longa: escápula acima da glenoide. Cabeça curta: processo coracoide.',insertion:'Tuberosidade do rádio.',action:'Supina o antebraço e auxilia a flexão do cotovelo.',source:arm},
  supraspinatus_muscle:{name:'Supraespinal',origin:'Fossa supraespinal da escápula.',insertion:'Faceta superior do tubérculo maior do úmero.',action:'Auxilia o início da abdução do braço e estabiliza a cabeça do úmero.',source:arm},
  infraspinatus_muscle:{name:'Infraespinal',origin:'Fossa infraespinal da escápula.',insertion:'Faceta média do tubérculo maior do úmero.',action:'Rotação lateral do braço e estabilização glenoumeral.',source:arm},
  subscapularis_muscle:{name:'Subescapular',origin:'Fossa subescapular.',insertion:'Tubérculo menor do úmero.',action:'Rotação medial do braço e estabilização glenoumeral.',source:arm},
  tibialis_anterior_muscle:{name:'Tibial anterior',origin:'Face lateral proximal da tíbia e membrana interóssea próxima.',insertion:'Cuneiforme medial e base do primeiro metatarso.',action:'Dorsiflexão do tornozelo e inversão do pé.',source:leg},
  gluteus_medius_muscle:{name:'Glúteo médio',origin:'Face externa do ílio.',insertion:'Trocânter maior do fêmur.',action:'Abduz o quadril e ajuda a estabilizar a pelve durante o apoio em uma perna.',source:leg},
};
export function muscleCard(source?:string){
  if(!source)return undefined;
  return muscleCards[source.replace(/_[lr]$/,'')]??Object.values(muscleCards).find(x=>x.labels?.includes(source));
}
