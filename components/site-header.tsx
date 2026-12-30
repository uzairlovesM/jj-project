'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/i18n';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { signOut } from '@/app/login/actions';
import { AuthPendingButton } from '@/components/auth-pending-button';
import { NexoraIcon, type NexoraIconName } from '@/components/ui/nexora-icon';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

type NavItem = { href: string; label: string; icon: NexoraIconName; i18nKey?: string };

const memberNavigation: NavItem[] = [
  { href: '/dashboard', label: 'Play hub', icon: 'home' },
  { href: '/community', label: 'Explore', icon: 'compass' },
  { href: '/campaigns/new', label: 'Create', icon: 'plus' },
  { href: '/friends', label: 'Circle', icon: 'users' },
  { href: '/messages', label: 'Inbox', icon: 'message' },
];

const publicNavigation: NavItem[] = [
  { href: '/arena', label: 'Arena', icon: 'trophy' },
  { href: '/features', label: 'Features', icon: 'compass', i18nKey: 'features' },
  { href: '/how-it-works', label: 'How it works', icon: 'home', i18nKey: 'how' },
  { href: '/topics', label: 'Explore', icon: 'compass', i18nKey: 'explore' },
  { href: '/faq', label: 'FAQ', icon: 'message', i18nKey: 'faq' },
  { href: '/support', label: 'Support', icon: 'message' },
];

function isActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  if (href === '/community') return pathname === '/community';
  if (href === '/campaigns/new') return pathname.startsWith('/campaigns/new');
  return pathname === href || pathname.startsWith(`${href}/`);
}

function syncAppIconBadge(count: number) {
  if (typeof window === 'undefined' || !('navigator' in window)) return;
  const nav = window.navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(count).catch(() => undefined);
    } else if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => undefined);
    }
  } catch {
    // Unsupported browser / permission context
  }
}

export function SiteHeader({ initialSignedIn = false }: { initialSignedIn?: boolean }) {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLanguage();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setSignedIn(initialSignedIn);
  }, [initialSignedIn]);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (session?.user) setSignedIn(true);
      else if (event === 'SIGNED_OUT') setSignedIn(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!signedIn) {
      setUnreadCount(0);
      syncAppIconBadge(0);
      return;
    }
    const controller = new AbortController();
    fetch('/api/notifications/daily-digest', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (typeof data?.metrics?.unreadCount === 'number') {
          setUnreadCount(data.metrics.unreadCount);
          syncAppIconBadge(data.metrics.unreadCount);
        }
      })
      .catch(() => undefined);

    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount?: number }>).detail;
      if (typeof detail?.unreadCount === 'number') {
        setUnreadCount(detail.unreadCount);
        syncAppIconBadge(detail.unreadCount);
      }
    };
    window.addEventListener('nexora:notifications-updated', onUpdate);
    return () => {
      controller.abort();
      window.removeEventListener('nexora:notifications-updated', onUpdate);
    };
  }, [signedIn]);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  const closeMenu = () => setMenuOpen(false);
  const navigation = signedIn ? memberNavigation : publicNavigation;

  return (
    <>
      <header className="site-header site-header-premium">
        <Link href={signedIn ? '/dashboard' : '/'} className="brand brand-premium" aria-label="Nexora home" onClick={closeMenu}>
          <span className="brand-mark-frame"><Image src="/nexora-mark.webp" width={38} height={38} alt="" className="brand-mark-image" preload /></span>
          <span className="brand-wordmark"><span className="brand-title">NEXORA<span className="brand-period">.</span></span><small>PLAY DIFFERENT</small></span>
        </Link>

        <nav id="primary-navigation" className={`nav-links nav-links-premium${menuOpen ? ' open' : ''}`} aria-label="Main navigation">
          {navigation.map(item => {
            const isPublicDocRoute = !signedIn || ['/arena', '/features', '/how-it-works', '/topics', '/faq', '/about', '/changelog', '/support'].includes(item.href);
            if (isPublicDocRoute) {
              return (
                <a key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? 'page' : undefined} onClick={closeMenu}>
                  {signedIn && <NexoraIcon name={item.icon} size={17} />}
                  <span>{signedIn ? item.label : item.i18nKey ? t(item.i18nKey) : item.label}</span>
                </a>
              );
            }
            return (
              <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? 'page' : undefined} onClick={closeMenu}>
                {signedIn && <NexoraIcon name={item.icon} size={17} />}
                <span>{signedIn ? item.label : item.i18nKey ? t(item.i18nKey) : item.label}</span>
              </Link>
            );
          })}
          {signedIn && (
            <Link href="/arena" aria-current={isActive(pathname, '/arena') ? 'page' : undefined} onClick={closeMenu}>
              <NexoraIcon name="trophy" size={17} />
              <span>Arena</span>
            </Link>
          )}
          {signedIn && <Link className="nav-secondary-link" href="/settings" onClick={closeMenu}><NexoraIcon name="settings" size={16}/><span>Settings</span></Link>}
          {signedIn && <form action={signOut} className="nav-logout-form"><AuthPendingButton className="nav-logout" pendingLabel="Signing out…"><NexoraIcon name="logout" size={16}/> Log out</AuthPendingButton></form>}
        </nav>

        <div className="header-controls header-controls-premium">
          <label className="sr-only" htmlFor="locale-select">Language</label>
          <select id="locale-select" aria-label="Language" value={locale} onChange={event => setLocale(event.target.value as 'en' | 'ur' | 'roman')}>
            <option value="en">EN</option><option value="ur">اردو</option><option value="roman">ROM</option>
          </select>
          {signedIn ? <>
            <Link href="/notifications" className={`header-icon-link${isActive(pathname, '/notifications') ? ' is-active' : ''}`} aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'} title="Notifications" style={{ position: 'relative' }}><NexoraIcon name="bell"/>{unreadCount > 0 && <span aria-hidden="true" style={{ position: 'absolute', top: '-4px', right: '-4px', minWidth: '18px', height: '18px', padding: '0 4px', borderRadius: '999px', background: '#facc15', color: '#13091f', fontSize: '0.68rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, boxShadow: '0 0 0 2px #13091f' }}>{unreadCount > 99 ? '99+' : unreadCount}</span>}</Link>
            <Link href="/profile" className={`header-profile-link${isActive(pathname, '/profile') ? ' is-active' : ''}`} aria-label="Your profile"><NexoraIcon name="user" size={18}/><span>Profile</span></Link>
          </> : pathname !== '/login' ? <Link href="/login" className="btn btn-primary header-signin">{t('signIn')} <NexoraIcon name="arrow-up-right" size={16}/></Link> : null}
          <button type="button" className="mobile-menu-button premium-menu-button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen(value => !value)}>
            <NexoraIcon name={menuOpen ? 'close' : 'menu'} size={21}/>
          </button>
        </div>
      </header>

      {signedIn && <nav className="mobile-bottom-nav" aria-label="Main mobile navigation">
        {memberNavigation.map(item => (
          <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? 'page' : undefined}>
            <NexoraIcon name={item.icon} size={19}/><span>{item.label}</span>
          </Link>
        ))}
      </nav>}
    </>
  );
}
