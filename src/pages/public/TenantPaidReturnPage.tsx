// src/pages/public/TenantPaidReturnPage.tsx
// Return page: /t/[token]/paid?ref=...
// Polls /public/rent/status for 60s via DiscHub Gateway and settles on success/failure.

import React, { useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getCurrentMonthKey, lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import { EmptyState, PaynowStatusPoller, Skeleton } from '../../../packages/ui';
import { PublicLinkShell } from '../../shells/PublicLinkShell';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

export const TenantPaidReturnPage: React.FC = () => {
  const { token = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const ref = searchParams.get('ref') ?? '';

  const { data, loading } = useLolwapaQuery(
    () => lolwapaApi.getPublicTenantPortal(token),
    [token]
  );

  const pollFn = useCallback(
    (reference: string) => lolwapaApi.pollPublicRentStatus(reference, token),
    [token]
  );

  if (loading && !data) {
    return (
      <PublicLinkShell title="Payment verification">
        <div className="surface-card p-6 space-y-4">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </PublicLinkShell>
    );
  }

  if (!ref) {
    return (
      <PublicLinkShell org={data?.org} title="Payment verification">
        <EmptyState
          title="Missing payment reference"
          description="We could not find a DiscHub payment reference in this return link. Return to your tenant portal to check your balance."
          ctaLabel="Back to tenant portal"
          onCta={() => navigate(`/t/${token}`)}
        />
      </PublicLinkShell>
    );
  }

  return (
    <PublicLinkShell
      org={data?.org}
      title={data ? `${data.property.name} · ${data.unit.label}` : 'Payment verification'}
      subtitle={data?.tenant.fullName}
    >
      <PaynowStatusPoller
        reference={ref}
        currency={data?.org.currency ?? 'BWP'}
        pollFn={pollFn}
        onReturnToPortal={() => navigate(`/t/${token}`)}
        onRetryPayment={() => navigate(`/t/${token}`)}
        onDownloadReceipt={(status) => {
          if (!data) return;
          lolwapaApi.downloadReceiptPdf({
            receiptNumber: status.receiptNumber ?? `RCP-${ref}`,
            month: getCurrentMonthKey(),
            amount: status.amount,
            paidAt: status.paidAt ?? new Date().toISOString(),
            method: status.paymentRail ?? 'orange_money',
            reference: status.reference,
            tenantName: data.tenant.fullName,
            unitLabel: data.unit.label,
            propertyName: data.property.name,
            currency: data.org.currency,
            orgName: data.org.name,
          });
        }}
      />
    </PublicLinkShell>
  );
};
