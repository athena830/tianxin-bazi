import React from 'react';

export type LegalRoute = 'terms' | 'privacy' | 'pricing' | 'faq';

interface SiteFooterProps {
  onNavigateLegal: (route: LegalRoute) => void;
  /** Extra bottom padding when a fixed BottomNav bar is present */
  hasBottomNav?: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  onNavigateLegal,
  hasBottomNav = false,
}) => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: LegalRoute) => {
    e.preventDefault();
    onNavigateLegal(route);
  };

  return (
    <footer
      className={`w-full max-w-[430px] mx-auto px-5 pt-6 ${
        hasBottomNav ? 'pb-40' : 'pb-10'
      } border-t border-white/10 bg-[#08070B] text-center space-y-2.5`}
    >
      <nav
        aria-label="網站條款與收費說明"
        className="flex items-center justify-center gap-2 text-xs text-zinc-300"
      >
        <a
          href="/terms"
          onClick={(e) => handleLinkClick(e, 'terms')}
          className="hover:text-[#F3D57C] transition underline-offset-4 hover:underline"
        >
          使用條款
        </a>
        <span className="text-zinc-600" aria-hidden="true">
          ｜
        </span>
        <a
          href="/privacy"
          onClick={(e) => handleLinkClick(e, 'privacy')}
          className="hover:text-[#F3D57C] transition underline-offset-4 hover:underline"
        >
          隱私權政策
        </a>
        <span className="text-zinc-600" aria-hidden="true">
          ｜
        </span>
        <a
          href="/pricing"
          onClick={(e) => handleLinkClick(e, 'pricing')}
          className="hover:text-[#F3D57C] transition underline-offset-4 hover:underline"
        >
          收費說明
        </a>
        <span className="text-zinc-600" aria-hidden="true">
          ｜
        </span>
        <a
          href="/faq"
          onClick={(e) => handleLinkClick(e, 'faq')}
          className="hover:text-[#F3D57C] transition underline-offset-4 hover:underline"
        >
          常見問題
        </a>
      </nav>

      <p className="text-[11px] text-zinc-400">
        聯絡信箱：
        <a
          href="mailto:yurain9283@gmail.com"
          className="text-zinc-300 hover:text-[#F3D57C] transition underline-offset-2 hover:underline"
        >
          yurain9283@gmail.com
        </a>
      </p>

      <p className="text-[11px] text-zinc-500">
        Copyright © 2026 天心仙姑 All Rights Reserved.
      </p>
    </footer>
  );
};
