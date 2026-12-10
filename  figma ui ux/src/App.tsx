import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon, type IconName } from "./components/Icon";
import { makePrediction } from "./services/predictionService";
import { Histogram, ScatterPlot } from "./components/DataCharts";
import { averagePrices, compact, extent, linearTrend, number } from "./analytics";
import { useDashboard } from "./runtime";
import type { Furnishing, HousingRow, NumericField, PageId, Prediction, PropertyInput } from "./types";

const DEFAULT_INPUT: PropertyInput = {
  area: 3200,
  bedrooms: 3,
  bathrooms: 2,
  stories: 2,
  parking: 1,
  mainroad: true,
  guestroom: false,
  basement: false,
  hotwaterheating: false,
  airconditioning: true,
  prefarea: false,
  furnishingstatus: "semi-furnished",
};

const NAV: { group: string; items: { id: PageId; label: string; icon: IconName }[] }[] = [
  {
    group: "OVERVIEW",
    items: [{ id: "dashboard", label: "Intelligence Dashboard", icon: "grid" }],
  },
  {
    group: "PREDICTION TOOLS",
    items: [
      { id: "valuation", label: "Property Valuation", icon: "calculator" },
      { id: "history", label: "Prediction History", icon: "history" },
    ],
  },
  {
    group: "ANALYTICS",
    items: [
      { id: "market", label: "Market Analytics", icon: "chart" },
      { id: "model", label: "Model Intelligence", icon: "brain" },
    ],
  },
  { group: "SYSTEM", items: [{ id: "about", label: "About Dataset", icon: "database" }] },
];

const PAGE_LABELS: Record<PageId, string> = {
  dashboard: "Intelligence Dashboard",
  valuation: "Property Valuation",
  history: "Prediction History",
  market: "Market Analytics",
  model: "Model Intelligence",
  about: "About Dataset",
};

const brandAsset = (name: string) => `${import.meta.env.BASE_URL}propertyiq-${name}.svg`;

function Logo() {
  return (
    <div className="brand">
      <img src={brandAsset("logo")} alt="PropertyIQ" width="148" height="34" />
    </div>
  );
}

