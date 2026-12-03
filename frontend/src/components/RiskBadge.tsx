import React from 'react';
import { RiskLevel } from '../types/routing';
import { RISK_COLORS } from '../utils/risk';

interface RiskBadgeProps {
  risk: RiskLevel;
  size?: 'sm' | 'md';
}

export const RiskBadge: React.FC<RiskBadgeProps> = ({ risk, size = 'sm' }) => {
  const style = RISK_COLORS[risk] || RISK_COLORS.Unknown;
  const sizeClasses =
    size === 'md' ? 'px-2.5 py-1 text-xs font-semibold' : 'px-2 py-0.5 text-[11px] font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${style.badgeBg} ${style.badgeText} ${style.badgeBorder} ${sizeClasses} whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {risk}
    </span>
  );
};
