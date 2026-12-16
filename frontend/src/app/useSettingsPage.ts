import { useEffect, useState } from 'react'

/** Follows the #settings hash. Guests are sent back to #schedule. */
export function useSettingsPage(guest: boolean, onNavigate: () => void) {
  const [settingsPage, setSettingsPage] = useState(
    location.hash === '#settings',
  )
  useEffect(() => {
    const navigate = () => {
      onNavigate()
      if (guest && location.hash === '#settings') {
        history.replaceState(null, '', '#schedule')
      }
      setSettingsPage(location.hash === '#settings')
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [guest])
  return !guest && settingsPage
}
