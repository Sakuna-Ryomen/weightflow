import { Info, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ChatMessageBubble } from '../components/chat/ChatMessageBubble'
import { FileUploadArea } from '../components/chat/FileUploadArea'
import { Button } from '../components/common/Button'
import { LoadingIndicator } from '../components/common/LoadingIndicator'
import { InvoiceReviewCard } from '../components/invoice/InvoiceReviewCard'
import { useToast } from '../hooks/useToast'

export function ChatPage({
  conversation,
  onSendMessage,
  loadingMessages = false,
  sending = false,
  pendingReview = null,
  processingInvoice = false,
  confirmingReview = false,
  products = [],
  onUpdateReviewItem,
  onAddReviewItem,
  onRemoveReviewItem,
  onConfirmReview,
  onCancelReview,
}) {
  const hasConversationsBridge =
    typeof window !== 'undefined' && Boolean(window.weightflow?.conversations)

  const [inputText, setInputText] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const scrollContainerRef = useRef(null)
  const { showToast } = useToast()

  const messages = conversation?.messages || []
  const showReviewCard = Boolean(
    pendingReview && conversation?.id && pendingReview.conversationId === conversation.id,
  )

  useEffect(() => {
    if (!loadingMessages && (messages.length > 0 || showReviewCard || processingInvoice)) {
      const container = scrollContainerRef.current
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: 'smooth',
        })
      }
    }
  }, [conversation?.id, messages.length, loadingMessages, showReviewCard, processingInvoice])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (sending || processingInvoice || !hasConversationsBridge) return

    const trimmed = inputText.trim()
    if (!trimmed && !selectedFile) return

    const result = await onSendMessage({
      text: trimmed || `Process attached invoice: ${selectedFile.name}`,
      file: selectedFile,
    })

    if (result?.ok !== false) {
      setInputText('')
      setSelectedFile(null)
    }
  }

  const composerDisabled =
    sending || processingInvoice || loadingMessages || !hasConversationsBridge

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--wf-bg-primary)]">
      {/* Message Area */}
      <div ref={scrollContainerRef} className="relative min-h-0 flex-1 overflow-y-auto px-6 py-6">
        {!hasConversationsBridge ? (
          <div className="mx-auto flex h-full max-w-2xl items-center justify-center">
            <div className="w-full rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]">
                  <Info className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--wf-text-primary)]">
                    Desktop App Mode Required
                  </h3>
                  <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
                    Local storage is unavailable in browser preview mode. Launch the WeightFlow
                    desktop application to process invoices and save calculation history.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : loadingMessages ? (
          <div className="mx-auto flex h-full max-w-3xl items-center justify-center">
            <LoadingIndicator label="Loading conversation..." />
          </div>
        ) : messages.length === 0 && !showReviewCard && !processingInvoice ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <h2 className="text-[24px] font-semibold tracking-tight text-[var(--wf-text-primary)]">
              How can I help you today?
            </h2>
            <p className="mt-2 text-[14px] text-[var(--wf-text-secondary)]">
              Upload an invoice to calculate product quantities and shipment weight.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col gap-4">
            {messages.map((message) => (
              <ChatMessageBubble key={message.id} message={message} />
            ))}
            {processingInvoice ? (
              <div className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-4 py-3">
                <LoadingIndicator label="Extracting invoice text and matching products..." />
              </div>
            ) : null}
            {showReviewCard ? (
              <InvoiceReviewCard
                review={pendingReview}
                products={products}
                onUpdateItem={onUpdateReviewItem}
                onAddManualItem={onAddReviewItem}
                onRemoveItem={onRemoveReviewItem}
                onConfirm={onConfirmReview}
                onCancel={onCancelReview}
                submitting={confirmingReview}
              />
            ) : null}
          </div>
        )}
      </div>

      {/* Bottom Upload + Composer */}
      <div className="border-t border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-6 py-4">
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl flex-col gap-3">
          <div className={composerDisabled ? 'pointer-events-none opacity-60' : ''}>
            <FileUploadArea
              selectedFile={selectedFile}
              onSelectFile={setSelectedFile}
              onRemoveFile={() => setSelectedFile(null)}
              onInvalidFile={(msg) => showToast({ message: msg, type: 'error' })}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
              disabled={composerDisabled}
              placeholder={
                hasConversationsBridge
                  ? 'Ask WeightFlow to calculate an invoice or describe your request...'
                  : 'Run WeightFlow desktop app to send and persist messages...'
              }
              className="h-10 flex-1 rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-3.5 text-[13px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/80 focus:border-[var(--wf-blue)] focus:bg-[var(--wf-bg-card)] focus:outline-none focus:ring-2 focus:ring-[var(--wf-blue)]/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={composerDisabled || (!inputText.trim() && !selectedFile)}
            >
              <Send className="h-4 w-4" />
              <span>{processingInvoice ? 'Processing...' : sending ? 'Sending...' : 'Send'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
