# Changelog

All notable milestone changes to **SpendWise** are documented here.

## [0.2.0] - 2026-12-25 — Milestone 2: Authentication & User Management
- Added `User` Mongoose schema with bcrypt password hashing, email verification tokens, password reset tokens, theme/currency/budget preferences, and optional PIN app lock.
- Implemented `/api/auth` endpoints (`register`, `login`, `logout`, `me`, `profile`, `change-password`, `forgot-password`, `reset-password`, `verify-email`, `resend-verification`, `verify-pin`, `account` cascade deletion).
- Built React `AuthContext`, `ThemeContext`, `ProtectedRoute`, `AppLockOverlay`, `AppLayout`, and Auth/Profile pages.
- Added Supertest + Vitest authentication & user isolation tests.

## [0.1.0] - 2026-12-25 — Milestone 1: Project Foundation
- Designed original SpendWise fintech SVG branding (`spendwise-logo.svg`, `spendwise-logo-dark.svg`, `spendwise-icon.svg`, `favicon.svg`).
- Established design system tokens (`design-tokens.css` & Tailwind configuration) for light and dark themes.
- Initialized Express + Mongoose backend with security middleware (Helmet, CORS, rate limiting, request sanitizer, centralized error handling) and `/api/health`.
- Initialized React + Vite + Tailwind frontend with integer-paise currency utilities and `BrandLogo`.
- Added initial project documentation and automated foundation tests.
