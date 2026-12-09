import {Today} from '../features/today/Today'
import {Tasks} from '../features/tasks/Tasks'
import {Calendar} from '../features/calendar/Calendar'
import {Rules} from '../features/rules/Rules'
import {Groceries} from '../features/groceries/Groceries'
import {SelfCare} from '../features/self-care/SelfCare'
import {Fitness} from '../features/fitness/Fitness'
import {Money} from '../features/money/Money'
import {Notebook} from '../features/notebook/Notebook'
import {useEffect,useState} from 'react'
import {Bell,BookOpen,Moon,Search,Sun} from 'lucide-react'
import {checked,occurs,repository,short,today} from '../shared/planner/model'
import type {Entry,Kind} from '../shared/planner/model'
import {Empty,Modal,Row} from '../shared/ui/planner-ui'
import {Context,tabs} from '../shared/planner/context'
import type {Edit,Tab} from '../shared/planner/context'
import {Editor} from '../features/entry-editor/Editor'
const pages={Today,Tasks,Calendar,Groceries,'Self-care':SelfCare,Fitness,Notebook,Money,Rules}
const entryTab:Record<Kind,Tab>={task:'Tasks',event:'Calendar',workout:'Fitness',routine:'Self-care',habit:'Rules',rule:'Rules',reminder:'Today',tracker:'Today',meal:'Groceries',savedMeal:'Groceries',list:'Groceries',item:'Groceries',product:'Self-care',income:'Money',expense:'Money',bill:'Money',notebook:'Notebook',note:'Notebook',health:'Fitness'}
const currentTab=()=>tabs.find(t=>t.toLowerCase()===location.hash.slice(1))??'Today'
export function App(){
 const [data,setData]=useState(repository.load),[day,setDay]=useState(today),[tab,setTab]=useState<Tab>(currentTab),[editing,edit]=useState<Edit|null>(null)
 const [overlay,setOverlay]=useState<'search'|'reminders'|null>(null),[query,setQuery]=useState(''),[storageError,setStorageError]=useState(false)
 useEffect(()=>{setStorageError(!repository.save(data));document.documentElement.dataset.theme=data.dark?'dark':'light'},[data])
 useEffect(()=>{const onHash=()=>setTab(currentTab());window.addEventListener('hashchange',onHash);return ()=>window.removeEventListener('hashchange',onHash)},[])
 const go=(target:Tab)=>{setTab(target);location.hash=target.toLowerCase();window.scrollTo({top:0})}
 const save=(e:Entry)=>setData(p=>({...p,entries:p.entries.some(x=>x.id===e.id)?p.entries.map(x=>x.id===e.id?e:x):[...p.entries,e]}))
 const toggle=(e:Entry,d:string,index=0)=>setData(p=>({...p,entries:p.entries.map(x=>x.id===e.id?{...x,checks:{...x.checks,[(x.repeat&&x.repeat!=='Never'||x.days?.length?d:x.date)+':'+index]:!checked(x,d,index)}}:x)}))
 const remove=(id:string)=>setData(p=>({...p,entries:p.entries.filter(e=>e.id!==id&&e.parent!==id)}))
 const Page=pages[tab], reminders=data.entries.filter(e=>e.kind==='reminder'&&occurs(e,day)&&!checked(e,day))
 const results=query.trim()?data.entries.filter(e=>e.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0,15):[]
 return <Context.Provider value={{data,setData,day,setDay,go,edit,save,toggle,remove}}>
 <div className="shell"><header><button className="brand" aria-label="Dayfold home" onClick={()=>{setDay(today);go('Today')}}><span className="mark"><BookOpen size={21} strokeWidth={1.6}/></span><span>Dayfold</span></button><nav aria-label="Planner sections">{tabs.map(t=><a key={t} href={'#'+t.toLowerCase()} className={t===tab?'active':''} aria-current={t===tab?'page':undefined} onClick={ev=>{ev.preventDefault();go(t)}}>{t}</a>)}</nav><div className="utilities"><button className="round" aria-label="Search planner" onClick={()=>{setQuery('');setOverlay('search')}}><Search size={17}/></button><button className="round bell" aria-label="Open reminders" onClick={()=>setOverlay('reminders')}><Bell size={17}/>{reminders.length>0&&<i/>}</button><button className="round" aria-label={data.dark?'Switch to light mode':'Switch to dark mode'} onClick={()=>setData(p=>({...p,dark:!p.dark}))}>{data.dark?<Sun size={17}/>:<Moon size={17}/>}</button></div></header>
 <main id="main">{storageError&&<p role="alert">Browser storage is unavailable. Changes will reset when this page closes.</p>}<Page/></main></div>
 {overlay==='search'&&<Modal title="Search planner" onClose={()=>setOverlay(null)}><div className="form"><input type="search" autoFocus aria-label="Search by name" placeholder="Search by name…" value={query} onChange={e=>setQuery(e.target.value)}/>{query.trim()&&!results.length&&<Empty>No matches.</Empty>}{results.map(e=><button className="search-result" key={e.id} onClick={()=>{setOverlay(null);go(entryTab[e.kind]);if(e.date)setDay(e.date);edit({kind:e.kind,entry:e})}}>{e.title}<small>{entryTab[e.kind]} · {short(e.date)}</small></button>)}</div></Modal>}
 {overlay==='reminders'&&<Modal title="Open reminders" onClose={()=>setOverlay(null)}>{reminders.length?reminders.map(e=><Row key={e.id} entry={e} date={day} editable={false}/>):<Empty>You’re all caught up.</Empty>}</Modal>}
 {editing&&<Editor config={editing} close={()=>edit(null)}/>}
 </Context.Provider>
}
