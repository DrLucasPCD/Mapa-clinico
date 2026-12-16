import type {DetailedModelVariant} from './detailed-catalog';
const openstax='https://openstax.org/books/anatomy-and-physiology-2e/pages/';
export const pelvisComparisons={
  transport:openstax+'25-2-gross-anatomy-of-urine-transport',
  kidney:openstax+'25-3-gross-anatomy-of-the-kidney',
  bowel:openstax+'23-5-the-small-and-large-intestines',
  ovarian:openstax+'27-2-anatomy-and-physiology-of-the-ovarian-reproductive-system',
  hra:'https://3d.nih.gov/entries/3DPX-020984',
  zAnatomy:'https://github.com/Z-Anatomy/Models-of-human-anatomy',
};
type Plane={title:string;structures:readonly string[];relation:string;missing:string;reading?:string};
type Track={title:string; source:string;planes:readonly Plane[]};
const bladderFemale=['fundus_of_bladder_dome','fundus_of_bladder_base','neck_of_bladder','trigone_of_bladder'];
const uterus=['body_of_uterus','fundus_of_uterus','cervix_of_uterus'];
export const pelvicTracks:Record<DetailedModelVariant,Track>={
  female:{title:'Pelve feminina · intestino, bexiga e útero',source:pelvisComparisons.hra,planes:[
    {title:'Da bexiga ao reto',structures:[...bladderFemale,...uterus,'rectum','sigmoid_colon'],relation:'Abra o conjunto e gire para ver de lado: a bexiga fica anteriormente, o útero entre a bexiga e o reto, e o reto posteriormente. A anatomia e a posição do útero variam.',missing:'A bexiga aparece por partes do acervo feminino, não como uma malha externa fechada.'},
    {title:'Intestino e transição retossigmoide',structures:['jejunum','ileum','terminal_ileum','ascending_colon','transverse_colon','descending_colon','sigmoid_colon','rectum'],relation:'Compare as alças do intestino delgado e o contorno do cólon. Siga o sigmoide até o reto na pelve.',missing:'O conjunto não delimita a junção retossigmoide como uma malha à parte.',reading:pelvisComparisons.bowel},
    {title:'Útero · fundo, corpo e colo',structures:[...uterus,'isthmus_of_uterus','external_os_of_uterus','internal_os_of_uterus','vagina','vesico_uterine_pouch'],relation:'Localize o fundo do útero, desça pelo corpo ao istmo e compare os orifícios interno e externo do colo. A escavação vesicouterina é uma referência entre o útero e a bexiga.',missing:'A vista não estima ângulos individuais nem representa todo o assoalho pélvico.',reading:pelvisComparisons.ovarian},
    {title:'Bexiga · trígono e entrada dos ureteres',structures:[...bladderFemale,'ureteric_orifice_r','ureteric_orifice_l','ureter_r','ureter_l'],relation:'Os dois óstios ureterais marcam cantos superiores do trígono. O colo aponta para a saída urinária. Compare um lado por vez se os ureteres encobrirem o trígono.',missing:'Óstios e trajetória são peças do atlas. Não há animação ou continuidade luminal validada.'},
  ]},
  male:{title:'Pelve masculina · bexiga, próstata e intestino',source:pelvisComparisons.zAnatomy,planes:[
    {title:'Bexiga e próstata em conjunto',structures:['urinary_bladder','prostate','urethra','sigmoid_colon'],relation:'Na vista lateral, procure a próstata logo abaixo da bexiga, envolvendo o trecho inicial da uretra. Anatomicamente, o reto fica atrás da próstata.',missing:'O reto masculino não está segmentado neste acervo. O sigmoide mostrado não é o reto. Compare o desenho de referência, sem sobrepor o acervo feminino.'},
    {title:'Próstata · relação com a uretra',structures:['urinary_bladder','prostate','urethra'],relation:'Isole a uretra para ver o eixo de saída da bexiga, depois retorne ao conjunto e compare o segmento prostático ao restante da uretra.',missing:'A malha não separa zonas prostáticas nem delimita o segmento prostático da uretra.'},
    {title:'Cólon descendente e sigmoide',structures:['jejunum','ascending_colon','transverse_colon','descending_colon','sigmoid_colon'],relation:'Siga o cólon descendente pelo lado esquerdo até o sigmoide. O trajeto anatômico continua no reto na pelve.',missing:'Este acervo permite ver o sigmoide, sem malha do reto nem da junção retossigmoide.',reading:pelvisComparisons.bowel},
    {title:'Ureteres chegando à bexiga',structures:['ureter_r','ureter_l','urinary_bladder','prostate'],relation:'Compare os ureteres antes de alcançarem a parte posterior da bexiga. A uretra é outro tubo: conduz urina para fora, não liga os rins à bexiga.',missing:'O trígono e os óstios ureterais não são isoláveis neste modelo masculino.'},
  ]},
};

export function urinaryJourney(variant:DetailedModelVariant):Plane[] {
  const female=variant==='female';
  return (['r','l'] as const).map(side=>{
    const right=side==='r', direction=right?'direito':'esquerdo';
    return {
      title:'Do rim '+direction+' à bexiga',
      structures:[...(female?['hilum_of_kidney_'+side,'renal_cortex_'+side,'fibrous_capsule_of_kidney_'+side]:['kidney_'+side,'renal_pelvis_'+side]),
        'ureter_'+side,...(female?[...bladderFemale,'ureteric_orifice_'+side]:['urinary_bladder'])],
      relation:'Comece no rim '+direction+' e siga o ureter do mesmo lado em direção à bexiga. O hilo é a região medial de passagem das estruturas do pedículo renal.',
      missing:female?'Córtex, cápsula e hilo são partes, não um rim inteiro. As peças do trajeto não validam continuidade do lúmen.':
        'Veja a pelve renal como referência da saída. O hilo não é uma malha separada. As peças não validam continuidade do lúmen.',
      reading:pelvisComparisons.transport,
    };
  });
}
export const pelvicTerms:Record<string,string>={
  prostate:'Próstata', urethra:'Uretra', urinary_bladder:'Bexiga urinária',rectum:'Reto',
  fundus_of_bladder_dome:'Cúpula da bexiga',fundus_of_bladder_base:'Base da bexiga',
  neck_of_bladder:'Colo da bexiga',trigone_of_bladder:'Trígono vesical',
  ureteric_orifice_r:'Óstio ureteral direito',ureteric_orifice_l:'Óstio ureteral esquerdo',
  body_of_uterus:'Corpo do útero',fundus_of_uterus:'Fundo do útero',cervix_of_uterus:'Colo do útero',
  isthmus_of_uterus:'Istmo do útero',internal_os_of_uterus:'Orifício interno do colo',
  external_os_of_uterus:'Orifício externo do colo',vesico_uterine_pouch:'Escavação vesicouterina',
  vagina:'Vagina',jejunum:'Jejuno',ileum:'Íleo',
};
