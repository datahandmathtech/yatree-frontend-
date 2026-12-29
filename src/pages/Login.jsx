import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { Lock, Phone, AlertCircle, ChevronRight, Globe, Shield, User, Landmark, Activity, Eye, EyeOff, ArrowRight, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import SEO from '../components/SEO';

const FLEET_SEGMENTS = [
    { id: 'taxi', label: 'Corporate & Tourist Taxis' },
    { id: 'school', label: 'School & College Transport' },
    { id: 'factory', label: 'Factory Transport' }
];

const Login = () => {
    const [mobile, setMobile] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [activeSegment, setActiveSegment] = useState(0);
    const [helpNotice, setHelpNotice] = useState('');
    const [isDesktop, setIsDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 900 : true));

    const { theme } = useTheme();
    const { login } = useAuth();
    const { language, setLanguage, t } = useLanguage();
    const navigate = useNavigate();

    useEffect(() => {
        const handleResize = () => setIsDesktop(window.innerWidth >= 900);
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (!isDesktop) return;
        const timer = setInterval(() => {
            setActiveSegment((prev) => (prev + 1) % FLEET_SEGMENTS.length);
        }, 4000);
        return () => clearInterval(timer);
    }, [isDesktop, activeSegment]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            const user = await login(mobile, password);

            // 🛡️ MULTI-TENANCY SYNC: Clear old selected company on new login to prevent 403s
            localStorage.removeItem('selectedCompany');

            const role = user.role?.toLowerCase() || '';
            const isAdmin = role === 'admin' || role === 'executive' || role === 'superadmin' || role.includes('admin');

            if (isAdmin) navigate('/admin');
            else if (user.role === 'Staff') navigate('/staff');
            else navigate('/driver');
        } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Invalid credentials';
            setError(msg);
        } finally {
            setIsLoading(false);
        }
    };

    if (isDesktop) {
        return (
            <div style={{
                minHeight: '100vh',
                width: '100%',
                display: 'flex',
                background: '#091121',
                fontFamily: "'Inter', sans-serif",
                overflow: 'hidden'
            }}>
                <SEO title="Sign In | LogKaro Fleet Management" />

                {/* Left Editorial Fleet Showcase (~60%) */}
                <div style={{
                    position: 'relative',
                    flex: '1 1 60%',
                    minHeight: '100vh',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    background: '#08101C'
                }}>
                    {/* Highway Fleet Backdrop */}
                    <div
                        className="lk-hero-motion"
                        style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundImage: "url('/login_fleet_hero.jpg')",
                            backgroundSize: 'cover',
                            backgroundPosition: '52% center',
                            filter: 'brightness(0.88) contrast(1.04) saturate(0.88)'
                        }}
                    />

                    {/* Subtle Gradient Scrims Keeping Highway Bright & Type Crisp */}
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(180deg, rgba(7, 13, 24, 0.72) 0%, rgba(7, 13, 24, 0.14) 38%, rgba(7, 13, 24, 0.08) 72%, rgba(7, 13, 24, 0.88) 100%)',
                        pointerEvents: 'none'
                    }} />
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(90deg, rgba(7, 13, 24, 0.36) 0%, rgba(7, 13, 24, 0.04) 55%, rgba(10, 19, 34, 0.28) 100%)',
                        pointerEvents: 'none'
                    }} />

                    {/* Top Brand & Headline */}
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45 }}
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            padding: '40px 44px 0'
                        }}
                    >
                        <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '12px',
                            marginBottom: '26px'
                        }}>
                            <div style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '50%',
                                background: '#FFFFFF',
                                border: '2px solid #F5B928',
                                padding: '5px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.35)',
                                overflow: 'hidden',
                                flexShrink: 0
                            }}>
                                <img
                                    src="/logos.png"
                                    alt="LK"
                                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                            </div>
                            <span style={{
                                fontSize: '26px',
                                fontWeight: 700,
                                letterSpacing: '-0.4px',
                                color: '#FFFFFF',
                                textShadow: '0 2px 10px rgba(0,0,0,0.45)',
                                display: 'inline-flex',
                                alignItems: 'flex-start'
                            }}>
                                <span>Log<span style={{ color: '#F5B928' }}>Karo</span></span>
                                <sup
                                    aria-label="Trademark"
                                    style={{
                                        fontSize: '10.5px',
                                        color: '#fbc12a',
                                        fontWeight: 700,
                                        lineHeight: 1,
                                        letterSpacing: '0px',
                                        marginTop: '3px',
                                        marginLeft: '2px'
                                    }}
                                >
                                    ™
                                </sup>
                            </span>
                        </div>

                        <h1 style={{
                            margin: 0,
                            fontSize: 'clamp(32px, 2.85vw, 46px)',
                            lineHeight: 1.15,
                            fontWeight: 700,
                            letterSpacing: '-0.6px',
                            color: '#FFFFFF',
                            textShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
                        }}>
                            India&apos;s Fleet
                            <br />
                            <span style={{ color: '#F5B928' }}>Management Software</span>
                        </h1>
                    </motion.div>

                    {/* Bottom Auto-Cycling 3 Fleet Category Tabs */}
                    <div style={{
                        position: 'relative',
                        zIndex: 2,
                        padding: '0 44px 30px',
                        display: 'flex',
                        alignItems: 'flex-end',
                        flexWrap: 'wrap',
                        gap: '28px'
                    }}>
                        {FLEET_SEGMENTS.map((seg, idx) => {
                            const isActive = idx === activeSegment;
                            return (
                                <button
                                    key={seg.id}
                                    type="button"
                                    onClick={() => setActiveSegment(idx)}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        padding: '0',
                                        textAlign: 'left',
                                        cursor: 'pointer',
                                        outline: 'none',
                                        display: 'inline-flex',
                                        flexDirection: 'column',
                                        minWidth: '132px'
                                    }}
                                >
                                    <div style={{
                                        fontSize: '13.5px',
                                        lineHeight: 1.35,
                                        fontWeight: isActive ? 600 : 500,
                                        color: isActive ? '#F5B928' : 'rgba(255, 255, 255, 0.72)',
                                        transition: 'color 0.25s ease',
                                        textShadow: '0 2px 8px rgba(0,0,0,0.7)',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        {seg.label}
                                    </div>
                                    <div style={{
                                        height: '2.5px',
                                        width: '100%',
                                        borderRadius: '999px',
                                        background: 'rgba(255, 255, 255, 0.22)',
                                        overflow: 'hidden',
                                        marginTop: '9px',
                                        position: 'relative'
                                    }}>
                                        {isActive && (
                                            <motion.div
                                                key={`bar-${seg.id}-${activeSegment}`}
                                                initial={{ width: '0%' }}
                                                animate={{ width: '100%' }}
                                                transition={{ duration: 4, ease: 'linear' }}
                                                style={{
                                                    height: '100%',
                                                    background: '#F5B928',
                                                    boxShadow: '0 0 10px rgba(245, 185, 40, 0.85)'
                                                }}
                                            />
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Right Login Panel (~40%, #0A1322 Navy) */}
                <div style={{
                    width: 'min(40vw, 520px)',
                    minWidth: '400px',
                    minHeight: '100vh',
                    background: '#0A1322',
                    borderLeft: '1px solid rgba(255, 255, 255, 0.06)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '36px 48px 26px',
                    position: 'relative',
                    zIndex: 3
                }}>
                    <div style={{ height: '12px' }} />

                    <motion.div
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4 }}
                        style={{
                            width: '100%',
                            maxWidth: '390px',
                            margin: '0 auto'
                        }}
                    >
                        <h2 style={{
                            margin: '0 0 6px 0',
                            fontSize: '31px',
                            fontWeight: 700,
                            letterSpacing: '-0.6px',
                            color: '#FFFFFF'
                        }}>
                            Welcome back
                        </h2>
                        <p style={{
                            margin: '0 0 30px 0',
                            fontSize: '14px',
                            color: '#94A3B8',
                            fontWeight: 400
                        }}>
                            Sign in to your LogKaro account
                        </p>

                        <AnimatePresence mode="wait">
                            {error && (
                                <motion.div
                                    key="login-error"
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    style={{
                                        background: 'rgba(244, 63, 94, 0.12)',
                                        color: '#FDA4AF',
                                        padding: '12px 14px',
                                        borderRadius: '8px',
                                        marginBottom: '18px',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        border: '1px solid rgba(244, 63, 94, 0.25)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px'
                                    }}
                                >
                                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                                    <span>{error}</span>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <AnimatePresence>
                            {helpNotice && (
                                <motion.div
                                    key="help-notice"
                                    initial={{ opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    style={{
                                        background: 'rgba(245, 185, 40, 0.10)',
                                        color: '#FDE68A',
                                        padding: '11px 14px',
                                        borderRadius: '8px',
                                        marginBottom: '18px',
                                        fontSize: '12.5px',
                                        lineHeight: 1.45,
                                        fontWeight: 500,
                                        border: '1px solid rgba(245, 185, 40, 0.25)',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        justifyContent: 'space-between',
                                        gap: '10px'
                                    }}
                                >
                                    <span>{helpNotice}</span>
                                    <button
                                        type="button"
                                        onClick={() => setHelpNotice('')}
                                        aria-label="Close help notice"
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#FDE68A',
                                            cursor: 'pointer',
                                            padding: 0,
                                            lineHeight: 1
                                        }}
                                    >
                                        <X size={15} />
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: '18px' }}>
                                <label
                                    htmlFor="login-username"
                                    style={{
                                        display: 'block',
                                        fontSize: '12.5px',
                                        color: '#E2E8F0',
                                        marginBottom: '8px',
                                        fontWeight: 600
                                    }}
                                >
                                    Username or mobile number
                                </label>
                                <div className="lk-input-wrap" style={{
                                    position: 'relative',
                                    display: 'flex',
                                    alignItems: 'center',
                                    height: '46px',
                                    background: 'rgba(15, 23, 42, 0.42)',
                                    border: '1px solid rgba(148, 163, 184, 0.26)',
                                    borderRadius: '8px',
                                    transition: 'border-color 0.2s, box-shadow 0.2s'
                                }}>
                                    <User size={16} style={{
                                        position: 'absolute',
                                        left: '14px',
                                        color: '#64748B',
                                        pointerEvents: 'none'
                                    }} />
                                    <input
                                        type="text"
                                        name="username"
                                        id="login-username"
                                        autoComplete="username"
                                        placeholder=""
                                        value={mobile}
                                        onChange={(e) => setMobile(e.target.value)}
                                        required
                                        className="lk-desktop-input"
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            background: 'transparent',
                                            border: 'none',
                                            padding: '0 14px 0 40px',
                                            color: '#F8FAFC',
                                            fontSize: '14px',
                                            outline: 'none'
                                        }}
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: '24px' }}>
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '8px'
                                }}>
                                    <label
                                        htmlFor="login-password"
                                        style={{
                                            fontSize: '12.5px',
                                            color: '#E2E8F0',
                                            fontWeight: 600
                                        }}
                                    >
                                        Password
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setHelpNotice('To reset your password, contact your Fleet Administrator or Handmath Support.')}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            padding: 0,
                                            color: '#D4A024',
                                            fontSize: '12px',
                                            fontWeight: 500,
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Forgot password?
                                    </button>
                                </div>
                                <div className="lk-input-wrap" style={{
                                    position: 'relative',
                                    display: 'flex',
                                    alignItems: 'center',
                                    height: '46px',
                                    background: 'rgba(15, 23, 42, 0.42)',
                                    border: '1px solid rgba(148, 163, 184, 0.26)',
                                    borderRadius: '8px',
                                    transition: 'border-color 0.2s, box-shadow 0.2s'
                                }}>
                                    <Lock size={16} style={{
                                        position: 'absolute',
                                        left: '14px',
                                        color: '#64748B',
                                        pointerEvents: 'none'
                                    }} />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        id="login-password"
                                        autoComplete="current-password"
                                        placeholder=""
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        className="lk-desktop-input"
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            background: 'transparent',
                                            border: 'none',
                                            padding: '0 42px 0 40px',
                                            color: '#F8FAFC',
                                            fontSize: '14px',
                                            outline: 'none'
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        style={{
                                            position: 'absolute',
                                            right: '12px',
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#64748B',
                                            cursor: 'pointer',
                                            padding: '4px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                style={{
                                    width: '100%',
                                    height: '46px',
                                    background: '#F5B928',
                                    color: '#0A1322',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontWeight: 700,
                                    fontSize: '14.5px',
                                    cursor: isLoading ? 'wait' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    transition: 'background 0.2s ease, transform 0.15s ease',
                                    boxShadow: '0 8px 20px -8px rgba(245, 185, 40, 0.45)'
                                }}
                            >
                                {isLoading ? (
                                    <div className="spinner" />
                                ) : (
                                    <>
                                        <span>Sign in</span>
                                        <ArrowRight size={16} strokeWidth={2.4} />
                                    </>
                                )}
                            </button>
                        </form>

                        <div style={{
                            marginTop: '22px',
                            textAlign: 'center',
                            fontSize: '12.5px',
                            color: '#64748B',
                            fontWeight: 400
                        }}>
                            Need help?{' '}
                            <button
                                type="button"
                                onClick={() => setHelpNotice('For login or account assistance, please reach out to your Admin or Handmath Support.')}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    padding: 0,
                                    color: '#F8FAFC',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Contact support
                            </button>
                        </div>
                    </motion.div>

                    <div style={{
                        textAlign: 'center',
                        letterSpacing: '0.1px',
                        lineHeight: 1.55
                    }}>
                        <div style={{
                            fontSize: '12.5px',
                            color: '#CBD5E1',
                            fontWeight: 400
                        }}>
                            Powered by{' '}
                            <span style={{
                                fontSize: '15px',
                                fontWeight: 800,
                                letterSpacing: '-0.3px',
                                color: '#FFFFFF'
                            }}>
                                Log<span style={{ color: '#F5B928' }}>Karo</span>
                            </span>
                        </div>
                        <div style={{
                            fontSize: '11.5px',
                            color: '#CBD5E1',
                            fontWeight: 400,
                            marginTop: '6px'
                        }}>
                            Customised and developed by Handmath Technologies
                        </div>
                        <div style={{
                            fontSize: '11px',
                            color: '#94A3B8',
                            fontWeight: 400,
                            marginTop: '3px'
                        }}>
                            © 2026 Handmath Technologies India Private Limited. All rights reserved.
                        </div>
                    </div>
                </div>

                <style>{`
                    .lk-hero-motion {
                        transform: scale(1);
                    }
                    .lk-input-wrap:focus-within {
                        border-color: rgba(245, 185, 40, 0.72) !important;
                        box-shadow: 0 0 0 3px rgba(245, 185, 40, 0.14);
                    }
                    .lk-desktop-input:-webkit-autofill,
                    .lk-desktop-input:-webkit-autofill:hover,
                    .lk-desktop-input:-webkit-autofill:focus {
                        -webkit-box-shadow: 0 0 0 100px #0A1322 inset !important;
                        -webkit-text-fill-color: #F8FAFC !important;
                        caret-color: #F8FAFC !important;
                    }
                    .spinner {
                        width: 22px;
                        height: 22px;
                        border: 3px solid rgba(9, 17, 33, 0.2);
                        border-radius: 50%;
                        border-top: 3px solid #091121;
                        animation: spin 1s linear infinite;
                    }
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
        );
    }

    return (
        <div style={{
            minHeight: '100vh',
            background: '#0D111D',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '20px',
            fontFamily: "'Inter', sans-serif"
        }}>
            <SEO title="Secure Login | Enterprise Fleet Suite" />

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                    maxWidth: '440px',
                    width: '100%',
                    background: '#161B2A',
                    borderRadius: '24px',
                    padding: '40px',
                    border: '1px solid rgba(255,255,255,0.05)',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                    textAlign: 'center'
                }}
            >
                <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                    <motion.div
                        initial={{ y: -20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.5 }}
                        whileHover={{ scale: 1.05 }}
                        style={{
                            width: '120px', height: '120px',
                            background: '#FFFFFF',
                            borderRadius: '50%',
                            display: 'inline-flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            border: `4px solid ${theme.primary}`,
                            marginBottom: '25px',
                            overflow: 'hidden',
                            boxShadow: `0 10px 40px -10px ${theme.primary}60`,
                            position: 'relative',
                            padding: '10px'
                        }}
                    >
                        <img
                            src="/logos.png"
                            alt="Logo"
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain'
                            }}
                        />
                        {/* Subtle glow effect */}
                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: '50%',
                            boxShadow: `inset 0 0 20px rgba(0,0,0,0.05)`,
                            pointerEvents: 'none'
                        }} />
                    </motion.div>
                    <h2 style={{
                        fontSize: '36px',
                        fontWeight: '950',
                        color: 'white',
                        margin: '0 0 5px 0',
                        letterSpacing: '-1.5px',
                        textShadow: '0 4px 12px rgba(0,0,0,0.3)',
                        display: 'inline-flex',
                        alignItems: 'flex-start',
                        justifyContent: 'center'
                    }}>
                        <span>Log <span style={{ color: theme.primary, position: 'relative' }}>
                            Karo
                            <div style={{
                                position: 'absolute',
                                bottom: '5px',
                                left: 0,
                                width: '100%',
                                height: '4px',
                                background: theme.primary,
                                opacity: 0.3,
                                borderRadius: '2px'
                            }} />
                        </span></span>
                        <sup
                            aria-label="Trademark"
                            style={{
                                fontSize: '12px',
                                color: '#fbc12a',
                                fontWeight: 700,
                                lineHeight: 1,
                                letterSpacing: '0px',
                                marginTop: '5px',
                                marginLeft: '2px'
                            }}
                        >
                            ™
                        </sup>
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.5)', fontWeight: '600', fontSize: '15px' }}>Access your enterprise fleet console</p>
                </div>

                <AnimatePresence mode="wait">
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            style={{
                                background: 'rgba(244, 63, 94, 0.1)',
                                color: '#f43f5e',
                                padding: '12px',
                                borderRadius: '12px',
                                marginBottom: '20px',
                                fontSize: '13px',
                                fontWeight: '600',
                                border: '1px solid rgba(244, 63, 94, 0.2)'
                            }}
                        >
                            {error}
                        </motion.div>
                    )}
                </AnimatePresence>

                <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{ display: 'block', fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginBottom: '8px', fontWeight: '500' }}>Username or Mobile</label>
                        <div style={{ position: 'relative' }}>
                            <Phone size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.2)' }} />
                            <input
                                type="text"
                                name="username"
                                id="login-username"
                                autoComplete="username"
                                placeholder="Username or Mobile"
                                value={mobile}
                                onChange={(e) => setMobile(e.target.value)}
                                required
                                style={{
                                    width: '100%', height: '52px', background: '#1c2235',
                                    border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px',
                                    padding: '0 15px 0 45px', color: 'white', fontSize: '15px', outline: 'none'
                                }}
                            />
                        </div>
                    </div>

                    <div style={{ marginBottom: '30px' }}>
                        <label style={{ display: 'block', fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginBottom: '8px', fontWeight: '500' }}>Password</label>
                        <div style={{ position: 'relative' }}>
                            <Lock size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.2)' }} />
                            <input
                                type="password"
                                name="password"
                                id="login-password"
                                autoComplete="current-password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                style={{
                                    width: '100%', height: '52px', background: '#1c2235',
                                    border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px',
                                    padding: '0 15px 0 45px', color: 'white', fontSize: '15px', outline: 'none'
                                }}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="btn-primary"
                        style={{
                            width: '100%',
                            height: '52px',
                            background: theme.primary,
                            color: '#000',
                            border: 'none',
                            borderRadius: '12px',
                            fontWeight: '1000',
                            fontSize: '16px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '10px',
                            transition: '0.3s',
                            boxShadow: `0 10px 20px -10px ${theme.primary}80`
                        }}
                    >
                        {isLoading ? <div className="spinner"></div> : 'Sign In'}
                    </button>
                </form>

                <div style={{
                    marginTop: '24px',
                    textAlign: 'center',
                    lineHeight: 1.55
                }}>
                    <div style={{ fontSize: '12px', color: '#CBD5E1' }}>
                        Powered by{' '}
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#FFFFFF' }}>
                            Log<span style={{ color: '#F5B928' }}>Karo</span>
                        </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#CBD5E1', marginTop: '4px' }}>
                        Customised and developed by Handmath Technologies
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '2px' }}>
                        © 2026 Handmath Technologies India Private Limited. All rights reserved.
                    </div>
                </div>
            </motion.div>

            <style>{`
                .spinner {
                    width: 24px;
                    height: 24px;
                    border: 3px solid rgba(0, 0, 0, 0.1);
                    border-radius: 50%;
                    border-top: 3px solid #000;
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default Login;
