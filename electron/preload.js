const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('weightflow', {
  app: {
    ping: () => ipcRenderer.invoke('app:ping'),
    getInfo: () => ipcRenderer.invoke('app:getInfo'),
    openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),
  },
  settings: {
    getTheme: () => ipcRenderer.invoke('settings:getTheme'),
    setTheme: (theme) => ipcRenderer.invoke('settings:setTheme', theme),
  },
  products: {
    list: () => ipcRenderer.invoke('products:list'),
    search: (query) => ipcRenderer.invoke('products:search', query),
    create: (product) => ipcRenderer.invoke('products:create', product),
    update: (id, product) => ipcRenderer.invoke('products:update', id, product),
    delete: (id) => ipcRenderer.invoke('products:delete', id),
    listAliases: () => ipcRenderer.invoke('products:listAliases'),
    saveAliases: (entries) => ipcRenderer.invoke('products:saveAliases', entries),
    deleteAlias: (id) => ipcRenderer.invoke('products:deleteAlias', id),
    parseSpreadsheet: (payload) => ipcRenderer.invoke('products:parseSpreadsheet', payload),
    bulkImport: (payload) => ipcRenderer.invoke('products:bulkImport', payload),
  },
  conversations: {
    list: () => ipcRenderer.invoke('conversations:list'),
    search: (query) => ipcRenderer.invoke('conversations:search', query),
    create: (title) => ipcRenderer.invoke('conversations:create', title),
    get: (id) => ipcRenderer.invoke('conversations:get', id),
    rename: (id, title) => ipcRenderer.invoke('conversations:rename', id, title),
    delete: (id) => ipcRenderer.invoke('conversations:delete', id),
    addMessage: (payload) => ipcRenderer.invoke('conversations:addMessage', payload),
  },
  invoices: {
    saveAttachment: (payload) => ipcRenderer.invoke('invoices:saveAttachment', payload),
  },
  calculations: {
    saveSnapshot: (payload) => ipcRenderer.invoke('calculations:saveSnapshot', payload),
    listByConversation: (conversationId) =>
      ipcRenderer.invoke('calculations:listByConversation', conversationId),
  },
})
