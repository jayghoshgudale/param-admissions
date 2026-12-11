export interface ElectronAPI {
  platform: string;
  printPdf: (pdfBytes: Uint8Array | ArrayBuffer) => Promise<{ success: boolean; failureReason?: string; error?: string }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
