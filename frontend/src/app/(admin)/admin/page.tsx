import {
  Activity,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

const navItems = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Services", icon: Server, active: false },
  { label: "File Server", icon: FolderOpen, active: false },
  { label: "Users & Pass", icon: Users, active: false },
  { label: "Monitoring", icon: Activity, active: false },
  { label: "Audit Logs", icon: ScrollText, active: false },
  { label: "Content CMS", icon: FileText, active: false },
  { label: "Settings", icon: Settings, active: false },
];

const kpis = [
  { label: "CPU Usage", value: "--%", detail: "Prometheus pending Sprint 4" },
  { label: "Memory", value: "-- / 8 GB", detail: "cAdvisor ready" },
  { label: "Disk", value: "--%", detail: "Node Exporter ready" },
  { label: "Telegram Bot", value: "Standby", detail: "30m report in Sprint 4" },
];

export default function AdminDashboardPage() {
  return (
    <div className="flex min-h-screen bg-canvas text-primary">
      <aside className="hidden w-60 flex-col border-r border-border bg-surface p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <span className="font-mono text-sm font-semibold">Personal Tech Hub</span>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  item.active
                    ? "bg-elevated font-medium text-primary"
                    : "text-muted hover:bg-elevated/60 hover:text-primary"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 p-6 lg:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="text-xl font-semibold">Command Center</h1>
            <p className="text-xs text-muted">
              Sprint 0 Infrastructure Shell — Go Core &amp; Docker Stack
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-healthy">
            <span className="h-2 w-2 rounded-full bg-healthy" />
            Core Ready
          </span>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs text-muted">{kpi.label}</p>
              <p className="mt-2 font-mono text-2xl font-semibold">{kpi.value}</p>
              <p className="mt-1 text-xs text-muted">{kpi.detail}</p>
            </div>
          ))}
        </section>

        <section className="mt-6 rounded-xl border border-border bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium">Registered Services</h2>
            <span className="font-mono text-xs text-muted">Docker Socket Proxy</span>
          </div>
          <p className="text-sm text-muted">
            Service registry, Start/Stop/Restart controls, and live log streaming will be wired in
            Sprint 3.
          </p>
        </section>
      </main>
    </div>
  );
}
