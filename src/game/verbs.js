import { text } from '../text/catalog.js';

// These legacy IDs are stable action tokens, never editable labels.
export const VERBS=Object.freeze([
  {id:'Dar',textId:'verb.dar'},{id:'Recoger',textId:'verb.recoger'},{id:'Usar',textId:'verb.usar'},
  {id:'Abrir',textId:'verb.abrir'},{id:'Mirar',textId:'verb.mirar'},{id:'Empujar',textId:'verb.empujar'},
  {id:'Cerrar',textId:'verb.cerrar'},{id:'Hablar',textId:'verb.hablar'},{id:'Tirar',textId:'verb.tirar'}
]);
const references=new Map(VERBS.map(v=>[v.id,v.textId]));
export const verbLabel=id=>text(references.get(id));
