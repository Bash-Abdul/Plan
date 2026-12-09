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
function seed():Data{
 const complete=(...indices:number[])=>Object.fromEntries(indices.map(i=>[today+':'+i,true]))
 const daily=[1,2,3,4,5,6,0]
 const entries=[
 make('task','Plan the week',today,{category:'Personal',time:'08:00',priority:'Medium',checks:complete(0)}),
 make('task','Send project update',today,{category:'Work',time:'10:30',priority:'High',checks:complete(0)}),
 make('task','Pick up a few groceries',today,{category:'Home',time:'17:30',priority:'Low'}),
 make('task','Book a dentist appointment',today,{category:'Personal',priority:'Medium'}),
 make('task','Sort the hallway cupboard',shift(today,-1),{category:'Home'}),
 make('workout','Morning yoga',today,{category:'Yoga',time:'07:00',amount:25,checks:complete(0)}),
 make('workout','Upper body',today,{category:'Strength',time:'08:30',amount:50,checks:complete(0)}),
 make('routine','Morning routine',today,{category:'Morning',time:'06:45',days:daily,steps:['Cleanse','Moisturise','Apply sunscreen'],checks:complete(0,1,2)}),
 make('routine','Evening routine',today,{category:'Evening',time:'21:30',days:daily,steps:['Cleanse','Moisturise','Set out clothes'],checks:complete(0)}),
 make('routine','Wind-down',today,{category:'Wellbeing',days:daily,steps:['Read a few pages','Put phone away'],checks:complete(0)}),
 make('event','Coffee with Maya',shift(today,1),{time:'11:00',category:'Personal'}),
 make('event','Library book return',shift(today,3),{category:'Personal'}),
 make('event','Sunday dinner',shift(today,7-((asDate(today).getDay()+6)%7+1)||7),{time:'18:00',category:'Home',repeat:'Weekly'}),
 make('event','Lunch break',today,{time:'12:30',category:'Personal'}),
 make('reminder','Water the plants',today,{checks:complete(0)}),
 make('reminder','Put the recycling out',today),
 make('habit','Read for 15 minutes',today,{repeat:'Daily',checks:complete(0)}),
 make('habit','Get outside',today,{repeat:'Daily',checks:complete(0)}),
 make('habit','Screens off by 10 pm',today,{repeat:'Daily'}),
 make('tracker','Read a chapter',today,{repeat:'Daily',checks:complete(0)}),
 make('rule','Leave one evening a week free',today,{details:'Keep space to rest or make spontaneous plans.'}),
 make('product','Daily sunscreen',today,{category:'Morning',amount:2}),
 make('product','Gentle cleanser',today,{category:'Evening',amount:1}),
 make('savedMeal','Lemon and herb chicken',today,{category:'Dinner'}),
 make('savedMeal','Overnight oats',today,{category:'Breakfast'}),
 make('meal','Overnight oats',today,{category:'Breakfast'}),
 make('meal','Lemon and herb chicken',today,{category:'Dinner'}),
 make('meal','Roasted veg bowls',shift(today,-7),{category:'Dinner'}),
 make('income','Payday',today,{amount:2600,category:'Salary'}),
 make('expense','Weekly shop',today,{amount:64.5,category:'Groceries'}),
 make('expense','Train fare',today,{amount:18,category:'Transport'}),
 make('bill','Rent',today,{amount:850,category:'Housing',repeat:'Monthly',checks:complete(0)}),
 make('bill','Internet',shift(today,3),{amount:32,category:'Housing',repeat:'Monthly'}),
 make('bill','Music subscription',shift(today,5),{amount:11.99,category:'Subscriptions',repeat:'Monthly'}),
 ]
 const list=make('list','Weekly shop'), market=make('list','Market run'), book=make('notebook','Personal'), journal=make('notebook','Journal')
 entries.push(list,market,book,journal,
 make('item','Oat milk',today,{parent:list.id,details:'2 cartons',checks:complete(0)}),
 make('item','Sourdough',today,{parent:list.id,details:'1 loaf'}),
 make('item','Blueberries',today,{parent:list.id,details:'250 g'}),
 make('note','Ideas for a quiet weekend',today,{parent:book.id,details:'<p>Try the new bakery near the park.</p><p>Make soup for the week and leave Sunday afternoon free.</p>'}),
 make('note','A few good things',today,{parent:journal.id,details:'<p>A slow morning and a walk before lunch.</p>'}))
 return {entries,categories:{task:['Personal','Work','Home'],event:['Personal','Work','Home'],workout:['Strength','Yoga','Cardio'],routine:['Morning','Evening','Wellbeing'],money:['Groceries','Transport','Housing','Subscriptions','Salary','Other']},logs:{[today]:{water:5,mood:'Good',energy:3}},goal:4,budget:1700,dark:false}
}
const key='dayfold-planner-v2'
export const repository={load():Data{try{const stored=localStorage.getItem(key);if(stored)return JSON.parse(stored)}catch{/* Start with sample data if storage is unavailable. */}return seed()},save(data:Data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}}
