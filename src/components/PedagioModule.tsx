import React from 'react';
import { Facebook } from 'lucide-react';
import { ZapFlowLogo } from './ZapFlowLogo';

export const PedagioModule: React.FC = () => (
  <div className="miolo">
    <section className="pedagio-stage">
      <div className="pedagio-dots" aria-hidden="true" />

      <div className="pedagio-inner">
        <div className="pedagio-hero-art">
          <div className="pedagio-avatar-wrap">
            <ZapFlowLogo size={54} />
          </div>
          <div className="pedagio-gate-wrap">
            <svg
              width="240"
              height="100"
              viewBox="0 0 280 120"
              fill="none"
              className="pedagio-gate-svg"
              aria-hidden="true"
            >
              <rect x="28" y="42" width="44" height="70" rx="10" fill="var(--superficie)" stroke="currentColor" strokeWidth="2.5" />
              <g className="pedagio-arm">
                <rect x="64" y="56" width="186" height="16" rx="8" fill="var(--superficie)" stroke="currentColor" strokeWidth="2.5" />
                <path
                  d="M92 56L104 72M126 56L138 72M160 56L172 72M194 56L206 72M228 56L240 72"
                  stroke="#ef4444"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </g>
              <circle cx="50" cy="64" r="9" fill="var(--rebaixo)" stroke="currentColor" strokeWidth="2.5" />
              <line x1="12" y1="112" x2="268" y2="112" stroke="var(--linha-forte)" strokeWidth="2" strokeDasharray="6 6" />
            </svg>
            <span className="pedagio-free-badge">Desenvolvedor</span>
          </div>
        </div>

        <div className="pedagio-card">
          <span className="pedagio-kicker">Sobre o aplicativo</span>
          <h1 className="pedagio-title">Desenvolvedor do aplicativo</h1>
          <p className="pedagio-sub">
            Meu nome é الصادق حمد الصادق. Siga-me no Facebook.
          </p>

          <a
            className="pedagio-dedica"
            href="https://www.facebook.com/alsadeg.hamd.2025"
            target="_blank"
            rel="noreferrer"
          >
            <span className="pedagio-dedica-icon" aria-hidden="true">
              <Facebook size={18} />
            </span>
            <span>
              <strong>Seguir no Facebook</strong>
              <small>Facebook: alsadeg.hamd.2025</small>
            </span>
          </a>
        </div>
      </div>
    </section>
  </div>
);
