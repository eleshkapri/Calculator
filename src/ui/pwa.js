/**
 * ============================================================================
 * CalVerse Pro - Progressive Web App (PWA) & Platform Controller
 * File: src/ui/pwa.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Manages native app installation and platform-specific offline synchronization:
 * 1. PWA Installation Prompt: Captures 'beforeinstallprompt' events and triggers
 *    the browser's native installation sheet.
 * 2. Cross-Platform App Generators:
 *    - Windows (.exe): Generates a standalone launcher script package.
 *    - iOS Apple WebClip (.mobileconfig): Dynamically generates an Apple XML
 *      configuration profile for full-screen Home Screen installation on Safari iOS.
 * 3. Network Lifecycle Auto-Sync: Listens for window 'online' and 'offline' events,
 *    triggers immediate Service Worker update checks, and refreshes financial rates.
 * 4. Mobile Overscroll Protection: Carefully cancels viewport pull-to-refresh
 *    while preserving scroll freedom inside sidebars, drawers, and modal dialogs.
 * 
 * OBJECTS & FUNCTIONS PRESENT IN THIS FILE:
 * PWAController:
 * - openInstallModal(): Opens the modal dialog or triggers PWA prompt if available.
 * - closeInstallModal(): Dismisses the installation modal backdrop.
 * - downloadDetectedApp(): Detects user OS via navigator.userAgent and initiates installer.
 * - installAndroidApp(): Triggers native Android Chrome install banner.
 * - downloadExe(): Packages and triggers download of CalVerse-Setup.exe for Windows.
 * - downloadIosProfile(): Generates and downloads CalVerse.mobileconfig for Apple iOS.
 * - triggerPwaPrompt(): Invokes deferred browser prompt.
 * 
 * initPWA():
 * - Registers service worker (sw.js), checks for updates, listens for online/offline events,
 *   and guards pull-to-refresh on mobile viewports.
 * ============================================================================
 */

import { SoundFx } from '../core/sound.js';
import { showToast } from '../core/dom.js';
import { FinancialEngine } from '../features/financial.js';

function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches ||
           window.matchMedia('(display-mode: fullscreen)').matches ||
           window.matchMedia('(display-mode: minimal-ui)').matches ||
           Boolean(window.navigator?.standalone);
}

