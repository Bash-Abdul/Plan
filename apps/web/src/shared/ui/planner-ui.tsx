import {useEffect,useId,useRef} from 'react'
import type {ReactNode} from 'react'
import {Check,ChevronLeft,ChevronRight,Plus,Pencil,X} from 'lucide-react'
import {asDate,checked,fmt,shift,short,week,today} from '../planner/model'
import type {Entry} from '../planner/model'
import {usePlanner} from '../planner/context'
export function Card({title,action,children,className=''}:{title?:ReactNode;action?:ReactNode;children:ReactNode;className?:string}){return <section className={'card '+className}>{(title||action)&&<div className="cardhead"><h2>{title}</h2>{action}</div>}{children}</section>}
export function Add({label,onClick}:{label:string;onClick:()=>void}){return <button className="round primary" aria-label={label} title={label} onClick={onClick}><Plus size={16}/></button>}
export function Empty({children}:{children:ReactNode}){return <p className="empty">{children}</p>}
export function Toggle({value,label,onClick}:{value:boolean;label:string;onClick:()=>void}){return <button className={'check '+(value?'checked':'')} aria-label={label} aria-pressed={value} onClick={onClick}>{value&&<Check size={12} strokeWidth={2.8}/>}</button>}
export function Row({entry,date,index=0,label,meta,editable=true,check=true}:{entry:Entry;date:string;index?:number;label?:string;meta?:ReactNode;editable?:boolean;check?:boolean}){
 const {toggle,edit}=usePlanner()
 const done=checked(entry,date,index)
 return <div className="row">{check&&<Toggle value={done} label={label??entry.title} onClick={()=>toggle(entry,date,index)}/>}<span className="row-title">{label??entry.title}</span>{meta&&<span className="meta">{meta}</span>}{editable&&<button className="edit" aria-label={'Edit '+entry.title} title="Edit" onClick={()=>edit({kind:entry.kind,entry})}><Pencil size={13}/></button>}</div>
}
export function WeekStrip(){const {day,setDay}=usePlanner();const days=week(day);return <div className="week-wrap"><DateBar label={short(days[0])+' – '+short(days[6])} previous={()=>setDay(shift(day,-7))} next={()=>setDay(shift(day,7))} reset={()=>setDay(today)} resetLabel="Today"/><div className="week-strip">{days.map(d=><button key={d} aria-pressed={d===day} className={d===day?'active':''} onClick={()=>setDay(d)}><span>{fmt(d,{weekday:'short'})}</span><b>{asDate(d).getDate()}</b></button>)}</div></div>}
export function DateBar({label,previous,next,reset,resetLabel='Today'}:{label:string;previous:()=>void;next:()=>void;reset?:()=>void;resetLabel?:string}){return <div className="datebar"><button className="round" aria-label="Previous period" onClick={previous}><ChevronLeft size={17}/></button><strong>{label}</strong><button className="round" aria-label="Next period" onClick={next}><ChevronRight size={17}/></button>{reset&&<button className="pill" onClick={reset}>{resetLabel}</button>}</div>}
export function Segment<T extends string>({values,value,onChange}:{values:readonly T[];value:T;onChange:(v:T)=>void}){return <div className="segment">{values.map(v=><button key={v} type="button" aria-pressed={v===value} className={v===value?'active':''} onClick={()=>onChange(v)}>{v}</button>)}</div>}
export function Bar({value,color='sage'}:{value:number;color?:string}){return <div className="progress" role="progressbar" aria-label="Progress" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><span style={{width:value+'%',background:'var(--'+color+')'}}/></div>}
export function Modal({ title, onClose, children, className }: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { ref.current?.showModal() }, [])

  function close(): void {
    ref.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={ref}
      className={className}
      onCancel={(event) => { event.preventDefault(); close() }}
      aria-labelledby={titleId}
    >
      <div className="cardhead">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="round" aria-label="Close dialog" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
