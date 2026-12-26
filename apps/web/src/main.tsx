import { QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './app/router'
import { queryClient } from './shared/api/query-client'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './styles/style.css'
import './styles/dayfold.css'
import './styles/workspace.css'
import './styles/planner-layout.css'
import './styles/v2.css'
import './app/workspace-sidebar.css'

const root = document.getElementById('root')
if (!root) throw new Error('Dayfold root element is missing')
createRoot(root).render(
  <QueryClientProvider client={queryClient}>
    <RouterProvider router={router} />
  </QueryClientProvider>,
)
