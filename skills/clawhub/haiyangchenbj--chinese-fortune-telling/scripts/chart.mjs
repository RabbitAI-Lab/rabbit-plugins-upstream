import { buildBaziFromSolar, getChineseCalendar } from 'cantian-tymext';
import { HeavenStem, LunarDay, SolarTime } from 'tyme4ts';
import { astro } from 'iztro';
import { pathToFileURL } from 'node:url';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const PILLARS = ['年柱', '月柱', '日柱', '时柱'];
const RELATIONS = [
  ['stemCombine',0,['甲己','乙庚','丙辛','丁壬','戊癸']],
  ['branchCombine',1,['子丑','寅亥','卯戌','辰酉','巳申','午未']],
  ['branchClash',1,['子午','丑未','寅申','卯酉','辰戌','巳亥']],
  ['branchHarm',1,['子未','丑午','寅巳','卯辰','申亥','酉戌']],
];
const CYCLES = new Set(Array.from({length:60}, (_,i) => STEMS[i%10]+BRANCHES[i%12]));
const TRIGRAMS = [null,'乾','兑','离','震','巽','坎','艮','坤'];
const LINES = [null,[1,1,1],[1,1,0],[1,0,1],[1,0,0],[0,1,1],[0,1,0],[0,0,1],[0,0,0]];
// Received Zhou Yi order. Rows are upper; columns are lower, both in TRIGRAMS order.
const HEXAGRAM_ORDER = [null,
  [1,10,13,25,44,6,33,12], [43,58,49,17,28,47,31,45],
  [14,38,30,21,50,64,56,35], [34,54,55,51,32,40,62,16],
  [9,61,37,42,57,59,53,20], [5,60,63,3,48,29,39,8],
  [26,41,22,27,18,4,52,23], [11,19,36,24,46,7,15,2],
];
const HEXAGRAM_NAMES = [null,
  ...'乾 坤 屯 蒙 需 讼 师 比 小畜 履 泰 否 同人 大有 谦 豫 随 蛊 临 观 噬嗑 贲 剥 复 无妄 大畜 颐 大过 坎 离 咸 恒 遁 大壮 晋 明夷 家人 睽 蹇 解 损 益 夬 姤 萃 升 困 井 革 鼎 震 艮 渐 归妹 丰 旅 巽 兑 涣 节 中孚 小过 既济 未济'.split(' '),
];
const need = (ok, label) => { if (!ok) throw new TypeError(label); };
const within = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function fields(x, names) {
  need(x && Object.getPrototypeOf(x) === Object.prototype && Object.keys(x).every(k => names.includes(k)), 'invalid_fields');
}
function dateParts(s, lunar=false) {
  const m = typeof s === 'string' && s.length===10 && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  need(m, 'invalid_date');
  const [year,month,day] = m.slice(1).map(Number);
  need(within(year,1901,2099) && within(month,1,12) && within(day,1,lunar?30:31),'invalid_date');
  const stamp = Date.UTC(year,month-1,day);
  need(lunar || new Date(stamp).toISOString().slice(0,10) === s,'invalid_date');
  return {year,month,day,stamp};
}
function dateStr(d) {
  return [String(d.getYear()).padStart(4,'0'),String(d.getMonth()).padStart(2,'0'),String(d.getDay()).padStart(2,'0')].join('-');
}
function solarDate(input) {
  const c = input.calendar;
  need(c==='solar' || c==='lunar','invalid_calendar');
  const d = dateParts(input.date,c==='lunar');
  if (c==='solar') {
    need(input.leapMonth===undefined,'leap_flag_for_solar');
    return input.date;
  }
  need(typeof input.leapMonth==='boolean','missing_leap_flag');
  try {
    const v = LunarDay.fromYmd(d.year,input.leapMonth?-d.month:d.month,d.day);
    return dateStr(v.getSolarDay());
  } catch { throw new TypeError('invalid_lunar_date'); }
}
const shanghai = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function mainlandDst(civil) {
  const label = new Date(civil).toISOString().slice(0,19);
  const matches = [480,540].filter(offset=>{
    const p = Object.fromEntries(shanghai.formatToParts(new Date(civil-offset*60000)).map(x=>[x.type,x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`===label;
  });
  need(matches.length===1,'invalid_or_ambiguous_shanghai_wall_time');
  return matches[0]-480;
}

function timeParts(value) {
  const t = typeof value==='string' && [5,8].includes(value.length) && /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value);
  need(t,'missing_or_invalid_time');
  return t.slice(1).map(v=>Number(v??0));
}
function clock(input, date) {
  const {stamp} = dateParts(date);
  const [h,m,s] = timeParts(input.time);
  const civil = stamp + (h*3600+m*60+s)*1000;
  let offset = 0;
  let dst = 0;
  if (input.solarCorrection !== undefined) {
    fields(input.solarCorrection,['longitude','standardLongitude','dstMinutes','dstRule']);
    const {longitude,standardLongitude,dstRule} = input.solarCorrection;
    need(dstRule===undefined || (dstRule==='shanghai-1986-1991' && standardLongitude===120 && input.solarCorrection.dstMinutes===undefined && within(new Date(civil).getUTCFullYear(),1986,1991)), 'invalid_dst_rule');
    const dstMinutes = dstRule ? mainlandDst(civil) : input.solarCorrection.dstMinutes;
    need([longitude,standardLongitude].every(v=>Number.isFinite(v) && Math.abs(v)<=180) && within(dstMinutes,0,120),'invalid_correction');
    dst=dstMinutes;
    const standard = new Date(civil-dstMinutes*60000);
    const start = Date.UTC(standard.getUTCFullYear(),0,1);
    const yearDays = (Date.UTC(standard.getUTCFullYear()+1,0,1)-start)/86400000;
    const g = 2*Math.PI/yearDays*((standard.getTime()-start)/86400000-0.5);
    const eq = 229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
    const delta = ((longitude-standardLongitude+540)%360)-180;
    offset = Math.round((delta*4+eq-dstMinutes)*60);
  }
  const adjusted = new Date(civil+offset*1000);
  const solar = adjusted.toISOString().slice(0,19);
  dateParts(solar.slice(0,10));
  const hrs = adjusted.getUTCHours();
  const total = hrs*3600+adjusted.getUTCMinutes()*60+adjusted.getUTCSeconds();
  const at = ((total+3600)%7200);
  const boundarySeconds = Math.min(at,7200-at);
  return {solar, hrs, boundarySeconds, offsetSeconds:offset, dstMinutes:dst, mode:input.solarCorrection?'approximate-true-solar':'civil'};
}

function timeConvention(c) {
  const midnightSeconds = Math.abs(Date.parse(c.solar+'Z')-Date.parse(c.solar.slice(0,10)+'T00:00:00Z'))/1000;
  return {time:c.mode,offsetSeconds:c.offsetSeconds,dstMinutes:c.dstMinutes,nearHourBoundary:c.boundarySeconds<=1200,boundarySeconds:c.boundarySeconds,
    nearMidnight:Math.min(midnightSeconds,86400-midnightSeconds)<=1200};
}

function pairRelations(a,b) {
  return RELATIONS.flatMap(([type,k,pairs])=>pairs.includes(a[k]+b[k]) || pairs.includes(b[k]+a[k]) ? [type] : []);
}
function baziCycles(pillars,date,time) {
  const {year,month,day} = dateParts(date);
  const solar = SolarTime.fromYmdHms(year,month,day,...timeParts(time));
  const cycle = solar.getSixtyCycleHour();
  const reference = HeavenStem.fromName(pillars[2].pair[0]);
  function describe(period) {
    const pair=period.getName();
    need(CYCLES.has(pair),'invalid_engine_result');
    const stem=period.getHeavenStem();
    const branch=period.getEarthBranch();
    const tenGod = s=>reference.getTenStar(s).getName();
    return {pair,stemTenGod:tenGod(stem),hiddenStemTenGods:branch.getHideHeavenStems().map(h=>{
      const s=h.getHeavenStem(); return {stem:s.getName(),tenGod:tenGod(s)};
    }),relationsToNatal:pillars.flatMap((p,index)=>{
      const types=pairRelations(p.pair,pair);
      return types.length?[{index,types}]:[];
    })};
  }
  return {convention:'UTC+08:00; Li Chun year; jie month',year:describe(cycle.getYear()),month:describe(cycle.getMonth())};
}
function bazi(input) {
  fields(input,['op','calendar','date','time','leapMonth','sect','gender','solarCorrection','targetDate','targetTime']);
  if (input.targetDate!==undefined) dateParts(input.targetDate);
  if (input.targetTime!==undefined) {
    need(input.targetDate!==undefined,'missing_target_date');
    timeParts(input.targetTime);
  }
  need((input.sect===1 || input.sect===2) && (input.gender===0 || input.gender===1),'invalid_bazi_convention');
  const c = clock(input,solarDate(input));
  const out = buildBaziFromSolar({solarTime:c.solar,sect:input.sect,gender:input.gender});
  const pillars = PILLARS.map(p => ({...out[p],pair:out[p].天干.天干+out[p].地支.地支}));
  need(pillars.every(p=>CYCLES.has(p.pair)),'invalid_engine_result');
  return {system:'bazi',convention:{sect:input.sect,...timeConvention(c)},
    pillars,dayMaster:out.日主,fetalOrigin:out.胎元,fetalBreath:out.胎息,soulPalace:out.命宫,bodyPalace:out.身宫,
    decadeCycles:out.大运.大运,cycleStartAge:out.大运.起运年龄,relations:out.刑冲合会,
    ...(input.targetDate===undefined?{}:{targetCalendar:almanac({date:input.targetDate})}),
    ...(input.targetTime===undefined?{}:{targetCycles:baziCycles(pillars,input.targetDate,input.targetTime)})};
}
function ziwei(input) {
  fields(input,['op','calendar','date','time','leapMonth','gender','fixLeap','dayDivide','algorithm','solarCorrection','targetDate']);
  if (input.targetDate!==undefined) dateParts(input.targetDate);
  need((input.gender===0 || input.gender===1) && typeof input.fixLeap==='boolean' && ['current','forward'].includes(input.dayDivide) && ['default','zhongzhou'].includes(input.algorithm),'invalid_ziwei_convention');
  const c = clock(input,solarDate(input));
  const timeIndex = c.hrs===23?12:Math.floor((c.hrs+1)/2);
  astro.config({dayDivide:input.dayDivide,algorithm:input.algorithm});
  const chart = astro.bySolar(c.solar.slice(0,10),timeIndex,input.gender===1?'男':'女',input.fixLeap,'zh-CN');
  const starList = s => s.map(x=>({name:x.name,brightness:x.brightness||null,transformation:x.mutagen||null}));
  const palaces = chart.palaces.map(p=>({name:p.name,stem:p.heavenlyStem,branch:p.earthlyBranch,body:p.isBodyPalace,
    major:starList(p.majorStars),minor:starList(p.minorStars),other:starList(p.adjectiveStars),decadal:p.decadal}));
  need(palaces.length===12 && new Set(palaces.map(p=>p.branch)).size===12 && palaces.filter(p=>p.body).length===1,'invalid_engine_result');
  const scopes = input.targetDate===undefined ? undefined : chart.horoscope(input.targetDate,0).toJSON();
  return {system:'ziwei',convention:{...timeConvention(c),timeIndex,dayDivide:input.dayDivide,algorithm:input.algorithm,fixLeap:input.fixLeap},
    soul:chart.soul,body:chart.body,fiveElementsClass:chart.fiveElementsClass,palaces,
    ...(scopes===undefined?{}:{targetCycles:{decadal:scopes.decadal,yearly:scopes.yearly,monthly:scopes.monthly,daily:scopes.daily}})};
}
function almanac(input) {
  fields(input,['op','date']);
  const {year,month,day} = dateParts(input.date);
  const x = getChineseCalendar({year,month,day});
  return {system:'almanac',solar:x.公历,lunar:x.农历,sexagenary:x.干支日期,solarTerms:x.节气,traditionalRecommends:x.宜,traditionalAvoids:x.忌};
}
const place = (n,m) => (n-1)%m+1;
const trigramIndex = a=>LINES.findIndex(x=>x?.join('')===a.join(''));
function form(lines) {
  const u=trigramIndex(lines.slice(3)), l=trigramIndex(lines.slice(0,3));
  const number=HEXAGRAM_ORDER[u][l-1];
  need(within(number,1,64),'invalid_engine_result');
  return {upper:TRIGRAMS[u],lower:TRIGRAMS[l],number,name:HEXAGRAM_NAMES[number],lines};
}
function liuyao(input) {
  fields(input,['op','tosses']);
  need(Array.isArray(input.tosses) && input.tosses.length===6 && input.tosses.every(n=>within(n,6,9)),'invalid_liuyao_tosses');
  const lines=input.tosses.map(n=>n%2);
  const movingLines=input.tosses.flatMap((n,i)=>(n===6||n===9)?[i+1]:[]);
  const changed=lines.map((n,i)=>movingLines.includes(i+1)?1-n:n);
  return {system:'liuyao-hexagram',convention:'explicit-six-toss-totals-bottom-first',...form(lines),movingLines,changed:form(changed)};
}
function meihua(input) {
  fields(input,['op','upperNumber','lowerNumber','movingNumber']);
  need([input.upperNumber,input.lowerNumber,input.movingNumber].every(n=>within(n,1,1000000)),'invalid_meihua_numbers');
  const u=place(input.upperNumber,8), l=place(input.lowerNumber,8), mover=place(input.movingNumber,6);
  const lines=[...LINES[l],...LINES[u]];
  const changed=[...lines];
  changed[mover-1]=1-changed[mover-1];
  return {system:'meihua',convention:'explicit-upper-lower-and-moving-numbers',...form(lines),movingLine:mover,changed:form(changed)};
}
function compare(input) {
  fields(input,['op','a','b']);
  need([input.a,input.b].every(p=>Array.isArray(p)&&p.length===4&&p.every(v=>CYCLES.has(v))),'invalid_pillar_list');
  return {system:'bazi-field-comparison',fields:input.a.map((a,i)=>({index:i,a,b:input.b[i],same:a===input.b[i]})),
    crossRelations:input.a.flatMap((a,aIndex)=>input.b.flatMap((b,bIndex)=>{
      const types=pairRelations(a,b);
      return types.length?[{aIndex,bIndex,types}]:[];
    }))};
}
export function dispatch(input) {
  switch(input?.op) {
    case 'bazi': return bazi(input);
    case 'ziwei': return ziwei(input);
    case 'almanac': return almanac(input);
    case 'meihua': return meihua(input);
    case 'liuyao': return liuyao(input);
    case 'compare': return compare(input);
    default: throw new TypeError('unknown_operation');
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  // Cantian reads civil date components via Date getters. Isolate it from host DST gaps.
  // Shanghai history, when explicitly selected, still uses the named Intl zone.
  process.env.TZ='Etc/UTC';
  const known = /^(?:invalid_[a-z_]+|missing_[a-z_]+|leap_flag_for_solar|unknown_operation|input_too_large|argv_not_supported)$/;
  try {
    need(process.argv.length===2,'argv_not_supported');
    let size=0;
    const chunks=[];
    for await (const chunk of process.stdin) {
      size+=chunk.length;
      need(size<=16384,'input_too_large');
      chunks.push(chunk);
    }
    const raw = new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
    process.stdout.write(JSON.stringify(dispatch(JSON.parse(raw)))+'\n');
  } catch (e) {
    process.stderr.write(JSON.stringify({error:known.test(e?.message)?e.message:'invalid_input_or_engine_failure'})+'\n');
    process.exitCode=2;
  }
}
