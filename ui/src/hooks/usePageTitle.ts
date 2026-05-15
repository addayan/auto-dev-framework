import { useEffect } from 'react'

const PAGE_TITLE_EVENT = 'autodev-page-title'

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `AutoDev Studio - ${title}`
    window.dispatchEvent(new CustomEvent(PAGE_TITLE_EVENT, { detail: title }))
  }, [title])
}
