const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  printPdf: (pdfBytes) => ipcRenderer.invoke('print-pdf', pdfBytes),
});