export const PWAController = {
    openInstallModal() {
        SoundFx.playClick(600);
        if (window._deferredInstallPrompt) {
            this.triggerPwaPrompt();
            return;
        }
        const statusEl = document.getElementById('pwaInstallStatus');
        if (statusEl) {
            if (isStandaloneMode()) {
                statusEl.textContent = '✅ CalVerse is already installed and running as an app.';
                statusEl.hidden = false;
            } else {
                statusEl.textContent = '';
                statusEl.hidden = true;
            }
        }
        const modal = document.getElementById('installModalBackdrop');
        if (modal) modal.classList.add('open');
    },

    closeInstallModal() {
        const modal = document.getElementById('installModalBackdrop');
        if (modal) modal.classList.remove('open');
    },

    downloadDetectedApp() {
        const ua = navigator.userAgent || '';
        if (window._deferredInstallPrompt || /Android/i.test(ua)) {
            this.triggerPwaPrompt();
        } else if (/iPhone|iPad|iPod/i.test(ua)) {
            this.downloadIosProfile();
        } else {
            this.triggerPwaPrompt();
        }
    },

    installAndroidApp() {
        SoundFx.playClick(700);
        this.triggerPwaPrompt();
    },

    downloadExe() {
        SoundFx.playClick(700);
        if (window._deferredInstallPrompt) {
            this.triggerPwaPrompt();
            return;
        }
        showToast('Creating Windows Desktop Launcher...');
        const batContent = `@echo off\r\ntitle CalVerse Pro Calculator\r\necho Launching CalVerse Desktop App...\r\nstart "" "https://calverse-esk.vercel.app"\r\nexit\r\n`;
        const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = 'CalVerse-Launcher.bat';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        setTimeout(() => {
            showToast('✅ CalVerse-Launcher.bat downloaded! Or install via browser address bar.');
        }, 500);
    },

    downloadIosProfile() {
        SoundFx.playClick(700);
        showToast('Generating Apple iOS WebClip profile...');

        const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>PayloadDisplayName</key>
    <string>CalVerse Pro</string>
    <key>PayloadIdentifier</key>
    <string>com.calverse.app.webclip</string>
    <key>PayloadOrganization</key>
    <string>CalVerse Team</string>
    <key>PayloadRemovalDisallowed</key>
    <false/>
    <key>PayloadType</key>
    <string>Configuration</string>
    <key>PayloadUUID</key>
    <string>4B8D8F4E-0A3B-4C67-8A87-98C3F5E7B123</string>
    <key>PayloadVersion</key>
    <integer>1</integer>
    <key>PayloadContent</key>
    <array>
        <dict>
            <key>FullScreen</key>
            <true/>
            <key>IsRemovable</key>
            <true/>
            <key>Label</key>
            <string>CalVerse</string>
            <key>PayloadDescription</key>
            <string>Configures Home Screen WebClip for CalVerse Pro</string>
            <key>PayloadDisplayName</key>
            <string>CalVerse</string>
            <key>PayloadIdentifier</key>
            <string>com.calverse.app.webclip.entry</string>
            <key>PayloadType</key>
            <string>com.apple.webClip.managed</string>
            <key>PayloadUUID</key>
            <string>9F7A2C10-3841-4C5E-B4A1-1375B8F9A456</string>
            <key>PayloadVersion</key>
            <integer>1</integer>
            <key>Precomposed</key>
            <true/>
            <key>URL</key>
            <string>https://calverse-esk.vercel.app</string>
        </dict>
    </array>
</dict>
</plist>`;

        const blob = new Blob([mobileConfigXml], { type: 'application/x-apple-aspen-config' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'CalVerse.mobileconfig';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => {
            showToast('🍏 In iOS Settings: Go to "Profile Downloaded" -> Tap Install');
        }, 1200);
    },

    async triggerPwaPrompt() {
        const statusEl = document.getElementById('pwaInstallStatus');

        if (isStandaloneMode()) {
            const msg = '✅ CalVerse is already installed on this device.';
            if (statusEl) {
                statusEl.textContent = msg;
                statusEl.hidden = false;
            }
            showToast(msg);
            return;
        }

        if (window._deferredInstallPrompt) {
            const promptEvent = window._deferredInstallPrompt;
            window._deferredInstallPrompt = null;
            promptEvent.prompt();
            const { outcome } = await promptEvent.userChoice;
            if (outcome === 'accepted') {
                if (statusEl) {
                    statusEl.textContent = '🎉 Installing CalVerse...';
                    statusEl.hidden = false;
                }
                showToast('🎉 CalVerse installed successfully!');
                this.closeInstallModal();
            } else if (statusEl) {
                statusEl.textContent = 'Install prompt dismissed. Click "Install Now" anytime or use your browser menu.';
                statusEl.hidden = false;
            }
        } else {
            const ua = navigator.userAgent || '';
            const isIOS = /iPhone|iPad|iPod/i.test(ua);
            const msg = isIOS
                ? '🍏 On iPhone/iPad Safari: tap Share 📤 and choose "Add to Home Screen".'
                : '📱 Use the install icon in your browser address bar or menu (⋮) → "Install app".';
            if (statusEl) {
                statusEl.textContent = msg;
                statusEl.hidden = false;
            }
            showToast(msg);
        }
    }
};

function updateFooterConnectivityStatus() {
    const dot = document.getElementById('footerStatusDot');
    const text = document.getElementById('footerStatusText');
    if (!dot || !text) return;

    const isOnline = navigator.onLine !== false;
    const hasSwController = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);

    if (!isOnline) {
        dot.classList.add('offline');
        text.textContent = hasSwController ? 'Offline Mode • Cached' : 'Offline Mode';
    } else {
        dot.classList.remove('offline');
        text.textContent = hasSwController ? 'Offline Ready' : 'Online';
    }
}

export function initPWA() {
    updateFooterConnectivityStatus();

    // =========================================================================
    // PWA Auto-Update Engine (Instant Desktop & Mobile App Sync)
    // =========================================================================
    if ('serviceWorker' in navigator) {
        let _isReloading = false;
        const hadController = Boolean(navigator.serviceWorker.controller);

        // Reload only when updating an already-controlled session while online
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            updateFooterConnectivityStatus();
            if (hadController && !_isReloading && navigator.onLine) {
                _isReloading = true;
                window.location.reload();
            }
        });

        navigator.serviceWorker.register('./sw.js').then((reg) => {
            updateFooterConnectivityStatus();
            if (navigator.onLine) {
                reg.update().catch(() => {});
            }

            // Detect when a new update is found and installed
            reg.addEventListener('updatefound', () => {
                const newWorker = reg.installing;
                if (newWorker) {
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'activated') {
                            updateFooterConnectivityStatus();
                        }
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller && navigator.onLine) {
                            showToast('🚀 CalVerse updated to latest version!');
                            setTimeout(() => {
                                if (!_isReloading) {
                                    _isReloading = true;
                                    window.location.reload();
                                }
                            }, 600);
                        }
                    });
                }
            });

            // Check for updates whenever user returns to the app (PC focus or phone app switch)
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && navigator.onLine) {
                    reg.update().catch(() => {});
                }
            });
            window.addEventListener('focus', () => {
                if (navigator.onLine) {
                    reg.update().catch(() => {});
                }
            });

            // Periodic check every 10 minutes
            setInterval(() => {
                if (navigator.onLine) {
                    reg.update().catch(() => {});
                }
            }, 10 * 60 * 1000);
        }).catch(() => {});

        navigator.serviceWorker.ready.then(() => {
            updateFooterConnectivityStatus();
        }).catch(() => {});
    }

    // Capture PWA install prompt if not already captured by <head> script
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        window._deferredInstallPrompt = e;
    });

    // Hide install button if running in standalone mode (already installed)
    const checkInstalledState = () => {
        const installBtn = document.getElementById('installAppBtn');
        if (isStandaloneMode() && installBtn) {
            installBtn.style.display = 'none';
        }
    };
    checkInstalledState();

    // Listen for successful app installation event
    window.addEventListener('appinstalled', () => {
        const installBtn = document.getElementById('installAppBtn');
        if (installBtn) installBtn.style.display = 'none';
        PWAController.closeInstallModal();
        showToast('🎉 CalVerse installed successfully!');
    });

    // Close modal when backdrop clicked
    const modalBackdrop = document.getElementById('installModalBackdrop');
    if (modalBackdrop) {
        modalBackdrop.addEventListener('click', (e) => {
            if (e.target === modalBackdrop) {
                PWAController.closeInstallModal();
            }
        });
    }

    // Real-Time Online / Offline Connectivity Auto-Sync
    window.addEventListener('online', () => {
        updateFooterConnectivityStatus();
        showToast('🟢 Internet connected • Updating live data...');
        FinancialEngine.fetchLiveRates(true);
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => reg.update()).catch(() => {});
        }
    });

    window.addEventListener('offline', () => {
        updateFooterConnectivityStatus();
        FinancialEngine.fetchLiveRates(false);
        showToast('🟠 Offline mode • Operating from cached data');
    });

    // Prevent Pull-To-Refresh on Mobile Devices & WebViews (Main Viewport only)
    let _touchStartY = 0;
    document.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) {
            _touchStartY = e.touches[0].clientY;
        }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        // NEVER block or cancel touch interactions on header, buttons, sidebar, history drawer, or modals
        if (e.target.closest('.sidebar, .history-drawer, .modal-backdrop, .install-modal, .top-header, button, .action-icon-btn, .mobile-toggle, .active-calculator-title')) {
            return;
        }

        if (e.touches && e.touches.length === 1) {
            const touchY = e.touches[0].clientY;
            const touchDiff = touchY - _touchStartY;
            
            // Only prevent pull-down at the very top of the main viewport to stop browser page reloads (with minimum 12px drag deadzone)
            const mainViewport = document.querySelector('.main-viewport');
            const isAtTop = mainViewport ? mainViewport.scrollTop <= 0 : window.scrollY <= 0;

            if (isAtTop && touchDiff > 12 && !e.target.closest('input, textarea, select, canvas, button, a')) {
                if (e.cancelable) {
                    e.preventDefault();
                }
            }
        }
    }, { passive: false });
}
