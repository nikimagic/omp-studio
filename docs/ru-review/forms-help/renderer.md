# Renderer reference

This is the prototype helper from the local 0.15.1 renderer. The JSX runtime and local aliases belong to that bundle. See the parent README for the data contract.

```js
// Loaded in the SettingsView chunk. Only known option IDs and static captions reach this helper.
function ruFormCard(id, selected, opts, lead, dynamic) {
  const spec = ruFormTexts[id];
  const span = (cls,children) => X.jsx("span",{className:cls,children});
  const names = opts || Object.keys(spec.options).map(value=>({value,label:value}));
  const lines=names.map(({value,label,note})=>{
    const active=selected!==undefined && selected===value;
    const desc=Object.hasOwn(spec.options,value)?spec.options[value]:note||"Описание этого варианта отсутствует.";
    return X.jsxs("span",{className:"ru-memory-row","data-active":active?"yes":undefined,children:[
      span("ru-memory-label",[label,active?span("ru-memory-active","Выбрано"):null]),
      span("ru-memory-body",desc)
    ]},value);
  });
  return X.jsxs("span",{className:"ru-memory-guide ru-form-guide","data-form-help":id,children:[
    span("ru-memory-title",spec.title),
    lead?span("ru-form-lead",lead):null,
    dynamic?span("ru-form-detail",dynamic):null,
    spec.note?span("ru-memory-note",spec.note):null,
    ...lines
  ]});
}
function RuFieldHelp({caption,id,selected,options,original,extra}) {
  if(useGuideLocale()!=="ru") return original??caption??null;
  const tip=X.jsx(n,{children:ruFormCard(id,selected,options,extra)});
  return X.jsxs(X.Fragment,{children:[
    caption==null?null:X.jsx("span",{className:"ui-info-lead",children:caption}),
    X.jsx("span",{className:"ru-form-anchor","data-ruguide":id,onClick:event=>{event.preventDefault();event.stopPropagation()},children:tip})
  ]});
}
function ruCaption(caption,id,selected,options,original,extra){
  return X.jsx(RuFieldHelp,{caption,id,selected,options,original,extra});
}
function RuModelsLabel({caption,custom}){
  if(useGuideLocale()!=="ru")return caption;
  const chip=(name,id)=>X.jsx("span",{className:"ru-form-chip",children:ruCaption(name,id)},id);
  return X.jsxs("span",{className:"ru-model-help",children:[
    custom?chip(caption,"models"):caption,custom?chip("Тип","modelKind"):null,
    chip("Возможности","modelFlags"),chip("Лимиты","modelLimits")
  ]});
}
function ruRoleWrap(name) {
  return name.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[_-])/).flatMap((piece,index)=>
    index===0 ? [piece] : [X.jsx("wbr",{},index),piece]);
}
function roleDetails(role,hint,original) {
  if(hint===null)return ruFormCard("customRole");
  const builtIn=Object.hasOwn(ruRoleNotes,role);
  const purpose=builtIn?ruRoleNotes[role]:original;
  const desc=gt(role)+" — "+(builtIn?purpose[0].toLowerCase()+purpose.slice(1):purpose);
  if(["image","web","speech","dictation"].includes(role))
    return ruFormCard("role",undefined,[{value:"Основная модель",label:"Выбор сервиса"},{value:"Резерв",label:"Резерв"}],desc);
  return ruFormCard("role",undefined,undefined,desc);
}
function ruPluginHelp(schema, original, isSet, current) {
  const options=[];
  if(schema.enum?.length && schema.type!=="boolean"){
    const labels=schema.enum.map(ko);
    options.push("Варианты — "+labels.join(", ")+".");
    if(labels.includes(ko(current)))options.push("Выбрано — "+ko(current)+".");
    if(schema.default!==undefined&&labels.includes(ko(schema.default)))options.push("По умолчанию — "+ko(schema.default)+".");
  }else if(schema.type==="boolean")options.push(current===true?"Включено.":"Выключено.");
  if(isSet)options.push("Задано собственное значение.");
  const kind=schema.enum?.length||schema.type==="boolean"?"Выбор":"Поле ввода";
  return ruFormCard("pluginSetting",undefined,[kind,"Сброс"].map(value=>({value,label:value})),original,options.join(" "));
}

```
