import { ScriptDocumentLoader } from "./document-loader";
export const metadata = { title: "Script Editor", robots: { index: false, follow: false } };
export default async function ScriptPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tema?:string;mode?:string}>}){
 const [{id},sp]=await Promise.all([params,searchParams]);
 return <ScriptDocumentLoader id={id} sp={sp}/>;
}