function Sidebar({
  page,
  setPage,
  open,
  close,
  mobile,
}: {
  page: PageId;
  setPage: (p: PageId) => void;
  open: boolean;
  close: () => void;
  mobile: boolean;
}) {
  const { data } = useDashboard();
  const drawer = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, mobile]);
  const contents = (
    <>
        <div className="sidebar-brand">
          <Logo />
          {mobile && <button type="button" className="icon-button close-menu" aria-label="Close menu"
            onClick={close}><span aria-hidden="true">×</span></button>}
        </div>
        <nav aria-label="Dashboard">
          {NAV.map((group) => (
            <div className="nav-group" key={group.group}>
              <div className="nav-label">{group.group}</div>
              {group.items.map((item) => (
                <button
                  className={`nav-item ${page === item.id ? "active" : ""}`}
                  key={item.id}
                  aria-current={page === item.id ? "page" : undefined}
                  onClick={() => {
                    setPage(item.id);
                    close();
                  }}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {page === item.id && <Icon name="chevron" size={14} />}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="system-card">
          <div className="system-top">
            <span>SYSTEM STATUS</span>
            <Status label={data.ready ? "Model ready" : "Unavailable"} tone={data.ready ? "teal" : "amber"} />
          </div>
          <dl>
            <div>
              <dt>Model</dt>
              <dd>Linear Regression</dd>
            </div>
            <div>
              <dt>Features</dt>
              <dd>{Object.keys(data.labels).length}</dd>
            </div>
          </dl>
          <div className="backend-note">
            <span className="status-dot muted" />
            {data.ready ? "FastAPI connected" : "FastAPI unavailable"}
          </div>
        </div>
    </>
  );
  if (!mobile) return <aside className="sidebar">{contents}</aside>;
  return (
    <dialog id="navigation-drawer" className="navigation-drawer" ref={drawer}
      aria-label="Dashboard navigation" onClose={close}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <aside className="sidebar">{contents}</aside>
    </dialog>
  );
}

function Topbar({ page, openMenu, menuOpen }: { page: PageId; openMenu: () => void; menuOpen: boolean }) {
  const { data } = useDashboard();
  return (
    <header className="topbar">
      <button className="icon-button menu-button" onClick={openMenu} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="navigation-drawer" aria-haspopup="dialog">
        <Icon name="menu" />
      </button>
      <img className="mobile-brand" src={brandAsset("mark")} alt="PropertyIQ" width="30" height="30" />
      <div className="crumb">
        <span>PropertyIQ</span>
        <Icon name="chevron" size={13} />
        <strong>{PAGE_LABELS[page]}</strong>
      </div>
      <div className="top-meta">
        <div>
          <small>DATASET</small>
          <strong>Housing.csv</strong>
        </div>
        <div>
          <small>MODEL</small>
          <strong>Multiple Linear Regression</strong>
        </div>
        <Status label={data.ready ? "Backend connected" : "Backend unavailable"} tone={data.ready ? "teal" : "muted"} />
      </div>
    </header>
  );
}

function Status({
  label,
  tone = "teal",
}: {
  label: string;
  tone?: "teal" | "amber" | "muted" | "red";
}) {
  return (
    <span className={`status ${tone}`}>
      <span className="status-dot" />
      {label}
    </span>
  );
}

function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="card-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function MetricCard({
  icon,
  label,
  value,
  note,
  tone = "blue",
  unavailable,
}: {
  icon: IconName;
  label: string;
  value: string;
  note: string;
  tone?: string;
  unavailable?: boolean;
}) {
  return (
    <div className="metric-card">
      <div className={`metric-icon ${tone}`}>
        <Icon name={icon} size={18} />
      </div>
      <div className="metric-label">{label}</div>
      <div className={`metric-value ${unavailable ? "unavailable" : ""}`}>{value}</div>
      <div className="metric-note">
        {unavailable && <span className="tiny-dot" />}
        {note}
      </div>
    </div>
  );
}

function AreaChart({ rows, trend = true }: { rows: HousingRow[]; trend?: boolean }) {
  const points = rows.map((row) => ({ x: row.area, y: row.price }));
  const [min, max] = extent(points.map((point) => point.x));
  const predict = linearTrend(points);
  return <ScatterPlot points={points} title="Area versus recorded price" xLabel="Area (ft²)" yLabel="Price (dataset units)"
    reference={trend ? { points: [{ x: min, y: predict(min) }, { x: max, y: predict(max) }], label: "Linear trend" } : undefined} />;
}

function MiniDonut({ rows }: { rows: HousingRow[] }) {
  const categories = [
    { key: "semi-furnished", label: "Semi-furnished", color: "blue" },
    { key: "unfurnished", label: "Unfurnished", color: "teal" },
    { key: "furnished", label: "Furnished", color: "amber" },
  ];
  const groups = categories.map((category) => {
    const count = rows.filter((row) => row.furnishingstatus === category.key).length;
    return { ...category, count, percent: count / rows.length * 100 };
  });
  let offset = 0;
  const segments = groups.map(({ color, percent }) => {
    const start = offset;
    offset += percent;
    return `var(--${color}) ${start}% ${offset}%`;
  });
  return (
    <div className="donut-layout">
      <div className="donut" style={{ background: `conic-gradient(${segments.join(", ")})` }}>
        <div><strong>{number(rows.length)}</strong><span>records</span></div>
      </div>
      <div className="donut-legend">
        {groups.map(({ key, color, label, count, percent }) => (
          <div key={key}>
            <span><i className={`legend-dot ${color}`} />{label}</span>
            <b>{count} <small>{percent.toFixed(1)}%</small></b>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyHistory({ goValuation }: { goValuation: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon name="history" size={23} />
      </div>
      <h3>No session predictions</h3>
      <p>Valuations generated in this browser session will appear here.</p>
      <button className="button secondary small" onClick={goValuation}>
        Open valuation workspace <Icon name="arrow" size={14} />
      </button>
    </div>
  );
}

function HistoryTable({
  predictions,
  select,
}: {
  predictions: Prediction[];
  select?: (p: Prediction) => void;
}) {
  return (
    <div className="table-scroll" role="region" aria-label="Scrollable prediction records" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Prediction ID</th>
            <th>Area</th>
            <th>Beds</th>
            <th>Baths</th>
            <th>Furnishing</th>
            <th>Estimated price</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {predictions.map((p) => (
            <tr key={p.id} onClick={() => select?.(p)}>
              <td>
                {select ? (
                  <button type="button" className="id-cell" onClick={(event) => {
                    event.stopPropagation();
                    select(p);
                  }}>{p.id}</button>
                ) : <span className="id-cell">{p.id}</span>}
              </td>
              <td>{p.input.area.toLocaleString()} ft²</td>
              <td>{p.input.bedrooms}</td>
              <td>{p.input.bathrooms}</td>
              <td>
                <span className="tag">{p.input.furnishingstatus}</span>
              </td>
              <td>
                <strong>{number(p.estimatedPrice)}</strong>
              </td>
              <td>
                {new Date(p.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Dashboard({
  predictions,
  navigate,
}: {
  predictions: Prediction[];
  navigate: (p: PageId, prediction?: Prediction) => void;
}) {
  const { data, refresh } = useDashboard();
  const [trend, setTrend] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  async function refreshData() {
    setRefreshing(true);
    setRefreshError(null);
    try { await refresh(); }
    catch (error) { setRefreshError(error instanceof Error ? error.message : "Refresh failed."); }
    finally { setRefreshing(false); }
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow="OVERVIEW / DATASET SNAPSHOT"
        title="Property Intelligence Overview"
        subtitle="Explore housing data, model performance, and property valuation activity."
        actions={
          <button className="button secondary small" onClick={refreshData} disabled={refreshing}>
            <Icon name="refresh" size={14} /> {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
        }
      />
      {(refreshError || data.error) && <div className="data-callout" role="status">
        <Icon name="info" /><span>{refreshError || data.error}</span>
      </div>}
      <div className="metrics-grid">
        <MetricCard
          icon="database"
          label="Dataset records"
          value={number(data.rows.length)}
          note="Housing.csv · static file"
        />
        <MetricCard
          icon="sliders"
          label="Model features"
          value={number(Object.keys(data.labels).length)}
          note="Configured input variables"
          tone="teal"
        />
        <MetricCard
          icon="home"
          label="Median property price"
          value={number(data.median)}
          note="Dataset units · currency unspecified"
          tone="amber"
        />
        <MetricCard
          icon="chart"
          label="Test R² score"
          value={data.model ? data.model.metrics.r2.toFixed(4) : "—"}
          note={data.model ? `${data.model.split.test} held-out records` : "Evaluation unavailable"}
          tone="violet"
          unavailable={!data.model}
        />
      </div>
      <div className="analytics-grid">
        <Card
          title="Property Price Distribution"
          subtitle="Record count by sale price band"
          action={<span className="demo-pill">HISTORICAL</span>}
        >
          <Histogram rows={data.rows} />
        </Card>
        <Card
          title="Property Characteristics"
          subtitle="Furnishing status breakdown"
        >
          <MiniDonut rows={data.rows} />
        </Card>

        <Card
          title="Area vs Property Price"
          subtitle="Living area correlated with historical sale price"
          action={
            <div className="segmented tiny">
              <button className={!trend ? "selected" : ""} aria-pressed={!trend} onClick={() => setTrend(false)}>Scatter</button>
              <button className={trend ? "selected" : ""} aria-pressed={trend} onClick={() => setTrend(true)}>Trend</button>
            </div>
          }
        >
          <AreaChart rows={data.rows} trend={trend} />
        </Card>
        <Card
          title="Valuation Intelligence"
          subtitle="Model and data readiness"
          className="intelligence-card"
        >
          <div className="intelligence-visual">
            <div className="blueprint">
              <Icon name="brain" size={28} />
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="info-list">
            <div>
              <Icon name="brain" />
              <span>
                <b>Multiple Linear Regression</b>
                <small>Supervised regression model</small>
              </span>
            </div>
            <div>
              <Icon name="sliders" />
              <span>
                <b>12 model inputs</b>
                <small>Dimensions, amenities & furnishing</small>
              </span>
            </div>
            <div>
              <Icon name="plug" />
              <span>
                <b>{data.ready ? "Model ready" : "Model unavailable"}</b>
                <small>{data.ready ? "FastAPI prediction endpoint" : "Refresh data to retry the connection"}</small>
              </span>
            </div>
          </div>
          <button className="button secondary full" onClick={() => navigate("model")}>
            Explore model intelligence <Icon name="arrow" size={15} />
          </button>
        </Card>
      </div>
      <Card
        title="Recent Predictions"
        subtitle="Valuations created during this browser session"
        action={
          predictions.length > 0 && (
            <button className="text-button" onClick={() => navigate("history")}>
              View all <Icon name="arrow" size={13} />
            </button>
          )
        }
      >
        {predictions.length ? (
          <HistoryTable predictions={predictions.slice(0, 5)} select={(prediction) => navigate("history", prediction)} />
        ) : (
          <EmptyHistory goValuation={() => navigate("valuation")} />
        )}
      </Card>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  suffix,
  error,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  suffix?: string;
  error?: string;
}) {
  return (
    <label className={`field ${error ? "has-error" : ""}`}>
      <span>
        {label}
        {suffix && <small>{suffix}</small>}
      </span>
      <div className="number-input">
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <div>
          <button type="button" onClick={() => onChange(Math.min(max, value + 1))}>
            <Icon name="up" size={11} />
          </button>
          <button type="button" onClick={() => onChange(Math.max(min, value - 1))}>
            <Icon name="down" size={11} />
          </button>
        </div>
      </div>
      {error && <em>{error}</em>}
    </label>
  );
}

function BooleanField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="boolean-field"
      onClick={() => onChange(!value)}
      aria-pressed={value}
    >
      <span>{label}</span>
      <span className={`switch ${value ? "on" : ""}`}>
        <i />
      </span>
    </button>
  );
}

function FormSection({
  number,
  title,
  subtitle,
  children,
}: {
  number: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="form-section">
      <div className="form-section-head">
        <span>{number}</span>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Valuation({ addPrediction }: { addPrediction: (p: Prediction) => void }) {
  const { data, predict, refresh } = useDashboard();
  const [input, setInput] = useState<PropertyInput>(DEFAULT_INPUT);
  const [errorMessage, setErrorMessage] = useState("");
  const assessment = useRef<HTMLDivElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [result, setResult] = useState<Prediction | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PropertyInput>(key: K, value: PropertyInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    for (const field of Object.keys(data.ranges) as NumericField[]) {
      if (!Number.isSafeInteger(input[field]) || input[field] < (field === "parking" ? 0 : 1)) {
        next[field] = field === "parking" ? "Enter a nonnegative whole number." : "Enter a positive whole number.";
      }
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setResult(null);
    setStatus("loading");
    if (matchMedia("(max-width: 1080px)").matches) {
      assessment.current?.scrollIntoView({ block: "start" });
    }
    try {
      const prediction = makePrediction(input, await predict(input));
      setResult(prediction);
      addPrediction(prediction);
      setStatus("success");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The prediction could not be calculated.");
      setStatus("error");
    }
  };

  const reset = () => {
    setInput(DEFAULT_INPUT);
    setErrors({});
    setResult(null);
    setStatus("idle");
  };
  return (
    <div className="page">
      <PageHeader
        eyebrow="PREDICTION TOOLS / VALUATION"
        title="Property Valuation"
        subtitle="Estimate residential property value using a trained machine learning model."
      />
      <div className="model-strip">
        <div>
          <span className="strip-icon">
            <Icon name="brain" />
          </span>
          <span>
            <small>ALGORITHM</small>
            <b>Multiple Linear Regression</b>
          </span>
        </div>
        <div>
          <small>MODEL INPUTS</small>
          <b>12 features</b>
        </div>
        <div>
          <small>DATASET</small>
          <b>Housing.csv</b>
        </div>
        <div>
          <small>READINESS</small>
          <Status label={data.ready ? "Model ready" : "Unavailable"} tone={data.ready ? "teal" : "amber"} />
        </div>
      </div>
      <div className="valuation-grid">
        <Card
          title="Property Configuration"
          subtitle="Complete all required fields to generate a model estimate"
          className="form-card"
        >
          <form onSubmit={submit} noValidate>
            <FormSection
              number="01"
              title="Property Dimensions"
              subtitle="Core physical attributes"
            >
              <div className="field-grid">
                <NumberField
                  label="Area"
                  suffix="SQUARE FEET"
                  value={input.area}
                  onChange={(v) => set("area", v)}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  error={errors.area}
                />
                <NumberField
                  label="Bedrooms"
                  value={input.bedrooms}
                  onChange={(v) => set("bedrooms", v)}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  error={errors.bedrooms}
                />
                <NumberField
                  label="Bathrooms"
                  value={input.bathrooms}
                  onChange={(v) => set("bathrooms", v)}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  error={errors.bathrooms}
                />
                <NumberField
                  label="Stories"
                  error={errors.stories}
                  value={input.stories}
                  onChange={(v) => set("stories", v)}
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                />
                <NumberField
                  label="Parking spaces"
                  error={errors.parking}
                  value={input.parking}
                  onChange={(v) => set("parking", v)}
                  min={0}
                  max={Number.MAX_SAFE_INTEGER}
                />
              </div>
            </FormSection>
            <FormSection
              number="02"
              title="Property Amenities"
              subtitle="Available property features"
            >
              <div className="boolean-grid">
                <BooleanField
                  label="Main road access"
                  value={input.mainroad}
                  onChange={(v) => set("mainroad", v)}
                />
                <BooleanField
                  label="Guest room"
                  value={input.guestroom}
                  onChange={(v) => set("guestroom", v)}
                />
                <BooleanField
                  label="Basement"
                  value={input.basement}
                  onChange={(v) => set("basement", v)}
                />
                <BooleanField
                  label="Hot water heating"
                  value={input.hotwaterheating}
                  onChange={(v) => set("hotwaterheating", v)}
                />
                <BooleanField
                  label="Air conditioning"
                  value={input.airconditioning}
                  onChange={(v) => set("airconditioning", v)}
                />
                <BooleanField
                  label="Preferred area"
                  value={input.prefarea}
                  onChange={(v) => set("prefarea", v)}
                />
              </div>
            </FormSection>
            <FormSection number="03" title="Furnishing Status" subtitle="Current furnishing level">
              <div className="furnishing-selector">
                {(["furnished", "semi-furnished", "unfurnished"] as Furnishing[]).map((f, i) => (
                  <button
                    type="button"
                    key={f}
                    className={input.furnishingstatus === f ? "selected" : ""}
                    onClick={() => set("furnishingstatus", f)}
                  >
                    <Icon name={i === 0 ? "sofa" : i === 1 ? "layers" : "box"} />
                    <span>{f.replace("-", " ")}</span>
                    {input.furnishingstatus === f && <Icon name="check" size={14} />}
                  </button>
                ))}
              </div>
            </FormSection>
            <div className="form-actions">
              <button type="button" className="button secondary" onClick={reset} disabled={status === "loading"}>
                <Icon name="reset" size={15} />
                Reset fields
              </button>
              <button className="button primary" disabled={status === "loading"}>
                {status === "loading" ? (
                  <>
                    <span className="spinner" />
                    Calculating…
                  </>
                ) : (
                  <>
                    Generate valuation <Icon name="arrow" size={15} />
                  </>
                )}
              </button>
            </div>
          </form>
        </Card>
        <div className="assessment-panel" ref={assessment} aria-live="polite">
        <Card
          title="Valuation Assessment"
          subtitle="Model inference and historical context"
          className="result-card"
        >
          {status === "idle" && (
            <div className="result-empty">
              <div className="assessment-orbit">
                <Icon name="home" size={30} />
                <span />
                <span />
              </div>
              <div className="waiting">
                <span className="status-dot amber" />
                AWAITING PROPERTY DATA
              </div>
              <h3>Ready to assess this property</h3>
              <p>
                Configure the property attributes and generate a valuation to view the model estimate.
              </p>
              <div className="result-steps">
                <div>
                  <span>1</span>Complete property details
                </div>
                <div>
                  <span>2</span>Review selected amenities
                </div>
                <div>
                  <span>3</span>Generate valuation
                </div>
              </div>
            </div>
          )}
          {status === "loading" && (
            <div className="result-empty">
              <div className="inference-loader">
                <span />
                <span />
                <span />
              </div>
              <div className="waiting">MODEL INFERENCE RUNNING</div>
              <h3>Calculating estimated property value…</h3>
              <p>Applying configured model weights to the provided property attributes.</p>
            </div>
          )}
          {status === "error" && (
            <div className="result-empty">
              <div className="empty-icon error">
                <Icon name="warning" />
              </div>
              <h3>Unable to generate valuation</h3>
              <p role="alert">{errorMessage}</p>
              <button className="button secondary small mt-3" disabled={refreshing} onClick={async () => {
                setRefreshing(true);
                try { await refresh(); setStatus("idle"); }
                catch (error) { setErrorMessage(error instanceof Error ? error.message : "Refresh failed."); }
                finally { setRefreshing(false); }
              }}>{refreshing ? "Refreshing…" : "Refresh API status"}</button>
            </div>
          )}
          {status === "success" && result && <PredictionResult result={result} />}
        </Card>
        </div>
      </div>
      {result && (
        <Card
          title="Valuation Context"
          subtitle="Model estimate positioned against recorded Housing.csv prices"
          action={<span className="demo-pill">HISTORICAL CONTEXT</span>}
        >
          <Histogram rows={data.rows} marker={result.estimatedPrice} />
        </Card>
      )}
    </div>
  );
}

function PredictionResult({ result }: { result: Prediction }) {
  const i = result.input;
  const { data } = useDashboard();
  return (
    <div className="prediction-result">
      <div className="result-banner">
        <span>
          <Icon name="check" />
          MODEL VALUATION
        </span>
        <small>Educational estimate</small>
      </div>
      <div className="price-block">
        <small>ESTIMATED PROPERTY VALUE</small>
        <strong>{number(result.estimatedPrice)}</strong>
        <span>Dataset units · currency unspecified</span>
      </div>
      <div className="spec-grid">
        <div>
          <small>AREA</small>
          <b>{i.area.toLocaleString()} ft²</b>
        </div>
        <div>
          <small>LAYOUT</small>
          <b>
            {i.bedrooms} bd · {i.bathrooms} ba
          </b>
        </div>
        <div>
          <small>STORIES</small>
          <b>{i.stories}</b>
        </div>
        <div>
          <small>FURNISHING</small>
          <b>{i.furnishingstatus}</b>
        </div>
      </div>
      <div className="result-meta">
        <div>
          <span>Model interface</span>
          <b>Multiple Linear Regression</b>
        </div>
        <div>
          <span>Generated</span>
          <b>
            {new Date(result.createdAt).toLocaleString([], {
              hour: "2-digit",
              minute: "2-digit",
              month: "short",
              day: "numeric",
            })}
          </b>
        </div>
        <div>
          <span>Prediction ID</span>
          <b>{result.id}</b>
        </div>
      </div>
      <details className="submitted-details">
        <summary>Submitted property details</summary>
        <div className="result-meta">
          {Object.entries(i).map(([key, value]) => (
            <div key={key}><span>{data.labels[key]}</span><b>{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</b></div>
          ))}
        </div>
      </details>
      <div className="notice">
        <Icon name="info" />
        <p>
          <b>Model limitation</b>Use for education only. The model cannot account for location, market conditions, or property age.
        </p>
      </div>
      {result.warnings.length > 0 && (
        <div className="notice mt-2" role="status"><Icon name="warning" />
          <div>{result.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div>
        </div>
      )}
    </div>
  );
}

function Bars({ data, horizontal = false, unit = "" }: {
  data: { label: string; value: number }[];
  horizontal?: boolean;
  unit?: string;
}) {
  const max = unit === "%" ? 100 : Math.max(...data.map((entry) => Math.abs(entry.value)), 1);
  const format = (value: number) => unit === "%" ? value.toFixed(1) + unit : compact(value);
  return (
    <div className={horizontal ? "horizontal-bars" : "vertical-bars"}>
      {data.map((entry, index) => {
        const width = Math.abs(entry.value) / max * 100;
        const label = `${entry.label}: ${number(entry.value)}${unit}`;
        return horizontal ? (
          <div key={entry.label} title={label}>
            <span>{entry.label}</span>
            <i><b className={entry.value < 0 ? "negative" : ""} style={{ width: `${width}%` }} /></i>
            <em>{format(entry.value)}</em>
          </div>
        ) : (
          <div key={entry.label} title={label}>
            <i style={{ height: `${width}%` }} className={index === 2 ? "highlight" : ""}><b>{format(entry.value)}</b></i>
            <span>{entry.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function MarketAnalytics() {
  const { data } = useDashboard();
  const [filter, setFilter] = useState("All properties");
  const rows = data.rows.filter((row) => filter === "All properties" || row.furnishingstatus === filter.toLowerCase());
  const bedrooms = averagePrices(rows, "bedrooms").sort((a, b) => Number(a.key) - Number(b.key));
  const furnishing = averagePrices(rows, "furnishingstatus").sort((a, b) => b.value - a.value);
  const ac = averagePrices(rows, "airconditioning");
  const acMax = Math.max(...ac.map((entry) => entry.value), 1);
  const amenities = [
    { key: "mainroad", label: "Main road" },
    { key: "airconditioning", label: "Air conditioning" },
    { key: "prefarea", label: "Preferred area" },
    { key: "basement", label: "Basement" },
  ] as const;
  return (
    <div className="page">
      <PageHeader
        eyebrow="ANALYTICS / HISTORICAL DATASET"
        title="Market Analytics"
        subtitle="Explore structural patterns within the historical Housing.csv dataset."
        actions={
          <select
            className="select-control"
            aria-label="Filter historical properties by furnishing"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option>All properties</option>
            <option>Furnished</option>
            <option>Semi-furnished</option>
            <option>Unfurnished</option>
          </select>
        }
      />
      <div className="data-callout">
        <Icon name="info" />
        <span>
          <b>Historical dataset analysis</b>This workspace summarizes a fixed educational dataset.
          It does not represent live market conditions.
        </span>
        <em>{rows.length} RECORDS</em>
      </div>
      <div className="analytics-grid market-grid">
        <Card
          title="Price Distribution"
          subtitle="Frequency by recorded property price"
          action={<span className="demo-pill">HISTORICAL</span>}
        >
          <Histogram rows={rows} />
        </Card>
        <Card title="Average Price by Bedrooms" subtitle="Mean price in dataset units">
          <Bars data={bedrooms.map(({ key, value }) => ({ label: `${key} bedroom${key === 1 ? "" : "s"}`, value }))} />
        </Card>
        <Card
          title="Area vs Property Price"
          subtitle="Relationship between living area and sale price"
        >
          <AreaChart rows={rows} />
        </Card>
        <Card title="Average by Furnishing Status" subtitle="Mean price in dataset units">
          <Bars horizontal data={furnishing.map(({ key, value }) => ({ label: String(key), value }))} />
        </Card>
        <Card title="Air Conditioning Comparison" subtitle="Mean price in dataset units">
          <div className="comparison">
            {ac.map(({ key, value }) => (
              <div key={key}><span>{key === "yes" ? "WITH AIR CONDITIONING" : "WITHOUT AIR CONDITIONING"}</span>
                <strong>{number(value)}</strong><i><b style={{ width: `${value / acMax * 100}%` }} /></i></div>
            ))}
          </div>
        </Card>
        <Card title="Feature Distributions" subtitle="Share of records with selected amenities">
          <Bars horizontal unit="%" data={amenities.map(({ key, label }) => ({
            label, value: rows.filter((row) => row[key] === "yes").length / rows.length * 100,
          }))} />
        </Card>

      </div>
    </div>
  );
}

function ModelIntelligence() {
  const { data } = useDashboard();
  const model = data.model;
  const points = model?.evaluation.actual.map((actual, index) => ({ x: actual, y: model.evaluation.predicted[index] })) ?? [];
  const residuals = points.map(({ x, y }) => ({ x: y, y: x - y }));
  const [minimum, maximum] = extent(points.flatMap(({ x, y }) => [x, y]));
  const [low, high] = extent(residuals.map(({ x }) => x));
  return (
    <div className="page">
      <PageHeader
        eyebrow="ANALYTICS / MODEL"
        title="Model Intelligence"
        subtitle="Review model architecture, evaluation readiness, and explainability context."
      />
      <div className="model-summary">
        <div className="summary-main">
          <span className="metric-icon amber">
            <Icon name="brain" />
          </span>
          <div>
            <small>ALGORITHM</small>
            <h2>Multiple Linear Regression</h2>
            <p>Supervised regression · continuous target</p>
          </div>
        </div>
        <div>
          <small>DATASET SIZE</small>
          <strong>{number(data.rows.length)}</strong>
          <span>records</span>
        </div>
        <div>
          <small>FEATURES</small>
          <strong>{Object.keys(data.labels).length}</strong>
          <span>model inputs</span>
        </div>
        <div>
          <small>TRAIN / TEST</small>
          <strong>{model ? `${model.split.train} / ${model.split.test}` : "—"}</strong>
          <span>training / held-out records</span>
        </div>
      </div>
      <div className="model-metrics">
        {["Mean Absolute Error", "Root Mean Squared Error", "R² Score"].map((x, i) => (
          <MetricCard
            key={x}
            icon={i === 2 ? "chart" : "activity"}
            label={x}
            value={model ? [number(model.metrics.mae), number(model.metrics.rmse), model.metrics.r2.toFixed(4)][i] : "—"}
            note={model ? (i === 2 ? "Coefficient of determination" : "Dataset units · held-out test") : "Evaluation unavailable"}
            tone={i === 2 ? "teal" : "blue"}
            unavailable={!model}
          />
        ))}
      </div>
      <div className="analytics-grid">
        <Card title="Actual vs. Predicted" subtitle="Held-out evaluation">
          {model ? <ScatterPlot points={points} title="Actual versus predicted prices" xLabel="Actual price" yLabel="Predicted price"
            reference={{ points: [{ x: minimum, y: minimum }, { x: maximum, y: maximum }], label: "Equal prices" }} />
            : <div className="chart-placeholder"><Icon name="chart" size={24} /><b>Evaluation unavailable</b><span>{data.error}</span></div>}
        </Card>
        <Card title="Residual Distribution" subtitle="Actual minus predicted price in dataset units">
          {model ? <ScatterPlot points={residuals} title="Held-out residuals" xLabel="Predicted price" yLabel="Residual" residual
            reference={{ points: [{ x: low, y: 0 }, { x: high, y: 0 }], label: "Zero residual" }} />
            : <div className="chart-placeholder"><b>Evaluation unavailable</b></div>}
        </Card>
        <Card title="Model Coefficients" subtitle="Price change per unit of encoded input" className="wide">
          {model ? <Bars horizontal data={model.feature_order.map((field) => ({
            label: data.labels[field], value: model.coefficients[field],
          }))} /> : <div className="chart-placeholder"><b>Coefficients unavailable</b></div>}
          <div className="notice compact"><Icon name="info" />
            <p>Coefficient magnitudes depend on feature scale and categorical encoding. They do not measure causal importance.</p>
          </div>
        </Card>

        <Card
          title="Methodology & Limitations"
          subtitle="Implementation notes"
          className="methodology"
        >
          <div className="method-list">
            <div>
              <span>01</span>
              <p>
                <b>Preprocessing</b>Binary inputs use no = 0 and yes = 1. Furnishing uses furnished = 0, semi-furnished = 1, and unfurnished = 2.
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <b>Evaluation</b>MAE, RMSE, and R² use the notebook’s held-out test split with random state 42.
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <b>Limitations</b>A small historical dataset cannot capture all property or market
                factors.
              </p>
            </div>
          </div>
          <div className="disclaimer">
            <Icon name="shield" />
            <span>
              <b>Educational use only</b>Not intended for lending, appraisal, or investment
              decisions.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}

function PredictionHistory({
  predictions,
  clear,
  navigate,
  initialSelection,
}: {
  predictions: Prediction[];
  clear: () => void;
  navigate: (p: PageId) => void;
  initialSelection: Prediction | null;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Prediction | null>(initialSelection ?? predictions[0] ?? null);
  const filtered = predictions.filter(
    (p) =>
      p.id.toLowerCase().includes(query.toLowerCase()) ||
      p.input.furnishingstatus.includes(query.toLowerCase()),
  );
  return (
    <div className="page">
      <PageHeader
        eyebrow="PREDICTION TOOLS / SESSION"
        title="Prediction History"
        subtitle="Review model valuations generated during this browser session."
        actions={
          <button
            className="button danger small"
            disabled={!predictions.length}
            onClick={() => {
              clear();
              setSelected(null);
            }}
          >
            <Icon name="trash" size={14} />
            Clear session
          </button>
        }
      />
      <div className="session-banner">
        <Icon name="history" />
        <span>
          <b>Session-only history</b>Records are stored in memory and will be cleared when this page
          is reloaded.
        </span>
      </div>
      <div className="metrics-grid history-metrics">
        <MetricCard
          icon="history"
          label="Session valuations"
          value={String(predictions.length)}
          note="Since page load"
        />
        <MetricCard
          icon="home"
          label="Average area"
          value={
            predictions.length
              ? `${Math.round(predictions.reduce((a, p) => a + p.input.area, 0) / predictions.length).toLocaleString()} ft²`
              : "—"
          }
          note={predictions.length ? "Across session results" : "No predictions yet"}
          tone="teal"
        />
        <MetricCard
          icon="calculator"
          label="Latest valuation"
          value={predictions.length ? number(predictions[0].estimatedPrice) : "—"}
          note={predictions.length ? "Dataset units" : "No predictions yet"}
          tone="amber"
        />
      </div>
      <div className="history-layout">
        <Card
          title="Session Records"
          subtitle={`${filtered.length} of ${predictions.length} predictions`}
          action={
            <div className="search">
              <Icon name="search" size={14} />
              <input
                placeholder="Filter records…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          }
        >
          {filtered.length ? (
            <HistoryTable predictions={filtered} select={setSelected} />
          ) : predictions.length ? (
            <div className="empty-state compact">
              <h3>No matching records</h3>
              <p>Try a different prediction ID or furnishing status.</p>
            </div>
          ) : (
            <EmptyHistory goValuation={() => navigate("valuation")} />
          )}
        </Card>
        <Card title="Prediction Detail" subtitle="Selected session record" className="detail-card">
          {selected ? (
            <PredictionResult result={selected} />
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="cursor" />
              </div>
              <h3>No record selected</h3>
              <p>Select a prediction row to inspect its details.</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function AboutDataset() {
  const { data } = useDashboard();
  return (
    <div className="page">
      <PageHeader
        eyebrow="SYSTEM / DATASET"
        title="About Dataset"
        subtitle="Reference information for the educational housing dataset used by PropertyIQ."
      />
      <div className="about-grid">
        <Card title="Housing.csv" subtitle="Model source dataset">
          <div className="dataset-hero">
            <Icon name="database" size={28} />
            <div>
              <strong>{number(data.rows.length)}</strong>
              <span>records</span>
            </div>
            <div>
              <strong>{Object.keys(data.labels).length}</strong>
              <span>input features</span>
            </div>
            <Status label="Static local source" tone="amber" />
          </div>
          <p className="body-copy">
            The dataset contains residential property characteristics and a continuous price target.
            The source and currency are unspecified. The file contains no dates, locations, or property ages.
          </p>
        </Card>
        <Card title="Feature Dictionary" subtitle="Supported model inputs">
          <div className="feature-list">
            {[
              "Area · square feet",
              "Bedrooms · count",
              "Bathrooms · count",
              "Stories · count",
              "Main road · yes/no",
              "Guest room · yes/no",
              "Basement · yes/no",
              "Hot water heating · yes/no",
              "Air conditioning · yes/no",
              "Parking · spaces",
              "Preferred area · yes/no",
              "Furnishing status · category",
            ].map((x, i) => (
              <div key={x}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {x}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<PageId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia("(max-width: 1024px)").matches);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const breakpoint = matchMedia("(max-width: 1024px)");
    const update = () => {
      setMobile(breakpoint.matches);
      if (!breakpoint.matches) setSidebarOpen(false);
    };
    breakpoint.addEventListener("change", update);
    return () => breakpoint.removeEventListener("change", update);
  }, []);
  useLayoutEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [page]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [historySelection, setHistorySelection] = useState<Prediction | null>(null);
  const navigate = (p: PageId, prediction?: Prediction) => {
    setHistorySelection(prediction ?? null);
    setPage(p);
    if (p === page) main.current?.scrollTo({ top: 0 });
  };
  const content = (() => {
    switch (page) {
      case "valuation":
        return <Valuation addPrediction={(p) => setPredictions((prev) => [p, ...prev])} />;
      case "market":
        return <MarketAnalytics />;
      case "model":
        return <ModelIntelligence />;
      case "history":
        return (
          <PredictionHistory
            predictions={predictions}
            initialSelection={historySelection}
            clear={() => setPredictions([])}
            navigate={navigate}
          />
        );
      case "about":
        return <AboutDataset />;
      default:
        return <Dashboard predictions={predictions} navigate={navigate} />;
    }
  })();
  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        setPage={navigate}
        open={sidebarOpen}
        mobile={mobile}
        close={() => setSidebarOpen(false)}
      />
      <main ref={main}>
        <Topbar page={page} openMenu={() => setSidebarOpen(true)} menuOpen={sidebarOpen} />
        {content}
        <footer>
          PropertyIQ Intelligence Platform <span>•</span> Educational use only
        </footer>
      </main>
    </div>
  );
}
