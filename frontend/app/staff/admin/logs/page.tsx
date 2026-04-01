'use client'

import { useEffect, useState } from 'react'
import { getAdminAuditLogs, type AdminAuditLogEntry } from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader, Pill, SecondaryButton } from '@/components/staff/StaffUI'

type LogRow = AdminAuditLogEntry & {
  staff_id?: number
  staff_name?: string
  resource_type?: string
  resource_id?: number
  details?: unknown
}

function formatTimestamp(ts: string | Date) {
  const d = typeof ts === 'string' ? new Date(ts) : ts
  return d.toLocaleString()
}

function actorDisplay(row: LogRow) {
  if (row.actor?.name) return row.actor.name
  if (row.staff_name) return row.staff_name
  return '—'
}

function targetDisplay(row: LogRow) {
  if (row.target) return row.target
  if (row.resource_type && row.resource_id != null) return `${row.resource_type} #${row.resource_id}`
  return '—'
}

export default function AdminLogsPage() {
  const [rows, setRows] = useState<LogRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getAdminAuditLogs()
      setRows((data || []) as LogRow[])
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load logs'
      setError(msg)
      setRows(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Audit Logs"
        subtitle="Admin actions: approvals, tag changes, staff updates. Filter and export when available."
        right={<SecondaryButton onClick={load}>Refresh</SecondaryButton>}
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 font-semibold">Đang tải...</div>
      ) : rows === null ? (
        <ErrorBanner message="Could not load logs." />
      ) : rows.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-slate-700 font-semibold">No audit logs yet.</p>
            <p className="mt-2 text-sm text-slate-500">
              Logs will appear here once an audit_logs table is configured and admin actions are recorded.
            </p>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Logs" right={<Pill tone="slate">{rows.length} entries</Pill>} />
          <CardBody>
            <div className="overflow-x-auto">
              <table className="min-w-[900px] w-full text-left">
                <thead>
                  <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-100">
                    <th className="py-3 pr-4">Timestamp</th>
                    <th className="py-3 pr-4">Actor</th>
                    <th className="py-3 pr-4">Action</th>
                    <th className="py-3 pr-4">Target</th>
                    <th className="py-3 pr-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="py-4 pr-4 text-sm font-semibold text-slate-700 whitespace-nowrap">
                        {formatTimestamp(r.timestamp)}
                      </td>
                      <td className="py-4 pr-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-extrabold text-slate-900">{actorDisplay(r)}</span>
                          {r.actor?.role && (
                            <span className="text-xs text-slate-500">
                              <Pill tone="slate">{r.actor.role}</Pill>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 pr-4">
                        <Pill tone="blue">{r.action}</Pill>
                      </td>
                      <td className="py-4 pr-4 text-sm font-semibold text-slate-700">{targetDisplay(r)}</td>
                      <td className="py-4 pr-4 text-sm text-slate-600 max-w-[240px]">
                        <span
                          className="block truncate"
                          title={
                            r.before != null || r.after != null
                              ? [r.before != null && `Before: ${String(r.before)}`, r.after != null && `After: ${String(r.after)}`]
                                  .filter(Boolean)
                                  .join(' • ')
                              : r.details != null
                                ? typeof r.details === 'object'
                                  ? JSON.stringify(r.details)
                                  : String(r.details)
                                : ''
                          }
                        >
                          {r.before != null || r.after != null
                            ? [r.before != null && `Before: ${String(r.before)}`, r.after != null && `After: ${String(r.after)}`]
                                .filter(Boolean)
                                .join(' • ')
                            : r.details != null
                              ? typeof r.details === 'object'
                                ? JSON.stringify(r.details)
                                : String(r.details)
                              : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
