import type { ComponentType } from 'react'
import { Context } from './context'
import type { Data } from './model'
import { dateKey } from './model'

const EMPTY_PLANNER: Data = {
  entries: [],
  categories: { task: [] },
  logs: {},
  budget: 0,
  goal: 4,
  dark: false,
}

const noChange = () => undefined

export function domainPreview(Page: ComponentType) {
  return function DomainPreview() {
    return (
      <Context.Provider
        value={{
          data: EMPTY_PLANNER,
          setData: noChange,
          day: dateKey(new Date()),
          setDay: noChange,
          go: noChange,
          edit: noChange,
          save: noChange,
          toggle: noChange,
          remove: noChange,
        }}
      >
        <p className="card preview-notice">
          <strong>Read-only preview.</strong> Planner records will appear here once this section is
          connected.
        </p>
        <fieldset disabled className="planner-preview" aria-label="Planner preview">
          <Page />
        </fieldset>
      </Context.Provider>
    )
  }
}
