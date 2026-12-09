import {usePlanner} from '../../shared/planner/context'
import {useCallback,useRef,useState} from 'react'
import {Bold,Italic,Underline,List,ListOrdered,Undo2,Redo2} from 'lucide-react'
import {Add,Card,Empty} from '../../shared/ui/planner-ui'
const tools=[
 {name:'Bold',icon:Bold,command:'bold'},{name:'Italic',icon:Italic,command:'italic'},{name:'Underline',icon:Underline,command:'underline'},
 {name:'Bulleted list',icon:List,command:'insertUnorderedList'},{name:'Numbered list',icon:ListOrdered,command:'insertOrderedList'},
 {name:'Undo',icon:Undo2,command:'undo'},{name:'Redo',icon:Redo2,command:'redo'}
]
export function Notebook(){
 const {data,day,save,edit}=usePlanner()
 const [selectedBook,setBook]=useState(''),[selectedPage,setPage]=useState('')
 const books=data.entries.filter(e=>e.kind==='notebook'),book=books.find(e=>e.id===selectedBook)??books[0]
 const pages=data.entries.filter(e=>e.kind==='note'&&e.parent===book?.id),page=pages.find(e=>e.id===selectedPage)??pages[0]
 const body=useRef<HTMLDivElement>(null)
 const pageRef=useRef(page)
 pageRef.current=page
 const setBody=useCallback((el:HTMLDivElement|null)=>{body.current=el;if(el)el.innerHTML=pageRef.current?.details??''},[])
 return <><div className="pagehead"><h1>Notebook</h1><button className="primary pill" onClick={()=>edit({kind:'notebook'})}>+ New notebook</button></div><div className="split reverse notebook"><div className="stack"><Card title="Notebooks">{books.map(e=><div className="select-row" key={e.id}><button className={'pill '+(book?.id===e.id?'active':'')} onClick={()=>{setBook(e.id);setPage('')}}>{e.title}</button><button className="pill" aria-label={'Edit notebook '+e.title} onClick={()=>edit({kind:'notebook',entry:e})}>Edit</button></div>)}</Card><Card title="Pages" action={book&&<Add label="Add page" onClick={()=>edit({kind:'note',parent:book.id})}/>}>{pages.map(e=><button className={'page-link '+(page?.id===e.id?'active':'')} key={e.id} onClick={()=>setPage(e.id)}>{e.title}</button>)}</Card></div>{page?<Card className="paper"><div className="editor-tools">{(['h1','h2','p'] as const).map((tag,i)=><button className="pill" key={tag} aria-label={['Heading 1','Heading 2','Paragraph'][i]} onMouseDown={ev=>ev.preventDefault()} onClick={()=>{body.current?.focus();document.execCommand('formatBlock',false,tag)}}>{['H1','H2','¶'][i]}</button>)}{tools.map(({name,icon:Icon,command})=><button className="round" key={name} title={name} aria-label={name} onMouseDown={ev=>ev.preventDefault()} onClick={()=>{body.current?.focus();document.execCommand(command)}}><Icon size={16}/></button>)}</div><div className="paper-title"><input key={page.id+page.title} aria-label="Page title" defaultValue={page.title} onBlur={ev=>{const title=ev.target.value.trim();if(title&&title!==page.title)save({...page,title})}}/><button className="pill" onClick={()=>edit({kind:'note',entry:page})}>Edit page</button></div><div className="writing" key={page.id} role="textbox" aria-label="Page content" aria-multiline="true" contentEditable suppressContentEditableWarning ref={setBody} onInput={ev=>save({...page,details:ev.currentTarget.innerHTML})} onPaste={ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData.getData('text/plain'))}}/></Card>:<Card><Empty>Choose or create a page to start writing.</Empty>{book&&<button className="pill primary" onClick={()=>edit({kind:'note',parent:book.id,date:day})}>New page</button>}</Card>}</div></>
}
