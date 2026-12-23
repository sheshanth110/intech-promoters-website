import { useCallback, useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowDownToLine, ArrowLeft, Boxes, BriefcaseBusiness, Building2, Check, ChevronRight, CircleDollarSign, ClipboardList, FileText, LayoutDashboard, LoaderCircle, LogOut, Mail, Plus, Search, ShieldCheck, Users, X } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, getErrorMessage } from "../api.js";
import { useAuth } from "../auth.jsx";

const paths = {
  projects: "/projects",
  inventory: "/inventory",
  finance: "/finance",
  quotes: "/quotes",
  messages: "/contact",
  users: "/users",
};
const sectionInfo = {
  overview: ["Overview", "A current view of the workspace."],
  projects: ["Projects", "Track scope, progress and client assignments."],
  inventory: ["Inventory", "Keep site materials and stock levels visible."],
  finance: ["Finance", "Review recorded project income and expenses."],
  quotes: ["Quote requests", "Review project enquiries and manage follow-up."],
  messages: ["Contact messages", "Review messages submitted through the website."],
  users: ["Team & clients", "Create secure workspace accounts."],
  company: ["Company profile", "Publish verified company facts on the public website."],
};
const projectStatuses = ["Planning", "In progress", "On hold", "Completed"];
const quoteStatuses = ["New", "Contacted", "Site visit", "Quoted", "Accepted", "Declined"];
const projectSchema = z.object({
  name: z.string().trim().min(2, "Enter a project name.").max(140),
  type: z.string().trim().min(2, "Enter a project type.").max(80),
  location: z.string().trim().min(2, "Enter a location.").max(160),
  status: z.enum(projectStatuses),
  progress: z.coerce.number().int().min(0).max(100),
  budget: z.coerce.number().min(0),
  startDate: z.string(),
  targetDate: z.string(),
  client: z.string(),
  description: z.string().max(2000),
  image: z.string().url().max(600).refine((value) => new URL(value).protocol === "https:", "Project images must use HTTPS.").optional().or(z.literal("")),
  documents: z.array(z.object({ name: z.string(), publicId: z.string(), mimetype: z.string() })).max(30),
  isPublic: z.boolean(),
});
const inventorySchema = z.object({
  name: z.string().trim().min(2, "Enter an item name.").max(120),
  category: z.string().trim().min(2, "Enter a category.").max(80),
  quantity: z.coerce.number().min(0),
  unit: z.string().trim().min(1, "Enter a unit.").max(30),
  reorderLevel: z.coerce.number().min(0),
  unitCost: z.coerce.number().min(0),
  supplier: z.string().max(120),
  location: z.string().max(120),
});
const financeSchema = z.object({
  type: z.enum(["income", "expense"]),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(180),
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
  project: z.string(),
  reference: z.string().max(80),
});
const userSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  password: z.string().min(12, "Use at least 12 characters.").max(128),
  role: z.enum(["admin", "staff", "client"]),
});
const quotationSchema = z.object({
  items: z.array(z.object({
    description: z.string().trim().min(2, "Describe the scope item.").max(180),
    quantity: z.preprocess((value) => value === "" ? undefined : Number(value), z.number().positive("Quantity must be greater than zero.")),
    unit: z.string().trim().min(1, "Enter a unit.").max(30),
    unitPrice: z.preprocess((value) => value === "" ? undefined : Number(value), z.number().min(0, "Enter a valid rate.")),
  })).min(1).max(50),
  taxRate: z.coerce.number().min(0).max(28),
  validUntil: z.string().min(1, "Choose a quotation expiry date."),
  quotationNotes: z.string().max(2000),
});

function Logo() {
  return <Link to="/" className="portal-brand"><span className="brand-symbol">I<span>P</span></span><span>INTECH <b>PROMOTERS</b><small>PROJECT WORKSPACE</small></span></Link>;
}

function sectionFromPath(pathname) {
  const last = pathname.split("/").filter(Boolean).pop();
  return Object.prototype.hasOwnProperty.call(sectionInfo, last) ? last : Object.keys(paths).find((key) => pathname.endsWith(paths[key])) || "overview";
}

