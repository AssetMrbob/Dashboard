export type ReportRow={kind:"heading"|"bullet"|"paragraph";text:string};

function contentText(value:unknown):string{
  if(typeof value==="string")return value;
  if(Array.isArray(value))return value.map(contentText).join("");
  if(value&&typeof value==="object"){
    const item=value as {text?:unknown;content?:unknown};
    if(typeof item.text==="string")return item.text;
    return contentText(item.content);
  }
  return "";
}

export function reportBlockRows(value:unknown):ReportRow[]{
  if(!Array.isArray(value))return [];
  return value.flatMap((entry):ReportRow[]=>{
    if(!entry||typeof entry!=="object")return [];
    const block=entry as {type?:unknown;content?:unknown;children?:unknown};
    const text=contentText(block.content).trim();
    const kind=block.type==="heading"?"heading":block.type==="bulletListItem"||block.type==="numberedListItem"?"bullet":"paragraph";
    return [...(text?[{kind,text} as ReportRow]:[]),...reportBlockRows(block.children)];
  });
}
