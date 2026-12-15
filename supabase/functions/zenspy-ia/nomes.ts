// Nome que não serve pra campanha de fundo de funil no nome do produto, conferido antes de escolher:
// 1. genérico: o nome é só palavra de categoria ("Heated Vest", "Neck Massager"). A busca é de quem quer
//    a categoria, não esse produto, e qualquer loja disputa o clique.
// 2. parecido com um nome muito buscado de outra coisa ("OptiPlax" x Dell OptiPlex): o Google junta as
//    buscas parecidas e a procura medida é, em boa parte, de outro produto.
// Cópia de js/nomes.js do site (a função não importa do site). O teste confere que as duas dão o mesmo resultado.
// Muda as duas juntas.
const ENCHE=new Set(['my','the','a','an','of','for','and','&','pro','plus','max','ultra','mini','lite','x','xl','2','3','4','one','new','original','official','by']);
const GENERICO=new Set(('heated heat vest jacket hoodie socks sock gloves glove blanket scarf hat boots shoes insoles '
  +'solar power bank generator battery light lights lamp flashlight lantern camera cam drone charger fan heater cooler '
  +'massager massage gun neck back knee foot feet hand shoulder brace support posture corrector pillow mattress topper '
  +'cream serum oil oils drops drop gummies gummy tea coffee supplement supplements vitamin vitamins probiotic probiotics '
  +'face skin body lip lips nail nails toe wrinkle anti aging acne scar stretch marks dark spot spots collagen protein powder capsules pills keto diet weight loss fat burner sleep aid hair growth teeth tooth whitening '
  +'kit tool tools knife knives cleaner cleaning vacuum mop filter water air purifier humidifier dehumidifier band bands belt '
  +'mask patch patches spray shampoo brush trimmer shaver razor smart watch ring wireless portable electric led bluetooth '
  +'earbuds headphones speaker phone case stand holder mount glasses sunglasses lens survival food emergency garden hose '
  +'grill pan pot blender juicer scale monitor tracker sensor alarm lock cable adapter translator sugar blood pressure joint '
  +'joints pain relief nerve nerves eye eyes vision hearing ear brain memory focus energy testosterone booster men mens women '
  +'womens kids dog dogs cat cats pet pets baby home car kitchen outdoor travel ice cold hot warm infrared red therapy device '
  +'machine trainer fitness gym yoga mat bottle cup mug bag backpack wallet pen pad charging station tv antenna router '
  +'signal booster security doorbell plug socket strip cord extension').split(' '));
// nomes muito buscados que um produto de afiliado pode imitar sem querer (marca ou linha de produto conhecida)
const FAMOSOS=('optiplex inspiron latitude alienware thinkpad ideapad macbook iphone ipad airpods imac galaxy pixel kindle '
  +'alexa echo roku fitbit garmin gopro xbox playstation nintendo switch dyson roomba ninja vitamix keurig nespresso peloton '
  +'ozempic wegovy mounjaro zepbound saxenda viagra cialis rogaine minoxidil botox tylenol advil ibuprofen ensure centrum '
  +'prevagen nutrafol olaplex cerave neutrogena nivea sonicare waterpik invisalign medicare medicaid tesla starlink '
  +'chatgpt netflix spotify amazon walmart costco').split(' ');
function dist(a: string, b: string): number {
  if(Math.abs(a.length-b.length)>1)return 9;
  const d=Array.from({length:a.length+1},(_: unknown,i: number)=>[i,...Array(b.length).fill(0)]);
  for(let j=1;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return d[a.length][b.length];
}
const pedacos=(n: unknown): string[]=>String(n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9& ]+/g,' ').split(/\s+/).filter(Boolean);
// -> null ou {k:'generico'|'parecido', txt, com?}
export function riscoNome(nome: unknown): { k: "generico" | "parecido"; txt: string; com?: string } | null {
  const p=pedacos(nome);if(!p.length)return null;
  const forte=p.filter(x=>!ENCHE.has(x));
  if(forte.length&&forte.every(x=>GENERICO.has(x)))
    return{k:'generico',txt:'O nome é de categoria, não de um produto: quem busca isso quer qualquer marca, e lojas grandes disputam o clique. Não serve pra campanha no nome do produto.'};
  const tentar=[...forte,p.join('')];
  for(const t of tentar){
    if(t.length<5)continue;
    for(const f of FAMOSOS){
      if(t===f||(f.length>=6&&dist(t,f)<=1))
        return{k:'parecido',com:f,txt:`O nome é igual ou quase igual a “${f}”, que é outra coisa e muito mais buscada: o Google mistura as buscas e a procura medida não é só desse produto.`};
    }
  }
  return null;
}