export function PortalPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const section = sectionFromPath(location.pathname);
  const isClient = user?.role === "client";
  const admin = user?.role === "admin";
  const staff = user?.role === "staff";
  const [data, setData] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");

  const nav = useMemo(() => {
    const root = isClient ? "/portal" : "/admin";
    const items = [{ key: "overview", label: "Overview", path: root, icon: LayoutDashboard }, { key: "projects", label: "Projects", path: `${root}/projects`, icon: BriefcaseBusiness }];
    if (!isClient && (admin || staff)) {
      items.push({ key: "inventory", label: "Inventory", path: `${root}/inventory`, icon: Boxes });
      if (admin) items.push({ key: "finance", label: "Finance", path: `${root}/finance`, icon: CircleDollarSign });
      items.push({ key: "quotes", label: "Quote requests", path: `${root}/quotes`, icon: FileText });
      items.push({ key: "messages", label: "Contact messages", path: `${root}/messages`, icon: Mail });
      if (admin) {
        items.push({ key: "users", label: "Team & clients", path: `${root}/users`, icon: Users });
        items.push({ key: "company", label: "Company profile", path: `${root}/company`, icon: Building2 });
      }
    }
    return items;
  }, [isClient, admin, staff]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (section === "overview") {
        const [projectResponse, inventoryResponse, quoteResponse, financeResponse] = await Promise.all([
          api.get("/projects"),
          !isClient ? api.get("/inventory") : Promise.resolve({ data: [] }),
          admin || staff ? api.get("/quotes") : Promise.resolve({ data: [] }),
          admin ? api.get("/finance") : Promise.resolve({ data: [] }),
        ]);
        setProjects(projectResponse.data);
        setData({ inventory: inventoryResponse.data, quotes: quoteResponse.data, finance: financeResponse.data });
      } else {
        const endpoint = {
          projects: "/projects",
          inventory: "/inventory",
          finance: "/finance",
          quotes: "/quotes",
          messages: "/contact",
          users: "/auth/users",
          company: "/company",
        }[section];
        const response = await api.get(endpoint);
        setData(response.data);
        if (section === "projects") setProjects(response.data);
        if (section === "users") setUsers(response.data);
        if (section === "projects" && admin) {
          const userResponse = await api.get("/auth/users");
          setUsers(userResponse.data.filter((person) => person.role === "client"));
        }
        if (section === "finance") {
          const projectResponse = await api.get("/projects");
          setProjects(projectResponse.data);
        }
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [section, isClient, admin, staff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function signOut() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (logoutError) {
      setToast(getErrorMessage(logoutError));
    }
  }

  const title = sectionInfo[section] || sectionInfo.overview;
  const rows = Array.isArray(data) ? data : [];
  const filtered = rows.filter((item) => JSON.stringify(item).toLowerCase().includes(query.toLowerCase()));
  const canWrite = !isClient && ["admin", "staff"].includes(user?.role);
  const hasCreate = ["projects", "inventory", "finance", "users"].includes(section) && (canWrite && (section !== "finance" || admin) && (section !== "users" || admin));

  async function saveRecord(values) {
    const config = {
      projects: { endpoint: "/projects", adminOnly: false },
      inventory: { endpoint: "/inventory", adminOnly: false },
      finance: { endpoint: "/finance", adminOnly: true },
      users: { endpoint: "/auth/users", adminOnly: true },
    }[dialog.type];
    if (!config) return;
    const payload = { ...values };
    if (dialog.type === "projects") {
      if (!payload.client) delete payload.client;
      if (!payload.startDate) delete payload.startDate;
      if (!payload.targetDate) delete payload.targetDate;
    }
    if (dialog.type === "finance" && !payload.project) delete payload.project;
    if (dialog.id) await api.patch(`${config.endpoint}/${dialog.id}`, payload);
    else await api.post(config.endpoint, payload);
    setDialog(null);
    setToast(dialog.id ? "Changes saved." : "Record added.");
    await loadData();
  }

  async function saveQuotation(values) {
    await api.put(`/quotes/${dialog.item._id}/quotation`, values);
    setDialog(null);
    setToast("Formal quotation saved. Download the quotation PDF from the enquiry table.");
    await loadData();
  }

  async function deleteRecord(item) {
    if (!window.confirm(`Delete "${item.name || item.description}"? This cannot be undone.`)) return;
    try {
      const endpoint = section === "projects" ? "/projects" : "/inventory";
      await api.delete(`${endpoint}/${item._id}`);
      setToast("Record deleted.");
      await loadData();
    } catch (deleteError) {
      setToast(getErrorMessage(deleteError));
    }
  }

  async function updateStatus(item, status) {
    try {
      const endpoint = section === "quotes" ? `/quotes/${item._id}` : `/contact/${item._id}`;
      await api.patch(endpoint, { status });
      setToast("Status updated.");
      await loadData();
    } catch (updateError) {
      setToast(getErrorMessage(updateError));
    }
  }

  return <div className="portal-shell">
    <aside className="portal-sidebar">
      <Logo />
      <div className="portal-side-label">WORKSPACE</div>
      <nav className="portal-nav" aria-label="Workspace navigation">
        {nav.map(({ key, label, path, icon: Icon }) => <NavLink key={key} to={path} end={key === "overview"} className={({ isActive }) => `portal-nav-link ${isActive ? "active" : ""}`}><Icon size={17} strokeWidth={1.7} /><span>{label}</span>{key === "overview" && <ChevronRight className="nav-chevron" size={14} />}</NavLink>)}
      </nav>
      <div className="portal-sidebar-foot"><span className="portal-secure"><ShieldCheck size={15} /> Secure workspace</span><Link to="/" className="portal-back"><ArrowLeft size={14} /> Public website</Link></div>
    </aside>
    <main className="portal-main">
      <header className="portal-topbar"><div><span className="portal-crumb">Workspace <ChevronRight size={13} /> {title[0]}</span></div><div className="portal-user"><span className="user-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span><div><strong>{user?.name}</strong><small>{user?.role}</small></div><button className="portal-logout" onClick={signOut} aria-label="Sign out"><LogOut size={17} /></button></div></header>
      <div className="portal-content">
        <div className="portal-page-heading"><div><span className="eyebrow">{isClient ? "CLIENT PORTAL" : "INTECH WORKSPACE"}</span><h1>{title[0]}</h1><p>{title[1]}</p></div>{hasCreate && <button className="button button-navy" onClick={() => setDialog({ type: section })}><Plus size={16} /> Add {singular(section)}</button>}</div>
        {error && <div className="portal-error" role="alert">{error}<button onClick={loadData}>Try again</button></div>}
        {loading ? <div className="portal-loading"><LoaderCircle className="spin" size={20} /> Loading workspace data…</div> : !error && <>
          {section === "overview" && <Overview projects={projects} data={data} user={user} />}
          {section === "projects" && <ProjectsTable rows={filtered} client={isClient} admin={admin} onEdit={(row) => setDialog({ type: "projects", item: row, id: row._id })} onDelete={deleteRecord} query={query} setQuery={setQuery} />}
          {section === "inventory" && <InventoryTable rows={filtered} admin={admin} onEdit={(row) => setDialog({ type: "inventory", item: row, id: row._id })} onDelete={deleteRecord} query={query} setQuery={setQuery} />}
          {section === "finance" && <FinanceTable rows={filtered} projects={projects} onEdit={(row) => setDialog({ type: "finance", item: row, id: row._id })} onDelete={deleteRecord} query={query} setQuery={setQuery} />}
          {section === "quotes" && <QuotesTable rows={filtered} onUpdate={updateStatus} onPrepare={(item) => setDialog({ type: "quotation", item })} query={query} setQuery={setQuery} />}
          {section === "messages" && <MessagesTable rows={filtered} onUpdate={updateStatus} query={query} setQuery={setQuery} />}
          {section === "users" && <UsersTable rows={filtered} query={query} setQuery={setQuery} />}
          {section === "company" && <CompanyProfileEditor />}
        </>}
      </div>
      <div className="portal-footer">INTECH PROMOTERS <span>·</span> Internal project workspace</div>
    </main>
    {dialog?.type === "quotation" && <QuotationDialog quote={dialog.item} onClose={() => setDialog(null)} onSave={saveQuotation} />}
    {dialog && dialog.type !== "quotation" && <RecordDialog type={dialog.type} item={dialog.item} clients={users} projects={projects} onClose={() => setDialog(null)} onSave={saveRecord} />}
    {toast && <div className="portal-toast" role="status">{toast}<button aria-label="Dismiss notification" onClick={() => setToast("")}><X size={14} /></button></div>}
  </div>;
}

function singular(section) {
  return { projects: "project", inventory: "item", finance: "transaction", users: "user" }[section] || "record";
}

function Overview({ projects, data, user }) {
  const inventory = data.inventory || [];
  const quotes = data.quotes || [];
  const transactions = data.finance || [];
  const isClient = user.role === "client";
  const totalIncome = transactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.amount, 0);
  const totalExpense = transactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.amount, 0);
  const chartData = projects.reduce((list, project) => {
    const status = project.status || "Planning";
    const existing = list.find((item) => item.name === status);
    if (existing) existing.projects += 1;
    else list.push({ name: status, projects: 1 });
    return list;
  }, []);
  return <>
    {!isClient && <div className="portal-welcome"><div><span className="eyebrow eyebrow-light">PROJECTS, MADE VISIBLE</span><h2>Good morning, {user.name.split(" ")[0]}.</h2><p>Here’s the latest view of the workspace. All figures reflect records currently entered in the system.</p></div><div className="welcome-blueprint"><Building2 size={54} strokeWidth={0.85} /></div></div>}
    <div className="portal-metrics">
      <Metric icon={BriefcaseBusiness} label="Projects" value={projects.length} helper={`${projects.filter((item) => item.status === "In progress").length} in progress`} />
      {!isClient && <Metric icon={Boxes} label="Inventory items" value={inventory.length} helper={`${inventory.filter((item) => item.quantity <= item.reorderLevel).length} at or below reorder level`} />}
      {!isClient && <Metric icon={FileText} label="New enquiries" value={quotes.filter((item) => item.status === "New").length} helper="Awaiting first follow-up" />}
      {user.role === "admin" && <Metric icon={CircleDollarSign} label="Income recorded" value={formatCurrency(totalIncome)} helper={`Expenses recorded: ${formatCurrency(totalExpense)}`} />}
    </div>
    <div className="overview-panels">
      <section className="workspace-card chart-card"><div className="workspace-card-head"><div><h2>Project status</h2><p>Breakdown of recorded projects</p></div><span className="data-chip">LIVE DATA</span></div>
        {chartData.length ? <div className="chart-area"><ResponsiveContainer width="100%" height={235}><BarChart data={chartData} margin={{ top: 5, right: 12, left: -18, bottom: 3 }}><CartesianGrid stroke="#e9edf1" vertical={false} /><XAxis dataKey="name" tick={{ fill: "#737d88", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: "#737d88", fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: "#f2f4f6" }} /><Bar dataKey="projects" name="Projects" fill="#c87942" radius={[4, 4, 0, 0]} barSize={32} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No projects recorded yet" text="Add a project to see its current status here." />}</section>
      <section className="workspace-card activity-card"><div className="workspace-card-head"><div><h2>Recent projects</h2><p>Latest project updates</p></div></div>{projects.length ? <div className="recent-list">{projects.slice(0, 5).map((project) => <div className="recent-row" key={project._id}><span className="recent-mark"><BriefcaseBusiness size={15} /></span><div><strong>{project.name}</strong><span>{project.location} · {project.type}</span></div><span className={`status-pill status-${slug(project.status)}`}>{project.status}</span></div>)}</div> : <EmptyState title="No project records yet" text="Project updates will appear here after the first project is created." />}</section>
    </div>
    {!isClient && <section className="workspace-card projects-overview"><div className="workspace-card-head"><div><h2>Workspace note</h2><p>Operational data is created by your team.</p></div><ShieldCheck size={18} className="muted-icon" /></div><p className="workspace-note">This dashboard does not contain sample financial, project or inventory records. Add verified company information before using it for operational decisions.</p></section>}
  </>;
}

