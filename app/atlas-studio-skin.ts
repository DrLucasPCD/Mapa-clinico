// The optional, independently framed DBCLS asset is never overlaid on the
// teaching model or the Z-Anatomy musculature. No asset, no comparison link.
const skinAsset=import.meta.glob<string>('./assets/bodyparts3d-skin.glb',{eager:true,query:'?url',import:'default'});
export const standaloneSkinUrl=skinAsset['./assets/bodyparts3d-skin.glb'];
