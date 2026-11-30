import { useState } from 'react'

// Keep typing local. Only Enter commits a query; IME confirmation is not search.
export function useSubmittedSearch(initialValue = '', onSubmit) {
  const [search, setSearch] = useState(initialValue)
  const [searchInput, setSearchInput] = useState(initialValue)
  function onSearchKeyDown(event) {
    if (event.key !== 'Enter' || event.nativeEvent?.isComposing || event.isComposing) return
    event.preventDefault()
    const next = searchInput.trim()
    setSearch(next)
    onSubmit?.(next, next === search)
  }
  return { search, searchInput, setSearchInput, onSearchKeyDown }
}
