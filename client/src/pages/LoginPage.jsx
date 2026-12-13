import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

function formatCountdown(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function LoginPage() {
  const {
    status,
    pendingOtp,
    setPendingOtp,
    startOtpStep,
    completeLogin,
    backToCredentials,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const [otpRemainingMs, setOtpRemainingMs] = useState(0);
  const [resendRemainingMs, setResendRemainingMs] = useState(0);

  useEffect(() => {
    if (status !== 'otp' || !pendingOtp) {
      setOtpRemainingMs(0);
      setResendRemainingMs(0);
      return undefined;
    }

    const updateTimers = () => {
      const now = Date.now();
      setOtpRemainingMs(
        pendingOtp.otpExpiresAt
          ? Math.max(0, new Date(pendingOtp.otpExpiresAt).getTime() - now)
          : 0
      );
      setResendRemainingMs(
        pendingOtp.resendAvailableAt
          ? Math.max(0, new Date(pendingOtp.resendAvailableAt).getTime() - now)
          : 0
      );
    };

    updateTimers();
    const id = setInterval(updateTimers, 500);
    return () => clearInterval(id);
  }, [status, pendingOtp]);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const data = await api.login(email.trim(), password);
      setPassword('');
      setOtp('');
      setFeedback({
        type: 'success',
        text: data.message || 'Verification code sent to your email.',
      });
      startOtpStep({
        email: data.email,
        otpExpiresAt: data.otpExpiresAt,
        resendAvailableAt: data.resendAvailableAt,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Access denied. Incorrect email or password.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const data = await api.verifyOtp(otp.trim());
      setFeedback({
        type: 'success',
        text: data.message || 'Access granted',
      });
      setTimeout(() => {
        completeLogin(data);
      }, 450);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Access denied. Invalid verification code.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setFeedback(null);
    setResending(true);
    try {
      const data = await api.resendOtp();
      setPendingOtp((prev) => ({
        ...(prev || {}),
        otpExpiresAt: data.otpExpiresAt,
        resendAvailableAt: data.resendAvailableAt,
      }));
      setOtp('');
      setFeedback({
        type: 'success',
        text: data.message || 'A fresh verification code has been sent.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not resend verification code.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleBack = () => {
    setFeedback(null);
    setOtp('');
    backToCredentials();
  };

  const resendSecondsLeft = Math.ceil(resendRemainingMs / 1000);
  const otpExpired = status === 'otp' && otpRemainingMs <= 0;

  return (
    <main className="login-page">
      <motion.section
        className="glass-card login-card"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <div className="login-badge">
          <Heart size={25} fill="currentColor" className="lubdub-heart" />
        </div>

        <h1 className="login-title">
          <span className="brand-word-lead">The Memory </span>
          <span className="brand-word-accent">Box</span>
          <span className="brand-camera" aria-hidden="true">
            {' '}
            📸
          </span>
        </h1>
        <div className="brand-flourish" aria-hidden="true">
          <span className="flourish-line" />
          <Heart size={13} fill="currentColor" />
          <span className="flourish-line" />
        </div>
        <p className="login-subtitle">
          {status === 'otp'
            ? 'Enter the 6-digit code sent to your email to unlock our memories.'
            : 'Our private memories. Sign in to step inside.'}
        </p>

        {feedback && (
          <motion.div
            key={feedback.text}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`status-banner ${
              feedback.type === 'success' ? 'status-success' : 'status-error'
            }`}
            role="alert"
          >
            {feedback.text}
          </motion.div>
        )}

        {status !== 'otp' ? (
          <form onSubmit={handleCredentialsSubmit} className="auth-form" noValidate>
            <label className="field-group">
              <span className="field-label">Email Address</span>
              <div className="input-shell">
                <Mail size={18} className="input-icon" />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="text-input"
                />
              </div>
            </label>

            <label className="field-group">
              <span className="field-label">Password</span>
              <div className="input-shell">
                <Lock size={18} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Enter your secret password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="text-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="input-action-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="primary-btn"
              disabled={submitting}
            >
              <ShieldCheck size={18} />
              <span>{submitting ? 'Checking & Sending OTP...' : 'Continue'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="auth-form" noValidate>
            <div className="otp-meta-row">
              <span className="otp-email-pill">{pendingOtp?.email}</span>
              <span
                className={`otp-countdown-pill ${otpExpired ? 'otp-expired' : ''}`}
                data-testid="otp-countdown"
              >
                {otpExpired ? 'Code expired' : `Expires in ${formatCountdown(otpRemainingMs)}`}
              </span>
            </div>

            <label className="field-group">
              <span className="field-label">6-Digit Verification Code</span>
              <div className="input-shell">
                <KeyRound size={18} className="input-icon" />
                <input
                  type="text"
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  autoFocus
                  className="text-input otp-input"
                />
              </div>
            </label>

            <button
              type="submit"
              className="primary-btn"
              disabled={submitting || otp.length !== 6 || otpExpired}
            >
              <Heart size={18} fill="currentColor" />
              <span>{submitting ? 'Verifying...' : 'Unlock Memories'}</span>
            </button>

            <div className="otp-actions-row">
              <button
                type="button"
                className="secondary-btn"
                onClick={handleBack}
                disabled={submitting}
              >
                <ArrowLeft size={16} />
                <span>Back</span>
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={handleResendOtp}
                disabled={resending || resendSecondsLeft > 0}
              >
                <RefreshCw size={15} className={resending ? 'spin-icon' : ''} />
                <span>
                  {resendSecondsLeft > 0
                    ? `Resend OTP (${resendSecondsLeft}s)`
                    : 'Resend OTP'}
                </span>
              </button>
            </div>
          </form>
        )}
      </motion.section>
    </main>
  );
}
