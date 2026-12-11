import React, { useEffect, useState } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { getAppSettings, updateAppSettings, exportSystemBackup } from '../lib/settingsService';
import { AppSettings } from '../types';

export const Settings: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<AppSettings>>({
    institute_name: 'Param Computers',
    institute_address: '',
    institute_phone: '',
    logo_url: '',
    receipt_format: 'compact',
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await getAppSettings();
      setFormData(data);
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      await updateAppSettings(formData);
      setSuccessMessage('Institute settings updated successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      await exportSystemBackup();
      setSuccessMessage('Database backup exported successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage('Failed to export backup: ' + (err.message || err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-surface-bright">
      <TopHeader title="Settings" />

      <main className="flex-1 p-8 max-w-5xl mx-auto w-full space-y-8">
        {/* Banner Messages */}
        {successMessage && (
          <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-body-md text-body-md flex items-center gap-3 animate-in fade-in duration-200">
            <span className="material-symbols-outlined text-[20px]">check_circle</span>
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 rounded-lg bg-error/10 border border-error/30 text-error font-body-md text-body-md flex items-center gap-3 animate-in fade-in duration-200">
            <span className="material-symbols-outlined text-[20px]">error</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined animate-spin text-[32px] text-primary">
              progress_activity
            </span>
            <p className="font-body-md text-body-md text-secondary">Loading institute settings...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Main Settings Form (2 cols) */}
            <div className="md:col-span-2 space-y-8">
              {/* Section 1: Institute Info */}
              <form onSubmit={handleSave} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 shadow-sm space-y-6">
                <div className="flex items-center gap-3 border-b border-outline-variant pb-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[24px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-title-lg text-title-lg font-semibold text-on-surface m-0">
                      Institute Profile
                    </h3>
                    <p className="font-body-sm text-body-sm text-secondary m-0">
                      Appears on official PDF payment receipts and documents.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block font-body-sm text-body-sm font-medium text-on-surface mb-1">
                      Institute Name <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.institute_name || ''}
                      onChange={(e) => setFormData({ ...formData, institute_name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="e.g. Param Computers"
                    />
                  </div>

                  <div>
                    <label className="block font-body-sm text-body-sm font-medium text-on-surface mb-1">
                      Institute Address
                    </label>
                    <textarea
                      rows={2}
                      value={formData.institute_address || ''}
                      onChange={(e) => setFormData({ ...formData, institute_address: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all resize-none"
                      placeholder="e.g. Station Road, Near City Center, Kolhapur"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-body-sm text-body-sm font-medium text-on-surface mb-1">
                        Contact Phone / Mobile
                      </label>
                      <input
                        type="text"
                        value={formData.institute_phone || ''}
                        onChange={(e) => setFormData({ ...formData, institute_phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder="e.g. +91 98765 43210"
                      />
                    </div>

                    <div>
                      <label className="block font-body-sm text-body-sm font-medium text-on-surface mb-1">
                        Logo URL (Optional)
                      </label>
                      <input
                        type="url"
                        value={formData.logo_url || ''}
                        onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder="https://example.com/logo.png"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: App Preferences */}
                <div className="pt-4 border-t border-outline-variant space-y-4">
                  <h4 className="font-title-md text-title-md font-medium text-on-surface m-0">
                    Receipt Preferences
                  </h4>

                  <div>
                    <label className="block font-body-sm text-body-sm font-medium text-on-surface mb-2">
                      Default Receipt Format
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <label
                        className={`p-3.5 rounded-lg border cursor-pointer flex items-center gap-3 transition-all ${
                          formData.receipt_format === 'compact'
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-outline-variant bg-surface-container-low text-secondary hover:bg-surface-container'
                        }`}
                      >
                        <input
                          type="radio"
                          name="receipt_format"
                          value="compact"
                          checked={formData.receipt_format === 'compact'}
                          onChange={() => setFormData({ ...formData, receipt_format: 'compact' })}
                          className="sr-only"
                        />
                        <span className="material-symbols-outlined text-[22px]">receipt_long</span>
                        <div>
                          <span className="block font-title-sm text-title-sm font-medium text-on-surface">
                            Compact Receipt
                          </span>
                          <span className="block text-xs text-secondary">
                            Fast printing, thermal or half-page (500pt height)
                          </span>
                        </div>
                      </label>

                      <label
                        className={`p-3.5 rounded-lg border cursor-pointer flex items-center gap-3 transition-all ${
                          formData.receipt_format === 'a4'
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-outline-variant bg-surface-container-low text-secondary hover:bg-surface-container'
                        }`}
                      >
                        <input
                          type="radio"
                          name="receipt_format"
                          value="a4"
                          checked={formData.receipt_format === 'a4'}
                          onChange={() => setFormData({ ...formData, receipt_format: 'a4' })}
                          className="sr-only"
                        />
                        <span className="material-symbols-outlined text-[22px]">description</span>
                        <div>
                          <span className="block font-title-sm text-title-sm font-medium text-on-surface">
                            Full A4 Format
                          </span>
                          <span className="block text-xs text-secondary">
                            Standard full page receipt document
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-body-md text-body-md font-medium hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <span className="material-symbols-outlined animate-spin text-[18px]">
                          progress_activity
                        </span>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[18px]">save</span>
                        <span>Save Settings</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Sidebar Actions & Info (1 col) */}
            <div className="space-y-8">
              {/* Data Backup Card */}
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3 border-b border-outline-variant pb-3">
                  <div className="w-9 h-9 rounded-lg bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">download_for_offline</span>
                  </div>
                  <div>
                    <h3 className="font-title-md text-title-md font-semibold text-on-surface m-0">
                      System Backup
                    </h3>
                    <p className="font-body-xs text-body-xs text-secondary m-0">
                      Offline JSON snapshot
                    </p>
                  </div>
                </div>

                <p className="font-body-sm text-body-sm text-secondary leading-relaxed m-0">
                  Export all institute data (students, courses, batches, payments, and settings) to a local timestamped backup file.
                </p>

                <button
                  type="button"
                  onClick={handleExportBackup}
                  disabled={exporting}
                  className="w-full px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container text-on-surface font-body-md text-body-md font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {exporting ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[18px]">
                        progress_activity
                      </span>
                      <span>Exporting...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">download</span>
                      <span>Export Backup (.json)</span>
                    </>
                  )}
                </button>
              </div>

              {/* App System Details Card */}
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3 border-b border-outline-variant pb-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">info</span>
                  </div>
                  <div>
                    <h3 className="font-title-md text-title-md font-semibold text-on-surface m-0">
                      Application Info
                    </h3>
                    <p className="font-body-xs text-body-xs text-secondary m-0">
                      System specifications
                    </p>
                  </div>
                </div>

                <div className="space-y-3 font-body-sm text-body-sm">
                  <div className="flex justify-between items-center py-1 border-b border-outline-variant/40">
                    <span className="text-secondary">App Version</span>
                    <span className="font-mono font-semibold text-primary px-2 py-0.5 rounded bg-primary/10 text-xs">
                      v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-outline-variant/40">
                    <span className="text-secondary">Environment</span>
                    <span className="font-medium text-on-surface">
                      {window.electronAPI ? 'Desktop Electron App' : 'Browser Mode'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-outline-variant/40">
                    <span className="text-secondary">Database Status</span>
                    <span className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Connected
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-secondary">Deployment</span>
                    <span className="font-medium text-on-surface">Single Admin PC</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
