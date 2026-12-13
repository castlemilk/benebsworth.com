import { ProjectExplorer } from './project-explorer'
import styles from './storage-results.module.css'

const stages = [
  {
    label: 'Review', selected: 15, trash: 0, freed: 0, caption: 'selected for review',
    explanation: 'The scan found 12 GiB of old builds and 3 GiB of package cache. Check the project and worktree paths in the queue before moving anything.',
  },
  {
    label: 'In Trash', selected: 0, trash: 15, freed: 0, caption: 'of additional free space',
    explanation: 'All 15 GiB moved to the Trash on the same volume. The files still occupy the same disk blocks and can be restored.',
  },
  {
    label: 'After emptying', selected: 0, trash: 0, freed: 15, caption: 'of the sample space recovered',
    explanation: 'This example assumes every selected block was unique and no snapshots retained it. Storage Sentry checks the change in available space separately because APFS can keep blocks shared.',
  },
]

export function StorageResults() {
  return (
    <ProjectExplorer id="disk-usage" title="When does space come back?" context="Illustration · 40 GiB on one volume"
      views={stages.map(({ selected, trash, freed, ...view }) => ({
        ...view,
        value: freed ? (freed / 40 * 100) + '%' : selected + ' GiB',
        title: 'Each square represents 1 GiB of the original scan',
        graphic: (
          <div className={styles.volume}>
            <div className={styles.blocks} aria-hidden="true">
              {Array.from({ length: 40 }, (_, i) => (
                <i key={i} data-space={i < 25 ? 'kept' : selected ? 'selected' : trash ? 'trash' : 'free'} />
              ))}
            </div>
            <ul>
              <li><i data-space="kept" />Kept <strong>25 GiB</strong></li>
              {selected > 0 && <li><i data-space="selected" />In review <strong>{selected} GiB</strong></li>}
              {trash > 0 && <li><i data-space="trash" />In Trash <strong>{trash} GiB</strong></li>}
              <li><i data-space="free" />Recovered <strong>{freed} GiB</strong></li>
            </ul>
          </div>
        ),
      }))} />
  )
}
