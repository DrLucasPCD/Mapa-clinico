type Plane = {title:string; structures:readonly string[]; relation:string; missing?:string};
type Track = {title:string; source:string; planes:readonly Plane[]};
const base='https://openstax.org/books/anatomy-and-physiology-2e/pages/';
export const abdominalTracks: Record<string,Track> = {
  parede:{title:'Parede abdominal · da superfície ao retroperitônio',source:base+'11-4-axial-muscles-of-the-abdominal-wall-and-thorax',planes:[
    {title:'Anterior e superficial',structures:['rectus_abdominis_muscle_l','rectus_abdominis_muscle_r','linea_alba','external_abdominal_oblique_muscle_l','external_abdominal_oblique_muscle_r'],relation:'Compare os retos junto à linha média com o oblíquo externo na parede lateral.',missing:'O subcutâneo e a bainha do reto não foram separados neste roteiro.'},
    {title:'Entre os oblíquos',structures:['external_abdominal_oblique_muscle_l','external_abdominal_oblique_muscle_r','internal_abdominal_oblique_muscle_l','internal_abdominal_oblique_muscle_r'],relation:'Gire a vista para comparar o oblíquo interno, mais profundo, com o externo no mesmo lado.'},
    {title:'Plano muscular profundo',structures:['internal_abdominal_oblique_muscle_l','internal_abdominal_oblique_muscle_r','transversus_abdominis_muscle_l','transversus_abdominis_muscle_r','inguinal_ligament_l','inguinal_ligament_r'],relation:'O transverso é profundo ao oblíquo interno. Use o ligamento inguinal como referência inferior.',missing:'O canal inguinal não foi reconstruído como um volume de limites completos.'},
    {title:'Parede posterior',structures:['psoas_major_l','psoas_major_r','quadratus_lumborum_muscle_l','quadratus_lumborum_muscle_r','kidney_l','kidney_r','abdominal_aorta'],relation:'Compare psoas perto da coluna, quadrado lombar lateralmente e rins à frente da parede posterior.',missing:'Não há camadas contínuas da fáscia renal no acervo desta vista.'},
  ]},
  biliopancreatico:{title:'Vias biliares · dos ductos à junção com o duodeno',source:base+'23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder',planes:[
    {title:'Do fígado ao ducto hepático comum',structures:['liver','left_hepatic_duct','right_hepatic_duct','common_hepatic_duct'],relation:'Siga os ductos hepáticos direito e esquerdo até o ducto hepático comum. Isole os ductos se o fígado encobrir a junção.'},
    {title:'Da vesícula ao colédoco',structures:['gallbladder','cystic_duct','common_hepatic_duct','bile_duct','common_bile_duct','hepatoduodenal_ligament'],relation:'O ducto cístico comunica a vesícula com a via biliar principal. A união com o ducto hepático comum forma o colédoco.'},
    {title:'Junção biliopancreática e duodeno',structures:['bile_duct','common_bile_duct','pancreas','pancreatic_duct','accessory_pancreatic_duct','hepatopancreatic_ampulla','descending_part_of_duodenum','duodenum'],relation:'A junção do colédoco com o ducto pancreático principal fica na região da parede da porção descendente do duodeno. A união e o trajeto dos ductos admitem variantes.',missing:'Sem malhas dessa vista para esfíncteres individuais ou todas as variantes dos ductos.'},
  ]},
  peritoneo:{title:'Peritônio · referências e relações, não uma malha contínua',source:base+'23-1-overview-of-the-digestive-system',planes:[
    {title:'Ligamentos junto ao fígado',structures:['liver','falciform_ligament','round_ligament_of_liver','hepatoduodenal_ligament','stomach','duodenum'],relation:'Compare o ligamento falciforme junto à face anterior do fígado com a região hepatoduodenal, próxima ao hilo.'},
    {title:'Omento maior e cólon transverso',structures:['stomach','greater_omentum','transverse_colon','jejunum','ileum'],relation:'O omento maior desce da curvatura maior do estômago, à frente das alças, e se relaciona com o cólon transverso.'},
    {title:'Omento menor e região posterior ao estômago',structures:['lesser_omentum','hepatoduodenal_ligament','liver','stomach','pancreas','duodenum'],relation:'O omento menor relaciona fígado, pequena curvatura do estômago e duodeno proximal. O pâncreas está posteriormente ao estômago.',missing:'Bolsa omental e compartimentos peritoneais não são superfícies completas neste acervo.'},
  ]},
};
export function presentAbdominalStructures<T extends {sourceId?:string}>(entries:readonly T[], requested:readonly string[]) {
  const byId=new Map(entries.map(e=>[e.sourceId,e]));
  return requested.flatMap(id=>{const entry=byId.get(id);return entry?[entry]:[]});
}
