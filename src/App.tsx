import { useEffect, useMemo, useState, type ReactNode, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  useGetDashboard, getGetDashboardQueryKey,
  useListEquipment, getListEquipmentQueryKey, useCreateEquipment,
  useGetEquipment, getGetEquipmentQueryKey, useUpdateEquipment,
  useListLoans, getListLoansQueryKey, useCreateLoan,
  useGetLoan, getGetLoanQueryKey, useCreateReturn,
  useListMovements, getListMovementsQueryKey,
  useListReservations, getListReservationsQueryKey, useCreateReservation,
  useCancelReservation,
} from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter, Link } from 'wouter';
import {
  Archive, ArrowDownLeft, ArrowUpRight, Boxes, CalendarDays, Check, ChevronRight,
  CircleAlert, ClipboardList, Clock3, Filter, Laptop, LayoutDashboard, LoaderCircle,
  MapPin, Menu, PackageCheck, Plus, RotateCcw, Search, SlidersHorizontal,
  Sparkles, X,
} from 'lucide-react';

const queryClient = new QueryClient();
const navItems = [
  { href: '/', title: 'Visão geral', icon: LayoutDashboard },
  { href: '/equipamentos', title: 'Equipamentos', icon: Boxes },
  { href: '/emprestimos', title: 'Empréstimos', icon: ArrowUpRight },
  { href: '/movimentacoes', title: 'Movimentações', icon: ClipboardList },
  { href: '/reservas', title: 'Reservas', icon: CalendarDays },
];

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');
const dateTime = (value?: string) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const dateOnly = (value?: string) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date(`${value.slice(0, 10)}T12:00:00`)) : '—';
const maskPtBrDate = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};
const isoDateFromPtBr = (value: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return undefined;
  return `${yearText}-${monthText}-${dayText}`;
};
const todayIsoDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