function Metric({ icon: Icon, label, value, helper }) {
  return <article className="portal-metric"><span className="metric-symbol"><Icon size={18} /></span><span className="portal-metric-label">{label}</span><strong>{value}</strong><small>{helper}</small></article>;
}

function SearchBox({ query, setQuery }) {
  return <label className="portal-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records…" /></label>;
}

function TableCard({ title, helper, rows, children, query, setQuery, action }) {
  return <section className="workspace-card table-card"><div className="workspace-card-head"><div><h2>{title}</h2><p>{helper}</p></div><div className="table-actions">{action}<SearchBox query={query} setQuery={setQuery} /></div></div>{rows.length ? children : <EmptyState title="No matching records" text="Records will appear here when the team adds them to the workspace." />}</section>;
}

function ProjectsTable({ rows, client, admin, onEdit, onDelete, query, setQuery }) {
  return <TableCard title="Project register" helper={`${rows.length} project${rows.length === 1 ? "" : "s"} in this view`} rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Project</th><th>Location</th><th>Status</th><th>Progress</th><th>Target</th><th>Documents</th>{!client && <th>Client</th>}{!client && <th>Actions</th>}</tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><strong>{row.name}</strong><small>{row.type}</small></td><td>{row.location}</td><td><span className={`status-pill status-${slug(row.status)}`}>{row.status}</span></td><td><div className="progress-cell"><span>{row.progress}%</span><i><b style={{ width: `${row.progress}%` }} /></i></div></td><td>{formatDate(row.targetDate)}</td><td>{row.documents?.length ? row.documents.map((document, index) => <a className="table-link" key={`${document.publicId}-${index}`} href={document.url} target="_blank" rel="noreferrer">{document.name}</a>) : "—"}</td>{!client && <td>{row.client?.name || "Unassigned"}</td>}{!client && <td><button className="table-link" onClick={() => onEdit(row)}>Edit</button>{admin && <button className="table-danger" onClick={() => onDelete(row)}>Delete</button>}</td>}</tr>)}</tbody></table></div></TableCard>;
}

