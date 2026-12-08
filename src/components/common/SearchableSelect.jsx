import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export function SearchableSelect({
  value = '',
  options = [],
  suggestedIds = [],
  onChange,
  placeholder = '-- Select product --',
  searchPlaceholder = 'Search products...',
  disabled = false,
  error = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [menuStyle, setMenuStyle] = useState(null)

  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const searchInputRef = useRef(null)

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value],
  )

  const suggestedSet = useMemo(
    () => new Set(suggestedIds.map((id) => String(id))),
    [suggestedIds],
  )

  const filteredOptions = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)

    const matching =
      tokens.length === 0
        ? options
        : options.filter((opt) => {
            const haystack = `${opt.label} ${opt.meta || ''}`.toLowerCase()
            return tokens.every((token) => haystack.includes(token))
          })

    if (tokens.length === 0 && suggestedSet.size > 0) {
      const suggested = []
      const rest = []
      for (const opt of matching) {
        if (suggestedSet.has(String(opt.value))) {
          suggested.push({ ...opt, isSuggested: true })
        } else {
          rest.push(opt)
        }
      }
      return [...suggested, ...rest]
    }

    return matching
  }, [options, query, suggestedSet])

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth
    const maxMenuHeight = 280
    const spaceBelow = viewportHeight - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow
    const width = Math.min(Math.max(rect.width, 300), viewportWidth - 24)
    const left = Math.min(rect.left, viewportWidth - width - 12)

    setMenuStyle({
      position: 'fixed',
      left: Math.max(12, left),
      width,
      ...(openUpward
        ? { bottom: viewportHeight - rect.top + 4, maxHeight: Math.min(maxMenuHeight, spaceAbove) }
        : { top: rect.bottom + 4, maxHeight: Math.min(maxMenuHeight, Math.max(160, spaceBelow)) }),
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return undefined
    updatePosition()
    const frameId = requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frameId)
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return undefined

    const handleOutside = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return
      }
      setOpen(false)
    }

    const handleScrollOrResize = (event) => {
      if (menuRef.current?.contains(event.target)) {
        return
      }
      updatePosition()
    }

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)

    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [open, updatePosition])

  const handleToggle = () => {
    if (disabled) return
    setOpen((prev) => {
      if (!prev) {
        setQuery('')
        setHighlightIndex(0)
      }
      return !prev
    })
  }

  const handleSelect = (nextValue) => {
    onChange(nextValue)
    setOpen(false)
    setQuery('')
  }

  const handleKeyDown = (event) => {
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightIndex((prev) =>
        filteredOptions.length === 0 ? 0 : Math.min(prev + 1, filteredOptions.length - 1),
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightIndex((prev) => Math.max(prev - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const target = filteredOptions[highlightIndex]
      if (target) {
        handleSelect(String(target.value))
      }
    }
  }

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex h-8 w-full items-center justify-between gap-2 rounded-md border bg-[var(--wf-bg-primary)] px-2.5 text-left text-[13px] transition-colors focus:bg-[var(--wf-bg-card)] focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? 'border-[var(--wf-danger)] focus:border-[var(--wf-danger)] focus:ring-[var(--wf-danger)]/20'
            : 'border-[var(--wf-border)] focus:border-[var(--wf-blue)] focus:ring-[var(--wf-blue)]/20'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? 'text-[var(--wf-text-primary)]'
              : 'text-[var(--wf-text-secondary)]'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--wf-text-secondary)]" />
      </button>

      {open && menuStyle
        ? createPortal(
            <div
              ref={menuRef}
              style={menuStyle}
              onKeyDown={handleKeyDown}
              className="z-50 flex flex-col overflow-hidden rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] shadow-md"
            >
              {/* Search Bar */}
              <div className="flex items-center gap-1.5 border-b border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-2.5 py-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--wf-text-secondary)]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setHighlightIndex(0)
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-[13px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/70 focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setHighlightIndex(0)
                      searchInputRef.current?.focus()
                    }}
                    className="rounded p-0.5 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)] hover:text-[var(--wf-text-primary)]"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {/* Options List */}
              <div className="min-h-0 flex-1 overflow-y-auto py-1" role="listbox">
                {value ? (
                  <button
                    type="button"
                    onClick={() => handleSelect('')}
                    className="flex w-full items-center px-3 py-1.5 text-left text-[12px] text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/60"
                  >
                    Clear selection
                  </button>
                ) : null}

                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[12px] text-[var(--wf-text-secondary)]">
                    No matching products found.
                  </div>
                ) : (
                  filteredOptions.map((opt, index) => {
                    const isSelected = String(opt.value) === String(value)
                    const isHighlighted = index === highlightIndex
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightIndex(index)}
                        onClick={() => handleSelect(String(opt.value))}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-[var(--wf-blue-bg)] font-medium text-[var(--wf-blue)]'
                            : isHighlighted
                              ? 'bg-[var(--wf-bg-hover)]/60 text-[var(--wf-text-primary)]'
                              : 'text-[var(--wf-text-primary)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate">{opt.label}</span>
                            {opt.isSuggested ? (
                              <span className="shrink-0 rounded bg-[var(--wf-blue-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--wf-blue)]">
                                Suggested
                              </span>
                            ) : null}
                          </div>
                          {opt.meta ? (
                            <div className="text-[11px] text-[var(--wf-text-secondary)]">
                              {opt.meta}
                            </div>
                          ) : null}
                        </div>
                        {isSelected ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                      </button>
                    )
                  })
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

