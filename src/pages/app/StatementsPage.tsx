// src/pages/app/StatementsPage.tsx
import React, { useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { getCurrentMonthKey, lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
} from '../../../packages/core/schemas/lolwapa';
import { Button, EmptyState, Skeleton, useToast } from '../../../packages/ui';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

export const StatementsPage: React.FC = () => {
  const { pushToast } = useToast();
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [generating, setGenerating] = useState(false);

  const { data, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.listStatements(month),
    [month]
  );

  const currency = lolwapaApi.getSnapshot().settings.org.currency;

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await lolwapaApi.generateStatements(month);
      if (created.length === 0) {
        pushToast({
          variant: 'info',
          title: 'No properties to generate statements for',
          description: 'Add a property first before generating monthly owner statements.',
        });
      } else {
        pushToast({
          variant: 'success',
          title: `Generated ${created.length} owner ${
            created.length === 1 ? 'statement' : 'statements'
          }`,
          description: `Calculated rent collected, arrears, maintenance spend, and net payable for ${formatMonthLabel(
            month
          )}.`,
        });
      }
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not generate statements',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setGenerating(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-10 w-44" />
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load owner statements"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  const statements = data ?? [];
  const totals = statements.reduce(
    (acc, st) => ({
      collected: acc.collected + st.collected,
      outstanding: acc.outstanding + st.outstanding,
      maintenance: acc.maintenance + st.maintenanceSpend,
      net: acc.net + st.netPayable,
    }),
    { collected: 0, outstanding: 0, maintenance: 0, net: 0 }
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Owner statements
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monthly rent collections, maintenance deductions, and net owner disbursements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Statement month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-base sm:text-sm font-mono text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          />
          <Button loading={generating} onClick={handleGenerate}>
            <RefreshCw className="h-4 w-4" />
            Generate statements
          </Button>
        </div>
      </div>

      {statements.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet className="h-5 w-5" />}
          title={`No statements generated for ${formatMonthLabel(month)}`}
          description="Generate statements to compile collected rent, outstanding arrears, and resolved maintenance costs per property."
          ctaLabel="Generate statements"
          onCta={handleGenerate}
        />
      ) : (
        <>
          {/* Mobile Summary + Native Cards (< md / 375px) */}
          <div className="md:hidden space-y-3">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-500">Portfolio collected</p>
                <p className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                  {formatCurrency(totals.collected, currency)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Net payable</p>
                <p className="text-base font-bold font-mono tabular-nums text-slate-950 mt-0.5">
                  {formatCurrency(totals.net, currency)}
                </p>
              </div>
            </div>

            {statements.map((st) => (
              <div
                key={st.id}
                className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 space-y-3"
              >
                <div>
                  <p className="text-base font-semibold text-slate-950">{st.propertyName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {st.ownerName} · {formatShortDate(st.generatedAt)}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 py-2.5 border-y border-slate-100 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Collected</dt>
                    <dd className="font-mono font-medium tabular-nums text-emerald-700">
                      {formatCurrency(st.collected, currency)}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-slate-500">Outstanding</dt>
                    <dd className="font-mono tabular-nums text-slate-700">
                      {formatCurrency(st.outstanding, currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Maintenance</dt>
                    <dd className="font-mono tabular-nums text-slate-700">
                      {formatCurrency(st.maintenanceSpend, currency)}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-slate-500">Net payable</dt>
                    <dd className="font-mono font-bold tabular-nums text-slate-950">
                      {formatCurrency(st.netPayable, currency)}
                    </dd>
                  </div>
                </dl>

                <Button
                  size="sm"
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    lolwapaApi.downloadStatementPdf(st);
                    pushToast({
                      variant: 'info',
                      title: `Downloaded PDF for ${st.propertyName}`,
                    });
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
              </div>
            ))}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs text-slate-500">
                    <th className="text-left font-medium px-4 py-3">Property</th>
                    <th className="text-right font-medium px-4 py-3">Collected</th>
                    <th className="text-right font-medium px-4 py-3">Outstanding</th>
                    <th className="text-right font-medium px-4 py-3">Maintenance spend</th>
                    <th className="text-right font-medium px-4 py-3">Net payable</th>
                    <th className="text-right font-medium px-4 py-3">Statement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statements.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-950">{st.propertyName}</p>
                        <p className="text-xs text-slate-500">
                          {st.ownerName} · Generated {formatShortDate(st.generatedAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-emerald-700 font-medium whitespace-nowrap">
                        {formatCurrency(st.collected, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(st.outstanding, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(st.maintenanceSpend, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-950 whitespace-nowrap">
                        {formatCurrency(st.netPayable, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            lolwapaApi.downloadStatementPdf(st);
                            pushToast({
                              variant: 'info',
                              title: `Downloaded PDF for ${st.propertyName}`,
                            });
                          }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50/80 border-t border-slate-200/80 font-semibold">
                    <td className="px-4 py-3.5 text-slate-950">Portfolio total</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatCurrency(totals.collected, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatCurrency(totals.outstanding, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatCurrency(totals.maintenance, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-950 whitespace-nowrap">
                      {formatCurrency(totals.net, currency)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
