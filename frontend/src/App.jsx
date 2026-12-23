import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Building2, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardCheck, Compass, HardHat, Layers3, Menu, MoveUpRight, ShieldCheck, X } from "lucide-react";
import { Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth.jsx";
import { api, getErrorMessage } from "./api.js";
import { ContactForm, QuoteForm, SetupForm, SignInForm } from "./components/PublicForms.jsx";

const PortalPage = lazy(() => import("./components/Portal.jsx").then((module) => ({ default: module.PortalPage })));

const photo = "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2200&q=88";
const services = [
  { icon: Building2, title: "Residential construction", text: "Thoughtfully planned homes, independent houses and villas shaped around the people who live in them." },
  { icon: Layers3, title: "Commercial & industrial", text: "Practical, performance-led spaces designed to support the way teams and businesses work." },
  { icon: Compass, title: "Architecture & planning", text: "A clear design direction, considered layouts and coordinated drawings before work begins." },
  { icon: HardHat, title: "Renovation & interiors", text: "Careful upgrades, interior finishes and structural improvements for spaces ready for a new chapter." },
];
const steps = [
  ["01", "Listen & understand", "We learn about the site, priorities, and brief before suggesting a direction."],
  ["02", "Plan with purpose", "Scope, design intent, and expectations are reviewed together before the build."],
  ["03", "Build with care", "Work is coordinated against agreed stages, with clear communication along the way."],
  ["04", "Review & hand over", "The completed work is reviewed with you and outstanding items are documented."],
];
const faqs = [
  ["What types of projects do you take on?", "INTECH PROMOTERS works across residential, commercial and industrial construction, as well as renovation, interiors, architectural planning and project management. Share your brief and we can discuss fit and scope."],
  ["Which areas do you serve?", "The company is based in Chennai, Tamil Nadu. Please share your project location so the team can confirm availability and site-visit arrangements."],
  ["How do I request a quotation?", "Use the Request a Quote form with your project type, location and any known area or budget details. The team can then follow up to understand the requirements. A submitted enquiry is not a quotation or contract."],
  ["Can I follow progress online?", "Clients with an account can sign in to the client portal to view project information made available by the team. Ask your project contact for account access."],
];

function Brand({ inverse = false }) {
  return <Link to="/" className={`brand ${inverse ? "brand-inverse" : ""}`} aria-label="INTECH PROMOTERS home">
    <span className="brand-symbol">I<span>P</span></span>
    <span className="brand-wordmark">INTECH <b>PROMOTERS</b><small>BUILDING WITH INTENT</small></span>
  </Link>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const links = [["About", "/about"], ["Services", "/services"], ["Projects", "/projects"], ["Our process", "/process"], ["More", "/standards"]];
  const location = useLocation();
  return <header className="site-header">
    <div className="header-inner wrap">
      <Brand />
      <button className="mobile-toggle icon-button" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"}>{open ? <X size={21} /> : <Menu size={21} />}</button>
      <nav className={`site-nav ${open ? "is-open" : ""}`} aria-label="Main navigation">
        {links.map(([label, path]) => <div className={label === "More" ? "nav-more" : ""} key={path}><NavLink to={path} onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${isActive || (label === "More" && ["/standards", "/testimonials", "/faq"].includes(location.pathname)) ? "selected" : ""}`}>{label}{label === "More" && <ChevronDown size={13} />}</NavLink>{label === "More" && <div className="nav-more-menu"><Link to="/testimonials" onClick={() => setOpen(false)}>Testimonials</Link><Link to="/standards" onClick={() => setOpen(false)}>Our standards</Link><Link to="/faq" onClick={() => setOpen(false)}>FAQs</Link><Link to="/contact" onClick={() => setOpen(false)}>Contact</Link></div>}</div>)}
      </nav>
      <div className="header-actions">
        <Link className="header-login" to={user ? "/dashboard" : "/login"}>{user ? "My workspace" : "Client login"} <ArrowUpRight size={14} /></Link>
        <Link className="button button-copper button-small" to="/quote">Start a project <ArrowRight size={15} /></Link>
      </div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="site-footer">
    <div className="wrap footer-top">
      <div><Brand inverse /><p className="footer-summary">Planning and building with clarity, care and attention to detail.</p><span className="footer-location">Chennai, Tamil Nadu, India</span></div>
      <div><h3>Explore</h3><Link to="/about">About us</Link><Link to="/services">Services</Link><Link to="/projects">Projects</Link><Link to="/process">Our process</Link></div>
      <div><h3>Get in touch</h3><Link to="/quote">Request a quote</Link><Link to="/contact">Contact us</Link><Link to="/faq">Frequently asked questions</Link><Link to="/login">Client portal</Link></div>
      <div className="footer-cta"><span className="eyebrow eyebrow-light">HAVE A SITE IN MIND?</span><h3>Let’s talk about what you’re planning.</h3><Link className="footer-arrow" to="/quote">Tell us about it <ArrowUpRight size={16} /></Link></div>
    </div>
    <div className="wrap footer-bottom"><span>© {new Date().getFullYear()} INTECH PROMOTERS</span><span>Company details and portfolio information are maintained by the company.</span></div>
  </footer>;
}

function PublicLayout({ children }) {
  return <><Header />{children}<Footer /></>;
}

function SectionHeading({ label, title, text, light = false }) {
  return <div className={`section-heading ${light ? "heading-light" : ""}`}><span className="eyebrow">{label}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

function ImageTile({ src, alt, className = "" }) {
  return <div className={`image-tile ${className}`}><img src={src} alt={alt} loading="lazy" /></div>;
}

function ProjectImage({ project }) {
  if (project.image) return <ImageTile src={project.image} alt={project.name} />;
  return <div className="image-tile project-image-empty" role="img" aria-label={`No project image supplied for ${project.name}`}><Building2 size={26} strokeWidth={1.3} /><span>Project image not provided</span></div>;
}

function Home() {
  const [projects, setProjects] = useState([]);
  const [projectError, setProjectError] = useState("");
  useEffect(() => {
    api.get("/projects/public").then(({ data }) => {
      if (!Array.isArray(data)) throw new Error("The project API returned an unexpected response.");
      setProjects(data);
    }).catch((error) => setProjectError(getErrorMessage(error)));
  }, []);
  return <PublicLayout>
    <main>
      <section className="hero">
        <div className="hero-photo" style={{ backgroundImage: `url("${photo}")` }} />
        <div className="hero-shade" />
        <div className="wrap hero-content">
          <div className="hero-kicker"><span /> CONSTRUCTION · DESIGN · PROJECT MANAGEMENT</div>
          <h1>Building Dreams.<br /><em>Engineering Excellence.</em></h1>
          <p>Thoughtful planning. Considered craft. A clear path from the first conversation to the finished space.</p>
          <div className="hero-buttons"><Link className="button button-copper" to="/quote">Start your project <ArrowRight size={16} /></Link><Link className="hero-secondary" to="/projects">Explore our projects <ArrowUpRight size={16} /></Link></div>
          <div className="hero-note"><span className="hero-note-line" /><span>CHENNAI, TAMIL NADU</span><span className="hero-note-dash">/</span><span>BUILT AROUND YOUR BRIEF</span></div>
        </div>
        <a className="hero-scroll" href="#intro" aria-label="Scroll to company introduction"><ArrowDown size={17} /> SCROLL TO EXPLORE</a>
      </section>

      <section className="intro-section section-space" id="intro">
        <div className="wrap intro-grid">
          <div className="intro-left"><span className="eyebrow">A THOUGHTFUL WAY TO BUILD</span><p className="intro-statement">Good spaces begin with <em>good questions.</em></p><span className="copper-rule" /></div>
          <div className="intro-right"><p>INTECH PROMOTERS brings planning, construction and project coordination together—so your decisions are informed and the work has a clear direction.</p><p>From a new home to a commercial space or renovation, every project starts by understanding the brief, the site and what matters most to you.</p><Link className="text-link" to="/about">Get to know us <ArrowRight size={15} /></Link></div>
        </div>
      </section>

      <section className="services-section section-space">
        <div className="wrap"><SectionHeading label="WHAT WE DO" title={<>One considered approach.<br/>Many ways to build.</>} text="Bring your brief to a team that can help shape the plan and coordinate the work." />
          <div className="service-grid">{services.map(({ icon: Icon, title, text }, index) => <Link className="service-card" to="/services" key={title}><span className="service-number">0{index + 1}</span><Icon className="service-icon" size={23} strokeWidth={1.5} /><h3>{title}</h3><p>{text}</p><span className="service-link">Explore service <ArrowUpRight size={15} /></span></Link>)}</div>
          <div className="service-bottom"><span>Tell us what you’re planning—we’ll help you find a starting point.</span><Link className="text-link" to="/quote">Discuss your project <ArrowRight size={15} /></Link></div>
        </div>
      </section>

      <section className="project-preview section-space">
        <div className="wrap"><div className="section-split"><SectionHeading label="SELECTED WORK" title={<>A portfolio built on<br/>real work, not promises.</>} text="Only projects approved for public sharing appear here." /><Link className="text-link section-link" to="/projects">View project portfolio <ArrowRight size={15} /></Link></div>
          {projectError ? <p className="inline-error">{projectError}</p> : projects.length ? <div className="project-grid">{projects.slice(0, 3).map((project) => <article className="project-card" key={project._id}><ProjectImage project={project} /><span className="project-meta">{project.type} <i /> {project.location}</span><h3>{project.name}</h3><p>{project.description}</p></article>)}</div> : <div className="portfolio-empty"><span className="empty-blueprint"><Building2 size={26} strokeWidth={1.3} /></span><div><h3>Project portfolio</h3><p>Project profiles will appear here when the company publishes verified work.</p></div><Link className="text-link" to="/contact">Ask about our work <ArrowRight size={15} /></Link></div>}
        </div>
      </section>

      <section className="approach-section section-space">
        <div className="wrap approach-layout"><div className="approach-copy"><SectionHeading label="THE INTECH APPROACH" title={<>Clear thinking.<br/>Careful execution.</>} text="Construction is a series of decisions. We keep the process visible so you can make them with confidence." /><Link className="text-link" to="/process">See how we work <ArrowRight size={15} /></Link></div>
          <div className="approach-list">{steps.map(([number, title, text]) => <div className="approach-step" key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div><ChevronRight size={17} /></div>)}</div>
          <ImageTile className="approach-image" src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1100&q=85" alt="Warm modern living space with thoughtful architectural details" />
        </div>
      </section>

      <section className="values-band"><div className="wrap values-row"><div><span className="eyebrow eyebrow-light">BUILT ON THE DETAILS</span><h2>Quality isn’t a claim.<br/><em>It’s a way of working.</em></h2></div><div className="value-items"><div><ShieldCheck size={19} /><span>Safety-led decisions</span></div><div><ClipboardCheck size={19} /><span>Clear project coordination</span></div><div><BadgeCheck size={19} /><span>Documented quality checks</span></div></div><Link className="button button-outline-light" to="/standards">Our standards <ArrowUpRight size={15} /></Link></div></section>

      <section className="honesty-section section-space"><div className="wrap honesty-grid"><div><span className="eyebrow">A NOTE ON OUR PORTFOLIO</span><h2>Trust starts with<br/>what we can verify.</h2></div><div><p>We don’t publish unverified project numbers, client testimonials or certifications. As the company shares approved details, they will be added to this website.</p><Link className="text-link" to="/testimonials">Read our testimonial policy <ArrowRight size={15} /></Link></div></div></section>
      <CompanyFacts />
      <CtaBand />
    </main>
  </PublicLayout>;
}

function CtaBand() {
  return <section className="cta-band"><div className="wrap cta-inner"><div><span className="eyebrow eyebrow-light">START WITH A CONVERSATION</span><h2>Have a project in mind?</h2><p>Share what you’re planning. We’ll take it from there.</p></div><Link className="button button-copper" to="/quote">Request a quote <ArrowRight size={16} /></Link></div></section>;
}

function CompanyFacts() {
  const [stats, setStats] = useState([]);
  const [factsError, setFactsError] = useState("");
  useEffect(() => {
    api.get("/company").then(({ data }) => {
      if (!Array.isArray(data?.stats)) throw new Error("The company API returned an unexpected response.");
      setStats(data.stats);
    }).catch((error) => setFactsError(getErrorMessage(error)));
  }, []);
  return <section className="company-facts"><div className="wrap"><div className="facts-heading"><span className="eyebrow">COMPANY FACTS</span><p>Figures are published by the company only after verification.</p></div><div className="facts-grid">{(stats.length ? stats : [
    { label: "Years in business", value: "" },
    { label: "Projects delivered", value: "" },
    { label: "Client testimonials", value: "" },
    { label: "Service areas", value: "" },
  ]).map((stat, index) => <div key={`${stat.label}-${index}`}><strong>{stat.value || "—"}</strong><span>{stat.label}</span>{!stat.value && <small>Update with verified information</small>}</div>)}</div>{factsError && <p className="facts-error">{factsError}</p>}</div></section>;
}

function PageIntro({ label, title, summary }) {
  return <section className="page-intro"><div className="wrap page-intro-content"><span className="eyebrow">{label}</span><h1>{title}</h1><p>{summary}</p></div></section>;
}

const infoPages = {
  about: { label: "ABOUT INTECH", title: <>Construction with<br/><em>intention.</em></>, summary: "A Chennai-based construction company focused on considered planning, careful delivery and clear communication.", intro: "The best project outcomes start with a shared understanding of what needs to be built—and why.", body: "INTECH PROMOTERS works with clients across residential, commercial and industrial construction, renovation, interiors, architectural planning and project management. We bring the brief, design intent and delivery planning into one conversation, with decisions documented as the project takes shape.", image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=85" },
  services: { label: "OUR SERVICES", title: <>From first sketch<br/>to <em>finished space.</em></>, summary: "Construction and design services to help you move from a project brief to a considered built environment.", intro: "Each project calls for a different mix of design, engineering and delivery support.", body: "We discuss the scope, constraints and required expertise with you before confirming the services best suited to your project. Final deliverables, timelines and fees are agreed in writing before engagement.", image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=85" },
  process: { label: "OUR PROCESS", title: <>A clearer path<br/>from plan to <em>place.</em></>, summary: "Good coordination turns a complex build into a series of understandable steps.", intro: "The right sequence depends on the site and scope. We start by agreeing what the work needs before setting the stages.", body: "Each stage is discussed with the client, documented, and reviewed against the agreed brief. The team will confirm project-specific timelines, approvals and responsibilities before work begins.", image: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1400&q=85" },
  standards: { label: "OUR STANDARDS", title: <>The care behind<br/>every <em>detail.</em></>, summary: "Clear expectations, considered safety and practical quality checks—built into how the work is coordinated.", intro: "Standards are demonstrated through consistent actions, agreed documentation and transparent communication.", body: "Project-specific quality requirements, site safety arrangements and applicable approvals are discussed before work begins. No certification or compliance status is claimed here unless verified and published by the company.", image: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1400&q=85" },
};

function InfoPage({ type }) {
  const item = infoPages[type];
  return <PublicLayout><main><PageIntro label={item.label} title={item.title} summary={item.summary} /><section className="detail-page section-space"><div className="wrap detail-grid"><div><span className="eyebrow">OUR POINT OF VIEW</span><h2>{item.intro}</h2><p>{item.body}</p><Link className="button button-navy" to="/quote">Talk through your brief <ArrowRight size={15} /></Link></div><ImageTile src={item.image} alt="Architectural detail from a contemporary building" /></div></section>
    {type === "services" && <section className="services-section section-space"><div className="wrap"><SectionHeading label="AREAS OF WORK" title={<>Support for different<br/>kinds of projects.</>} /><div className="service-grid">{services.map(({ icon: Icon, title, text }, i) => <article className="service-card static-card" key={title}><span className="service-number">0{i + 1}</span><Icon className="service-icon" size={23} /><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>}
    {type === "process" && <ProcessSection />}
    {type === "standards" && <StandardsSection />}
    <CtaBand /></main></PublicLayout>;
}

function ProcessSection() {
  return <section className="process-section section-space"><div className="wrap"><SectionHeading label="HOW WE WORK" title={<>Four steps to a<br/>well-understood build.</>} /><div className="process-grid">{steps.map(([num, title, body]) => <article key={num}><span>{num}</span><h3>{title}</h3><p>{body}</p></article>)}</div></div></section>;
}

function StandardsSection() {
  const points = [["Plan before work", "Agree scope, responsibilities and the information needed to proceed."], ["Protect people on site", "Discuss site access, safety responsibilities and project-specific controls."], ["Review the work", "Use agreed checkpoints to raise questions and record decisions."], ["Keep a clear record", "Document relevant instructions, changes and handover items with the project team."]];
  return <section className="standards-section section-space"><div className="wrap"><SectionHeading label="OUR COMMITMENTS" title={<>Good work should be<br/>easy to talk about.</>} /><div className="standards-list">{points.map(([title, text]) => <div key={title}><Check size={17} /><div><h3>{title}</h3><p>{text}</p></div></div>)}</div></div></section>;
}

function Projects() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/projects/public").then(({ data }) => {
      if (!Array.isArray(data)) throw new Error("The project API returned an unexpected response.");
      setProjects(data);
    }).catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);
  return <PublicLayout><main><PageIntro label="PROJECTS" title={<>Work worth<br/><em>standing behind.</em></>} summary="A selection of completed projects the company has approved for public sharing." /><section className="portfolio-section section-space"><div className="wrap"><div className="portfolio-disclaimer"><ShieldCheck size={18} /><p>We publish only verified project details with company approval. No sample or illustrative projects are represented as completed work.</p></div>{error ? <p className="inline-error">{error}</p> : projects === null ? <p className="loading-copy">Loading published projects…</p> : projects.length ? <div className="project-grid project-grid-large">{projects.map((project) => <article className="project-card" key={project._id}><ProjectImage project={project} /><span className="project-meta">{project.type} <i /> {project.location}</span><h3>{project.name}</h3><p>{project.description}</p></article>)}</div> : <div className="portfolio-empty portfolio-empty-large"><span className="empty-blueprint"><Building2 size={27} strokeWidth={1.3} /></span><div><span className="eyebrow">PUBLIC PORTFOLIO</span><h3>No projects published yet</h3><p>Verified project profiles will appear here when the company approves them for public sharing.</p></div><Link className="text-link" to="/contact">Ask us about a project <ArrowRight size={15} /></Link></div>}</div></section><CtaBand /></main></PublicLayout>;
}

function Testimonials() {
  return <PublicLayout><main><PageIntro label="CLIENT EXPERIENCES" title={<>Real voices.<br/><em>Shared with permission.</em></>} summary="We publish client feedback only when it has been provided and approved for public use." /><section className="testimonial-section section-space"><div className="wrap testimonial-empty"><CircleHelp size={25} /><h2>No testimonials have been published</h2><p>There are no verified client testimonials available for publication at this time. We won’t use invented reviews or ratings.</p><Link className="text-link" to="/contact">Have a question? Contact us <ArrowRight size={15} /></Link></div></section><CtaBand /></main></PublicLayout>;
}

function FaqPage() {
  const [open, setOpen] = useState(0);
  return <PublicLayout><main><PageIntro label="GOOD QUESTIONS" title={<>A few things worth<br/><em>knowing.</em></>} summary="Some useful starting points. For anything specific to your project, please get in touch." /><section className="faq-section section-space"><div className="wrap faq-layout"><div><span className="eyebrow">FREQUENTLY ASKED</span><h2>Let’s make the next step clear.</h2><p>Still have a question? Tell us what you need to know.</p><Link className="text-link" to="/contact">Contact our team <ArrowRight size={15} /></Link></div><div className="faq-list">{faqs.map(([question, answer], i) => <article key={question} className={open === i ? "faq-item active" : "faq-item"}><button aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}><span>{question}</span><span className="faq-plus">{open === i ? "−" : "+"}</span></button><AnimatePresence initial={false}>{open === i && <motion.div className="faq-answer" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}><p>{answer}</p></motion.div>}</AnimatePresence></article>)}</div></div></section><CtaBand /></main></PublicLayout>;
}

function Contact() {
  return <PublicLayout><main><PageIntro label="CONTACT" title={<>Start with a<br/><em>conversation.</em></>} summary="Tell us what you’re planning, and the team can help you understand what comes next." /><section className="form-page section-space"><div className="wrap contact-layout"><div><span className="eyebrow">INTECH PROMOTERS</span><h2>We’re based in Chennai.</h2><p>Share your project details or ask a question. Your message will be sent to the company team.</p><div className="contact-address"><span className="contact-mark"><Building2 size={19} /></span><div><strong>Location</strong><span>Chennai, Tamil Nadu, India</span></div></div><div className="contact-address"><span className="contact-mark"><MoveUpRight size={18} /></span><div><strong>Project enquiries</strong><span>Use the project enquiry form for a scoped response.</span></div></div></div><div className="form-card"><h2>Send us a message</h2><p className="form-intro">Fields marked with * are required.</p><ContactForm /></div></div></section></main></PublicLayout>;
}

function Quote() {
  return <PublicLayout><main><PageIntro label="PROJECT ENQUIRY" title={<>A good project<br/>starts with <em>context.</em></>} summary="Tell us a little about the project. This form is an initial enquiry, not a quotation or contract." /><section className="form-page section-space"><div className="wrap quote-layout"><aside className="quote-aside"><span className="eyebrow">BEFORE YOU BEGIN</span><h2>The more we understand, the more useful the conversation.</h2><p>Approximate information is fine. We can discuss the finer details together.</p><ul><li><Check size={15} /> What you’re planning</li><li><Check size={15} /> Where the project is located</li><li><Check size={15} /> Approximate area or budget, if known</li></ul><div className="quote-note"><ShieldCheck size={18} /><span>Your details are used to respond to this enquiry and are stored in the company’s project system.</span></div></aside><div className="form-card quote-card"><h2>Tell us about your project</h2><p className="form-intro">We’ll review your brief and follow up.</p><QuoteForm /></div></div></section></main></PublicLayout>;
}

function Login() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return <PublicLayout><main className="auth-page"><div className="auth-image" style={{ backgroundImage: `url("${photo}")` }} /><div className="auth-card-wrap"><div className="auth-card"><span className="eyebrow">INTECH CLIENT WORKSPACE</span><h1>Welcome back.</h1><p>Sign in to view the projects shared with you.</p><SignInForm /><Link className="auth-back" to="/"><ArrowLeft size={14} /> Back to the website</Link></div></div></main></PublicLayout>;
}

function Setup() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return <PublicLayout><main className="auth-page"><div className="auth-image" style={{ backgroundImage: `url("${photo}")` }} /><div className="auth-card-wrap"><div className="auth-card"><span className="eyebrow">INITIAL CONFIGURATION</span><h1>Create admin access.</h1><p>Use the private setup key from your server environment. This only works before the first account is created.</p><SetupForm /><Link className="auth-back" to="/login"><ArrowLeft size={14} /> Back to sign in</Link></div></div></main></PublicLayout>;
}

function Protected({ children, admin = false, clientOnly = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="session-loading">Checking your secure session…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (admin && user.role === "client") return <Navigate to="/portal" replace />;
  if (clientOnly && user.role !== "client") return <Navigate to="/admin" replace />;
  return children;
}

function DashboardEntry() {
  const { user } = useAuth();
  return <Navigate to={user?.role === "client" ? "/portal" : "/admin"} replace />;
}

function NotFound() {
  return <PublicLayout><main className="not-found"><span className="eyebrow">PAGE NOT FOUND</span><h1>That page isn’t here.</h1><Link className="button button-navy" to="/">Return home <ArrowRight size={15} /></Link></main></PublicLayout>;
}

function AppRoutes() {
  const location = useLocation();
  return <AnimatePresence mode="wait"><motion.div key={location.pathname} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.18 }}>
    <Routes location={location}>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<InfoPage type="about" />} />
      <Route path="/services" element={<InfoPage type="services" />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/process" element={<InfoPage type="process" />} />
      <Route path="/testimonials" element={<Testimonials />} />
      <Route path="/standards" element={<InfoPage type="standards" />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/quote" element={<Quote />} />
      <Route path="/login" element={<Login />} />
      <Route path="/setup" element={<Setup />} />
      <Route path="/dashboard" element={<Protected><DashboardEntry /></Protected>} />
      <Route path="/admin/*" element={<Protected admin><Suspense fallback={<div className="session-loading">Loading your workspace…</div>}><PortalPage /></Suspense></Protected>} />
      <Route path="/portal/*" element={<Protected clientOnly><Suspense fallback={<div className="session-loading">Loading your workspace…</div>}><PortalPage /></Suspense></Protected>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </motion.div></AnimatePresence>;
}

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>;
}
