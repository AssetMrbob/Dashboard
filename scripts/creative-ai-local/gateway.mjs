import http from "node:http"; import { SECRET, sessionOf, people } from "./lib.mjs"; import { createHmac } from "node:crypto";
const byId=Object.fromEntries(Object.entries(people).map(([n,i])=>[i,n]));
const verify=(t)=>{const [h,p,s]=(t||"").split(".");if(!s||createHmac("sha256",SECRET).update(h+"."+p).digest("base64url")!==s)return null;return JSON.parse(Buffer.from(p,"base64url"))};
http.createServer((q,r)=>{const u=new URL(q.url,"http://x");
 if(u.pathname.startsWith("/auth/v1")){const c=verify((q.headers.authorization||"").replace("Bearer ",""));
  if(u.pathname.endsWith("/user")){if(!c?.sub){r.writeHead(401,{"content-type":"application/json"});return r.end('{"code":401,"msg":"bad"}')}r.writeHead(200,{"content-type":"application/json"});return r.end(JSON.stringify(sessionOf(byId[c.sub]).user))}
  r.writeHead(204);return r.end()}
 const h={...q.headers,host:"127.0.0.1:54331"};delete h.apikey;
 const p=http.request({host:"127.0.0.1",port:54331,method:q.method,path:q.url.replace("/rest/v1",""),headers:h},(x)=>{r.writeHead(x.statusCode,x.headers);x.pipe(r)});p.on("error",()=>{r.writeHead(502);r.end()});q.pipe(p)
}).listen(54321,"127.0.0.1");
