import {createRoot} from 'react-dom/client'
import {App} from './app/App'
import './styles/style.css'
import './styles/dayfold.css'

const root=document.getElementById('root')
if(!root)throw new Error('Dayfold root element is missing')
createRoot(root).render(<App/>)
