// .zip sem compressão (método "store"), feito no navegador, pra quem sobe a página arrastando num serviço
// de hospedagem grátis (Cloudflare Drop aceita .zip). Sem biblioteca: cabeçalho local, diretório central e fim.
let T=null;
function crc32(b){
  if(!T){T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}}
  let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&0xFF]^(c>>>8);
  return(c^0xFFFFFFFF)>>>0;
}
// arquivos: [[nome, texto ou Uint8Array]] -> Uint8Array do .zip
export function zipar(arquivos,data=new Date()){
  const enc=new TextEncoder(),loc=[],cen=[];let off=0;
  const dt=((data.getHours()<<11)|(data.getMinutes()<<5)|(data.getSeconds()>>1))&0xFFFF;
  const dd=(((data.getFullYear()-1980)<<9)|((data.getMonth()+1)<<5)|data.getDate())&0xFFFF;
  for(const[nome,cont]of arquivos){
    const nm=enc.encode(nome),d=typeof cont==='string'?enc.encode(cont):cont,crc=crc32(d);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);
    h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);
    h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    loc.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);
    c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);
    c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nm);
    off+=30+nm.length+d.length;
  }
  const tamCen=cen.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,arquivos.length,true);e.setUint16(10,arquivos.length,true);
  e.setUint32(12,tamCen,true);e.setUint32(16,off,true);
  const partes=[...loc,...cen,new Uint8Array(e.buffer)],out=new Uint8Array(partes.reduce((a,x)=>a+x.length,0));
  let p=0;for(const x of partes){out.set(x,p);p+=x.length}
  return out;
}
