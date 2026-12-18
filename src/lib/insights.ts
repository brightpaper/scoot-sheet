/**
 * "Why follow up" as a call guide for the Marketing Executive, from the party's bills:
 * why this call matters, how to open, what to talk about, what to ask, what not to say,
 * and how to close. Lines in quotes are meant to be spoken, warm and positive, so the
 * party enjoys the call. Our rate is never raised with the party (they would use it to
 * push the price down); a rate rise only shows up as an internal "check before calling".
 * Judgements use KG.
 */
import { fmtKg, fmtMT, MONTHS_SHORT } from './format';

export interface InsightBill {
  date: string; // yyyy-mm-dd
  bill: string;
  item: string;
  grade: string;
  qty: number;
  amt: number;
}

export interface InsightInput {
  bills: InsightBill[];
  refMonth: number; // the month being worked (its previous months are complete)
  cyFyStart: number; // month key of April this FY
  lyFyStart: number;
  dataEnd: number; // last month that has any sale data in the sheet
  owner?: string; // party owner, for the greeting
  caller?: string; // Marketing Executive making the call
  company?: string; // Bright Paper / Shri Jay Ambe Enterprises
}

export interface CallGuide {
  /** one line: what kind of call this is */
  mood: string;
  why: string[];
  open: string;
  talk: string[];
  ask: string[];
  avoid: string[];
  close: string;
}

const mk = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const MON = (k: number) => MONTHS_SHORT[((k % 12) + 12) % 12];
const span = (a: number, b: number) => (a === b ? MON(a) : `${MON(a)}–${MON(b)}`);
const pct = (cy: number, ly: number) => Math.round(((cy - ly) / ly) * 100);
/** big quantities in MT, small ones in KG — easier to say on a call */
const amount = (kg: number) => (kg >= 1000 ? fmtMT(kg) : fmtKg(kg));
const dmy = (iso: string) => iso.split('-').reverse().join('/');
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
/** "ASHUTOSH JAIN" -> "Ashutosh ji"; "SAGAR BHAI" -> "Sagar bhai" */
function greetName(owner?: string): string {
  const w = String(owner || '').trim().split(/[\s,]+/).filter(Boolean);
  if (!w.length || /^\d+$/.test(w[0])) return 'Sir';
  if (w[1] && /^(BHAI|JI|SIR|SETH)$/i.test(w[1])) return `${title(w[0])} ${w[1].toLowerCase()}`;
  return `${title(w[0])} ji`;
}

/** The quality in plain words, without the mill: "CP 16 BF 120 GSM VARUDI NATURAL" -> "CP 16 BF 120 GSM" */
export function specOf(name: string): string {
  const t = String(name || '').toUpperCase();
  const kind = (t.match(/^(CP|DB|FBB|WB|GB|GD|SBS)\b/) || [])[1] || '';
  const bf = (t.match(/(\d+)\s*BF/) || [])[1];
  const gsm = (t.match(/(\d+)\s*GSM/) || [])[1];
  if (!gsm) return '';
  return [kind, bf ? `${bf} BF` : '', `${gsm} GSM`].filter(Boolean).join(' ');
}
const specKey = (b: InsightBill) => specOf(b.grade || b.item) || String(b.grade || b.item).toUpperCase().trim();
const qualityKey = (b: InsightBill) => String(b.grade || b.item).toUpperCase().split(/[^A-Z0-9.]+/).filter(Boolean).sort().join(' ');

function group(bills: InsightBill[], keyOf: (b: InsightBill) => string) {
  const m = new Map<string, { qty: number; amt: number; label: string }>();
  for (const b of bills) {
    const k = keyOf(b);
    const x = m.get(k) ?? { qty: 0, amt: 0, label: b.grade || b.item };
    x.qty += b.qty; x.amt += b.amt;
    m.set(k, x);
  }
  return m;
}

