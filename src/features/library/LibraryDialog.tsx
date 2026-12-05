import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { HomeIcon } from '../home/HomeControls'

function Dialog({ title, children, onClose, className }: {
  title: string
  children: ReactNode
  onClose: () => void
  className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    modal?.querySelector<HTMLElement>('[data-dialog-initial-focus]')?.focus()
  }, [])

  return (
    <dialog ref={dialog} className={className ? `library-dialog ${className}` : 'library-dialog'} aria-labelledby={heading} onClose={onClose}>
      <header>
        <h2 id={heading}>{title}</h2>
        <button type="button" className="library-icon-button" aria-label="Close dialog" onClick={onClose}>
          <HomeIcon icon="close" />
        </button>
      </header>
      {children}
    </dialog>
  )
}

export function LibraryDialog({ label, title, primary, icon, leadingIcon, children, dialogClassName }: {
  label: string
  title: string
  primary?: boolean
  icon?: ReactNode
  leadingIcon?: ReactNode
  dialogClassName?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  const restoreFocus = useRef(false)

  useEffect(() => {
    if (!open && restoreFocus.current) {
      trigger.current?.focus()
      restoreFocus.current = false
    }
  }, [open])

  function close() {
    setOpen(false)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={icon ? label : undefined}
        title={icon ? label : undefined}
        className={icon ? 'library-icon-button' : `button button--${primary ? 'primary' : 'secondary'}`}
        onClick={() => {
          restoreFocus.current = true
          setOpen(true)
        }}
      >
        {leadingIcon}
        {icon ?? label}
      </button>
      {open && <Dialog title={title} onClose={close} className={dialogClassName}>{children(close)}</Dialog>}
    </>
  )
}
