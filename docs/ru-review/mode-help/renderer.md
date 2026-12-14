# Renderer reference

This is the prototype helper from the local 0.15.1 renderer. The JSX runtime and local aliases belong to that bundle. See the parent README for the data contract.

```js
function ruModeLabels(key, id) {
  const guide=ruModeData[key];
  return guide && Object.hasOwn(guide.labels || {},id) ? guide.labels[id] : undefined;
}
function ruModeReady(item) {
  if (!Object.hasOwn(ruModeData,item.key) || item.redacted) return false;
  const guide=ruModeData[item.key];
  if(guide.ids && (guide.fingerprint!==Rn(item.description??"") ||
      !item.options || guide.ids.length!==item.options.length || item.options.some(id=>!Object.hasOwn(guide.options,id)))) return false;
  return true;
}
function ruModeCard(key, current, supplied) {
  const info=ruModeData[key];
  const choices=supplied || Object.keys(info.options).map(value=>({value,label:Nn("ru",key,value)}));
  const long=choices.length>5;
  const span=(cls,children)=>X.jsx("span",{className:cls,children});
  let note=info.note;
  const rows=choices.map(({value:id,label})=>{
    const active=info.multi ? Array.isArray(current)&&current.includes(id) : current===id;
    const desc=info.options[id] ?? (key==="studio.fontSize" ? "Размер шрифта в пунктах." : "Запускать выбранную оболочку терминала.");
    return X.jsxs("span",{className:"ru-memory-row","data-active":active?"yes":undefined,"data-id":id,children:[
      span("ru-memory-label",[label,active?span("ru-memory-active",info.multi?"№ "+(current.indexOf(id)+1):"Выбрано"):null]),
      span("ru-memory-body",desc)
    ]},id);
  });
  return X.jsxs("span",{className:"ru-memory-guide","data-help-key":key,"data-long":long?"yes":undefined,children:[
    span("ru-memory-title", info.title),
    note && long ? span("ru-memory-note",note):null,
    ...rows,
    note && !long ? span("ru-memory-note",note):null,
    span("ru-memory-key",key.startsWith("studio.")?"Настройки Studio":key)
  ]});
}

```
