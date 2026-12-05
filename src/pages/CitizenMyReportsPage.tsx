import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, FileText, PlusCircle, RefreshCw } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { api } from '../services/api';
import { CATEGORY_LABELS, ReportItem, SEVERITY_TEXT_CLASS, STATUS_LABELS } from '../types';

interface CitizenMyReportsPageProps {
  onOpenIncident: (id: string) => void;
  onReportNew: () => void;
}

export function CitizenMyReportsPage({
  onOpenIncident,
  onReportNew,
}: CitizenMyReportsPageProps) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyReports();
      setReports(res.reports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your submitted reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0D2818]">
            My Reports &amp; Tracking
          </h1>
          <p className="text-xs text-[#4B5E52] mt-1">
            Track every environmental issue you reported or linked, monitor live authority progress,
            and view verification milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onReportNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#156C3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report an Issue
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-[#DCE4DD] animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DCE4DD] p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-[#8BB49A] mx-auto" />
          <p className="font-display text-base font-bold text-[#0D2818]">
            You haven&apos;t submitted any environmental reports yet
          </p>
          <p className="text-xs text-[#5E7266] max-w-md mx-auto">
            Report garbage dumping, water pollution, open burning, or illegal tree cutting to get a
            live tracking ID and progress alerts.
          </p>
          <button
            type="button"
            onClick={onReportNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#156C3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer"
          >
            Submit Your First Report
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => {
            const inc = rep.incident;
            return (
              <article
                key={rep.id}
                className="bg-white rounded-xl border border-[#DCE4DD] p-5 flex flex-col md:flex-row gap-4 justify-between"
              >
                <div className="flex gap-4 min-w-0 flex-1">
                  {rep.imageUrls?.[0] && (
                    <SafeImage
                      src={rep.imageUrls[0]}
                      alt="Submitted report evidence"
                      className="w-24 h-24 rounded-lg object-cover border border-[#DCE4DD] shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-[#0D2818] bg-[#EEF3EF] px-2 py-0.5 rounded">
                        {inc?.trackingId || rep.incidentId}
                      </span>
                      {inc && (
                        <span className={`uppercase ${SEVERITY_TEXT_CLASS[inc.severity]}`}>
                          {inc.severity}
                        </span>
                      )}
                      {inc && (
                        <span className="text-[#4B5E52]">
                          Status: <strong className="text-[#0D2818]">{STATUS_LABELS[inc.status]}</strong>
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-base font-bold text-[#0D2818]">
                      {inc?.title || 'Environmental Report'}
                    </h2>

                    <p className="text-xs text-[#2F4136] line-clamp-2">{rep.description}</p>

                    <div className="text-[11px] text-[#5E7266] flex flex-wrap items-center gap-3">
                      <span>
                        AI Category:{' '}
                        {CATEGORY_LABELS[rep.aiCategory as keyof typeof CATEGORY_LABELS] ||
                          rep.aiCategory}
                      </span>
                      {inc?.locality && <span>· {inc.locality}</span>}
                      <span className="font-mono-tabular">
                        · Submitted {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex md:flex-col items-end justify-between gap-3 shrink-0 md:w-44">
                  {inc && (
                    <div className="w-full">
                      <div className="flex justify-between text-[11px] text-[#4B5E52] mb-1">
                        <span>Resolution Progress</span>
                        <span className="font-mono-tabular font-semibold text-[#156C3B]">
                          {inc.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E7EDE8] overflow-hidden">
                        <div
                          className="h-full bg-[#156C3B] rounded-full"
                          style={{ width: `${inc.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenIncident(rep.incidentId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163C26] cursor-pointer whitespace-nowrap"
                  >
                    Track Live Status
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
