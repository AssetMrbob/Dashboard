import Image from "next/image";

type BrandLogoProps={className?:string;theme?:"light"|"dark";compact?:boolean};
export function BrandLogo({className="",theme,compact=false}:BrandLogoProps){
 const image={width:96,height:96,alt:"Mr.BOB Super Seru!",unoptimized:true};
 if(compact)return <Image {...image} src="/icon.svg" className={"shrink-0 object-contain "+className}/>;
 if(theme)return <Image {...image} src={"/logo-mrbob-"+theme+".png"} className={"shrink-0 object-contain "+className}/>;
 return <span className={"inline-grid shrink-0 place-items-center "+className}><Image {...image} src="/logo-mrbob-light.png" className="size-full object-contain dark:hidden"/><Image {...image} src="/logo-mrbob-dark.png" className="hidden size-full object-contain dark:block"/></span>;
}
