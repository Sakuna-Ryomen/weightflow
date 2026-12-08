import { FileText, Scale, User } from 'lucide-react'
import { CalculationResultCard } from '../invoice/CalculationResultCard'

export function ChatMessageBubble({ message }) {
  const isUser = message.role === 'user'
  const attachmentName = message.attachment_name || message.attachmentName
  const calculation = !isUser ? message.calculation : null

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`flex items-start gap-3 ${
          calculation ? 'w-full max-w-4xl' : 'max-w-2xl'
        } ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
      >
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
            isUser
              ? 'border-[var(--wf-blue)] bg-[var(--wf-blue)] text-white'
              : 'border-[var(--wf-border)] bg-[var(--wf-bg-card)] text-[var(--wf-blue)]'
          }`}
        >
          {isUser ? <User className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
        </div>

        <div
          className={`rounded-lg border px-4 py-2.5 text-[13px] leading-relaxed ${
            calculation ? 'min-w-0 flex-1' : ''
          } ${
            isUser
              ? 'border-[var(--wf-blue)]/25 bg-[var(--wf-blue-bg)] text-[var(--wf-text-primary)]'
              : 'border-[var(--wf-border)] bg-[var(--wf-bg-card)] text-[var(--wf-text-primary)]'
          }`}
        >
          {attachmentName ? (
            <div className="mb-2 inline-flex items-center gap-1.5 rounded border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-2.5 py-1 text-[12px] font-medium text-[var(--wf-text-primary)]">
              <FileText className="h-3.5 w-3.5 text-[var(--wf-blue)]" />
              <span>{attachmentName}</span>
            </div>
          ) : null}
          <p className="whitespace-pre-wrap">{message.content}</p>
          {calculation ? (
            <div className="mt-3">
              <CalculationResultCard calculation={calculation} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
