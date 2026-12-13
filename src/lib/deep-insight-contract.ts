import { z } from "zod";

const contexts = ["Efisiensi produksi","Distribusi konten","Kualitas engagement","Retensi Reels","Followers & Akun","Retensi followers","Likes & Akun","Tim & Jam Tayang","Atribusi tim","Audiens & Hashtag","Inbox"] as const;
const labels = new Set(["Views","ER","Likes","Share","Gain","Loss","Net","Total followers","Gain hari itu","Loss hari itu","Net hari itu","Konten ini","Rata-rata KPI","ER agregat","Target ER","Konten lolos","Total interaksi","ER periode","Target","Skip < 3 detik","Rata-rata skip","Waktu tonton","Rata-rata Reels","Likes KPI","Target likes","Likes/video","Capaian","Rata-rata views","Rata-rata reach","Jumlah sampel","Tanpa PIC","Konten KPI","Proporsi","Tercatat","Dibalas","Pending"]);
const labelAllowed=(label:string)=>labels.has(label)||/^(Grafis|Carousel|Reels(?: \/ Video)?|Video|Foto|Image|Story|Single Image|Short Video)(?: · \d{1,5} konten)?$/i.test(label)||/^\d{1,2}[-–]\d{1,2}$|^\d{1,2}\+$/.test(label);
const metric=z.object({label:z.string().max(60).refine(labelAllowed),value:z.string().max(40).regex(/^[\d.,%+−–—\-\s]+(?: dtk)?$/)}).strict();
const section=z.object({index:z.number().int().min(0).max(9),context:z.enum(contexts),metrics:z.array(metric).max(16)}).strict();
export const deepFactsSchema=z.array(section).min(1).max(10).refine(xs=>new Set(xs.map(x=>x.index)).size===xs.length);
export type DeepFacts=z.infer<typeof deepFactsSchema>;
export const deepResultSchema=z.object({sections:z.array(z.object({index:z.number().int().min(0).max(9),interpretation:z.string().min(1).max(1400),recommendations:z.array(z.string().min(1).max(650)).min(1).max(4)}).strict()).min(1).max(10)}).strict();
export type DeepResult=z.infer<typeof deepResultSchema>;
export type DeepReply={ok:true;data:DeepResult;model:string;cached?:boolean}|{ok:false;error:string};

export function prepareDeepFacts(items:{context:string;metrics?:{label:string;value:string}[];comparison?:{label:string;display:string}[]}[]):DeepFacts {
  const candidates=items.slice(0,10).flatMap((item,index)=>{
    const context=z.enum(contexts).safeParse(item.context);
    if(!context.success)return [];
    const all=[...(item.metrics??[]),...(item.comparison??[]).map(m=>({label:m.label,value:m.display}))];
    const seen=new Set<string>();
    const metrics=all.flatMap(m=>{
      const parsed=metric.safeParse({label:m.label,value:m.value});
      if(!parsed.success||seen.has(m.label))return [];
      seen.add(m.label);return [parsed.data];
    }).slice(0,16);
    return metrics.some(m=>/\d/.test(m.value))?[{index,context:context.data,metrics}]:[];
  });
  return candidates;
}

export function validateDeepResult(value:unknown,facts:DeepFacts):DeepResult|null {
  const result=deepResultSchema.safeParse(value);
  if(!result.success)return null;
  const expected=facts.map(s=>s.index).sort((a,b)=>a-b);
  const actual=result.data.sections.map(s=>s.index).sort((a,b)=>a-b);
  return JSON.stringify(expected)===JSON.stringify(actual)?result.data:null;
}
