import fs from 'fs'; globalThis.window=globalThis; await import('../src/old/core.js'); const {Mountain}=await import('../src/mountain.js');
const b=fs.readFileSync('data/mountain.bin'); const M=new Mountain(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
console.log(M.runs.filter(r=>/park|cross|apoc|jump|fun/i.test(r.name)).map(r=>[r.name,r.grade,r.len|0,r.p[0].map(Math.round),r.p.at(-1).map(Math.round),(M.h(...r.p[0])-M.h(...r.p.at(-1)))|0,'w '+Math.max(...r.w).toFixed(0)].join(' ')).join('\n'));
const l=M.lifts.find(l=>l.name==='Snow Park');console.log('lift',l.a,l.b,l.len|0,M.h(...l.a)|0,M.h(...l.b)|0);
const ux=(l.a[0]-l.b[0])/l.len,un=(l.a[1]-l.b[1])/l.len; // downhill
for(const off of [-90,-75,-60,-45,-30,-20,20,30,45,60,75,90]){let s='',tree=0,home=0;for(let d=0;d<=l.len;d+=60){const x=l.b[0]+ux*d-un*off,n=l.b[1]+un*d+ux*off;M.base(x,n);const st=-(M.gx*ux+M.gn*un),cr=(M.gx*-un+M.gn*ux);s+=`${(st*100)|0}/${(cr*100)|0}(${M.sd(x,n).toFixed(0)}) `;tree=Math.max(tree,M.density(x,n));if(M.home(x,n))home++}console.log(off,'slope/cross(to piste)',s,'trees',tree.toFixed(2),home?'HOUSE':'')}
