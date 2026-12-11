const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Param Computers Admissions',
    icon: path.join(__dirname, '../build/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// Handle PDF printing from renderer process
ipcMain.handle('print-pdf', async (event, pdfBytes) => {
  let tempPath = '';
  let printWindow = null;
  try {
    printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        plugins: true,
      },
    });

    const buffer = Buffer.from(pdfBytes);
    tempPath = path.join(app.getPath('temp'), `receipt-${Date.now()}.pdf`);
    fs.writeFileSync(tempPath, buffer);

    const fileUrl = pathToFileURL(tempPath).href;

    return new Promise((resolve) => {
      let isDone = false;

      const cleanup = () => {
        if (isDone) return;
        isDone = true;
        clearTimeout(loadTimeout);
        setTimeout(() => {
          try {
            if (printWindow && !printWindow.isDestroyed()) printWindow.close();
            if (tempPath && fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
          } catch (e) {
            console.error('Cleanup error:', e);
          }
        }, 1000);
      };

      const loadTimeout = setTimeout(() => {
        cleanup();
        resolve({ success: false, error: 'PDF failed to load for printing (timeout)' });
      }, 10000);

      printWindow.webContents.once('did-fail-load', (event, errorCode, errorDescription) => {
        cleanup();
        resolve({ success: false, error: `Failed to load PDF (${errorCode}: ${errorDescription})` });
      });

      printWindow.webContents.once('did-finish-load', () => {
        printWindow.webContents.print(
          { silent: false, printBackground: true },
          (success, errorType) => {
            cleanup();
            resolve({ success, failureReason: errorType });
          }
        );
      });

      printWindow.loadURL(fileUrl).catch((err) => {
        cleanup();
        resolve({ success: false, error: err.message });
      });
    });
  } catch (err) {
    console.error('Error handling print-pdf:', err);
    if (printWindow && !printWindow.isDestroyed()) {
      try {
        printWindow.close();
      } catch (_) {}
    }
    if (tempPath && fs.existsSync(tempPath)) {
      try {
        fs.unlinkSync(tempPath);
      } catch (_) {}
    }
    return { success: false, error: err.message };
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