function InventoryTable({ rows, admin, onEdit, onDelete, query, setQuery }) {
  return <TableCard title="Material inventory" helper={`${rows.length} stocked item${rows.length === 1 ? "" : "s"}`} rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Item</th><th>Category</th><th>Available</th><th>Reorder point</th><th>Unit cost</th><th>Supplier / site</th><th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><strong>{row.name}</strong></td><td>{row.category}</td><td><span className={row.quantity <= row.reorderLevel ? "stock-low" : ""}>{row.quantity} {row.unit}</span></td><td>{row.reorderLevel} {row.unit}</td><td>{formatCurrency(row.unitCost)}</td><td>{row.supplier || row.location || "—"}</td><td><button className="table-link" onClick={() => onEdit(row)}>Edit</button>{admin && <button className="table-danger" onClick={() => onDelete(row)}>Delete</button>}</td></tr>)}</tbody></table></div></TableCard>;
}

function FinanceTable({ rows, onEdit, onDelete, query, setQuery }) {
  return <TableCard title="Finance register" helper={`${rows.length} recorded transaction${rows.length === 1 ? "" : "s"}`} rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Project</th><th>Type</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td>{formatDate(row.date)}</td><td><strong>{row.description}</strong><small>{row.reference || "No reference"}</small></td><td>{row.category}</td><td>{row.project?.name || "—"}</td><td><span className={`finance-type ${row.type}`}>{row.type}</span></td><td className={row.type === "income" ? "income-amount" : ""}>{formatCurrency(row.amount)}</td><td><button className="table-link" onClick={() => onEdit(row)}>Edit</button><button className="table-danger" onClick={() => onDelete(row)}>Delete</button></td></tr>)}</tbody></table></div></TableCard>;
}