export function callGuide(x: InsightInput): CallGuide {
  const who = greetName(x.owner);
  const me = x.caller ? title(x.caller) : '';
  const co = /^sjae$/i.test(x.company || '') ? 'Shri Jay Ambe' : x.company || 'Bright Paper';
  const hello = me ? `"Namaste ${who}, main ${me}, ${co} se bol raha hoon.` : `"Namaste ${who}, ${co} se bol raha hoon.`;
  const bills = x.bills.filter((b) => b.date && (b.qty || b.amt));
  const thisMon = MON(x.refMonth);

  // ---------- no bills at all: an introduction call ----------
  if (!bills.length) {
    return {
      mood: 'Naya contact — apna introduction do',
      why: ['Is party ka abhi tak koi bill nahi hai. Har regular customer ek achhi pehli call se hi bana hai.'],
      open: `${hello} Hum aapke area mein kaafi units ko kraft paper aur duplex board supply karte hain — socha aapse bhi milna chahiye."`,
      talk: ['Samjho wo kya banate hain, kaunsa paper use karte hain aur mahine mein kitna.', '"Hum samples bhej dete hain, aap khud quality check kar lijiye."'],
      ask: ['"Aap zyada kaunsa grade aur GSM use karte ho?"', '"Aapke liye sabse zaroori kya hai — quality, delivery time ya payment terms?"'],
      avoid: ['Pehli call pe rate ki baat mat karo; pehle unki zaroorat samjho.'],
      close: '"Is hafte aapke main grade ke samples bhej doon?"',
    };
  }

  // ---------- numbers ----------
  const end = Math.min(x.refMonth - 1, x.dataEnd); // last complete month with data
  const shift = x.cyFyStart - x.lyFyStart;
  const n = end - x.cyFyStart + 1;
  const qtyIn = (from: number, to: number) => bills.reduce((a, b) => { const k = mk(b.date); return k >= from && k <= to ? a + b.qty : a; }, 0);
  const inRange = (from: number, to: number) => bills.filter((b) => { const k = mk(b.date); return k >= from && k <= to; });
  const cy = n > 0 ? qtyIn(x.cyFyStart, end) : 0;
  const ly = n > 0 ? qtyIn(x.lyFyStart, end - shift) : 0;
  const trend = ly > 0 ? pct(cy, ly) : cy > 0 ? 100 : 0;
  const recent = [end - 2, end - 1, end].map((k) => ({ k, q: qtyIn(k, k) }));
  const nil = recent.filter((m) => m.q === 0);
  const lost = nil.length === recent.length;
  const lastDate = bills.map((b) => b.date).sort().pop()!;
  const nextLy = qtyIn(x.refMonth - 12, x.refMonth - 12);
  const lyFull = qtyIn(x.lyFyStart, x.lyFyStart + 11);
  const bestLy = Array.from({ length: 12 }, (_, i) => x.lyFyStart + i).map((k) => ({ k, q: qtyIn(k, k) })).sort((a, b) => b.q - a.q)[0];
  const nextIsPeak = nextLy > 0 && bestLy.k === x.refMonth - 12;

  const cyB = n > 0 ? inRange(x.cyFyStart, end) : [];
  const lyB = n > 0 ? inRange(x.lyFyStart, end - shift) : [];
  const cySpec = group(cyB, specKey), lySpec = group(lyB, specKey);
  const main = [...(cySpec.size ? cySpec : group(inRange(end - 11, end), specKey)).values()].sort((a, b) => b.qty - a.qty)[0];
  const mainName = main ? (specOf(main.label) || main.label) : 'aapka regular grade';
  const stopped = [...lySpec].filter(([k, v]) => !cySpec.has(k) && v.qty >= Math.max(200, ly * 0.03)).sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 2).map(([k, v]) => specOf(v.label) || k);
  const lyQ = group(lyB, qualityKey), cyQ = group(cyB, qualityKey);
  const dearer = [...lyQ].flatMap(([k, l]) => {
    const c = cyQ.get(k);
    if (!c || l.qty < Math.max(500, ly * 0.1) || !c.qty || c.qty >= l.qty * 0.8) return [];
    const up = Math.round(((c.amt / c.qty) / (l.amt / l.qty) - 1) * 100);
    return up >= 5 ? [{ name: specOf(l.label) || l.label, up }] : [];
  }).sort((a, b) => b.up - a.up)[0];

  const why: string[] = [], talk: string[] = [], ask: string[] = [];
  const avoid: string[] = ['Rate se baat shuru mat karo. Party khud rate bole toh suno, note karo aur bolo "check karke batata hoon".'];
  const year = n > 0 ? `${span(x.cyFyStart, end)}: is saal ${amount(cy)}, pichhle saal ${amount(ly)}` : '';
  const nextLine = nextLy > 0 ? `Pichhle ${thisMon} mein inhone ${amount(nextLy)} liya tha${nextIsPeak ? ' — saal ka sabse bada mahina' : ''}.` : '';

  let mood: string, open: string, close: string;

  if (lost) {
    // ---------- no order for 3 months: reconnect ----------
    mood = 'Reconnect — party chup ho gayi hai';
    why.push(`${dmy(lastDate)} ke baad koi order nahi aaya.${lyFull > 0 ? ` Pichhle saal inhone humse ${amount(lyFull)} liya tha — inhe wapas laana zaroori hai.` : ''}`);
    if (nextLine) why.push(nextLine + ' Wapas judne ka yahi sahi time hai.');
    open = `${hello} Kaafi time ho gaya baat kiye — socha aapka aur kaam ka haal-chaal pooch loon."`;
    talk.push('Pehle personal baat karo — order se pehle unke kaam aur market ka haal poochho.');
    talk.push(`Achhe din yaad dilao: "Hum aapko ${mainName} regular dete the — umeed hai aapko achha laga tha."`);
    if (stopped.length) talk.push(`Batao ki ${list(stopped)} bhi jab chahiye tab de sakte hain.`);
    ask.push('"Aajkal kaam thoda slow hai, ya abhi kahin aur se paper le rahe ho?"');
    ask.push('"Hamari taraf se koi kami rahi ho — quality, delivery ya late — toh zaroor batao, theek karenge."');
    ask.push(`"${thisMon} ka kya plan hai?"`);
    avoid.push('Order band hone ki shikayat mat karo; unke liye wapas aana aasaan banao.');
    close = `"Main ${mainName} aapke liye ready rakhta hoon — ${thisMon} mein chhota sa trial order bhi de do toh phir se shuru karte hain."`;
  } else if (nil.length) {
    // ---------- one or two empty months: gentle check-in ----------
    const gap = list(nil.map((m) => MON(m.k)));
    mood = `Halki si check-in call — ${gap} mein order nahi aaya`;
    if (year) why.push(`${trend >= -10 ? 'Saal achha chal raha hai' : 'Is saal business thoda kam hai'} (${year}), par ${gap} mein kuch nahi aaya.`);
    if (nextLine) why.push(nextLine + ' Abhi ek friendly call se ye order pakka ho sakta hai, kisi aur ke lene se pehle.');
    open = `${hello} Is saal ke business ke liye bahut dhanyavaad. ${gap} mein aapka order nahi dikha — bas poochna tha sab theek hai na?"`;
    talk.push(`Unki tareef karo: "${mainName} aapke yahan regular ja raha hai — ye hamare liye bahut maayne rakhta hai."`);
    if (nextLy > 0) talk.push(`${thisMon} saath mein plan karo: "Pichhle ${thisMon} aapko lagbhag ${amount(nextLy)} laga tha — is baar bhi utna plan kar lein?"`);
    if (stopped.length) talk.push(`Yaad dilao ki ${list(stopped)} bhi hai, jo wo pehle lete the.`);
    ask.push(`"${gap} mein kaam slow tha, ya stock pada hua hai?"`);
    ask.push(`"${thisMon} mein ${mainName} kitna lagega, aur kab tak chahiye?"`);
    ask.push('"Delivery ya quality mein hum kuch aur achha kar sakte hain kya?"');
    close = `"Aapka ${thisMon} ka maal${nextLy > 0 ? ` (lagbhag ${amount(nextLy)})` : ''} ready rakhta hoon — ${thisMon} ke pehle hafte ke liye book kar doon?"`;
  } else if (trend < -10) {
    // ---------- buying, but less: win back the share ----------
    mood = 'Apna share wapas lo — party kam le rahi hai';
    why.push(`Abhi bhi humse le rahe hain, par kam (${year}, ${trend}%). Rishta zinda hai — baaki maal kahin aur ja raha hai.`);
    if (stopped.length) why.push(`${list(stopped)} humse lena band kar diya hai.`);
    if (nextLine) why.push(nextLine);
    open = `${hello} Humare saath bane rehne ke liye dhanyavaad. Aapki requirement achhe se samajhna chahta tha, taaki poora kaam hum sambhal sakein."`;
    talk.push('Unke kaam mein interest dikhao: kaunse job chal rahe hain, koi naye customer?');
    talk.push(`"Hum aapki ${mainName} ki poori requirement supply karna chahte hain, sirf thoda sa nahi."`);
    if (stopped.length) talk.push(`"Aap pehle humse ${stopped[0]} lete the — jab chahiye tab phir se de sakte hain."`);
    ask.push(`"Mahine mein ${mainName} total kitna lagta hai?"`);
    ask.push('"Quality ya delivery mein koi baat thi kya, jiski wajah se order baant diya?"');
    ask.push(`"${thisMon} ka kya plan hai?"`);
    close = `"${thisMon} ki poori requirement hum sambhal lete hain — quantity abhi note kar loon?"`;
  } else if (ly === 0 && cy > 0) {
    // ---------- new this year: build the relationship ----------
    mood = 'Naya account — rishta mazboot karo';
    why.push(`Is saal humse lena shuru kiya hai (${span(x.cyFyStart, end)} mein ${amount(cy)}). Shuru ke mahine hi tay karte hain ki party tikegi ya nahi.`);
    open = `${hello} Is saal humein chunne ke liye dhanyavaad — poochna tha hamara maal aapke yahan kaisa chal raha hai."`;
    talk.push(`${mainName} pe sachcha feedback maango — quality, packing, delivery time.`);
    talk.push('Batao ki koi bhi dikkat ho toh kisse baat karein, taaki unhe lage unka dhyan rakha ja raha hai.');
    ask.push('"Maal aapki machine pe kaisa chal raha hai?"');
    ask.push('"Aur kaunse grade use karte ho jo hum bhi de sakte hain?"');
    ask.push(`"${thisMon} mein kya lagega?"`);
    close = `"Hum aapke saath aage badhna chahte hain — ${thisMon} ka order plan kar loon?"`;
  } else {
    // ---------- steady or growing: thank and grow ----------
    mood = trend > 10 ? 'Badhta hua account — shukriya bolo aur aur badhao' : 'Steady account — rishta garam rakho aur badhao';
    if (year) why.push(`${trend > 10 ? `Business ${trend}% badha hai` : 'Business steady chal raha hai'} (${year}). Khush customer ko badhana sabse aasaan hota hai.`);
    if (nextLine) why.push(nextLine + ' Pehle se book kar lo.');
    open = `${hello} Is saal ke business ke liye bahut dhanyavaad — aapke saath kaam karke bahut achha laga."`;
    talk.push(`Unki tareef karo: "${mainName} aapke yahan regular ja raha hai — bharose ke liye dhanyavaad."`);
    if (nextLy > 0) talk.push(`${thisMon} saath mein plan karo: "Pichhle ${thisMon} aapko lagbhag ${amount(nextLy)} laga tha — is baar bhi utna ready rakhein?"`);
    talk.push('Naye job ya customer ke baare mein poochho — har naya job ek naya grade supply karne ka mauka hai.');
    ask.push(`"${thisMon} mein ${mainName} kitna lagega?"`);
    ask.push('"Koi aur grade ya GSM bahar se lete ho jo hum bhi de sakte hain?"');
    ask.push('"Delivery mein hum kuch aur achha kar sakte hain kya?"');
    close = `"Aapka ${thisMon} ka maal ready rakhta hoon — abhi book kar doon?"`;
  }

  // internal only: never said to the party
  if (dearer) avoid.push(`Andar ki baat: ${dearer.name} pe hamara rate pichhle saal se ${dearer.up}% zyada hai aur party ne kam liya — call se pehle owner se rate check kar lo.`);

  return { mood, why, open, talk, ask, avoid, close };
}
