import { useId, useRef, useState } from 'react'
import { TrackList } from '../collections/TrackList'
import { HomeIcon } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'

export function QueuePanel({ player }: { player: ReturnType<typeof usePreviewPlayer> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const dialogId = useId()
  const headingId = useId()

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="button button--secondary queue-trigger"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-expanded={open}
        onClick={() => {
          dialog.current?.showModal()
          setOpen(true)
        }}
      >
        <HomeIcon icon="queue" />
        Queue
      </button>
      <dialog
        ref={dialog}
        id={dialogId}
        aria-labelledby={headingId}
        className="queue-panel"
        onClose={() => {
          setOpen(false)
          trigger.current?.focus()
        }}
      >
        <div className="queue-heading">
          <h2 id={headingId}>Playback Queue</h2>
          <button ref={closeButton} type="button" aria-label="Close queue" onClick={() => dialog.current?.close()}>
            <HomeIcon icon="close" />
          </button>
        </div>
        <section aria-label="Current track">
          <h3>Current track</h3>
          <TrackList songs={[player.track]} currentId={player.track.id} />
        </section>
        <section aria-label="Up next">
          <h3>Up next</h3>
          {player.upcoming.length > 0 ? (
            <TrackList songs={player.upcoming} onPlay={(song) => {
              player.playQueuedTrack(song.id)
              closeButton.current?.focus()
            }} />
          ) : <p>No upcoming tracks. Play a playlist or a set of search results to add more.</p>}
        </section>
      </dialog>
    </>
  )
}
