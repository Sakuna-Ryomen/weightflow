import { Moon, Sun } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ToastProvider } from './components/common/Toast'
import { AppShell } from './components/layout/AppShell'
import { Sidebar } from './components/sidebar/Sidebar'
import { useTheme } from './hooks/useTheme'
import { useToast } from './hooks/useToast'
import { ChatPage } from './pages/ChatPage'
import { ProductsPage } from './pages/ProductsPage'
import { SettingsPage } from './pages/SettingsPage'
import { calculateInvoiceTotals } from './services/calculationService'
import { matchInvoiceItems, normalizeText } from './services/matchingService'
import { extractInvoiceFromPdf } from './services/pdfService'

function WeightFlowApp() {
  const hasConversationsBridge =
    typeof window !== 'undefined' && Boolean(window.weightflow?.conversations)

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activePage, setActivePage] = useState('chat')
  const [conversations, setConversations] = useState([])
  const [loadingConversations, setLoadingConversations] = useState(
    hasConversationsBridge,
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [activeConversation, setActiveConversation] = useState(null)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [processingInvoice, setProcessingInvoice] = useState(false)
  const [confirmingReview, setConfirmingReview] = useState(false)
  const [pendingReview, setPendingReview] = useState(null)
  const [products, setProducts] = useState([])
  const [ipcReady, setIpcReady] = useState(false)

  const { theme, setTheme, toggleTheme } = useTheme()
  const { showToast } = useToast()

  const listRequestIdRef = useRef(0)
  const selectRequestIdRef = useRef(0)
  const activeConversationIdRef = useRef(null)
  const searchQueryRef = useRef('')

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId
  }, [activeConversationId])

  useEffect(() => {
    searchQueryRef.current = searchQuery
  }, [searchQuery])

  const handleSearchChange = (value) => {
    searchQueryRef.current = value
    setSearchQuery(value)
  }

  useEffect(() => {
    let mounted = true
    async function checkIpc() {
      try {
        if (window.weightflow?.app?.ping) {
          const res = await window.weightflow.app.ping()
          if (mounted && res?.ok) {
            setIpcReady(true)
          }
        }
      } catch {
        if (mounted) setIpcReady(false)
      }
    }
    checkIpc()
    return () => {
      mounted = false
    }
  }, [])

  const fetchConversations = useCallback(
    async (query = '') => {
      const api = window.weightflow?.conversations
      if (!api) return

      const requestId = ++listRequestIdRef.current
      setLoadingConversations(true)

      try {
        const trimmed = query.trim()
        const response = trimmed ? await api.search(trimmed) : await api.list()
        if (requestId !== listRequestIdRef.current) return

        if (response?.ok) {
          setConversations(Array.isArray(response.data) ? response.data : [])
        } else {
          showToast({
            message: response?.error || 'Failed to load conversations.',
            type: 'error',
          })
        }
      } catch (error) {
        if (requestId !== listRequestIdRef.current) return
        showToast({
          message:
            error instanceof Error
              ? error.message
              : 'Failed to load conversations.',
          type: 'error',
        })
      } finally {
        if (requestId === listRequestIdRef.current) {
          setLoadingConversations(false)
        }
      }
    },
    [showToast],
  )

  useEffect(() => {
    if (!hasConversationsBridge) {
      return undefined
    }

    const delay = searchQuery.trim() ? 180 : 0
    const timer = setTimeout(() => {
      fetchConversations(searchQuery)
    }, delay)

    return () => clearTimeout(timer)
  }, [hasConversationsBridge, searchQuery, fetchConversations])

  const loadProducts = useCallback(async () => {
    const api = window.weightflow?.products
    if (!api) return []

    try {
      const response = await api.list()
      if (response?.ok && Array.isArray(response.data)) {
        setProducts(response.data)
        return response.data
      }
    } catch {
      // Keep the last loaded products list if refresh fails.
    }
    return null
  }, [])

  const loadAliases = useCallback(async () => {
    const api = window.weightflow?.products
    if (!api?.listAliases) return []

    try {
      const response = await api.listAliases()
      if (response?.ok && Array.isArray(response.data)) {
        return response.data
      }
    } catch {
      // Fallback to empty alias list if refresh fails.
    }
    return []
  }, [])

  useEffect(() => {
    if (activePage !== 'chat') {
      return undefined
    }

    const timer = setTimeout(() => {
      loadProducts()
    }, 0)

    return () => clearTimeout(timer)
  }, [activePage, loadProducts])

  const syncConversationState = useCallback(
    async (targetId, latestConversation, newMessages, expectedCurrentId) => {
      if (activeConversationIdRef.current === expectedCurrentId) {
        activeConversationIdRef.current = targetId
        setActiveConversationId(targetId)
        setActiveConversation((prev) => ({
          ...latestConversation,
          messages:
            prev && prev.id === targetId
              ? [...(prev.messages || []), ...newMessages]
              : newMessages,
        }))
      }

      if (searchQueryRef.current.trim()) {
        await fetchConversations(searchQueryRef.current)
      } else {
        setConversations((prev) => [
          latestConversation,
          ...prev.filter((chat) => chat.id !== targetId),
        ])
      }
    },
    [fetchConversations],
  )

  const selectedConversationSummary =
    conversations.find((item) => item.id === activeConversationId) || null

  const handleNewChat = () => {
    selectRequestIdRef.current += 1
    activeConversationIdRef.current = null
    setActivePage('chat')
    setActiveConversationId(null)
    setActiveConversation(null)
    setLoadingMessages(false)
  }

  const handleSelectConversation = async (conversationId) => {
    setActivePage('chat')
    activeConversationIdRef.current = conversationId
    setActiveConversationId(conversationId)

    const api = window.weightflow?.conversations
    if (!api) {
      setActiveConversation(null)
      setLoadingMessages(false)
      return
    }

    const requestId = ++selectRequestIdRef.current
    setActiveConversation(null)
    setLoadingMessages(true)

    try {
      const response = await api.get(conversationId)
      if (requestId !== selectRequestIdRef.current) return

      if (response?.ok && response.data) {
        setActiveConversation(response.data)
      } else {
        showToast({
          message: response?.error || 'Failed to load conversation.',
          type: 'error',
        })
        activeConversationIdRef.current = null
        setActiveConversationId(null)
        setActiveConversation(null)
      }
    } catch (error) {
      if (requestId !== selectRequestIdRef.current) return
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Failed to load conversation.',
        type: 'error',
      })
      activeConversationIdRef.current = null
      setActiveConversationId(null)
      setActiveConversation(null)
    } finally {
      if (requestId === selectRequestIdRef.current) {
        setLoadingMessages(false)
      }
    }
  }

  const handleRenameConversation = async (conversationId, newTitle) => {
    const api = window.weightflow?.conversations
    if (!api) {
      showToast({
        message: 'Electron conversation bridge is not available.',
        type: 'error',
      })
      return { ok: false }
    }

    try {
      const response = await api.rename(conversationId, newTitle)
      if (!response?.ok || !response.data) {
        showToast({
          message: response?.error || 'Failed to rename conversation.',
          type: 'error',
        })
        return { ok: false }
      }

      const updated = response.data
      setActiveConversation((prev) =>
        prev && prev.id === conversationId ? { ...prev, ...updated } : prev,
      )
      if (searchQueryRef.current.trim()) {
        await fetchConversations(searchQueryRef.current)
      } else {
        setConversations((prev) => [
          updated,
          ...prev.filter((chat) => chat.id !== conversationId),
        ])
      }
      showToast({ message: 'Conversation renamed.', type: 'success' })
      return { ok: true }
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Failed to rename conversation.',
        type: 'error',
      })
      return { ok: false }
    }
  }

  const handleDeleteConversation = async (conversationId) => {
    const api = window.weightflow?.conversations
    if (!api) {
      showToast({
        message: 'Electron conversation bridge is not available.',
        type: 'error',
      })
      return { ok: false }
    }

    try {
      const response = await api.delete(conversationId)
      if (!response?.ok) {
        showToast({
          message: response?.error || 'Failed to delete conversation.',
          type: 'error',
        })
        return { ok: false }
      }

      setConversations((prev) => prev.filter((chat) => chat.id !== conversationId))
      setPendingReview((prev) =>
        prev?.conversationId === conversationId ? null : prev,
      )
      if (activeConversationIdRef.current === conversationId) {
        selectRequestIdRef.current += 1
        activeConversationIdRef.current = null
        setActiveConversationId(null)
        setActiveConversation(null)
        setLoadingMessages(false)
      }
      showToast({ message: 'Conversation deleted.', type: 'info' })
      return { ok: true }
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Failed to delete conversation.',
        type: 'error',
      })
      return { ok: false }
    }
  }

  const handleSendMessage = async ({ text, file }) => {
    const api = window.weightflow?.conversations
    if (!api || sending || processingInvoice) {
      return { ok: false }
    }

    const trimmedText = text.trim()
    const autoTitle = file
      ? file.name.replace(/\.pdf$/i, '') || file.name
      : trimmedText.slice(0, 42) + (trimmedText.length > 42 ? '...' : '')

    const initialConversationId = activeConversationIdRef.current
    let targetId = initialConversationId

    setSending(true)
    if (file) {
      setProcessingInvoice(true)
    }

    try {
      let attachmentName = null
      let attachmentPath = null
      let pdfBuffer = null

      if (file) {
        const invoicesApi = window.weightflow?.invoices
        if (!invoicesApi?.saveAttachment) {
          showToast({
            message: 'Invoice attachment service is unavailable.',
            type: 'error',
          })
          return { ok: false }
        }

        pdfBuffer = await file.arrayBuffer()
        const saveRes = await invoicesApi.saveAttachment({
          fileName: file.name,
          bytes: new Uint8Array(pdfBuffer),
        })

        if (!saveRes?.ok || !saveRes.data) {
          showToast({
            message: saveRes?.error || 'Failed to save PDF attachment.',
            type: 'error',
          })
          return { ok: false }
        }

        attachmentName = saveRes.data.attachment_name
        attachmentPath = saveRes.data.attachment_path
      }

      if (!targetId) {
        const createRes = await api.create(autoTitle || 'New Calculation')
        if (!createRes?.ok || !createRes.data) {
          showToast({
            message: createRes?.error || 'Failed to create conversation.',
            type: 'error',
          })
          return { ok: false }
        }
        targetId = createRes.data.id
      }

      const userMsgRes = await api.addMessage({
        conversation_id: targetId,
        role: 'user',
        content: text,
        attachment_name: attachmentName,
        attachment_path: attachmentPath,
        auto_title: autoTitle || 'New Calculation',
      })

      if (!userMsgRes?.ok || !userMsgRes.data) {
        showToast({
          message: userMsgRes?.error || 'Failed to save message.',
          type: 'error',
        })
        if (!initialConversationId) {
          await fetchConversations(searchQueryRef.current)
        }
        return { ok: false }
      }

      await syncConversationState(
        targetId,
        userMsgRes.data.conversation,
        [userMsgRes.data.message],
        initialConversationId,
      )

      if (file) {
        setPendingReview((prev) =>
          prev?.conversationId === targetId ? null : prev,
        )

        const extraction = await extractInvoiceFromPdf(pdfBuffer)

        if (!extraction?.ok) {
          const errorMessage =
            extraction?.error || 'Failed to extract text from PDF.'
          const errMsgRes = await api.addMessage({
            conversation_id: targetId,
            role: 'assistant',
            content: errorMessage,
          })

          if (errMsgRes?.ok && errMsgRes.data) {
            await syncConversationState(
              targetId,
              errMsgRes.data.conversation,
              [errMsgRes.data.message],
              targetId,
            )
          }

          showToast({ message: errorMessage, type: 'error' })
          return { ok: true }
        }

        const [freshProducts, savedAliases] = await Promise.all([
          loadProducts(),
          loadAliases(),
        ])
        const catalogProducts = Array.isArray(freshProducts)
          ? freshProducts
          : products
        const matchedItems = matchInvoiceItems(
          extraction.items,
          catalogProducts,
          savedAliases,
        )

        const assistantContent =
          extraction.items.length > 0
            ? 'Invoice extracted successfully. Please review the detected products below before calculating.'
            : 'No product line items were automatically detected in this PDF. You can inspect the extracted text or add rows manually below.'

        const assistantMsgRes = await api.addMessage({
          conversation_id: targetId,
          role: 'assistant',
          content: assistantContent,
        })

        if (assistantMsgRes?.ok && assistantMsgRes.data) {
          await syncConversationState(
            targetId,
            assistantMsgRes.data.conversation,
            [assistantMsgRes.data.message],
            targetId,
          )
        } else {
          showToast({
            message:
              assistantMsgRes?.error || 'Failed to save assistant response.',
            type: 'error',
          })
        }

        setPendingReview({
          conversationId: targetId,
          fileName: attachmentName || file.name,
          pageCount: extraction.pageCount || 1,
          rawText: extraction.rawText || '',
          items: matchedItems,
        })

        return { ok: true }
      }

      const catalogCount = products.length
      const assistantContent =
        catalogCount > 0
          ? `Attach a PDF invoice below (drag and drop or browse) to extract product quantities, match against your ${catalogCount} saved ${catalogCount === 1 ? 'product' : 'products'}, and calculate boxes and shipment weight.`
          : 'Add your products on the Products page (or import an Excel/CSV sheet), then attach a PDF invoice below to calculate boxes and total shipment weight.'

      const assistantMsgRes = await api.addMessage({
        conversation_id: targetId,
        role: 'assistant',
        content: assistantContent,
      })

      if (!assistantMsgRes?.ok || !assistantMsgRes.data) {
        showToast({
          message:
            assistantMsgRes?.error || 'Failed to save assistant response.',
          type: 'error',
        })
        return { ok: false }
      }

      await syncConversationState(
        targetId,
        assistantMsgRes.data.conversation,
        [assistantMsgRes.data.message],
        targetId,
      )

      return { ok: true }
    } catch (error) {
      showToast({
        message:
          error instanceof Error ? error.message : 'Failed to send message.',
        type: 'error',
      })
      return { ok: false }
    } finally {
      setProcessingInvoice(false)
      setSending(false)
    }
  }

  const handleUpdateReviewItem = (itemId, updates) => {
    setPendingReview((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId ? { ...item, ...updates } : item,
        ),
      }
    })
  }

  const handleAddReviewItem = () => {
    setPendingReview((prev) => {
      if (!prev) return prev
      const nextId = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: nextId,
            rawLine: '',
            productName: '',
            quantity: '',
            unit: null,
            status: 'unmatched',
            matchType: 'manual',
            confidence: 0,
            needsConfirmation: true,
            matchedProductId: null,
            matchedProduct: null,
            candidates: [],
          },
        ],
      }
    })
  }

  const handleRemoveReviewItem = (itemId) => {
    setPendingReview((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== itemId),
      }
    })
  }

  const handleCancelReview = () => {
    setPendingReview(null)
  }

  const handleConfirmReview = async () => {
    const calculationsApi = window.weightflow?.calculations
    const activeReview = pendingReview
    if (!activeReview || confirmingReview) return

    if (!calculationsApi?.saveSnapshot) {
      showToast({
        message: 'Calculation snapshot service is unavailable.',
        type: 'error',
      })
      return
    }

    if (!Array.isArray(activeReview.items) || activeReview.items.length === 0) {
      showToast({
        message: 'Add at least one item before calculating.',
        type: 'error',
      })
      return
    }

    const productsById = new Map(
      products.map((product) => [Number(product.id), product]),
    )
    const reviewedRows = activeReview.items.map((item) => {
      const matchedProduct =
        item.matchedProductId !== null && item.matchedProductId !== undefined
          ? productsById.get(Number(item.matchedProductId)) || null
          : null
      return {
        matchedProduct,
        quantity: item.quantity,
        productName: item.productName,
      }
    })

    let calcResult
    try {
      calcResult = calculateInvoiceTotals(reviewedRows)
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Unable to calculate invoice totals. Check your matched products and quantities.',
        type: 'error',
      })
      return
    }

    const aliasEntriesMap = new Map()
    for (const row of reviewedRows) {
      const aliasRaw =
        typeof row.productName === 'string'
          ? row.productName.trim().replace(/\s+/g, ' ')
          : ''
      if (!aliasRaw) continue

      const aliasNormalized = normalizeText(aliasRaw)
      const productNormalized = normalizeText(row.matchedProduct.product_name)
      if (!aliasNormalized || aliasNormalized === productNormalized) {
        continue
      }

      aliasEntriesMap.set(aliasNormalized, {
        alias_raw: aliasRaw,
        alias_normalized: aliasNormalized,
        product_id: row.matchedProduct.id,
      })
    }
    const aliasEntries = Array.from(aliasEntriesMap.values())

    setConfirmingReview(true)
    try {
      let rememberedCount = 0
      if (aliasEntries.length > 0 && window.weightflow?.products?.saveAliases) {
        try {
          const aliasRes = await window.weightflow.products.saveAliases(aliasEntries)
          if (aliasRes?.ok) {
            rememberedCount =
              typeof aliasRes.data?.savedCount === 'number'
                ? aliasRes.data.savedCount
                : aliasEntries.length
          }
        } catch {
          // Do not block calculation if saving alias memory fails.
        }
      }

      const response = await calculationsApi.saveSnapshot({
        conversation_id: activeReview.conversationId,
        invoice_filename: activeReview.fileName,
        assistant_content: 'Calculation completed successfully.',
        ...calcResult,
      })

      if (!response?.ok || !response.data) {
        showToast({
          message: response?.error || 'Failed to save calculation snapshot.',
          type: 'error',
        })
        return
      }

      await syncConversationState(
        activeReview.conversationId,
        response.data.conversation,
        [response.data.message],
        activeReview.conversationId,
      )
      setPendingReview(null)

      const snapshot = response.data.calculation || calcResult
      const boxLabel = snapshot.total_boxes === 1 ? 'box' : 'boxes'
      const summaryToast = `Calculation completed: ${snapshot.total_boxes} ${boxLabel}, ${snapshot.total_weight} kg total.`
      showToast({
        message:
          rememberedCount > 0
            ? `${summaryToast} (${rememberedCount} ${rememberedCount === 1 ? 'alias' : 'aliases'} remembered)`
            : summaryToast,
        type: 'success',
      })
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Failed to save calculation snapshot.',
        type: 'error',
      })
    } finally {
      setConfirmingReview(false)
    }
  }

  const getHeaderTitle = () => {
    if (activePage === 'products') return 'Products'
    if (activePage === 'settings') return 'Settings'
    return (
      activeConversation?.title ||
      selectedConversationSummary?.title ||
      'New Calculation'
    )
  }

  return (
    <AppShell
      sidebarCollapsed={sidebarCollapsed}
      onExpandSidebar={() => setSidebarCollapsed(false)}
      headerTitle={getHeaderTitle()}
      headerRight={
        <>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] text-[var(--wf-text-secondary)] transition-colors hover:bg-[var(--wf-bg-hover)]/60 hover:text-[var(--wf-text-primary)]"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {!hasConversationsBridge && !ipcReady ? (
            <span className="inline-flex items-center rounded-md bg-[var(--wf-bg-sidebar)] px-2 py-0.5 text-[11px] font-medium text-[var(--wf-text-secondary)]">
              Web Preview
            </span>
          ) : null}
        </>
      }
      sidebar={
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(true)}
          activePage={activePage}
          onNavigate={setActivePage}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          loadingConversations={loadingConversations}
        />
      }
    >
      {activePage === 'chat' ? (
        <ChatPage
          conversation={activeConversation}
          onSendMessage={handleSendMessage}
          loadingMessages={loadingMessages}
          sending={sending}
          pendingReview={pendingReview}
          processingInvoice={processingInvoice}
          confirmingReview={confirmingReview}
          products={products}
          onUpdateReviewItem={handleUpdateReviewItem}
          onAddReviewItem={handleAddReviewItem}
          onRemoveReviewItem={handleRemoveReviewItem}
          onConfirmReview={handleConfirmReview}
          onCancelReview={handleCancelReview}
        />
      ) : null}
      {activePage === 'products' ? <ProductsPage /> : null}
      {activePage === 'settings' ? (
        <SettingsPage theme={theme} onChangeTheme={setTheme} />
      ) : null}
    </AppShell>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <WeightFlowApp />
    </ToastProvider>
  )
}