function AppFrame({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = navItems.find(item => item.href === location);
  return <div className="min-h-[100dvh] bg-background">
    <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 md:translate-x-0', mobileOpen ? 'translate-x-0' : '-translate-x-full')}>
      <div className="flex h-[88px] items-center gap-3 border-b border-sidebar-border px-7">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><PackageCheck size={21}/></div>
        <div><p className="font-display text-[15px] font-extrabold tracking-[-.04em]">PÁTIO</p><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.18em] text-white/45">gestão escolar</p></div>
      </div>
      <div className="px-5 pt-8 pb-3 text-[10px] font-bold uppercase tracking-[.18em] text-white/35">Operação</div>
      <nav className="space-y-1 px-3">
        {navItems.map(({ href, title, icon: Icon }) => <Link key={href} href={href} onClick={() => setMobileOpen(false)} data-testid={`link-nav-${href.slice(1) || 'inicio'}`} className={cx('group flex items-center gap-3 rounded-xl px-4 py-3 text-[13px] font-medium transition-colors', location === href ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/[.06] hover:text-white')}>
          <Icon size={17} strokeWidth={location === href ? 2.2 : 1.8}/><span>{title}</span>{location === href && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary"/>}
        </Link>)}
      </nav>
      <div className="mt-auto p-5">
        <div className="rounded-2xl border border-white/10 bg-white/[.045] p-4">
          <div className="mb-3 flex items-center gap-2 text-sidebar-primary"><Sparkles size={15}/><span className="text-[10px] font-bold uppercase tracking-[.12em]">Rotina em dia</span></div>
          <p className="text-xs leading-relaxed text-white/60">Registre cada retirada e devolução para manter o acervo sempre pronto.</p>
          <div className="mt-4 h-px bg-white/10"/><p className="mt-3 text-[10px] text-white/35">GESTÃO DO ACERVO ESCOLAR</p>
        </div>
      </div>
    </aside>
    {mobileOpen && <button aria-label="Fechar navegação" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/40 md:hidden"/>}
    <main className="min-h-[100dvh] md:pl-[252px]">
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border/80 bg-background/90 px-5 backdrop-blur-xl md:px-10">
        <div className="flex items-center gap-3"><button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden" aria-label="Abrir navegação"><Menu size={19}/></button><p className="text-xs font-medium text-muted-foreground">Acervo escolar <span className="mx-2 text-border">/</span><span className="text-foreground">{current?.title ?? 'Visão geral'}</span></p></div>
        <div className="flex items-center gap-3"><span className="hidden rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-medium text-muted-foreground sm:inline-flex sm:items-center sm:gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600"/> Sistema operacional</span><div className="grid h-9 w-9 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">CE</div></div>
      </header>
      <div className="mx-auto max-w-[1500px] px-5 py-7 md:px-10 md:py-10"><div key={location} className="page-enter"><ErrorBoundary resetKey={location}>{children}</ErrorBoundary></div></div>
    </main>
  </div>;
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-[10px] font-bold uppercase tracking-[.19em] text-primary">{eyebrow}</p><h1 className="font-display text-[32px] font-extrabold tracking-[-.055em] text-foreground md:text-[40px]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p></div>{action}</div>;
}
function Button({ children, onClick, variant = 'primary', disabled, type = 'button', className = '', testId }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; disabled?: boolean; type?: 'button' | 'submit'; className?: string; testId?: string }) {
  const variants = { primary: 'bg-primary text-primary-foreground hover:opacity-90', secondary: 'border border-border bg-card text-foreground hover:bg-muted', quiet: 'text-muted-foreground hover:bg-muted hover:text-foreground', danger: 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100' };
  return <button type={type} onClick={onClick} disabled={disabled} data-testid={testId} className={cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50', variants[variant], className)}>{children}</button>;
}
function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) { return <label className={cx('block', className)}><span className="mb-1.5 block text-xs font-semibold text-foreground">{label}</span>{children}</label>; }
const inputClass = 'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-primary/60 focus:ring-2 focus:ring-primary/10';
const textareaClass = 'min-h-[92px] w-full resize-y rounded-xl border border-input bg-card px-3.5 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-primary/60 focus:ring-2 focus:ring-primary/10';
function Panel({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={cx('rounded-2xl border border-card-border bg-card shadow-[0_8px_25px_rgba(49,45,34,.035)]', className)}>{children}</section>; }
function LoadingBlock({ label = 'Carregando informações' }: { label?: string }) { return <div className="space-y-4" role="status" aria-label={label}><div className="h-24 animate-pulse rounded-2xl bg-muted"/><div className="h-56 animate-pulse rounded-2xl bg-muted"/></div>; }
function QueryError({ retry }: { retry: () => void }) { return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"><div className="flex items-center gap-2 font-semibold"><CircleAlert size={17}/>Não foi possível carregar os dados.</div><button onClick={retry} className="mt-3 underline underline-offset-2">Tentar novamente</button></div>; }
function Empty({ title, body }: { title: string; body: string }) { return <div className="flex flex-col items-center px-6 py-12 text-center"><span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><Archive size={21}/></span><p className="font-display text-base font-bold">{title}</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p></div>; }
function Status({ value }: { value: string }) {
  const labels: Record<string, string> = { open: 'Em aberto', partial: 'Parcial', returned: 'Devolvido', planned: 'Programada', cancelled: 'Cancelada', withdrawal: 'Retirada', return: 'Devolução' };
  const colors: Record<string, string> = { open: 'bg-amber-100 text-amber-800', partial: 'bg-blue-100 text-blue-800', returned: 'bg-emerald-100 text-emerald-800', planned: 'bg-sky-100 text-sky-800', cancelled: 'bg-slate-100 text-slate-600', withdrawal: 'bg-orange-100 text-orange-800', return: 'bg-teal-100 text-teal-800' };
  return <span className={cx('inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold', colors[value] ?? 'bg-muted text-muted-foreground')}>{labels[value] ?? value}</span>;
}
function InvalidateAll() {
  const qc = useQueryClient();
  return (specific?: { equipmentId?: number; loanId?: number }) => {
    void qc.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
    void qc.invalidateQueries({ queryKey: getListEquipmentQueryKey() });
    void qc.invalidateQueries({ queryKey: getListLoansQueryKey() });
    void qc.invalidateQueries({ queryKey: getListMovementsQueryKey() });
    void qc.invalidateQueries({ queryKey: getListReservationsQueryKey() });
    if (specific?.equipmentId !== undefined) void qc.invalidateQueries({ queryKey: getGetEquipmentQueryKey(specific.equipmentId) });
    if (specific?.loanId !== undefined) void qc.invalidateQueries({ queryKey: getGetLoanQueryKey(specific.loanId) });
  };
}
function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}><div role="dialog" aria-modal="true" className="max-h-[92dvh] w-full max-w-[620px] overflow-y-auto rounded-t-[26px] border border-border bg-background shadow-2xl sm:rounded-[26px]"><div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-6 py-5 backdrop-blur"><div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-primary">Cadastro</p><h2 className="mt-1 font-display text-xl font-extrabold tracking-tight">{title}</h2></div><button onClick={close} className="rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Fechar"><X size={19}/></button></div><div className="p-6">{children}</div></div></div>;
}

function DashboardPage() {
  const query = useGetDashboard();
  const dash = query.data;
  if (query.isLoading) return <><PageHeading eyebrow="Painel da escola" title="Visão geral" description="Acompanhe o acervo e a rotina de empréstimos."/><LoadingBlock/></>;
  if (query.isError || !dash) return <><PageHeading eyebrow="Painel da escola" title="Visão geral" description="Acompanhe o acervo e a rotina de empréstimos."/><QueryError retry={() => void query.refetch()}/></>;
  const stats = [
    { label: 'Itens cadastrados', value: dash.totalRegistered, note: `${dash.equipmentCount} tipos de equipamento`, icon: Boxes, tone: 'text-slate-700 bg-slate-100' },
    { label: 'Disponíveis agora', value: dash.totalAvailable, note: 'prontos para retirada', icon: PackageCheck, tone: 'text-emerald-800 bg-emerald-100' },
    { label: 'Em uso', value: dash.totalCheckedOut, note: 'com a comunidade escolar', icon: ArrowUpRight, tone: 'text-amber-800 bg-amber-100' },
    { label: 'Indisponíveis', value: dash.totalUnavailable, note: 'fora de circulação', icon: Archive, tone: 'text-rose-800 bg-rose-100' },
  ];
  const maxUsage = Math.max(1, ...dash.equipmentUsage.map(i => i.checkedOutQuantity + i.availableQuantity));
  const weeklyPeak = Math.max(1, ...dash.weeklyMovements.map(day => day.withdrawals + day.returns));
  return <>
    <PageHeading eyebrow="Painel da escola" title="Bom dia. Vamos ao acervo." description="Uma leitura rápida do que está disponível, em uso e voltando para a escola." action={<Link href="/emprestimos" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground hover:opacity-90"><Plus size={16}/>Registrar retirada</Link>}/>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, note, icon: Icon, tone }, i) => <Panel key={label} className="relative overflow-hidden p-5"><div className="flex items-start justify-between"><div><p className="text-[11px] font-semibold uppercase tracking-[.12em] text-muted-foreground">{label}</p><p className="mt-3 font-display text-[36px] font-extrabold leading-none tracking-[-.06em]">{value}</p></div><span className={cx('grid h-10 w-10 place-items-center rounded-xl', tone)}><Icon size={19}/></span></div><p className="mt-4 text-xs text-muted-foreground">{note}</p><span className={cx('absolute bottom-0 left-0 h-[3px] w-full origin-left', ['bg-primary','bg-emerald-600','bg-amber-500','bg-rose-500'][i])}/></Panel>)}</div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.45fr_.85fr]">
      <Panel><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-display text-base font-bold">Movimentações recentes</h2><p className="mt-1 text-xs text-muted-foreground">Últimos registros do acervo</p></div><Link href="/movimentacoes" className="flex items-center gap-1 text-xs font-semibold text-primary">Ver histórico <ChevronRight size={14}/></Link></div>
        {dash.recentMovements.length ? <div className="divide-y divide-border">{dash.recentMovements.slice(0, 6).map(m => <div key={m.id} data-testid={`movement-recent-${m.id}`} className="flex items-center gap-3 px-5 py-4"><span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', m.kind === 'withdrawal' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')}>{m.kind === 'withdrawal' ? <ArrowUpRight size={16}/> : <ArrowDownLeft size={16}/>}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{m.equipmentName}</p><Status value={m.kind}/></div><p className="mt-1 text-xs text-muted-foreground">{m.responsible}{m.room ? ` · ${m.room}` : ''} · {m.quantity} un.</p></div><span className="hidden text-right text-[11px] text-muted-foreground sm:block">{dateTime(m.occurredAt)}</span></div>)}</div> : <Empty title="Sem movimentações" body="As retiradas e devoluções aparecerão aqui."/>}
      </Panel>
      <Panel><div className="border-b border-border px-5 py-4"><h2 className="font-display text-base font-bold">Uso por equipamento</h2><p className="mt-1 text-xs text-muted-foreground">Distribuição atual do acervo</p></div><div className="space-y-5 p-5">{dash.equipmentUsage.length ? dash.equipmentUsage.slice(0, 6).map(item => { const all = item.checkedOutQuantity + item.availableQuantity; return <div key={item.equipmentId}><div className="mb-2 flex items-center justify-between gap-2"><p className="truncate text-xs font-semibold">{item.equipmentName}</p><p className="shrink-0 font-data text-[10px] text-muted-foreground">{item.checkedOutQuantity} em uso <span className="mx-1 text-border">/</span>{all}</p></div><div className="flex h-2 overflow-hidden rounded-full bg-muted"><div className="rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, (item.checkedOutQuantity / maxUsage) * 100)}%` }}/><div className="bg-emerald-500/60" style={{ width: `${Math.min(100, (item.availableQuantity / maxUsage) * 100)}%` }}/></div></div>; }) : <Empty title="Acervo sem dados" body="Cadastre equipamentos para acompanhar o uso."/>}</div><div className="mx-5 mb-5 flex gap-4 border-t border-border pt-4 text-[10px] text-muted-foreground"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-primary"/>Em uso</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500/60"/>Disponível</span></div></Panel>
    </div>
    <Panel className="mt-5 overflow-hidden"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-display text-base font-bold">Ritmo da semana</h2><p className="mt-1 text-xs text-muted-foreground">Retiradas e devoluções registradas por dia</p></div><div className="flex gap-3 text-[10px] text-muted-foreground"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-primary"/>Retiradas</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500"/>Devoluções</span></div></div>{dash.weeklyMovements.length ? <div className="grid grid-cols-7 gap-2 px-4 py-5 sm:gap-4 sm:px-8">{dash.weeklyMovements.map(day => { const total = day.withdrawals + day.returns; return <div key={day.date} className="flex flex-col items-center gap-2"><div className="flex h-[104px] w-full max-w-[56px] items-end justify-center gap-1 rounded-t-xl bg-muted/50 px-1.5 pt-2"><div title={`${day.withdrawals} retiradas`} className="w-1/2 rounded-t-md bg-primary transition-[height]" style={{ height: `${Math.max(day.withdrawals ? 8 : 0, (day.withdrawals / weeklyPeak) * 100)}%` }}/><div title={`${day.returns} devoluções`} className="w-1/2 rounded-t-md bg-emerald-500 transition-[height]" style={{ height: `${Math.max(day.returns ? 8 : 0, (day.returns / weeklyPeak) * 100)}%` }}/></div><span className="font-data text-[9px] text-muted-foreground">{new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(new Date(`${day.date.slice(0, 10)}T12:00:00`))}</span><span className="text-[10px] font-semibold">{total}</span></div>; })}</div> : <Empty title="Semana sem registros" body="Os movimentos da semana serão comparados neste painel."/>}</Panel>
    <div className="mt-6 rounded-2xl bg-sidebar px-5 py-5 text-sidebar-foreground md:flex md:items-center md:justify-between md:px-7"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-sidebar-primary">Planejamento</p><h2 className="mt-1 font-display text-lg font-bold">Precisa separar equipamentos para outra data?</h2><p className="mt-1 text-xs text-white/55">Programe uma reserva e antecipe possíveis conflitos de disponibilidade.</p></div><Link href="/reservas" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-sidebar-primary md:mt-0">Ver reservas <ChevronRight size={15}/></Link></div>
  </>;
}

function EquipmentPage() {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState(false);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', category: '', totalQuantity: '1', unavailableQuantity: '0', notes: '' });
  const params = useMemo(() => ({ search: search || undefined, activeOnly: activeFilter || undefined }), [search, activeFilter]);
  const query = useListEquipment(params);
  const selected = useGetEquipment(editing ?? 0, { query: { enabled: editing !== null, queryKey: getGetEquipmentQueryKey(editing ?? 0) } });
  const create = useCreateEquipment();
  const update = useUpdateEquipment();
  const invalidate = InvalidateAll();
  useEffect(() => {
    if (selected.data && editing !== null) setForm({ name: selected.data.name, category: selected.data.category, totalQuantity: String(selected.data.totalQuantity), unavailableQuantity: String(selected.data.unavailableQuantity), notes: selected.data.notes ?? '' });
  }, [selected.data, editing]);
  const openNew = () => { setEditing(null); setForm({ name: '', category: '', totalQuantity: '1', unavailableQuantity: '0', notes: '' }); setModal(true); };
  const openEdit = (id: number) => { setEditing(id); setModal(true); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const data = { name: form.name.trim(), category: form.category.trim(), totalQuantity: Number(form.totalQuantity), unavailableQuantity: Number(form.unavailableQuantity), notes: form.notes.trim() || null };
    const done = () => { invalidate(); setModal(false); };
    if (editing === null) create.mutate({ data }, { onSuccess: done });
    else update.mutate({ id: editing, data }, { onSuccess: () => { invalidate({ equipmentId: editing }); done(); } });
  };
  const toggle = (id: number, active: boolean) => update.mutate({ id, data: { active: !active } }, { onSuccess: () => invalidate({ equipmentId: id }) });
  return <>
    <PageHeading eyebrow="Catálogo do acervo" title="Equipamentos" description="Cadastre tipos de equipamento, ajuste quantidades e acompanhe a disponibilidade." action={<Button onClick={openNew}><Plus size={16}/>Novo equipamento</Button>}/>
    <Panel className="overflow-hidden"><div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"/><input value={search} onChange={e => setSearch(e.target.value)} className={cx(inputClass, 'pl-10')} placeholder="Buscar por nome ou categoria" data-testid="input-search-equipment"/></div><label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground"><input type="checkbox" checked={activeFilter} onChange={e => setActiveFilter(e.target.checked)} className="accent-primary"/>Somente ativos <SlidersHorizontal size={14}/></label></div>
      {query.isLoading ? <div className="p-5"><LoadingBlock/></div> : query.isError ? <div className="p-5"><QueryError retry={() => void query.refetch()}/></div> : !query.data?.length ? <Empty title="Nenhum equipamento encontrado" body={search ? 'Tente outro termo ou limpe a busca.' : 'Cadastre o primeiro tipo de equipamento para organizar o acervo.'}/> :
       <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left"><thead className="bg-muted/55 text-[10px] uppercase tracking-[.13em] text-muted-foreground"><tr><th className="px-5 py-3 font-bold">Equipamento</th><th className="px-4 py-3 font-bold">Categoria</th><th className="px-4 py-3 text-center font-bold">Total</th><th className="px-4 py-3 text-center font-bold">Disponível</th><th className="px-4 py-3 text-center font-bold">Em uso</th><th className="px-4 py-3 text-center font-bold">Indisponível</th><th className="px-4 py-3 text-center font-bold">Situação</th><th className="px-5 py-3 text-right font-bold">Ações</th></tr></thead><tbody className="divide-y divide-border">{query.data.map(eq => <tr key={eq.id} data-testid={`row-equipment-${eq.id}`} className="transition-colors hover:bg-muted/35"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/70 text-accent-foreground"><Laptop size={17}/></span><div><p className="text-sm font-semibold">{eq.name}</p><p className="mt-0.5 max-w-[280px] truncate text-[11px] text-muted-foreground">{eq.notes || `Atualizado ${dateTime(eq.updatedAt)}`}</p></div></div></td><td className="px-4 py-4 text-xs text-muted-foreground">{eq.category}</td><td className="px-4 py-4 text-center font-data text-xs">{eq.totalQuantity}</td><td className="px-4 py-4 text-center"><span className="font-data text-xs font-semibold text-emerald-800">{eq.availableQuantity}</span></td><td className="px-4 py-4 text-center font-data text-xs">{eq.checkedOutQuantity}</td><td className="px-4 py-4 text-center font-data text-xs">{eq.unavailableQuantity}</td><td className="px-4 py-4 text-center"><span className={cx('rounded-full px-2.5 py-1 text-[10px] font-bold', eq.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500')}>{eq.active ? 'Ativo' : 'Inativo'}</span></td><td className="px-5 py-4 text-right"><div className="flex justify-end gap-1"><Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => openEdit(eq.id)}>Editar</Button><Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => toggle(eq.id, eq.active)}>{eq.active ? 'Desativar' : 'Ativar'}</Button></div></td></tr>)}</tbody></table></div>}</Panel>
    {modal && <Modal title={editing ? 'Editar equipamento' : 'Cadastrar equipamento'} close={() => setModal(false)}>{selected.isLoading && editing !== null ? <LoadingBlock/> : selected.isError && editing !== null ? <QueryError retry={() => void selected.refetch()}/> : <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Nome do equipamento"><input required maxLength={100} className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Projetor multimídia" data-testid="input-equipment-name"/></Field><Field label="Categoria"><input required maxLength={80} className={inputClass} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Ex.: Audiovisual" data-testid="input-equipment-category"/></Field><Field label="Quantidade total"><input required type="number" min="1" className={inputClass} value={form.totalQuantity} onChange={e => setForm({ ...form, totalQuantity: e.target.value })} data-testid="input-equipment-total"/></Field><Field label="Indisponíveis"><input required type="number" min="0" max={form.totalQuantity} className={inputClass} value={form.unavailableQuantity} onChange={e => setForm({ ...form, unavailableQuantity: e.target.value })} data-testid="input-equipment-unavailable"/></Field></div><Field label="Observações"><textarea maxLength={500} className={textareaClass} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Detalhes úteis sobre este equipamento"/></Field>
      {(create.isError || update.isError) && <p className="text-sm text-red-700">Não foi possível salvar. Verifique os dados e tente novamente.</p>}<div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{create.isPending || update.isPending ? <LoaderCircle size={15} className="animate-spin"/> : <Check size={15}/>}Salvar equipamento</Button></div>
    </form>}</Modal>}
  </>;
}

function LoansPage() {
  const query = useListLoans();
  const equipmentQuery = useListEquipment({ activeOnly: true });
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const detail = useGetLoan(selectedLoanId ?? 0, { query: { enabled: selectedLoanId !== null, queryKey: getGetLoanQueryKey(selectedLoanId ?? 0) } });
  const create = useCreateLoan();
  const createReturn = useCreateReturn();
  const invalidate = InvalidateAll();
  const [responsible, setResponsible] = useState('');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [returnQuantities, setReturnQuantities] = useState<Record<number, number>>({});
  const [returnNotes, setReturnNotes] = useState('');
  const openLoans = (query.data ?? []).filter(l => l.status !== 'returned');
  const submitLoan = (e: FormEvent) => { e.preventDefault(); const items = Object.entries(quantities).filter(([, q]) => q > 0).map(([id, quantity]) => ({ equipmentId: Number(id), quantity })); if (!items.length) return; create.mutate({ data: { responsible: responsible.trim(), room: room.trim() || null, notes: notes.trim() || null, items } }, { onSuccess: () => { invalidate(); setResponsible(''); setRoom(''); setNotes(''); setQuantities({}); } }); };
  const submitReturn = (e: FormEvent) => { e.preventDefault(); if (!selectedLoanId) return; const items = Object.entries(returnQuantities).filter(([, q]) => q > 0).map(([id, quantity]) => ({ equipmentId: Number(id), quantity })); if (!items.length) return; createReturn.mutate({ id: selectedLoanId, data: { items, notes: returnNotes.trim() || null } }, { onSuccess: () => { invalidate({ loanId: selectedLoanId }); setReturnQuantities({}); setReturnNotes(''); } }); };
  return <>
    <PageHeading eyebrow="Circulação do acervo" title="Empréstimos" description="Registre retiradas de vários equipamentos em uma única operação e acompanhe o que ainda precisa voltar."/>
    <div className="grid items-start gap-5 xl:grid-cols-[.88fr_1.12fr]">
      <Panel className="p-5 md:p-6"><div className="mb-5 flex items-start justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-primary">Nova retirada</p><h2 className="mt-1 font-display text-xl font-extrabold">Registrar empréstimo</h2></div><span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><ArrowUpRight size={19}/></span></div>
        {equipmentQuery.isLoading ? <LoadingBlock/> : equipmentQuery.isError ? <QueryError retry={() => void equipmentQuery.refetch()}/> : <form onSubmit={submitLoan} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Responsável"><input required maxLength={120} className={inputClass} value={responsible} onChange={e => setResponsible(e.target.value)} placeholder="Nome de quem retira"/></Field><Field label="Sala ou local"><input maxLength={80} className={inputClass} value={room} onChange={e => setRoom(e.target.value)} placeholder="Ex.: Sala 12"/></Field></div><div><div className="mb-2 flex items-center justify-between"><p className="text-xs font-semibold">Equipamentos e quantidades</p><span className="text-[10px] text-muted-foreground">Informe ao menos um item</span></div><div className="max-h-[290px] divide-y divide-border overflow-y-auto rounded-xl border border-border">{equipmentQuery.data?.filter(eq => eq.active).map(eq => <div key={eq.id} className="flex items-center justify-between gap-3 px-3.5 py-3"><div className="min-w-0"><p className="truncate text-xs font-semibold">{eq.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{eq.availableQuantity} disponíveis · {eq.category}</p></div><input type="number" min="0" max={eq.availableQuantity} aria-label={`Quantidade de ${eq.name}`} value={quantities[eq.id] || ''} onChange={e => setQuantities({ ...quantities, [eq.id]: Math.min(eq.availableQuantity, Number(e.target.value)) })} className="h-9 w-[78px] rounded-lg border border-input bg-background px-2 text-center font-data text-xs outline-none focus:border-primary" data-testid={`input-loan-quantity-${eq.id}`}/></div>)}</div>{!equipmentQuery.data?.length && <p className="rounded-xl bg-muted px-4 py-5 text-center text-xs text-muted-foreground">Cadastre equipamentos ativos antes de registrar retiradas.</p>}</div><Field label="Observações"><textarea className={cx(textareaClass, 'min-h-[68px]')} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opcional"/></Field>{create.isError && <p className="text-xs text-red-700">Não foi possível registrar o empréstimo. Confira a disponibilidade.</p>}<Button type="submit" className="w-full" disabled={create.isPending || !responsible.trim() || !Object.values(quantities).some(q => q > 0)}>{create.isPending ? <LoaderCircle size={15} className="animate-spin"/> : <Plus size={15}/>}Confirmar retirada</Button></form>}
      </Panel>
      <Panel className="overflow-hidden"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-display text-base font-bold">Empréstimos em aberto</h2><p className="mt-1 text-xs text-muted-foreground">{openLoans.length} registros aguardando devolução total ou parcial</p></div><span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-800"><Clock3 size={17}/></span></div>
        {query.isLoading ? <div className="p-5"><LoadingBlock/></div> : query.isError ? <div className="p-5"><QueryError retry={() => void query.refetch()}/></div> : !openLoans.length ? <Empty title="Tudo devolvido" body="Quando houver itens em circulação, os empréstimos em aberto aparecerão aqui."/> : <div className="divide-y divide-border">{openLoans.map(loan => <button key={loan.id} onClick={() => { setSelectedLoanId(loan.id); setReturnQuantities({}); }} data-testid={`button-loan-${loan.id}`} className={cx('block w-full px-5 py-4 text-left transition-colors hover:bg-muted/45', selectedLoanId === loan.id && 'bg-accent/35')}><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><p className="text-sm font-bold">{loan.responsible}</p><Status value={loan.status}/></div><p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin size={12}/>{loan.room || 'Local não informado'} <span className="mx-1 text-border">·</span>{dateTime(loan.issuedAt)}</p></div><ChevronRight size={16} className="mt-1 text-muted-foreground"/></div><div className="mt-3 flex flex-wrap gap-1.5">{loan.items.filter(item => item.remainingQuantity > 0).map(item => <span key={item.equipmentId} className="rounded-lg bg-muted px-2 py-1 text-[10px] font-medium">{item.equipmentName} <b className="ml-1 font-data">{item.remainingQuantity}</b></span>)}</div></button>)}</div>}
      </Panel>
    </div>
    {selectedLoanId !== null && <Panel className="mt-5 overflow-hidden border-primary/20"><div className="flex items-start justify-between border-b border-border px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-primary">Devolução</p><h2 className="mt-1 font-display text-lg font-bold">Registrar retorno de itens</h2></div><button onClick={() => setSelectedLoanId(null)} aria-label="Fechar devolução" className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={17}/></button></div>{detail.isLoading ? <div className="p-5"><LoadingBlock/></div> : detail.isError ? <div className="p-5"><QueryError retry={() => void detail.refetch()}/></div> : detail.data?.status === 'returned' ? <Empty title="Empréstimo devolvido" body="Este registro não possui itens pendentes."/> : <form onSubmit={submitReturn} className="p-5"><div className="mb-4 flex flex-wrap items-center gap-2 text-xs"><span className="font-bold">{detail.data?.responsible}</span><span className="text-muted-foreground">· {detail.data?.room || 'Local não informado'} · retirada {dateTime(detail.data?.issuedAt)}</span></div><div className="divide-y divide-border rounded-xl border border-border">{detail.data?.items.filter(i => i.remainingQuantity > 0).map(item => <div key={item.equipmentId} className="flex items-center justify-between gap-4 px-4 py-3"><div><p className="text-xs font-semibold">{item.equipmentName}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.returnedQuantity} de {item.quantity} devolvidos · {item.remainingQuantity} pendentes</p></div><Field label="Devolver agora"><input type="number" min="0" max={item.remainingQuantity} aria-label={`Quantidade devolvida de ${item.equipmentName}`} className="h-9 w-24 rounded-lg border border-input bg-background px-2 text-center font-data text-xs" value={returnQuantities[item.equipmentId] || ''} onChange={e => setReturnQuantities({ ...returnQuantities, [item.equipmentId]: Math.min(item.remainingQuantity, Number(e.target.value)) })}/></Field></div>)}</div><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><Field label="Observações da devolução" className="flex-1"><input className={inputClass} maxLength={500} value={returnNotes} onChange={e => setReturnNotes(e.target.value)} placeholder="Opcional"/></Field><Button type="submit" disabled={createReturn.isPending || !Object.values(returnQuantities).some(q => q > 0)}>{createReturn.isPending ? <LoaderCircle size={15} className="animate-spin"/> : <RotateCcw size={15}/>}Registrar devolução</Button></div>{createReturn.isError && <p className="mt-3 text-xs text-red-700">Não foi possível registrar a devolução. Confira as quantidades.</p>}</form>}</Panel>}
  </>;
}

function MovementsPage() {
  const [responsible, setResponsible] = useState('');
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const fromIso = isoDateFromPtBr(from);
  const toIso = isoDateFromPtBr(to);
  const params = useMemo(() => ({ responsible: responsible || undefined, status: (status || undefined) as 'all' | 'open' | 'partial' | 'returned' | 'withdrawal' | 'return' | undefined, from: fromIso, to: toIso, equipmentId: equipmentId ? Number(equipmentId) : undefined }), [responsible, status, fromIso, toIso, equipmentId]);
  const query = useListMovements(params);
  const equipment = useListEquipment();
  const movements = (query.data ?? []).filter(m => !kind || m.kind === kind);
  return <>
    <PageHeading eyebrow="Rastreabilidade" title="Movimentações" description="Histórico completo de retiradas e devoluções, com filtros para localizar cada registro."/>
     <Panel className="mb-5 p-4"><div className="mb-3 flex items-center gap-2 text-xs font-bold"><Filter size={15} className="text-primary"/>Filtrar histórico</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Field label="Responsável"><input className={cx(inputClass, 'h-10')} value={responsible} onChange={e => setResponsible(e.target.value)} placeholder="Nome"/></Field><Field label="Tipo de movimento"><select className={cx(inputClass, 'h-10')} value={kind} onChange={e => setKind(e.target.value)}><option value="">Todos os tipos</option><option value="withdrawal">Retirada</option><option value="return">Devolução</option></select></Field><Field label="Situação"><select className={cx(inputClass, 'h-10')} value={status} onChange={e => setStatus(e.target.value)}><option value="">Todas as situações</option><option value="open">Em aberto</option><option value="partial">Parcial</option><option value="returned">Devolvido</option></select></Field><Field label="De"><input type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" aria-label="Data inicial (dia/mês/ano)" className={cx(inputClass, 'h-10')} value={from} onChange={e => setFrom(maskPtBrDate(e.target.value))} aria-invalid={Boolean(from && !fromIso)}/>{from && !fromIso && <span className="mt-1 block text-[10px] text-red-700">Informe uma data válida no formato dd/mm/aaaa.</span>}</Field><Field label="Até"><input type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" aria-label="Data final (dia/mês/ano)" className={cx(inputClass, 'h-10')} value={to} onChange={e => setTo(maskPtBrDate(e.target.value))} aria-invalid={Boolean(to && !toIso)}/>{to && !toIso && <span className="mt-1 block text-[10px] text-red-700">Informe uma data válida no formato dd/mm/aaaa.</span>}</Field></div><div className="mt-3 max-w-sm"><Field label="Equipamento"><select className={cx(inputClass, 'h-10')} value={equipmentId} onChange={e => setEquipmentId(e.target.value)}><option value="">Todos os equipamentos</option>{equipment.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field></div><button onClick={() => { setResponsible(''); setKind(''); setStatus(''); setFrom(''); setTo(''); setEquipmentId(''); }} className="mt-3 text-[11px] font-semibold text-primary hover:underline">Limpar filtros</button></Panel>
    <Panel className="overflow-hidden"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-display text-base font-bold">Histórico de movimentações</h2><p className="mt-1 text-xs text-muted-foreground">{movements.length} registros</p></div><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-foreground"><ClipboardList size={17}/></span></div>{query.isLoading ? <div className="p-5"><LoadingBlock/></div> : query.isError ? <div className="p-5"><QueryError retry={() => void query.refetch()}/></div> : !movements.length ? <Empty title="Nenhum registro encontrado" body="Ajuste os filtros ou aguarde novas movimentações."/> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead className="bg-muted/55 text-[10px] uppercase tracking-[.13em] text-muted-foreground"><tr><th className="px-5 py-3">Movimento</th><th className="px-4 py-3">Equipamento</th><th className="px-4 py-3">Responsável / local</th><th className="px-4 py-3 text-center">Quantidade</th><th className="px-4 py-3">Situação</th><th className="px-5 py-3 text-right">Data e hora</th></tr></thead><tbody className="divide-y divide-border">{movements.map(m => <tr key={m.id} data-testid={`row-movement-${m.id}`} className="hover:bg-muted/35"><td className="px-5 py-4"><Status value={m.kind}/><p className="mt-1 font-data text-[10px] text-muted-foreground">#{m.loanId}</p></td><td className="px-4 py-4 text-xs font-semibold">{m.equipmentName}</td><td className="px-4 py-4"><p className="text-xs font-semibold">{m.responsible}</p><p className="mt-1 text-[10px] text-muted-foreground">{m.room || 'Local não informado'}</p></td><td className="px-4 py-4 text-center font-data text-xs">{m.quantity}<p className="mt-1 font-sans text-[10px] text-muted-foreground">{m.remainingQuantity} pendentes</p></td><td className="px-4 py-4"><Status value={m.status}/></td><td className="px-5 py-4 text-right text-[11px] text-muted-foreground">{dateTime(m.occurredAt)}</td></tr>)}</tbody></table></div>}</Panel>
  </>;
}

function ReservationsPage() {
  const query = useListReservations();
  const equipmentQuery = useListEquipment({ activeOnly: true });
  const create = useCreateReservation();
  const cancel = useCancelReservation();
  const invalidate = InvalidateAll();
  const [reservedFor, setReservedFor] = useState('');
  const [responsible, setResponsible] = useState('');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const reservationIso = isoDateFromPtBr(reservedFor);
  const today = todayIsoDate();
  const submit = (e: FormEvent) => { e.preventDefault(); const date = isoDateFromPtBr(reservedFor); if (!date || date < today) return; const items = Object.entries(quantities).filter(([, q]) => q > 0).map(([id, quantity]) => ({ equipmentId: Number(id), quantity })); if (!items.length) return; create.mutate({ data: { reservedFor: `${date}T12:00:00.000Z`, responsible: responsible.trim(), room: room.trim() || null, notes: notes.trim() || null, items } }, { onSuccess: () => { invalidate(); setReservedFor(''); setResponsible(''); setRoom(''); setNotes(''); setQuantities({}); } }); };
  const upcoming = (query.data ?? []).filter(r => r.status === 'planned');
  return <>
    <PageHeading eyebrow="Planejamento do acervo" title="Reservas" description="Programe a retirada para uma data futura. Reservas não são empréstimos e não retiram itens do estoque agora."/>
    <div className="grid items-start gap-5 xl:grid-cols-[.88fr_1.12fr]">
      <Panel className="p-5 md:p-6"><div className="mb-5 flex items-start justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-primary">Programar</p><h2 className="mt-1 font-display text-xl font-extrabold">Nova reserva</h2></div><span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><CalendarDays size={19}/></span></div>
        {equipmentQuery.isLoading ? <LoadingBlock/> : equipmentQuery.isError ? <QueryError retry={() => void equipmentQuery.refetch()}/> : <form onSubmit={submit} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Data da retirada"><input required type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" aria-label="Data da retirada (dia/mês/ano)" className={inputClass} value={reservedFor} onChange={e => setReservedFor(maskPtBrDate(e.target.value))} data-testid="input-reservation-date" aria-invalid={Boolean(reservedFor && !reservationIso)}/>{reservedFor && !reservationIso && <span className="mt-1 block text-[10px] text-red-700">Informe uma data válida no formato dd/mm/aaaa.</span>}{reservationIso && reservationIso < today && <span className="mt-1 block text-[10px] text-red-700">Escolha hoje ou uma data futura.</span>}</Field><Field label="Responsável"><input required maxLength={120} className={inputClass} value={responsible} onChange={e => setResponsible(e.target.value)} placeholder="Nome de quem retira"/></Field><Field label="Sala ou local"><input maxLength={80} className={inputClass} value={room} onChange={e => setRoom(e.target.value)} placeholder="Ex.: Laboratório"/></Field></div><div><p className="mb-2 text-xs font-semibold">Itens desejados</p><div className="max-h-[270px] divide-y divide-border overflow-y-auto rounded-xl border border-border">{equipmentQuery.data?.filter(eq => eq.active).map(eq => { const requested = quantities[eq.id] || 0; const excess = requested > eq.availableQuantity; return <div key={eq.id} className="flex items-center justify-between gap-3 px-3.5 py-3"><div className="min-w-0"><p className="truncate text-xs font-semibold">{eq.name}</p><p className={cx('mt-0.5 text-[10px]', excess ? 'font-semibold text-amber-700' : 'text-muted-foreground')}>{eq.availableQuantity} disponíveis agora{excess ? ` · possível falta de ${requested - eq.availableQuantity}` : ''}</p></div><input type="number" min="0" aria-label={`Quantidade reservada de ${eq.name}`} value={requested || ''} onChange={e => setQuantities({ ...quantities, [eq.id]: Number(e.target.value) })} className="h-9 w-[78px] rounded-lg border border-input bg-background px-2 text-center font-data text-xs outline-none focus:border-primary" data-testid={`input-reservation-quantity-${eq.id}`}/></div>; })}</div></div><Field label="Observações"><textarea className={cx(textareaClass, 'min-h-[68px]')} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opcional"/></Field>{create.isError && <p className="text-xs text-red-700">Não foi possível criar a reserva. Confira os dados e tente novamente.</p>}<Button type="submit" className="w-full" disabled={create.isPending || !reservationIso || reservationIso < today || !responsible.trim() || !Object.values(quantities).some(q => q > 0)}>{create.isPending ? <LoaderCircle size={15} className="animate-spin"/> : <Plus size={15}/>}Salvar reserva</Button></form>}
      </Panel>
      <div className="space-y-5"><Panel className="overflow-hidden"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-display text-base font-bold">Próximas reservas</h2><p className="mt-1 text-xs text-muted-foreground">{upcoming.length} programadas</p></div><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-100 text-sky-800"><CalendarDays size={17}/></span></div>{query.isLoading ? <div className="p-5"><LoadingBlock/></div> : query.isError ? <div className="p-5"><QueryError retry={() => void query.refetch()}/></div> : !upcoming.length ? <Empty title="Nenhuma reserva programada" body="As próximas retiradas que planejar aparecerão aqui."/> : <div className="divide-y divide-border">{upcoming.map(reservation => <div key={reservation.id} data-testid={`reservation-${reservation.id}`} className="px-5 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><p className="font-display text-sm font-bold">{dateOnly(reservation.reservedFor)}</p><Status value={reservation.status}/></div><p className="mt-1.5 text-xs text-muted-foreground">{reservation.responsible}{reservation.room ? ` · ${reservation.room}` : ''}</p></div><Button variant="quiet" className="min-h-8 px-2.5 text-xs" disabled={cancel.isPending} onClick={() => { if (window.confirm('Cancelar esta reserva?')) cancel.mutate({ id: reservation.id }, { onSuccess: () => invalidate() }); }}>Cancelar</Button></div><div className="mt-3 flex flex-wrap gap-1.5">{reservation.items.map(item => <span key={item.equipmentId} className={cx('rounded-lg px-2 py-1 text-[10px] font-medium', item.mayExceedAvailability ? 'bg-amber-100 text-amber-900' : 'bg-muted text-foreground')}>{item.equipmentName} <b className="ml-1 font-data">{item.quantity}</b>{item.mayExceedAvailability && <span className="ml-1 font-bold">· possível falta ({item.availableQuantity ?? 0} disponíveis)</span>}</span>)}</div>{reservation.notes && <p className="mt-2 text-[11px] text-muted-foreground">{reservation.notes}</p>}</div>)}</div>}{cancel.isError && <p className="px-5 pb-4 text-xs text-red-700">Não foi possível cancelar a reserva.</p>}</Panel>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800"><CircleAlert size={18}/></span><div><h3 className="text-sm font-bold text-amber-950">Atenção à disponibilidade</h3><p className="mt-1 text-xs leading-relaxed text-amber-900/75">A reserva registra uma intenção, não bloqueia o equipamento. Quando a quantidade desejada superar o saldo disponível, um aviso de possível falta será exibido.</p></div></div></div>
        <Panel className="overflow-hidden"><div className="border-b border-border px-5 py-4"><h2 className="font-display text-sm font-bold">Reservas canceladas</h2></div>{query.data?.filter(r => r.status === 'cancelled').length ? query.data.filter(r => r.status === 'cancelled').map(r => <div key={r.id} className="flex items-center justify-between border-b border-border px-5 py-3 last:border-0"><div><p className="text-xs font-semibold">{r.responsible} <span className="font-normal text-muted-foreground">· {dateOnly(r.reservedFor)}</span></p><p className="mt-1 text-[10px] text-muted-foreground">{r.items.map(i => `${i.quantity} × ${i.equipmentName}`).join(', ')}</p></div><Status value={r.status}/></div>) : <p className="px-5 py-5 text-xs text-muted-foreground">Nenhuma reserva cancelada.</p>}</Panel>
      </div>
    </div>
  </>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}
function Router() {
  return <AppFrame><RoutedErrorBoundary><Switch>
    <Route path="/" component={DashboardPage}/>
    <Route path="/equipamentos" component={EquipmentPage}/>
    <Route path="/emprestimos" component={LoansPage}/>
    <Route path="/movimentacoes" component={MovementsPage}/>
    <Route path="/reservas" component={ReservationsPage}/>
    <Route component={NotFound}/>
  </Switch></RoutedErrorBoundary></AppFrame>;
}
function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router/></WouterRouter><Toaster/></TooltipProvider></QueryClientProvider>;
}
export default App;
