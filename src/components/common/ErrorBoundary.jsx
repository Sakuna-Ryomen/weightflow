import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from './Button'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
    this.handleReload = this.handleReload.bind(this)
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'An unexpected interface error occurred.',
    }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[WeightFlow] Unhandled UI error:', error, errorInfo)
  }

  handleReload() {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--wf-bg-primary)] p-6 text-[var(--wf-text-primary)]">
        <div className="w-full max-w-md rounded-xl border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-6 shadow-sm">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-[18px] font-semibold text-[var(--wf-text-primary)]">
            Something went wrong
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--wf-text-secondary)]">
            WeightFlow encountered an unexpected error while rendering this view. Your saved products,
            conversations, and calculations are safe.
          </p>
          {this.state.errorMessage ? (
            <div className="mt-4 rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-3 py-2 text-[12px] text-[var(--wf-text-secondary)] break-words">
              {this.state.errorMessage}
            </div>
          ) : null}
          <div className="mt-5 flex justify-end">
            <Button variant="primary" size="md" onClick={this.handleReload}>
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </Button>
          </div>
        </div>
      </div>
    )
  }
}