function QuotesTable({ rows, onUpdate, onPrepare, query, setQuery }) {
  return <TableCard title="Project quote enquiries" helper="Prepare an itemized quotation from a submitted project enquiry. Verify tax and final scope before issue." rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Enquiry</th><th>Service</th><th>Location</th><th>Received</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><strong>{row.name}</strong><small>{row.email} · {row.phone}</small></td><td>{row.service}</td><td>{row.location}</td><td>{formatDate(row.createdAt)}</td><td><select className="status-select" value={row.status} onChange={(event) => onUpdate(row, event.target.value)}>{quoteStatuses.map((status) => <option key={status}>{status}</option>)}</select></td><td>{row.quoteNumber ? formatCurrency(row.total) : "—"}</td><td><button className="table-link" onClick={() => onPrepare(row)}>{row.quoteNumber ? "Edit quote" : "Prepare quote"}</button><a className="table-link pdf-link" href={`${api.defaults.baseURL}/quotes/${row._id}/pdf`} target="_blank" rel="noreferrer"><ArrowDownToLine size={13} /> {row.quoteNumber ? "Quotation PDF" : "Enquiry PDF"}</a></td></tr>)}</tbody></table></div></TableCard>;
}

function MessagesTable({ rows, onUpdate, query, setQuery }) {
  return <TableCard title="Website contact messages" helper={`${rows.length} messages in this view`} rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Received</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><strong>{row.name}</strong><small>{row.email}{row.phone ? ` · ${row.phone}` : ""}</small></td><td>{row.subject || "General enquiry"}</td><td className="message-cell">{row.message}</td><td>{formatDate(row.createdAt)}</td><td><select className="status-select" value={row.status} onChange={(event) => onUpdate(row, event.target.value)}>{["New", "Replied", "Archived"].map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div></TableCard>;
}

function UsersTable({ rows, query, setQuery }) {
  return <TableCard title="Workspace accounts" helper="Create accounts only for known staff members and clients. Share credentials securely." rows={rows} query={query} setQuery={setQuery}><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><strong>{row.name}</strong></td><td>{row.email}</td><td><span className={`role-pill role-${row.role}`}>{row.role}</span></td><td>{formatDate(row.createdAt)}</td></tr>)}</tbody></table></div></TableCard>;
}

