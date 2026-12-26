const myLifeRoutes = new Set(['my-life', 'self-care', 'fitness', 'groceries', 'money'])

export function activeWorkspaceSection(pathname: string): string | undefined {
  const [, path] = pathname.split('/')
  if (path === 'plan' || path === 'calendar' || path === 'tasks' || path === 'rules') return 'plan'
  if (myLifeRoutes.has(path)) return 'my-life'
  return path
}
