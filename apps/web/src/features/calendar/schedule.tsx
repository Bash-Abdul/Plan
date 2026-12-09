import {usePlanner} from '../../shared/planner/context'
import {occurs,tally} from '../../shared/planner/model'
import type {Entry} from '../../shared/planner/model'
import {Row} from '../../shared/ui/planner-ui'
const scheduleKinds=['task','event','workout','routine','reminder','meal','bill']
export const schedule=(entries:Entry[],d:string)=>entries.filter(e=>scheduleKinds.includes(e.kind)&&occurs(e,d)&&(e.time||['event','workout','meal','bill'].includes(e.kind))).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
export const colors:Record<string,string>={task:'amber',workout:'sage',routine:'blush',event:'blue',meal:'sage',bill:'amber',reminder:'blush'}
export const timeText=(time?:string)=>time?new Date('2020-01-01T'+time).toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true}):'Any time'
export function ScheduledRow({entry,date}:{entry:Entry;date:string}){
 const {edit,go}=usePlanner()
 return <div className="scheduled"><span className="time">{timeText(entry.time)}</span>{entry.kind==='routine'?<button className="scheduled-link" onClick={()=>go('Self-care')}><i className="dot" style={{background:'var(--blush)'}}/>{entry.title}<small>{tally([entry],date).join('/')}</small></button>:entry.kind==='event'||entry.kind==='meal'?<button className="scheduled-link" onClick={()=>edit({kind:entry.kind,entry})}><i className="dot" style={{background:'var(--'+colors[entry.kind]+')'}}/>{entry.title}</button>:<Row entry={entry} date={date}/>}</div>
}
