import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Displays software ownership, registration, and copyright details for LogKaro™.
 * Uses native <dialog> via portal so sidebar backdrop-filter cannot trap the modal.
 */
const AboutSoftwareModal = ({ isOpen, onClose }) => {
    const dialogRef = useRef(null);
    const previousFocusRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen) {
            if (!dialog.open) {
                previousFocusRef.current = document.activeElement;
                if (typeof dialog.showModal === 'function') {
                    dialog.showModal();
                } else {
                    dialog.setAttribute('open', '');
                }
            }
        } else if (dialog.open) {
            dialog.close();
        }
    }, [isOpen]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return undefined;

        const handleClose = () => {
            onClose?.();
            const target = previousFocusRef.current;
            if (target && typeof target.focus === 'function' && target.isConnected) {
                target.focus();
            }
        };

        dialog.addEventListener('close', handleClose);
        return () => dialog.removeEventListener('close', handleClose);
    }, [onClose]);

    const handleBackdropClick = (e) => {
        const dialog = dialogRef.current;
        if (!dialog || e.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
        ) {
            dialog.close();
        }
    };

    const requestClose = () => {
        const dialog = dialogRef.current;
        if (dialog?.open && typeof dialog.close === 'function') {
            dialog.close();
        } else {
            onClose?.();
        }
    };

    if (typeof document === 'undefined') return null;

    return createPortal(
        <>
            <style>{`
                .lk-about-dialog:not([open]) {
                    display: none;
                }
                .lk-about-dialog {
                    border: 1px solid #303c51;
                    background: #131d2e;
                    color: #f5f7fc;
                    border-radius: 18px;
                    width: min(475px, calc(100vw - 32px));
                    max-width: min(475px, calc(100vw - 32px));
                    padding: 0;
                    margin: auto;
                    box-shadow: 0 25px 90px rgba(0, 0, 0, 0.6);
                    max-height: 90vh;
                    overflow: auto;
                    font-family: Arial, Helvetica, sans-serif;
                    box-sizing: border-box;
                }
                .lk-about-dialog * {
                    box-sizing: border-box;
                }
                .lk-about-dialog::backdrop {
                    background: rgba(5, 10, 20, 0.65);
                    backdrop-filter: blur(2px);
                }
                @media (prefers-reduced-motion: no-preference) {
                    .lk-about-dialog[open] {
                        animation: lkAboutAppear 0.16s ease-out;
                    }
                    @keyframes lkAboutAppear {
                        from { opacity: 0; transform: translateY(8px); }
                        to { opacity: 1; transform: none; }
                    }
                }
                .lk-about-header {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    padding: 25px 28px 20px;
                    gap: 12px;
                }
                .lk-about-logo-row {
                    display: flex;
                    align-items: center;
                    gap: 11px;
                }
                .lk-about-logo-mark {
                    width: 44px;
                    height: 44px;
                    border-radius: 12px;
                    background: #fff;
                    color: #142033;
                    display: grid;
                    place-items: center;
                    box-shadow: 0 0 12px rgba(249, 196, 52, 0.13);
                    flex: none;
                }
                .lk-about-logo-mark span {
                    border-radius: 50%;
                    border: 1.5px solid #142033;
                    width: 26px;
                    height: 26px;
                    display: grid;
                    place-items: center;
                    font-weight: 800;
                    font-size: 13px;
                    letter-spacing: -1px;
                }
                .lk-about-logo-name {
                    font-weight: 900;
                    font-size: 26px;
                    letter-spacing: -1.2px;
                    line-height: 1;
                    color: #f5f7fc;
                }
                .lk-about-gold {
                    color: #f8bc25;
                }
                .lk-about-logo-name sup {
                    font-size: 10px;
                    letter-spacing: 0;
                    vertical-align: super;
                    color: #f8bc25;
                }
                .lk-about-logo-caption {
                    font-size: 10px;
                    letter-spacing: 1.35px;
                    color: #8997ad;
                    font-weight: 700;
                    margin-top: 6px;
                }
                .lk-about-x {
                    border: 0;
                    background: transparent;
                    color: #8997ad;
                    cursor: pointer;
                    padding: 4px;
                    line-height: 1;
                    border-radius: 6px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                }
                .lk-about-x:hover {
                    color: #ffffff;
                    background: #222f44;
                }
                .lk-about-body {
                    padding: 0 28px 24px;
                }
                .lk-about-body h1 {
                    font-size: 16px;
                    margin: 0 0 5px;
                    font-weight: 700;
                    color: #f5f7fc;
                }
                .lk-about-subtitle {
                    font-size: 12px;
                    color: #8e9bb0;
                    margin: 0 0 20px;
                    line-height: 1.5;
                }
                .lk-about-legal {
                    border-top: 1px solid #28364a;
                    border-bottom: 1px solid #28364a;
                    padding: 20px 0;
                    display: grid;
                    gap: 19px;
                }
                .lk-about-field-label {
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: 0.75px;
                    text-transform: uppercase;
                    color: #8592a7;
                    margin: 0 0 7px;
                }
                .lk-about-field-value {
                    font-size: 14px;
                    line-height: 1.55;
                    font-weight: 600;
                    margin: 0;
                    color: #f5f7fc;
                }
                .lk-about-reg {
                    font-size: 16px;
                    color: #f8bc25;
                    letter-spacing: 0.2px;
                }
                .lk-about-small {
                    font-size: 12px;
                    color: #92a0b5;
                    margin: 4px 0 0;
                    line-height: 1.5;
                }
                .lk-about-copyright {
                    font-size: 11px;
                    color: #9aa7ba;
                    line-height: 1.65;
                    text-align: center;
                    margin: 18px 0;
                }
                .lk-about-close-btn {
                    width: 100%;
                    border: 0;
                    border-radius: 8px;
                    color: #111827;
                    background: #f8be27;
                    font-size: 13px;
                    font-weight: 700;
                    padding: 12px;
                    cursor: pointer;
                    font-family: inherit;
                }
                .lk-about-close-btn:hover {
                    background: #ffd04f;
                }
                .lk-about-close-btn:focus-visible,
                .lk-about-x:focus-visible {
                    outline: 2px solid #ffffff;
                    outline-offset: 3px;
                }
            `}</style>
            <dialog
                ref={dialogRef}
                id="aboutDialog"
                className="lk-about-dialog"
                aria-labelledby="aboutTitle"
                onClick={handleBackdropClick}
            >
                <header className="lk-about-header">
                    <div className="lk-about-logo-row">
                        <div className="lk-about-logo-mark" aria-hidden="true">
                            <span>LK</span>
                        </div>
                        <div>
                            <div className="lk-about-logo-name">
                                Log<span className="lk-about-gold">Karo</span>
                                <sup>™</sup>
                            </div>
                            <div className="lk-about-logo-caption">ENTERPRISE FLEET</div>
                        </div>
                    </div>
                    <button
                        className="lk-about-x"
                        type="button"
                        onClick={requestClose}
                        aria-label="Close About Software"
                    >
                        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                            <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
                    </button>
                </header>
                <section className="lk-about-body">
                    <h1 id="aboutTitle">About Software</h1>
                    <p className="lk-about-subtitle">Enterprise Fleet Management Software</p>
                    <div className="lk-about-legal">
                        <div>
                            <p className="lk-about-field-label">Developed by</p>
                            <p className="lk-about-field-value">Handmath Technologies India Private Limited</p>
                        </div>
                        <div>
                            <p className="lk-about-field-label">Copyright registration</p>
                            <p className="lk-about-field-value lk-about-reg">SW-2026023596</p>
                            <p className="lk-about-small">Registered in India.</p>
                        </div>
                    </div>
                    <p className="lk-about-copyright">
                        © 2026 Handmath Technologies India Private Limited.
                        <br />
                        All rights reserved.
                    </p>
                    <button
                        className="lk-about-close-btn"
                        type="button"
                        onClick={requestClose}
                    >
                        Close
                    </button>
                </section>
            </dialog>
        </>,
        document.body
    );
};

export default AboutSoftwareModal;