function CompanyProfileEditor() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    api.get("/company")
      .then(({ data }) => setStats(data.stats))
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);
  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaved("");
    try {
      const { data } = await api.put("/company", { stats });
      setStats(data.stats);
      setSaved("Verified company facts have been published.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }
  if (!stats) return <div className="portal-loading"><LoaderCircle className="spin" size={20} /> Loading company profile…</div>;
  return <section className="workspace-card company-profile-card"><div className="workspace-card-head"><div><h2>Public company statistics</h2><p>Leave a value blank until it has been confirmed. Only filled values appear on the website.</p></div></div><form className="company-profile-form" onSubmit={submit}>{stats.map((stat, index) => <div className="company-stat-fields" key={index}><label className="form-field"><span>Statistic label</span><input value={stat.label} maxLength={60} required onChange={(event) => setStats((current) => current.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} /></label><label className="form-field"><span>Verified value</span><input value={stat.value} maxLength={40} placeholder="Leave blank until verified" onChange={(event) => setStats((current) => current.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} /></label></div>)}{error && <p className="form-server-error" role="alert">{error}</p>}{saved && <p className="company-saved"><Check size={14} /> {saved}</p>}<button className="button button-navy" type="submit"><Check size={15} /> Save company facts</button></form></section>;
}

function EmptyState({ title, text }) {
  return <div className="empty-workspace"><ClipboardList size={23} strokeWidth={1.4} /><h3>{title}</h3><p>{text}</p></div>;
}

function QuotationDialog({ quote, onClose, onSave }) {
  const [savingError, setSavingError] = useState("");
  const [saving, setSaving] = useState(false);
  const defaults = {
    items: quote.items?.length ? quote.items.map(({ description, quantity, unit, unitPrice }) => ({ description, quantity: String(quantity), unit, unitPrice: String(unitPrice) })) : [{ description: "", quantity: "1", unit: "item", unitPrice: "" }],
    taxRate: String(quote.taxRate || 0),
    validUntil: quote.validUntil ? quote.validUntil.slice(0, 10) : "",
    quotationNotes: quote.quotationNotes || "",
  };
  const { control, register, handleSubmit, watch, formState: { errors } } = useForm({ resolver: zodResolver(quotationSchema), defaultValues: defaults });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const values = watch();
  const subtotal = (values.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  const tax = subtotal * (Number(values.taxRate) || 0) / 100;
  const submit = async (data) => {
    setSavingError("");
    setSaving(true);
    try {
      await onSave({ ...data, items: data.items.map((item) => ({ ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })), taxRate: Number(data.taxRate) });
    } catch (error) {
      setSavingError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="record-modal quotation-modal" role="dialog" aria-modal="true" aria-labelledby="quotation-title"><div className="modal-head"><div><span className="eyebrow">FORMAL QUOTATION</span><h2 id="quotation-title">{quote.quoteNumber ? "Edit quotation" : "Prepare quotation"}</h2><p>{quote.name} · {quote.service} · {quote.location}</p></div><button className="modal-close" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div><form className="record-form" onSubmit={handleSubmit(submit)} noValidate>
    <div className="quotation-items-heading"><span>Scope and pricing</span><button type="button" className="table-link" onClick={() => append({ description: "", quantity: "1", unit: "item", unitPrice: "" })}><Plus size={13} /> Add line</button></div>
    <div className="quotation-lines">{fields.map((field, index) => <div className="quotation-line" key={field.id}><label className="form-field"><span>Description</span><input {...register(`items.${index}.description`)} placeholder="Describe this scope item" />{errors.items?.[index]?.description?.message && <small className="field-error">{errors.items[index].description.message}</small>}</label><label className="form-field"><span>Qty</span><input type="number" step="0.01" min="0.01" {...register(`items.${index}.quantity`)} />{errors.items?.[index]?.quantity?.message && <small className="field-error">{errors.items[index].quantity.message}</small>}</label><label className="form-field"><span>Unit</span><input {...register(`items.${index}.unit`)} /></label><label className="form-field"><span>Rate (₹)</span><input type="number" step="0.01" min="0" {...register(`items.${index}.unitPrice`)} placeholder="0.00" />{errors.items?.[index]?.unitPrice?.message && <small className="field-error">{errors.items[index].unitPrice.message}</small>}</label><button className="quotation-remove" type="button" onClick={() => remove(index)} disabled={fields.length === 1} aria-label={`Remove line ${index + 1}`}><X size={15} /></button></div>)}</div>
    <div className="quotation-controls"><label className="form-field"><span>Tax rate (%) — verify before sending</span><input type="number" min="0" max="28" step="0.01" {...register("taxRate")} />{errors.taxRate?.message && <small className="field-error">{errors.taxRate.message}</small>}</label><label className="form-field"><span>Valid until</span><input type="date" {...register("validUntil")} />{errors.validUntil?.message && <small className="field-error">{errors.validUntil.message}</small>}</label></div>
    <label className="form-field quotation-notes"><span>Terms / notes (optional)</span><textarea rows={3} {...register("quotationNotes")} placeholder="Add agreed scope notes, exclusions or payment milestones." />{errors.quotationNotes?.message && <small className="field-error">{errors.quotationNotes.message}</small>}</label>
    <div className="quotation-total"><span>Estimated total including entered tax</span><strong>{formatCurrency(subtotal + tax)}</strong></div>
    <p className="quotation-disclaimer">Confirm item descriptions, rates, applicable tax and written terms before issuing this document. Saving the quotation changes this enquiry to “Quoted”.</p>
    {savingError && <p className="form-server-error" role="alert">{savingError}</p>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-navy" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}{saving ? "Saving…" : "Save quotation"}</button></div>
  </form></section></div>;
}

function RecordDialog({ type, item, clients, projects, onClose, onSave }) {
  const config = {
    projects: {
      title: item ? "Edit project" : "Add project",
      schema: projectSchema,
      defaults: { name: "", type: "", location: "", status: "Planning", progress: 0, budget: 0, startDate: "", targetDate: "", client: "", description: "", image: "", documents: [], isPublic: false },
      fields: [
        { name: "name", label: "Project name", required: true },
        { name: "type", label: "Type", required: true },
        { name: "location", label: "Location", required: true },
        { name: "status", label: "Status", kind: "select", options: projectStatuses },
        { name: "progress", label: "Progress (%)", kind: "number", min: 0, max: 100 },
        { name: "budget", label: "Agreed budget (₹)", kind: "number", min: 0 },
        { name: "startDate", label: "Start date", kind: "date" },
        { name: "targetDate", label: "Target completion", kind: "date" },
        { name: "client", label: "Client", kind: "clients" },
        { name: "image", label: "Public image URL", kind: "url" },
        { name: "description", label: "Description", kind: "textarea" },
        { name: "isPublic", label: "Approved for public portfolio", kind: "checkbox" },
      ],
    },
    inventory: {
      title: item ? "Edit inventory item" : "Add inventory item",
      schema: inventorySchema,
      defaults: { name: "", category: "", quantity: 0, unit: "pieces", reorderLevel: 0, unitCost: 0, supplier: "", location: "" },
      fields: [
        { name: "name", label: "Item name", required: true },
        { name: "category", label: "Category", required: true },
        { name: "quantity", label: "Quantity on hand", kind: "number", min: 0 },
        { name: "unit", label: "Unit", required: true },
        { name: "reorderLevel", label: "Reorder level", kind: "number", min: 0 },
        { name: "unitCost", label: "Unit cost (₹)", kind: "number", min: 0 },
        { name: "supplier", label: "Supplier" },
        { name: "location", label: "Site / storage location" },
      ],
    },
    finance: {
      title: item ? "Edit transaction" : "Add transaction",
      schema: financeSchema,
      defaults: { type: "expense", category: "", description: "", amount: "", date: new Date().toISOString().slice(0, 10), project: "", reference: "" },
      fields: [
        { name: "type", label: "Transaction type", kind: "select", options: ["income", "expense"] },
        { name: "category", label: "Category", required: true },
        { name: "description", label: "Description", required: true },
        { name: "amount", label: "Amount (₹)", kind: "number", min: 0.01, step: 0.01 },
        { name: "date", label: "Date", kind: "date" },
        { name: "project", label: "Project", kind: "projects" },
        { name: "reference", label: "Reference" },
      ],
    },
    users: {
      title: "Create workspace account",
      schema: userSchema,
      defaults: { name: "", email: "", role: "client", password: "" },
      fields: [
        { name: "name", label: "Full name", required: true },
        { name: "email", label: "Email address", kind: "email", required: true },
        { name: "role", label: "Access role", kind: "select", options: ["client", "staff", "admin"] },
        { name: "password", label: "Temporary password (12+ characters)", kind: "password", required: true },
      ],
    },
  }[type];
  const [savingError, setSavingError] = useState("");
  const [saving, setSaving] = useState(false);
  const initialValues = { ...config.defaults, ...item };
  if (type === "projects") {
    initialValues.client = item?.client?._id || item?.client || "";
    initialValues.startDate = item?.startDate ? item.startDate.slice(0, 10) : "";
    initialValues.targetDate = item?.targetDate ? item.targetDate.slice(0, 10) : "";
    initialValues.budget = item?.budget ?? 0;
    initialValues.documents = item?.documents || [];
  }
  if (type === "finance") {
    initialValues.date = item?.date ? item.date.slice(0, 10) : config.defaults.date;
    initialValues.project = item?.project?._id || item?.project || "";
    initialValues.amount = item?.amount ?? "";
  }
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({ resolver: zodResolver(config.schema), defaultValues: initialValues });
  const [uploading, setUploading] = useState("");
  const [uploadError, setUploadError] = useState("");
  const currentImage = watch("image");
  const currentDocuments = watch("documents") || [];
  async function uploadFile(file, kind) {
    if (!file) return;
    setUploadError("");
    setUploading(kind);
    try {
      const body = new FormData();
      if (!item?._id) throw new Error("Save the project before uploading attachments.");
      if (kind === "image") body.append("image", file);
      else {
        body.append("file", file);
        body.append("projectId", item._id);
      }
      const { data: uploaded } = await api.post(kind === "image" ? "/uploads" : "/uploads/document", body, { headers: { "Content-Type": "multipart/form-data" } });
      if (kind === "image") setValue("image", uploaded.url, { shouldDirty: true, shouldValidate: true });
      else setValue("documents", [...currentDocuments, uploaded], { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setUploadError(getErrorMessage(error));
    } finally {
      setUploading("");
    }
  }
  const submit = async (values) => {
    setSavingError("");
    setSaving(true);
    try {
      await onSave(values);
    } catch (error) {
      setSavingError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><span className="eyebrow">WORKSPACE RECORD</span><h2 id="modal-title">{config.title}</h2></div><button className="modal-close" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div><form className="record-form" onSubmit={handleSubmit(submit)} noValidate><div className="record-form-grid">{config.fields.map((field) => <label key={field.name} className={`form-field ${field.kind === "textarea" ? "field-wide" : ""} ${field.kind === "checkbox" ? "checkbox-field" : ""}`}><span>{field.label}{field.required && <i> *</i>}</span>
    {field.kind === "select" ? <select {...register(field.name)}>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select>
      : field.kind === "clients" ? <select {...register(field.name)}><option value="">Unassigned</option>{clients.map((person) => <option key={person._id} value={person._id}>{person.name} · {person.email}</option>)}</select>
        : field.kind === "projects" ? <select {...register(field.name)}><option value="">No project</option>{projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}</select>
          : field.kind === "textarea" ? <textarea {...register(field.name)} rows={4} />
            : field.kind === "checkbox" ? <input type="checkbox" {...register(field.name)} />
              : <input type={field.kind || "text"} min={field.min} max={field.max} step={field.step} {...register(field.name)} />}
    {errors[field.name]?.message && <small className="field-error">{errors[field.name].message}</small>}</label>)}</div>
    {type === "projects" && <div className="asset-upload-block">
      <div className="asset-upload-row"><label className={`upload-button ${!item?._id ? "disabled" : ""}`}>Upload project image<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={Boolean(uploading) || !item?._id} onChange={(event) => uploadFile(event.target.files?.[0], "image")} /></label><small>{item?._id ? "JPG, PNG or WebP · maximum 15 MB" : "Save the project before uploading an image."}</small></div>
      {currentImage && <a className="uploaded-asset-link" href={currentImage} target="_blank" rel="noreferrer">View uploaded image <ArrowDownToLine size={13} /></a>}
      <div className="asset-upload-row"><label className={`upload-button ${!item?._id ? "disabled" : ""}`}>Attach project document<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf" disabled={Boolean(uploading) || !item?._id} onChange={(event) => uploadFile(event.target.files?.[0], "document")} /></label><small>{item?._id ? "Private file · PDF, Word, Excel or CSV · 15 MB max" : "Save the project before attaching documents."}</small></div>
      {currentDocuments.map((document, index) => <div className="document-chip" key={`${document.publicId}-${index}`}><a href={`${api.defaults.baseURL}/projects/${item?._id}/documents/${document._id}`} target="_blank" rel="noreferrer">{document.name}</a><button type="button" disabled={Boolean(uploading)} aria-label={`Remove ${document.name}`} onClick={async () => { setUploading("document"); setUploadError(""); try { await api.delete(`/projects/${item._id}/documents/${document._id}`); setValue("documents", currentDocuments.filter((_, itemIndex) => itemIndex !== index), { shouldDirty: true }); } catch (error) { setUploadError(getErrorMessage(error)); } finally { setUploading(""); } }}><X size={13} /></button></div>)}
      {uploading && <p className="upload-status"><LoaderCircle size={13} className="spin" /> Uploading {uploading}…</p>}
      {uploadError && <p className="form-server-error" role="alert">{uploadError}</p>}
    </div>}
    {savingError && <p className="form-server-error" role="alert">{savingError}</p>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-navy" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}{saving ? "Saving…" : "Save record"}</button></div>
  </form></section></div>;
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function slug(value) {
  return String(value || "").toLowerCase().replaceAll(" ", "-");
}
