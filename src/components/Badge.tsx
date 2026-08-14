/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CheckCircle2, XCircle } from 'lucide-react';

interface BadgeProps {
  status: 'valid' | 'revoked';
}

export default function Badge({ status }: BadgeProps) {
  if (status === 'valid') {
    return (
      <div className="inline-flex items-center space-x-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 font-bold text-[10px] tracking-widest uppercase">
        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
        <span>Valid Credential</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center space-x-1.5 px-3 py-1 bg-red-50 text-red-700 rounded-full border border-red-100 font-bold text-[10px] tracking-widest uppercase">
      <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
      <span>Revoked</span>
    </div>
  );
}
