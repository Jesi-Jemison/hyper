export const zone = 'Australia/Sydney';
export const dateKey = (value = new Date()) => new Intl.DateTimeFormat('sv-SE', {timeZone: zone}).format(value);
export const shift = (day, count) => {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};
export const format = (day, options = {dateStyle:'medium'}) => day
  ? new Intl.DateTimeFormat('en-AU', {...options, timeZone:'UTC'}).format(new Date(day + 'T12:00:00Z')) : '—';
export const startWeek = day => shift(day, -((new Date(day + 'T12:00Z').getUTCDay() + 6) % 7));
export const period = (day, view) => {
  if (view === 'day') return [day, day];
  if (view === 'agenda') return [day,shift(day,29)];
  if (view === 'week') return [startWeek(day), shift(startWeek(day), 6)];
  const year = Number(day.slice(0,4)), month = Number(day.slice(5,7));
  if (view === 'year') return [year+'-01-01', year+'-12-31'];
  if (view === 'quarter') {
    const first = Math.floor((month-1)/3)*3;
    return [new Date(Date.UTC(year,first,1)).toISOString().slice(0,10),new Date(Date.UTC(year,first+3,0)).toISOString().slice(0,10)];
  }
  return [day.slice(0,7)+'-01', new Date(Date.UTC(year,month,0)).toISOString().slice(0,10)];
};
export function birthday(person, year) {
  if (!person.birthday) return '';
  const monthDay = person.birthday.slice(-5);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return year+'-'+(monthDay === '02-29' && !leap ? '02-28' : monthDay);
}
export function nextBirthday(person, day) {
  const year = Number(day.slice(0,4));
  const thisYear = birthday(person, year);
  return thisYear && (thisYear >= day ? thisYear : birthday(person, year+1));
}
export function occurrences(records, from, to) {
  const result = [];
  for (const record of records) {
    if (record.archived) continue;
    if (record.kind === 'person') {
      for (let year = Number(from.slice(0,4)); year <= Number(to.slice(0,4)); year++) {
        const day = birthday(record,year);
        if (day >= from && day <= to) result.push({...record, date:day, title:record.title+'’s birthday', category:'Birthday'});
      }
      continue;
    }
    if (!['event','celebration','concert','astrology'].includes(record.kind)) continue;
    if (record.repeat === 'Weekly') {
      const days = Math.max(0, Math.ceil((Date.parse(from)-Date.parse(record.date))/604800000));
      for (let day = shift(record.date,days*7); day <= to; day = shift(day,7)) {
        if (day >= from) result.push({...record,date:day});
      }
    } else if (record.date <= to && (record.endDate || record.date) >= from) {
      result.push(record);
    }
  }
  return result.sort((a,b) => a.date.localeCompare(b.date) || (a.time||'').localeCompare(b.time||'') || a.title.localeCompare(b.title));
}
export const cents = value => {
  const match = String(value).trim().match(/^(-?)(\d{1,8})(?:\.(\d{1,2}))?$/);
  if (!match) throw new Error('Use a dollar amount with up to two decimal places.');
  return (match[1] ? -1 : 1) * (Number(match[2])*100 + Number((match[3]||'').padEnd(2,'0')));
};
export const total = (expenses, basis = 'Actual') => (expenses || []).reduce((sum, item) =>
  sum + (item.basis === basis ? item.cents : 0), 0);
