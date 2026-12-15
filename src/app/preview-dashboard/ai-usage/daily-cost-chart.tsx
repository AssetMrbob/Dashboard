"use client";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltipContent, type TipItem } from "@/components/ui/chart";
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
const config = { value: { label: "Biaya", color: "var(--s3-chart)" } };
export function DailyCostChart({ data }: { data: { date: string; value: number }[] }) {
  return <div role="img" aria-label="Biaya harian OpenAI dalam USD. Angka tersedia di Rincian biaya.">
    <ChartContainer config={config} style={{ height: 180 }} className="min-w-0">
      <BarChart data={data} margin={{ top:8,right:8,left:0,bottom:2 }} barCategoryGap="35%">
        <CartesianGrid vertical={false}/>
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={18} tick={{fontSize:11,fill:"var(--s3-muted)"}}/>
        <YAxis width={62} tickLine={false} axisLine={false} tickCount={4} allowDecimals domain={[(min:number)=>Math.min(0,min),(max:number)=>Math.max(0,max)||0.01]} tickFormatter={(v:number)=>usd.format(v)} tick={{fontSize:11,fill:"var(--s3-muted)"}}/>
        <ReferenceLine y={0} stroke="var(--s3-border)"/>
        <Tooltip cursor={{fill:"var(--s3-soft)"}} content={({active,payload,label})=><ChartTooltipContent active={active} payload={payload as unknown as TipItem[]} label={String(label??"")} valueFormatter={v=>usd.format(Number(v))}/>}/>
        <Bar dataKey="value" fill="var(--s3-chart)" maxBarSize={28} radius={[4,4,0,0]} isAnimationActive={false}>
          {data.map(row=><Cell key={row.date} fill={row.value<0?"var(--s3-warn)":"var(--s3-chart)"}/>)}
        </Bar>
      </BarChart>
    </ChartContainer>
  </div>;
}
