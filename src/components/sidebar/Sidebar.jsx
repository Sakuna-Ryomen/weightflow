import {
  MessageSquare,
  MoreHorizontal,
  Package,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '../common/Button'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { Dialog } from '../common/Dialog'
import { Dropdown } from '../common/Dropdown'
import { Input } from '../common/Input'
import { LoadingIndicator } from '../common/LoadingIndicator'

export function Sidebar({
  collapsed,
  onToggleCollapse,
  activePage,
  onNavigate,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  searchQuery = '',
  onSearchChange,
  loadingConversations = false,
}) {
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  if (collapsed) {
    return null
  }

  const hasSearch = searchQuery.length > 0

  const handleRenameSubmit = async (event) => {
    event.preventDefault()
    if (!renameTarget || renaming) return
    const trimmed = renameValue.trim()
    if (!trimmed) return

    setRenaming(true)
    try {
      const result = await onRenameConversation(renameTarget.id, trimmed)
      if (result?.ok !== false) {
        setRenameTarget(null)
        setRenameValue('')
      }
    } finally {
      setRenaming(false)
    }
  }

  return (
    <>
      <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)]">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src="./icon.png"
              alt="WeightFlow"
              className="h-8 w-8 shrink-0 rounded-md object-contain"
            />
            <div>
              <div className="text-[14px] font-semibold tracking-tight text-[var(--wf-text-primary)]">
                WeightFlow
              </div>
              <div className="text-[11px] text-[var(--wf-text-secondary)]">
                Invoice Calculator
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-md p-1.5 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/70 hover:text-[var(--wf-text-primary)]"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* New Chat + Search */}
        <div className="space-y-2.5 px-3 pb-3">
          <Button
            variant="primary"
            size="md"
            className="w-full justify-start"
            onClick={onNewChat}
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </Button>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--wf-text-secondary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => onSearchChange?.(event.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="h-8 w-full rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] pr-8 pl-8 text-[12px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/80 focus:border-[var(--wf-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--wf-blue)]/20"
            />
            {hasSearch ? (
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/60 hover:text-[var(--wf-text-primary)]"
                aria-label="Clear search"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Recent Chats */}
        <div className="flex min-h-0 flex-1 flex-col px-2">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wf-text-secondary)]">
              Recent Chats
            </span>
            {loadingConversations && conversations.length > 0 ? (
              <LoadingIndicator size="sm" label="" />
            ) : null}
          </div>

          <div className="flex-1 space-y-0.5 overflow-y-auto pr-1">
            {loadingConversations && conversations.length === 0 ? (
              <div className="px-2 py-4">
                <LoadingIndicator size="sm" label="Loading conversations..." />
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-2 py-4 text-[12px] text-[var(--wf-text-secondary)]">
                {searchQuery.trim()
                  ? 'No matching conversations.'
                  : 'No conversations yet.'}
              </div>
            ) : (
              conversations.map((chat) => {
                const isActive = activePage === 'chat' && chat.id === activeConversationId
                return (
                  <div
                    key={chat.id}
                    onClick={() => onSelectConversation(chat.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-1 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                      isActive
                        ? 'bg-[var(--wf-blue-bg)] font-medium text-[var(--wf-blue)]'
                        : 'text-[var(--wf-text-primary)] hover:bg-[var(--wf-bg-hover)]/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{chat.title}</span>
                    </div>
                    <Dropdown
                      trigger={
                        <button
                          type="button"
                          className="rounded p-1 text-[var(--wf-text-secondary)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--wf-bg-hover)] hover:text-[var(--wf-text-primary)]"
                          aria-label={`Conversation options for ${chat.title}`}
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      }
                      items={[
                        {
                          label: 'Rename',
                          icon: Pencil,
                          onClick: () => {
                            setRenameTarget(chat)
                            setRenameValue(chat.title)
                          },
                        },
                        {
                          label: 'Delete',
                          icon: Trash2,
                          variant: 'danger',
                          onClick: () => setDeleteTarget(chat),
                        },
                      ]}
                    />
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Bottom Navigation */}
        <div className="space-y-1 border-t border-[var(--wf-border)] p-2.5">
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
              activePage === 'products'
                ? 'bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]'
                : 'text-[var(--wf-text-primary)] hover:bg-[var(--wf-bg-hover)]/60'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Products</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
              activePage === 'settings'
                ? 'bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]'
                : 'text-[var(--wf-text-primary)] hover:bg-[var(--wf-bg-hover)]/60'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Rename Conversation Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => {
          if (!renaming) {
            setRenameTarget(null)
          }
        }}
        title="Rename Conversation"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            id="rename-chat-input"
            label="Conversation Title"
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            placeholder="Enter a title"
            disabled={renaming}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={renaming}
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!renameValue.trim() || renaming}
            >
              {renaming ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Conversation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteConversation(deleteTarget.id)
          }
        }}
        title="Delete Conversation"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
      />
    </>
  )
}