export const money = value => new Intl.NumberFormat('en-AU', {style:'currency',currency:'AUD'}).format(value/100);
export const trackerMarks = {'Completed':'✓','Not completed':'×','Skipped':'–','Rest day':'○','Not recorded':'·'};
export const trackerOptions = {
  mood:[['Low','🌧'],['Flat','◯'],['Steady','🌿'],['Good','✦'],['Bright','☀'],['Anxious','⚡'],['Overwhelmed','≋'],['Irritated','✷'],['Calm','☾'],['Mixed','◐']],
  weather:[['Sunny','☀'],['Partly cloudy','⛅'],['Cloudy','☁'],['Rain','🌧'],['Storm','⚡'],['Windy','≋'],['Fog','≡'],['Hot','♨'],['Cold','❄'],['Mixed','◐']],
  period:[['No bleeding','○'],['Spotting','·'],['Light','◔'],['Medium','◑'],['Heavy','●']]
};
export const trackerBands = {
  sleep:[[4,'Under 4 h'],[6,'4–<6 h'],[8,'6–<8 h'],[10,'8–<10 h'],[Infinity,'10+ h']],
  water:[[500,'Under 500 mL'],[1000,'500–<1,000 mL'],[1500,'1,000–<1,500 mL'],[2000,'1,500–<2,000 mL'],[Infinity,'2,000+ mL']],
  steps:[[1000,'Under 1,000'],[3000,'1,000–<3,000'],[6000,'3,000–<6,000'],[10000,'6,000–<10,000'],[Infinity,'10,000+']]
};
export function trackerTone(key,value) {
  if (value===''||value==null) return null;
  return trackerOptions[key]?.findIndex(([name])=>name===value) ?? trackerBands[key]?.findIndex(([end])=>Number(value)<end) ?? null;
}
export const coreRows = [
  ['mood','Mood','choice',trackerOptions.mood.map(([name])=>name)],
  ['weather','Weather','choice',trackerOptions.weather.map(([name])=>name)],
  ['sleep','Sleep','number','h'],
  ['water','Water','number','mL'],
  ['steps','Steps','number','steps'],
  ['cooked','Did I cook?','check'],
  ['guitar','Guitar practice','check'],
  ['crochet','Crochet','check'],
  ['gratitude','Gratitude log','text'],
  ['period','Lucifer’s Waterfall','choice',trackerOptions.period.map(([name])=>name)]
];
export const spreadDays = (day,view) => {
  const [from,to]=period(day,view);
  const dates=[];
  for(let current=from;current<=to;current=shift(current,1)) dates.push(current);
  return dates;
};
export function spreadSummary(values, type, unit='') {
  const present=values.filter(value=>value!=='' && value!=null && value!=='Not recorded');
  if (!present.length) return '—';
  if (type==='check') return present.filter(value=>value==='Completed').length+' done';
  if (type==='number') {
    const sum=present.reduce((total,value)=>total+Number(value),0);
    return new Intl.NumberFormat('en-AU',{maximumFractionDigits:1}).format(unit==='h'?sum/present.length:sum)+' '+unit+(unit==='h'?' avg':'');
  }
  return present.length+' logged';
}
export function choreDue(chore, day) {
  const days=(Date.parse(day)-Date.parse(chore.date))/86400000;
  return days>=0 && days%Number(chore.interval)===0;
}
export function moonPhase(day) {
  const phases = [['🌑','New moon'],['🌒','Waxing crescent'],['🌓','First quarter'],['🌔','Waxing gibbous'],['🌕','Full moon'],['🌖','Waning gibbous'],['🌗','Last quarter'],['🌘','Waning crescent']];
  const cycle = (Date.parse(day+'T02:00:00Z')-Date.parse('2000-01-06T18:14:00Z'))/86400000/29.53059;
  return phases[((Math.round(cycle*8)%8)+8)%8];
}
export function validateBackup(value) {
  if (value?.format !== 'bujo-v1' || !Array.isArray(value.records)) throw new Error('Choose a BuJo JSON backup.');
  const ids = new Set();
  return value.records.map(record => {
    if (!record || typeof record.id !== 'string' || ids.has(record.id) ||
        !['day','reflection','task','tracker','tracklog','event','person','celebration','concert','collection','settings','purchase','project','blocker','supplement','chore','media','astrology'].includes(record.kind) ||
        typeof record.title !== 'string' || (record.date && !/^\d{4}-\d{2}-\d{2}$/.test(record.date))) {
      throw new Error('The backup contains an invalid or duplicate record.');
    }
    if (['day','reflection','task','tracklog','event','celebration','concert'].includes(record.kind) && !record.date)
      throw new Error('A dated record has no date.');
    if ((record.acts != null && (!Array.isArray(record.acts) || record.acts.some(act =>
      !act || typeof act.artist !== 'string' || !Array.isArray(act.songs) || act.songs.some(song=>typeof song!=='string')))) ||
      (record.expenses != null && (!Array.isArray(record.expenses) || record.expenses.some(item=>
        !item || !Number.isSafeInteger(item.cents) || !['Planned','Actual'].includes(item.basis)))) ||
      (record.modules != null && (!Array.isArray(record.modules) || record.modules.some(item=>typeof item!=='string'))))
      throw new Error('A backup record has invalid values.');
    if (record.kind==='settings' && record.items!=null && (!Array.isArray(record.items) ||
        record.items.some(item=>typeof item?.id!=='string'||typeof item.name!=='string')))
      throw new Error('A checklist has invalid items.');
    ids.add(record.id);
    return record;
  });
}
