import { Pencil } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { Card, Empty, Modal } from '../../shared/ui/planner-ui'

interface CareProduct {
  id: string
  name: string
  stock: number
}

export function Products({ heading }: { heading: (action: ReactNode) => ReactNode }) {
  const query = usePlannerQuery<CareProduct[]>('self-care', '/self-care/products')
  const [draft, edit] = useState<CareProduct | 'new'>()
  return (
    <>
      {heading(
        <button className="pill primary" type="button" onClick={() => edit('new')}>
          <span aria-hidden="true">+ </span>Add product
        </button>,
      )}
      <Card title="Product inventory" className="planner-surface">
        {query.isPending ? (
          <Loading label="Loading products…" />
        ) : !query.data ? (
          <RequestFailure error={query.error} retry={() => void query.refetch()} />
        ) : (
          <>
            {query.error && <ErrorNotice error={query.error} />}
            {!query.data.length && <Empty>No care products added yet.</Empty>}
            {query.data.map((product) => (
              <div className="row planner-list-row" key={product.id}>
                <span className="row-title">{product.name}</span>
                <span className="meta">
                  {product.stock === 0 ? 'Out of stock' : product.stock + ' in stock'}
                </span>
                <button
                  className="edit"
                  type="button"
                  aria-label={'Edit ' + product.name}
                  onClick={() => edit(product)}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </>
        )}
        {draft && (
          <ProductEditor
            product={draft === 'new' ? undefined : draft}
            close={() => edit(undefined)}
          />
        )}
      </Card>
    </>
  )
}

function ProductEditor({ product, close }: { product?: CareProduct; close: () => void }) {
  const write = usePlannerWrite('self-care')
  const [confirm, setConfirm] = useState(false)
  const path = '/self-care/products' + (product ? '/' + product.id : '')
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (write.isPending) return
    const data = new FormData(event.currentTarget)
    write.mutate(
      {
        path,
        method: product ? 'PUT' : 'POST',
        body: { name: String(data.get('name') ?? '').trim(), stock: Number(data.get('stock')) },
      },
      { onSuccess: close },
    )
  }
  return (
    <Modal
      title={product ? 'Edit product' : 'Add product'}
      className="quick-editor"
      onClose={close}
    >
      <form className="form" onSubmit={submit}>
        <fieldset disabled={write.isPending} className="form">
          <label>
            Name
            <input name="name" autoFocus required maxLength={120} defaultValue={product?.name} />
          </label>
          <label>
            In stock
            <input
              name="stock"
              type="number"
              min={0}
              max={9999}
              step={1}
              required
              defaultValue={product?.stock ?? 1}
            />
          </label>
          <div className="form-actions">
            {product && (
              <button
                type="button"
                className="pill danger"
                onClick={() => {
                  if (!confirm) return setConfirm(true)
                  write.mutate({ path, method: 'DELETE' }, { onSuccess: close })
                }}
              >
                {confirm ? 'Confirm removal' : 'Remove product'}
              </button>
            )}
            <button className="pill primary">{write.isPending ? 'Saving…' : 'Save product'}</button>
          </div>
        </fieldset>
        {write.error && <ErrorNotice error={write.error} />}
      </form>
    </Modal>
  )
}
