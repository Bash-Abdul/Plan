export type Kind = 'task'|'event'|'workout'|'routine'|'habit'|'reminder'|'tracker'|'list'|'item'|'meal'|'savedMeal'|'product'|'income'|'expense'|'bill'|'rule'|'notebook'|'note'|'health'
export type Entry = {id:string;kind:Kind;title:string;date:string;time?:string;category?:string;priority?:string;details?:string;amount?:number;repeat?:string;days?:number[];steps?:string[];parent?:string;checks?:Record<string,boolean>}
export type Data = {entries:Entry[];categories:Record<string,string[]>;logs:Record<string,Record<string,string|number>>;goal:number;budget:number;dark:boolean}
export const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const today=dateKey(new Date())
export const asDate=(d:string)=>new Date(d+'T12:00:00')
export const shift=(d:string,n:number)=>{const day=asDate(d);day.setDate(day.getDate()+n);return dateKey(day)}
export const week=(d:string)=>Array.from({length:7},(_,i)=>shift(d,i-(asDate(d).getDay()+6)%7))
export const fmt=(d:string,options:Intl.DateTimeFormatOptions)=>asDate(d).toLocaleDateString('en-GB',options)
export const short=(d:string)=>fmt(d,{day:'numeric',month:'short'})
export const occurs=(e:Entry,d:string)=>{
 if(e.days?.length)return d>=e.date&&e.days.includes(asDate(d).getDay())
 if(e.date===d)return true
 if(!e.date||d<e.date)return false
 return e.repeat==='Daily'||(e.repeat==='Weekly'&&asDate(d).getDay()===asDate(e.date).getDay())||(e.repeat==='Monthly'&&d.slice(8)===e.date.slice(8))
}
export const checked=(e:Entry,d:string,index=0)=>!!e.checks?.[(e.repeat&&e.repeat!=='Never'||e.days?.length?d:e.date)+':'+index]
export const tally=(entries:Entry[],d:string)=>entries.reduce(([done,total],e)=>{const count=e.kind==='routine'?(e.steps?.length??0):1;return [done+Array.from({length:count},(_,i)=>checked(e,d,i)).filter(Boolean).length,total+count]},[0,0])
export const percent=([done,total]:number[])=>total?Math.round(done/total*100):0
export const make=(kind:Kind,title:string,date=today,rest:Partial<Entry>={}):Entry=>({id:crypto.randomUUID(),kind,title,date,...rest})
export const pounds=(n:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:n%1?2:0}).format(n)
